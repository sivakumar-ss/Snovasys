# SeatLock Deployment Guide

Target topology:

```text
Browser
  │ HTTPS
  ▼
Render Static Site (React/Vite, SPA rewrite)
  │ HTTPS + Bearer JWT
  ▼
Render Docker Web Service (Spring Boot, Java 21)
  │ JDBC over the private network
  ▼
Render Managed PostgreSQL (Flyway-managed schema)
```

The Blueprint in `render.yaml` declares all three resources. It is not a
deployment record: no public frontend, backend, or Swagger URL has been verified
in this repository snapshot.

## Prerequisites

- A Render account and a GitHub/GitLab repository containing this project.
- A production plan decision. The Blueprint currently uses `plan: free`, which
  is suitable only for a demo:
  - free web services spin down after 15 minutes of inactivity and take about a
    minute to wake;
  - free PostgreSQL databases expire 30 days after creation, have no backups,
    and do not support managed connection pooling.
  Use paid plans for production and enable backups/PITR.
- `JAVA_HOME` pointing at JDK 21 for local builds.
- Node 22/24 and npm for local frontend builds.

## Environment variables

### Backend (`seatlock-api`)

| Variable | Required | Value / source | Notes |
| --- | --- | --- | --- |
| `SPRING_PROFILES_ACTIVE` | Yes | `prod` | Activates `application-prod.yml` |
| `DB_HOST` | Yes | Render database host | Or use `DB_URL` instead |
| `DB_PORT` | Yes | Render database port | Usually `5432` |
| `DB_NAME` | Yes | `seatlock` | From the database |
| `DB_USERNAME` | Yes | Render database user | From the database |
| `DB_PASSWORD` | Yes | Render database password | From the database; never commit |
| `DB_URL` | No | `jdbc:postgresql://...` | Takes precedence over host/port/name |
| `DB_POOL_SIZE` | No | `10` | Keep within the database plan's connection limit |
| `JWT_SECRET` | Yes | Render `generateValue: true` | 256-bit generated value; rotating it signs everyone out |
| `JWT_ISSUER` | No | `seatlock-api` | Must match between issue and parse |
| `JWT_ACCESS_TOKEN_TTL` | No | `PT2H` | Shorter TTL reduces the stolen-token window |
| `CORS_ALLOWED_ORIGINS` | Yes | `https://<frontend-host>` | Exact origin, no trailing slash; comma-separate multiple origins |
| `HOLD_TTL_SECONDS` | No | `120` | Hold lifetime |
| `HOLD_EXPIRY_SWEEP_MS` | No | `5000` | Expiry sweeper interval |
| `PORT` | Auto | Set by Render | Do not override |

### Frontend (`seatlock-web`)

| Variable | Required | Value | Notes |
| --- | --- | --- | --- |
| `VITE_API_BASE_URL` | Yes | `https://<backend-host>/api/v1` | Build-time; changing it requires a static-site redeploy |

Vite bakes `VITE_API_BASE_URL` into the bundle. Production builds fail if the
variable is missing or points to `localhost`/`127.0.0.1`. This prevents a
deployed frontend from silently calling the visitor's machine.

The local `docker-compose.yml` frontend sets `VITE_ALLOW_LOCALHOST_API=true` so
the browser can reach the backend at `localhost:8080`. Do **not** set that flag
for the Render Static Site build.

### Secrets

- Do not put `JWT_SECRET`, database passwords, or connection strings in
  `render.yaml` values or Git.
- `JWT_SECRET` uses Render's `generateValue: true`.
- Database credentials use Render's `fromDatabase` references.
- `CORS_ALLOWED_ORIGINS` and `VITE_API_BASE_URL` use `sync: false`, so Render
  prompts for them during Blueprint creation and does not overwrite them on a
  later sync.
- Remove `BOOTSTRAP_ORGANIZER_PASSWORD` immediately after the organizer is
  created.

## Deployment order

The frontend needs the backend URL at build time, and the backend needs the
frontend origin for CORS. Deploy the backend first, then the frontend, then set
CORS and redeploy the backend.

### 1. Create the PostgreSQL database and backend

