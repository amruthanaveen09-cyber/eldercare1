package com.eldercare.controller;

import com.eldercare.dto.Requests.*;
import com.eldercare.model.ConsultationRecord;
import com.eldercare.model.EmergencyReport;
import com.eldercare.service.EmergencyService;
import com.eldercare.service.MedicalService;
import jakarta.validation.Valid;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

/** Emergency support and doctor consultation notes. */
@RestController
@RequestMapping("/api")
public class EmergencyController {

    private final EmergencyService emergencyService;
    private final MedicalService medicalService;

    public EmergencyController(EmergencyService emergencyService, MedicalService medicalService) {
        this.emergencyService = emergencyService;
        this.medicalService = medicalService;
    }

    /** Doctor phone, allergies, current medicines and family contacts of one resident. */
    @GetMapping("/emergency-info/{residentId}")
    public Map<String, Object> info(@PathVariable Long residentId) {
        return emergencyService.emergencyInfo(residentId);
    }

    @GetMapping("/emergencies")
    public List<EmergencyReport> list(@RequestParam(defaultValue = "false") boolean openOnly) {
        return emergencyService.list(openOnly);
    }

    @PostMapping("/emergencies")
    @PreAuthorize("hasAnyRole('CAREGIVER','ADMIN','DOCTOR')")
    public EmergencyReport report(@Valid @RequestBody EmergencyRequest req) {
        return emergencyService.report(req);
    }

    @PutMapping("/emergencies/{id}/status")
    @PreAuthorize("hasAnyRole('ADMIN','DOCTOR')")
    public EmergencyReport updateStatus(@PathVariable Long id, @Valid @RequestBody EmergencyStatusRequest req) {
        return emergencyService.updateStatus(id, req.status(), req.notes());
    }

    // ---------------- consultations ----------------

    @GetMapping("/consultations")
    @PreAuthorize("hasAnyRole('ADMIN','DOCTOR','CAREGIVER')")
    public List<ConsultationRecord> consultations(@RequestParam Long residentId) {
        return medicalService.consultations(residentId);
    }

    @PostMapping("/consultations")
    @PreAuthorize("hasRole('DOCTOR')")
    public ConsultationRecord addConsultation(@Valid @RequestBody ConsultationRequest req) {
        return medicalService.addConsultation(req);
    }
}
