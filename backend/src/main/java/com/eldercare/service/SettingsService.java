package com.eldercare.service;

import com.eldercare.exception.ApiException;
import com.eldercare.model.SystemSetting;
import com.eldercare.repository.SettingRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/** Reads and updates the key/value settings stored in the system_settings table. */
@Service
public class SettingsService {

    public static final String BEFORE_MINUTES = "reminder.before.minutes";
    public static final String OVERDUE_MINUTES = "reminder.overdue.minutes";
    public static final String MISSED_MINUTES = "reminder.missed.minutes";
    public static final String SNOOZE_MINUTES = "reminder.snooze.minutes";
    public static final String EMERGENCY_NUMBER = "emergency.number";
    public static final String AMBULANCE_NUMBER = "ambulance.number";

    /** Defaults used if a setting is missing from the database. */
    private static final Map<String, String> DEFAULTS = Map.of(
            BEFORE_MINUTES, "15",
            OVERDUE_MINUTES, "30",
            MISSED_MINUTES, "120",
            SNOOZE_MINUTES, "5",
            EMERGENCY_NUMBER, "112",
            AMBULANCE_NUMBER, "108",
            "home.name", "ElderCare Old-Age Home",
            "home.address", "");

    private final SettingRepository settingRepository;
    private final AuditService auditService;

    public SettingsService(SettingRepository settingRepository, AuditService auditService) {
        this.settingRepository = settingRepository;
        this.auditService = auditService;
    }

    public String get(String key) {
        return settingRepository.findBySettingKey(key).map(SystemSetting::getSettingValue)
                .orElse(DEFAULTS.getOrDefault(key, ""));
    }

    public int getInt(String key) {
        try {
            return Integer.parseInt(get(key).trim());
        } catch (NumberFormatException e) {
            return Integer.parseInt(DEFAULTS.get(key));
        }
    }

    public List<SystemSetting> all() {
        return settingRepository.findAllByOrderBySettingKeyAsc();
    }

    public Map<String, String> asMap() {
        Map<String, String> map = new LinkedHashMap<>(DEFAULTS);
        for (SystemSetting s : all()) {
            map.put(s.getSettingKey(), s.getSettingValue());
        }
        return map;
    }

    @Transactional
    public Map<String, String> update(Map<String, String> values) {
        for (Map.Entry<String, String> e : values.entrySet()) {
            String key = e.getKey();
            String value = e.getValue() == null ? "" : e.getValue().trim();
            if (!DEFAULTS.containsKey(key)) {
                throw ApiException.badRequest("Unknown setting: " + key);
            }
            if (key.startsWith("reminder.")) {
                int minutes;
                try {
                    minutes = Integer.parseInt(value);
                } catch (NumberFormatException ex) {
                    throw ApiException.badRequest(key + " must be a whole number of minutes");
                }
                if (minutes < 1 || minutes > 720) {
                    throw ApiException.badRequest(key + " must be between 1 and 720 minutes");
                }
            }
            SystemSetting setting = settingRepository.findBySettingKey(key).orElseGet(() -> {
                SystemSetting s = new SystemSetting();
                s.setSettingKey(key);
                return s;
            });
            setting.setSettingValue(value);
            settingRepository.save(setting);
        }
        if (getInt(OVERDUE_MINUTES) >= getInt(MISSED_MINUTES)) {
            throw ApiException.badRequest("The overdue time must be shorter than the missed-dose time");
        }
        auditService.log("SETTINGS_UPDATED", "SystemSetting", null, values.keySet().toString());
        return asMap();
    }
}
