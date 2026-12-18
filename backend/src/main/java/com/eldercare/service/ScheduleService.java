package com.eldercare.service;

import com.eldercare.dto.DoseDto;
import com.eldercare.exception.ApiException;
import com.eldercare.model.*;
import com.eldercare.repository.MedicationAdministrationRepository;
import com.eldercare.repository.MedicationScheduleRepository;
import com.eldercare.repository.PrescriptionRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.format.DateTimeFormatter;
import java.time.format.DateTimeParseException;
import java.util.*;
import java.util.function.Function;
import java.util.stream.Collectors;

/**
 * The heart of the system: turns prescriptions into daily doses and records
 * what the caregiver did with each dose (given / skipped).
 *
 * Safety rules implemented here:
 *  - a dose is recorded only after the caregiver confirms it (an explicit API call);
 *  - a dose can be recorded only once (status check + optimistic lock + unique key);
 *  - skipping needs a reason;
 *  - snoozing only delays the reminder; it never changes the schedule or the status;
 *  - the prescribed dosage is never changed by this class.
 */
@Service
public class ScheduleService {

    /** A dose may be confirmed at most this many minutes before its scheduled time. */
    public static final int MAX_EARLY_MINUTES = 60;
    private static final DateTimeFormatter TIME = DateTimeFormatter.ofPattern("hh:mm a");

    private final MedicationScheduleRepository scheduleRepository;
    private final MedicationAdministrationRepository administrationRepository;
    private final PrescriptionRepository prescriptionRepository;
    private final AccessService accessService;
    private final InventoryService inventoryService;
    private final NotificationService notificationService;
    private final SettingsService settingsService;
    private final AuditService auditService;

    public ScheduleService(MedicationScheduleRepository scheduleRepository,
                           MedicationAdministrationRepository administrationRepository,
                           PrescriptionRepository prescriptionRepository, AccessService accessService,
                           InventoryService inventoryService, NotificationService notificationService,
                           SettingsService settingsService, AuditService auditService) {
        this.scheduleRepository = scheduleRepository;
        this.administrationRepository = administrationRepository;
        this.prescriptionRepository = prescriptionRepository;
        this.accessService = accessService;
        this.inventoryService = inventoryService;
        this.notificationService = notificationService;
        this.settingsService = settingsService;
        this.auditService = auditService;
    }

    // ------------------------------------------------------------------ helpers

    /** "08:00, 20:00" -> [08:00, 20:00] (sorted, no duplicates). */
    public static List<LocalTime> parseTimes(String times) {
        if (times == null || times.isBlank()) {
            throw ApiException.badRequest("At least one schedule time is required");
        }
        TreeSet<LocalTime> result = new TreeSet<>();
        for (String part : times.split(",")) {
            String t = part.trim();
            if (t.isEmpty()) {
                continue;
            }
            if (t.length() == 4) {
                t = "0" + t; // 8:00 -> 08:00
            }
            try {
                result.add(LocalTime.parse(t));
            } catch (DateTimeParseException e) {
                throw ApiException.badRequest("Invalid time '" + part.trim() + "'. Use 24-hour HH:mm, e.g. 08:00,20:00");
            }
        }
        if (result.isEmpty()) {
            throw ApiException.badRequest("At least one schedule time is required");
        }
        return new ArrayList<>(result);
    }

    /** Groups a time into morning / afternoon / evening / night for the checklist. */
    public static TimeSlot slotFor(LocalTime t) {
        int h = t.getHour();
        if (h >= 5 && h < 12) return TimeSlot.MORNING;
        if (h >= 12 && h < 16) return TimeSlot.AFTERNOON;
        if (h >= 16 && h < 20) return TimeSlot.EVENING;
        return TimeSlot.NIGHT;
    }

    public static LocalDateTime startOf(LocalDate d) { return d.atStartOfDay(); }

    public static LocalDateTime endOf(LocalDate d) { return d.plusDays(1).atStartOfDay().minusSeconds(1); }

    public static String describe(MedicationSchedule s) {
        return s.getResident().getFullName() + " (Room " + s.getResident().getRoomNumber() + ") - "
                + s.getPrescription().getMedicine().getName() + ", " + s.getPrescription().getDosage()
                + " at " + s.getScheduledAt().format(TIME);
    }

    // ------------------------------------------------------------------ generating doses

    /** Creates the doses of every active prescription for one day. Safe to call many times. */
    @Transactional
    public int generateForDate(LocalDate date) {
        int created = 0;
        for (Prescription p : prescriptionRepository.findByStatus(PrescriptionStatus.ACTIVE)) {
            created += generate(p, date, null);
        }
        return created;
    }

