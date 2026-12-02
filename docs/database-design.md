# SeatLock Database Design

## Overview

SeatLock stores its data in PostgreSQL. Schema evolution is managed with
Flyway (`backend/src/main/resources/db/migration`). Flyway applies each
versioned migration once and records it in `flyway_schema_history`.

The schema is intentionally small and normalized: **events hold capacity, holds
reserve seats, bookings confirm them, and idempotency keys make booking retries
safe.** Inventory is never cached; it is derived from holds and bookings at
transaction time.

## Tables

### `users`

Application accounts.

| Column | Type | Notes |
| --- | --- | --- |
| `id` | `uuid` | Primary key, `gen_random_uuid()`. |
| `name` | `varchar(120)` | Display name. |
| `email` | `varchar(254)` | Unique. Stored lowercased by the application. |
| `password_hash` | `varchar(100)` | BCrypt hash; plaintext is never persisted. |
| `role` | `varchar(20)` | `USER`, `ORGANIZER`, or `ADMIN`. |
| `created_at`, `updated_at` | `timestamptz` | Audit timestamps (UTC). |

**Purpose:** identity and authorization. `role` drives which operations a user may
perform (e.g. only `ORGANIZER`/`ADMIN` create events).

### `events`

The event catalog and the single source of truth for seat capacity.

| Column | Type | Notes |
| --- | --- | --- |
| `id` | `uuid` | Primary key. |
| `name` | `varchar(200)` | Event title. |
| `description` | `varchar(4000)` | Optional long description. |
| `venue` | `varchar(240)` | Venue name/address. |
| `event_date` | `timestamptz` | Start time (UTC). |
| `capacity` | `integer` | Hard ceiling on holdable/bookable seats. `> 0`. |
| `created_by` | `uuid` | FK to `users.id`. |
| `created_at`, `updated_at` | `timestamptz` | Audit timestamps. |

**Purpose:** describes an event and defines how many seats exist. Capacity is
never duplicated into a counter column; it is compared against derived usage.

### `holds`

Short-lived seat reservations.

| Column | Type | Notes |
| --- | --- | --- |
| `id` | `uuid` | Primary key. |
| `event_id` | `uuid` | FK to `events.id` (`on delete cascade`). |
| `user_id` | `uuid` | FK to `users.id` (`on delete cascade`). |
| `quantity` | `integer` | Seats reserved. `> 0`. |
| `status` | `varchar(20)` | `ACTIVE`, `CONFIRMED`, `CANCELLED`, `EXPIRED`. |
| `expires_at` | `timestamptz` | Hold expiry. |
| `created_at`, `updated_at` | `timestamptz` | Audit timestamps. |

**Purpose:** a hold reserves seats for a user for a short window. While `ACTIVE`
and not expired it counts against capacity. `CONFIRMED` holds have been
converted to a booking and no longer count as active. `CANCELLED`/`EXPIRED`
holds release their seats.

### `bookings`

Confirmed reservations.

| Column | Type | Notes |
| --- | --- | --- |
| `id` | `uuid` | Primary key. |
| `hold_id` | `uuid` | FK to `holds.id` (`on delete restrict`), **unique**. |
| `event_id` | `uuid` | FK to `events.id`. |
| `user_id` | `uuid` | FK to `users.id`. |
| `quantity` | `integer` | Seats booked. `> 0`. |
| `status` | `varchar(20)` | `CONFIRMED` or `CANCELLED`. |
| `booking_reference` | `varchar(64)` | Unique, human-facing reference. |
| `created_at` | `timestamptz` | Creation time. |
| `cancelled_at` | `timestamptz` | Set when cancelled. |

**Purpose:** the durable record of a confirmed reservation. The unique
`hold_id` guarantees a hold is booked at most once.

### `idempotency_keys`

Idempotency store for booking requests.

| Column | Type | Notes |
| --- | --- | --- |
| `id` | `uuid` | Primary key. |
| `user_id` | `uuid` | FK to `users.id` (`on delete cascade`). |
| `idempotency_key` | `varchar(128)` | Client-supplied key. |
| `request_hash` | `varchar(128)` | Hash of the request payload. |
| `booking_id` | `uuid` | FK to `bookings.id` (`on delete set null`). |
| `created_at` | `timestamptz` | Creation time. |

