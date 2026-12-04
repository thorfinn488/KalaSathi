package com.kalasathi.security;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.slf4j.MDC;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.UUID;

/**
 * Assigns a per-request correlation ID to SLF4J MDC and logs security/server failure responses.
 */
public class RequestCorrelationFilter extends OncePerRequestFilter {
    public static final String REQUEST_ID_HEADER = "X-Request-Id";
    private static final Logger logger = LoggerFactory.getLogger(RequestCorrelationFilter.class);

    @Override
    protected void doFilterInternal(
            HttpServletRequest request,
            HttpServletResponse response,
            FilterChain filterChain) throws ServletException, IOException {
        String incomingId = request.getHeader(REQUEST_ID_HEADER);
        String requestId = incomingId != null && !incomingId.isBlank() && incomingId.length() <= 64
                ? incomingId.trim()
                : UUID.randomUUID().toString();
        long startNanos = System.nanoTime();
        MDC.put("requestId", requestId);
        response.setHeader(REQUEST_ID_HEADER, requestId);
        try {
            filterChain.doFilter(request, response);
        } finally {
            int status = response.getStatus();
            long elapsedMs = (System.nanoTime() - startNanos) / 1_000_000L;
            if (status == 401 || status == 403 || status == 429) {
                logger.warn("Security event method={} path={} status={} ip={} durationMs={}",
                        request.getMethod(), request.getRequestURI(), status, request.getRemoteAddr(), elapsedMs);
            } else if (status >= 500) {
                logger.error("Server error method={} path={} status={} durationMs={}",
                        request.getMethod(), request.getRequestURI(), status, elapsedMs);
            }
            MDC.remove("requestId");
        }
    }
}
