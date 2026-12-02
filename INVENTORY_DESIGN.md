# SeatLock Inventory Design

This document describes the inventory model that is implemented in the
repository. It is intentionally about the code that exists, not about an
aspirational design.

## The invariant

For every event, at every committed point in time:

```text
active_holds + confirmed_bookings <= events.capacity
```

- `active_holds` = sum of `holds.quantity` where `status = 'ACTIVE'` and
  `expires_at > now()`.
- `confirmed_bookings` = sum of `bookings.quantity` where
  `status = 'CONFIRMED'`.
- `events.capacity` is the hard ceiling.

Availability is always derived from those values. There is no cached seat
counter, no `ticket_inventory` table, and no mutable `sold` column.

## Source of truth

| Data | Role |
| --- | --- |
| `events.capacity` | The only capacity value. |
| `holds` | Short-lived reservations. `ACTIVE` + unexpired counts. `CONFIRMED`, `CANCELLED`, and `EXPIRED` do not count as active holds. |
| `bookings` | Durable reservations. `CONFIRMED` counts. `CANCELLED` releases the seats. |
| `idempotency_keys` | Per-user retry records for confirmation. |
| `event_inventory` | A Flyway reporting view. The application does not use it for its inventory checks. |

## Why the database owns the guarantee

Every operation that can change inventory starts a database transaction and
locks the event row:

```sql
select * from events where id = ? for update;
```

The lock is held by PostgreSQL, not by the JVM. Therefore:

- Concurrent inventory mutations for the same event serialize.
- Mutations for different events proceed in parallel.
- Multiple backend instances are safe; no `synchronized` block, in-memory map,
  Redis lock, or frontend check is involved.
- A transaction that cannot obtain the lock waits and then fails rather than
  overselling.

The JPA repositories express this with `@Lock(LockModeType.PESSIMISTIC_WRITE)`
and `@QueryHints(@QueryHint(name = "jakarta.persistence.lock.timeout", value =
"3000"))`.

## Lock order

The implemented order is:

```text
events -> holds / bookings
```

Confirmation, cancellation, and the expiry sweeper all need the event and a
child row, so they acquire the event lock first. This consistent order avoids
the common deadlock where one transaction locks a hold and then waits for the
event while another locks the event and then waits for the hold.

Some operations need the event id before they can take the event lock. Those
paths use scalar projections instead of loading the entity:

- `HoldRepository.findLockTargetById`
- `BookingRepository.findLockTargetById`

The projection reads only `user_id` and `event_id`, does not put the entity in
the persistence context, and is followed by the event lock and a fresh
`findByIdForUpdate` read of the hold or booking. This avoids returning stale
state after waiting for a lock.

## Operation-by-operation

### Create a hold

`POST /api/v1/events/{eventId}/holds`

1. Validate `quantity >= 1`.
2. Lock the event row with `findByIdForUpdate`.
3. Expire overdue holds for that event:
   `UPDATE holds SET status = 'EXPIRED' ... WHERE event_id = ? AND status =
   'ACTIVE' AND expires_at <= now()`.
4. Compute active holds and confirmed bookings.
5. Reject with `409 Conflict` if
   `active_holds + confirmed_bookings + quantity > capacity`.
6. Insert an `ACTIVE` hold with `expires_at = now + ttl`.
7. Commit and release the event lock.

Because steps 2–6 are one transaction under one row lock, two requests for the
last seat cannot both pass the capacity check.

### Confirm a hold

`POST /api/v1/holds/{holdId}/confirm` with `Idempotency-Key`.

1. Require a non-blank `Idempotency-Key`.
2. Compute the request hash on the server:
   `sha256(holdId + ":" + userId + ":confirm-booking")`.
3. Read the hold's `user_id` and `event_id` through a projection.
4. Reject with `403` if the hold belongs to another user.
5. Lock the event row.
6. Lock the hold row and re-check ownership.
7. Read PostgreSQL `now()` and expire overdue holds for the event.
8. Look up `(user_id, idempotency_key)`:
   - Same key and same hash with a booking: return the original booking.
   - Same key but a different hash: `409 Conflict`.
