package com.eldercare.service;

import com.eldercare.exception.ApiException;
import com.eldercare.model.*;
import com.eldercare.repository.NotificationRepository;
import com.eldercare.repository.UserRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.Collection;
import java.util.List;

/** Creates in-app notifications and lets users read them. */
@Service
public class NotificationService {

    private final NotificationRepository notificationRepository;
    private final UserRepository userRepository;
    private final AccessService accessService;

    public NotificationService(NotificationRepository notificationRepository, UserRepository userRepository,
                               AccessService accessService) {
        this.notificationRepository = notificationRepository;
        this.userRepository = userRepository;
        this.accessService = accessService;
    }

    public void notify(User recipient, NotificationType type, String title, String message, String link, Long scheduleId) {
        if (recipient == null || !Boolean.TRUE.equals(recipient.getActive())) {
            return;
        }
        Notification n = new Notification();
        n.setRecipient(recipient);
        n.setType(type);
        n.setTitle(title.length() > 150 ? title.substring(0, 150) : title);
        n.setMessage(message != null && message.length() > 500 ? message.substring(0, 500) : message);
        n.setLink(link);
        n.setScheduleId(scheduleId);
        n.setReadFlag(false);
        notificationRepository.save(n);
    }

    /** Sends the same notification to every active user who has one of the given roles. */
    public void notifyRoles(Collection<String> roles, NotificationType type, String title, String message, String link) {
        for (User u : userRepository.findByRole_NameInAndActiveTrue(roles)) {
            notify(u, type, title, message, link, null);
        }
    }

    /** Notifies the resident's caregiver; if none is assigned, all caregivers are told. */
    public void notifyResidentCaregiver(Resident resident, NotificationType type, String title, String message,
                                        String link, Long scheduleId) {
        if (resident.getCaregiver() != null && resident.getCaregiver().getUser() != null
                && resident.getCaregiver().getEmploymentStatus() == EmploymentStatus.ACTIVE) {
            notify(resident.getCaregiver().getUser(), type, title, message, link, scheduleId);
        } else {
            for (User u : userRepository.findByRole_NameInAndActiveTrue(List.of(AccessService.CAREGIVER))) {
                notify(u, type, title, message, link, scheduleId);
            }
        }
    }

    public List<Notification> mine() {
        return notificationRepository.findTop100ByRecipient_IdOrderByCreatedAtDesc(accessService.currentUser().getId());
    }

    public long unreadCount() {
        return notificationRepository.countByRecipient_IdAndReadFlagFalse(accessService.currentUser().getId());
    }

    /** New notifications after a time - the browser polls this to show pop-ups. */
    public List<Notification> since(LocalDateTime after) {
        return notificationRepository.findByRecipient_IdAndCreatedAtAfterOrderByCreatedAtAsc(
                accessService.currentUser().getId(), after);
    }

    @Transactional
    public void markRead(Long id) {
        Notification n = notificationRepository.findById(id).orElseThrow(() -> ApiException.notFound("Notification"));
        if (!n.getRecipient().getId().equals(accessService.currentUser().getId())) {
            throw ApiException.forbidden("This is not your notification");
        }
        n.setReadFlag(true);
        notificationRepository.save(n);
    }

    @Transactional
    public void markAllRead() {
        List<Notification> list = notificationRepository.findByRecipient_IdAndReadFlagFalse(accessService.currentUser().getId());
        list.forEach(n -> n.setReadFlag(true));
        notificationRepository.saveAll(list);
    }
}
