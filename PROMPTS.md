# SeatLock — AI-Assisted Development Record

This document records how AI assistance was used to build SeatLock. It is not a
marketing narrative. It separates what can be checked in the repository from
what was reported during development but whose original logs are no longer
available.

The guiding rule for this document is simple: do not invent a prompt, a bug, a
test result, or a deployment URL.

## 1. Project

SeatLock is a full-stack event booking platform built for a hackathon:

- **Backend:** Java 21, Spring Boot 4.1.3, Spring Security, Spring Data JPA,
  PostgreSQL, Flyway.
- **Frontend:** React 19, TypeScript 7, Vite 8, Tailwind CSS 4, React Router,
  TanStack Query, Axios.
- **Core behavior:** event discovery, JWT authentication and roles, short-lived
  seat holds, idempotent booking confirmation, automatic hold expiry,
  cancellation, and an admin reconciliation audit.
- **Concurrency model:** PostgreSQL event-row locks (`SELECT ... FOR UPDATE`).
  No application-level `synchronized` block or in-memory lock is used for
  correctness.

## 2. AI tooling

- **Harness:** OpenCode, a coding-agent harness with shell, file read/write/edit,
  web fetch/search, and sub-agent tools.
- **Model recorded for this documentation session:**
  `opencode/deepseek-v4.1-flash-free`.
- Earlier development sessions happened before this record was consolidated.
  Their model identifiers were not stored in the repository, so this document
  does not guess them. The previous draft's claim that the project used
  `opencode/beam-free` is not supported by the current session metadata and has
  been removed.
- No other AI tools are claimed.

All code changes were applied by the agent in this workspace. Verification
commands were run in the same environment. Where a command could not run, the
limitation is stated rather than hidden.

## 3. Prompt history

The prompts below are the working list from the development sessions. Short
prompts are quoted; longer prompts are summarized. Entries up to Prompt 17 were
consolidated after the fact because the exact wording of those earlier sessions
was not stored in the repository. From Prompt 18 onward this document is a
dated session log written on the day of the work; the verification section
records the commands and results from those sessions.

### Prompt 1 — Initial scaffold

> Build a production-quality hackathon project, SeatLock — Smart Event Booking &
> Concurrency-Safe Reservation System, as a full-stack
> React/TypeScript/Vite/Tailwind + Java 21/Spring Boot/PostgreSQL application,
> without implementing booking functionality yet. Scaffold frontend and backend
> independently, configure infrastructure (DB, Flyway, CORS, exceptions,
> response formats, Swagger, JWT), add docs/env examples, and verify both
> applications start.

**Intent:** create the foundation: entities, migrations, security, UI shell,
documentation, and a verified startup.

### Prompt 2 — UI build-out

> Build the entire frontend UI and API integration.

**Intent:** replace the Vite template with the SeatLock storefront, auth pages,
event pages, and API integration.

### Prompt 3 — Database architecture

> Implement the complete PostgreSQL database architecture for SeatLock. Create
> Flyway migration scripts for users, events, holds, bookings, and
> idempotency_keys with foreign keys, indexes, constraints, event-level row
> locking, and expired-hold exclusion. Explain every table, relationship, index,
> and constraint in a design document. Run Flyway migrations and verify the
> schema.

**Intent:** replace the placeholder catalog schema with the concurrency-safe
schema and document it.

### Prompt 4 — Authentication and RBAC

> Implement complete authentication and role-based authorization. Roles
> USER/ORGANIZER/ADMIN. Endpoints for register, login, and the current profile.
> Security rules, frontend auth context, protected routes, and role-based
> navigation.

**Intent:** harden auth, add roles, protected routes, and tests.

### Prompt 5 — Event management

> Implement the complete event management module: create, list, update, and
> delete events; pagination and sorting; the availability formula; and the
> frontend discovery page.

**Intent:** full event CRUD with ownership and capacity guards.

### Prompt 6 — Inventory engine

> Implement the core inventory engine and temporary seat reservation. Create
> holds for an event, enforce the concurrency requirements, expire holds, support
> hold cancellation and lookup, add integration tests, and write
> INVENTORY_DESIGN.md.

**Intent:** the critical concurrency-safe hold flow.

### Prompt 7 — Booking confirmation

> Implement the booking confirmation engine with strict idempotency guarantees.
> Confirm a hold with an Idempotency-Key header and add integration tests.