9. Reject if the hold is not `ACTIVE` or `expires_at < dbNow` (`409`).
10. Reject if a booking already exists for the hold (`409`).
11. Insert the booking (unique `hold_id`), mark the hold `CONFIRMED`, and insert
    the idempotency key. All three writes commit together.

The unique constraints are the final database-level guards:

- `bookings.hold_id` is unique.
- `idempotency_keys (user_id, idempotency_key)` is unique.

If a concurrent insert loses a unique-constraint race on `bookings.hold_id`, the
service catches `DataIntegrityViolationException` and returns the existing
booking. Under the event lock this is a defensive path, not the primary
serialization mechanism.

The controller always returns `201 Created` for a successful confirmation,
including an idempotent replay of the same key.

### Cancel a hold

`POST /api/v1/holds/{holdId}/cancel`

1. Read the hold's owner and event through a projection.
2. Verify ownership (`403` otherwise).
3. Lock the event row, then the hold row.
4. Require `status = ACTIVE` (`409` otherwise).
5. Set `status = CANCELLED` and commit.

A confirmed hold cannot be cancelled directly; its booking must be cancelled.

### Cancel a booking

`POST /api/v1/bookings/{bookingId}/cancel`

1. Read the booking's owner and event through a projection.
2. Verify ownership (`403` otherwise).
3. Lock the event row, then the booking row.
4. If already `CANCELLED`, return it unchanged (idempotent).
5. Require `status = CONFIRMED` (`409` otherwise).
6. Set `status = CANCELLED` and `cancelled_at = now()`.

The hold stays `CONFIRMED`. Inventory is released because the confirmed-booking
sum only includes `CONFIRMED` rows. A second cancellation therefore cannot
double-release seats.

### Update an event

`PUT /api/v1/events/{id}`

1. Lock the event row.
2. Require the creator or an `ADMIN` (`403` otherwise).
3. Expire overdue holds for the event.
4. Compute committed inventory = active holds + confirmed bookings.
5. Reject a new capacity below that value (`409`).
6. Update the event and commit.

### Delete an event

`DELETE /api/v1/events/{id}`

1. Lock the event row.
2. Require the creator or an `ADMIN`.
3. Expire overdue holds for the event.
4. Reject if active holds or confirmed bookings remain (`409`).
5. Reject if any booking history exists for the event (`409`), because
   `bookings.event_id` uses `ON DELETE RESTRICT`.
6. Delete the event. Holds cascade; booking history is never silently removed.

### Expiry sweeper

`HoldExpirationScheduler` runs on a fixed delay, every
`app.hold.expiry-sweep-ms` (default 5000 ms):

1. Find candidate holds with `status = 'ACTIVE'` and `expires_at <= now()`.
2. Group them by `event_id`.
3. Lock each event row once.
4. Re-read each hold under the lock and re-check status and expiry.
5. Run a conditional `UPDATE ... WHERE id = ? AND status = 'ACTIVE' AND
   expires_at <= now()`.

The conditional update makes concurrent sweepers idempotent: only one instance
can flip a given row from `ACTIVE` to `EXPIRED`.

### Reads

`GET /events`, `GET /events/{id}`, and the reconciliation endpoint are
non-mutating. They do not extend a hold or write an expiry status. Expired
`ACTIVE` holds are already excluded by the `expires_at > now()` predicate, so a
stale hold cannot inflate usage even if the sweeper has not run yet.

The application computes inventory sums through repository queries. The
`event_inventory` view exists for SQL reporting and manual inspection; it is not
the code path used by the API.

## Expiration details

- Default TTL: 120 seconds (`app.hold.ttl-seconds`, env `HOLD_TTL_SECONDS`).
- `expires_at` is stored as UTC `timestamptz`.
- `remainingSeconds` is computed from `expires_at` when a hold response is
  serialized.
- Hold creation and the sweeper use the application clock.
- Confirmation re-checks expiry using PostgreSQL `now()` to avoid trusting a
  client or a skewed application clock.