**Purpose:** makes booking confirmation safe to retry. The primary endpoint is
`POST /api/v1/holds/{holdId}/confirm` with an `Idempotency-Key` header. A
repeated request with the same `(user_id, idempotency_key)` returns the original
booking instead of creating a duplicate. `request_hash` rejects reusing a key
with a different request. The legacy `POST /api/v1/bookings` body-based endpoint
uses the same store.

## Relationships

```
users 1 ──< events        (events.created_by -> users.id)
users 1 ──< holds         (holds.user_id -> users.id)
users 1 ──< bookings      (bookings.user_id -> users.id)
users 1 ──< idempotency_keys (idempotency_keys.user_id -> users.id)

events 1 ──< holds        (holds.event_id -> events.id, cascade)
events 1 ──< bookings     (bookings.event_id -> events.id)

holds 1 ── 1 bookings     (bookings.hold_id -> holds.id, unique)
bookings 1 ──< idempotency_keys (idempotency_keys.booking_id -> bookings.id)
```

## Indexes

| Index | Table | Columns | Purpose |
| --- | --- | --- | --- |
| `ux_users_email` | `users` | `email` (unique) | Fast login lookup and duplicate prevention. |
| `ix_users_role` | `users` | `role` | Filter users by role. |
| `ix_events_event_date` | `events` | `event_date` | Browse upcoming events in time order. |
| `ix_events_created_by` | `events` | `created_by` | List events created by a user. |
| `ix_events_name` | `events` | `lower(name)` | Case-insensitive name search. |
| `ix_holds_event_id` | `holds` | `event_id` | All holds for an event (inventory calc). |
| `ix_holds_user_id` | `holds` | `user_id` | A user's holds. |
| `ix_holds_event_status` | `holds` | `(event_id, status)` | Inventory calc filtered by status. |
| `ix_holds_expires_at` | `holds` | `expires_at` | Expiry reaper scans. |
| `ix_holds_active_lookup` | `holds` | `(event_id, status, expires_at)` | Active (non-expired) holds for an event. |
| `ux_bookings_hold_id` | `bookings` | `hold_id` (unique) | One booking per hold. |
| `ux_bookings_reference` | `bookings` | `booking_reference` (unique) | Reference lookup and uniqueness. |
| `ix_bookings_event_id` | `bookings` | `event_id` | Bookings per event. |
| `ix_bookings_user_id` | `bookings` | `user_id` | A user's bookings. |
| `ix_bookings_status` | `bookings` | `status` | Filter confirmed/cancelled. |
| `ix_bookings_created_at` | `bookings` | `created_at` | Time-ordered booking lists. |
| `ux_idempotency_user_key` | `idempotency_keys` | `(user_id, idempotency_key)` (unique) | Idempotent retry detection. |
| `ix_idempotency_booking_id` | `idempotency_keys` | `booking_id` | Find the key for a booking. |
| `ix_idempotency_created_at` | `idempotency_keys` | `created_at` | Cleanup of old keys. |

## Constraints

- `ck_users_role`: role must be `USER`, `ORGANIZER`, or `ADMIN`.
- `ck_events_capacity`: `capacity > 0`.
- `ck_holds_quantity`: `quantity > 0`.
- `ck_holds_status`: status must be `ACTIVE`, `CONFIRMED`, `CANCELLED`, or `EXPIRED`.
- `ck_bookings_quantity`: `quantity > 0`.
- `ck_bookings_status`: status must be `CONFIRMED` or `CANCELLED`.
- `ux_users_email`: unique email.
- `ux_bookings_hold_id`: unique hold (one booking per hold).
- `ux_bookings_reference`: unique booking reference.
- `ux_idempotency_user_key`: unique `(user_id, idempotency_key)`.

Foreign keys use `on delete cascade` where child rows are meaningless without the
parent (holds, idempotency keys) and `on delete restrict` where history must
be preserved (bookings, events.created_by).

