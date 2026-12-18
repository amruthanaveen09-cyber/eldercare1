package com.eldercare;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.autoconfigure.security.servlet.UserDetailsServiceAutoConfiguration;
import org.springframework.scheduling.annotation.EnableScheduling;

import java.util.TimeZone;

/**
 * Entry point of the ElderCare backend.
 * EnableScheduling turns on the @Scheduled methods that drive medication reminders.
 * UserDetailsServiceAutoConfiguration is excluded because we authenticate with our own JWT filter.
 */
@SpringBootApplication(exclude = UserDetailsServiceAutoConfiguration.class)
@EnableScheduling
public class EldercareApplication {

    public static void main(String[] args) {
        // All medication times are local times of the old-age home.
        String zone = System.getenv().getOrDefault("APP_TIMEZONE", "Asia/Kolkata");
        TimeZone.setDefault(TimeZone.getTimeZone(zone));
        SpringApplication.run(EldercareApplication.class, args);
    }
}
