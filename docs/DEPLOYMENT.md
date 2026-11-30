# SeatLock Deployment Guide

## Architecture

- **Frontend**: Vercel (static Vite build).
- **Backend**: Render or Railway (Docker image from `backend/Dockerfile`).
- **Database**: Managed PostgreSQL (Neon, Railway, or Render).

## Environment variables

### Backend (Render/Railway)

| Variable | Required | Example |
| --- | --- | --- |
| `SPRING_PROFILES_ACTIVE` | yes | `prod` |
| `DB_URL` | yes | `jdbc:postgresql://host:5432/seatlock?sslmode=require` |
| `DB_USERNAME` | yes | `seatlock` |
| `DB_PASSWORD` | yes | (from provider) |
| `DB_POOL_SIZE` | no | `10` |
| `PORT` | platform | `8080` |
| `JWT_SECRET` | yes | 32+ byte secret (generate: `openssl rand -base64 48`) |
| `JWT_ISSUER` | no | `seatlock-api` |
| `JWT_ACCESS_TOKEN_TTL` | no | `PT2H` |
| `CORS_ALLOWED_ORIGINS` | yes | `https://seatlock.vercel.app` |
| `HOLD_TTL_SECONDS` | no | `120` |
| `HOLD_EXPIRY_SWEEP_MS` | no | `5000` |

### Frontend (Vercel)

| Variable | Required | Example |
| --- | --- | --- |
| `VITE_API_BASE_URL` | yes | `https://seatlock-api.onrender.com/api/v1` |

## Steps

1. Provision a managed PostgreSQL database. Note host, port, user, password, database.
2. Run Flyway migrations: the backend runs them automatically on startup (`ddl-auto=validate`).
3. Deploy backend Docker image with the env vars above. Health check path: `/actuator/health`.
4. Deploy frontend to Vercel with `VITE_API_BASE_URL` pointing at the backend.
5. Set `CORS_ALLOWED_ORIGINS` on the backend to the deployed frontend URL.
6. Update frontend `VITE_API_BASE_URL` if the backend URL changes, then redeploy.

## HTTPS

Both Vercel and Render/Railway terminate TLS automatically. The backend uses
`forward-headers-strategy: framework` so `X-Forwarded-*` headers are honored.

## Logging

Production uses the `prod` profile with INFO-level logging and a structured
console pattern including the trace ID.

## Database backups

Use the provider's automated backups (daily snapshots). For Neon/Railway,
enable point-in-time recovery. Keep at least 7 days of backups.

## Scheduler

The hold-expiry sweeper runs every `HOLD_EXPIRY_SWEEP_MS` (default 5s) in
production. Verify via logs: "HoldExpirationScheduler" / expired hold updates.

## Multi-instance locking

Inventory changes use PostgreSQL `SELECT ... FOR UPDATE` on the event row, so
multiple backend instances serialize correctly at the database level. No
in-process locks are used.

## Post-deployment verification

- Register and login.
- Create an event (organizer).
- Create a hold and confirm a booking.
- Cancel a booking.
- Verify expiration (wait TTL, check availability).
- Verify availability updates.
- Test idempotent retries (same `Idempotency-Key`).
- Test unauthorized requests (missing/invalid JWT → 401).

## URLs

- Frontend URL: (set after Vercel deployment)
- Backend URL: (set after Render/Railway deployment)
- Swagger: `{backend-url}/swagger-ui.html`
