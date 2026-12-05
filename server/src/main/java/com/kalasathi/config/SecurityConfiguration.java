package com.kalasathi.config;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.kalasathi.dto.ApiResponse;
import com.kalasathi.repository.UserRepository;
import com.kalasathi.security.JwtAuthenticationFilter;
import com.kalasathi.security.JwtService;
import com.kalasathi.security.PublicRateLimitFilter;
import com.kalasathi.security.RequestCorrelationFilter;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.web.servlet.FilterRegistrationBean;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.security.config.Customizer;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;
import org.springframework.security.web.header.writers.ReferrerPolicyHeaderWriter;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;

import java.util.Arrays;
import java.util.List;

@Configuration(proxyBeanMethods = false)
public class SecurityConfiguration {
    @Bean
    JwtAuthenticationFilter jwtAuthenticationFilter(JwtService jwtService, UserRepository userRepository) {
        return new JwtAuthenticationFilter(jwtService, userRepository);
    }

    @Bean
    RequestCorrelationFilter requestCorrelationFilter() {
        return new RequestCorrelationFilter();
    }

    @Bean
    PublicRateLimitFilter publicRateLimitFilter(
            ObjectProvider<StringRedisTemplate> redisTemplateProvider,
            ObjectMapper objectMapper,
            @Value("${app.rate-limit.public-api.max-requests:60}") int maxRequests,
            @Value("${app.rate-limit.public-api.window-minutes:1}") long windowMinutes) {
        return new PublicRateLimitFilter(
                redisTemplateProvider.getIfAvailable(), objectMapper, maxRequests, windowMinutes);
    }

