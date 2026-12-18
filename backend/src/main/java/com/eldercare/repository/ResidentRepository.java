package com.eldercare.repository;

import com.eldercare.model.*;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.LocalDateTime;
import java.util.Collection;
import java.util.List;
import java.util.Optional;

/**
 * Database access for Resident. Spring Data JPA writes the SQL for each method
 * automatically from the method name (for example findByUsername -> WHERE username = ?).
 */
public interface ResidentRepository extends JpaRepository<Resident, Long> {

    List<Resident> findByActiveTrueOrderByRoomNumberAsc();

    List<Resident> findByCaregiver_IdAndActiveTrueOrderByRoomNumberAsc(Long caregiverId);

    List<Resident> findByDoctor_IdAndActiveTrueOrderByRoomNumberAsc(Long doctorId);

    List<Resident> findByCaregiver_Id(Long caregiverId);

    List<Resident> findByDoctor_Id(Long doctorId);

    long countByActiveTrue();
}
