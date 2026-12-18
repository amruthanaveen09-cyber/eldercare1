package com.eldercare.config;

import com.eldercare.model.*;
import com.eldercare.repository.*;
import com.eldercare.service.ScheduleService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.CommandLineRunner;
import org.springframework.core.io.ClassPathResource;
import org.springframework.jdbc.datasource.init.ResourceDatabasePopulator;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import javax.sql.DataSource;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Random;

/**
 * Runs once at start-up.
 *  - Empty database + demo mode: loads db/sample-data.sql (fictional data) and builds
 *    7 days of medication history so dashboards and reports have something to show.
 *  - Empty database without demo mode: creates the 4 roles and one admin account.
 */
@Component
public class DataSeeder implements CommandLineRunner {

    private static final Logger log = LoggerFactory.getLogger(DataSeeder.class);

    @Value("${app.demo.load-sample-data:true}")
    private boolean loadSampleData;

    private final DataSource dataSource;
    private final UserRepository userRepository;
    private final RoleRepository roleRepository;
    private final MedicationScheduleRepository scheduleRepository;
    private final MedicationAdministrationRepository administrationRepository;
    private final ScheduleService scheduleService;
    private final PasswordEncoder passwordEncoder;

    public DataSeeder(DataSource dataSource, UserRepository userRepository, RoleRepository roleRepository,
                      MedicationScheduleRepository scheduleRepository,
                      MedicationAdministrationRepository administrationRepository,
                      ScheduleService scheduleService, PasswordEncoder passwordEncoder) {
        this.dataSource = dataSource;
        this.userRepository = userRepository;
        this.roleRepository = roleRepository;
        this.scheduleRepository = scheduleRepository;
        this.administrationRepository = administrationRepository;
        this.scheduleService = scheduleService;
        this.passwordEncoder = passwordEncoder;
    }

    @Override
    @Transactional
    public void run(String... args) {
        if (userRepository.count() == 0) {
            if (loadSampleData) {
                log.info("Empty database: loading fictional demonstration data (db/sample-data.sql)");
                new ResourceDatabasePopulator(new ClassPathResource("db/sample-data.sql")).execute(dataSource);
            } else {
                createRolesAndAdmin();
            }
        }
        if (loadSampleData && scheduleRepository.count() == 0) {
            buildDemoHistory();
        }
    }

    private void createRolesAndAdmin() {
        for (String name : List.of("ADMIN", "CAREGIVER", "DOCTOR", "MANAGEMENT")) {
            if (roleRepository.findByName(name).isEmpty()) {
                Role r = new Role();
                r.setName(name);
                roleRepository.save(r);
            }
        }
        User admin = new User();
        admin.setUsername("admin");
        admin.setPassword(passwordEncoder.encode("Admin@123"));
        admin.setFullName("Administrator");
        admin.setRole(roleRepository.findByName("ADMIN").orElseThrow());
        admin.setActive(true);
        userRepository.save(admin);
        log.warn("Created the first account admin / Admin@123 - change this password after logging in!");
    }

    /**
     * Generates the doses of the last 6 days, today and tomorrow, then marks past doses
     * as given / missed / skipped (fixed random seed, so the demo looks the same every time).
     * Doses of the last hour stay PENDING so the reminders can be demonstrated.
     */
    private void buildDemoHistory() {
        LocalDate today = LocalDate.now();
        for (int i = -6; i <= 1; i++) {
            scheduleService.generateForDate(today.plusDays(i));
        }
        LocalDateTime now = LocalDateTime.now();
        Random random = new Random(42);
        int count = 0;
        List<MedicationSchedule> past = scheduleRepository.findByStatusAndScheduledAtBefore(DoseStatus.PENDING, now.minusMinutes(60));
        for (MedicationSchedule s : past) {
            int roll = random.nextInt(100);
            DoseStatus status = roll < 88 ? DoseStatus.GIVEN : roll < 94 ? DoseStatus.MISSED : DoseStatus.SKIPPED;
            User caregiverUser = s.getResident().getCaregiver() != null ? s.getResident().getCaregiver().getUser() : null;
            MedicationAdministration a = new MedicationAdministration();
            a.setSchedule(s);
            a.setResident(s.getResident());
            a.setMedicine(s.getPrescription().getMedicine());
            a.setScheduledAt(s.getScheduledAt());
            a.setStatus(status);
            a.setDosageGiven(s.getPrescription().getDosage());
            a.setRecordedAt(s.getScheduledAt().plusMinutes(5 + random.nextInt(20)));
            if (status == DoseStatus.GIVEN) {
                a.setCaregiver(caregiverUser);
                a.setAdministeredAt(a.getRecordedAt());
                a.setRemarks("Demo record");
            } else if (status == DoseStatus.SKIPPED) {
                a.setCaregiver(caregiverUser);
                a.setSkipReason("Resident refused the dose (demo record)");
            } else {
                a.setRemarks("Recorded automatically: not confirmed in time (demo record)");
            }
            s.setStatus(status);
            s.setPreReminderSent(true);
            s.setDueReminderSent(true);
            s.setOverdueReminderSent(true);
            scheduleRepository.save(s);
            administrationRepository.save(a);
            count++;
        }
        log.info("Demo medication history created: {} past doses recorded", count);
    }
}