**Intent:** idempotent booking confirmation.

### Prompt 8 — Expiration and cancellation

> Implement automatic expiration and cancellation. Add a scheduled sweeper,
> hold cancellation, booking cancellation, lazy expiration, and
> EXPIRATION_DESIGN.md.

**Intent:** hold expiry and booking cancellation.

### Prompt 9 — Correctness audit

> Perform a correctness, concurrency, and security audit against the G1–G5
> guarantees. Add comprehensive tests, a reconciliation endpoint, k6 scripts,
> and a test report.

**Intent:** audit and document the guarantees.

### Prompt 10 — Role-based layouts

> Analyze and redesign the frontend around USER/ORGANIZER/ADMIN: three layouts,
> dashboards, sidebars, route permissions, and a role feature matrix.

**Intent:** role-specific UI shells.

### Prompt 11 — Undo

> Undo the previous prompt's changes.

**Intent:** revert the role-layout split while keeping the rest of the work.

### Prompt 12 — Rebuild frontend

> Build the complete professional React + TypeScript frontend with all screens.

**Intent:** restore the full frontend after the revert.

### Prompt 13 — Header bars

> Instead of a sidebar, create a header bar for every role.

**Intent:** replace sidebars with top navigation bars.

### Prompt 14 — Production deployment preparation

> Prepare SeatLock for production deployment on Vercel/Render/Neon: Dockerfiles,
> Compose files, environment examples, and deployment documentation.

**Intent:** production configuration and documentation.

### Prompt 15 — Publish

> Push the repository to
> `https://github.com/sivakumar-ss/Snovasys.git`.

**Intent:** publish the repository.

### Prompt 16 — Documentation

> Create PROMPTS.md, README.md, INVENTORY_DESIGN.md, and
> API_DOCUMENTATION.md.

**Intent:** document the project for reviewers and future maintainers.

### Prompt 17 — Documentation accuracy pass

> Audit the repository and correct the documentation so it matches the
> implemented code. Do not claim a deployment, a test pass, or a debugging step
> that cannot be supported.

**Intent:** remove stale API paths, stale schema claims, contradictory security
claims, and unsupported deployment/test claims.

### Prompt 18 — Full feature and guarantee audit (2026-12-11)

> Audit the existing SeatLock application against 7 required features and 5
> system guarantees using the real code, database schema, APIs, and tests.
> Produce a per-item PASS/PARTIAL/FAIL/NOT TESTED table with evidence, an
> overall completion percentage, and a separate critical-bugs list. Test
> last-seat concurrency, repeated confirmation with the same idempotency key,
> hold expiration/cancellation, and cross-user access. Do not modify code and
> do not invent test results.

**Intent:** verify the app as built, not as documented.

**What was done in this session:**

- Inspected `HoldService`, `BookingService`, controllers, repositories,
  `SecurityConfig`, Flyway V1–V8, the expiration scheduler, `EventService`,
  `AuthService`, `AuditController`, and the matching frontend pages, hooks,
  and services.
- Created a scratch PostgreSQL 19 cluster (port 55440, trust auth) because the
  pre-existing local clusters had unknown credentials or broken data
  directories. Ran Flyway V1–V8 against it and started the backend on port 8090
  with `HOLD_TTL_SECONDS=15` and `HOLD_EXPIRY_SWEEP_MS=2000` for live testing.
- Ran `./mvnw test`: 24 tests, 11 passed, 13 skipped (Testcontainers requires
  Docker, which is unavailable here).
- Ran the frontend `tsc -b` build (exit 0) and `oxlint` (warnings only); there
  are no frontend test files.
- Ran live API test scripts from the temp directory (not committed): auth,
  event creation and role denial, anonymous browsing, holds, idempotent
  confirmation, expiry, cancellation, ownership, a 40-request last-seat race,
  20 concurrent same-key confirms, and admin reconciliation with DB
  ground-truth checks.