## Inventory safety (concurrency design)

**Rule:** inventory for an event must never exceed `events.capacity`.

**Strategy: event-level row locking.**

1. Every operation that changes inventory (create hold, confirm booking, cancel
   hold or booking, expire a hold, change event capacity, delete an event) runs
   inside a single database transaction.
2. Before computing or mutating inventory, the transaction locks the event row:
   ```sql
   select id, capacity from events where id = $1 for update;
   ```
   Some paths first read a scalar projection to discover the event id; the lock
   is still taken before the capacity check and before any write. This
   serializes all inventory-changing operations for that event at the database
   level. No frontend check and no Java `synchronized` is involved.
3. Within the same transaction, compute used seats:
   ```sql
   select coalesce(sum(quantity), 0)
   from holds
   where event_id = $1
     and status = 'ACTIVE'
     and expires_at > now();
   ```
   plus confirmed bookings:
   ```sql
   select coalesce(sum(quantity), 0)
   from bookings
   where event_id = $1
     and status = 'CONFIRMED';
   ```
4. If `used + requested > capacity`, the transaction rolls back with a conflict
   error. Otherwise the hold/booking is written and the transaction commits.

Because the `SELECT ... FOR UPDATE` is taken on the same `events` row by every
code path that mutates inventory, PostgreSQL guarantees that concurrent
transactions for the same event are serialized. Transactions for different
events proceed in parallel.

### Expired holds

Expired holds are excluded from inventory in two ways:

- **Status:** a hold that has been reaped is marked `EXPIRED` and no longer
  matches `status = 'ACTIVE'`.
- **Time:** even an `ACTIVE` hold with `expires_at <= now()` is excluded by the
  `expires_at > now()` predicate, so a stale hold can never inflate usage
  before the reaper runs.

The `event_inventory` view encodes both rules for SQL reporting and manual
inspection. The application services compute their inventory sums directly
through repository queries; they do not read the view on the API request path.

### Idempotency

Booking confirmation accepts an `idempotency_key`. The flow:

1. Lock the event row (via the hold's event).
2. Look up `(user_id, idempotency_key)` in `idempotency_keys`.
   - If present and `request_hash` matches, return the stored `booking_id`.
   - If present but the hash differs, reject with a conflict.
3. Otherwise create the booking, mark the hold `CONFIRMED`, and insert the
   idempotency key pointing at the new booking — all in the same transaction.

The unique constraint `ux_idempotency_user_key` is the final guard against
duplicate keys under concurrency.

## Backend enforcement

The Java layer uses JPA pessimistic locking to issue `SELECT ... FOR UPDATE`:

```java
@Lock(LockModeType.PESSIMISTIC_WRITE)
@Query("select e from Event e where e.id = :id")
Optional<Event> findByIdForUpdate(UUID id);
```

`HoldService`, `BookingService`, and `EventService` are `@Transactional`. The
hold/booking cancellation and confirmation paths first read a scalar projection
containing `user_id` and `event_id`, then lock the event row, then re-read the
hold or booking with `findByIdForUpdate`. The projection avoids putting a stale
entity in the persistence context while the transaction waits for the lock.
Hold creation and event capacity changes lock the event row directly. No method
uses `synchronized` and no check happens in the frontend.

## Sweeper

`HoldExpirationScheduler` runs every `app.hold.expiry-sweep-ms` (default 5000 ms)
and calls `HoldService.expireStaleHolds`. For each sweep:

1. Find `ACTIVE` holds with `expires_at <= now()`.
2. Group them by `event_id`.
3. Lock each event row with `select ... for update`.
4. Re-read each hold under the lock and re-check its status and expiry.
5. Run a conditional update:
   ```sql
   update holds
   set status = 'EXPIRED', updated_at = now()
   where id = $1
     and status = 'ACTIVE'
     and expires_at <= now();
   ```

The conditional update makes concurrent sweepers idempotent: only the instance
that flips a row from `ACTIVE` to `EXPIRED` counts. Because expired holds are
also excluded by the time predicate, the system stays correct even between
sweeper runs.
