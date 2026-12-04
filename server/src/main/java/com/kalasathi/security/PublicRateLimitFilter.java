package com.kalasathi.security;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.kalasathi.dto.ApiResponse;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.data.redis.RedisConnectionFailureException;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.core.script.DefaultRedisScript;
import org.springframework.http.MediaType;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.time.Duration;
import java.util.List;

/**
 * Redis-backed rate limiter for public and mutation API routes outside /api/auth.
 */
public class PublicRateLimitFilter extends OncePerRequestFilter {
    private static final Logger logger = LoggerFactory.getLogger(PublicRateLimitFilter.class);
    private static final DefaultRedisScript<Long> INCREMENT_WITH_EXPIRY = new DefaultRedisScript<>(
            "local count = redis.call('INCR', KEYS[1]); "
                    + "if count == 1 then redis.call('EXPIRE', KEYS[1], ARGV[1]); end; "
                    + "return count;",
            Long.class);

    private final StringRedisTemplate redisTemplate;
    private final ObjectMapper objectMapper;
    private final int maxRequests;
    private final Duration window;

    public PublicRateLimitFilter(
            StringRedisTemplate redisTemplate,
            ObjectMapper objectMapper,
            int maxRequests,
            long windowMinutes) {
        this.redisTemplate = redisTemplate;
        this.objectMapper = objectMapper;
        this.maxRequests = Math.max(1, maxRequests);
        this.window = Duration.ofMinutes(Math.max(1, windowMinutes));
    }

    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) {
        if (redisTemplate == null || "OPTIONS".equalsIgnoreCase(request.getMethod())) {
            return true;
        }
        String path = request.getRequestURI();
        String method = request.getMethod();
        if (path.startsWith("/api/auth/") || path.equals("/api/health") || path.equals("/actuator/health")) {
            return true;
        }
        return !(path.startsWith("/api/orders")
                || path.startsWith("/api/opportunities")
                || path.startsWith("/api/ai")
                || path.equals("/api/predict")
                || ("POST".equalsIgnoreCase(method) && path.startsWith("/api/products")));
    }

    @Override
    protected void doFilterInternal(
            HttpServletRequest request,
            HttpServletResponse response,
            FilterChain filterChain) throws ServletException, IOException {
        String bucket = bucketFor(request);
        String key = "rate-limit:api:" + bucket + ":" + request.getRemoteAddr();
        try {
            Long count = redisTemplate.execute(
                    INCREMENT_WITH_EXPIRY,
                    List.of(key),
                    Long.toString(window.toSeconds()));
            if (count != null && count > maxRequests) {
                response.setStatus(429);
                response.setContentType(MediaType.APPLICATION_JSON_VALUE);
                objectMapper.writeValue(
                        response.getOutputStream(),
                        ApiResponse.failure("RATE_LIMITED", "Too many requests. Please slow down and try again shortly."));
                return;
            }
        } catch (RedisConnectionFailureException exception) {
            logger.warn("Redis unavailable during public API rate-limit check for {}: {}", bucket, exception.getMessage());
        }
        filterChain.doFilter(request, response);
    }

    private static String bucketFor(HttpServletRequest request) {
        String path = request.getRequestURI();
        if (path.startsWith("/api/orders/track")) {
            return "order-track";
        }
        if (path.startsWith("/api/orders")) {
            return "orders";
        }
        if (path.startsWith("/api/opportunities")) {
            return "opportunities";
        }
        if (path.startsWith("/api/ai") || path.equals("/api/predict")) {
            return "ai";
        }
        return "products-write";
    }
}
