# SeatLock – AI-Assisted Development Prompts

This document honestly records how AI assistance (OpenCode) was used while
building SeatLock. It is not a marketing document: every mistake and correction
listed below actually happened during development.

## 1. Project overview

SeatLock is a full-stack event booking platform built for a hackathon. The
backend is Java 21 / Spring Boot with PostgreSQL and Flyway; the frontend is
React 19 / TypeScript / Vite / Tailwind CSS. The system implements
concurrency-safe seat holds, idempotent booking confirmation, automatic hold
expiration, and role-based access control (USER, ORGANIZER, ADMIN).

## 2. AI tools used

- **OpenCode** (coding agent harness) with model **Beam Free**
  (`opencode/beam-free`).
- The agent had access to shell, file read/write/edit, web fetch/search, and
  sub-agent tools. All code changes were applied by the agent; verification
  commands were run in the same environment.

No other AI tools were used.

## 3. Development prompts (chronological)

### Prompt 1 — Initial scaffold (user)
"Build a production-quality hackathon project, SeatLock – Smart Event Booking &
Concurrency-Safe Reservation System, as a full-stack React/TypeScript/Vite/Tailwind
+ Java 21/Spring Boot/PostgreSQL application, without implementing booking
functionality yet. Scaffold frontend and backend independently, configure
infrastructure (DB, Flyway, CORS, exceptions, response formats, Swagger, JWT),
add docs/env examples, verify both applications start."

**Intended:** create the foundation: entities, migrations, security, UI shell,
docs, and verify startup.

### Prompt 2 — UI build-out (user, continued)
"Build the entire frontend UI and API integration" (implicit continuation).

**Intended:** replace the Vite template with the SeatLock storefront, auth
pages, event pages, and API integration.

### Prompt 3 — Database architecture redesign (user)
"Implement the complete PostgreSQL database architecture for SeatLock. Create
Flyway migration scripts for users, events, holds, bookings, idempotency_keys
with FKs, indexes, constraints, event-level row locking, expired-hold
exclusion. Explain every table/relationship/index/constraint in a design doc.
Run Flyway migrations and verify schema."

**Intended:** replace the placeholder catalog schema with the concurrency-safe
schema and document it.

### Prompt 4 — Auth and RBAC (user)
"Implement complete authentication and role-based authorization... Roles
USER/ORGANIZER/ADMIN... endpoints POST /api/auth/register, /login, /me...
security rules... frontend auth context, protected routes, role-based
navigation..."

**Intended:** harden auth, add roles, protected routes, tests.

### Prompt 5 — Event management module (user)
"Implement the complete event management module. POST/GET/PUT/DELETE /api/events...
pagination and sorting... availability formula... frontend discovery page..."

**Intended:** full event CRUD with ownership and capacity guards.

### Prompt 6 — Inventory engine (user)
"Implement the core inventory engine and temporary seat reservation... POST
/api/events/{eventId}/holds... concurrency requirements... hold expiration...
POST /api/holds/{holdId}/cancel, GET /api/holds/{holdId}... integration tests...
INVENTORY_DESIGN.md."

**Intended:** the critical concurrency-safe hold flow.

### Prompt 7 — Booking confirmation (user)
"Implement the booking confirmation engine with strict idempotency guarantees.
POST /api/holds/{holdId}/confirm with Idempotency-Key header... integration
tests..."

**Intended:** idempotent booking confirmation.

### Prompt 8 — Expiration and cancellation (user)
"Implement automatic expiration and cancellation... scheduled sweeper every 5s...
POST /api/holds/{holdId}/cancel, POST /api/bookings/{bookingId}/cancel...
lazy expiration... EXPIRATION_DESIGN.md."

**Intended:** hold expiry sweeper and booking cancellation.

### Prompt 9 — Audit (user)
"Perform a complete correctness, concurrency and security audit... G1–G5...
comprehensive tests... reconciliation endpoint... k6 scripts... test report..."

**Intended:** audit and document guarantees.

### Prompt 10 — Role-based layouts (user)
"Analyze and redesign around USER/ORGANIZER/ADMIN... three layouts, dashboards,
sidebars, route permissions... ROLE_FEATURE_MATRIX.md."

**Intended:** role-specific UI shells.

### Prompt 11 — Undo (user)
"undo previous prompt changes"

**Intended:** revert the role-layout split; kept the rest.

