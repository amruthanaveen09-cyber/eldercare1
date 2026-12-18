package com.eldercare.repository;

import com.eldercare.model.*;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.LocalDateTime;
import java.util.Collection;
import java.util.List;
import java.util.Optional;

/**
 * Database access for Prescription. Spring Data JPA writes the SQL for each method
 * automatically from the method name (for example findByUsername -> WHERE username = ?).
 */
public interface PrescriptionRepository extends JpaRepository<Prescription, Long> {

    List<Prescription> findByResident_IdOrderByStartDateDesc(Long residentId);

    List<Prescription> findByStatus(PrescriptionStatus status);

    List<Prescription> findByMedicine_IdOrderByStartDateDesc(Long medicineId);

    List<Prescription> findAllByOrderByIdDesc();

    boolean existsByMedicine_Id(Long medicineId);

    List<Prescription> findByResident_IdAndStatus(Long residentId, PrescriptionStatus status);
}
