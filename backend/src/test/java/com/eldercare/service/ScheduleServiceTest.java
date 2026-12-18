package com.eldercare.service;

import com.eldercare.exception.ApiException;
import com.eldercare.model.TimeSlot;
import org.junit.jupiter.api.Test;

import java.time.LocalTime;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;

/** Unit tests for the schedule helpers (run with: mvn test). No database needed. */
class ScheduleServiceTest {

    @Test
    void parsesAndSortsTimes() {
        List<LocalTime> times = ScheduleService.parseTimes("20:00, 8:00,13:30,08:00");
        assertEquals(List.of(LocalTime.of(8, 0), LocalTime.of(13, 30), LocalTime.of(20, 0)), times);
    }

    @Test
    void rejectsInvalidTimes() {
        assertThrows(ApiException.class, () -> ScheduleService.parseTimes("25:00"));
        assertThrows(ApiException.class, () -> ScheduleService.parseTimes(" , "));
    }

    @Test
    void groupsTimesIntoSlots() {
        assertEquals(TimeSlot.MORNING, ScheduleService.slotFor(LocalTime.of(8, 0)));
        assertEquals(TimeSlot.AFTERNOON, ScheduleService.slotFor(LocalTime.of(13, 0)));
        assertEquals(TimeSlot.EVENING, ScheduleService.slotFor(LocalTime.of(18, 0)));
        assertEquals(TimeSlot.NIGHT, ScheduleService.slotFor(LocalTime.of(21, 0)));
        assertEquals(TimeSlot.NIGHT, ScheduleService.slotFor(LocalTime.of(2, 0)));
    }
}