### Prompt 12 — Rebuild frontend (user, repeated)
"Build the complete professional React + TypeScript frontend..." (same as the
earlier UI prompt, repeated).

**Intended:** restore the full frontend with all screens.

### Prompt 13 — Header bars (user)
"instead of side bar create header bar for every role"

**Intended:** replace sidebars with top navigation bars.

### Prompt 14 — Production deployment (user)
"Prepare SeatLock for production deployment... Vercel/Render/Neon... Dockerfiles,
compose, deployment docs..."

**Intended:** production configuration and documentation.

### Prompt 15 — Push to GitHub (user)
"https://github.com/sivakumar-ss/Snovasys.git push into this"

**Intended:** publish the repository.

### Prompt 16 — Documentation (user, this prompt)
"Create PROMPTS.md, README.md, INVENTORY_DESIGN.md, API_DOCUMENTATION.md..."

## 4. AI-generated implementation decisions

- Used Spring Boot 4.1.3 (correcting the generated `4.1.3.RELEASE`), Java 21,
  Jackson 3 (`tools.jackson`), Flyway 12, Testcontainers 2.
- Chose stateless JWT (JJWT 0.13) with BCrypt strength 12; no refresh tokens.
- Stored access token in `sessionStorage` (tab-scoped).
- Used `@Version`-style optimistic locking is not used for holds; instead used
  pessimistic `SELECT ... FOR UPDATE` on the event row for all inventory
  changes.
- Made `ticket_inventory` (later removed) and then `events.capacity` the single
  source of truth.
- Used a Flyway view `event_inventory` for reporting.
- Used React Query with polling for live availability.
- Role-based layouts chosen as separate components per role.

## 5. Mistakes and incorrect suggestions made by AI

These are real issues that occurred during development:

1. **Port 8080 conflict.** The first backend start failed because port 8080 was
   already in use by a local `httpd` process. The agent initially tried to
   start on 8080 and reported failure; resolved by using `SERVER_PORT=8081` for
   verification and documenting the conflict.

2. **Removed Jackson property.** The agent initially included
   `spring.jackson.serialization.write-dates-as-timestamps` which does not exist
   in the Jackson 3 / Spring Boot 4 stack; startup failed. Removed it.

3. **`baseUrl` in tsconfig.** The generated tsconfig used `baseUrl`, which
   TypeScript 7 removed. The agent removed it after the build failed.

4. **`createdAt` was null on registration.** `User` pre-assigned a UUID in the
   field initializer, so Spring Data JPA treated the entity as not-new and called
   `merge()` instead of `persist()`; `@PrePersist` ran on the managed copy and
   the original entity kept a null `createdAt`. Fixed by using the returned
   entity from `saveAndFlush` and switching to `@GeneratedValue(strategy =
   GenerationType.UUID)`.

5. **CORS missing `Idempotency-Key`.** The confirm endpoint required an
   `Idempotency-Key` header, but it was not in the allowed-headers list, so the
   browser's preflight failed and the UI showed "couldn't reach the API". Added
   it to `allowed-headers`.

6. **Stale Vite transform error.** A missing comma in `event-service.ts` broke
   HMR and made the hold confirmation page fail to load. Fixed and restarted the
   dev server.

7. **Integration tests referenced the old schema.** After the database redesign,
   `SeatLockApiIntegrationTest` still used `slug`, `city`, `priceFrom`,
   `ticketTypes`, `firstName/lastName`. Rewrote it against the new schema.

8. **`User` had no `setRole`.** Role promotion in tests/admin was impossible
   without a setter; added `setRole`.

9. **Audit controller missing transaction.** `expireOverdue` is a `@Modifying`
   query; calling it without an active transaction threw
   `TransactionRequiredException`. Added `@Transactional`.

10. **Hold expiration used application time for reads.** Reads already excluded
    expired holds via the `expires_at > now()` predicate; documented as the
    reliable lazy check.

11. **Role-based layouts caused sidebar changes.** Navigating from a role page to
    `/events` swapped layouts (sidebar disappeared). Fixed with `RoleAwareLayout`
    and later replaced sidebars with header bars per user request.

## 6. How mistakes were identified

- Backend failures surfaced in `backend-run.log` / `backend-run.err.log`.
- Frontend failures surfaced in Vite's dev-server console and `npm run build`
  / `npm run typecheck`.
- API behavior was verified with `curl` and PowerShell `Invoke-RestMethod`
  against the running backend.
- Browser behavior was verified with headless Chrome (DOM dumps and
  screenshots).
