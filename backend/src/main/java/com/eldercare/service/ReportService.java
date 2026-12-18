package com.eldercare.service;

import com.eldercare.dto.DoseDto;
import com.eldercare.exception.ApiException;
import com.eldercare.model.*;
import com.eldercare.repository.CaregiverRepository;
import com.eldercare.repository.EmergencyReportRepository;
import org.springframework.stereotype.Service;

import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.*;
import java.util.stream.Collectors;

/**
 * Report data. The React page turns it into tables, charts, CSV and PDF files.
 * Daily / weekly / monthly reports are the same report with a different date range.
 */
@Service
public class ReportService {

    private final ScheduleService scheduleService;
    private final EmergencyReportRepository emergencyRepository;
    private final CaregiverRepository caregiverRepository;
    private final InventoryService inventoryService;

    public ReportService(ScheduleService scheduleService, EmergencyReportRepository emergencyRepository,
                         CaregiverRepository caregiverRepository, InventoryService inventoryService) {
        this.scheduleService = scheduleService;
        this.emergencyRepository = emergencyRepository;
        this.caregiverRepository = caregiverRepository;
        this.inventoryService = inventoryService;
    }

    private static void checkRange(LocalDate from, LocalDate to) {
        if (to.isBefore(from)) {
            throw ApiException.badRequest("'To' date must be on or after 'From' date");
        }
        if (ChronoUnit.DAYS.between(from, to) > 366) {
            throw ApiException.badRequest("Please choose a range of at most one year");
        }
    }

    public Map<String, Object> medicationReport(LocalDate from, LocalDate to, Long residentId, Long caregiverId, String status) {
        checkRange(from, to);
        List<MedicationSchedule> rows = scheduleService.visibleBetween(ScheduleService.startOf(from), ScheduleService.endOf(to));
        if (residentId != null) {
            rows = rows.stream().filter(s -> s.getResident().getId().equals(residentId)).toList();
        }
        if (caregiverId != null) {
            // caregiver-wise: residents currently assigned to that caregiver
            rows = rows.stream().filter(s -> s.getResident().getCaregiver() != null
                    && s.getResident().getCaregiver().getId().equals(caregiverId)).toList();
        }
        List<DoseDto> doses = scheduleService.toDtos(rows);
        if (status != null && !status.isBlank()) {
            doses = doses.stream().filter(d -> d.status().equalsIgnoreCase(status)).toList();
        }
        Map<String, Long> counts = DashboardService.countByStatus(doses);
        long recorded = counts.get("GIVEN") + counts.get("MISSED") + counts.get("SKIPPED");
        double completion = recorded == 0 ? 0 : Math.round(counts.get("GIVEN") * 1000.0 / recorded) / 10.0;

        // per day, for the line/bar chart
        Map<String, Map<String, Long>> byDay = new TreeMap<>();
        for (DoseDto d : doses) {
            byDay.computeIfAbsent(d.scheduledAt().toLocalDate().toString(), k -> new LinkedHashMap<>())
                    .merge(d.status(), 1L, Long::sum);
        }
        // per resident, for the resident-wise table
        Map<String, Map<String, Long>> byResident = new TreeMap<>();
        for (DoseDto d : doses) {
            byResident.computeIfAbsent(d.residentName(), k -> new LinkedHashMap<>()).merge(d.status(), 1L, Long::sum);
        }
        // per caregiver who recorded the dose
        Map<String, Long> byCaregiver = doses.stream().filter(d -> d.recordedBy() != null)
                .collect(Collectors.groupingBy(DoseDto::recordedBy, TreeMap::new, Collectors.counting()));

        Map<String, Object> map = new LinkedHashMap<>();
        map.put("from", from.toString());
        map.put("to", to.toString());
        map.put("summary", counts);
        map.put("total", (long) doses.size());
        map.put("completionRate", completion);
        map.put("byDay", byDay);
        map.put("byResident", byResident);
        map.put("byCaregiver", byCaregiver);
        map.put("rows", doses);
        return map;
    }

    public List<EmergencyReport> emergencyReport(LocalDate from, LocalDate to) {
        checkRange(from, to);
        return emergencyRepository.findByReportedAtBetweenOrderByReportedAtDesc(ScheduleService.startOf(from), ScheduleService.endOf(to));
    }

    public Map<String, Object> inventoryReport() {
        Map<String, Object> map = new LinkedHashMap<>();
        map.put("items", inventoryService.all());
        map.putAll(inventoryService.alerts());
        return map;
    }

    public List<Caregiver> caregivers() {
        return caregiverRepository.findAllByOrderByFullNameAsc();
    }
}
