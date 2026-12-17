package com.bakery.security;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Instant;
import java.util.Base64;
import java.util.Optional;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import com.bakery.entity.User;

/**
 * Generates and verifies HMAC-SHA256 signed bearer tokens without external dependencies.
 */
@Service
public class TokenService {

    private static final String HMAC_ALGORITHM = "HmacSHA256";

    private final byte[] secretBytes;
    private final long expirationSeconds;

    public TokenService(
            @Value("${bakery.auth.secret:bakery-local-dev-secret-change-in-production-2026}") String secret,
            @Value("${bakery.auth.expiration-seconds:86400}") long expirationSeconds) {
        this.secretBytes = secret.getBytes(StandardCharsets.UTF_8);
        this.expirationSeconds = expirationSeconds;
    }

    /**
     * Issues a signed bearer token for the authenticated owner.
     */
    public String generateToken(User user) {
        if (user == null || user.getUserId() == null || user.getUsername() == null) {
            throw new IllegalArgumentException("Valid user details are required to issue a token.");
        }
        long expiresAt = Instant.now().getEpochSecond() + expirationSeconds;
        String payload = user.getUserId() + ":" + user.getUsername() + ":" + expiresAt;
        String encodedPayload = Base64.getUrlEncoder().withoutPadding()
                .encodeToString(payload.getBytes(StandardCharsets.UTF_8));
        String signature = sign(encodedPayload);
        return encodedPayload + "." + signature;
    }

    /**
     * Verifies token signature and expiry, returning the embedded username if valid.
     */
    public Optional<String> validateAndExtractUsername(String token) {
        if (token == null || token.isBlank()) {
            return Optional.empty();
        }

        String[] parts = token.split("\\.");
        if (parts.length != 2) {
            return Optional.empty();
        }

        String encodedPayload = parts[0];
        String providedSignature = parts[1];
        String expectedSignature = sign(encodedPayload);

        if (!MessageDigest.isEqual(
                providedSignature.getBytes(StandardCharsets.UTF_8),
                expectedSignature.getBytes(StandardCharsets.UTF_8))) {
            return Optional.empty();
        }

        try {
            String payload = new String(
                    Base64.getUrlDecoder().decode(encodedPayload),
                    StandardCharsets.UTF_8);
            String[] fields = payload.split(":", 3);
            if (fields.length != 3) {
                return Optional.empty();
            }

            long expiresAt = Long.parseLong(fields[2]);
            if (Instant.now().getEpochSecond() > expiresAt) {
                return Optional.empty();
            }

            return fields[1].isBlank() ? Optional.empty() : Optional.of(fields[1]);
        } catch (Exception ex) {
            return Optional.empty();
        }
    }

    public long getExpirationSeconds() {
        return expirationSeconds;
    }

    private String sign(String data) {
        try {
            Mac mac = Mac.getInstance(HMAC_ALGORITHM);
            mac.init(new SecretKeySpec(secretBytes, HMAC_ALGORITHM));
            byte[] signatureBytes = mac.doFinal(data.getBytes(StandardCharsets.UTF_8));
            return Base64.getUrlEncoder().withoutPadding().encodeToString(signatureBytes);
        } catch (Exception ex) {
            throw new IllegalStateException("Failed to sign authentication token.", ex);
        }
    }
}
