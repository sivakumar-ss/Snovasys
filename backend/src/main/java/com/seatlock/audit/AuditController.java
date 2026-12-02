package com.seatlock.audit;

import java.util.List;
import java.util.UUID;

import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.http.ResponseEntity;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.RestController;

import com.seatlock.booking.BookingRepository;
import com.seatlock.common.api.ApiResponse;
import com.seatlock.event.Event;
import com.seatlock.event.EventRepository;
import com.seatlock.hold.HoldRepository;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;

@RestController
@RequestMapping({"/api/v1/admin", "/api/admin"})
@Tag(name = "Admin", description = "Platform administration and audits")
@SecurityRequirement(name = "bearerAuth")
@PreAuthorize("hasRole('ADMIN')")
public class AuditController {

    private final EventRepository eventRepository;
    private final HoldRepository holdRepository;
    private final BookingRepository bookingRepository;

    public AuditController(EventRepository eventRepository, HoldRepository holdRepository,
            BookingRepository bookingRepository) {
        this.eventRepository = eventRepository;
        this.holdRepository = holdRepository;
        this.bookingRepository = bookingRepository;
    }

    @GetMapping("/reconciliation")
    @Transactional(readOnly = true)
    @Operation(summary = "Audit inventory reconciliation for all events")
    public ResponseEntity<ApiResponse<List<ReconciliationReport>>> reconcileAll() {
        List<ReconciliationReport> reports = eventRepository.findAll().stream()
                .map(this::reconcile)
                .toList();
        return ResponseEntity.ok(ApiResponse.ok(reports));
    }

    @GetMapping("/reconciliation/{eventId}")
    @Transactional(readOnly = true)
    @Operation(summary = "Audit inventory reconciliation for one event")
    public ResponseEntity<ApiResponse<ReconciliationReport>> reconcileOne(
            @org.springframework.web.bind.annotation.PathVariable UUID eventId) {
        Event event = eventRepository.findById(eventId)
                .orElseThrow(() -> new com.seatlock.exception.ResourceNotFoundException("Event was not found."));
        return ResponseEntity.ok(ApiResponse.ok(reconcile(event)));
    }

    private ReconciliationReport reconcile(Event event) {
        java.time.Instant now = java.time.Instant.now();
        // Read-only audit: the sum already excludes expired ACTIVE holds.
        long activeHolds = holdRepository.sumActiveHoldQuantity(event.getId(), now);
        long confirmedBookings = bookingRepository.sumConfirmedBookingQuantity(event.getId());
        long available = Math.max(0, event.getCapacity() - activeHolds - confirmedBookings);
        boolean mismatch = available < 0 || available > event.getCapacity()
                || (available + activeHolds + confirmedBookings != event.getCapacity());
        return new ReconciliationReport(event.getId(), event.getName(), event.getCapacity(),
                activeHolds, confirmedBookings, available, mismatch);
    }

    public record ReconciliationReport(UUID eventId, String eventName, int capacity,
            long activeHolds, long confirmedBookings, long available, boolean mismatch) {
    }
}
