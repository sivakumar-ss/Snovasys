package com.seatlock.event;

import java.time.Instant;
import java.util.Comparator;
import java.util.List;
import java.util.UUID;
import java.util.stream.Collectors;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.seatlock.booking.BookingRepository;
import com.seatlock.event.dto.EventDetailResponse;
import com.seatlock.event.dto.EventSummaryResponse;
import com.seatlock.exception.ApiException;
import com.seatlock.exception.ErrorCode;
import com.seatlock.exception.ResourceNotFoundException;
import com.seatlock.hold.HoldRepository;
import com.seatlock.security.AuthenticatedUser;
import com.seatlock.user.Role;

@Service
@Transactional
public class EventService {

    private final EventRepository eventRepository;
    private final HoldRepository holdRepository;
    private final BookingRepository bookingRepository;

    public EventService(EventRepository eventRepository, HoldRepository holdRepository,
            BookingRepository bookingRepository) {
        this.eventRepository = eventRepository;
        this.holdRepository = holdRepository;
        this.bookingRepository = bookingRepository;
    }

    public Page<EventSummaryResponse> listEvents(int page, int size, String q, String city,
            String sortBy, String direction) {
        Sort sort = buildSort(sortBy, direction);
        List<Event> all = eventRepository.findAll(sort);
        String query = q == null ? null : q.trim().toLowerCase();
        String cityFilter = city == null ? null : city.trim().toLowerCase();
        List<Event> filtered = all.stream()
                .filter(e -> query == null || query.isBlank()
                        || e.getName().toLowerCase().contains(query)
                        || (e.getVenue() != null && e.getVenue().toLowerCase().contains(query)))
                .filter(e -> cityFilter == null || cityFilter.isBlank()
                        || (e.getVenue() != null && e.getVenue().toLowerCase().contains(cityFilter)))
                .collect(Collectors.toList());

        Pageable pageable = PageRequest.of(Math.max(page, 0), Math.max(size, 1));
        int from = (int) pageable.getOffset();
        int to = Math.min(from + pageable.getPageSize(), filtered.size());
        List<EventSummaryResponse> content = (from >= filtered.size())
                ? List.of()
                : filtered.subList(from, to).stream().map(this::toSummary).collect(Collectors.toList());

        return new PageImpl<>(content, pageable, filtered.size());
    }

    private Sort buildSort(String sortBy, String direction) {
        String property = switch (sortBy == null ? "date" : sortBy.toLowerCase()) {
            case "name" -> "name";
            case "capacity" -> "capacity";
            default -> "eventDate";
        };
        Sort.Direction dir = "desc".equalsIgnoreCase(direction) ? Sort.Direction.DESC : Sort.Direction.ASC;
        return Sort.by(dir, property);
    }

    public EventDetailResponse getEvent(UUID id) {
        Event event = eventRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Event was not found."));
        return toDetail(event);
    }

    @Transactional
    public EventDetailResponse createEvent(CreateEventRequest request, UUID createdBy) {
        Event event = new Event(request.name().trim(), request.description(),
                request.venue().trim(), request.eventDate(), request.capacity(), createdBy);
        event = eventRepository.save(event);
        return toDetail(event);
    }

    @Transactional
    public EventDetailResponse updateEvent(UUID id, CreateEventRequest request, AuthenticatedUser principal) {
        // Capacity is inventory, so every capacity change follows the same
        // event-level lock protocol as hold creation and booking confirmation.
        Event event = eventRepository.findByIdForUpdate(id)
                .orElseThrow(() -> new ResourceNotFoundException("Event was not found."));

        if (!event.getCreatedBy().equals(principal.id()) && principal.role() != Role.ADMIN) {
            throw new ApiException(ErrorCode.FORBIDDEN, "You cannot modify this event.");
        }

        Instant now = Instant.now();
        holdRepository.expireOverdue(event.getId(), now);
        long used = holdRepository.sumActiveHoldQuantity(event.getId(), now)
                + bookingRepository.sumConfirmedBookingQuantity(event.getId());

        if (request.capacity() < used) {
            throw new ApiException(ErrorCode.CONFLICT,
                    "Capacity cannot be reduced below currently committed inventory (" + used + ").");
        }

        // Mutate via reflection? Event fields are final-ish (no setters). Add setters or recreate.
        // We'll add setters to Event entity.
        event.setName(request.name().trim());
        event.setDescription(request.description());
        event.setVenue(request.venue().trim());
        event.setEventDate(request.eventDate());
        event.setCapacity(request.capacity());

        event = eventRepository.save(event);
        return toDetail(event);
    }

    @Transactional
    public void deleteEvent(UUID id, AuthenticatedUser principal) {
        // Lock the event row so a concurrent hold/confirmation cannot appear
        // between the usage check and the delete.
        Event event = eventRepository.findByIdForUpdate(id)
                .orElseThrow(() -> new ResourceNotFoundException("Event was not found."));

        if (!event.getCreatedBy().equals(principal.id()) && principal.role() != Role.ADMIN) {
            throw new ApiException(ErrorCode.FORBIDDEN, "You cannot delete this event.");
        }

        Instant now = Instant.now();
        holdRepository.expireOverdue(event.getId(), now);
        long used = holdRepository.sumActiveHoldQuantity(event.getId(), now)
                + bookingRepository.sumConfirmedBookingQuantity(event.getId());

        if (used > 0) {
            throw new ApiException(ErrorCode.CONFLICT,
                    "Event cannot be deleted while it has active holds or confirmed bookings.");
        }
        if (bookingRepository.existsByEventId(event.getId())) {
            throw new ApiException(ErrorCode.CONFLICT,
                    "Event cannot be deleted while booking history exists.");
        }

        eventRepository.delete(event);
    }

    public long availableQuantity(Event event) {
        Instant now = Instant.now();
        // Reads stay non-mutating. Expired ACTIVE holds are already excluded by
        // the expiresAt > now predicate; the scheduler flips their status later.
        long used = holdRepository.sumActiveHoldQuantity(event.getId(), now)
                + bookingRepository.sumConfirmedBookingQuantity(event.getId());
        return Math.max(0, event.getCapacity() - used);
    }

    public long activeHolds(Event event) {
        return holdRepository.sumActiveHoldQuantity(event.getId(), Instant.now());
    }

    public long confirmedBookings(Event event) {
        return bookingRepository.sumConfirmedBookingQuantity(event.getId());
    }

    public String bookingStatus(Event event) {
        long available = availableQuantity(event);
        if (available <= 0) return "SOLD_OUT";
        return "OPEN";
    }

    private EventSummaryResponse toSummary(Event e) {
        return new EventSummaryResponse(e.getId(), e.getName(), e.getVenue(), e.getEventDate(),
                e.getCapacity(), activeHolds(e), confirmedBookings(e), availableQuantity(e),
                bookingStatus(e), e.getCreatedBy(), e.getCreatedAt());
    }

    private EventDetailResponse toDetail(Event e) {
        return new EventDetailResponse(e.getId(), e.getName(), e.getDescription(), e.getVenue(),
                e.getEventDate(), e.getCapacity(), activeHolds(e), confirmedBookings(e),
                availableQuantity(e), bookingStatus(e), e.getCreatedBy(), e.getCreatedAt());
    }
}