1. In Render, choose **New → Blueprint** and connect this repository.
2. Apply `render.yaml`. If the frontend service causes a first-phase dependency
   problem, create the database and backend first, then add the frontend.
3. Enter values for any `sync: false` variables. For the first phase, leave
   `CORS_ALLOWED_ORIGINS` at a temporary value or the expected frontend origin.
4. Wait for the backend deploy to become **Live**. The Docker build runs
   `./mvnw -DskipTests package`; Flyway applies V1–V8 at startup.
5. Verify:

```powershell
curl.exe -fsS https://<backend-host>/actuator/health
# Expected: {"status":"UP"}

curl.exe -i "https://<backend-host>/api/v1/events?size=1"
# Expected: 200 with one event (the demo catalog from V7 remains, owned by a
# non-privileged catalog account after V8).
```

Record the actual backend host. Render may append a suffix if the service name
is taken; do not assume `seatlock-api.onrender.com`.

### 2. Create the frontend Static Site

1. In Render, choose **New → Static Site** (or apply the `seatlock-web` block
   from the Blueprint).
2. Repository: this repository.
3. Root directory: `frontend`.
4. Build command: `npm ci && npm run build`.
5. Publish directory: `dist`.
6. Set `VITE_API_BASE_URL=https://<backend-host>/api/v1`.
7. Confirm the rewrite: `/*` → `/index.html`.
8. Deploy and wait for the build to finish.
9. Verify the root and a deep link:

```powershell
curl.exe -I https://<frontend-host>/
curl.exe -I https://<frontend-host>/events
# Both should return 200; /events is rewritten to index.html.
```

### 3. Set CORS and redeploy the backend

1. Open the backend service in Render → **Environment**.
2. Set `CORS_ALLOWED_ORIGINS=https://<frontend-host>` (exact origin, no
   trailing slash).
3. Save and redeploy the backend.
4. Verify preflight from the frontend origin:

```powershell
curl.exe -i -X OPTIONS "https://<backend-host>/api/v1/events" `
  -H "Origin: https://<frontend-host>" `
  -H "Access-Control-Request-Method: GET" `
  -H "Access-Control-Request-Headers: Authorization"
# Expected: 200 and Access-Control-Allow-Origin: https://<frontend-host>
```

A disallowed origin should return `403` with no allow-origin header.

### 4. Provision the first organizer

Public registration always creates `USER`. Use the application bootstrap:

1. Register an account through the deployed UI/API.
2. On the backend, set:
   - `BOOTSTRAP_ORGANIZER_ENABLED=true`
   - `BOOTSTRAP_ORGANIZER_EMAIL=<registered email>`
   - optionally `BOOTSTRAP_ORGANIZER_NAME`
3. Restart/redeploy the backend. The application promotes the existing account
   to `ORGANIZER` and logs the promotion (without the password).
4. Sign out and sign in again so the new JWT contains the `ORGANIZER` role.
5. Remove the bootstrap environment variables and restart again.

If the email is not registered yet, also set
`BOOTSTRAP_ORGANIZER_PASSWORD` (8–72 characters, at least one letter and one
number). The application creates the account with the configured BCrypt encoder.
Remove the password variable immediately after creation. Do not leave a default
organizer password in Render.

Verify:

```powershell
curl.exe -fsS https://<backend-host>/api/v1/users/me `
  -H "Authorization: Bearer <token>"
