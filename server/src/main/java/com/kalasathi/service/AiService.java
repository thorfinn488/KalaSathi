package com.kalasathi.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.kalasathi.exception.ApiException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

import java.io.IOException;
import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;

/**
 * Calls the configured Gemini API for authenticated artisan/buyer assistance.
 */
@Service
public class AiService {
    private static final Logger logger = LoggerFactory.getLogger(AiService.class);
    private static final String SYSTEM_PROMPT =
            "You are KalaSathi Assistant, helping Indian GI-tagged artisans and wholesale buyers with "
                    + "craft cataloging, export readiness, sustainable packaging, and fair-trade pricing.";

    private final HttpClient httpClient;
    private final ObjectMapper objectMapper;
    private final String geminiApiKey;
    private final String geminiModel;

    public AiService(
            HttpClient httpClient,
            ObjectMapper objectMapper,
            @Value("${app.ai.gemini-api-key:}") String geminiApiKey,
            @Value("${app.ai.gemini-model:gemini-2.0-flash}") String geminiModel) {
        this.httpClient = httpClient;
        this.objectMapper = objectMapper;
        this.geminiApiKey = geminiApiKey == null ? "" : geminiApiKey.trim();
        this.geminiModel = geminiModel == null || geminiModel.isBlank() ? "gemini-2.0-flash" : geminiModel.trim();
    }

    public AiPredictionResponse predict(String prompt) {
        if (geminiApiKey.isBlank()) {
            throw new ApiException(
                    "AI_UNAVAILABLE",
                    "AI assistant is not configured. Set GEMINI_API_KEY on the server.",
                    HttpStatus.SERVICE_UNAVAILABLE);
        }

        String safeModel = URLEncoder.encode(geminiModel, StandardCharsets.UTF_8);
        URI uri = URI.create("https://generativelanguage.googleapis.com/v1beta/models/"
                + safeModel + ":generateContent");

        var root = objectMapper.createObjectNode();
        root.putObject("systemInstruction").putArray("parts").addObject().put("text", SYSTEM_PROMPT);
        root.putArray("contents").addObject().putArray("parts").addObject().put("text", prompt.trim());

        HttpRequest request = HttpRequest.newBuilder(uri)
                .timeout(Duration.ofSeconds(30))
                .header("Content-Type", "application/json")
                .header("x-goog-api-key", geminiApiKey)
                .POST(HttpRequest.BodyPublishers.ofString(root.toString()))
                .build();

        try {
            HttpResponse<String> response = httpClient.send(request, HttpResponse.BodyHandlers.ofString());
            if (response.statusCode() < 200 || response.statusCode() >= 300) {
                logger.error("Gemini API returned HTTP {}", response.statusCode());
                throw new ApiException(
                        "AI_UNAVAILABLE",
                        "AI assistant could not generate a response right now.",
                        HttpStatus.BAD_GATEWAY);
            }
            JsonNode json = objectMapper.readTree(response.body());
            String output = json.path("candidates").path(0).path("content").path("parts").path(0).path("text").asText("");
            if (output.isBlank()) {
                throw new ApiException(
                        "AI_UNAVAILABLE",
                        "AI assistant returned an empty response.",
                        HttpStatus.BAD_GATEWAY);
            }
            return new AiPredictionResponse(geminiModel, output);
        } catch (IOException exception) {
            logger.error("Gemini API call failed.", exception);
            throw new ApiException(
                    "AI_UNAVAILABLE",
                    "AI assistant request failed. Please try again shortly.",
                    HttpStatus.BAD_GATEWAY);
        } catch (InterruptedException exception) {
            Thread.currentThread().interrupt();
            throw new ApiException(
                    "AI_UNAVAILABLE",
                    "AI assistant request was interrupted.",
                    HttpStatus.SERVICE_UNAVAILABLE);
        }
    }

    public record AiPredictionResponse(String model, String output) {
    }
}
