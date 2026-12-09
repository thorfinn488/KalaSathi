package com.kalasathi.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.kalasathi.exception.ApiException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.security.SecureRandom;
import java.time.Duration;
import java.time.Instant;
import java.util.Base64;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

@Service
public class OtpService {
    private static final Logger logger = LoggerFactory.getLogger(OtpService.class);
    private static final Duration OTP_TTL = Duration.ofMinutes(5);
    private static final Duration OTP_RESEND_COOLDOWN = Duration.ofSeconds(60);
    private static final int MAX_ATTEMPTS = 5;

    private final SecureRandom random = new SecureRandom();
    private final ConcurrentHashMap<String, OtpEntry> otpStore = new ConcurrentHashMap<>();
    private final StringRedisTemplate redisTemplate;
    private final HttpClient httpClient = HttpClient.newBuilder()
            .connectTimeout(Duration.ofSeconds(5))
            .build();
    private final ObjectMapper objectMapper;

    private final boolean allowSimulated;
    private final String resendApiKey;
    private final String emailFrom;
    private final String twilioAccountSid;
    private final String twilioAuthToken;
    private final String twilioFromNumber;

    public OtpService(
            ObjectMapper objectMapper,
            ObjectProvider<StringRedisTemplate> redisTemplateProvider,
            @Value("${OTP_ALLOW_SIMULATED:false}") boolean allowSimulated,
            @Value("${RESEND_API_KEY:}") String resendApiKey,
            @Value("${OTP_EMAIL_FROM:KalaSathi <onboarding@resend.dev>}") String emailFrom,
            @Value("${TWILIO_ACCOUNT_SID:}") String twilioAccountSid,
            @Value("${TWILIO_AUTH_TOKEN:}") String twilioAuthToken,
            @Value("${TWILIO_FROM_NUMBER:}") String twilioFromNumber) {
        this.objectMapper = objectMapper;
        this.redisTemplate = redisTemplateProvider.getIfAvailable();
        this.allowSimulated = allowSimulated;
        this.resendApiKey = resendApiKey == null ? "" : resendApiKey.trim();
        this.emailFrom = emailFrom == null ? "KalaSathi <onboarding@resend.dev>" : emailFrom.trim();
        this.twilioAccountSid = twilioAccountSid == null ? "" : twilioAccountSid.trim();
        this.twilioAuthToken = twilioAuthToken == null ? "" : twilioAuthToken.trim();
        this.twilioFromNumber = twilioFromNumber == null ? "" : twilioFromNumber.trim();
    }

    public SendOtpResult sendOtp(String channel, String destination) {
        String normalizedChannel = normalizeChannel(channel);
        String normalizedDest = normalizeDestination(normalizedChannel, destination);
        String key = normalizedChannel + ":" + normalizedDest;

        OtpEntry existing = getOtp(key);
        if (existing != null && Instant.now().isBefore(existing.expiresAt.minus(OTP_TTL).plus(OTP_RESEND_COOLDOWN))) {
            throw new ApiException(
                    "OTP_COOLDOWN",
                    "Please wait 60 seconds before requesting another verification code.",
                    HttpStatus.TOO_MANY_REQUESTS);
        }

        String code = String.format("%06d", random.nextInt(1_000_000));

        saveOtp(key, new OtpEntry(code, Instant.now().plus(OTP_TTL), 0));

        boolean delivered = false;
        String provider = "simulated";

        if ("email".equals(normalizedChannel) && !resendApiKey.isEmpty()) {
            delivered = sendEmailViaResend(normalizedDest, code);
            if (delivered) {
                provider = "resend";
            }
        } else if ("phone".equals(normalizedChannel)
                && !twilioAccountSid.isEmpty()
                && !twilioAuthToken.isEmpty()
                && !twilioFromNumber.isEmpty()) {
            delivered = sendSmsViaTwilio(normalizedDest, code);
            if (delivered) {
                provider = "twilio";
            }
        }

        if (!delivered) {
            if (!allowSimulated) {
                deleteOtp(key);
                throw new ApiException(
                        "OTP_DELIVERY_UNAVAILABLE",
                        "OTP delivery is not configured or temporarily unavailable.",
                        HttpStatus.SERVICE_UNAVAILABLE);
            }
            logger.info("OTP [{}] for {}:{} -> {} (simulated fallback; OTP_ALLOW_SIMULATED=true)",
                    provider, normalizedChannel, maskDestination(normalizedDest), code);
        }

        return new SendOtpResult(
                normalizedChannel,
                normalizedDest,
                delivered,
                provider,
                delivered ? null : code);
    }

