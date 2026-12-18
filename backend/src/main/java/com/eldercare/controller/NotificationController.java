package com.eldercare.controller;

import com.eldercare.model.Notification;
import com.eldercare.service.NotificationService;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;

/** The notification bell: list, unread count, new since a time, mark as read. */
@RestController
@RequestMapping("/api/notifications")
public class NotificationController {

    private final NotificationService notificationService;

    public NotificationController(NotificationService notificationService) {
        this.notificationService = notificationService;
    }

    @GetMapping
    public List<Notification> mine() {
        return notificationService.mine();
    }

    @GetMapping("/unread-count")
    public Map<String, Long> unreadCount() {
        return Map.of("count", notificationService.unreadCount());
    }

    @GetMapping("/since")
    public List<Notification> since(@RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) LocalDateTime after) {
        return notificationService.since(after);
    }

    @PutMapping("/{id}/read")
    public Map<String, String> markRead(@PathVariable Long id) {
        notificationService.markRead(id);
        return Map.of("message", "ok");
    }

    @PutMapping("/read-all")
    public Map<String, String> markAllRead() {
        notificationService.markAllRead();
        return Map.of("message", "ok");
    }
}
