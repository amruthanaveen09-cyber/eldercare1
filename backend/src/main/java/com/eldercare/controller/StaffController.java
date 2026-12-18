package com.eldercare.controller;

import com.eldercare.dto.Requests.*;
import com.eldercare.model.*;
import com.eldercare.service.StaffService;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/** Caregiver management and the on-board doctor module. */
@RestController
@RequestMapping("/api")
public class StaffController {

    private final StaffService staffService;

    public StaffController(StaffService staffService) {
        this.staffService = staffService;
    }

    // ---------------- caregivers ----------------

    @GetMapping("/caregivers")
    @PreAuthorize("hasAnyRole('ADMIN','MANAGEMENT')")
    public List<Caregiver> caregivers() {
        return staffService.caregivers();
    }

    @PostMapping("/caregivers")
    @PreAuthorize("hasRole('ADMIN')")
    public Caregiver createCaregiver(@Valid @RequestBody CaregiverRequest req) {
        return staffService.saveCaregiver(null, req);
    }

    @PutMapping("/caregivers/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public Caregiver updateCaregiver(@PathVariable Long id, @Valid @RequestBody CaregiverRequest req) {
        return staffService.saveCaregiver(id, req);
    }

    /** Deactivates (keeps the medication records the caregiver signed). */
    @DeleteMapping("/caregivers/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<Void> deactivateCaregiver(@PathVariable Long id) {
        staffService.deactivateCaregiver(id);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/caregivers/{id}/residents")
    @PreAuthorize("hasAnyRole('ADMIN','MANAGEMENT')")
    public List<Resident> caregiverResidents(@PathVariable Long id) {
        return staffService.caregiverResidents(id);
    }

    @PutMapping("/caregivers/{id}/residents")
    @PreAuthorize("hasRole('ADMIN')")
    public List<Resident> assignResidents(@PathVariable Long id, @Valid @RequestBody AssignResidentsRequest req) {
        return staffService.assignResidents(id, req.residentIds());
    }

    @GetMapping("/caregivers/{id}/activity")
    @PreAuthorize("hasAnyRole('ADMIN','MANAGEMENT')")
    public List<MedicationAdministration> caregiverActivity(@PathVariable Long id) {
        return staffService.caregiverActivity(id);
    }

    // ---------------- doctors ----------------

    /** Everyone can see the doctors and their phone numbers (needed in an emergency). */
    @GetMapping("/doctors")
    public List<Doctor> doctors() {
        return staffService.doctors();
    }

    @GetMapping("/doctors/me")
    @PreAuthorize("hasRole('DOCTOR')")
    public Doctor myProfile() {
        return staffService.myDoctorProfile();
    }

    @PutMapping("/doctors/me")
    @PreAuthorize("hasRole('DOCTOR')")
    public Doctor updateMyProfile(@Valid @RequestBody DoctorSelfUpdate req) {
        return staffService.updateMyDoctorProfile(req);
    }

    @GetMapping("/doctors/{id}")
    public Doctor doctor(@PathVariable Long id) {
        return staffService.doctor(id);
    }

    @PostMapping("/doctors")
    @PreAuthorize("hasRole('ADMIN')")
    public Doctor createDoctor(@Valid @RequestBody DoctorRequest req) {
        return staffService.saveDoctor(null, req);
    }

    @PutMapping("/doctors/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public Doctor updateDoctor(@PathVariable Long id, @Valid @RequestBody DoctorRequest req) {
        return staffService.saveDoctor(id, req);
    }

    @DeleteMapping("/doctors/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<Void> deactivateDoctor(@PathVariable Long id) {
        staffService.deactivateDoctor(id);
        return ResponseEntity.noContent().build();
    }

    @PutMapping("/doctors/{id}/availability")
    @PreAuthorize("hasAnyRole('ADMIN','DOCTOR')")
    public Doctor setAvailability(@PathVariable Long id, @Valid @RequestBody AvailabilityRequest req) {
        return staffService.setAvailability(id, req.availability());
    }

    @GetMapping("/doctors/{id}/residents")
    @PreAuthorize("hasAnyRole('ADMIN','MANAGEMENT')")
    public List<Resident> doctorResidents(@PathVariable Long id) {
        return staffService.doctorResidents(id);
    }
}
