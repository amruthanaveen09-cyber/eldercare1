package com.eldercare.controller;

import com.eldercare.dto.Requests.*;
import com.eldercare.dto.UserInfo;
import com.eldercare.service.AccessService;
import com.eldercare.service.AuthService;
import com.eldercare.service.StaffService;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

/** Login, logout support, current user and own profile. */
@RestController
@RequestMapping("/api")
public class AuthController {

    private final AuthService authService;
    private final StaffService staffService;
    private final AccessService accessService;

    public AuthController(AuthService authService, StaffService staffService, AccessService accessService) {
        this.authService = authService;
        this.staffService = staffService;
        this.accessService = accessService;
    }

    @GetMapping("/health")
    public Map<String, String> health() {
        return Map.of("status", "UP");
    }

    @PostMapping("/auth/login")
    public Map<String, Object> login(@Valid @RequestBody LoginRequest req) {
        return authService.login(req);
    }

    @PostMapping("/auth/forgot-password")
    public Map<String, String> forgotPassword(@Valid @RequestBody ForgotPasswordRequest req) {
        return authService.forgotPassword(req);
    }

    /** JWT is stateless: logging out means the browser deletes its token. This endpoint only confirms it. */
    @PostMapping("/auth/logout")
    public Map<String, String> logout() {
        return Map.of("message", "Logged out");
    }

    @GetMapping("/auth/me")
    public UserInfo me() {
        return staffService.info(accessService.currentUserEntity());
    }

    @PutMapping("/users/me")
    public UserInfo updateProfile(@Valid @RequestBody ProfileUpdate req) {
        return staffService.updateProfile(req);
    }

    @PutMapping("/users/me/password")
    public Map<String, String> changePassword(@Valid @RequestBody PasswordChange req) {
        staffService.changePassword(req);
        return Map.of("message", "Password changed");
    }
}