# data.role should be ORGANIZER.
```

For an admin/reconciliation account, promote an existing account directly
through the Render PostgreSQL console:

```sql
update users set role = 'ADMIN', updated_at = now() where email = 'admin@example.com';
```

Sign out and in again. Do not ship a default admin password.

## Database migrations

Flyway runs automatically on backend startup (`spring.flyway.enabled=true`,
`validate-on-migrate=true`). Hibernate validates the schema with
`ddl-auto=validate`.

- Migrations are forward-only. Never edit an applied migration.
- V7 is the demo catalog seed. V8 retires the seeded organizer credential and
  demotes that account to `USER`; the demo events remain.
- Before any migration that changes or deletes data, take a backup/export.
- Watch the deploy logs for Flyway `Successfully applied` and
  `Started SeatLockApplication`.
- If a migration fails, the new instance fails health checks; do not repeatedly
  restart it. Inspect `flyway_schema_history` and prefer a new forward migration.

## Backups and recovery

### Paid plan

1. Enable Render backups/PITR for the database.
2. Before a risky deploy, take an on-demand backup or run:

```powershell
pg_dump "$env:DATABASE_URL" --format=custom --no-owner --file="seatlock-$(Get-Date -Format yyyyMMdd-HHmmss).dump"
```

3. Store the dump encrypted, off-platform, with a documented retention period.
4. Test a restore into a separate database and start a staging backend against
   it before relying on the backup.

### Free plan

Free PostgreSQL has no backups and expires after 30 days. Data loss is
generally unrecoverable. Take manual `pg_dump` exports on a schedule and accept
that the deployment is a demo, not production.

### Restore outline

1. Stop writes (scale the backend to zero or put it in maintenance mode).
2. Preserve the current database for investigation.
3. Restore the backup into a new database.
4. Validate Flyway history and row counts.
5. Point the backend at the restored database and run the verification checks.
6. Record the incident, recovery timestamp, and data-loss window.

## Rollback

### Code rollback

1. Open the Render service → **Deploys**.
2. Select the last known-good deploy and choose **Redeploy**.
3. Wait for **Live**, then verify `/actuator/health` and the booking flow.

The frontend and backend can be rolled back independently. Because
`VITE_API_BASE_URL` is baked in, a frontend rollback must use a build that points
at the current backend. If the backend URL changed, update the variable and
redeploy.

### Database rollback

- A code-only rollback is safe only if the previous code is compatible with the
  current schema.
- If a destructive migration ran, restore the pre-change backup into a separate
  database, validate it, then repoint the backend.
- Do not restore over production without preserving the current data.
- Do not delete `flyway_schema_history` rows casually.

### Secrets

- Rotating `JWT_SECRET` invalidates all sessions; communicate the sign-out.
- Rotating database credentials requires updating Render and redeploying.
- If a secret leaks, rotate it immediately and audit access.

## Post-deployment verification

- [ ] Backend `/actuator/health` returns `UP`.
- [ ] Public event discovery returns `200`.
- [ ] Frontend root and `/events` deep link return `200`.
- [ ] Browser console has no CORS errors.
- [ ] Registration and login work from the deployed frontend.
- [ ] An organizer is provisioned and can create an event.
- [ ] Hold → confirm → cancel works.
- [ ] Same idempotency key returns the same booking.
- [ ] Expired hold restores availability; confirmation returns `409`.
- [ ] Cross-user hold confirm/cancel returns `403`.
- [ ] Admin reconciliation returns `mismatch: false`.
- [ ] `flyway_schema_history` shows all migrations successful.
- [ ] Backups are enabled and a restore has been tested.
- [ ] No secrets appear in Git, build logs, or the browser bundle.

## Troubleshooting

| Symptom | Likely cause | Fix |
| --- | --- | --- |
| Render Blueprint rejected | `env: docker` or an invalid field | Use `runtime: docker`; validate against `https://render.com/schema/render.yaml.json` |
| Frontend calls localhost | `VITE_API_BASE_URL` missing at build time | Set it in the static site and redeploy |
| CORS error in browser | Origin mismatch or trailing slash | Set the exact frontend origin, no trailing slash; redeploy the backend |
| Deep link returns 404 | Missing SPA rewrite | Add `/*` → `/index.html` |
| Backend unhealthy after deploy | Migration failure or missing env var | Check Flyway logs and required env vars |
| First request slow | Free plan spin-down | Use a paid plan or accept the cold start |
| Organizer cannot log in | Using the retired demo account | Use the organizer bootstrap |

## URLs

No public URL is claimed as verified. Record the real values after deployment:

```text
Frontend:  https://<frontend-host>
Backend:   https://<backend-host>
Health:    https://<backend-host>/actuator/health
Swagger:   https://<backend-host>/swagger-ui.html
API base:  https://<backend-host>/api/v1
```

Do not treat the deployment as complete until the verification checklist passes
against those URLs.
