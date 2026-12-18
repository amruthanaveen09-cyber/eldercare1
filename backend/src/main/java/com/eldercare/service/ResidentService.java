package com.eldercare.service;

import com.eldercare.dto.Requests.ContactRequest;
import com.eldercare.dto.Requests.ResidentRequest;
import com.eldercare.exception.ApiException;
import com.eldercare.model.*;
import com.eldercare.repository.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.util.List;

/** Resident records and their emergency contacts. */
@Service
public class ResidentService {

    private final ResidentRepository residentRepository;
    private final DoctorRepository doctorRepository;
    private final CaregiverRepository caregiverRepository;
    private final PrescriptionRepository prescriptionRepository;
    private final EmergencyContactRepository contactRepository;
    private final ScheduleService scheduleService;
    private final AccessService accessService;
    private final AuditService auditService;

    public ResidentService(ResidentRepository residentRepository, DoctorRepository doctorRepository,
                           CaregiverRepository caregiverRepository, PrescriptionRepository prescriptionRepository,
                           EmergencyContactRepository contactRepository, ScheduleService scheduleService,
                           AccessService accessService, AuditService auditService) {
        this.residentRepository = residentRepository;
        this.doctorRepository = doctorRepository;
        this.caregiverRepository = caregiverRepository;
        this.prescriptionRepository = prescriptionRepository;
        this.contactRepository = contactRepository;
        this.scheduleService = scheduleService;
        this.accessService = accessService;
        this.auditService = auditService;
    }

    public List<Resident> list() {
        return accessService.visibleResidents();
    }

    public Resident get(Long id) {
        accessService.checkResident(id);
        return residentRepository.findById(id).orElseThrow(() -> ApiException.notFound("Resident"));
    }

    @Transactional
    public Resident save(Long id, ResidentRequest req) {
        if (req.admissionDate().isAfter(LocalDate.now().plusDays(1))) {
            throw ApiException.badRequest("Admission date cannot be in the future");
        }
        Resident r = id == null ? new Resident()
                : residentRepository.findById(id).orElseThrow(() -> ApiException.notFound("Resident"));
        r.setFullName(req.fullName().trim());
        r.setDateOfBirth(req.dateOfBirth());
        r.setGender(req.gender());
        r.setRoomNumber(req.roomNumber().trim());
        r.setContactNumber(req.contactNumber());
        r.setAdmissionDate(req.admissionDate());
        r.setEmergencyContactName(req.emergencyContactName());
        r.setEmergencyContactNumber(req.emergencyContactNumber());
        r.setBloodGroup(req.bloodGroup() == null || req.bloodGroup().isBlank() ? null : req.bloodGroup());
        r.setAllergies(req.allergies());
        r.setMedicalConditions(req.medicalConditions());
        r.setMedicalNotes(req.medicalNotes());
        r.setPhotoUrl(req.photoUrl());
        r.setDoctor(req.doctorId() == null ? null
                : doctorRepository.findById(req.doctorId()).orElseThrow(() -> ApiException.notFound("Doctor")));
        r.setCaregiver(req.caregiverId() == null ? null
                : caregiverRepository.findById(req.caregiverId()).orElseThrow(() -> ApiException.notFound("Caregiver")));
        if (id == null) {
            r.setActive(true);
        }
        Resident saved = residentRepository.save(r);
        auditService.log(id == null ? "RESIDENT_CREATED" : "RESIDENT_UPDATED", "Resident", saved.getId(),
                saved.getFullName() + ", room " + saved.getRoomNumber());
        return saved;
    }

    /**
     * "Delete" keeps the medical history (it is a legal record) and marks the resident inactive.
     * Their active prescriptions are discontinued and future doses removed.
     */
    @Transactional
    public void deactivate(Long id) {
        Resident r = residentRepository.findById(id).orElseThrow(() -> ApiException.notFound("Resident"));
        r.setActive(false);
        residentRepository.save(r);
        for (Prescription p : prescriptionRepository.findByResident_IdAndStatus(id, PrescriptionStatus.ACTIVE)) {
            p.setStatus(PrescriptionStatus.DISCONTINUED);
            p.setEndDate(LocalDate.now());
            prescriptionRepository.save(p);
            scheduleService.refreshPrescription(p);
        }
        auditService.log("RESIDENT_REMOVED", "Resident", id, r.getFullName() + " marked inactive (history kept)");
    }

    // ---------------- emergency contacts ----------------

    public List<EmergencyContact> contacts(Long residentId) {
        accessService.checkResident(residentId);
        return contactRepository.findByResident_IdOrderByPrimaryContactDesc(residentId);
    }

    @Transactional
    public EmergencyContact saveContact(Long residentId, Long contactId, ContactRequest req) {
        EmergencyContact c;
        if (contactId == null) {
            c = new EmergencyContact();
            c.setResident(residentRepository.findById(residentId).orElseThrow(() -> ApiException.notFound("Resident")));
        } else {
            c = contactRepository.findById(contactId).orElseThrow(() -> ApiException.notFound("Contact"));
        }
        c.setName(req.name().trim());
        c.setRelationship(req.relationship());
        c.setPhone(req.phone().trim());
        c.setAlternatePhone(req.alternatePhone());
        c.setPrimaryContact(Boolean.TRUE.equals(req.primaryContact()));
        EmergencyContact saved = contactRepository.save(c);
        auditService.log(contactId == null ? "CONTACT_ADDED" : "CONTACT_UPDATED", "EmergencyContact", saved.getId(),
                saved.getName() + " for " + saved.getResident().getFullName());
        return saved;
    }

    @Transactional
    public void deleteContact(Long contactId) {
        EmergencyContact c = contactRepository.findById(contactId).orElseThrow(() -> ApiException.notFound("Contact"));
        contactRepository.delete(c);
        auditService.log("CONTACT_DELETED", "EmergencyContact", contactId, c.getName());
    }
}
