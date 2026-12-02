package com.seatlock.hold;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.jpa.repository.QueryHints;
import org.springframework.data.repository.query.Param;

import jakarta.persistence.LockModeType;
import jakarta.persistence.QueryHint;

public interface HoldRepository extends JpaRepository<Hold, UUID> {

    interface HoldLockTarget {
        UUID getUserId();
        UUID getEventId();
    }

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @QueryHints(@QueryHint(name = "jakarta.persistence.lock.timeout", value = "3000"))
    @Query("select h from Hold h where h.id = :id")
    Optional<Hold> findByIdForUpdate(@Param("id") UUID id);

    /**
     * Scalar projection used to discover the event to lock without putting the
     * hold entity in the persistence context (which could return stale state
     * after a concurrent confirmation).
     */
    @Query("select h.userId as userId, h.eventId as eventId from Hold h where h.id = :id")
    Optional<HoldLockTarget> findLockTargetById(@Param("id") UUID id);

    @Query(value = "select now()", nativeQuery = true)
    Instant databaseNow();

    List<Hold> findByUserId(UUID userId);

    List<Hold> findByEventId(UUID eventId);

    @Query("select coalesce(sum(h.quantity), 0) from Hold h " +
           "where h.eventId = :eventId and h.status = 'ACTIVE' and h.expiresAt > :now")
    long sumActiveHoldQuantity(@Param("eventId") UUID eventId, @Param("now") Instant now);

    @Query("select h from Hold h where h.status = 'ACTIVE' and h.expiresAt <= :now")
    List<Hold> findExpiredActive(@Param("now") Instant now);

    @Modifying
    @Query("update Hold h set h.status = 'EXPIRED', h.updatedAt = :now " +
           "where h.eventId = :eventId and h.status = 'ACTIVE' and h.expiresAt <= :now")
    int expireOverdue(@Param("eventId") UUID eventId, @Param("now") Instant now);

    @Modifying
    @Query("update Hold h set h.status = 'EXPIRED', h.updatedAt = :now " +
           "where h.id = :id and h.status = 'ACTIVE' and h.expiresAt <= :now")
    int expireOne(@Param("id") UUID id, @Param("now") Instant now);
}