    /** Creates the doses of one prescription on one day; only after notBefore when it is given. */
    private int generate(Prescription p, LocalDate date, LocalDateTime notBefore) {
        if (date.isBefore(p.getStartDate()) || (p.getEndDate() != null && date.isAfter(p.getEndDate()))) {
            return 0;
        }
        if (!Boolean.TRUE.equals(p.getResident().getActive())) {
            return 0;
        }
        int created = 0;
        for (LocalTime time : parseTimes(p.getScheduleTimes())) {
            LocalDateTime at = date.atTime(time);
            if (notBefore != null && !at.isAfter(notBefore)) continue;
            if (p.getCreatedAt() != null && at.isBefore(p.getCreatedAt())) continue; // not before it was prescribed
            if (scheduleRepository.existsByPrescription_IdAndScheduledAt(p.getId(), at)) continue;
            MedicationSchedule s = new MedicationSchedule();
            s.setPrescription(p);
            s.setResident(p.getResident());
            s.setScheduledAt(at);
            s.setTimeSlot(slotFor(time));
            s.setStatus(DoseStatus.PENDING);
            scheduleRepository.save(s);
            created++;
        }
        return created;
    }

    /**
     * Called when a prescription is created, edited or discontinued:
     * future pending doses are rebuilt so they match the prescription.
     * Doses that are already given, skipped or missed are history and never touched.
     */
    @Transactional
    public void refreshPrescription(Prescription p) {
        LocalDateTime now = LocalDateTime.now();
        List<MedicationSchedule> future = scheduleRepository
                .findByPrescription_IdAndStatusAndScheduledAtAfter(p.getId(), DoseStatus.PENDING, now);
        scheduleRepository.deleteAll(future);
        scheduleRepository.flush();
        if (p.getStatus() == PrescriptionStatus.ACTIVE) {
            generate(p, LocalDate.now(), now);
            generate(p, LocalDate.now().plusDays(1), now);
        }
    }

    /** Removes every still-pending dose of a prescription (used before deleting it). */
    @Transactional
    public void deleteAllPendingDoses(Long prescriptionId) {
        scheduleRepository.deleteAll(scheduleRepository.findByPrescription_IdAndStatus(prescriptionId, DoseStatus.PENDING));
        scheduleRepository.flush();
    }

    // ------------------------------------------------------------------ reading doses

    /** Converts schedule rows into DoseDto objects (adds who gave it, when, remarks). */
    public List<DoseDto> toDtos(List<MedicationSchedule> list) {
        if (list.isEmpty()) {
            return List.of();
        }
        List<Long> ids = list.stream().map(MedicationSchedule::getId).toList();
        Map<Long, MedicationAdministration> records = administrationRepository.findBySchedule_IdIn(ids).stream()
                .collect(Collectors.toMap(a -> a.getSchedule().getId(), Function.identity(), (a, b) -> a));
        return list.stream().map(s -> DoseDto.from(s, records.get(s.getId()))).toList();
    }

    /** Doses between two times that the current user is allowed to see. */
    public List<MedicationSchedule> visibleBetween(LocalDateTime from, LocalDateTime to) {
        Set<Long> ids = accessService.visibleResidentIds();
        if (ids == null) {
            return scheduleRepository.findByScheduledAtBetweenOrderByScheduledAtAsc(from, to);
        }
        if (ids.isEmpty()) {
            return List.of();
        }
        return scheduleRepository.findByResident_IdInAndScheduledAtBetweenOrderByScheduledAtAsc(ids, from, to);
    }

    /** The daily checklist: all doses of one day for the residents the user may see. */
    public List<DoseDto> dosesForDay(LocalDate date) {
        return toDtos(visibleBetween(startOf(date), endOf(date)));
    }

    /** Doses that should be shown as a "MEDICATION TIME!" alarm right now. */
    public List<DoseDto> activeReminders() {
        LocalDateTime now = LocalDateTime.now();
        int before = settingsService.getInt(SettingsService.BEFORE_MINUTES);
        int missed = settingsService.getInt(SettingsService.MISSED_MINUTES);
        Set<Long> ids = accessService.visibleResidentIds();
        List<MedicationSchedule> list = scheduleRepository.findByStatusAndScheduledAtBetweenOrderByScheduledAtAsc(
                DoseStatus.PENDING, now.minusMinutes(missed), now.plusMinutes(before));
        List<MedicationSchedule> visible = list.stream()
                .filter(s -> ids == null || ids.contains(s.getResident().getId()))
                .filter(s -> s.getSnoozedUntil() == null || !s.getSnoozedUntil().isAfter(now))
                .toList();
        return toDtos(visible);
    }

    // ------------------------------------------------------------------ caregiver actions

