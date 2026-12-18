package com.eldercare.controller;

import com.eldercare.dto.Requests.*;
import com.eldercare.dto.UserInfo;
import com.eldercare.model.AuditLog;
import com.eldercare.repository.AuditLogRepository;
import com.eldercare.service.StaffService;
import jakarta.validation.Valid;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

/** Administrator: login accounts and the audit log. */
@RestController
@RequestMapping("/api")
@PreAuthorize("hasRole('ADMIN')")
public class UserController {

    private final StaffService staffService;
    private final AuditLogRepository auditLogRepository;

    public UserController(StaffService staffService, AuditLogRepository auditLogRepository) {
        this.staffService = staffService;
        this.auditLogRepository = auditLogRepository;
    }

    @GetMapping("/users")
    public List<UserInfo> list() {
        return staffService.listUsers();
    }

    @PostMapping("/users")
    public UserInfo create(@Valid @RequestBody UserCreateRequest req) {
        return staffService.createUser(req);
    }

    @PutMapping("/users/{id}/active")
    public UserInfo setActive(@PathVariable Long id, @Valid @RequestBody ActiveRequest req) {
        return staffService.setActive(id, req.active());
    }

    @PutMapping("/users/{id}/reset-password")
    public Map<String, String> resetPassword(@PathVariable Long id, @Valid @RequestBody ResetPasswordRequest req) {
        staffService.resetPassword(id, req.newPassword());
        return Map.of("message", "Password reset");
    }

    @GetMapping("/audit-logs")
    public List<AuditLog> auditLogs() {
        return auditLogRepository.findTop300ByOrderByCreatedAtDesc();
    }
}
