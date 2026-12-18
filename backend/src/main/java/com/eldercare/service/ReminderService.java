package com.eldercare.service;

import com.eldercare.model.*;
import com.eldercare.repository.MedicationAdministrationRepository;
import com.eldercare.repository.MedicationScheduleRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;

/**
 * Checks pending doses every minute (called by MedicationReminderScheduler) and sends:
 *   1. an UPCOMING reminder   - X minutes before the dose   (default 15)
 *   2. a  DUE reminder        - at the scheduled time
 *   3. an OVERDUE alert       - Y minutes after the time    (default 30), also to administrators
 *   4. a  MISSED record/alert - Z minutes after the time    (default 120): the dose is recorded as MISSED
 * Each reminder is sent only once (flags on the schedule row).
 */
@Service
public class ReminderService {

    private final MedicationScheduleRepository scheduleRepository;
    private final MedicationAdministrationRepository administrationRepository;
    private final NotificationService notificationService;
    private final SettingsService settingsService;
    private final AuditService auditService;

    public ReminderService(MedicationScheduleRepository scheduleRepository,
                           MedicationAdministrationRepository administrationRepository,
                           NotificationService notificationService, SettingsService settingsService,
                           AuditService auditService) {
        this.scheduleRepository = scheduleRepository;
        this.administrationRepository = administrationRepository;
        this.notificationService = notificationService;
        this.settingsService = settingsService;
        this.auditService = auditService;
    }

    @Transactional
    public void checkReminders() {
        LocalDateTime now = LocalDateTime.now();
        int before = settingsService.getInt(SettingsService.BEFORE_MINUTES);
        int overdue = settingsService.getInt(SettingsService.OVERDUE_MINUTES);
        int missed = settingsService.getInt(SettingsService.MISSED_MINUTES);

        // 1) Doses that were never confirmed in time become MISSED.
        for (MedicationSchedule s : scheduleRepository.findByStatusAndScheduledAtBefore(DoseStatus.PENDING, now.minusMinutes(missed))) {
            markMissed(s, missed, now);
        }

        // 2) Reminders for doses that are coming up or late.
        List<MedicationSchedule> pending = scheduleRepository.findByStatusAndScheduledAtBetweenOrderByScheduledAtAsc(
                DoseStatus.PENDING, now.minusMinutes(missed), now.plusMinutes(before));
        for (MedicationSchedule s : pending) {
            LocalDateTime at = s.getScheduledAt();
            boolean snoozed = s.getSnoozedUntil() != null && s.getSnoozedUntil().isAfter(now);
            String text = ScheduleService.describe(s);
            Resident r = s.getResident();

            if (!s.getOverdueReminderSent() && !now.isBefore(at.plusMinutes(overdue))) {
                // Overdue alerts are sent even during a snooze, because a late dose needs attention.
                notificationService.notifyResidentCaregiver(r, NotificationType.OVERDUE_MEDICATION,
                        "OVERDUE: " + r.getFullName(), text, "/checklist", s.getId());
                notificationService.notifyRoles(List.of(AccessService.ADMIN), NotificationType.OVERDUE_MEDICATION,
                        "Overdue dose: " + r.getFullName(), text, "/checklist");
                s.setOverdueReminderSent(true);
                s.setDueReminderSent(true);
                s.setPreReminderSent(true);
            } else if (!snoozed && !s.getDueReminderSent() && !now.isBefore(at)) {
                notificationService.notifyResidentCaregiver(r, NotificationType.MEDICATION_DUE,
                        "MEDICATION TIME: " + r.getFullName(), text, "/checklist", s.getId());
                s.setDueReminderSent(true);
                s.setPreReminderSent(true);
            } else if (!snoozed && !s.getPreReminderSent() && !now.isBefore(at.minusMinutes(before))) {
                notificationService.notifyResidentCaregiver(r, NotificationType.UPCOMING_MEDICATION,
                        "Upcoming in " + before + " min: " + r.getFullName(), text, "/checklist", s.getId());
                s.setPreReminderSent(true);
            } else {
                continue;
            }
            scheduleRepository.save(s);
        }
    }

    private void markMissed(MedicationSchedule s, int missedMinutes, LocalDateTime now) {
        s.setStatus(DoseStatus.MISSED);
        s.setPreReminderSent(true);
        s.setDueReminderSent(true);
        s.setOverdueReminderSent(true);
        scheduleRepository.save(s);
        if (!administrationRepository.existsBySchedule_Id(s.getId())) {
            MedicationAdministration a = new MedicationAdministration();
            a.setSchedule(s);
            a.setResident(s.getResident());
            a.setMedicine(s.getPrescription().getMedicine());
            a.setScheduledAt(s.getScheduledAt());
            a.setStatus(DoseStatus.MISSED);
            a.setDosageGiven(s.getPrescription().getDosage());
            a.setRemarks("Recorded automatically: not confirmed within " + missedMinutes + " minutes of the scheduled time");
            administrationRepository.save(a);
        }
        auditService.log("DOSE_MISSED", "MedicationSchedule", s.getId(), ScheduleService.describe(s));
        // Only alert about recent misses (avoids a flood of alerts after the server was switched off for days).
        if (s.getScheduledAt().isAfter(now.minusHours(24))) {
            String text = ScheduleService.describe(s);
            notificationService.notifyRoles(List.of(AccessService.ADMIN), NotificationType.MISSED_MEDICATION,
                    "Missed dose: " + s.getResident().getFullName(), text, "/tracking");
            notificationService.notifyResidentCaregiver(s.getResident(), NotificationType.MISSED_MEDICATION,
                    "Missed dose: " + s.getResident().getFullName(), text, "/tracking", s.getId());
        }
    }
}
