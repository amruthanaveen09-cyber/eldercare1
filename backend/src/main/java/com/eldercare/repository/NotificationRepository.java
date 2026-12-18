package com.eldercare.repository;

import com.eldercare.model.*;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.LocalDateTime;
import java.util.Collection;
import java.util.List;
import java.util.Optional;

/**
 * Database access for Notification. Spring Data JPA writes the SQL for each method
 * automatically from the method name (for example findByUsername -> WHERE username = ?).
 */
public interface NotificationRepository extends JpaRepository<Notification, Long> {

    List<Notification> findTop100ByRecipient_IdOrderByCreatedAtDesc(Long userId);

    long countByRecipient_IdAndReadFlagFalse(Long userId);

    List<Notification> findByRecipient_IdAndReadFlagFalse(Long userId);

    List<Notification> findByRecipient_IdAndCreatedAtAfterOrderByCreatedAtAsc(Long userId, LocalDateTime after);
}
