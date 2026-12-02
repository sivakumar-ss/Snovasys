package com.seatlock.event;

import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.seatlock.common.api.ApiResponse;
import com.seatlock.common.api.PageResponse;
import com.seatlock.event.dto.EventDetailResponse;
import com.seatlock.event.dto.EventSummaryResponse;
import com.seatlock.security.AuthenticatedUser;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;

@RestController
@RequestMapping({"/api/v1/events", "/api/events"})
@Tag(name = "Events", description = "Event management and discovery")
@SecurityRequirement(name = "bearerAuth")
public class EventController {

    private final EventService eventService;

    public EventController(EventService eventService) {
        this.eventService = eventService;
    }

    @GetMapping
    @Operation(summary = "Browse events with pagination, search and sorting")
    public ResponseEntity<ApiResponse<PageResponse<EventSummaryResponse>>> listEvents(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "9") int size,
            @RequestParam(required = false) String q,
            @RequestParam(required = false) String city,
            @RequestParam(required = false, defaultValue = "date") String sortBy,
            @RequestParam(required = false, defaultValue = "asc") String direction) {
        var result = eventService.listEvents(page, size, q, city, sortBy, direction);
        PageResponse<EventSummaryResponse> pageResponse = new PageResponse<>(
                result.getContent(), result.getNumber(), result.getSize(),
                result.getTotalElements(), result.getTotalPages(),
                result.isFirst(), result.isLast());
        return ResponseEntity.ok(ApiResponse.ok(pageResponse));
    }

    @GetMapping("/{id}")
    @Operation(summary = "Get event details and live availability")
    public ResponseEntity<ApiResponse<EventDetailResponse>> getEvent(@PathVariable UUID id) {
        return ResponseEntity.ok(ApiResponse.ok(eventService.getEvent(id)));
    }

    @PostMapping
    @PreAuthorize("hasAnyRole('ORGANIZER', 'ADMIN')")
    @Operation(summary = "Create an event")
    public ResponseEntity<ApiResponse<EventDetailResponse>> createEvent(
            @AuthenticationPrincipal AuthenticatedUser principal,
            @Valid @RequestBody CreateEventRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok(eventService.createEvent(request, principal.id())));
    }

    @PutMapping("/{id}")
    @Operation(summary = "Update an event (owner or admin)")
    public ResponseEntity<ApiResponse<EventDetailResponse>> updateEvent(
            @PathVariable UUID id,
            @AuthenticationPrincipal AuthenticatedUser principal,
            @Valid @RequestBody CreateEventRequest request) {
        return ResponseEntity.ok(ApiResponse.ok(eventService.updateEvent(id, request, principal)));
    }

    @DeleteMapping("/{id}")
    @Operation(summary = "Delete an event (owner or admin)")
    public ResponseEntity<ApiResponse<Void>> deleteEvent(
            @PathVariable UUID id,
            @AuthenticationPrincipal AuthenticatedUser principal) {
        eventService.deleteEvent(id, principal);
        return ResponseEntity.ok(ApiResponse.ok(null));
    }
}
