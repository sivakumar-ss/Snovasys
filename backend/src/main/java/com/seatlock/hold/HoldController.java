package com.seatlock.hold;

import java.util.List;
import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.seatlock.booking.Booking;
import com.seatlock.booking.BookingResponse;
import com.seatlock.booking.BookingService;
import com.seatlock.common.api.ApiResponse;
import com.seatlock.event.Event;
import com.seatlock.event.EventRepository;
import com.seatlock.security.AuthenticatedUser;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;

@RestController
@RequestMapping({"/api/v1/holds", "/api/holds"})
@Tag(name = "Holds", description = "Short-lived seat reservations")
@SecurityRequirement(name = "bearerAuth")
public class HoldController {

    private final HoldService holdService;
    private final BookingService bookingService;
    private final EventRepository eventRepository;

    public HoldController(HoldService holdService, BookingService bookingService, EventRepository eventRepository) {
        this.holdService = holdService;
        this.bookingService = bookingService;
        this.eventRepository = eventRepository;
    }

    @GetMapping
    @Operation(summary = "List the current user's holds")
    public ResponseEntity<ApiResponse<List<HoldResponse>>> listHolds(
            @AuthenticationPrincipal AuthenticatedUser principal) {
        List<HoldResponse> holds = holdService.listOwnHolds(principal.id())
                .stream().map(HoldResponse::from).toList();
        return ResponseEntity.ok(ApiResponse.ok(holds));
    }

    @GetMapping("/{id}")
    @Operation(summary = "Get a hold (owner only)")
    public ResponseEntity<ApiResponse<HoldResponse>> getHold(
            @PathVariable UUID id,
            @AuthenticationPrincipal AuthenticatedUser principal) {
        Hold hold = holdService.getHold(id, principal.id());
        return ResponseEntity.ok(ApiResponse.ok(HoldResponse.from(hold)));
    }

    @PostMapping("/{id}/cancel")
    @Operation(summary = "Cancel a hold")
    public ResponseEntity<ApiResponse<HoldResponse>> cancelHold(
            @PathVariable UUID id,
            @AuthenticationPrincipal AuthenticatedUser principal) {
        Hold hold = holdService.cancelHold(id, principal.id());
        return ResponseEntity.ok(ApiResponse.ok(HoldResponse.from(hold)));
    }

    @PostMapping("/{id}/confirm")
    @Operation(summary = "Confirm a booking from a hold (idempotent)")
    public ResponseEntity<ApiResponse<BookingResponse>> confirmHold(
            @PathVariable UUID id,
            @RequestHeader(value = "Idempotency-Key", required = true) String idempotencyKey,
            @AuthenticationPrincipal AuthenticatedUser principal) {
        Booking booking = bookingService.confirmBooking(id, principal.id(), idempotencyKey);
        Event event = eventRepository.findById(booking.getEventId()).orElse(null);
        String eventName = event == null ? null : event.getName();
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok(BookingResponse.from(booking, eventName)));
    }
}
