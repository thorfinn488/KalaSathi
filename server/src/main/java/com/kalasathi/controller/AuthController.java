package com.kalasathi.controller;

import com.kalasathi.dto.ApiResponse;
import com.kalasathi.dto.AuthDtos.AuthResponse;
import com.kalasathi.dto.AuthDtos.LoginRequest;
import com.kalasathi.dto.AuthDtos.RegisterRequest;
import com.kalasathi.dto.AuthDtos.SendOtpRequest;
import com.kalasathi.dto.AuthDtos.UserResponse;
import com.kalasathi.dto.AuthDtos.VerifyOtpRequest;
import com.kalasathi.dto.AuthDtos.VerifyOtpResponse;
import com.kalasathi.service.AuthRateLimitService;
import com.kalasathi.service.AuthService;
import com.kalasathi.service.OtpService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/auth")
public class AuthController {
    private final AuthService authService;
    private final AuthRateLimitService authRateLimitService;
    private final OtpService otpService;

    public AuthController(AuthService authService, AuthRateLimitService authRateLimitService, OtpService otpService) {
        this.authService = authService;
        this.authRateLimitService = authRateLimitService;
        this.otpService = otpService;
    }

    @PostMapping("/register")
    public ResponseEntity<ApiResponse<AuthResponse>> register(
            @Valid @RequestBody RegisterRequest request,
            HttpServletRequest servletRequest) {
        authRateLimitService.checkAllowed("register", servletRequest.getRemoteAddr());
        return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.success(authService.register(request)));
    }

    @PostMapping("/login")
    public ApiResponse<AuthResponse> login(
            @Valid @RequestBody LoginRequest request,
            HttpServletRequest servletRequest) {
        authRateLimitService.checkAllowed("login", servletRequest.getRemoteAddr());
        return ApiResponse.success(authService.login(request));
    }

    @PostMapping("/send-otp")
    public ApiResponse<OtpService.SendOtpResult> sendOtp(
            @Valid @RequestBody SendOtpRequest request,
            HttpServletRequest servletRequest) {
        authRateLimitService.checkAllowed("send-otp", servletRequest.getRemoteAddr());
        return ApiResponse.success(otpService.sendOtp(request.channel(), request.destination()));
    }

    @PostMapping("/verify-otp")
    public ApiResponse<VerifyOtpResponse> verifyOtp(
            @Valid @RequestBody VerifyOtpRequest request,
            HttpServletRequest servletRequest) {
        authRateLimitService.checkAllowed("verify-otp", servletRequest.getRemoteAddr());
        otpService.verifyOtp(request.channel(), request.destination(), request.code());
        return ApiResponse.success(new VerifyOtpResponse(true, request.channel(), request.destination()));
    }

    @GetMapping("/me")
    public ApiResponse<UserResponse> me(Authentication authentication) {
        return ApiResponse.success(authService.currentUser(authentication.getName()));
    }
}
