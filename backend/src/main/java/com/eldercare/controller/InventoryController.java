package com.eldercare.controller;

import com.eldercare.dto.Requests.InventoryRequest;
import com.eldercare.model.InventoryItem;
import com.eldercare.service.InventoryService;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

/** Medicine stock management. */
@RestController
@RequestMapping("/api/inventory")
public class InventoryController {

    private final InventoryService inventoryService;

    public InventoryController(InventoryService inventoryService) {
        this.inventoryService = inventoryService;
    }

    @GetMapping
    public List<InventoryItem> list() {
        return inventoryService.all();
    }

    @GetMapping("/alerts")
    public Map<String, List<InventoryItem>> alerts() {
        return inventoryService.alerts();
    }

    @PostMapping
    @PreAuthorize("hasRole('ADMIN')")
    public InventoryItem create(@Valid @RequestBody InventoryRequest req) {
        return inventoryService.save(null, req);
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public InventoryItem update(@PathVariable Long id, @Valid @RequestBody InventoryRequest req) {
        return inventoryService.save(id, req);
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<Void> delete(@PathVariable Long id) {
        inventoryService.delete(id);
        return ResponseEntity.noContent().build();
    }
}
