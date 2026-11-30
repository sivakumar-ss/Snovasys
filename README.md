# SeatLock

**Smart event booking and concurrency-safe reservation system.**

SeatLock is a full-stack event discovery platform built as a hackathon foundation
for a reservation engine that can survive the moment everyone clicks at once.
This milestone delivers the production-shaped shell: a polished React storefront,
a secured Spring Boot API, a versioned PostgreSQL schema, and live inventory
counts read from the same tables the future hold/booking flow will use.

> **Milestone status:** discovery, accounts, live availability, holds, and
> idempotent booking confirmation are implemented. Concurrency safety is enforced
> by PostgreSQL row locks, not by the frontend or in-process synchronization.

---

## What works today

- Browse published events with free-text search, city filters, and pagination.
- Open an event and see description, venue, schedule, ticket categories, and
  live availability.
- Register and sign in with BCrypt-hashed passwords and JWT bearer tokens.
- Restore a session on reload and visit the protected account page.
- Consistent success/error envelopes, validation details, and trace IDs.
- Create holds and confirm bookings with idempotency and capacity enforcement.
- Swagger UI and an OpenAPI 3.1 document generated from the running API.
- Flyway migrations with a seeded six-event demo catalog.
- JUnit 5 + Testcontainers + REST Assured integration test scaffold.
- k6 smoke and mixed browse/auth load tests.

## Stack

| Layer | Technology |
| --- | --- |
| Frontend | React 19, TypeScript 7, Vite 8, Tailwind CSS 4, React Router 7, TanStack Query 5, Axios |
| Backend | Java 21, Spring Boot 4.1, Spring Security 7, Spring Data JPA (Hibernate 7), Bean Validation |
| Auth | JJWT 0.13, stateless JWT access tokens, BCrypt strength 12 |
| Data | PostgreSQL 18, Flyway 12 |
| API docs | springdoc-openapi 3 / Swagger UI |
| Testing | JUnit 5, Testcontainers 2, REST Assured 5 |
| Load testing | k6 |

## Repository layout

```text
seatlock/
├── backend/                  Spring Boot API
│   ├── src/main/java/com/seatlock/
│   │   ├── auth/             register + login
│   │   ├── user/             accounts and /users/me
│   │   ├── event/            event catalog, ticket types, queries
│   │   ├── inventory/        seat counters and availability reads
│   │   ├── hold/             placeholder package (next milestone)
│   │   ├── booking/          placeholder package (next milestone)
│   │   ├── security/         JWT filter, security config, error writers
│   │   ├── config/           CORS, OpenAPI, JWT properties, clock
│   │   ├── common/           API envelopes, audit base entity, trace filter
│   │   └── exception/        centralized exception handling
│   ├── src/main/resources/
│   │   ├── application.yml
│   │   └── db/migration/     Flyway V1–V3
│   └── src/test/java/        unit + Docker-gated integration tests
├── frontend/                 React storefront
│   └── src/
│       ├── components/       cards, layout chrome, shared UI kit
│       ├── pages/            home, events, detail, auth, account, 404
│       ├── layouts/          root + auth shells
│       ├── services/         Axios client and API services
│       ├── hooks/            React Query and UI hooks
│       ├── contexts/         authentication provider
│       ├── types/            API, auth, and event contracts
│       └── utils/            formatting, errors, token storage
├── load-tests/               k6 scripts
├── compose.yaml              local PostgreSQL service
├── .gitignore
└── README.md
```

---

## Getting started

### Prerequisites

- **JDK 21** (`JAVA_HOME` must point to it; newer JDKs may work but 21 is the target).
- **Node.js 22+** and npm.
- **PostgreSQL 15+** (18 recommended), either local or via Docker.
- Docker is optional, but required to run the Testcontainers integration tests.
- Maven is **not** required — the Maven Wrapper is included.

### 1. Start PostgreSQL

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

