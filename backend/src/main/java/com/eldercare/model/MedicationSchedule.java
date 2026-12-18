package com.eldercare.model;

import jakarta.persistence.*;
import java.time.LocalDateTime;

/**
 * One single dose that is due at a date and time (generated from a prescription).
 * Table: medication_schedules
 */
@Entity
@Table(name = "medication_schedules", uniqueConstraints = {@UniqueConstraint(name = "uk_schedule_prescription_time", columnNames = {"prescription_id", "scheduled_at"})})
public class MedicationSchedule {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "prescription_id", nullable = false)
    private Prescription prescription;

    @ManyToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "resident_id", nullable = false)
    private Resident resident;

    @Column(name = "scheduled_at", nullable = false)
    private LocalDateTime scheduledAt;

    @Enumerated(EnumType.STRING)
    @Column(name = "time_slot", nullable = false, length = 30)
    private TimeSlot timeSlot;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false, length = 30)
    private DoseStatus status = DoseStatus.PENDING;

    @Column(name = "snoozed_until")
    private LocalDateTime snoozedUntil;

    @Column(name = "pre_reminder_sent", nullable = false)
    private Boolean preReminderSent = false;

    @Column(name = "due_reminder_sent", nullable = false)
    private Boolean dueReminderSent = false;

    @Column(name = "overdue_reminder_sent", nullable = false)
    private Boolean overdueReminderSent = false;

    @Version
    @Column(name = "version")
    private Long version;

    // ----- getters and setters -----
    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public Prescription getPrescription() { return prescription; }
    public void setPrescription(Prescription prescription) { this.prescription = prescription; }
    public Resident getResident() { return resident; }
    public void setResident(Resident resident) { this.resident = resident; }
    public LocalDateTime getScheduledAt() { return scheduledAt; }
    public void setScheduledAt(LocalDateTime scheduledAt) { this.scheduledAt = scheduledAt; }
    public TimeSlot getTimeSlot() { return timeSlot; }
    public void setTimeSlot(TimeSlot timeSlot) { this.timeSlot = timeSlot; }
    public DoseStatus getStatus() { return status; }
    public void setStatus(DoseStatus status) { this.status = status; }
    public LocalDateTime getSnoozedUntil() { return snoozedUntil; }
    public void setSnoozedUntil(LocalDateTime snoozedUntil) { this.snoozedUntil = snoozedUntil; }
    public Boolean getPreReminderSent() { return preReminderSent; }
    public void setPreReminderSent(Boolean preReminderSent) { this.preReminderSent = preReminderSent; }
    public Boolean getDueReminderSent() { return dueReminderSent; }
    public void setDueReminderSent(Boolean dueReminderSent) { this.dueReminderSent = dueReminderSent; }
    public Boolean getOverdueReminderSent() { return overdueReminderSent; }
    public void setOverdueReminderSent(Boolean overdueReminderSent) { this.overdueReminderSent = overdueReminderSent; }
    public Long getVersion() { return version; }
    public void setVersion(Long version) { this.version = version; }
}
