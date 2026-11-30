package com.seatlock.booking;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface BookingRepository extends JpaRepository<Booking, UUID> {

    Optional<Booking> findByHoldId(UUID holdId);

    Optional<Booking> findByBookingReference(String reference);

    List<Booking> findByUserId(UUID userId);

    @Query("select coalesce(sum(b.quantity), 0) from Booking b " +
           "where b.eventId = :eventId and b.status = 'CONFIRMED'")
    long sumConfirmedBookingQuantity(@Param("eventId") UUID eventId);
}
