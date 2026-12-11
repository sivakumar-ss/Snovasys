# SeatLock

**Smart event booking with concurrency-safe holds and idempotent confirmation.**

SeatLock is a full-stack event reservation platform built for the moment everyone
clicks at once. It combines a React storefront with a Spring Boot API and a
PostgreSQL inventory engine that serializes inventory changes at the database
level. No frontend check, Java `synchronized` block, or in-memory lock is relied
on for correctness.

> **Status:** the hold, booking, expiry and reconciliation flows are implemented
> and verified locally. The deployed API is live and was health-checked on
> 2026-12-11; see [Evaluator access](#-evaluator-access). No public frontend URL
> is verified from this repository snapshot. See
> [Deployment status](#deployment-status).

---

## 🔑 Evaluator access

A dedicated organizer account is provisioned on the deployed demo so evaluators
can test the organizer workflow immediately.

| Role | Email | Password |
| --- | --- | --- |
| `ORGANIZER` | `organizerseatlock@gmail.com` | `organizer@123` |

Deployed API (verified 2026-12-11):

- Health: <https://seatlock-api-m39x.onrender.com/actuator/health>
- Swagger UI: <https://seatlock-api-m39x.onrender.com/swagger-ui/index.html>
- API base: `https://seatlock-api-m39x.onrender.com/api/v1`

Sign in with the account above to see the **Organizer dashboard** and the
**Create event** action. Public registration always creates `USER` accounts, so
this is the account to use for the organizer flow.

> [!WARNING]
> These are demo-only credentials in a public repository. Do not reuse this
> password for any other service. Rotate or disable the account after the
> evaluation period.

---

## Overview

- **Visitors** can browse events, search, filter by city, and see live seat
  availability.
- **Users** can register, sign in, create short-lived holds, confirm bookings,
  list their holds/bookings, and cancel them.
- **Organizers** can create events and see the inventory for the events they own.
- **Admins** can see platform totals and run a reconciliation audit.

The central invariant is:

```text
active_holds + confirmed_bookings <= events.capacity
```

It is enforced inside PostgreSQL transactions by locking the `events` row with
`SELECT ... FOR UPDATE` before any inventory mutation. See
[INVENTORY_DESIGN.md](INVENTORY_DESIGN.md) for the full protocol.

---

## Features

### Discovery and accounts

- Public event list and event detail pages.
- Search by event name or venue; city filter; pagination; sorting by date,
  name, or capacity.
- Live availability fields (`capacity`, `activeHoldQuantity`,
  `confirmedBookingQuantity`, `availableQuantity`, `bookingStatus`).
- Registration, login, and `GET /users/me`.
- BCrypt password hashing (strength 12) and stateless JWT access tokens.
- Role-aware header navigation for `USER`, `ORGANIZER`, and `ADMIN`.

### Holds

- Create a hold for a quantity of seats with a configurable TTL (default 120s).
- Countdown, exact expiry time, and a pre-expiry warning in the UI.
- Confirm is disabled after expiry; cancel is available while active.
- Expired holds are excluded from availability immediately by the
  `expires_at > now()` predicate, even before the sweeper marks them `EXPIRED`.
- A scheduled sweeper runs every 5s by default and marks overdue holds expired.

### Bookings

- Confirm a hold with an `Idempotency-Key` header.
- Retrying the same logical confirmation returns the same booking.
- Unique `bookings.hold_id` guarantees one booking per hold.
- Human-readable booking reference (`BK-XXXXXXXX`).
- List, view, and cancel bookings. Repeated cancellation is idempotent.
- Booking cancellation releases inventory by changing the booking status from
  `CONFIRMED` to `CANCELLED`.

### Organizer and admin

- Organizer dashboard listing owned events and live availability.
- Create event form with capacity, venue, date, and description.
- Capacity cannot be reduced below currently committed inventory.
- Events with active holds, confirmed bookings, or booking history cannot be
  deleted.
- Admin dashboard and per-event/all-event reconciliation audit.

### Platform

- Standard success and error envelopes with trace IDs.
- Swagger UI and OpenAPI JSON.
- Flyway-managed schema (`ddl-auto=validate`).
- Actuator health, liveness, and readiness probes.
- HikariCP connection pooling.
- Dockerfiles, `docker-compose.yml`, `render.yaml`, and Vercel configuration.
- k6 load-test scripts.

---

## Technology stack

| Layer | Technology |
| --- | --- |
| Frontend | React 19.3, TypeScript 7.0, Vite 8.4, Tailwind CSS 4.3, React Router 7.18, TanStack Query 5.108, Axios 1.21 |
| Backend | Java 21, Spring Boot 4.1.3, Spring Security 7, Spring Data JPA / Hibernate 7, Bean Validation |
| Auth | JJWT 0.13, stateless JWT access tokens, BCrypt strength 12 |
| Data | PostgreSQL 18/19, Flyway 12, HikariCP |
| API docs | springdoc-openapi 3.2.1 / Swagger UI |
| Testing | JUnit 5, Testcontainers 2.0.5, REST Assured 5.5.2 |
| Load testing | k6 |
| Frontend hosting | Render Static Site (Vercel config also included) |
| Backend hosting | Render or Railway (Docker) |
| Database hosting | Render PostgreSQL, Neon, or Railway PostgreSQL |

---

## Architecture

```text
┌──────────────────────────────┐
│ React + Vite (Render)        │
│ - public discovery           │
│ - auth + role layouts        │
│ - hold countdown             │
│ - idempotency key storage    │
└──────────────┬───────────────┘
               │ HTTPS / JSON
               ▼
┌──────────────────────────────┐
│ Spring Boot API              │
│ (Render / Railway / Docker)  │
│ - Spring Security + JWT      │
│ - event, hold, booking       │
│   services                   │
│ - @Scheduled expiry sweeper  │
│ - Actuator + Swagger         │
└──────────────┬───────────────┘
               │ JDBC / TLS
               ▼
┌──────────────────────────────┐
│ PostgreSQL                   │
│ - users / events / holds     │
│ - bookings / idempotency     │
│ - Flyway migrations          │
│ - event-level row locks      │
└──────────────────────────────┘
```

### Request flow: hold and confirm

1. The browser sends `POST /api/v1/events/{eventId}/holds` with a quantity.
2. The API starts a transaction, locks the event row with
   `SELECT ... FOR UPDATE`, expires overdue holds for that event, computes
   active holds plus confirmed bookings, and inserts the hold if capacity
   remains.
3. The browser shows the hold countdown and stores one idempotency key per hold
   in `sessionStorage`.
4. `POST /api/v1/holds/{holdId}/confirm` with `Idempotency-Key` locks the event
   row, then the hold row, re-checks expiry and ownership, creates the booking,
   marks the hold `CONFIRMED`, and stores the idempotency record — all in one
   transaction.
5. A retry with the same key returns the original booking. A retry with the same
   key and a different request hash is rejected with `409 Conflict`.

---

## Repository layout

```text
snovasys/
├── backend/
│   ├── src/main/java/com/seatlock/
│   │   ├── auth/             register + login
│   │   ├── user/             accounts and /users/me
│   │   ├── event/            event CRUD, discovery, availability
│   │   ├── hold/             holds, expiry, scheduler
│   │   ├── booking/          confirmation, cancellation, idempotency
│   │   ├── audit/            reconciliation endpoint
│   │   ├── security/         JWT filter, security config, error writers
│   │   ├── config/           CORS, OpenAPI, JWT properties, clock
│   │   ├── common/           API envelopes, audit base entity, trace filter
│   │   └── exception/        centralized exception handling
│   ├── src/main/resources/
│   │   ├── application.yml
│   │   ├── application-prod.yml
│   │   └── db/migration/     Flyway V1–V7
│   ├── src/test/java/        unit + Docker-gated integration tests
│   └── Dockerfile
├── frontend/
│   ├── src/
│   │   ├── components/       cards, header/footer, UI kit
│   │   ├── pages/            home, events, auth, holds, bookings, dashboards
│   │   ├── layouts/          root, auth, role-aware header layouts
│   │   ├── services/         Axios client and API services
│   │   ├── hooks/            React Query and UI hooks
│   │   ├── contexts/         authentication provider
│   │   ├── types/            API, auth, event, hold, booking contracts
│   │   └── utils/            formatting, errors, token and idempotency storage
│   ├── Dockerfile
│   ├── nginx.conf
│   └── vercel.json
├── load-tests/               k6 scripts
├── docs/                     deployment, expiration, database, test report
├── docker-compose.yml        full local stack
├── compose.yaml              PostgreSQL-only local stack
├── render.yaml               Render Blueprint
├── INVENTORY_DESIGN.md
├── API_DOCUMENTATION.md
├── PROMPTS.md
└── README.md
```

---

## Prerequisites

- **JDK 21** (`JAVA_HOME` must point to it; newer JDKs may compile but 21 is the
  target).
- **Node.js 22+** and npm.
- **PostgreSQL 15+** (18/19 recommended), local or Docker.
- Docker is optional. It is required only for the Testcontainers integration
  tests.
- Maven is **not** required; the Maven Wrapper is included.
- k6 is optional, only for load tests.

---

## Local setup

### 1. Clone the repository

```bash
git clone https://github.com/sivakumar-ss/Snovasys.git
cd Snovasys
```

### 2. Start PostgreSQL

**Option A — Docker Compose (recommended):**

```bash
docker compose up -d db
```

This creates database `seatlock` with user/password `seatlock` on port `5432`.

**Option B — existing PostgreSQL installation:**

```sql
create role seatlock with login password 'seatlock';
create database seatlock owner seatlock;
```

If your server runs on another host or port, set `DB_URL` or the individual
`DB_HOST`, `DB_PORT`, and `DB_NAME` variables.

### 3. Configure and start the API

```bash
cd backend
cp .env.example .env        # Windows: copy .env.example .env
```

Edit `backend/.env` and set a real `JWT_SECRET` (at least 32 bytes):

```bash
openssl rand -base64 48
```

Then:

```bash
./mvnw spring-boot:run      # Windows: .\mvnw.cmd spring-boot:run
```

Flyway creates and seeds the schema on first boot. The API listens on
`http://localhost:8080` by default.

Verify:

```bash
curl http://localhost:8080/actuator/health
curl "http://localhost:8080/api/v1/events?size=3"
```

### 4. Configure and start the web app

```bash
cd frontend
cp .env.example .env.local  # Windows: copy .env.example .env.local
npm install
npm run dev
```

Open `http://localhost:5173`.

### Port conflicts

The API port is controlled by `SERVER_PORT`; the frontend API URL is controlled
by `VITE_API_BASE_URL`. If port 8080 is already in use:

```dotenv
# backend/.env
SERVER_PORT=8081

# frontend/.env.local
VITE_API_BASE_URL=http://localhost:8081/api/v1
```

The frontend origin must also be present in `CORS_ALLOWED_ORIGINS`:

```dotenv
CORS_ALLOWED_ORIGINS=http://localhost:5173,http://127.0.0.1:5173
```

> This repository was developed on a machine where port 8080 was occupied by a
> local `httpd` service, so local verification used port 8081. The committed
> defaults remain 8080.

---

## Environment configuration

Environment files are git-ignored. Only `.env.example` templates are committed.
Never commit real secrets.

### Backend

| Variable | Default | Required | Purpose |
| --- | --- | --- | --- |
| `SPRING_PROFILES_ACTIVE` | — | production | Set to `prod` on Render/Railway |
| `DB_URL` | `jdbc:postgresql://localhost:5432/seatlock` | no | Full JDBC URL; takes precedence over `DB_HOST`/`DB_PORT`/`DB_NAME` |
| `DB_HOST` | `localhost` | managed DB | Database host when `DB_URL` is unset |
| `DB_PORT` | `5432` | managed DB | Database port when `DB_URL` is unset |
| `DB_NAME` | `seatlock` | managed DB | Database name when `DB_URL` is unset |
| `DB_USERNAME` | `seatlock` | yes | Database user |
| `DB_PASSWORD` | `seatlock` | yes | Database password |
| `DB_POOL_SIZE` | `10` | no | Hikari maximum pool size |
| `SERVER_PORT` | `8080` | no | HTTP port for local/non-platform runs |
| `PORT` | `8080` | platform | Render/Railway port binding in the `prod` profile |
| `JWT_SECRET` | — | **yes** | HMAC signing key, at least 32 bytes |
| `JWT_ISSUER` | `seatlock-api` | no | Token issuer claim |
| `JWT_ACCESS_TOKEN_TTL` | `PT2H` | no | ISO-8601 token lifetime |
| `CORS_ALLOWED_ORIGINS` | local frontend origins | production | Comma-separated exact browser origins |
| `HOLD_TTL_SECONDS` | `120` | no | Hold lifetime |
| `HOLD_EXPIRY_SWEEP_MS` | `5000` | no | Sweeper interval |

`JWT_SECRET` is deliberately blank in `application.yml`. The application fails
fast if it is missing or shorter than 32 bytes. Generate one with:

```bash
openssl rand -base64 48
```

### Frontend

| Variable | Default | Purpose |
| --- | --- | --- |
| `VITE_API_BASE_URL` | `http://localhost:8080/api/v1` (development only) | Base URL of the API, including `/api/v1`. Production builds require an explicit HTTPS URL and refuse localhost. |

Vite bakes `VITE_*` variables into the build. Production builds fail if
`VITE_API_BASE_URL` is missing or points to localhost. After changing it on
Render, redeploy the static site.

---

## Database setup

Flyway migrations live in `backend/src/main/resources/db/migration` and run
automatically on application startup. Hibernate is configured with
`ddl-auto=validate`, so the application refuses to start if the schema does not
match the entities.

| Migration | Purpose |
| --- | --- |
| `V1__create_users.sql` | Accounts, roles, unique email |
| `V2__create_events.sql` | Event catalog and capacity |
| `V3__create_holds.sql` | Short-lived holds and status |
| `V4__create_bookings.sql` | Confirmed bookings, one per hold |
| `V5__create_idempotency_keys.sql` | Idempotency store |
| `V6__create_inventory_view.sql` | Reporting view for live availability |
| `V7__seed_demo_catalog.sql` | Demo catalog and six events |
| `V8__retire_demo_organizer_credentials.sql` | Retires the seeded organizer credential; demo events remain |

### Demo data note

V7 seeds six demo events owned by a demo account. V8 retires the seed's
organizer credential: the account is demoted to `USER` and its password hash is
replaced with a BCrypt hash of a discarded random value. It cannot be used to
sign in, and public registration always creates `USER` accounts.

To provision the first organizer, use the application bootstrap:

1. Register the account normally through the UI/API.
2. Set `BOOTSTRAP_ORGANIZER_ENABLED=true` and
   `BOOTSTRAP_ORGANIZER_EMAIL=<that account>` on the backend, then restart.
3. The application promotes the existing account to `ORGANIZER`. Remove the
   bootstrap variables and restart again.

If the email is not registered yet, also set `BOOTSTRAP_ORGANIZER_PASSWORD`
(8-72 characters, at least one letter and one number). The application creates
the organizer with the configured BCrypt password encoder. Remove the password
variable immediately after the account is created.

Public registration cannot assign `ORGANIZER` or `ADMIN`. For local admin
testing, promote an account directly:

```sql
update users set role = 'ADMIN' where email = 'you@example.com';
```

Promote accounts only in local/demo environments.

The deployed demo's evaluator organizer is documented under
[Evaluator access](#-evaluator-access). It is a normal `ORGANIZER` account and
is not the retired V7 seed account.

### Inventory source of truth

`events.capacity` is the only capacity value. Inventory is derived at transaction
time:

```text
available = capacity
          - sum(quantity of ACTIVE holds with expires_at > now())
          - sum(quantity of CONFIRMED bookings)
```

There is no cached `ticket_inventory` table and no mutable seat counter. See
[INVENTORY_DESIGN.md](INVENTORY_DESIGN.md).

---

## Running frontend and backend

### Backend

```bash
cd backend
./mvnw spring-boot:run
```

Production profile:

```bash
SPRING_PROFILES_ACTIVE=prod ./mvnw spring-boot:run
```

### Frontend

```bash
cd frontend
npm run dev
```

Quality gates:

```bash
npm run typecheck
npm run lint
npm run build
```

### Full local Docker stack

```bash
docker compose up --build
```

- Frontend: `http://localhost:5173`
- Backend: `http://localhost:8080`
- PostgreSQL: `localhost:5432`

The Compose backend uses the `prod` profile and requires a `JWT_SECRET`; the
default in `docker-compose.yml` is a development-only value and must be replaced
before any real deployment.

---

## API documentation

- Canonical base path: `/api/v1`
- Compatibility alias: `/api` (same controllers)
- Swagger UI: `http://localhost:8080/swagger-ui.html`
- OpenAPI JSON: `http://localhost:8080/v3/api-docs`
- Full endpoint reference: [API_DOCUMENTATION.md](API_DOCUMENTATION.md)

Authentication uses a Bearer token:

```http
Authorization: Bearer <accessToken>
```

Event discovery (`GET /events`, `GET /events/{id}`) is public. Holds, bookings,
`/users/me`, event writes, and admin endpoints require authentication. Event
writes additionally require `ORGANIZER` or `ADMIN`; ownership is checked
server-side.

| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| `POST` | `/auth/register` | public | Create an account and receive a JWT |
| `POST` | `/auth/login` | public | Exchange credentials for a JWT |
| `GET` | `/users/me` | bearer | Current profile |
| `GET` | `/events` | public | Paginated, searchable, sortable event list |
| `GET` | `/events/{id}` | public | Event details and live availability |
| `POST` | `/events` | organizer/admin | Create an event |
| `PUT` | `/events/{id}` | owner/admin | Update an event |
| `DELETE` | `/events/{id}` | owner/admin | Delete an event if unused |
| `POST` | `/events/{eventId}/holds` | bearer | Create a hold |
| `GET` | `/holds` | bearer | List the current user's holds |
| `GET` | `/holds/{id}` | owner | Get one hold |
| `POST` | `/holds/{id}/cancel` | owner | Cancel an active hold |
| `POST` | `/holds/{id}/confirm` | owner | Confirm a booking; requires `Idempotency-Key` |
| `GET` | `/bookings` | bearer | List the current user's bookings |
| `GET` | `/bookings/{id}` | owner | Get one booking |
| `POST` | `/bookings/{id}/cancel` | owner | Cancel a booking (idempotent) |
| `POST` | `/bookings` | bearer | Legacy body-based confirmation |
| `GET` | `/admin/reconciliation` | admin | Inventory audit for all events |
| `GET` | `/admin/reconciliation/{eventId}` | admin | Inventory audit for one event |
| `GET` | `/actuator/health` | public | Health probe |

### Success envelope

```json
{
  "success": true,
  "data": { },
  "timestamp": "2026-12-02T13:30:00Z"
}
```

### Error envelope

```json
{
  "success": false,
  "error": {
    "code": "CONFLICT",
    "message": "Not enough seats available for this hold.",
    "details": [],
    "path": "/api/v1/events/.../holds",
    "traceId": "uuid",
    "timestamp": "2026-12-02T13:30:00Z"
  }
}
```

Every response carries `X-Request-Id`; the same value appears as `traceId` in
errors. Stable codes include `VALIDATION_FAILED`, `UNAUTHORIZED`, `FORBIDDEN`,
`NOT_FOUND`, `CONFLICT`, `EMAIL_ALREADY_EXISTS`, and `INTERNAL_ERROR`.

---

## Testing instructions

### Backend tests

```bash
cd backend
./mvnw test
```

- `JwtServiceTest` runs without Docker and covers token issuance, validation,
  expired tokens, and tampering.
- `SeatLockApiIntegrationTest` and `InventoryConcurrencyIntegrationTest` boot the
  real application against a PostgreSQL Testcontainer. They are annotated with
  `@Testcontainers(disabledWithoutDocker = true)` and are skipped when Docker is
  unavailable.
- The integration suite covers public discovery, registration/login, validation,
  unauthorized access, CORS, last-seat concurrency, multi-seat capacity,
  idempotent confirmation, ownership, cancellation, and reconciliation.

Actual result in this environment (Docker unavailable):

```text
Tests run: 24, Failures: 0, Errors: 0, Skipped: 13
OrganizerBootstrapTest: 6 passed
JwtServiceTest: 5 passed
SeatLockApiIntegrationTest: 7 skipped
InventoryConcurrencyIntegrationTest: 6 skipped
```

### Frontend quality gates

```bash
cd frontend
npm run typecheck
npm run lint
npm run build
```

The production build emits a chunk-size warning for the main bundle; it is not a
build failure.

### Load tests

```bash
k6 run load-tests/smoke.js
k6 run load-tests/browse-and-auth.js
k6 run load-tests/concurrent-booking.js
k6 run -e BASE_URL=http://localhost:8081/api/v1 load-tests/browse-and-auth.js
```

The k6 scripts cover health, discovery, registration, login, and profile reads.
`concurrent-booking.js` creates real holds and confirmations against an ephemeral
database; review `load-tests/README.md` before running it.

### Manual verification checklist

1. `GET /actuator/health` returns `{"status":"UP"}`.
2. Register a user; login returns a JWT.
3. `GET /users/me` without a token returns `401`.
4. Promote the user to `ORGANIZER` locally, sign in again, create an event.
5. Create a hold; availability decreases.
6. Confirm with a new `Idempotency-Key`; a booking reference is returned.
7. Retry with the same key; the same booking is returned.
8. Cancel the booking; availability increases.
9. Let a hold expire; confirmation returns `409` and availability is restored.
10. Run reconciliation as an admin; `mismatch` is `false`.

See [docs/TEST_REPORT.md](docs/TEST_REPORT.md) for recorded results and
[docs/EXPIRATION_DESIGN.md](docs/EXPIRATION_DESIGN.md) for expiry behavior.

---

## Deployment

### Artifacts in this repository

- `backend/Dockerfile` — multi-stage Maven build, non-root JRE runtime.
- `frontend/Dockerfile` + `frontend/nginx.conf` — optional Vite/nginx frontend
  with SPA fallback.
- `frontend/vercel.json` — optional Vercel SPA rewrites.
- `docker-compose.yml` — local PostgreSQL + backend + frontend.
- `compose.yaml` — PostgreSQL-only local service.
- `render.yaml` — Render Blueprint for managed PostgreSQL, the backend Docker
  service, and the React static site.
- `backend/src/main/resources/application-prod.yml` — production profile.
- `backend/.env.example` and `frontend/.env.example`.
- [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) — step-by-step guide.

### Recommended topology

1. **Database:** Render PostgreSQL, pinned to PostgreSQL 18.
2. **Backend:** Render Docker web service built from `backend/Dockerfile`;
   health check `/actuator/health`.
3. **Frontend:** Render Static Site with root directory `frontend`, build
   command `npm ci && npm run build`, publish directory `dist`, and a
   `/*` → `/index.html` rewrite.
4. Set `VITE_API_BASE_URL=https://<backend>/api/v1` in the static site's build
   environment.
5. Set backend `CORS_ALLOWED_ORIGINS` to the exact frontend origin, with no
   trailing slash.
6. Redeploy the frontend after changing `VITE_API_BASE_URL` (it is baked in at
   build time) and redeploy the backend after changing CORS.

See [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) for the deployment order,
organizer bootstrap, backup/recovery, and rollback procedures.

### HTTPS

Vercel, Render, and Railway terminate TLS automatically. The backend uses
`forward-headers-strategy: framework` so forwarded headers are honored.

### Database backups

Use the provider's automated backups. For Render/Neon/Railway, enable
point-in-time recovery where available and retain at least 7 days. Test a
restore before relying on backups.

### Scheduler in production

The hold-expiry sweeper is enabled by `@EnableScheduling` and runs every
`HOLD_EXPIRY_SWEEP_MS` (default 5s). On free tiers the service may sleep when
idle; the scheduler resumes on wake. Availability remains correct while asleep
because expired holds are excluded by `expires_at > now()` and confirmation
re-checks expiry.

### Multiple backend instances

All inventory-changing operations acquire a PostgreSQL row lock on the event
before computing or mutating inventory. The lock is held by the database, not by
the JVM, so multiple Render/Railway instances serialize correctly. See
[INVENTORY_DESIGN.md](INVENTORY_DESIGN.md) for the lock order and the full list
of operations.

### Deployment status

The deployed backend is verified:

| Check | URL | Result (2026-12-11) |
| --- | --- | --- |
| Health | `https://seatlock-api-m39x.onrender.com/actuator/health` | `200`, `{"status":"UP"}` |
| OpenAPI JSON | `https://seatlock-api-m39x.onrender.com/v3/api-docs` | `200` |
| Event discovery | `https://seatlock-api-m39x.onrender.com/api/v1/events?size=1` | `200` |
| Organizer login | `POST /api/v1/auth/login` | `200`, role `ORGANIZER` |

No public frontend URL is recorded or verified in this repository snapshot;
use the frontend URL from the hackathon submission entry. The previous
deployment attempts surfaced a Render Blueprint error and a frontend "couldn't
reach the API" error; those were configuration issues, not proof of a working
deployment.

After deploying, verify and record:

```text
Frontend:  https://<your-frontend>.onrender.com
Backend:   https://seatlock-api-m39x.onrender.com
Health:    https://seatlock-api-m39x.onrender.com/actuator/health
Swagger:   https://seatlock-api-m39x.onrender.com/swagger-ui/index.html
API base:  https://seatlock-api-m39x.onrender.com/api/v1
```

Do not treat the application as deployed until all of the following pass:

- Health returns `{"status":"UP"}`.
- Registration and login work from the deployed frontend.
- An organizer can create an event.
- A hold can be created and confirmed.
- A booking can be cancelled.
- Expiry restores availability.
- Idempotent retries return the same booking.
- Unauthenticated hold/booking requests return `401`.
- Browser console shows no CORS errors.

> Opening the backend root URL `/` returns `401` by design; the backend has no
> public landing page. Use the frontend URL, `/actuator/health`, or
> `/swagger-ui.html`.

---

## Known limitations

- Event search and city filtering are implemented in application memory after
  loading events. This is fine for the demo catalog but should move to a database
  query with a `venue`/`city` column and pagination for scale.
- Event lists are not restricted to future dates.
- The seeded demo account is intentionally non-privileged and cannot log in;
  use the organizer bootstrap to provision a real organizer.
- The legacy `POST /bookings` endpoint requires a `requestHash` field that the
  service ignores; prefer `POST /holds/{id}/confirm`.
- There is no refresh-token rotation, token revocation list, or rate limiting.
- Idempotency keys are never garbage-collected.
- The frontend production bundle is a single chunk above Vite's 500 kB warning
  threshold.
- Render free-tier services sleep after inactivity; the first request may be
  slow.
- Testcontainers integration tests require Docker and were skipped in the
  development environment.

---

## License

Hackathon project. Add a license before distributing.
