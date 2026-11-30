package com.seatlock.booking;

import java.time.Instant;
import java.util.UUID;

public record BookingResponse(
        UUID id,
        UUID holdId,
        UUID eventId,
        String eventName,
        UUID userId,
        int quantity,
        String status,
        String bookingReference,
        Instant createdAt,
        Instant cancelledAt) {

    public static BookingResponse from(Booking booking, String eventName) {
        return new BookingResponse(booking.getId(), booking.getHoldId(), booking.getEventId(),
                eventName, booking.getUserId(), booking.getQuantity(), booking.getStatus().name(),
                booking.getBookingReference(), booking.getCreatedAt(), booking.getCancelledAt());
    }
}
