package com.eldercare.service;

import com.eldercare.dto.Requests.InventoryRequest;
import com.eldercare.exception.ApiException;
import com.eldercare.model.InventoryItem;
import com.eldercare.model.NotificationType;
import com.eldercare.repository.InventoryRepository;
import com.eldercare.repository.MedicineRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/** Medicine stock: batches, low-stock and expiry alerts. */
@Service
public class InventoryService {

    public static final int EXPIRY_WARNING_DAYS = 30;

    private final InventoryRepository inventoryRepository;
    private final MedicineRepository medicineRepository;
    private final NotificationService notificationService;
    private final AuditService auditService;

    public InventoryService(InventoryRepository inventoryRepository, MedicineRepository medicineRepository,
                            NotificationService notificationService, AuditService auditService) {
        this.inventoryRepository = inventoryRepository;
        this.medicineRepository = medicineRepository;
        this.notificationService = notificationService;
        this.auditService = auditService;
    }

    public List<InventoryItem> all() {
        return inventoryRepository.findAllByOrderByExpiryDateAsc();
    }

    @Transactional
    public InventoryItem save(Long id, InventoryRequest req) {
        InventoryItem item = id == null ? new InventoryItem()
                : inventoryRepository.findById(id).orElseThrow(() -> ApiException.notFound("Stock item"));
        item.setMedicine(medicineRepository.findById(req.medicineId()).orElseThrow(() -> ApiException.notFound("Medicine")));
        item.setBatchNumber(req.batchNumber().trim());
        item.setQuantity(req.quantity());
        item.setMinStockLevel(req.minStockLevel());
        item.setExpiryDate(req.expiryDate());
        item.setSupplier(req.supplier());
        item.setLowStockAlertedOn(null);
        item.setExpiryAlertedOn(null);
        InventoryItem saved = inventoryRepository.save(item);
        auditService.log(id == null ? "STOCK_ADDED" : "STOCK_UPDATED", "InventoryItem", saved.getId(),
                saved.getMedicine().getName() + " batch " + saved.getBatchNumber() + " qty " + saved.getQuantity());
        return saved;
    }

    @Transactional
    public void delete(Long id) {
        InventoryItem item = inventoryRepository.findById(id).orElseThrow(() -> ApiException.notFound("Stock item"));
        inventoryRepository.delete(item);
        auditService.log("STOCK_DELETED", "InventoryItem", id, item.getMedicine().getName() + " batch " + item.getBatchNumber());
    }

    /**
     * After a dose is given, take one unit from the batch that expires first.
     * (Simplification for the demo: one dose = one unit.) Expired batches are never used.
     */
    @Transactional
    public void consumeOneUnit(Long medicineId) {
        LocalDate today = LocalDate.now();
        for (InventoryItem item : inventoryRepository.findByMedicine_IdOrderByExpiryDateAsc(medicineId)) {
            if (item.getQuantity() > 0 && !item.getExpiryDate().isBefore(today)) {
                item.setQuantity(item.getQuantity() - 1);
                inventoryRepository.save(item);
                return;
            }
        }
    }

    /** Lists of items needing attention, for the dashboard and the inventory page. */
    public Map<String, List<InventoryItem>> alerts() {
        LocalDate today = LocalDate.now();
        LocalDate soon = today.plusDays(EXPIRY_WARNING_DAYS);
        List<InventoryItem> items = all();
        Map<String, List<InventoryItem>> map = new LinkedHashMap<>();
        map.put("lowStock", items.stream().filter(i -> i.getQuantity() <= i.getMinStockLevel()).toList());
        map.put("expired", items.stream().filter(i -> i.getExpiryDate().isBefore(today)).toList());
        map.put("expiringSoon", items.stream()
                .filter(i -> !i.getExpiryDate().isBefore(today) && !i.getExpiryDate().isAfter(soon)).toList());
        return map;
    }

    /** Called by the scheduler: notifies administrators at most once a day per batch. */
    @Transactional
    public void checkAndNotify() {
        LocalDate today = LocalDate.now();
        List<String> admins = List.of(AccessService.ADMIN);
        for (InventoryItem i : all()) {
            String name = i.getMedicine().getName() + " (batch " + i.getBatchNumber() + ")";
            if (i.getQuantity() <= i.getMinStockLevel() && !today.equals(i.getLowStockAlertedOn())) {
                notificationService.notifyRoles(admins, NotificationType.LOW_STOCK, "Low stock: " + name,
                        "Only " + i.getQuantity() + " left (minimum " + i.getMinStockLevel() + ").", "/inventory");
                i.setLowStockAlertedOn(today);
            }
            boolean expired = i.getExpiryDate().isBefore(today);
            boolean expiringSoon = !expired && !i.getExpiryDate().isAfter(today.plusDays(EXPIRY_WARNING_DAYS));
            if ((expired || expiringSoon) && !today.equals(i.getExpiryAlertedOn())) {
                notificationService.notifyRoles(admins, NotificationType.MEDICINE_EXPIRY,
                        (expired ? "Expired: " : "Expiring soon: ") + name,
                        "Expiry date " + i.getExpiryDate() + (expired ? ". Remove this batch from use." : "."), "/inventory");
                i.setExpiryAlertedOn(today);
            }
            inventoryRepository.save(i);
        }
    }
}
