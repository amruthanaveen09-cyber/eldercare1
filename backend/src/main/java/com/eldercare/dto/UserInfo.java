package com.eldercare.dto;

import com.eldercare.model.User;

/** The safe part of a user that is sent to the browser (never the password). */
public record UserInfo(Long id, String username, String fullName, String role, String email,
                       String phone, Boolean active, Long caregiverId, Long doctorId) {

    public static UserInfo from(User u, Long caregiverId, Long doctorId) {
        return new UserInfo(u.getId(), u.getUsername(), u.getFullName(), u.getRole().getName(),
                u.getEmail(), u.getPhone(), u.getActive(), caregiverId, doctorId);
    }
}
