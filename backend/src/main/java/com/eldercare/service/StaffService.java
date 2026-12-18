package com.eldercare.service;

import com.eldercare.dto.Requests.*;
import com.eldercare.dto.UserInfo;
import com.eldercare.exception.ApiException;
import com.eldercare.model.*;
import com.eldercare.repository.*;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.HashSet;
import java.util.List;
import java.util.Set;

/** Caregivers, doctors and login accounts. */
@Service
public class StaffService {

    private final UserRepository userRepository;
    private final RoleRepository roleRepository;
    private final CaregiverRepository caregiverRepository;
    private final DoctorRepository doctorRepository;
    private final ResidentRepository residentRepository;
    private final MedicationAdministrationRepository administrationRepository;
    private final PasswordEncoder passwordEncoder;
    private final AccessService accessService;
    private final NotificationService notificationService;
    private final AuditService auditService;

    public StaffService(UserRepository userRepository, RoleRepository roleRepository,
                        CaregiverRepository caregiverRepository, DoctorRepository doctorRepository,
                        ResidentRepository residentRepository, MedicationAdministrationRepository administrationRepository,
                        PasswordEncoder passwordEncoder, AccessService accessService,
                        NotificationService notificationService, AuditService auditService) {
        this.userRepository = userRepository;
        this.roleRepository = roleRepository;
        this.caregiverRepository = caregiverRepository;
        this.doctorRepository = doctorRepository;
        this.residentRepository = residentRepository;
        this.administrationRepository = administrationRepository;
        this.passwordEncoder = passwordEncoder;
        this.accessService = accessService;
        this.notificationService = notificationService;
        this.auditService = auditService;
    }

    // ------------------------------------------------------------------ user accounts

    public UserInfo info(User u) {
        Long caregiverId = caregiverRepository.findByUser_Id(u.getId()).map(Caregiver::getId).orElse(null);
        Long doctorId = doctorRepository.findByUser_Id(u.getId()).map(Doctor::getId).orElse(null);
        return UserInfo.from(u, caregiverId, doctorId);
    }

    public List<UserInfo> listUsers() {
        return userRepository.findAllByOrderByFullNameAsc().stream().map(this::info).toList();
    }

    /** Creates a login account with a BCrypt-hashed password. */
    @Transactional
    public User createUser(String username, String rawPassword, String fullName, String email, String phone, String roleName) {
        if (username == null || username.isBlank() || rawPassword == null || rawPassword.length() < 6) {
            throw ApiException.badRequest("A username and a password of at least 6 characters are required");
        }
        String clean = username.trim().toLowerCase();
        if (!clean.matches("[a-z0-9._-]{3,50}")) {
            throw ApiException.badRequest("Username may contain only letters, digits, dot, dash and underscore");
        }
        if (userRepository.existsByUsername(clean)) {
            throw ApiException.conflict("The username '" + clean + "' is already taken");
        }
        Role role = roleRepository.findByName(roleName).orElseThrow(() -> ApiException.badRequest("Unknown role " + roleName));
        User u = new User();
        u.setUsername(clean);
        u.setPassword(passwordEncoder.encode(rawPassword));
        u.setFullName(fullName);
        u.setEmail(email);
        u.setPhone(phone);
        u.setRole(role);
        u.setActive(true);
        User saved = userRepository.save(u);
        auditService.log("USER_CREATED", "User", saved.getId(), clean + " (" + roleName + ")");
        return saved;
    }

    @Transactional
    public UserInfo createUser(UserCreateRequest req) {
        return info(createUser(req.username(), req.password(), req.fullName(), req.email(), req.phone(), req.role()));
    }

    @Transactional
    public UserInfo setActive(Long userId, boolean active) {
        User u = userRepository.findById(userId).orElseThrow(() -> ApiException.notFound("User"));
        if (u.getId().equals(accessService.currentUser().getId()) && !active) {
            throw ApiException.badRequest("You cannot deactivate your own account");
        }
        u.setActive(active);
        userRepository.save(u);
        auditService.log(active ? "USER_ACTIVATED" : "USER_DEACTIVATED", "User", userId, u.getUsername());
        return info(u);
    }

    @Transactional
    public void resetPassword(Long userId, String newPassword) {
        User u = userRepository.findById(userId).orElseThrow(() -> ApiException.notFound("User"));
        u.setPassword(passwordEncoder.encode(newPassword));
        userRepository.save(u);
        auditService.log("PASSWORD_RESET", "User", userId, "Password reset by administrator for " + u.getUsername());
    }

