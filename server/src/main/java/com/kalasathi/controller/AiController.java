package com.kalasathi.controller;

import com.kalasathi.dto.ApiResponse;
import com.kalasathi.service.AiService;
import com.kalasathi.service.AiService.AiPredictionResponse;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api")
public class AiController {
    private final AiService aiService;

    public AiController(AiService aiService) {
        this.aiService = aiService;
    }

    @PostMapping({"/ai/predict", "/predict"})
    public ApiResponse<AiPredictionResponse> predict(@Valid @RequestBody PredictRequest request) {
        return ApiResponse.success(aiService.predict(request.prompt()));
    }

    public record PredictRequest(
            @NotBlank(message = "Prompt is required.")
            @Size(max = 4000, message = "Prompt must be 4000 characters or fewer.")
            String prompt) {
    }
}
