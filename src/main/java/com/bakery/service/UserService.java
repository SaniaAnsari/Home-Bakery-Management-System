
package com.bakery.service;

import java.security.SecureRandom;
import java.util.ArrayList;
import java.util.Base64;
import java.util.List;
import java.util.Optional;

import javax.crypto.SecretKeyFactory;
import javax.crypto.spec.PBEKeySpec;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.bakery.entity.User;
import com.bakery.repository.UserRepository;

@Service
public class UserService {

    private final UserRepository repository;
    private final SecureRandom secureRandom = new SecureRandom();

    public UserService(UserRepository repository) {
        this.repository = repository;
    }

    // Hash password before saving.
    private String hashPassword(String password) {

        try {
            byte[] salt = new byte[16];
            secureRandom.nextBytes(salt);

            PBEKeySpec spec = new PBEKeySpec(
                    password.toCharArray(), salt, 120000, 256);

            SecretKeyFactory factory =
                    SecretKeyFactory.getInstance("PBKDF2WithHmacSHA256");

            byte[] hash = factory.generateSecret(spec).getEncoded();
            spec.clearPassword();

            return Base64.getEncoder().encodeToString(salt)
                    + ":" + Base64.getEncoder().encodeToString(hash);

        } catch (Exception e) {
            throw new RuntimeException("Password hashing failed.");
        }
    }

    // Verify login password.
    private boolean verifyPassword(String password, String storedHash) {

        if (password == null || storedHash == null) {
            return false;
        }

        try {
            String[] parts = storedHash.split(":");

            if (parts.length != 2) {
                return false;
            }

            byte[] salt = Base64.getDecoder().decode(parts[0]);
            byte[] expectedHash = Base64.getDecoder().decode(parts[1]);

            PBEKeySpec spec = new PBEKeySpec(
                    password.toCharArray(), salt, 120000, 256);

            SecretKeyFactory factory =
                    SecretKeyFactory.getInstance("PBKDF2WithHmacSHA256");

            byte[] actualHash = factory.generateSecret(spec).getEncoded();
            spec.clearPassword();

            if (actualHash.length != expectedHash.length) {
                return false;
            }

            int difference = 0;

            for (int i = 0; i < actualHash.length; i++) {
                difference |= actualHash[i] ^ expectedHash[i];
            }

            return difference == 0;

        } catch (Exception e) {
            return false;
        }
    }

    // Never return password hash in API response.
    private User safeResponse(User user) {

        User response = new User();

        response.setUserId(user.getUserId());
        response.setOwnerName(user.getOwnerName());
        response.setUsername(user.getUsername());
        response.setEmail(user.getEmail());
        response.setCreatedAt(user.getCreatedAt());
        response.setPasswordHash(null);

        return response;
    }

    public List<User> getAll() {

        List<User> result = new ArrayList<>();

        for (User user : repository.findAll()) {
            result.add(safeResponse(user));
        }

        return result;
    }

    public boolean hasOwner() {
        return repository.count() > 0;
    }

    public Optional<User> getById(Integer id) {

        return repository.findById(id)
                .map(this::safeResponse);
    }

    // Register only one owner account.
    @Transactional
    public User save(User user) {

        if (repository.count() > 0) {
            throw new IllegalStateException(
                    "Owner account already exists. Only one owner account is allowed.");
        }

        if (user.getOwnerName() == null
                || user.getOwnerName().isBlank()) {
            throw new RuntimeException("Owner name is required.");
        }

        if (user.getUsername() == null
                || user.getUsername().isBlank()) {
            throw new RuntimeException("Username is required.");
        }

        if (user.getPasswordHash() == null
                || user.getPasswordHash().length() < 8) {
            throw new RuntimeException(
                    "Password must contain at least 8 characters.");
        }

        String username = user.getUsername().trim();

        if (repository.existsByUsername(username)) {
            throw new RuntimeException("Username already exists.");
        }

        user.setOwnerName(user.getOwnerName().trim());
        user.setUsername(username);
        user.setPasswordHash(hashPassword(user.getPasswordHash()));

        if (user.getCreatedAt() == null) {
            user.setCreatedAt(java.time.LocalDateTime.now());
        }

        return safeResponse(repository.save(user));
    }

    // Update existing owner details.
    @Transactional
    public User update(Integer id, User updatedUser) {

        User existing = repository.findById(id)
                .orElseThrow(() -> new RuntimeException("Owner not found."));

        if (updatedUser.getOwnerName() == null
                || updatedUser.getOwnerName().isBlank()) {
            throw new RuntimeException("Owner name is required.");
        }

        if (updatedUser.getUsername() == null
                || updatedUser.getUsername().isBlank()) {
            throw new RuntimeException("Username is required.");
        }

        String username = updatedUser.getUsername().trim();

        Optional<User> sameUsername =
                repository.findByUsername(username);

        if (sameUsername.isPresent()
                && !sameUsername.get().getUserId().equals(id)) {
            throw new RuntimeException("Username already exists.");
        }

        existing.setOwnerName(updatedUser.getOwnerName().trim());
        existing.setUsername(username);
        existing.setEmail(updatedUser.getEmail());

        String newPassword = updatedUser.getPasswordHash();

        if (newPassword != null && !newPassword.isBlank()) {

            if (newPassword.length() < 8) {
                throw new RuntimeException(
                        "New password must contain at least 8 characters.");
            }

            existing.setPasswordHash(hashPassword(newPassword));
        }

        return safeResponse(repository.save(existing));
    }

    // Owner login (supports username or email).
    public Optional<User> login(String identifier, String password) {

        if (identifier == null || identifier.isBlank() || password == null) {
            return Optional.empty();
        }

        String trimmed = identifier.trim();
        Optional<User> candidate = repository.findByUsername(trimmed);
        if (candidate.isEmpty()) {
            candidate = repository.findByEmailIgnoreCase(trimmed);
        }

        return candidate
                .filter(user ->
                        verifyPassword(password, user.getPasswordHash()))
                .map(this::safeResponse);
    }

    // Reset owner password by email or username.
    @Transactional
    public User resetPassword(String identifier, String newPassword) {

        if (identifier == null || identifier.isBlank()) {
            throw new RuntimeException("Email or username is required.");
        }

        if (newPassword == null || newPassword.length() < 8) {
            throw new RuntimeException(
                    "New password must contain at least 8 characters.");
        }

        String trimmed = identifier.trim();
        Optional<User> candidate = repository.findByEmailIgnoreCase(trimmed);
        if (candidate.isEmpty()) {
            candidate = repository.findByUsername(trimmed);
        }

        User existing = candidate.orElseThrow(
                () -> new RuntimeException("No account found with that email or username."));

        existing.setPasswordHash(hashPassword(newPassword));
        return safeResponse(repository.save(existing));
    }

    // Owner account cannot be deleted.
    @Transactional
    public void delete(Integer id) {

        repository.findById(id)
                .orElseThrow(() -> new RuntimeException("Owner not found."));

        throw new IllegalStateException(
                "Owner account cannot be deleted. Update owner details instead.");
    }
}
