
package com.bakery.controller;

import java.util.List;
import java.util.Map;
import java.util.Optional;

import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.bakery.entity.User;
import com.bakery.exception.UnauthorizedException;
import com.bakery.security.TokenService;
import com.bakery.service.UserService;

@RestController
@RequestMapping("/api/users")
public class UserController {

    private final UserService service;
    private final TokenService tokenService;

    public UserController(UserService service, TokenService tokenService) {
        this.service = service;
        this.tokenService = tokenService;
    }

    @GetMapping("/exists")
    public Map<String, Boolean> ownerExists() {
        return Map.of("ownerExists", service.hasOwner());
    }

    @GetMapping
    public List<User> getAll() {
        return service.getAll();
    }

    @GetMapping("/{id}")
    public Optional<User> getById(@PathVariable Integer id) {
        return service.getById(id);
    }

    @PostMapping
    public User add(@RequestBody User user) {
        return service.save(user);
    }

    @PutMapping("/{id}")
    public User update(
            @PathVariable Integer id,
            @RequestBody User user) {
        return service.update(id, user);
    }

    @PostMapping("/login")
    public Map<String, Object> login(@RequestBody Map<String, String> request) {

        String identifier = request.get("email");
        if (identifier == null || identifier.isBlank()) {
            identifier = request.get("username");
        }
        String password = request.get("password");

        Optional<User> user = service.login(identifier, password);

        if (user.isEmpty()) {
            throw new UnauthorizedException("Invalid email/username or password.");
        }

        User authenticatedUser = user.get();
        String token = tokenService.generateToken(authenticatedUser);

        return Map.of(
                "message", "Login successful.",
                "token", token,
                "tokenType", "Bearer",
                "expiresInSeconds", tokenService.getExpirationSeconds(),
                "user", authenticatedUser);
    }

    @PostMapping("/forgot-password")
    public Map<String, Object> forgotPassword(@RequestBody Map<String, String> request) {
        String identifier = request.get("email");
        if (identifier == null || identifier.isBlank()) {
            identifier = request.get("username");
        }
        String newPassword = request.get("newPassword");

        service.resetPassword(identifier, newPassword);
        return Map.of("message", "Password has been reset successfully. Please log in.");
    }

    @DeleteMapping("/{id}")
    public void delete(@PathVariable Integer id) {
        service.delete(id);
    }
}
