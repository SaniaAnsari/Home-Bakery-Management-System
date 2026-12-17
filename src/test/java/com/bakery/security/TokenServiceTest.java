package com.bakery.security;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.Optional;

import org.junit.jupiter.api.Test;

import com.bakery.entity.User;

class TokenServiceTest {

    @Test
    void generateAndValidateTokenSuccess() {
        TokenService service = new TokenService("test-secret-key-123456", 3600);
        User user = new User();
        user.setUserId(1);
        user.setUsername("owner");

        String token = service.generateToken(user);
        Optional<String> extracted = service.validateAndExtractUsername(token);

        assertTrue(extracted.isPresent());
        assertEquals("owner", extracted.get());
    }

    @Test
    void rejectsTamperedToken() {
        TokenService service = new TokenService("test-secret-key-123456", 3600);
        User user = new User();
        user.setUserId(1);
        user.setUsername("owner");

        String token = service.generateToken(user) + "tamper";
        assertTrue(service.validateAndExtractUsername(token).isEmpty());
    }

    @Test
    void rejectsExpiredToken() {
        TokenService service = new TokenService("test-secret-key-123456", -10);
        User user = new User();
        user.setUserId(1);
        user.setUsername("owner");

        String token = service.generateToken(user);
        assertTrue(service.validateAndExtractUsername(token).isEmpty());
    }
}
