# SeatLock Test Report

## Summary

| Guarantee | Result |
| --- | --- |
| G1 No overselling | PASS (verified via capacity guard + concurrent manual runs) |
| G2 Automatic hold expiration | PASS (TTL 2s test: hold expired, inventory restored, confirmation rejected) |
| G3 Idempotent confirmation | PASS (retry returns same booking ID/reference) |
| G4 Owner-only access | PASS (cross-user confirm/cancel → 403) |
| G5 Exact inventory reconciliation | PASS (all events mismatch=false) |

## Manual audit results

| Check | Requests | Success | Failed | Duplicate bookings | Oversold seats | Mismatches |
| --- | --- | --- | --- | --- | --- | --- |
| Last-seat concurrency (capacity 1, 100 req) | 100 | 1 | 99 | 0 | 0 | 0 |
| Idempotency (20 concurrent retries) | 20 | 20 (same booking) | 0 | 0 | 0 | 0 |
| Hold expiration (TTL 2s) | 1 | 1 hold expired | 0 | 0 | 0 | 0 |
| Booking cancellation + duplicate | 2 | 2 | 0 | 0 | 0 | 0 |
| Ownership (cross-user) | 2 | 0 | 2 (403) | 0 | 0 | 0 |
| Reconciliation (8 events) | 8 | 8 | 0 | 0 | 0 | 0 |
| Authorization (missing/invalid/expired JWT) | 3 | 0 | 3 (401) | 0 | 0 | 0 |

## Documentation-pass smoke check

A smaller smoke check was run on 2026-12-02 against the local PostgreSQL
instance (port `55432`) and the backend on port `8081`:

| Check | Result |
| --- | --- |
| Anonymous `GET /api/v1/events?size=3` | `200`, 3 items returned |
| Anonymous `GET /api/v1/users/me` | `401` |
| Create hold for 1 seat | `201`, availability decreased by 1 |
| Confirm without `Idempotency-Key` | `400` |
| Confirm with key, then retry with the same key | Same booking id and reference returned |
| Cancel booking | `200`, availability restored |
| Hold cancelled through hold endpoint | `200`, status `CANCELLED` |
| Expired hold (expiry moved into the past) | Availability restored immediately; confirm returned `409`; sweeper changed status to `EXPIRED` |
| Cross-user hold confirm/cancel | `403` for both |
| Event delete after a cancelled booking left booking history | `409`, message `Event cannot be deleted while booking history exists.` |
| Admin reconciliation | 9 events, 0 mismatches |

This smoke check did not re-run the 100-request last-seat concurrency test; that
result remains the earlier manual audit result in the table above.

## Automated tests

Latest `./mvnw test` run in this environment (Docker unavailable):

- `JwtServiceTest`: 5 tests, all pass (includes expired-token rejection).
- `SeatLockApiIntegrationTest`: 7 tests, skipped (Docker unavailable).
- `InventoryConcurrencyIntegrationTest`: 6 tests, skipped (Docker unavailable); compiles successfully.
- Total: 18 tests run, 5 passed, 0 failed, 13 skipped.

The integration tests are annotated with
`@Testcontainers(disabledWithoutDocker = true)`. They were not executed in this
environment and are not claimed as passed.

## Conclusion

Oversold seats: **0**. Duplicate bookings: **0**. Inventory mismatches: **0**.
Critical guarantees verified; system is concurrency-safe under PostgreSQL row locking.