    @Transactional
    public UserInfo updateProfile(ProfileUpdate req) {
        User u = accessService.currentUserEntity();
        u.setFullName(req.fullName().trim());
        u.setEmail(req.email());
        u.setPhone(req.phone());
        userRepository.save(u);
        auditService.log("PROFILE_UPDATED", "User", u.getId(), u.getUsername());
        return info(u);
    }

    @Transactional
    public void changePassword(PasswordChange req) {
        User u = accessService.currentUserEntity();
        if (!passwordEncoder.matches(req.currentPassword(), u.getPassword())) {
            throw ApiException.badRequest("The current password is not correct");
        }
        u.setPassword(passwordEncoder.encode(req.newPassword()));
        userRepository.save(u);
        auditService.log("PASSWORD_CHANGED", "User", u.getId(), u.getUsername());
    }

    // ------------------------------------------------------------------ caregivers

    public List<Caregiver> caregivers() {
        return caregiverRepository.findAllByOrderByFullNameAsc();
    }

    public Caregiver caregiver(Long id) {
        return caregiverRepository.findById(id).orElseThrow(() -> ApiException.notFound("Caregiver"));
    }

    @Transactional
    public Caregiver saveCaregiver(Long id, CaregiverRequest req) {
        Caregiver c;
        if (id == null) {
            c = new Caregiver();
            c.setUser(createUser(req.username(), req.password(), req.fullName(), req.email(), req.phone(), AccessService.CAREGIVER));
        } else {
            c = caregiver(id);
        }
        c.setFullName(req.fullName().trim());
        c.setPhone(req.phone());
        c.setEmail(req.email());
        c.setShift(req.shift());
        c.setEmploymentStatus(req.employmentStatus() == null ? EmploymentStatus.ACTIVE : req.employmentStatus());
        if (c.getUser() != null) {
            User u = c.getUser();
            u.setFullName(c.getFullName());
            u.setEmail(c.getEmail());
            u.setPhone(c.getPhone());
            u.setActive(c.getEmploymentStatus() != EmploymentStatus.INACTIVE);
            userRepository.save(u);
        }
        Caregiver saved = caregiverRepository.save(c);
        auditService.log(id == null ? "CAREGIVER_CREATED" : "CAREGIVER_UPDATED", "Caregiver", saved.getId(),
                saved.getFullName() + ", shift " + saved.getShift());
        return saved;
    }

    /**
     * Caregivers have medication records, so they are deactivated instead of deleted.
     * Their login is disabled and their residents are unassigned.
     */
    @Transactional
    public void deactivateCaregiver(Long id) {
        Caregiver c = caregiver(id);
        c.setEmploymentStatus(EmploymentStatus.INACTIVE);
        if (c.getUser() != null) {
            c.getUser().setActive(false);
            userRepository.save(c.getUser());
        }
        caregiverRepository.save(c);
        for (Resident r : residentRepository.findByCaregiver_Id(id)) {
            r.setCaregiver(null);
            residentRepository.save(r);
        }
        auditService.log("CAREGIVER_DEACTIVATED", "Caregiver", id, c.getFullName());
    }

    /** Makes the caregiver responsible for exactly the given residents. */
    @Transactional
    public List<Resident> assignResidents(Long caregiverId, List<Long> residentIds) {
        Caregiver c = caregiver(caregiverId);
        if (c.getEmploymentStatus() == EmploymentStatus.INACTIVE) {
            throw ApiException.badRequest("Residents cannot be assigned to an inactive caregiver");
        }
        Set<Long> wanted = new HashSet<>(residentIds);
        for (Resident r : residentRepository.findByCaregiver_Id(caregiverId)) {
            if (!wanted.contains(r.getId())) {
                r.setCaregiver(null);
                residentRepository.save(r);
            }
        }
        for (Long rid : wanted) {
            Resident r = residentRepository.findById(rid).orElseThrow(() -> ApiException.notFound("Resident " + rid));
            r.setCaregiver(c);
            residentRepository.save(r);
        }
        auditService.log("RESIDENTS_ASSIGNED", "Caregiver", caregiverId, c.getFullName() + " -> residents " + wanted);
        return residentRepository.findByCaregiver_IdAndActiveTrueOrderByRoomNumberAsc(caregiverId);
    }

    public List<Resident> caregiverResidents(Long caregiverId) {
        return residentRepository.findByCaregiver_IdAndActiveTrueOrderByRoomNumberAsc(caregiverId);
    }

