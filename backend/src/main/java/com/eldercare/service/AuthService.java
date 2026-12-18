package com.eldercare.service;

import com.eldercare.dto.Requests.ForgotPasswordRequest;
import com.eldercare.dto.Requests.LoginRequest;
import com.eldercare.exception.ApiException;
import com.eldercare.model.NotificationType;
import com.eldercare.model.User;
import com.eldercare.repository.UserRepository;
import com.eldercare.security.JwtUtil;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Map;

/** Login (checks the BCrypt hash, returns a JWT) and the "forgot password" request. */
@Service
public class AuthService {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtUtil jwtUtil;
    private final StaffService staffService;
    private final NotificationService notificationService;
    private final AuditService auditService;

    public AuthService(UserRepository userRepository, PasswordEncoder passwordEncoder, JwtUtil jwtUtil,
                       StaffService staffService, NotificationService notificationService, AuditService auditService) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtUtil = jwtUtil;
        this.staffService = staffService;
        this.notificationService = notificationService;
        this.auditService = auditService;
    }

    @Transactional
    public Map<String, Object> login(LoginRequest req) {
        String username = req.username().trim().toLowerCase();
        User user = userRepository.findByUsername(username).orElse(null);
        // Same message for "no such user" and "wrong password", so attackers cannot guess usernames.
        if (user == null || !passwordEncoder.matches(req.password(), user.getPassword())) {
            auditService.log("LOGIN_FAILED", "User", null, "username: " + username);
            throw new ApiException(HttpStatus.UNAUTHORIZED, "Invalid username or password");
        }
        if (!Boolean.TRUE.equals(user.getActive())) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "This account is deactivated. Please contact the administrator.");
        }
        String token = jwtUtil.generateToken(user.getUsername(), user.getRole().getName());
        auditService.log("LOGIN", "User", user.getId(), user.getUsername());
        return Map.of("token", token, "user", staffService.info(user));
    }

    /**
     * There is no e-mail server in this demo, so a reset request notifies the administrators,
     * who then set a new password in Settings > User accounts.
     */
    @Transactional
    public Map<String, String> forgotPassword(ForgotPasswordRequest req) {
        String username = req.username().trim().toLowerCase();
        userRepository.findByUsername(username).ifPresent(u -> {
            notificationService.notifyRoles(List.of(AccessService.ADMIN), NotificationType.GENERAL,
                    "Password reset requested: " + u.getUsername(),
                    (u.getFullName() + " asked for a password reset. " + (req.message() == null ? "" : req.message())).trim(),
                    "/settings");
            auditService.log("PASSWORD_RESET_REQUESTED", "User", u.getId(), u.getUsername());
        });
        return Map.of("message", "If this username exists, the administrator has been notified and will reset your password.");
    }
}
