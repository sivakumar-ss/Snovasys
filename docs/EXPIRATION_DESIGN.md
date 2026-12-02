# SeatLock Expiration and Cancellation Design

## Automatic expiration

A Spring `@Scheduled` sweeper (`HoldExpirationScheduler`) runs every
`app.hold.expiry-sweep-ms` milliseconds (default 5000, env
`HOLD_EXPIRY_SWEEP_MS`).

For each sweep:

1. Query `holds` where `status = 'ACTIVE' AND expires_at <= now()`.
2. Group by `event_id`.
3. For each event, acquire `SELECT ... FROM events WHERE id = $1 FOR UPDATE`.
4. Recheck each hold's status and expiry under the lock.
5. Update only rows still `ACTIVE` and expired using a conditional
   `UPDATE ... WHERE status = 'ACTIVE' AND expires_at <= now()`, so concurrent
   sweepers are idempotent and only one flips a given row.

Expired holds no longer count against availability because every calculation
uses `status = 'ACTIVE' AND expires_at > now()`.

## Lazy expiration

Mutation paths expire overdue holds for the event while holding the event lock:

- Hold creation (`HoldService.createHold`)
- Booking confirmation (`BookingService.confirmBooking`, using PostgreSQL
  `now()`)
- Event update and delete (`EventService.updateEvent` / `deleteEvent`)

Read paths (`GET /events`, `GET /events/{id}`, and the reconciliation audit) are
non-mutating. They do not call `expireOverdue`; expired `ACTIVE` holds are
already excluded by the `expires_at > now()` predicate. This means a read can
show the correct availability even when the scheduler has not yet flipped the
hold's status.

## Cancellation

- `POST /api/v1/holds/{holdId}/cancel` — owner only; only `ACTIVE` holds; marks
  `CANCELLED`. A confirmed hold cannot be cancelled independently; its booking
  must be cancelled instead.
- `POST /api/v1/bookings/{bookingId}/cancel` — owner only; marks `CANCELLED`
  with `cancelled_at`. Repeated calls are idempotent and do not double-release
  inventory (a cancelled booking no longer counts in the `CONFIRMED` sum).

Both cancellation paths discover the event with a scalar projection, lock the
event row first, then re-read and lock the hold or booking row. This follows the
same event -> child lock order as hold creation, confirmation, and the sweeper.
