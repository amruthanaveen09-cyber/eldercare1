package com.eldercare.service;

import com.eldercare.exception.ApiException;
import com.eldercare.model.*;
import com.eldercare.repository.*;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;

import java.util.Arrays;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.stream.Collectors;

/**
 * Answers "who is logged in?" and "which residents may this user see?".
 * Caregivers see only their assigned residents, doctors only theirs,
 * administrators and management staff see everyone.
 */
@Service
public class AccessService {

    public static final String ADMIN = "ADMIN";
    public static final String CAREGIVER = "CAREGIVER";
    public static final String DOCTOR = "DOCTOR";
    public static final String MANAGEMENT = "MANAGEMENT";

    private final UserRepository userRepository;
    private final CaregiverRepository caregiverRepository;
    private final DoctorRepository doctorRepository;
    private final ResidentRepository residentRepository;

    public AccessService(UserRepository userRepository, CaregiverRepository caregiverRepository,
                         DoctorRepository doctorRepository, ResidentRepository residentRepository) {
        this.userRepository = userRepository;
        this.caregiverRepository = caregiverRepository;
        this.doctorRepository = doctorRepository;
        this.residentRepository = residentRepository;
    }

    /** The user who sent the current request (taken from the JWT). */
    public User currentUser() {
        return currentUserOptional().orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "Please log in"));
    }

    public Optional<User> currentUserOptional() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth != null && auth.getPrincipal() instanceof User user) {
            return Optional.of(user);
        }
        return Optional.empty();
    }

    /** A fresh copy of the current user from the database (use this when saving relations). */
    public User currentUserEntity() {
        return userRepository.findById(currentUser().getId()).orElseThrow(() -> ApiException.notFound("User"));
    }

    public String role() {
        return currentUser().getRole().getName();
    }

    public boolean hasRole(String... roles) {
        return Arrays.asList(roles).contains(role());
    }

    public Optional<Caregiver> currentCaregiver() {
        return caregiverRepository.findByUser_Id(currentUser().getId());
    }

    public Optional<Doctor> currentDoctor() {
        return doctorRepository.findByUser_Id(currentUser().getId());
    }

    /** Residents the current user may see. */
    public List<Resident> visibleResidents() {
        String role = role();
        if (CAREGIVER.equals(role)) {
            return currentCaregiver()
                    .map(c -> residentRepository.findByCaregiver_IdAndActiveTrueOrderByRoomNumberAsc(c.getId()))
                    .orElse(List.of());
        }
        if (DOCTOR.equals(role)) {
            return currentDoctor()
                    .map(d -> residentRepository.findByDoctor_IdAndActiveTrueOrderByRoomNumberAsc(d.getId()))
                    .orElse(List.of());
        }
        return residentRepository.findByActiveTrueOrderByRoomNumberAsc();
    }

    /** IDs of residents the user may see, or null when the user may see all residents. */
    public Set<Long> visibleResidentIds() {
        if (hasRole(ADMIN, MANAGEMENT)) {
            return null;
        }
        return visibleResidents().stream().map(Resident::getId).collect(Collectors.toSet());
    }

    /** Throws 403 if the current user may not see this resident. */
    public void checkResident(Long residentId) {
        Set<Long> ids = visibleResidentIds();
        if (ids != null && !ids.contains(residentId)) {
            throw ApiException.forbidden("This resident is not assigned to you.");
        }
    }
}
