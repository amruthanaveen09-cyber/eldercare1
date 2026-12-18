package com.eldercare.service;

import com.eldercare.dto.Requests.ConsultationRequest;
import com.eldercare.exception.ApiException;
import com.eldercare.model.*;
import com.eldercare.repository.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.*;

/** Doctor consultation notes and the chronological medical history of a resident. */
@Service
public class MedicalService {

    private final ConsultationRepository consultationRepository;
    private final ResidentRepository residentRepository;
    private final PrescriptionRepository prescriptionRepository;
    private final MedicationAdministrationRepository administrationRepository;
    private final EmergencyReportRepository emergencyRepository;
    private final AccessService accessService;
    private final AuditService auditService;

    public MedicalService(ConsultationRepository consultationRepository, ResidentRepository residentRepository,
                          PrescriptionRepository prescriptionRepository,
                          MedicationAdministrationRepository administrationRepository,
                          EmergencyReportRepository emergencyRepository, AccessService accessService,
                          AuditService auditService) {
        this.consultationRepository = consultationRepository;
        this.residentRepository = residentRepository;
        this.prescriptionRepository = prescriptionRepository;
        this.administrationRepository = administrationRepository;
        this.emergencyRepository = emergencyRepository;
        this.accessService = accessService;
        this.auditService = auditService;
    }

    public List<ConsultationRecord> consultations(Long residentId) {
        accessService.checkResident(residentId);
        return consultationRepository.findByResident_IdOrderByConsultationDateDesc(residentId);
    }

    /** Only a doctor can write consultation notes, and only for their assigned residents. */
    @Transactional
    public ConsultationRecord addConsultation(ConsultationRequest req) {
        Doctor doctor = accessService.currentDoctor()
                .orElseThrow(() -> ApiException.forbidden("Only a registered doctor can write consultation notes"));
        accessService.checkResident(req.residentId());
        ConsultationRecord c = new ConsultationRecord();
        c.setResident(residentRepository.findById(req.residentId()).orElseThrow(() -> ApiException.notFound("Resident")));
        c.setDoctor(doctor);
        c.setConsultationDate(req.consultationDate() != null ? req.consultationDate() : LocalDateTime.now());
        c.setReason(req.reason());
        c.setNotes(req.notes().trim());
        c.setFollowUpDate(req.followUpDate());
        ConsultationRecord saved = consultationRepository.save(c);
        auditService.log("CONSULTATION_ADDED", "ConsultationRecord", saved.getId(),
                doctor.getFullName() + " -> " + saved.getResident().getFullName());
        return saved;
    }

    public List<ConsultationRecord> myRecentConsultations() {
        return accessService.currentDoctor()
                .map(d -> consultationRepository.findTop10ByDoctor_IdOrderByConsultationDateDesc(d.getId()))
                .orElse(List.of());
    }

    /** One timeline event for the medical history page. */
    public record TimelineEvent(LocalDateTime date, String type, String title, String detail) { }

    /** Full medical history of a resident, newest first. */
    public Map<String, Object> history(Long residentId) {
        accessService.checkResident(residentId);
        Resident r = residentRepository.findById(residentId).orElseThrow(() -> ApiException.notFound("Resident"));
        List<Prescription> prescriptions = prescriptionRepository.findByResident_IdOrderByStartDateDesc(residentId);
        List<ConsultationRecord> consultations = consultationRepository.findByResident_IdOrderByConsultationDateDesc(residentId);
        List<MedicationAdministration> administrations = administrationRepository.findTop200ByResident_IdOrderByScheduledAtDesc(residentId);
        List<EmergencyReport> emergencies = emergencyRepository.findByResident_IdOrderByReportedAtDesc(residentId);

        List<TimelineEvent> timeline = new ArrayList<>();
        for (Prescription p : prescriptions) {
            timeline.add(new TimelineEvent(p.getStartDate().atStartOfDay(), "PRESCRIPTION",
                    "Started " + p.getMedicine().getName(), p.getDosage() + ", " + p.getFrequency() + " at " + p.getScheduleTimes()));
            if (p.getStatus() != PrescriptionStatus.ACTIVE && p.getEndDate() != null) {
                timeline.add(new TimelineEvent(p.getEndDate().atStartOfDay(), "PRESCRIPTION",
                        p.getStatus().name().charAt(0) + p.getStatus().name().substring(1).toLowerCase() + " " + p.getMedicine().getName(),
                        p.getSpecialInstructions() == null ? "" : p.getSpecialInstructions()));
            }
        }
        for (ConsultationRecord c : consultations) {
            timeline.add(new TimelineEvent(c.getConsultationDate(), "CONSULTATION",
                    "Consultation with " + c.getDoctor().getFullName(), (c.getReason() == null ? "" : c.getReason() + ": ") + c.getNotes()));
        }
        for (EmergencyReport e : emergencies) {
            timeline.add(new TimelineEvent(e.getReportedAt(), "EMERGENCY", "Emergency: " + e.getEmergencyType(),
                    e.getDescription() + " [" + e.getStatus() + "]"));
        }
        for (MedicationAdministration a : administrations) {
            if (a.getStatus() != DoseStatus.GIVEN) { // given doses are in the table below; the timeline shows exceptions
                timeline.add(new TimelineEvent(a.getScheduledAt(), "DOSE_" + a.getStatus(),
                        a.getMedicine().getName() + " " + a.getStatus().name().toLowerCase(),
                        a.getSkipReason() != null ? "Reason: " + a.getSkipReason() : (a.getRemarks() == null ? "" : a.getRemarks())));
            }
        }
        timeline.sort(Comparator.comparing(TimelineEvent::date).reversed());

        Map<String, Object> map = new LinkedHashMap<>();
        map.put("resident", r);
        map.put("currentMedicines", prescriptions.stream().filter(p -> p.getStatus() == PrescriptionStatus.ACTIVE).toList());
        map.put("previousMedicines", prescriptions.stream().filter(p -> p.getStatus() == PrescriptionStatus.COMPLETED).toList());
        map.put("discontinuedMedicines", prescriptions.stream().filter(p -> p.getStatus() == PrescriptionStatus.DISCONTINUED).toList());
        map.put("consultations", consultations);
        map.put("administrations", administrations);
        map.put("emergencies", emergencies);
        map.put("timeline", timeline);
        return map;
    }
}