    public void verifyOtp(String channel, String destination, String code) {
        String normalizedChannel = normalizeChannel(channel);
        String normalizedDest = normalizeDestination(normalizedChannel, destination);
        String key = normalizedChannel + ":" + normalizedDest;

        OtpEntry entry = getOtp(key);
        if (entry == null) {
            throw new ApiException("OTP_NOT_FOUND", "No active OTP found. Please request a new code.", HttpStatus.BAD_REQUEST);
        }
        if (Instant.now().isAfter(entry.expiresAt)) {
            deleteOtp(key);
            throw new ApiException("OTP_EXPIRED", "Verification code has expired. Please request a new one.", HttpStatus.BAD_REQUEST);
        }
        if (entry.attempts >= MAX_ATTEMPTS) {
            deleteOtp(key);
            throw new ApiException("OTP_LOCKED", "Too many failed attempts. Please request a new code.", HttpStatus.TOO_MANY_REQUESTS);
        }

        if (!entry.code.equals(code == null ? "" : code.trim())) {
            saveOtp(key, new OtpEntry(entry.code, entry.expiresAt, entry.attempts + 1));
            throw new ApiException("INVALID_OTP", "Invalid verification code. Please try again.", HttpStatus.BAD_REQUEST);
        }

        deleteOtp(key);
    }

    private void saveOtp(String key, OtpEntry entry) {
        if (redisTemplate != null) {
            try {
                String payload = entry.code + ":" + entry.expiresAt.toEpochMilli() + ":" + entry.attempts;
                Duration ttl = Duration.between(Instant.now(), entry.expiresAt);
                if (!ttl.isNegative() && !ttl.isZero()) {
                    redisTemplate.opsForValue().set("otp:" + key, payload, ttl);
                    return;
                }
            } catch (Exception ex) {
                logger.warn("Redis OTP write failed, falling back to in-memory store: {}", ex.getMessage());
            }
        }
        otpStore.put(key, entry);
    }

    private OtpEntry getOtp(String key) {
        if (redisTemplate != null) {
            try {
                String payload = redisTemplate.opsForValue().get("otp:" + key);
                if (payload != null) {
                    String[] parts = payload.split(":", 3);
                    if (parts.length == 3) {
                        return new OtpEntry(
                                parts[0],
                                Instant.ofEpochMilli(Long.parseLong(parts[1])),
                                Integer.parseInt(parts[2]));
                    }
                }
                return null;
            } catch (Exception ex) {
                logger.warn("Redis OTP read failed, falling back to in-memory store: {}", ex.getMessage());
            }
        }
        return otpStore.get(key);
    }

    private void deleteOtp(String key) {
        if (redisTemplate != null) {
            try {
                redisTemplate.delete("otp:" + key);
            } catch (Exception ex) {
                logger.warn("Redis OTP delete failed: {}", ex.getMessage());
            }
        }
        otpStore.remove(key);
    }

    private boolean sendEmailViaResend(String toEmail, String code) {
        try {
            String body = objectMapper.writeValueAsString(Map.of(
                    "from", emailFrom,
                    "to", new String[] { toEmail },
                    "subject", "Your KalaSathi Verification Code: " + code,
                    "text", "Your KalaSathi 6-digit verification code is " + code + ". It expires in 5 minutes."));

            HttpRequest request = HttpRequest.newBuilder()
                    .uri(URI.create("https://api.resend.com/emails"))
                    .timeout(Duration.ofSeconds(10))
                    .header("Authorization", "Bearer " + resendApiKey)
                    .header("Content-Type", "application/json")
                    .POST(HttpRequest.BodyPublishers.ofString(body))
                    .build();

            HttpResponse<String> response = httpClient.send(request, HttpResponse.BodyHandlers.ofString());
            if (response.statusCode() >= 200 && response.statusCode() < 300) {
                logger.info("OTP email sent via Resend to {}", maskDestination(toEmail));
                return true;
            }
            logger.warn("Resend email delivery failed status={} body={}", response.statusCode(), response.body());
            return false;
        } catch (Exception ex) {
            logger.warn("Resend email delivery error: {}", ex.getMessage());
            return false;
        }
    }

