package com.eldercare.dto;

import com.eldercare.model.*;
import jakarta.validation.constraints.*;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;

/**
 * All request bodies (JSON sent by the React app) in one place.
 * Each one is a Java "record": a small immutable class with a constructor and getters.
 * The validation annotations are checked automatically because controllers use @Valid.
 */
public final class Requests {

    private Requests() { }

    public record LoginRequest(@NotBlank String username, @NotBlank String password) { }

    public record ForgotPasswordRequest(@NotBlank String username, @Size(max = 300) String message) { }

    public record ResidentRequest(
            @NotBlank @Size(max = 100) String fullName,
            @NotNull @Past LocalDate dateOfBirth,
            @NotBlank String gender,
            @NotBlank @Size(max = 10) String roomNumber,
            @Size(max = 20) String contactNumber,
            @NotNull LocalDate admissionDate,
            @Size(max = 100) String emergencyContactName,
            @Size(max = 20) String emergencyContactNumber,
            @Size(max = 5) String bloodGroup,
            String allergies,
            String medicalConditions,
            String medicalNotes,
            @Size(max = 255) String photoUrl,
            Long doctorId,
            Long caregiverId) { }

    public record CaregiverRequest(
            @NotBlank @Size(max = 100) String fullName,
            @Size(max = 20) String phone,
            @Email @Size(max = 100) String email,
            @NotNull Shift shift,
            EmploymentStatus employmentStatus,
            @Size(min = 3, max = 50) String username,
            @Size(min = 6, max = 60) String password) { }

    public record DoctorRequest(
            @NotBlank @Size(max = 100) String fullName,
            @Size(max = 100) String qualification,
            @Size(max = 100) String specialization,
            @NotBlank @Size(max = 20) String phone,
            @Email @Size(max = 100) String email,
            @Size(max = 20) String emergencyPhone,
            DoctorAvailability availability,
            @Size(max = 100) String workingHours,
            @Size(min = 3, max = 50) String username,
            @Size(min = 6, max = 60) String password) { }

    /** What a doctor may change about themself. */
    public record DoctorSelfUpdate(
            @NotBlank @Size(max = 20) String phone,
            @Email @Size(max = 100) String email,
            @Size(max = 20) String emergencyPhone,
            @Size(max = 100) String workingHours,
            @NotNull DoctorAvailability availability) { }

    public record AvailabilityRequest(@NotNull DoctorAvailability availability) { }

    public record MedicineRequest(
            @NotBlank @Size(max = 100) String name,
            @Size(max = 30) String form,
            @Size(max = 50) String strength,
            @Size(max = 255) String description) { }

    public record PrescriptionRequest(
            @NotNull Long residentId,
            @NotNull Long medicineId,
            @NotBlank @Size(max = 100) String dosage,
            @NotBlank @Size(max = 50) String frequency,
            @NotBlank @Pattern(regexp = "^\\s*\\d{1,2}:\\d{2}(\\s*,\\s*\\d{1,2}:\\d{2})*\\s*$",
                    message = "use 24-hour times separated by commas, e.g. 08:00,20:00") String scheduleTimes,
            @NotNull LocalDate startDate,
            LocalDate endDate,
            @NotNull FoodInstruction foodInstruction,
            Long prescribedById,
            @Size(max = 100) String prescriptionReference,
            String specialInstructions) { }

    public record GiveRequest(@Size(max = 255) String remarks) { }

    public record SkipRequest(@NotBlank(message = "a reason is required when a dose is skipped") @Size(max = 255) String reason,
                              @Size(max = 255) String remarks) { }

    public record SnoozeRequest(@Min(1) @Max(60) Integer minutes) { }

    public record InventoryRequest(
            @NotNull Long medicineId,
            @NotBlank @Size(max = 50) String batchNumber,
            @NotNull @Min(0) Integer quantity,
            @NotNull @Min(0) Integer minStockLevel,
            @NotNull LocalDate expiryDate,
            @Size(max = 100) String supplier) { }

    public record EmergencyRequest(
            @NotNull Long residentId,
            @NotBlank @Size(max = 60) String emergencyType,
            @NotBlank @Size(max = 1000) String description) { }

    public record EmergencyStatusRequest(@NotNull EmergencyStatus status, @Size(max = 1000) String notes) { }

    public record ContactRequest(
            @NotBlank @Size(max = 100) String name,
            @Size(max = 50) String relationship,
            @NotBlank @Size(max = 20) String phone,
            @Size(max = 20) String alternatePhone,
            Boolean primaryContact) { }

    public record ConsultationRequest(
            @NotNull Long residentId,
            LocalDateTime consultationDate,
            @Size(max = 200) String reason,
            @NotBlank String notes,
            LocalDate followUpDate) { }

    public record UserCreateRequest(
            @NotBlank @Size(min = 3, max = 50) String username,
            @NotBlank @Size(min = 6, max = 60) String password,
            @NotBlank @Size(max = 100) String fullName,
            @Email String email,
            @Size(max = 20) String phone,
            @NotBlank String role) { }

    public record ProfileUpdate(@NotBlank @Size(max = 100) String fullName, @Email String email, @Size(max = 20) String phone) { }

    public record PasswordChange(@NotBlank String currentPassword, @NotBlank @Size(min = 6, max = 60) String newPassword) { }

    public record ResetPasswordRequest(@NotBlank @Size(min = 6, max = 60) String newPassword) { }

    public record ActiveRequest(@NotNull Boolean active) { }

    public record AssignResidentsRequest(@NotNull List<Long> residentIds) { }

    public record SettingsUpdate(@NotNull Map<String, String> values) { }
}
