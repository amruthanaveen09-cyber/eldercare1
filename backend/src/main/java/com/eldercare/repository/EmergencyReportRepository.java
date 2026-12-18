package com.eldercare.repository;

import com.eldercare.model.*;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.LocalDateTime;
import java.util.Collection;
import java.util.List;
import java.util.Optional;

/**
 * Database access for EmergencyReport. Spring Data JPA writes the SQL for each method
 * automatically from the method name (for example findByUsername -> WHERE username = ?).
 */
public interface EmergencyReportRepository extends JpaRepository<EmergencyReport, Long> {

    List<EmergencyReport> findAllByOrderByReportedAtDesc();

    List<EmergencyReport> findByStatusNotOrderByReportedAtDesc(EmergencyStatus status);

    List<EmergencyReport> findByResident_IdOrderByReportedAtDesc(Long residentId);

    List<EmergencyReport> findByReportedAtBetweenOrderByReportedAtDesc(LocalDateTime from, LocalDateTime to);
}
