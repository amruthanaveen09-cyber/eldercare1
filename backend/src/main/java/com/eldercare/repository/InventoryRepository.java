package com.eldercare.repository;

import com.eldercare.model.*;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.LocalDateTime;
import java.util.Collection;
import java.util.List;
import java.util.Optional;

/**
 * Database access for InventoryItem. Spring Data JPA writes the SQL for each method
 * automatically from the method name (for example findByUsername -> WHERE username = ?).
 */
public interface InventoryRepository extends JpaRepository<InventoryItem, Long> {

    List<InventoryItem> findAllByOrderByExpiryDateAsc();

    List<InventoryItem> findByMedicine_IdOrderByExpiryDateAsc(Long medicineId);

    boolean existsByMedicine_Id(Long medicineId);
}
