package com.seatlock.booking;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.Instant;
import java.util.HexFormat;
import java.util.List;
import java.util.UUID;

import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.seatlock.event.EventRepository;
import com.seatlock.exception.ApiException;
import com.seatlock.exception.ErrorCode;
import com.seatlock.exception.ResourceNotFoundException;
import com.seatlock.hold.Hold;
import com.seatlock.hold.HoldRepository;
import com.seatlock.hold.HoldStatus;

@Service
public class BookingService {

    private final HoldRepository holdRepository;
    private final BookingRepository bookingRepository;
    private final IdempotencyKeyRepository idempotencyKeyRepository;
    private final EventRepository eventRepository;

    public BookingService(HoldRepository holdRepository, BookingRepository bookingRepository,
            IdempotencyKeyRepository idempotencyKeyRepository, EventRepository eventRepository) {
        this.holdRepository = holdRepository;
        this.bookingRepository = bookingRepository;
        this.idempotencyKeyRepository = idempotencyKeyRepository;
        this.eventRepository = eventRepository;
    }

    @Transactional(readOnly = true)
    public List<Booking> listOwnBookings(UUID userId) {
        return bookingRepository.findByUserId(userId);
    }

    @Transactional
    public Booking cancelBooking(UUID bookingId, UUID userId) {
        // Discover the event without loading the booking into the persistence
        // context, then lock event -> booking.
        var target = bookingRepository.findLockTargetById(bookingId)
                .orElseThrow(() -> new ResourceNotFoundException("Booking was not found."));
        if (!target.getUserId().equals(userId)) {
            throw new ApiException(ErrorCode.FORBIDDEN, "You cannot cancel this booking.");
        }

        eventRepository.findByIdForUpdate(target.getEventId())
                .orElseThrow(() -> new ResourceNotFoundException("Event was not found."));

        Booking booking = bookingRepository.findByIdForUpdate(bookingId)
                .orElseThrow(() -> new ResourceNotFoundException("Booking was not found."));
        if (!booking.getUserId().equals(userId)) {
            throw new ApiException(ErrorCode.FORBIDDEN, "You cannot cancel this booking.");
        }
        if (booking.getStatus() == BookingStatus.CANCELLED) {
            return booking;
        }
        if (booking.getStatus() != BookingStatus.CONFIRMED) {
            throw new ApiException(ErrorCode.CONFLICT, "Only confirmed bookings can be cancelled.");
        }

        booking.cancel();
        return bookingRepository.save(booking);
    }

    @Transactional(readOnly = true)
    public Booking getOwnedBooking(UUID bookingId, UUID userId) {
        Booking booking = bookingRepository.findById(bookingId)
                .orElseThrow(() -> new ResourceNotFoundException("Booking was not found."));
        if (!booking.getUserId().equals(userId)) {
            throw new ApiException(ErrorCode.FORBIDDEN, "You cannot access another user's booking.");
        }
        return booking;
    }

    @Transactional
    public Booking confirmBooking(UUID holdId, UUID userId, String idempotencyKey) {
        if (idempotencyKey == null || idempotencyKey.isBlank()) {
            throw new ApiException(ErrorCode.VALIDATION_FAILED, "Idempotency-Key header is required.");
        }

        String requestHash = sha256(holdId.toString() + ":" + userId.toString() + ":confirm-booking");

        // Discover the event without loading the hold into the persistence
        // context, then follow the event -> hold lock order used by hold
        // creation, cancellation and the expiration sweeper.
        var target = holdRepository.findLockTargetById(holdId)
                .orElseThrow(() -> new ResourceNotFoundException("Hold was not found."));
        if (!target.getUserId().equals(userId)) {
            throw new ApiException(ErrorCode.FORBIDDEN, "This hold does not belong to you.");
        }

        // Lock the event row to serialize inventory changes for this event.
        eventRepository.findByIdForUpdate(target.getEventId())
                .orElseThrow(() -> new ResourceNotFoundException("Event was not found."));

        // Re-read the hold under the event lock.
        Hold hold = holdRepository.findByIdForUpdate(holdId)
                .orElseThrow(() -> new ResourceNotFoundException("Hold was not found."));
        if (!hold.getUserId().equals(userId)) {
            throw new ApiException(ErrorCode.FORBIDDEN, "This hold does not belong to you.");
        }

        // Lazy expiration for this event.
        Instant dbNow = holdRepository.databaseNow();
        holdRepository.expireOverdue(hold.getEventId(), dbNow);

        // Idempotency handling.
        var existingKey = idempotencyKeyRepository.findByUserIdAndIdempotencyKey(userId, idempotencyKey);
        if (existingKey.isPresent()) {
            IdempotencyKey key = existingKey.get();
            if (!key.getRequestHash().equals(requestHash)) {
                throw new ApiException(ErrorCode.CONFLICT, "Idempotency key reused with a different request.");
            }
            if (key.getBookingId() != null) {
                return bookingRepository.findById(key.getBookingId())
                        .orElseThrow(() -> new ResourceNotFoundException("Booking was not found."));
            }
        }

        // Validate hold state using database time.
        if (hold.getStatus() != HoldStatus.ACTIVE || hold.getExpiresAt().isBefore(dbNow)) {
            throw new ApiException(ErrorCode.CONFLICT, "Hold is not active or has expired.");
        }

        // If already confirmed (different key), reject.
        if (bookingRepository.findByHoldId(hold.getId()).isPresent()) {
            throw new ApiException(ErrorCode.CONFLICT, "This hold has already been confirmed.");
        }

        String reference = "BK-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase();
        Booking booking;
        try {
            booking = bookingRepository.save(new Booking(hold.getId(), hold.getEventId(), userId,
                    hold.getQuantity(), reference));
        }
        catch (DataIntegrityViolationException exception) {
            Booking existing = bookingRepository.findByHoldId(hold.getId())
                    .orElseThrow(() -> new ResourceNotFoundException("Booking was not found."));
            return existing;
        }

        hold.markConfirmed();
        holdRepository.save(hold);

        idempotencyKeyRepository.save(
                new IdempotencyKey(userId, idempotencyKey, requestHash, booking.getId()));

        return booking;
    }

    private static String sha256(String input) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            byte[] hash = digest.digest(input.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(hash);
        }
        catch (NoSuchAlgorithmException exception) {
            throw new IllegalStateException(exception);
        }
    }
}
