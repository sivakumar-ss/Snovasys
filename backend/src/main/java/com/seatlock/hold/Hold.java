package com.seatlock.hold;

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
@Table(name = "holds")
public class Hold extends AuditableEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    @Column(name = "id", nullable = false, updatable = false)
    private UUID id;

    @Column(name = "event_id", nullable = false)
    private UUID eventId;

    @Column(name = "user_id", nullable = false)
    private UUID userId;

    @Column(name = "quantity", nullable = false)
    private int quantity;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false, length = 20)
    private HoldStatus status = HoldStatus.ACTIVE;

    @Column(name = "expires_at", nullable = false)
    private Instant expiresAt;

    protected Hold() {
        // Required by JPA.
    }

    public Hold(UUID eventId, UUID userId, int quantity, Instant expiresAt) {
        this.eventId = eventId;
        this.userId = userId;
        this.quantity = quantity;
        this.expiresAt = expiresAt;
        this.status = HoldStatus.ACTIVE;
    }

    public UUID getId() {
        return id;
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

    public HoldStatus getStatus() {
        return status;
    }

    public Instant getExpiresAt() {
        return expiresAt;
    }

    public void markConfirmed() {
        this.status = HoldStatus.CONFIRMED;
    }

    public void markCancelled() {
        this.status = HoldStatus.CANCELLED;
    }

    public void markExpired() {
        this.status = HoldStatus.EXPIRED;
    }
}
