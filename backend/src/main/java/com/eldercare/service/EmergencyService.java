package com.eldercare.service;

import com.eldercare.dto.Requests.EmergencyRequest;
import com.eldercare.exception.ApiException;
import com.eldercare.model.*;
import com.eldercare.repository.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;

/**
 * Emergency support: quick access to the information a caregiver needs
 * (doctor's phone, allergies, current medicines, family contact) and emergency reporting.
 * NOTE: this system does not diagnose or treat. It only records and notifies people.
 */
@Service
public class EmergencyService {

    private final EmergencyReportRepository reportRepository;
    private final ResidentRepository residentRepository;
    private final DoctorRepository doctorRepository;
    private final PrescriptionRepository prescriptionRepository;
    private final EmergencyContactRepository contactRepository;
    private final AccessService accessService;
    private final NotificationService notificationService;
    private final SettingsService settingsService;
    private final AuditService auditService;

    public EmergencyService(EmergencyReportRepository reportRepository, ResidentRepository residentRepository,
                            DoctorRepository doctorRepository, PrescriptionRepository prescriptionRepository,
                            EmergencyContactRepository contactRepository, AccessService accessService,
                            NotificationService notificationService, SettingsService settingsService,
                            AuditService auditService) {
        this.reportRepository = reportRepository;
        this.residentRepository = residentRepository;
        this.doctorRepository = doctorRepository;
        this.prescriptionRepository = prescriptionRepository;
        this.contactRepository = contactRepository;
        this.accessService = accessService;
        this.notificationService = notificationService;
        this.settingsService = settingsService;
        this.auditService = auditService;
    }

    /** Everything for the emergency page about one resident, in one call. */
    public Map<String, Object> emergencyInfo(Long residentId) {
        accessService.checkResident(residentId);
        Resident r = residentRepository.findById(residentId).orElseThrow(() -> ApiException.notFound("Resident"));
        Map<String, Object> info = new LinkedHashMap<>();
        info.put("resident", r);
        info.put("doctor", r.getDoctor());
        info.put("onDutyDoctors", doctorRepository.findByActiveTrueOrderByFullNameAsc());
        info.put("currentMedicines", prescriptionRepository.findByResident_IdAndStatus(residentId, PrescriptionStatus.ACTIVE));
        info.put("contacts", contactRepository.findByResident_IdOrderByPrimaryContactDesc(residentId));
        info.put("emergencyNumber", settingsService.get(SettingsService.EMERGENCY_NUMBER));
        info.put("ambulanceNumber", settingsService.get(SettingsService.AMBULANCE_NUMBER));
        info.put("homeAddress", settingsService.get("home.address"));
        return info;
    }

    public List<EmergencyReport> list(boolean openOnly) {
        List<EmergencyReport> all = openOnly
                ? reportRepository.findByStatusNotOrderByReportedAtDesc(EmergencyStatus.RESOLVED)
                : reportRepository.findAllByOrderByReportedAtDesc();
        Set<Long> ids = accessService.visibleResidentIds();
        return ids == null ? all : all.stream().filter(e -> ids.contains(e.getResident().getId())).toList();
    }

    /** REPORT EMERGENCY: records the time and notifies doctor(s), administrators and management. */
    @Transactional
    public EmergencyReport report(EmergencyRequest req) {
        accessService.checkResident(req.residentId());
        Resident r = residentRepository.findById(req.residentId()).orElseThrow(() -> ApiException.notFound("Resident"));
        EmergencyReport e = new EmergencyReport();
        e.setResident(r);
        e.setReportedBy(accessService.currentUserEntity());
        e.setEmergencyType(req.emergencyType().trim());
        e.setDescription(req.description().trim());
        e.setStatus(EmergencyStatus.REPORTED);
        e.setReportedAt(LocalDateTime.now());
        EmergencyReport saved = reportRepository.save(e);

        String title = "EMERGENCY: " + r.getFullName() + " (Room " + r.getRoomNumber() + ")";
        String msg = saved.getEmergencyType() + " - reported by " + saved.getReportedBy().getFullName() + ": " + saved.getDescription();
        notificationService.notifyRoles(List.of(AccessService.ADMIN, AccessService.MANAGEMENT),
                NotificationType.EMERGENCY_ALERT, title, msg, "/emergency");
        if (r.getDoctor() != null && r.getDoctor().getUser() != null) {
            notificationService.notify(r.getDoctor().getUser(), NotificationType.EMERGENCY_ALERT, title, msg, "/emergency", null);
        } else {
            notificationService.notifyRoles(List.of(AccessService.DOCTOR), NotificationType.EMERGENCY_ALERT, title, msg, "/emergency");
        }
        auditService.log("EMERGENCY_REPORTED", "EmergencyReport", saved.getId(), title + " - " + saved.getEmergencyType());
        return saved;
    }

    /** Doctor or administrator moves the emergency through: REPORTED -> ACKNOWLEDGED -> UNDER_REVIEW -> RESOLVED. */
    @Transactional
    public EmergencyReport updateStatus(Long id, EmergencyStatus status, String notes) {
        EmergencyReport e = reportRepository.findById(id).orElseThrow(() -> ApiException.notFound("Emergency report"));
        accessService.checkResident(e.getResident().getId());
        if (e.getStatus() == EmergencyStatus.RESOLVED) {
            throw ApiException.badRequest("This emergency is already resolved");
        }
        if (status == EmergencyStatus.REPORTED) {
            throw ApiException.badRequest("Choose Acknowledged, Under review or Resolved");
        }
        if (status == EmergencyStatus.RESOLVED && (notes == null || notes.isBlank())) {
            throw ApiException.badRequest("Please write resolution notes before resolving");
        }
        e.setStatus(status);
        e.setHandledBy(accessService.currentUserEntity());
        e.setUpdatedAt(LocalDateTime.now());
        if (notes != null && !notes.isBlank()) {
            e.setResolutionNotes(notes.trim());
        }
        reportRepository.save(e);
        String title = "Emergency " + status.name().replace('_', ' ').toLowerCase() + ": " + e.getResident().getFullName();
        notificationService.notify(e.getReportedBy(), NotificationType.EMERGENCY_ALERT, title,
                "Updated by " + e.getHandledBy().getFullName(), "/emergency", null);
        notificationService.notifyRoles(List.of(AccessService.ADMIN), NotificationType.EMERGENCY_ALERT, title,
                "Updated by " + e.getHandledBy().getFullName(), "/emergency");
        auditService.log("EMERGENCY_" + status.name(), "EmergencyReport", id, e.getResident().getFullName());
        return e;
    }
}