- An `ACTIVE` hold with `remainingSeconds = 0` may still exist until the
  sweeper flips it; confirmation rejects it because it compares against the
  database time.
- Reads never extend the TTL.

## Idempotency details

- The primary confirmation endpoint is
  `POST /api/v1/holds/{holdId}/confirm`.
- The key scope is `(user_id, idempotency_key)`.
- The server computes the request hash; the client does not supply it for this
  endpoint.
- Retrying with the same key and hold returns the original booking, including
  after that booking has been cancelled.
- Reusing the same key with a different hold produces a different hash and is
  rejected with `409 Conflict`.
- Idempotency keys are not garbage-collected in this version.
- The legacy `POST /api/v1/bookings` endpoint accepts `holdId`,
  `idempotencyKey`, and a required `requestHash` field, but the service ignores
  the client-supplied hash and computes the same server-side hash. New clients
  should use the hold-confirm endpoint.

## Reconciliation

`GET /api/v1/admin/reconciliation` and
`GET /api/v1/admin/reconciliation/{eventId}` (ADMIN only) compute:

```text
available = max(0, capacity - active_holds - confirmed_bookings)
mismatch  = available < 0
            || available > capacity
            || available + active_holds + confirmed_bookings != capacity
```

These endpoints are read-only audits. They do not repair data. The expected
result after a quiescent test run is `mismatch: false`. Because the audit does
not take event locks, a strict check should be run when the system is not under
concurrent mutation.

## Guarantees and evidence

| Guarantee | Mechanism | Evidence |
| --- | --- | --- |
| G1 — no overselling | Event row lock around every capacity check and mutation | Automated concurrency tests (Docker-gated) and manual runs recorded in `docs/TEST_REPORT.md` |
| G2 — automatic expiry | Scheduled sweeper plus `expires_at > now()` filtering and database-time re-check on confirmation | Manual TTL run in `docs/TEST_REPORT.md`; sweeper code |
| G3 — idempotent confirmation | Server-side request hash, unique key scope, unique `bookings.hold_id`, replay returns original booking | Automated idempotency test (Docker-gated) and manual retry run |
| G4 — owner-only access | Principal id checked on every hold/booking read and mutation | Automated ownership test (Docker-gated) and manual 403 checks |
| G5 — exact reconciliation | Derived sums and a read-only audit endpoint | Manual audit recorded in `docs/TEST_REPORT.md` |

The Docker-gated tests are skipped when Docker is unavailable. See
`docs/TEST_REPORT.md` for the current environment's results.

## Known limits

- Inventory is quantity-based. There is no seat-number or section assignment.
- Search and city filtering currently happen in application memory after
  loading events; this is acceptable for the demo catalog, not for a large
  production catalog.
- Idempotency records have no retention policy.
- The sweeper is a scheduled in-process job. On a sleeping free-tier instance it
  resumes on wake; correctness during sleep still comes from the
  `expires_at > now()` predicate and the confirmation re-check.
- The audit endpoint is not a repair tool and does not lock events.
- Application nodes should run with synchronized clocks because hold creation
  and sweeping use the application clock; confirmation uses database time.

## Code map

| Concern | File |
| --- | --- |
| Event lock query | `backend/src/main/java/com/seatlock/event/EventRepository.java` |
| Hold creation/cancellation/expiry | `backend/src/main/java/com/seatlock/hold/HoldService.java` |
| Hold queries and conditional expiry | `backend/src/main/java/com/seatlock/hold/HoldRepository.java` |
| Confirmation and booking cancellation | `backend/src/main/java/com/seatlock/booking/BookingService.java` |
| Event capacity update/delete guards | `backend/src/main/java/com/seatlock/event/EventService.java` |
| Scheduled sweeper | `backend/src/main/java/com/seatlock/hold/HoldExpirationScheduler.java` |
| Reconciliation audit | `backend/src/main/java/com/seatlock/audit/AuditController.java` |
| Schema and seed | `backend/src/main/resources/db/migration/V1`–`V7` |
| Reporting view | `backend/src/main/resources/db/migration/V6__create_inventory_view.sql` |
