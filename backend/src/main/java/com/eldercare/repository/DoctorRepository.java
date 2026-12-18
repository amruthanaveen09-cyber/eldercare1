package com.eldercare.repository;

import com.eldercare.model.*;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.LocalDateTime;
import java.util.Collection;
import java.util.List;
import java.util.Optional;

/**
 * Database access for Doctor. Spring Data JPA writes the SQL for each method
 * automatically from the method name (for example findByUsername -> WHERE username = ?).
 */
public interface DoctorRepository extends JpaRepository<Doctor, Long> {

    Optional<Doctor> findByUser_Id(Long userId);

    List<Doctor> findByActiveTrueOrderByFullNameAsc();

    List<Doctor> findAllByOrderByFullNameAsc();

    long countByActiveTrue();
}