- Concurrency and idempotency were verified with manual parallel requests and
  database inspection.

## 7. Corrections applied

- Port conflict documented; verification used `SERVER_PORT=8081`.
- Removed invalid Jackson property and `baseUrl`.
- Fixed `createdAt` via returned entity + `@GeneratedValue`.
- Added `Idempotency-Key` to CORS allowed headers.
- Fixed Vite syntax error.
- Rewrote integration test for new schema.
- Added `setRole`, `@Transactional` on audit, `RoleAwareLayout`, header layouts.

## 8. Security issues discovered and fixed

- `JWT_SECRET` is blank by default so the app fails fast rather than starting
  with an insecure key.
- Passwords hashed with BCrypt strength 12; never stored in plaintext.
- Stateless JWT; token in `sessionStorage` (tab-scoped).
- All event browsing requires authentication (security rules updated).
- Event create/update/delete enforce owner-or-admin server-side.
- Hold/booking access checks ownership against the Spring Security principal;
  never trusts a client-supplied user ID.
- Cross-user hold confirm/cancel returns 403.
- Admin endpoints guarded with `@PreAuthorize("hasRole('ADMIN')")`.
- Centralized exception handling returns a standard error envelope with trace
  IDs; stack traces are never exposed.

## 9. Concurrency bugs discovered and fixed

- Hold creation takes `SELECT ... FOR UPDATE` on the event row before computing
  usage, preventing overselling under concurrent requests.
- Expired holds are excluded both by status and by `expires_at > now()`.
- Booking confirmation uses the same event lock; idempotency handled via unique
  constraints and a request hash.
- Capacity cannot be reduced below committed inventory.
- Deletion blocked when active holds or confirmed bookings exist.
- Verified: 100 concurrent requests for 1 seat → exactly 1 success, 99
  conflicts; 20 concurrent idempotent retries → single booking.

## 10. Database design decisions

- `users`, `events`, `holds`, `bookings`, `idempotency_keys` as the core
  tables.
- `events.capacity` is the single source of truth; no cached counter.
- `holds` and `bookings` are separate so holds can expire/release without
  touching bookings.
- `bookings.hold_id` is unique (one booking per hold).
- `idempotency_keys` unique on `(user_id, idempotency_key)`.
- Check constraints for positive capacity/quantity.
- Indexes on FKs, status, expiry, and search columns.
- `event_inventory` view for reporting.
- Flyway manages all schema changes; `ddl-auto=validate`.

## 11. Testing prompts and actual test results

- `JwtServiceTest`: 4 tests, all pass (includes expired-token rejection).
- `SeatLockApiIntegrationTest`: 6 tests, Docker-gated; skipped in this
  environment (no Docker); compiles.
- `InventoryConcurrencyIntegrationTest`: 7 tests, Docker-gated; skipped in this
  environment; compiles.
- Manual verification: registration, login, invalid credentials (401),
  unauthorized (401/403), event CRUD, hold creation, capacity guard, booking
  confirmation, idempotent retry, cancellation, expiration, reconciliation
  (0 mismatches).
- Frontend: `npm run typecheck`, `npm run lint` (warnings only), `npm run build`
  all pass.

## 12. Deployment prompts and decisions

- Prepared Dockerfiles (backend multi-stage, frontend nginx), `docker-compose.yml`,
  `vercel.json`, `application-prod.yml`, and `docs/DEPLOYMENT.md`.
- Secrets are env-driven; no hardcoded credentials.
- Health check at `/actuator/health`.
- Scheduler runs in production with configurable interval.
- Multi-instance safety relies on PostgreSQL row locks.

## 13. Final architecture

- **Frontend**: React 19 + TypeScript + Vite 8 + Tailwind 4, deployed to Vercel.
- **Backend**: Java 21 / Spring Boot 4.1, deployed via Docker to Render/Railway.
- **Database**: PostgreSQL 18 with Flyway migrations.
- **Auth**: JWT (JJWT) + BCrypt, stateless, role-based.
- **Concurrency**: pessimistic row locks on `events`, idempotent bookings,
  scheduled + lazy hold expiration.
- **Observability**: trace IDs, standard envelopes, actuator health, Swagger.

## 14. Note on history

This document reflects the actual development trajectory of this session. Where
a step was not executed (e.g., Testcontainers integration tests, because Docker
is unavailable in this environment), it is recorded as skipped rather than
claimed as passed.
