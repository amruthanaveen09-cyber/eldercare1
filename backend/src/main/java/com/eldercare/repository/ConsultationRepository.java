package com.eldercare.repository;

import com.eldercare.model.*;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.LocalDateTime;
import java.util.Collection;
import java.util.List;
import java.util.Optional;

/**
 * Database access for ConsultationRecord. Spring Data JPA writes the SQL for each method
 * automatically from the method name (for example findByUsername -> WHERE username = ?).
 */
public interface ConsultationRepository extends JpaRepository<ConsultationRecord, Long> {

    List<ConsultationRecord> findByResident_IdOrderByConsultationDateDesc(Long residentId);

    List<ConsultationRecord> findTop10ByDoctor_IdOrderByConsultationDateDesc(Long doctorId);
}