    private boolean sendSmsViaTwilio(String toPhone, String code) {
        try {
            String formattedPhone = toPhone.startsWith("+") ? toPhone : "+91" + toPhone;
            String form = "To=" + URLEncoder.encode(formattedPhone, StandardCharsets.UTF_8)
                    + "&From=" + URLEncoder.encode(twilioFromNumber, StandardCharsets.UTF_8)
                    + "&Body=" + URLEncoder.encode(
                            "Your KalaSathi verification code is " + code + ". Valid for 5 minutes.",
                            StandardCharsets.UTF_8);

            String basicAuth = Base64.getEncoder()
                    .encodeToString((twilioAccountSid + ":" + twilioAuthToken).getBytes(StandardCharsets.UTF_8));

            HttpRequest request = HttpRequest.newBuilder()
                    .uri(URI.create("https://api.twilio.com/2010-04-01/Accounts/" + twilioAccountSid + "/Messages.json"))
                    .timeout(Duration.ofSeconds(10))
                    .header("Authorization", "Basic " + basicAuth)
                    .header("Content-Type", "application/x-www-form-urlencoded")
                    .POST(HttpRequest.BodyPublishers.ofString(form))
                    .build();

            HttpResponse<String> response = httpClient.send(request, HttpResponse.BodyHandlers.ofString());
            if (response.statusCode() >= 200 && response.statusCode() < 300) {
                logger.info("OTP SMS sent via Twilio to {}", maskDestination(toPhone));
                return true;
            }
            logger.warn("Twilio SMS delivery failed status={} body={}", response.statusCode(), response.body());
            return false;
        } catch (Exception ex) {
            logger.warn("Twilio SMS delivery error: {}", ex.getMessage());
            return false;
        }
    }

    private static String normalizeChannel(String channel) {
        if (channel == null) {
            throw new ApiException("VALIDATION_ERROR", "Channel must be 'phone' or 'email'", HttpStatus.BAD_REQUEST);
        }
        String lower = channel.trim().toLowerCase();
        if (!"phone".equals(lower) && !"email".equals(lower)) {
            throw new ApiException("VALIDATION_ERROR", "Channel must be 'phone' or 'email'", HttpStatus.BAD_REQUEST);
        }
        return lower;
    }

    private static String normalizeDestination(String channel, String destination) {
        if (destination == null || destination.isBlank()) {
            throw new ApiException("VALIDATION_ERROR", "Destination is required", HttpStatus.BAD_REQUEST);
        }
        String trimmed = destination.trim();
        if ("phone".equals(channel)) {
            String digits = trimmed.replaceAll("\\D", "");
            if (digits.length() < 10) {
                throw new ApiException("VALIDATION_ERROR", "Phone must be at least 10 digits", HttpStatus.BAD_REQUEST);
            }
            return digits;
        }
        if (!trimmed.contains("@") || !trimmed.contains(".")) {
            throw new ApiException("VALIDATION_ERROR", "Valid email address is required", HttpStatus.BAD_REQUEST);
        }
        return trimmed.toLowerCase();
    }

    private static String maskDestination(String dest) {
        if (dest == null || dest.length() < 4) {
            return "***";
        }
        return "***" + dest.substring(dest.length() - 4);
    }

    private record OtpEntry(String code, Instant expiresAt, int attempts) {
    }

    public record SendOtpResult(
            String channel,
            String destination,
            boolean delivered,
            String provider,
            String simulated_code) {
    }
}
