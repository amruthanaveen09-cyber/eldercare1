package com.eldercare.service;

import com.eldercare.model.AuditLog;
import com.eldercare.model.User;
import com.eldercare.repository.AuditLogRepository;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;

/** Writes an audit trail entry (who did what, when) for every important change. */
@Service
public class AuditService {

    private final AuditLogRepository auditLogRepository;

    public AuditService(AuditLogRepository auditLogRepository) {
        this.auditLogRepository = auditLogRepository;
    }

    public void log(String action, String entityType, Long entityId, String details) {
        AuditLog entry = new AuditLog();
        entry.setUsername(currentUsername());
        entry.setAction(action);
        entry.setEntityType(entityType);
        entry.setEntityId(entityId);
        if (details != null && details.length() > 500) {
            details = details.substring(0, 497) + "...";
        }
        entry.setDetails(details);
        auditLogRepository.save(entry);
    }

    private String currentUsername() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth != null && auth.getPrincipal() instanceof User user) {
            return user.getUsername();
        }
        return "system";
    }
}