If your server runs on another port, use `DB_URL` to point at it.

### 2. Start the API

```bash
cd backend
cp .env.example .env        # Windows: copy .env.example .env
./mvnw spring-boot:run      # Windows: .\mvnw.cmd spring-boot:run
```

Flyway creates and seeds the schema on first boot. The API listens on
`http://localhost:8080`.

Verify:

```bash
curl http://localhost:8080/actuator/health
curl "http://localhost:8080/api/v1/events?size=3"
```

### 3. Start the web app

```bash
cd frontend
cp .env.example .env.local  # Windows: copy .env.example .env.local
npm install
npm run dev
```

Open `http://localhost:5173`.

### Port conflicts

The API port is controlled by `SERVER_PORT` and the frontend API URL by
`VITE_API_BASE_URL`. If port 8080 is already in use on your machine, change both,
for example:

```dotenv
# backend/.env
SERVER_PORT=8081

# frontend/.env.local
VITE_API_BASE_URL=http://localhost:8081/api/v1
```

The CORS allow-list must also contain the origin serving the frontend
(`CORS_ALLOWED_ORIGINS`).

---

## Configuration

### Backend environment

The API reads environment variables and, for convenience, an optional
`backend/.env` file. Environment variables always win.

| Variable | Default | Required | Purpose |
| --- | --- | --- | --- |
| `DB_URL` | `jdbc:postgresql://localhost:5432/seatlock` | yes | JDBC connection string |
| `DB_USERNAME` | `seatlock` | yes | Database user |
| `DB_PASSWORD` | `seatlock` | yes | Database password |
| `DB_POOL_SIZE` | `10` | no | Hikari maximum pool size |
| `SERVER_PORT` | `8080` | no | HTTP port |
| `JWT_SECRET` | — | **yes** | HMAC signing key, at least 32 bytes |
| `JWT_ISSUER` | `seatlock-api` | no | Token issuer claim |
| `JWT_ACCESS_TOKEN_TTL` | `PT2H` | no | ISO-8601 token lifetime |
| `CORS_ALLOWED_ORIGINS` | `http://localhost:5173,http://127.0.0.1:5173` | no | Comma-separated browser origins |

`JWT_SECRET` is deliberately blank by default: the application fails fast rather
than starting with an insecure key. Generate one with:

```bash
openssl rand -base64 48
```

### Frontend environment

| Variable | Default | Purpose |
| --- | --- | --- |
| `VITE_API_BASE_URL` | `http://localhost:8080/api/v1` | Base URL of the API |

Environment files are git-ignored; only the `.env.example` templates are
committed.

---

## API

Base path: `/api/v1`. Interactive docs:
`http://localhost:8080/swagger-ui.html` (OpenAPI JSON at `/v3/api-docs`).

| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/events?page=0&size=9&q=` | bearer | Published upcoming events, with live availability |
| `GET` | `/events/{id}` | bearer | Event details and live availability |
| `POST` | `/events` | bearer (organizer/admin) | Create an event |
| `PUT` | `/events/{id}` | bearer (owner/admin) | Update an event |
| `DELETE` | `/events/{id}` | bearer (owner/admin) | Delete an event |
| `POST` | `/holds` | bearer | Create a hold (reserves seats) |
| `POST` | `/bookings` | bearer | Confirm a booking from a hold (idempotent) |
| `POST` | `/auth/register` | public | Create an account; returns a JWT (`201`) |
| `POST` | `/auth/login` | public | Exchange credentials for a JWT |
| `GET` | `/users/me` | bearer | Current authenticated profile |
| `GET` | `/actuator/health` | public | Liveness/readiness probe |

### Success envelope

```json
{
  "success": true,
  "data": {
    "content": [
      {
        "id": "7c4f...",
        "slug": "last-laugh-comedy-night",
        "title": "The Last Laugh Comedy Night",
        "venueName": "The Velvet Room",
        "city": "Austin",
        "startsAt": "2026-12-04T20:00:00Z",
        "status": "PUBLISHED",
        "priceFrom": 35.00,
        "currency": "USD",
        "availableQuantity": 64,
        "ticketTypeCount": 2
      }
    ],
    "page": 0,
    "size": 9,
    "totalElements": 6,
    "totalPages": 1,
    "first": true,
    "last": true
  },
  "timestamp": "2026-11-30T06:33:00Z"
}
```

### Error envelope

```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_FAILED",
    "message": "Request validation failed",
    "details": [
      { "field": "email", "message": "Enter a valid email address." }
    ],
    "path": "/api/v1/auth/register",
    "traceId": "5259f834-7755-46c7-8073-82432365f667",
    "timestamp": "2026-11-30T06:33:00Z"
  }
}
```

Every response carries `X-Request-Id`; the same value appears as `traceId` in
errors. Stable error codes include `VALIDATION_FAILED`, `UNAUTHORIZED`,
`FORBIDDEN`, `NOT_FOUND`, `CONFLICT`, `EMAIL_ALREADY_EXISTS`, and `INTERNAL_ERROR`.

### Authentication

```bash
curl -X POST http://localhost:8080/api/v1/auth/register \
  -H "Content-Type: application/json" \
  -d '{"firstName":"Ada","lastName":"Lovelace","email":"ada@example.com","password":"SeatLock123"}'

curl http://localhost:8080/api/v1/users/me \
  -H "Authorization: Bearer <accessToken>"
```

Passwords require 8–72 characters with at least one letter and one number. The
frontend keeps the token and cached profile in `sessionStorage`, so the session
belongs to the current tab.

---

## Data model

| Table | Purpose |
| --- | --- |
| `users` | Accounts, BCrypt password hashes, role (`USER`/`ORGANIZER`/`ADMIN`) |
| `events` | Event catalog and the single source of truth for `capacity` |
| `holds` | Short-lived seat reservations with status and expiry |
| `bookings` | Confirmed reservations, one per hold |
| `idempotency_keys` | Idempotency store for booking requests |

`ticket_inventory` is intentionally separate from `ticket_types`. The small
counter rows are what the reservation engine will update atomically, and the
`version` column is wired for JPA optimistic locking. A database check constraint
guarantees `held + sold <= total` even if application code regresses.

---

## Testing

```bash
cd backend
./mvnw test
```

- `JwtServiceTest` runs anywhere and covers token issuance/validation.
- `SeatLockApiIntegrationTest` boots the real application against a PostgreSQL
  Testcontainer and drives it with REST Assured. It is annotated with
  `@Testcontainers(disabledWithoutDocker = true)`, so it is skipped when Docker
  is unavailable.

Frontend quality gates:

```bash
cd frontend
npm run typecheck
npm run lint
npm run build
```

## Load testing

The k6 scripts live in [`load-tests/`](load-tests/README.md):

```bash
k6 run load-tests/smoke.js
k6 run load-tests/browse-and-auth.js
k6 run -e BASE_URL=http://localhost:8081/api/v1 load-tests/browse-and-auth.js
```

They cover event discovery, event detail, health, registration, login, and
profile reads. Reservation traffic is not simulated because that endpoint does
not exist yet.

---

## Next milestone: concurrency-safe reservations

The `hold` and `booking` packages are placeholders on purpose. The planned flow:

1. A short-lived hold decrements available inventory inside a transaction using
   the versioned `ticket_inventory` row.
2. Expired holds release their counters back through a scheduled reaper.
3. A booking converts a valid hold into `sold_quantity` exactly once, guarded by
   idempotency and optimistic-lock retries.
4. Integration tests fire concurrent requests at a tiny inventory and assert
   that exactly the available number succeed.

This keeps the current browsing contract stable while giving the reservation
engine a schema it can trust.

## License

Hackathon project. Add a license before distributing.
