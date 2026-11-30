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

Event availability reads and booking attempts call
`holdRepository.expireOverdue(eventId, now)` before computing usage, so an
expired hold cannot remain reserved merely because the scheduler has not run.

## Cancellation

- `POST /api/holds/{holdId}/cancel` — owner only; only `ACTIVE` holds; marks
  `CANCELLED`. A confirmed hold cannot be cancelled independently; its booking
  must be cancelled instead.
- `POST /api/bookings/{bookingId}/cancel` — owner only; marks `CANCELLED` with
  `cancelled_at`. Repeated calls are idempotent and do not double-release
  inventory (a cancelled booking no longer counts in the `CONFIRMED` sum).

All cancellation paths lock the event row first, following the same protocol as
hold creation and booking confirmation.
