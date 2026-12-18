package com.eldercare.service;

import com.eldercare.dto.Requests.PrescriptionRequest;
import com.eldercare.exception.ApiException;
import com.eldercare.model.*;
import com.eldercare.repository.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Set;

/**
 * Assigning medicines to residents. Only administrators and doctors may create or change
 * medication instructions, and each one should reference a valid prescription.
 */
@Service
public class PrescriptionService {

    private final PrescriptionRepository prescriptionRepository;
    private final ResidentRepository residentRepository;
    private final MedicineRepository medicineRepository;
    private final DoctorRepository doctorRepository;
    private final MedicationAdministrationRepository administrationRepository;
    private final ScheduleService scheduleService;
    private final AccessService accessService;
    private final AuditService auditService;

    public PrescriptionService(PrescriptionRepository prescriptionRepository, ResidentRepository residentRepository,
                               MedicineRepository medicineRepository, DoctorRepository doctorRepository,
                               MedicationAdministrationRepository administrationRepository,
                               ScheduleService scheduleService, AccessService accessService, AuditService auditService) {
        this.prescriptionRepository = prescriptionRepository;
        this.residentRepository = residentRepository;
        this.medicineRepository = medicineRepository;
        this.doctorRepository = doctorRepository;
        this.administrationRepository = administrationRepository;
        this.scheduleService = scheduleService;
        this.accessService = accessService;
        this.auditService = auditService;
    }

    public List<Prescription> list(Long residentId) {
        if (residentId != null) {
            accessService.checkResident(residentId);
            return prescriptionRepository.findByResident_IdOrderByStartDateDesc(residentId);
        }
        Set<Long> ids = accessService.visibleResidentIds();
        List<Prescription> all = prescriptionRepository.findAllByOrderByIdDesc();
        return ids == null ? all : all.stream().filter(p -> ids.contains(p.getResident().getId())).toList();
    }

    @Transactional
    public Prescription save(Long id, PrescriptionRequest req) {
        ScheduleService.parseTimes(req.scheduleTimes()); // validates the times
        if (req.endDate() != null && req.endDate().isBefore(req.startDate())) {
            throw ApiException.badRequest("End date cannot be before the start date");
        }
        Prescription p;
        if (id == null) {
            p = new Prescription();
            Resident resident = residentRepository.findById(req.residentId())
                    .orElseThrow(() -> ApiException.notFound("Resident"));
            if (!Boolean.TRUE.equals(resident.getActive())) {
                throw ApiException.badRequest("This resident is no longer active");
            }
            p.setResident(resident);
            p.setStatus(PrescriptionStatus.ACTIVE);
            p.setCreatedAt(LocalDateTime.now());
        } else {
            p = prescriptionRepository.findById(id).orElseThrow(() -> ApiException.notFound("Prescription"));
            if (!p.getResident().getId().equals(req.residentId())) {
                throw ApiException.badRequest("The resident of a prescription cannot be changed. Create a new prescription instead.");
            }
            if (p.getStatus() != PrescriptionStatus.ACTIVE) {
                throw ApiException.badRequest("Only active prescriptions can be edited");
            }
        }
        if (accessService.hasRole(AccessService.DOCTOR)) {
            accessService.checkResident(req.residentId());
        }
        p.setMedicine(medicineRepository.findById(req.medicineId()).orElseThrow(() -> ApiException.notFound("Medicine")));
        p.setDosage(req.dosage().trim());
        p.setFrequency(req.frequency().trim());
        p.setScheduleTimes(String.join(",", ScheduleService.parseTimes(req.scheduleTimes()).stream()
                .map(t -> t.toString()).toList()));
        p.setStartDate(req.startDate());
        p.setEndDate(req.endDate());
        p.setFoodInstruction(req.foodInstruction());
        Long doctorId = req.prescribedById();
        if (doctorId == null && accessService.hasRole(AccessService.DOCTOR)) {
            doctorId = accessService.currentDoctor().map(Doctor::getId).orElse(null);
        }
        p.setPrescribedBy(doctorId == null ? null
                : doctorRepository.findById(doctorId).orElseThrow(() -> ApiException.notFound("Doctor")));
        p.setPrescriptionReference(req.prescriptionReference());
        p.setSpecialInstructions(req.specialInstructions());
        Prescription saved = prescriptionRepository.save(p);
        scheduleService.refreshPrescription(saved);
        auditService.log(id == null ? "PRESCRIPTION_CREATED" : "PRESCRIPTION_UPDATED", "Prescription", saved.getId(),
                saved.getResident().getFullName() + ": " + saved.getMedicine().getName() + ", " + saved.getDosage()
                        + " at " + saved.getScheduleTimes());
        return saved;
    }

    @Transactional
    public Prescription discontinue(Long id) {
        Prescription p = prescriptionRepository.findById(id).orElseThrow(() -> ApiException.notFound("Prescription"));
        if (accessService.hasRole(AccessService.DOCTOR)) {
            accessService.checkResident(p.getResident().getId());
        }
        p.setStatus(PrescriptionStatus.DISCONTINUED);
        if (p.getEndDate() == null || p.getEndDate().isAfter(LocalDate.now())) {
            p.setEndDate(LocalDate.now());
        }
        prescriptionRepository.save(p);
        scheduleService.refreshPrescription(p);
        auditService.log("PRESCRIPTION_DISCONTINUED", "Prescription", id,
                p.getResident().getFullName() + ": " + p.getMedicine().getName());
        return p;
    }

    /** Hard delete is only allowed if no dose was ever recorded; otherwise discontinue it. */
    @Transactional
    public void delete(Long id) {
        Prescription p = prescriptionRepository.findById(id).orElseThrow(() -> ApiException.notFound("Prescription"));
        if (administrationRepository.existsBySchedule_Prescription_Id(id)) {
            throw ApiException.conflict("This prescription has administration history. Discontinue it instead of deleting it.");
        }
        p.setStatus(PrescriptionStatus.DISCONTINUED);
        scheduleService.refreshPrescription(p);
        // remove remaining (past, pending) doses so the prescription row can be deleted
        scheduleService.deleteAllPendingDoses(id);
        prescriptionRepository.delete(p);
        auditService.log("PRESCRIPTION_DELETED", "Prescription", id,
                p.getResident().getFullName() + ": " + p.getMedicine().getName());
    }
}
