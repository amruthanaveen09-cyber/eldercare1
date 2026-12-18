package com.eldercare.controller;

import com.eldercare.dto.Requests.SettingsUpdate;
import com.eldercare.service.SettingsService;
import jakarta.validation.Valid;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

/** System settings, e.g. reminder intervals and emergency numbers. */
@RestController
@RequestMapping("/api/settings")
public class SettingsController {

    private final SettingsService settingsService;

    public SettingsController(SettingsService settingsService) {
        this.settingsService = settingsService;
    }

    /** Every logged-in user can read settings (the emergency number is needed by all). */
    @GetMapping
    public Map<String, String> get() {
        return settingsService.asMap();
    }

    @PutMapping
    @PreAuthorize("hasRole('ADMIN')")
    public Map<String, String> update(@Valid @RequestBody SettingsUpdate req) {
        return settingsService.update(req.values());
    }
}