    public List<MedicationAdministration> caregiverActivity(Long caregiverId) {
        Caregiver c = caregiver(caregiverId);
        if (c.getUser() == null) {
            return List.of();
        }
        return administrationRepository.findTop50ByCaregiver_IdOrderByRecordedAtDesc(c.getUser().getId());
    }

    // ------------------------------------------------------------------ doctors

    public List<Doctor> doctors() {
        return doctorRepository.findAllByOrderByFullNameAsc();
    }

    public Doctor doctor(Long id) {
        return doctorRepository.findById(id).orElseThrow(() -> ApiException.notFound("Doctor"));
    }

    @Transactional
    public Doctor saveDoctor(Long id, DoctorRequest req) {
        Doctor d;
        if (id == null) {
            d = new Doctor();
            d.setActive(true);
            if (req.username() != null && !req.username().isBlank()) {
                d.setUser(createUser(req.username(), req.password(), req.fullName(), req.email(), req.phone(), AccessService.DOCTOR));
            }
        } else {
            d = doctor(id);
        }
        DoctorAvailability before = d.getAvailability();
        d.setFullName(req.fullName().trim());
        d.setQualification(req.qualification());
        d.setSpecialization(req.specialization());
        d.setPhone(req.phone().trim());
        d.setEmail(req.email());
        d.setEmergencyPhone(req.emergencyPhone());
        d.setWorkingHours(req.workingHours());
        d.setAvailability(req.availability() == null ? DoctorAvailability.AVAILABLE : req.availability());
        Doctor saved = doctorRepository.save(d);
        if (id != null && before != saved.getAvailability()) {
            announceAvailability(saved);
        }
        auditService.log(id == null ? "DOCTOR_CREATED" : "DOCTOR_UPDATED", "Doctor", saved.getId(), saved.getFullName());
        return saved;
    }

    @Transactional
    public void deactivateDoctor(Long id) {
        Doctor d = doctor(id);
        d.setActive(false);
        d.setAvailability(DoctorAvailability.UNAVAILABLE);
        if (d.getUser() != null) {
            d.getUser().setActive(false);
            userRepository.save(d.getUser());
        }
        doctorRepository.save(d);
        auditService.log("DOCTOR_DEACTIVATED", "Doctor", id, d.getFullName());
    }

    /** Administrator, or the doctor themself, changes the availability status. */
    @Transactional
    public Doctor setAvailability(Long id, DoctorAvailability availability) {
        Doctor d = doctor(id);
        if (accessService.hasRole(AccessService.DOCTOR)
                && (d.getUser() == null || !d.getUser().getId().equals(accessService.currentUser().getId()))) {
            throw ApiException.forbidden("Doctors can change only their own availability");
        }
        if (d.getAvailability() != availability) {
            d.setAvailability(availability);
            doctorRepository.save(d);
            announceAvailability(d);
            auditService.log("DOCTOR_AVAILABILITY", "Doctor", id, d.getFullName() + " -> " + availability);
        }
        return d;
    }

    public Doctor myDoctorProfile() {
        return accessService.currentDoctor().orElseThrow(() -> ApiException.notFound("Doctor profile for this account"));
    }

    @Transactional
    public Doctor updateMyDoctorProfile(DoctorSelfUpdate req) {
        Doctor d = myDoctorProfile();
        DoctorAvailability before = d.getAvailability();
        d.setPhone(req.phone().trim());
        d.setEmail(req.email());
        d.setEmergencyPhone(req.emergencyPhone());
        d.setWorkingHours(req.workingHours());
        d.setAvailability(req.availability());
        doctorRepository.save(d);
        if (before != req.availability()) {
            announceAvailability(d);
        }
        auditService.log("DOCTOR_SELF_UPDATE", "Doctor", d.getId(), d.getFullName());
        return d;
    }

    public List<Resident> doctorResidents(Long doctorId) {
        return residentRepository.findByDoctor_IdAndActiveTrueOrderByRoomNumberAsc(doctorId);
    }

    private void announceAvailability(Doctor d) {
        notificationService.notifyRoles(List.of(AccessService.ADMIN, AccessService.CAREGIVER, AccessService.MANAGEMENT),
                NotificationType.DOCTOR_AVAILABILITY,
                d.getFullName() + " is now " + d.getAvailability().name().replace('_', ' ').toLowerCase(),
                "Phone: " + d.getPhone(), "/doctors");
    }
}
