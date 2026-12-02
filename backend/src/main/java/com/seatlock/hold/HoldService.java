package com.seatlock.hold;

import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.seatlock.booking.BookingRepository;
import com.seatlock.event.Event;
import com.seatlock.event.EventRepository;
import com.seatlock.exception.ApiException;
import com.seatlock.exception.ErrorCode;
import com.seatlock.exception.ResourceNotFoundException;
import com.seatlock.security.AuthenticatedUser;

@Service
public class HoldService {

    private final EventRepository eventRepository;
    private final HoldRepository holdRepository;
    private final BookingRepository bookingRepository;
    private final int ttlSeconds;

    public HoldService(EventRepository eventRepository, HoldRepository holdRepository,
            BookingRepository bookingRepository,
            @Value("${app.hold.ttl-seconds:120}") int ttlSeconds) {
        this.eventRepository = eventRepository;
        this.holdRepository = holdRepository;
        this.bookingRepository = bookingRepository;
        this.ttlSeconds = ttlSeconds > 0 ? ttlSeconds : 120;
    }

    @Transactional
    public Hold createHold(UUID eventId, UUID userId, int quantity) {
        if (quantity < 1) {
            throw new ApiException(ErrorCode.VALIDATION_FAILED, "Quantity must be at least 1.");
        }

        // 1. Lock the event row (serializes all inventory changes for this event).
        Event event = eventRepository.findByIdForUpdate(eventId)
                .orElseThrow(() -> new ResourceNotFoundException("Event was not found."));

        Instant now = Instant.now();

        // 2. Expire overdue ACTIVE holds for this event while holding the lock.
        holdRepository.expireOverdue(event.getId(), now);

        // 3. Calculate active holds and confirmed bookings.
        long activeHolds = holdRepository.sumActiveHoldQuantity(event.getId(), now);
        long confirmedBookings = bookingRepository.sumConfirmedBookingQuantity(event.getId());

        // 4. Verify enough inventory remains.
        if (activeHolds + confirmedBookings + (long) quantity > event.getCapacity()) {
            throw new ApiException(ErrorCode.CONFLICT,
                    "Not enough seats available for this hold.");
        }

        // 5. Insert the hold and commit.
        Instant expiresAt = now.plusSeconds(ttlSeconds);
        Hold hold = new Hold(event.getId(), userId, quantity, expiresAt);
        return holdRepository.save(hold);
    }

    @Transactional(readOnly = true)
    public java.util.List<Hold> listOwnHolds(UUID userId) {
        return holdRepository.findByUserId(userId);
    }

    @Transactional(readOnly = true)
    public Hold getHold(UUID holdId, UUID userId) {
        Hold hold = holdRepository.findById(holdId)
                .orElseThrow(() -> new ResourceNotFoundException("Hold was not found."));
        if (!hold.getUserId().equals(userId)) {
            throw new ApiException(ErrorCode.FORBIDDEN, "You cannot access this hold.");
        }
        return hold;
    }

    @Transactional
    public Hold cancelHold(UUID holdId, UUID userId) {
        // Discover the event without loading the hold into the persistence
        // context, then follow the event -> hold lock order used by confirmation
        // and the expiration sweeper.
        var target = holdRepository.findLockTargetById(holdId)
                .orElseThrow(() -> new ResourceNotFoundException("Hold was not found."));
        if (!target.getUserId().equals(userId)) {
            throw new ApiException(ErrorCode.FORBIDDEN, "You cannot cancel this hold.");
        }

        // Lock the event row per the inventory protocol, then re-read the hold
        // under the lock so a concurrent confirmation cannot slip through.
        eventRepository.findByIdForUpdate(target.getEventId())
                .orElseThrow(() -> new ResourceNotFoundException("Event was not found."));

        Hold hold = holdRepository.findByIdForUpdate(holdId)
                .orElseThrow(() -> new ResourceNotFoundException("Hold was not found."));
        if (!hold.getUserId().equals(userId)) {
            throw new ApiException(ErrorCode.FORBIDDEN, "You cannot cancel this hold.");
        }
        if (hold.getStatus() != HoldStatus.ACTIVE) {
            throw new ApiException(ErrorCode.CONFLICT, "Only active holds can be cancelled.");
        }

        hold.markCancelled();
        return holdRepository.save(hold);
    }

    @Transactional
    public void expireStaleHolds() {
        Instant now = Instant.now();
        List<Hold> expired = holdRepository.findExpiredActive(now);
        // Group by event so each event row is locked only once.
        Map<UUID, List<Hold>> byEvent = expired.stream()
                .collect(Collectors.groupingBy(Hold::getEventId));

        for (Map.Entry<UUID, List<Hold>> entry : byEvent.entrySet()) {
            // Acquire the event-level lock.
            eventRepository.findByIdForUpdate(entry.getKey()).ifPresent(event -> {
                Instant lockedNow = Instant.now();
                for (Hold hold : entry.getValue()) {
                    // Recheck status and expiry after acquiring the lock.
                    Hold current = holdRepository.findById(hold.getId()).orElse(null);
                    if (current == null || current.getStatus() != HoldStatus.ACTIVE
                            || current.getExpiresAt().isAfter(lockedNow)) {
                        continue;
                    }
                    // Idempotent conditional update: only the instance that flips
                    // the row from ACTIVE to EXPIRED counts as having expired it.
                    holdRepository.expireOne(hold.getId(), lockedNow);
                }
            });
        }
    }

    public int getTtlSeconds() {
        return ttlSeconds;
    }
}
