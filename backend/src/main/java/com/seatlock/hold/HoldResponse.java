package com.seatlock.hold;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.UUID;

public record HoldResponse(
        UUID holdId,
        UUID eventId,
        int quantity,
        String status,
        Instant expiresAt,
        long remainingSeconds) {

    public static HoldResponse from(Hold hold) {
        long remaining = Math.max(0, ChronoUnit.SECONDS.between(Instant.now(), hold.getExpiresAt()));
        return new HoldResponse(hold.getId(), hold.getEventId(), hold.getQuantity(),
                hold.getStatus().name(), hold.getExpiresAt(), remaining);
    }
}