    private MedicationSchedule loadForAction(Long scheduleId) {
        if (!accessService.hasRole(AccessService.CAREGIVER, AccessService.ADMIN)) {
            throw ApiException.forbidden("Only caregivers and administrators can record doses");
        }
        MedicationSchedule s = scheduleRepository.findById(scheduleId)
                .orElseThrow(() -> ApiException.notFound("Scheduled dose"));
        accessService.checkResident(s.getResident().getId());
        if (s.getStatus() != DoseStatus.PENDING || administrationRepository.existsBySchedule_Id(scheduleId)) {
            throw ApiException.conflict("This dose has already been recorded as " + s.getStatus()
                    + ". It cannot be recorded twice.");
        }
        return s;
    }

    private MedicationAdministration newRecord(MedicationSchedule s, DoseStatus status, User by) {
        MedicationAdministration a = new MedicationAdministration();
        a.setSchedule(s);
        a.setResident(s.getResident());
        a.setMedicine(s.getPrescription().getMedicine());
        a.setCaregiver(by);
        a.setScheduledAt(s.getScheduledAt());
        a.setStatus(status);
        a.setDosageGiven(s.getPrescription().getDosage()); // copied exactly as prescribed, never changed
        return a;
    }

    /** MARK AS GIVEN - called only after the caregiver pressed "Confirm" in the dialog. */
    @Transactional
    public DoseDto give(Long scheduleId, String remarks) {
        MedicationSchedule s = loadForAction(scheduleId);
        LocalDateTime now = LocalDateTime.now();
        if (s.getScheduledAt().isAfter(now.plusMinutes(MAX_EARLY_MINUTES))) {
            throw ApiException.badRequest("This dose is scheduled for " + s.getScheduledAt().format(TIME)
                    + ". It can be confirmed at most " + MAX_EARLY_MINUTES + " minutes early.");
        }
        MedicationAdministration a = newRecord(s, DoseStatus.GIVEN, accessService.currentUserEntity());
        a.setAdministeredAt(now);
        a.setRemarks(blankToNull(remarks));
        s.setStatus(DoseStatus.GIVEN);
        s.setSnoozedUntil(null);
        scheduleRepository.saveAndFlush(s); // the @Version check stops two people confirming at once
        administrationRepository.save(a);
        inventoryService.consumeOneUnit(a.getMedicine().getId());
        auditService.log("DOSE_GIVEN", "MedicationSchedule", s.getId(), describe(s));
        return toDtos(List.of(s)).get(0);
    }

    /** Records that a dose was deliberately not given. A reason is required. */
    @Transactional
    public DoseDto skip(Long scheduleId, String reason, String remarks) {
        if (reason == null || reason.isBlank()) {
            throw ApiException.badRequest("A reason is required when a dose is skipped");
        }
        MedicationSchedule s = loadForAction(scheduleId);
        MedicationAdministration a = newRecord(s, DoseStatus.SKIPPED, accessService.currentUserEntity());
        a.setSkipReason(reason.trim());
        a.setRemarks(blankToNull(remarks));
        s.setStatus(DoseStatus.SKIPPED);
        s.setSnoozedUntil(null);
        scheduleRepository.saveAndFlush(s);
        administrationRepository.save(a);
        auditService.log("DOSE_SKIPPED", "MedicationSchedule", s.getId(), describe(s) + " | reason: " + reason.trim());
        String msg = describe(s) + ". Reason: " + reason.trim();
        notificationService.notifyRoles(List.of(AccessService.ADMIN), NotificationType.GENERAL,
                "Dose skipped: " + s.getResident().getFullName(), msg, "/tracking");
        if (s.getResident().getDoctor() != null && s.getResident().getDoctor().getUser() != null) {
            notificationService.notify(s.getResident().getDoctor().getUser(), NotificationType.GENERAL,
                    "Dose skipped: " + s.getResident().getFullName(), msg, "/tracking", s.getId());
        }
        return toDtos(List.of(s)).get(0);
    }

    /** SNOOZE: hides the alarm for a few minutes. The dose time and status do NOT change. */
    @Transactional
    public DoseDto snooze(Long scheduleId, Integer minutes) {
        MedicationSchedule s = loadForAction(scheduleId);
        int m = minutes != null ? minutes : settingsService.getInt(SettingsService.SNOOZE_MINUTES);
        if (m < 1 || m > 60) {
            throw ApiException.badRequest("Snooze must be between 1 and 60 minutes");
        }
        s.setSnoozedUntil(LocalDateTime.now().plusMinutes(m));
        s.setDueReminderSent(false); // remind again when the snooze ends
        scheduleRepository.save(s);
        auditService.log("REMINDER_SNOOZED", "MedicationSchedule", s.getId(), describe(s) + " for " + m + " min");
        return toDtos(List.of(s)).get(0);
    }

    private static String blankToNull(String s) {
        return s == null || s.isBlank() ? null : s.trim();
    }
}
