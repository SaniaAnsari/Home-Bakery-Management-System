package com.bakery.security;

import java.util.Optional;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import org.springframework.web.servlet.HandlerInterceptor;

import com.bakery.exception.UnauthorizedException;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;

/**
 * Protects /api/** routes with Bearer token verification while keeping login and initial owner setup public.
 */
@Component
public class AuthInterceptor implements HandlerInterceptor {

    private final TokenService tokenService;
    private final boolean authEnabled;

    public AuthInterceptor(
            TokenService tokenService,
            @Value("${bakery.auth.enabled:true}") boolean authEnabled) {
        this.tokenService = tokenService;
        this.authEnabled = authEnabled;
    }

    @Override
    public boolean preHandle(
            HttpServletRequest request,
            HttpServletResponse response,
            Object handler) {

        if (!authEnabled || "OPTIONS".equalsIgnoreCase(request.getMethod())) {
            return true;
        }

        String path = request.getRequestURI();
        String method = request.getMethod();

        if (isPublicEndpoint(path, method)) {
            return true;
        }

        String authHeader = request.getHeader("Authorization");
        if (authHeader == null || !authHeader.startsWith("Bearer ")) {
            throw new UnauthorizedException("Authorization Bearer token is required.");
        }

        String token = authHeader.substring(7).trim();
        Optional<String> username = tokenService.validateAndExtractUsername(token);
        if (username.isEmpty()) {
            throw new UnauthorizedException("Invalid or expired authentication token.");
        }

        request.setAttribute("authenticatedUsername", username.get());
        return true;
    }

    private boolean isPublicEndpoint(String path, String method) {
        if ("/hello".equals(path) || "/error".equals(path)) {
            return true;
        }
        if ("GET".equalsIgnoreCase(method) && "/api/users/exists".equals(path)) {
            return true;
        }
        if ("POST".equalsIgnoreCase(method)
                && ("/api/users/login".equals(path)
                        || "/api/users".equals(path)
                        || "/api/users/forgot-password".equals(path))) {
            return true;
        }
        return false;
    }
}
