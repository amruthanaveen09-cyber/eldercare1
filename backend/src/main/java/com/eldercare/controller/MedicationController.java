package com.eldercare.controller;

import com.eldercare.dto.DoseDto;
import com.eldercare.dto.Requests.*;
import com.eldercare.model.MedicationAdministration;
import com.eldercare.repository.MedicationAdministrationRepository;
import com.eldercare.service.AccessService;
import com.eldercare.service.ScheduleService;
import jakarta.validation.Valid;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.Set;

/**
 * Daily caregiver checklist, medication schedule, reminders and tracking.
 */
@RestController
@RequestMapping("/api")
public class MedicationController {

    private final ScheduleService scheduleService;
    private final MedicationAdministrationRepository administrationRepository;
    private final AccessService accessService;

    public MedicationController(ScheduleService scheduleService,
                                MedicationAdministrationRepository administrationRepository,
                                AccessService accessService) {
        this.scheduleService = scheduleService;
        this.administrationRepository = administrationRepository;
        this.accessService = accessService;
    }

    /** All doses of a day (default today) for the residents the user may see. */
    @GetMapping({"/checklist", "/schedules"})
    public List<DoseDto> doses(@RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date) {
        return scheduleService.dosesForDay(date != null ? date : LocalDate.now());
    }

    /** Administrator can (re)generate the doses of a day, e.g. after adding prescriptions. */
    @PostMapping("/schedules/generate")
    @PreAuthorize("hasRole('ADMIN')")
    public Map<String, Object> generate(@RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date) {
        LocalDate d = date != null ? date : LocalDate.now();
        if (d.isBefore(LocalDate.now())) {
            throw com.eldercare.exception.ApiException.badRequest("Doses cannot be generated for past days");
        }
        return Map.of("date", d.toString(), "created", scheduleService.generateForDate(d));
    }

    /** MARK AS GIVEN (after confirmation in the browser). */
    @PostMapping("/checklist/{scheduleId}/give")
    @PreAuthorize("hasAnyRole('CAREGIVER','ADMIN')")
    public DoseDto give(@PathVariable Long scheduleId, @Valid @RequestBody(required = false) GiveRequest req) {
        return scheduleService.give(scheduleId, req == null ? null : req.remarks());
    }

    @PostMapping("/checklist/{scheduleId}/skip")
    @PreAuthorize("hasAnyRole('CAREGIVER','ADMIN')")
    public DoseDto skip(@PathVariable Long scheduleId, @Valid @RequestBody SkipRequest req) {
        return scheduleService.skip(scheduleId, req.reason(), req.remarks());
    }

    @PostMapping("/checklist/{scheduleId}/snooze")
    @PreAuthorize("hasAnyRole('CAREGIVER','ADMIN')")
    public DoseDto snooze(@PathVariable Long scheduleId, @Valid @RequestBody(required = false) SnoozeRequest req) {
        return scheduleService.snooze(scheduleId, req == null ? null : req.minutes());
    }

    /** Doses that need an alarm now (upcoming, due or overdue and not snoozed). */
    @GetMapping("/reminders/active")
    public List<DoseDto> activeReminders() {
        return scheduleService.activeReminders();
    }

    /** Medication tracking: administration records (given / skipped / missed) in a date range. */
    @GetMapping("/administrations")
    public List<MedicationAdministration> administrations(
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
            @RequestParam(required = false) Long residentId) {
        if (residentId != null) {
            accessService.checkResident(residentId);
        }
        Set<Long> visible = accessService.visibleResidentIds();
        return administrationRepository
                .findByScheduledAtBetweenOrderByScheduledAtDesc(ScheduleService.startOf(from), ScheduleService.endOf(to))
                .stream()
                .filter(a -> visible == null || visible.contains(a.getResident().getId()))
                .filter(a -> residentId == null || a.getResident().getId().equals(residentId))
                .toList();
    }
}
