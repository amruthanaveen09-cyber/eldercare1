package com.eldercare.controller;

import com.eldercare.dto.Requests.MedicineRequest;
import com.eldercare.dto.Requests.PrescriptionRequest;
import com.eldercare.exception.ApiException;
import com.eldercare.model.Medicine;
import com.eldercare.model.Prescription;
import com.eldercare.repository.InventoryRepository;
import com.eldercare.repository.MedicationAdministrationRepository;
import com.eldercare.repository.MedicineRepository;
import com.eldercare.repository.PrescriptionRepository;
import com.eldercare.service.AuditService;
import com.eldercare.service.PrescriptionService;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * Medicine catalogue (simple CRUD, so the controller talks to the repository directly)
 * and prescriptions = medicines assigned to residents (through PrescriptionService).
 */
@RestController
@RequestMapping("/api")
public class MedicineController {

    private final MedicineRepository medicineRepository;
    private final PrescriptionRepository prescriptionRepository;
    private final InventoryRepository inventoryRepository;
    private final MedicationAdministrationRepository administrationRepository;
    private final PrescriptionService prescriptionService;
    private final AuditService auditService;

    public MedicineController(MedicineRepository medicineRepository, PrescriptionRepository prescriptionRepository,
                              InventoryRepository inventoryRepository,
                              MedicationAdministrationRepository administrationRepository,
                              PrescriptionService prescriptionService, AuditService auditService) {
        this.medicineRepository = medicineRepository;
        this.prescriptionRepository = prescriptionRepository;
        this.inventoryRepository = inventoryRepository;
        this.administrationRepository = administrationRepository;
        this.prescriptionService = prescriptionService;
        this.auditService = auditService;
    }

    // ---------------- medicine catalogue ----------------

    @GetMapping("/medicines")
    public List<Medicine> medicines() {
        return medicineRepository.findAllByOrderByNameAsc();
    }

    @PostMapping("/medicines")
    @PreAuthorize("hasRole('ADMIN')")
    public Medicine create(@Valid @RequestBody MedicineRequest req) {
        if (medicineRepository.existsByNameIgnoreCase(req.name().trim())) {
            throw ApiException.conflict("A medicine with this name already exists");
        }
        Medicine m = new Medicine();
        copy(req, m);
        Medicine saved = medicineRepository.save(m);
        auditService.log("MEDICINE_CREATED", "Medicine", saved.getId(), saved.getName());
        return saved;
    }

    @PutMapping("/medicines/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public Medicine update(@PathVariable Long id, @Valid @RequestBody MedicineRequest req) {
        Medicine m = medicineRepository.findById(id).orElseThrow(() -> ApiException.notFound("Medicine"));
        copy(req, m);
        Medicine saved = medicineRepository.save(m);
        auditService.log("MEDICINE_UPDATED", "Medicine", id, saved.getName());
        return saved;
    }

    @DeleteMapping("/medicines/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<Void> delete(@PathVariable Long id) {
        Medicine m = medicineRepository.findById(id).orElseThrow(() -> ApiException.notFound("Medicine"));
        if (prescriptionRepository.existsByMedicine_Id(id) || inventoryRepository.existsByMedicine_Id(id)) {
            throw ApiException.conflict("This medicine is used in prescriptions or stock and cannot be deleted");
        }
        medicineRepository.delete(m);
        auditService.log("MEDICINE_DELETED", "Medicine", id, m.getName());
        return ResponseEntity.noContent().build();
    }

    /** Medicine history: every prescription and the latest doses of this medicine. */
    @GetMapping("/medicines/{id}/history")
    @PreAuthorize("hasAnyRole('ADMIN','DOCTOR','MANAGEMENT')")
    public Map<String, Object> history(@PathVariable Long id) {
        Map<String, Object> map = new LinkedHashMap<>();
        map.put("medicine", medicineRepository.findById(id).orElseThrow(() -> ApiException.notFound("Medicine")));
        map.put("prescriptions", prescriptionRepository.findByMedicine_IdOrderByStartDateDesc(id));
        map.put("administrations", administrationRepository.findTop50ByMedicine_IdOrderByScheduledAtDesc(id));
        map.put("stock", inventoryRepository.findByMedicine_IdOrderByExpiryDateAsc(id));
        return map;
    }

    private void copy(MedicineRequest req, Medicine m) {
        m.setName(req.name().trim());
        m.setForm(req.form());
        m.setStrength(req.strength());
        m.setDescription(req.description());
    }

    // ---------------- prescriptions (medicine assigned to a resident) ----------------

    @GetMapping("/prescriptions")
    public List<Prescription> prescriptions(@RequestParam(required = false) Long residentId) {
        return prescriptionService.list(residentId);
    }

    @PostMapping("/prescriptions")
    @PreAuthorize("hasAnyRole('ADMIN','DOCTOR')")
    public Prescription createPrescription(@Valid @RequestBody PrescriptionRequest req) {
        return prescriptionService.save(null, req);
    }

    @PutMapping("/prescriptions/{id}")
    @PreAuthorize("hasAnyRole('ADMIN','DOCTOR')")
    public Prescription updatePrescription(@PathVariable Long id, @Valid @RequestBody PrescriptionRequest req) {
        return prescriptionService.save(id, req);
    }

    @PutMapping("/prescriptions/{id}/discontinue")
    @PreAuthorize("hasAnyRole('ADMIN','DOCTOR')")
    public Prescription discontinue(@PathVariable Long id) {
        return prescriptionService.discontinue(id);
    }

    @DeleteMapping("/prescriptions/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<Void> deletePrescription(@PathVariable Long id) {
        prescriptionService.delete(id);
        return ResponseEntity.noContent().build();
    }
}
