package com.seatlock.booking;

import java.time.Instant;
import java.util.UUID;

import com.seatlock.common.entity.AuditableEntity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

@Entity
@Table(name = "bookings")
public class Booking extends AuditableEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    @Column(name = "id", nullable = false, updatable = false)
    private UUID id;

    @Column(name = "hold_id", nullable = false, unique = true)
    private UUID holdId;

    @Column(name = "event_id", nullable = false)
    private UUID eventId;

    @Column(name = "user_id", nullable = false)
    private UUID userId;

    @Column(name = "quantity", nullable = false)
    private int quantity;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false, length = 20)
    private BookingStatus status = BookingStatus.CONFIRMED;

    @Column(name = "booking_reference", nullable = false, unique = true, length = 64)
    private String bookingReference;

    @Column(name = "cancelled_at")
    private Instant cancelledAt;

    protected Booking() {
        // Required by JPA.
    }

    public Booking(UUID holdId, UUID eventId, UUID userId, int quantity, String bookingReference) {
        this.holdId = holdId;
        this.eventId = eventId;
        this.userId = userId;
        this.quantity = quantity;
        this.bookingReference = bookingReference;
        this.status = BookingStatus.CONFIRMED;
    }

    public UUID getId() {
        return id;
    }

    public UUID getHoldId() {
        return holdId;
    }

    public UUID getEventId() {
        return eventId;
    }

    public UUID getUserId() {
        return userId;
    }

    public int getQuantity() {
        return quantity;
    }

    public BookingStatus getStatus() {
        return status;
    }

    public String getBookingReference() {
        return bookingReference;
    }

    public Instant getCancelledAt() {
        return cancelledAt;
    }

    public void cancel() {
        this.status = BookingStatus.CANCELLED;
        this.cancelledAt = Instant.now();
    }
}
