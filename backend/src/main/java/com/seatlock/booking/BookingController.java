package com.seatlock.booking;

import java.util.List;
import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.seatlock.common.api.ApiResponse;
import com.seatlock.config.OpenApiConfig;
import com.seatlock.event.Event;
import com.seatlock.event.EventRepository;
import com.seatlock.security.AuthenticatedUser;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;

@RestController
@RequestMapping({"/api/v1/bookings", "/api/bookings"})
@Tag(name = "Bookings", description = "Confirmed reservations")
@SecurityRequirement(name = OpenApiConfig.BEARER_AUTH)
public class BookingController {

    private final BookingService bookingService;
    private final EventRepository eventRepository;

    public BookingController(BookingService bookingService, EventRepository eventRepository) {
        this.bookingService = bookingService;
        this.eventRepository = eventRepository;
    }

    @GetMapping
    @Operation(summary = "List the current user's bookings")
    public ResponseEntity<ApiResponse<List<BookingResponse>>> listBookings(
            @AuthenticationPrincipal AuthenticatedUser principal) {
        List<BookingResponse> bookings = bookingService.listOwnBookings(principal.id())
                .stream().map(b -> BookingResponse.from(b,
                        eventRepository.findById(b.getEventId()).map(com.seatlock.event.Event::getName).orElse(null)))
                .toList();
        return ResponseEntity.ok(ApiResponse.ok(bookings));
    }

    @GetMapping("/{id}")
    @Operation(summary = "Get one of the current user's bookings")
    public ResponseEntity<ApiResponse<BookingResponse>> getBooking(
            @PathVariable UUID id,
            @AuthenticationPrincipal AuthenticatedUser principal) {
        Booking owned = bookingService.getOwnedBooking(id, principal.id());
        return ResponseEntity.ok(ApiResponse.ok(
                BookingResponse.from(owned, eventRepository.findById(owned.getEventId())
                        .map(com.seatlock.event.Event::getName).orElse(null))));
    }

    @PostMapping("/{id}/cancel")
    @Operation(summary = "Cancel a booking (owner only)")
    public ResponseEntity<ApiResponse<BookingResponse>> cancelBooking(
            @PathVariable UUID id,
            @AuthenticationPrincipal AuthenticatedUser principal) {
        Booking booking = bookingService.cancelBooking(id, principal.id());
        return ResponseEntity.ok(ApiResponse.ok(
                BookingResponse.from(booking, eventRepository.findById(booking.getEventId())
                        .map(com.seatlock.event.Event::getName).orElse(null))));
    }

    @PostMapping
    @Operation(summary = "Confirm a booking from a hold (legacy body-based)")
    public ResponseEntity<ApiResponse<BookingResponse>> createBooking(
            @AuthenticationPrincipal AuthenticatedUser principal,
            @Valid @RequestBody CreateBookingRequest request) {
        Booking booking = bookingService.confirmBooking(request.holdId(), principal.id(),
                request.idempotencyKey());
        Event event = eventRepository.findById(booking.getEventId()).orElse(null);
        String eventName = event == null ? null : event.getName();
        return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.ok(BookingResponse.from(booking, eventName)));
    }
}
