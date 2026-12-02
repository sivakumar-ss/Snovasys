package com.seatlock.booking;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.jpa.repository.QueryHints;
import org.springframework.data.repository.query.Param;

import jakarta.persistence.LockModeType;
import jakarta.persistence.QueryHint;

public interface BookingRepository extends JpaRepository<Booking, UUID> {

    interface BookingLockTarget {
        UUID getUserId();
        UUID getEventId();
    }

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @QueryHints(@QueryHint(name = "jakarta.persistence.lock.timeout", value = "3000"))
    @Query("select b from Booking b where b.id = :id")
    Optional<Booking> findByIdForUpdate(@Param("id") UUID id);

    @Query("select b.userId as userId, b.eventId as eventId from Booking b where b.id = :id")
    Optional<BookingLockTarget> findLockTargetById(@Param("id") UUID id);

    Optional<Booking> findByHoldId(UUID holdId);

    Optional<Booking> findByBookingReference(String reference);

    List<Booking> findByUserId(UUID userId);

    boolean existsByEventId(UUID eventId);

    @Query("select coalesce(sum(b.quantity), 0) from Booking b " +
           "where b.eventId = :eventId and b.status = 'CONFIRMED'")
    long sumConfirmedBookingQuantity(@Param("eventId") UUID eventId);
}
