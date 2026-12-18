package com.eldercare.model;

import jakarta.persistence.*;
import java.time.LocalDate;

/**
 * A batch of a medicine in stock.
 * Table: medicine_inventory
 */
@Entity
@Table(name = "medicine_inventory")
public class InventoryItem {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "medicine_id", nullable = false)
    private Medicine medicine;

    @Column(name = "batch_number", nullable = false, length = 50)
    private String batchNumber;

    @Column(name = "quantity", nullable = false)
    private Integer quantity = 0;

    @Column(name = "min_stock_level", nullable = false)
    private Integer minStockLevel = 10;

    @Column(name = "expiry_date", nullable = false)
    private LocalDate expiryDate;

    @Column(name = "supplier", length = 100)
    private String supplier;

    @Column(name = "low_stock_alerted_on")
    private LocalDate lowStockAlertedOn;

    @Column(name = "expiry_alerted_on")
    private LocalDate expiryAlertedOn;

    // ----- getters and setters -----
    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public Medicine getMedicine() { return medicine; }
    public void setMedicine(Medicine medicine) { this.medicine = medicine; }
    public String getBatchNumber() { return batchNumber; }
    public void setBatchNumber(String batchNumber) { this.batchNumber = batchNumber; }
    public Integer getQuantity() { return quantity; }
    public void setQuantity(Integer quantity) { this.quantity = quantity; }
    public Integer getMinStockLevel() { return minStockLevel; }
    public void setMinStockLevel(Integer minStockLevel) { this.minStockLevel = minStockLevel; }
    public LocalDate getExpiryDate() { return expiryDate; }
    public void setExpiryDate(LocalDate expiryDate) { this.expiryDate = expiryDate; }
    public String getSupplier() { return supplier; }
    public void setSupplier(String supplier) { this.supplier = supplier; }
    public LocalDate getLowStockAlertedOn() { return lowStockAlertedOn; }
    public void setLowStockAlertedOn(LocalDate lowStockAlertedOn) { this.lowStockAlertedOn = lowStockAlertedOn; }
    public LocalDate getExpiryAlertedOn() { return expiryAlertedOn; }
    public void setExpiryAlertedOn(LocalDate expiryAlertedOn) { this.expiryAlertedOn = expiryAlertedOn; }
}
