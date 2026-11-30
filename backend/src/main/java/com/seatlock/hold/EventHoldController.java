package com.seatlock.hold;

import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.seatlock.common.api.ApiResponse;
import com.seatlock.security.AuthenticatedUser;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;

@RestController
@RequestMapping({"/api/v1/events/{eventId}/holds", "/api/events/{eventId}/holds"})
@Tag(name = "Holds", description = "Short-lived seat reservations")
@SecurityRequirement(name = "bearerAuth")
public class EventHoldController {

    public record CreateHoldRequest(@NotNull @Min(1) int quantity) {
    }

    private final HoldService holdService;

    public EventHoldController(HoldService holdService) {
        this.holdService = holdService;
    }

    @PostMapping
    @Operation(summary = "Create a hold for an event")
    public ResponseEntity<ApiResponse<HoldResponse>> createHold(
            @PathVariable UUID eventId,
            @AuthenticationPrincipal AuthenticatedUser principal,
            @Valid @RequestBody CreateHoldRequest request) {
        Hold hold = holdService.createHold(eventId, principal.id(), request.quantity());
        return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.ok(HoldResponse.from(hold)));
    }
}
