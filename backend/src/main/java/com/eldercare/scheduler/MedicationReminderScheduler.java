package com.eldercare.scheduler;

import com.eldercare.service.InventoryService;
import com.eldercare.service.ReminderService;
import com.eldercare.service.ScheduleService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.time.LocalDate;

/**
 * Spring Scheduler jobs (enabled by @EnableScheduling in EldercareApplication):
 *  - every minute: check doses and send reminders / mark missed doses;
 *  - every night at 00:01 and at start-up: create today's and tomorrow's doses;
 *  - every hour: check medicine stock and expiry dates.
 */
@Component
public class MedicationReminderScheduler {

    private static final Logger log = LoggerFactory.getLogger(MedicationReminderScheduler.class);

    private final ScheduleService scheduleService;
    private final ReminderService reminderService;
    private final InventoryService inventoryService;

    public MedicationReminderScheduler(ScheduleService scheduleService, ReminderService reminderService,
                                       InventoryService inventoryService) {
        this.scheduleService = scheduleService;
        this.reminderService = reminderService;
        this.inventoryService = inventoryService;
    }

    /** Runs once after the application (and the demo data loader) has started. */
    @EventListener(ApplicationReadyEvent.class)
    public void onStartup() {
        generateDailyDoses();
        checkInventory();
    }

    @Scheduled(cron = "0 1 0 * * *")
    public void generateDailyDoses() {
        int today = scheduleService.generateForDate(LocalDate.now());
        int tomorrow = scheduleService.generateForDate(LocalDate.now().plusDays(1));
        log.info("Medication schedule generated: {} doses today, {} doses tomorrow", today, tomorrow);
    }

    @Scheduled(fixedDelay = 60_000, initialDelay = 20_000)
    public void checkReminders() {
        try {
            reminderService.checkReminders();
        } catch (Exception e) {
            log.error("Reminder check failed", e);
        }
    }

    @Scheduled(cron = "0 0 * * * *")
    public void checkInventory() {
        try {
            inventoryService.checkAndNotify();
        } catch (Exception e) {
            log.error("Inventory check failed", e);
        }
    }
}
