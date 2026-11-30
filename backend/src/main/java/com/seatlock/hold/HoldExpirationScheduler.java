package com.seatlock.hold;

import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;

import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import com.seatlock.event.EventRepository;

@Component
public class HoldExpirationScheduler {

    private final HoldService holdService;

    public HoldExpirationScheduler(HoldService holdService) {
        this.holdService = holdService;
    }

    @Scheduled(fixedDelayString = "${app.hold.expiry-sweep-ms:5000}")
    public void sweep() {
        holdService.expireStaleHolds();
    }
}
