package com.eldercare.controller;

import com.eldercare.model.EmergencyReport;
import com.eldercare.service.DashboardService;
import com.eldercare.service.ReportService;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;

/** Dashboards and reports. */
@RestController
@RequestMapping("/api")
public class DashboardController {

    private final DashboardService dashboardService;
    private final ReportService reportService;

    public DashboardController(DashboardService dashboardService, ReportService reportService) {
        this.dashboardService = dashboardService;
        this.reportService = reportService;
    }

    /** Admin dashboard; management staff see the same numbers (read-only). */
    @GetMapping("/dashboard/admin")
    @PreAuthorize("hasAnyRole('ADMIN','MANAGEMENT')")
    public Map<String, Object> admin() {
        return dashboardService.adminDashboard();
    }

    @GetMapping("/dashboard/caregiver")
    @PreAuthorize("hasRole('CAREGIVER')")
    public Map<String, Object> caregiver() {
        return dashboardService.caregiverDashboard();
    }

    @GetMapping("/dashboard/doctor")
    @PreAuthorize("hasRole('DOCTOR')")
    public Map<String, Object> doctor() {
        return dashboardService.doctorDashboard();
    }

    @GetMapping("/reports/medication")
    @PreAuthorize("hasAnyRole('ADMIN','MANAGEMENT','DOCTOR')")
    public Map<String, Object> medicationReport(
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
            @RequestParam(required = false) Long residentId,
            @RequestParam(required = false) Long caregiverId,
            @RequestParam(required = false) String status) {
        return reportService.medicationReport(from, to, residentId, caregiverId, status);
    }

    @GetMapping("/reports/emergencies")
    @PreAuthorize("hasAnyRole('ADMIN','MANAGEMENT','DOCTOR')")
    public List<EmergencyReport> emergencyReport(
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to) {
        return reportService.emergencyReport(from, to);
    }

    @GetMapping("/reports/inventory")
    @PreAuthorize("hasAnyRole('ADMIN','MANAGEMENT')")
    public Map<String, Object> inventoryReport() {
        return reportService.inventoryReport();
    }
}
