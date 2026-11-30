package com.seatlock.event;

import java.time.Instant;
import java.util.UUID;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

public record CreateEventRequest(
        @NotBlank String name,
        String description,
        @NotBlank String venue,
        @NotNull Instant eventDate,
        @Min(1) int capacity) {
}
