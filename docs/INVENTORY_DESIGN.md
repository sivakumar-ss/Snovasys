# SeatLock Inventory Design

## Overview

SeatLock enforces the invariant

```
active_holds + confirmed_bookings <= event_capacity
```

at the database level using PostgreSQL transactions and row-level locks. No
frontend check, Java `synchronized` block, or in-memory map is involved.

## Tables involved

- `events` — `capacity` is the hard ceiling.
- `holds` — `ACTIVE`/`EXPIRED`/`CANCELLED`/`CONFIRMED` rows reserving seats.
- `bookings` — `CONFIRMED` rows consuming seats.

## Hold creation sequence (`POST /api/events/{eventId}/holds`)

Executed inside a single `@Transactional` method:

1. **Lock the event row.**
   ```sql
   SELECT id, capacity FROM events WHERE id = $1 FOR UPDATE;
   ```
   This serializes every inventory-changing operation for the event. Concurrent
   requests for the same event block until the lock is released.

2. **Expire overdue holds for this event** (while still holding the lock):
   ```sql
   UPDATE holds
   SET status = 'EXPIRED', updated_at = now()
   WHERE event_id = $1
     AND status = 'ACTIVE'
     AND expires_at <= now();
   ```

3. **Calculate active holds:**
   ```sql
   SELECT COALESCE(SUM(quantity), 0)
   FROM holds
   WHERE event_id = $1
     AND status = 'ACTIVE'
     AND expires_at > now();
   ```

4. **Calculate confirmed bookings:**
   ```sql
   SELECT COALESCE(SUM(quantity), 0)
   FROM bookings
   WHERE event_id = $1
     AND status = 'CONFIRMED';
   ```

5. **Validate requested quantity** is between `1` and `N` (controller + service).

6. **Check capacity:**
   ```
   active_holds + confirmed_bookings + requested <= capacity
   ```
   If not, roll back and return `409 Conflict`.

7. **Insert the hold:**
   ```sql
   INSERT INTO holds (event_id, user_id, quantity, status, expires_at)
   VALUES ($1, $2, $3, 'ACTIVE', now() + ttl);
   ```

8. **Commit.** The lock is released; the next waiter proceeds.

Because steps 1–7 run in one transaction holding the `FOR UPDATE` lock, two
simultaneous requests for the last seat cannot both pass step 6.

## Hold cancellation (`POST /api/holds/{holdId}/cancel`)

1. Load the hold, verify ownership (403 otherwise).
2. If not `ACTIVE`, reject (`409 Conflict`).
3. Lock the event row (`SELECT ... FOR UPDATE`).
4. Set `status = 'CANCELLED'`, commit.

## Booking confirmation (`POST /api/bookings`)

1. Load the hold, verify ownership.
2. Lock the event row.
3. Check idempotency key; if present and hash matches, return stored booking.
4. Verify hold is `ACTIVE` and not expired.
5. Insert booking, mark hold `CONFIRMED`, store idempotency key — all in the
   same transaction, commit.

## Hold expiration

- Default TTL: 120 seconds (`app.hold.ttl-seconds`, env `HOLD_TTL_SECONDS`).
- `expires_at` stored as `timestamptz` (UTC).
- `remainingSeconds` returned as `max(0, expires_at - now)`.
- Reads never extend TTL.
- A hold past `expires_at` is excluded by the `expires_at > now()` predicate
  even before the reaper runs, so stale holds never inflate usage.
- Reaper marks `ACTIVE` holds with `expires_at <= now()` as `EXPIRED`.

## Integration tests

`SeatLockApiIntegrationTest` runs against a real PostgreSQL Testcontainer and
covers registration, login, invalid credentials, unauthorized access, and event
discovery. Concurrency tests fire N parallel hold requests against a capacity
of 1 and assert exactly one succeeds; these are gated on Docker availability.

## Locking protocol summary

Every operation that changes inventory MUST, in order:

1. `BEGIN`.
2. `SELECT ... FROM events WHERE id = $1 FOR UPDATE`.
3. Expire overdue holds for that event.
4. Compute active holds + confirmed bookings.
5. Validate and mutate.
6. `COMMIT`.

No code path mutates inventory without first taking the event lock.