    @Bean
    SecurityFilterChain securityFilterChain(
            HttpSecurity http,
            RequestCorrelationFilter correlationFilter,
            PublicRateLimitFilter publicRateLimitFilter,
            JwtAuthenticationFilter jwtFilter,
            ObjectMapper objectMapper) throws Exception {
        http
                .csrf(csrf -> csrf.disable())
                .cors(Customizer.withDefaults())
                .headers(headers -> headers
                        .contentTypeOptions(Customizer.withDefaults())
                        .frameOptions(frame -> frame.deny())
                        .referrerPolicy(referrer -> referrer
                                .policy(ReferrerPolicyHeaderWriter.ReferrerPolicy.STRICT_ORIGIN_WHEN_CROSS_ORIGIN))
                        .contentSecurityPolicy(csp -> csp
                                .policyDirectives("default-src 'none'; frame-ancestors 'none'")))
                .sessionManagement(session -> session.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .exceptionHandling(exceptions -> exceptions
                        .authenticationEntryPoint((request, response, exception) -> {
                            String error = (String) request.getAttribute(JwtAuthenticationFilter.AUTH_ERROR_ATTRIBUTE);
                            String code = switch (error == null ? "" : error) {
                                case "INVALID_PAYLOAD" -> "INVALID_TOKEN";
                                case "USER_NOT_FOUND" -> "USER_NOT_FOUND";
                                case "INVALID_TOKEN" -> "INVALID_TOKEN";
                                default -> "AUTH_REQUIRED";
                            };
                            String message = switch (code) {
                                case "INVALID_TOKEN" -> "Token expired or invalid";
                                case "USER_NOT_FOUND" -> "User session not found";
                                default -> "Authentication token missing or invalid";
                            };
                            writeError(response, objectMapper, HttpServletResponse.SC_UNAUTHORIZED, code, message);
                        })
                        .accessDeniedHandler((request, response, exception) ->
                                writeError(response, objectMapper, HttpServletResponse.SC_FORBIDDEN,
                                        "FORBIDDEN", "Access forbidden for this account role.")))
                .authorizeHttpRequests(authorize -> authorize
                        .requestMatchers(HttpMethod.OPTIONS, "/**").permitAll()
                        .requestMatchers("/api/health", "/actuator/health", "/api/media/**",
                                "/api/auth/register", "/api/auth/login", "/api/auth/send-otp", "/api/auth/verify-otp")
                        .permitAll()
                        .requestMatchers("/actuator/**").hasRole("ADMIN")
                        .requestMatchers(HttpMethod.GET, "/api/products", "/api/products/*",
                                "/api/products/*/opportunities", "/api/products/*/wholesale-quote").permitAll()
                        .requestMatchers(HttpMethod.POST, "/api/opportunities", "/api/orders",
                                "/api/orders/*/payment/verify", "/api/orders/*/payment/sandbox-confirm",
                                "/api/orders/webhook")
                        .permitAll()
                        .requestMatchers(HttpMethod.GET, "/api/orders/track/**")
                        .permitAll()
                        .requestMatchers(HttpMethod.GET, "/api/opportunities")
                        .hasAnyRole("ARTISAN", "BUYER", "ADMIN")
                        .requestMatchers("/api/admin/**", "/demo-api/**").hasRole("ADMIN")
                        .requestMatchers(HttpMethod.PATCH, "/api/orders/*/status").hasRole("ADMIN")
                        .requestMatchers(HttpMethod.POST, "/api/products")
                        .hasAnyRole("ARTISAN", "ADMIN")
                        .requestMatchers("/api/products/*/**")
                        .hasAnyRole("ARTISAN", "ADMIN")
                        .requestMatchers(HttpMethod.GET, "/api/orders").hasAnyRole("BUYER", "ADMIN")
                        .anyRequest().authenticated())
                .addFilterBefore(correlationFilter, UsernamePasswordAuthenticationFilter.class)
                .addFilterBefore(publicRateLimitFilter, UsernamePasswordAuthenticationFilter.class)
                .addFilterBefore(jwtFilter, UsernamePasswordAuthenticationFilter.class);
        return http.build();
    }

    @Bean
    FilterRegistrationBean<JwtAuthenticationFilter> jwtFilterServletRegistration(JwtAuthenticationFilter filter) {
        FilterRegistrationBean<JwtAuthenticationFilter> registration = new FilterRegistrationBean<>(filter);
        registration.setEnabled(false);
        return registration;
    }

    @Bean
    FilterRegistrationBean<RequestCorrelationFilter> correlationFilterServletRegistration(
            RequestCorrelationFilter filter) {
        FilterRegistrationBean<RequestCorrelationFilter> registration = new FilterRegistrationBean<>(filter);
        registration.setEnabled(false);
        return registration;
    }

    @Bean
    FilterRegistrationBean<PublicRateLimitFilter> publicRateLimitFilterServletRegistration(
            PublicRateLimitFilter filter) {
        FilterRegistrationBean<PublicRateLimitFilter> registration = new FilterRegistrationBean<>(filter);
        registration.setEnabled(false);
        return registration;
    }

    @Bean
    CorsConfigurationSource corsConfigurationSource(@Value("${app.cors.origin}") String frontendOrigins) {
        List<String> origins = Arrays.stream(frontendOrigins.split(","))
                .map(String::trim)
                .filter(origin -> !origin.isBlank() && !"*".equals(origin))
                .toList();
        if (origins.isEmpty()) {
            throw new IllegalStateException("CORS_ORIGIN must specify at least one explicit origin (not '*').");
        }
        CorsConfiguration configuration = new CorsConfiguration();
        configuration.setAllowedOrigins(origins);
        configuration.setAllowedMethods(List.of("GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"));
        configuration.setAllowedHeaders(List.of("Authorization", "Content-Type", "X-Request-Id"));
        configuration.setExposedHeaders(List.of("X-Request-Id"));
        configuration.setAllowCredentials(true);
        UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
        source.registerCorsConfiguration("/**", configuration);
        return source;
    }

    @Bean
    PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder(10);
    }

    private static void writeError(
            HttpServletResponse response,
            ObjectMapper objectMapper,
            int status,
            String code,
            String message) throws java.io.IOException {
        response.setStatus(status);
        response.setContentType(MediaType.APPLICATION_JSON_VALUE);
        objectMapper.writeValue(response.getOutputStream(), ApiResponse.failure(code, message));
    }
}
