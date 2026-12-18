package com.eldercare.dto;

import com.eldercare.model.MedicationAdministration;
import com.eldercare.model.MedicationSchedule;
import com.eldercare.model.Prescription;

import java.time.LocalDateTime;

/** One dose as shown on the checklist, the dashboard, reminders and reports. */
public record DoseDto(
        Long scheduleId,
        Long prescriptionId,
        Long residentId,
        String residentName,
        String roomNumber,
        String photoUrl,
        Long medicineId,
        String medicineName,
        String dosage,
        String foodInstruction,
        String specialInstructions,
        LocalDateTime scheduledAt,
        String timeSlot,
        String status,
        LocalDateTime snoozedUntil,
        String caregiverName,
        String recordedBy,
        LocalDateTime administeredAt,
        String remarks,
        String skipReason) {

    public static DoseDto from(MedicationSchedule s, MedicationAdministration a) {
        Prescription p = s.getPrescription();
        String caregiver = s.getResident().getCaregiver() != null ? s.getResident().getCaregiver().getFullName() : null;
        return new DoseDto(
                s.getId(), p.getId(), s.getResident().getId(), s.getResident().getFullName(),
                s.getResident().getRoomNumber(), s.getResident().getPhotoUrl(),
                p.getMedicine().getId(), p.getMedicine().getName(), p.getDosage(),
                p.getFoodInstruction() != null ? p.getFoodInstruction().name() : null,
                p.getSpecialInstructions(), s.getScheduledAt(), s.getTimeSlot().name(), s.getStatus().name(),
                s.getSnoozedUntil(), caregiver,
                a != null && a.getCaregiver() != null ? a.getCaregiver().getFullName() : null,
                a != null ? a.getAdministeredAt() : null,
                a != null ? a.getRemarks() : null,
                a != null ? a.getSkipReason() : null);
    }
}
