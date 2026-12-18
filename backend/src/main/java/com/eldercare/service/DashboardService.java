package com.eldercare.service;

import com.eldercare.dto.DoseDto;
import com.eldercare.model.*;
import com.eldercare.repository.*;
import org.springframework.stereotype.Service;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.*;

/** Builds the numbers and lists for each dashboard. Every value comes from MySQL. */
@Service
public class DashboardService {

    private final ResidentRepository residentRepository;
    private final CaregiverRepository caregiverRepository;
    private final DoctorRepository doctorRepository;
    private final MedicineRepository medicineRepository;
    private final AuditLogRepository auditLogRepository;
    private final ScheduleService scheduleService;
    private final InventoryService inventoryService;
    private final EmergencyService emergencyService;
    private final MedicalService medicalService;
    private final AccessService accessService;
    private final MedicationScheduleRepository scheduleRepository;

    public DashboardService(ResidentRepository residentRepository, CaregiverRepository caregiverRepository,
                            DoctorRepository doctorRepository, MedicineRepository medicineRepository,
                            AuditLogRepository auditLogRepository, ScheduleService scheduleService,
                            InventoryService inventoryService, EmergencyService emergencyService,
                            MedicalService medicalService, AccessService accessService,
                            MedicationScheduleRepository scheduleRepository) {
        this.residentRepository = residentRepository;
        this.caregiverRepository = caregiverRepository;
        this.doctorRepository = doctorRepository;
        this.medicineRepository = medicineRepository;
        this.auditLogRepository = auditLogRepository;
        this.scheduleService = scheduleService;
        this.inventoryService = inventoryService;
        this.emergencyService = emergencyService;
        this.medicalService = medicalService;
        this.accessService = accessService;
        this.scheduleRepository = scheduleRepository;
    }

    /** Counts doses by status, e.g. {GIVEN=12, PENDING=6, MISSED=0, SKIPPED=1}. */
    public static Map<String, Long> countByStatus(List<DoseDto> doses) {
        Map<String, Long> counts = new LinkedHashMap<>();
        for (DoseStatus s : DoseStatus.values()) {
            counts.put(s.name(), 0L);
        }
        for (DoseDto d : doses) {
            counts.merge(d.status(), 1L, Long::sum);
        }
        return counts;
    }

    /** Given / missed / skipped / pending for each of the last 7 days (for the chart). */
    public List<Map<String, Object>> last7Days() {
        LocalDate today = LocalDate.now();
        List<DoseDto> doses = scheduleService.toDtos(
                scheduleService.visibleBetween(ScheduleService.startOf(today.minusDays(6)), ScheduleService.endOf(today)));
        List<Map<String, Object>> days = new ArrayList<>();
        for (int i = 6; i >= 0; i--) {
            LocalDate day = today.minusDays(i);
            List<DoseDto> ofDay = doses.stream().filter(d -> d.scheduledAt().toLocalDate().equals(day)).toList();
            Map<String, Object> row = new LinkedHashMap<>();
            row.put("date", day.toString());
            row.putAll(countByStatus(ofDay));
            row.put("total", (long) ofDay.size());
            days.add(row);
        }
        return days;
    }

    private Map<String, Object> todayBlock() {
        LocalDateTime now = LocalDateTime.now();
        List<DoseDto> today = scheduleService.dosesForDay(LocalDate.now());
        Map<String, Long> counts = countByStatus(today);
        Map<String, Object> map = new LinkedHashMap<>();
        map.put("todayScheduled", (long) today.size());
        map.put("todayGiven", counts.get("GIVEN"));
        map.put("todayPending", counts.get("PENDING"));
        map.put("todayMissed", counts.get("MISSED"));
        map.put("todaySkipped", counts.get("SKIPPED"));
        map.put("todaySchedule", today);
        map.put("upcoming", today.stream()
                .filter(d -> "PENDING".equals(d.status()) && d.scheduledAt().isBefore(now.plusHours(2)))
                .toList());
        map.put("chart", last7Days());
        return map;
    }

    public Map<String, Object> adminDashboard() {
        Map<String, Object> map = new LinkedHashMap<>();
        map.put("totalResidents", residentRepository.countByActiveTrue());
        map.put("totalCaregivers", caregiverRepository.countByEmploymentStatusNot(EmploymentStatus.INACTIVE));
        map.put("totalDoctors", doctorRepository.countByActiveTrue());
        map.put("totalMedicines", medicineRepository.count());
        map.putAll(todayBlock());
        map.put("emergencies", emergencyService.list(true));
        map.put("doctors", doctorRepository.findByActiveTrueOrderByFullNameAsc());
        map.put("recentActivity", auditLogRepository.findTop10ByOrderByCreatedAtDesc());
        map.putAll(inventoryService.alerts());
        return map;
    }

    public Map<String, Object> caregiverDashboard() {
        Map<String, Object> map = new LinkedHashMap<>();
        List<Resident> residents = accessService.visibleResidents();
        map.put("caregiver", accessService.currentCaregiver().orElse(null));
        map.put("residents", residents);
        map.put("totalResidents", (long) residents.size());
        map.putAll(todayBlock());
        map.put("activeReminders", scheduleService.activeReminders());
        map.put("emergencies", emergencyService.list(true));
        map.put("doctors", doctorRepository.findByActiveTrueOrderByFullNameAsc());
        return map;
    }

    public Map<String, Object> doctorDashboard() {
        Map<String, Object> map = new LinkedHashMap<>();
        List<Resident> residents = accessService.visibleResidents();
        map.put("doctor", accessService.currentDoctor().orElse(null));
        map.put("residents", residents);
        map.put("totalResidents", (long) residents.size());
        map.putAll(todayBlock());
        map.put("emergencies", emergencyService.list(true));
        map.put("recentConsultations", medicalService.myRecentConsultations());
        return map;
    }
}
