package com.eldercare.repository;

import com.eldercare.model.*;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.LocalDateTime;
import java.util.Collection;
import java.util.List;
import java.util.Optional;

/**
 * Database access for MedicationAdministration. Spring Data JPA writes the SQL for each method
 * automatically from the method name (for example findByUsername -> WHERE username = ?).
 */
public interface MedicationAdministrationRepository extends JpaRepository<MedicationAdministration, Long> {

    boolean existsBySchedule_Id(Long scheduleId);

    List<MedicationAdministration> findBySchedule_IdIn(Collection<Long> scheduleIds);

    List<MedicationAdministration> findTop200ByResident_IdOrderByScheduledAtDesc(Long residentId);

    List<MedicationAdministration> findByScheduledAtBetweenOrderByScheduledAtDesc(LocalDateTime from, LocalDateTime to);

    List<MedicationAdministration> findTop50ByCaregiver_IdOrderByRecordedAtDesc(Long userId);

    boolean existsBySchedule_Prescription_Id(Long prescriptionId);

    List<MedicationAdministration> findTop50ByMedicine_IdOrderByScheduledAtDesc(Long medicineId);
}