**Result recorded at the time:** all 7 features passed except F7 (the "My
Bookings" page shows bookings only; holds are on a separate page) → 6 PASS,
1 PARTIAL. All 5 guarantees passed. No critical bugs found. Overall
completion reported as ~93%. The backend was run against the scratch database
rather than relying on the skipped integration tests. The 13 skipped tests are
recorded as skipped, not passed.

### Prompt 19 — Organizer login help (2026-12-11)

> how can i login as a organizer
>
> the Render deployment

**Intent:** explain how to obtain an organizer account without a seeded
password.

**What was done in this session:** read `OrganizerBootstrap.java`,
`OrganizerBootstrapProperties.java`, `docs/DEPLOYMENT.md`, and `render.yaml`.
Confirmed that public registration always creates `USER`, the seeded demo
organizer was retired by V8, and the supported path is the
`BOOTSTRAP_ORGANIZER_ENABLED` + `BOOTSTRAP_ORGANIZER_EMAIL` environment
variables (optionally `BOOTSTRAP_ORGANIZER_PASSWORD` when creating the account)
followed by a restart and a fresh login so the JWT carries the new role. Gave
Render Dashboard steps, the expected promotion log line, verification via
`/api/v1/users/me`, cleanup of the variables, and the direct-SQL fallback.
No code changes were made.

### Prompt 20 — Submission readiness and as-you-go record (2026-12-11)

> a PROMPTS.md written as you go; the submission form on the site, filled in.
> Tech: any stack, any database - it must use a real database, not in-memory
> state that resets.

**Intent:** make the development record credible for submission and verify the
real-database requirement.

**What was done in this session:** confirmed the only JDBC driver in
`backend/pom.xml` is PostgreSQL, `application.yml` points at
`jdbc:postgresql://...`, Hibernate runs `ddl-auto: validate`, Flyway owns the
schema, and a grep for in-memory stores found none. Updated this document:
the introduction now distinguishes the reconstructed earlier prompts from the
dated entries from Prompt 18 onward, the verification section now records the
current 24-test result, and the prompts above were appended. A submission-form
answer draft was prepared from verified repository facts; external demo URLs
were left as placeholders rather than invented.

### Prompt 21 — Evaluator organizer credentials (2026-12-11)

> organizerseatlock@gmail.com
> password : organizer@123
> mention in the github where you can mention to see the evvalutors by
> highlighting credintials

**Intent:** give hackathon evaluators a ready-to-use organizer login in the
public repository.

**What was done in this session:** verified the supplied account against the
deployed API: `POST /api/v1/auth/login` returned `200` with
`role: ORGANIZER`, and `/actuator/health` returned `200` with `UP`. Added a
highlighted **Evaluator access** section to `README.md` with the credentials,
the deployed API/Swagger links, and a demo-only warning. The account is a
normal `ORGANIZER`, not the retired V7 seed. The deployed frontend URL is still
not verified in this repository snapshot, so it is not linked; evaluators
should use the frontend URL from the submission entry. No application code was
changed.

## 4. Implementation decisions

- **Java/Spring:** Spring Boot 4.1.3, Java 21, Spring Security, Spring Data JPA,
  Bean Validation, Flyway, Actuator.
- **Auth:** stateless JWT (JJWT 0.13), BCrypt strength 12, no refresh-token
  endpoint and no revocation list. The browser stores the token in
  `sessionStorage`.
- **Concurrency:** pessimistic `SELECT ... FOR UPDATE` on the event row for every
  inventory mutation. Optimistic `@Version` locking is not used for inventory.
- **Source of truth:** `events.capacity`. An earlier `ticket_inventory` design
  was removed. Availability is derived from active holds and confirmed bookings.
- **Reporting view:** Flyway creates `event_inventory` for SQL reporting and
  manual inspection. API services compute their sums through repositories rather
  than reading the view.
- **Expiry:** a scheduled sweeper plus `expires_at > now()` filtering. Reads are
  non-mutating; mutation paths expire overdue holds under the event lock.
- **Idempotency:** `Idempotency-Key` on
  `POST /holds/{holdId}/confirm`; the server computes the request hash from the
  hold and authenticated user; unique constraints back the check.
- **Frontend data:** TanStack Query with polling for event availability and hold
  countdown data.
- **Navigation:** role-aware header layouts, not sidebars.
- **Discovery:** event list and detail are public. Writes, holds, bookings,
  profile, and admin endpoints require authentication.

## 5. Corrections made during the accuracy pass

These are changes that were verified against the current source and applied in
this pass.

| Issue | Correction |
| --- | --- |
| Event update and delete computed committed inventory without the event row lock. | Both now call `EventRepository.findByIdForUpdate` before expiring holds and checking usage. |
| Hold and booking cancellation/confirmation read the child row before locking the event, leaving a stale-entity window. | They now read a scalar projection for `user_id`/`event_id`, lock the event, then re-read the child with `findByIdForUpdate`. |
| The audit endpoint was annotated `@Transactional` while only reading. | It is now `@Transactional(readOnly = true)`, and it no longer calls `expireOverdue` from a read path. |
| Event availability reads mutated hold status while serving a read. | `EventService.availableQuantity` is now non-mutating; expired holds are excluded by the time predicate. |
| Event deletion could pass the usage check but fail on the `bookings.event_id` foreign key when cancelled booking history existed. | Deletion now also rejects any existing booking history with a clear `409`. |
| A missing `Idempotency-Key` header was not handled explicitly. | `GlobalExceptionHandler` now maps `MissingRequestHeaderException` to `400 BAD_REQUEST`. |
| The API integration test expected anonymous event browsing to return `200`, while security required authentication. | Event `GET` routes are now public in `SecurityConfig`, matching the test and the intended discovery flow. |
| Frontend copy still said reservations were not enabled. | Home, event detail, auth layout, account, footer, and event-card copy now describe the live hold flow. |
| The root `INVENTORY_DESIGN.md` was missing. | The root file is now canonical; `docs/INVENTORY_DESIGN.md` points to it. |
| `API_DOCUMENTATION.md` documented booking creation as `POST /api/v1/bookings`. | The primary flow is now documented as `POST /api/v1/holds/{holdId}/confirm`; the legacy endpoint is marked legacy. |
| k6 scripts still used `slug`, `ticketTypes`, and `firstName`/`lastName`. | They now use `id`, capacity/availability fields, and the `name` registration field. |
| Test counts in the documentation were stale. | The recorded counts now match the test sources: 11 unit tests (5 JWT + 6 organizer bootstrap), 7 + 6 Docker-gated integration tests. |

### Reported during development, not independently re-verified

The previous draft also listed these issues. They came from session notes, but
the original logs are not in the repository, so they are recorded here as
reported history rather than as verified facts:

- An invalid Jackson date-serialization property was removed after a startup
  failure.
- A `baseUrl` setting in `tsconfig` was removed after a TypeScript build failure.
- A registration response initially returned a null `createdAt`; the entity
  mapping was changed to `@GeneratedValue(strategy = GenerationType.UUID)`.
- A missing comma in `event-service.ts` broke Vite HMR.
- The integration test was rewritten after the catalog schema changed.
- A `setRole` method was added to `User` for tests.
- Navigating between role layouts and `/events` initially swapped sidebars; the
  fix became `RoleAwareLayout`, and sidebars were later replaced with headers.

These items are not used as evidence for any guarantee.

## 6. Verification performed

### Backend

```bash
cd backend
./mvnw test
```

Result in this environment (Docker unavailable):

```text
Tests run: 24, Failures: 0, Errors: 0, Skipped: 13
OrganizerBootstrapTest: 6 passed
JwtServiceTest: 5 passed
SeatLockApiIntegrationTest: 7 skipped
InventoryConcurrencyIntegrationTest: 6 skipped
```

The integration tests are annotated with
`@Testcontainers(disabledWithoutDocker = true)`. They compile but were not
executed here. They are not claimed as passed.

### Frontend

```bash
cd frontend
npx tsc -b
npm run lint
```

`tsc -b` exits 0. `oxlint` exits 0 with warnings only (Fast Refresh export
shape and `set-state-in-effect` advisories). There is no frontend test script
in `package.json`. The production `npm run build` (which runs `tsc -b` before
Vite) was verified in an earlier pass; the bundle-size warning for the main
chunk is a warning, not a build failure.

### Manual results

`docs/TEST_REPORT.md` records an earlier manual audit run; that report itself
notes that the Docker-gated integration tests were skipped.

The 2026-12-11 audit re-ran the checks against a real backend and a scratch
PostgreSQL 19 database (port 55440) with `HOLD_TTL_SECONDS=15` and
`HOLD_EXPIRY_SWEEP_MS=2000`. Verified live:

- Registration 201 (`USER`), login 200, bad password 401.
- Organizer event creation 201; plain `USER` → 403; anonymous browse 200.
- Hold creation with `expiresAt`; over-capacity → 409; quantity 0 → 400.
- Confirmation 201; same key retry returned the same booking id and reference;
  missing key 400; key reuse with a different hold 409; same hold with a
  different key 409; cancelled-hold confirm 409.
- 40 parallel requests for the last seat: 1 success, 39 conflicts.
- 20 concurrent confirms with the same key: 1 booking row.
- Isolated expiry: available 3 → 5, hold status `EXPIRED`.
- Hold cancel 2 → 5; booking cancel 3 → 5.
- Cross-user hold confirm/cancel/read 403; cross-user booking read/cancel 403;
  anonymous 401.
- Admin reconciliation 200 with 0 mismatches; DB ground truth matched the API.

The test scripts lived in the temp directory, not in the repository. The
scratch database and backend were stopped after the audit. These results are
recorded as observed in this environment; they are not a substitute for the
Docker-gated integration suite.

### Deployment

The deployed backend was verified on 2026-12-11:

| Check | URL | Result |
| --- | --- | --- |
| Health | `https://seatlock-api-m39x.onrender.com/actuator/health` | `200`, status `UP` |
| OpenAPI JSON | `https://seatlock-api-m39x.onrender.com/v3/api-docs` | `200` |
| Event discovery | `https://seatlock-api-m39x.onrender.com/api/v1/events?size=1` | `200` |
| Organizer login | `POST /api/v1/auth/login` | `200`, role `ORGANIZER` |

No public frontend URL is claimed as verified. Deployment artifacts exist, but
the frontend deployment is not treated as complete until the checklist in
`README.md` passes against the real URL.

## 7. Security decisions

- `JWT_SECRET` is blank in `application.yml` so the application fails fast if it
  is missing or shorter than 32 bytes.
- Passwords are BCrypt-hashed with strength 12; plaintext passwords are never
  persisted.
- Tokens are stateless; the browser stores them in `sessionStorage` (tab-scoped).
- Event discovery is public; event writes require `ORGANIZER` or `ADMIN`, and
  update/delete enforce owner-or-admin server-side.
- Holds and bookings are checked against the authenticated principal; a
  client-supplied user id is never trusted.
- Cross-user hold confirm/cancel and booking access return `403`.
- Admin endpoints use `@PreAuthorize("hasRole('ADMIN')")`.
- Errors use a standard envelope with a trace id; stack traces are not exposed.
- CORS allows the exact configured origins and includes `Idempotency-Key` in the
  allowed headers.

## 8. Concurrency decisions

- Every inventory mutation takes the event row lock before computing usage.
- Lock order is `events -> holds/bookings`, consistently across confirmation,
  cancellation, and the sweeper.
- Expired holds are excluded by both status and `expires_at > now()`.
- Confirmation re-checks expiry with PostgreSQL `now()`, not the client clock.
- `bookings.hold_id` is unique; `(user_id, idempotency_key)` is unique.
- Capacity cannot be reduced below committed inventory.
- Deletion is blocked by active holds, confirmed bookings, or booking history.
- The sweeper rechecks each hold under the event lock and uses a conditional
  update, so multiple sweepers are idempotent.

## 9. Database decisions

- Core tables: `users`, `events`, `holds`, `bookings`, `idempotency_keys`.
- `events.capacity` is the single source of truth; no cached counter.
- Holds and bookings are separate so a hold can expire or be cancelled without
  rewriting booking history.
- `bookings.hold_id` is unique (one booking per hold).
- `idempotency_keys` is unique on `(user_id, idempotency_key)`.
- Check constraints require positive capacity and quantity and valid statuses.
- Indexes cover foreign keys, status, expiry, and lookup columns.
- `event_inventory` is a reporting view, not the API's inventory source.
- Flyway manages schema changes; Hibernate runs with `ddl-auto=validate`.

## 10. Final architecture

- **Frontend:** React 19 + TypeScript + Vite 8 + Tailwind 4, built for Vercel.
- **Backend:** Java 21 / Spring Boot 4.1, packaged as a Docker image for
  Render or Railway.
- **Database:** PostgreSQL with Flyway migrations.
- **Auth:** stateless JWT + BCrypt, role-based authorization.
- **Concurrency:** event-level PostgreSQL row locks, idempotent confirmation,
  scheduled and time-predicate-based expiry.
- **Observability:** trace ids, standard envelopes, Actuator health, Swagger.

## 11. Note on history

This document reflects the repository and the development record that could be
checked. Where a detail was not preserved, it is labeled as reconstructed or
unverified rather than presented as fact. The project is not described as
deployed, and the Docker-gated integration tests are not described as passed in
an environment that could not run them.
