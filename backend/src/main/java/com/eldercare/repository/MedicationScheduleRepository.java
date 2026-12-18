package com.eldercare.repository;

import com.eldercare.model.*;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.LocalDateTime;
import java.util.Collection;
import java.util.List;
import java.util.Optional;

/**
 * Database access for MedicationSchedule. Spring Data JPA writes the SQL for each method
 * automatically from the method name (for example findByUsername -> WHERE username = ?).
 */
public interface MedicationScheduleRepository extends JpaRepository<MedicationSchedule, Long> {

    boolean existsByPrescription_IdAndScheduledAt(Long prescriptionId, LocalDateTime scheduledAt);

    List<MedicationSchedule> findByScheduledAtBetweenOrderByScheduledAtAsc(LocalDateTime from, LocalDateTime to);

    List<MedicationSchedule> findByResident_IdInAndScheduledAtBetweenOrderByScheduledAtAsc(Collection<Long> residentIds, LocalDateTime from, LocalDateTime to);

    List<MedicationSchedule> findByStatusAndScheduledAtBetweenOrderByScheduledAtAsc(DoseStatus status, LocalDateTime from, LocalDateTime to);

    List<MedicationSchedule> findByStatusAndScheduledAtBefore(DoseStatus status, LocalDateTime before);

    List<MedicationSchedule> findByPrescription_IdAndStatusAndScheduledAtAfter(Long prescriptionId, DoseStatus status, LocalDateTime after);

    List<MedicationSchedule> findByPrescription_IdAndStatus(Long prescriptionId, DoseStatus status);

    List<MedicationSchedule> findTop50ByResident_IdOrderByScheduledAtDesc(Long residentId);
}
