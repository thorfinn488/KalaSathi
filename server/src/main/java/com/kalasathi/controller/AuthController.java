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
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseCookie;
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
            HttpServletRequest servletRequest,
            HttpServletResponse servletResponse) {
        authRateLimitService.checkAllowed("register", servletRequest.getRemoteAddr());
        AuthResponse auth = authService.register(request);
        setAuthCookie(servletRequest, servletResponse, auth.token(), 86400);
        return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.success(auth));
    }

    @PostMapping("/login")
    public ApiResponse<AuthResponse> login(
            @Valid @RequestBody LoginRequest request,
            HttpServletRequest servletRequest,
            HttpServletResponse servletResponse) {
        authRateLimitService.checkAllowed("login", servletRequest.getRemoteAddr());
        AuthResponse auth = authService.login(request);
        setAuthCookie(servletRequest, servletResponse, auth.token(), 86400);
        return ApiResponse.success(auth);
    }

    @PostMapping("/logout")
    public ApiResponse<Void> logout(HttpServletRequest servletRequest, HttpServletResponse servletResponse) {
        setAuthCookie(servletRequest, servletResponse, "", 0);
        return ApiResponse.success(null);
    }

    private static void setAuthCookie(
            HttpServletRequest request,
            HttpServletResponse response,
            String token,
            long maxAgeSeconds) {
        boolean secure = request.isSecure() || "https".equalsIgnoreCase(request.getHeader("X-Forwarded-Proto"));
        ResponseCookie cookie = ResponseCookie.from("kalasathi_token", token)
                .httpOnly(true)
                .secure(secure)
                .sameSite("Lax")
                .path("/")
                .maxAge(maxAgeSeconds)
                .build();
        response.addHeader(HttpHeaders.SET_COOKIE, cookie.toString());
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
            HttpServletRequest servletRequest,
            HttpServletResponse servletResponse) {
        authRateLimitService.checkAllowed("verify-otp", servletRequest.getRemoteAddr());
        otpService.verifyOtp(request.channel(), request.destination(), request.code());
        AuthResponse auth = null;
        if ("phone".equalsIgnoreCase(request.channel())) {
            String digits = request.destination().replaceAll("\\D", "");
            auth = authService.loginByPhone(digits);
            if (auth != null) {
                setAuthCookie(servletRequest, servletResponse, auth.token(), 86400);
            }
        }
        return ApiResponse.success(new VerifyOtpResponse(true, request.channel(), request.destination(), auth));
    }

    @GetMapping("/me")
    public ApiResponse<UserResponse> me(Authentication authentication) {
        return ApiResponse.success(authService.currentUser(authentication.getName()));
    }
}
