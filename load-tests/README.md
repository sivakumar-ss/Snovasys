# SeatLock load tests

[k6](https://k6.io/) scripts covering event discovery, JWT authentication, and
the hold/confirmation inventory path.

## Prerequisites

- A running SeatLock API with a seeded database.
- k6 installed (`winget install k6.k6`, `brew install k6`, or see the k6 docs).

## Run

Default target: `http://localhost:8080/api/v1`.

```bash
k6 run load-tests/smoke.js
k6 run load-tests/browse-and-auth.js
k6 run load-tests/concurrent-booking.js
```

Point the tests at another API port or host:

```bash
k6 run -e BASE_URL=http://localhost:8081/api/v1 load-tests/browse-and-auth.js
```

## What is measured

| Script | Traffic | Thresholds |
| --- | --- | --- |
| `smoke.js` | 5 VUs for 20s: list events, open a detail page, health check | p95 < 500 ms, error rate < 1%, checks > 99% |
| `browse-and-auth.js` | 15 req/s browsing + 10 VUs registering, logging in, and reading their profile | p95 browse < 500 ms, p95 auth < 1000 ms, error rate < 1% |
| `concurrent-booking.js` | 50 requests/s for 30s: login, create a hold, confirm with an idempotency key | p95 < 2000 ms, failed requests < 50% |

The auth scenario creates a new user per iteration, so run it against a
development or ephemeral database. The concurrent-booking script creates real
holds and bookings and uses a shared load-test account
(`TEST_EMAIL` / `TEST_PASSWORD`, defaulting to `loadtest@seatlock.test` /
`SeatLock123`); point it at an ephemeral database.
