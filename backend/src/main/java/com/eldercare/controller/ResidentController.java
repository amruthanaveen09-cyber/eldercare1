package com.eldercare.controller;

import com.eldercare.dto.Requests.ContactRequest;
import com.eldercare.dto.Requests.ResidentRequest;
import com.eldercare.model.EmergencyContact;
import com.eldercare.model.Resident;
import com.eldercare.service.MedicalService;
import com.eldercare.service.ResidentService;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

/** Residents, their emergency contacts and medical history. */
@RestController
@RequestMapping("/api")
public class ResidentController {

    private final ResidentService residentService;
    private final MedicalService medicalService;

    public ResidentController(ResidentService residentService, MedicalService medicalService) {
        this.residentService = residentService;
        this.medicalService = medicalService;
    }

    /** Caregivers and doctors get only their assigned residents. */
    @GetMapping("/residents")
    public List<Resident> list() {
        return residentService.list();
    }

    @GetMapping("/residents/{id}")
    public Resident get(@PathVariable Long id) {
        return residentService.get(id);
    }

    @PostMapping("/residents")
    @PreAuthorize("hasRole('ADMIN')")
    public Resident create(@Valid @RequestBody ResidentRequest req) {
        return residentService.save(null, req);
    }

    @PutMapping("/residents/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public Resident update(@PathVariable Long id, @Valid @RequestBody ResidentRequest req) {
        return residentService.save(id, req);
    }

    @DeleteMapping("/residents/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<Void> delete(@PathVariable Long id) {
        residentService.deactivate(id);
        return ResponseEntity.noContent().build();
    }

    /** Medical history is restricted: management staff cannot read it. */
    @GetMapping("/residents/{id}/history")
    @PreAuthorize("hasAnyRole('ADMIN','DOCTOR','CAREGIVER')")
    public Map<String, Object> history(@PathVariable Long id) {
        return medicalService.history(id);
    }

    @GetMapping("/residents/{id}/contacts")
    public List<EmergencyContact> contacts(@PathVariable Long id) {
        return residentService.contacts(id);
    }

    @PostMapping("/residents/{id}/contacts")
    @PreAuthorize("hasRole('ADMIN')")
    public EmergencyContact addContact(@PathVariable Long id, @Valid @RequestBody ContactRequest req) {
        return residentService.saveContact(id, null, req);
    }

    @PutMapping("/emergency-contacts/{contactId}")
    @PreAuthorize("hasRole('ADMIN')")
    public EmergencyContact updateContact(@PathVariable Long contactId, @Valid @RequestBody ContactRequest req) {
        return residentService.saveContact(null, contactId, req);
    }

    @DeleteMapping("/emergency-contacts/{contactId}")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<Void> deleteContact(@PathVariable Long contactId) {
        residentService.deleteContact(contactId);
        return ResponseEntity.noContent().build();
    }
}
