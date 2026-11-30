package com.seatlock.event.dto;

import java.time.Instant;
import java.util.UUID;

public record EventDetailResponse(
        UUID id,
        String name,
        String description,
        String venue,
        Instant eventDate,
        int capacity,
        long activeHoldQuantity,
        long confirmedBookingQuantity,
        long availableQuantity,
        String bookingStatus,
        UUID createdBy,
        Instant createdAt) {
}
