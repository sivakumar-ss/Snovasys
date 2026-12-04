# SeatLock Render Remediation Report — Phase 1

- **Date:** 2026-12-04
- **Scope:** Confirmed deployment blockers from [RENDER_DEPLOYMENT_AUDIT.md](RENDER_DEPLOYMENT_AUDIT.md)
- **Status:** Phase 1 implementation complete. **Not deployed to Render.** No production resources were modified.
- **Baseline commit:** `fdaa336` (`Align inventory locking, docs, and UI copy with implemented flow`)
- **Readiness:** **72 / 100** (up from 59/100). Still not production-approved because Docker builds, the Testcontainers suite, and a live Render deployment are unverified, and the Blueprint uses free plans.

## Executive summary

The following confirmed deployment blockers were fixed with minimal changes:

1. `render.yaml` now uses Render's current `runtime: docker` schema, declares the React Static Site, and passes the official Render JSON schema.
2. The frontend now requires an explicit `VITE_API_BASE_URL` for production, refuses missing/localhost values at build time, and uses one shared API configuration instead of two separate localhost fallbacks. Local Docker Compose builds retain their `localhost:8080` workflow through an explicit `VITE_ALLOW_LOCALHOST_API=true` opt-in that must never be set for Render.
3. Production CORS is no longer hardcoded to Vercel. `CORS_ALLOWED_ORIGINS` is a required, `sync: false` value set to the actual frontend origin at Blueprint creation; a live check confirmed the configured origin is allowed and the old Vercel origin is rejected.
4. The unusable seeded organizer credential is retired by a **new forward-only migration V8**; V1–V7 are untouched. A new opt-in application bootstrap promotes an existing registered account to `ORGANIZER` (or creates one with the configured BCrypt encoder). Public registration still always creates `USER`.
5. The backend and frontend production builds pass. Fresh-schema Flyway V1–V8 and the organizer bootstrap were verified against a real PostgreSQL instance.
6. Docker image builds could **not** be executed because no Docker/Podman/Buildah/nerdctl CLI is available. The 13 Docker-gated Testcontainers tests were skipped for the same reason. This is reported as a remaining evidence gap, not a pass.

No API, controller, service, repository, entity, or UI behavior was changed. Booking, hold expiration, concurrency, idempotency, cancellation, audit, and reconciliation logic are untouched.

## Issues fixed

| ID | Severity | Issue | Fix | Evidence |
| --- | --- | --- | --- | --- |
| R-01 | Critical | `render.yaml` used obsolete `env: docker` | Changed to `runtime: docker` with `rootDir: backend`, `dockerfilePath: ./Dockerfile`, `dockerContext: .` | Official Render schema: **PASS** |
| R-02 | Critical | No frontend in the Blueprint | Added `seatlock-web` static service (`runtime: static`, root `frontend`, build `npm ci && npm run build`, publish `dist`) | Schema PASS; frontend production build passes |
| R-03 / S-11 | High | CORS hardcoded to `https://seatlock.vercel.app` | Removed the literal; `CORS_ALLOWED_ORIGINS` is now `sync: false` and documented as the exact frontend origin | Live preflight: configured origin `200` + `Access-Control-Allow-Origin`; Vercel origin `403` |
| R-04 / F-01 / F-02 | High | Frontend silently fell back to `localhost:8080` | Added `frontend/src/config/api.ts`; production build fails without a non-localhost `VITE_API_BASE_URL`; API client and footer use the same value | Build without env fails with a clear error; build with a production URL contains that URL and not the localhost fallback |
| — | Low | The new production URL guard would break the existing local Docker Compose frontend, which intentionally calls `localhost:8080` | Added an explicit `VITE_ALLOW_LOCALHOST_API=true` build opt-in, wired only through `docker-compose.yml` and documented as local-only | Local Docker-style production build passes with the flag; a localhost build without it fails as intended |
| F-03 / R-06 | High | No Render SPA rewrite | Added `/*` → `/index.html` to the static service | Schema PASS; rewrite present in `render.yaml` |
| D-03 / B-08 / RF-07 | High | V7 seeded an organizer with an invalid 61-character BCrypt hash and no supported bootstrap | Added forward-only V8 that demotes the seed account to `USER` and replaces the hash with a valid BCrypt hash of a discarded random value; added opt-in `OrganizerBootstrap` using the configured `PasswordEncoder` | Fresh DB: seed account `USER`, hash length 60, `$2a$12$`; bootstrap organizer `ORGANIZER`, login works, event creation `201`; old demo login `401` |
| R-07 / D-02 | Medium | PostgreSQL major version unpinned | Added `postgresMajorVersion: "18"` | Schema PASS |
| R-09 / S-02 | Medium | No static-site security headers | Added `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy` | Schema PASS; headers present in `render.yaml` |
| R-12 | Low | No explicit shutdown delay for graceful shutdown | Added `maxShutdownDelaySeconds: 30`; application already uses graceful shutdown and a 20s shutdown phase timeout | Schema PASS; app config inspected |
| — | — | Deployment docs still targeted Vercel | Reworked `docs/DEPLOYMENT.md` and the README deployment section for Render Static Site + Docker + PostgreSQL, including bootstrap, backup/recovery, rollback, and verification | Docs updated |

## Files modified

### Tracked files changed

| File | Change |
| --- | --- |
| `render.yaml` | Correct Docker runtime; added static site, SPA rewrite, security headers, PostgreSQL 18 pin, CORS/API `sync: false`, shutdown delay |
| `frontend/src/services/api.ts` | Uses shared `API_BASE_URL` instead of an inline localhost fallback |
| `frontend/src/components/SiteFooter.tsx` | Uses the same shared API URL; removed duplicate fallback |
| `frontend/src/vite-env.d.ts` | Declares the optional `VITE_ALLOW_LOCALHOST_API` build flag |
| `frontend/vite.config.ts` | Fails production builds when `VITE_API_BASE_URL` is missing or localhost; adds the explicit local-Docker opt-in |
| `frontend/Dockerfile` | Passes the local-Docker opt-in build argument through to Vite |
| `docker-compose.yml` | Sets `VITE_ALLOW_LOCALHOST_API=true` for the local frontend only |
| `frontend/.env.example` | Documents the production requirement |
| `frontend/README.md` | Documents the production requirement and local-Docker opt-in |
| `backend/src/main/resources/application.yml` | Added `app.bootstrap.organizer.*` environment-driven properties (disabled by default) |
| `README.md` | Updated Render topology, env vars, organizer bootstrap, demo-data note, migration list, URLs |
| `docs/DEPLOYMENT.md` | Replaced the Vercel-centric guide with Render deployment, bootstrap, backup/recovery, rollback, verification |

### New files

| File | Purpose |
| --- | --- |
| `frontend/src/config/api.ts` | Single validated API base URL for the app |
| `backend/src/main/java/com/seatlock/bootstrap/OrganizerBootstrap.java` | Opt-in first-organizer promotion/creation |
| `backend/src/main/java/com/seatlock/bootstrap/OrganizerBootstrapProperties.java` | Bootstrap configuration properties |
| `backend/src/test/java/com/seatlock/bootstrap/OrganizerBootstrapTest.java` | 6 unit tests for the bootstrap |
| `backend/src/main/resources/db/migration/V8__retire_demo_organizer_credentials.sql` | Forward-only retirement of the seeded organizer credential |
| `docs/RENDER_DEPLOYMENT_AUDIT.md` | Audit report created before remediation; historical findings plus a Phase 1 status banner |
| `docs/RENDER_REMEDIATION_REPORT.md` | This report |

### Explicitly not changed

- No changes to `V1`–`V7` Flyway migrations.
- No changes to controllers, services, repositories, entities, DTOs, security filters, JWT handling, booking/hold logic, inventory locking, idempotency, expiry, cancellation, audit, or reconciliation.
- No changes to frontend routes, pages, components (other than the footer import), or UI copy.
- No new runtime dependencies.
- No secrets, credentials, database URLs, or production domains committed.

## Tests executed

### Backend

| Command | Result | Evidence |
| --- | --- | --- |
| `./mvnw clean test` (JDK 21) | **BUILD SUCCESS**; 24 tests run, 11 passed, 13 skipped, 0 failures | Surefire output |
| `./mvnw -DskipTests package` | **BUILD SUCCESS**; `target/seatlock-api-0.0.1-SNAPSHOT.jar` = 66,640,935 bytes | Build output |
| `OrganizerBootstrapTest` | **6 passed** (disabled, promote, create with encoder, existing admin, missing password, weak password) | Surefire |
| `JwtServiceTest` | **5 passed** | Surefire |
| `SeatLockApiIntegrationTest` | **7 skipped** — Docker unavailable | Surefire |
| `InventoryConcurrencyIntegrationTest` | **6 skipped** — Docker unavailable | Surefire |

### Frontend

| Command | Result | Evidence |
| --- | --- | --- |
| `npm run build` with `VITE_API_BASE_URL=https://seatlock-api.example.com/api/v1` | **PASS**; 1,851 modules; JS 502.96 kB (149.64 kB gzip), CSS 68.42 kB | Vite output |
| `npm run lint` | **5 warnings, 0 errors** (pre-existing warnings) | oxlint output |
| `npm run build` with a localhost API URL and no opt-in | **FAIL — expected safeguard**: `VITE_API_BASE_URL must not point to localhost in production builds.` | Vite output |
| `npm run build` with `VITE_API_BASE_URL=http://localhost:8080/api/v1` and `VITE_ALLOW_LOCALHOST_API=true` | **PASS** — local Docker Compose workflow preserved; bundle contains the localhost API URL | Vite output + bundle inspection |
| Bundle inspection | Contains the configured production URL; does **not** contain the localhost fallback string | `dist/assets/index-*.js` |

### Render Blueprint

| Check | Result |
| --- | --- |
| Official schema `https://render.com/schema/render.yaml.json`, Draft 7 | **PASS** |
| `runtime: docker` accepted | Pass |
| Static service with `runtime: static`, build/publish/rewrite/headers accepted | Pass |
| PostgreSQL 18 pin accepted | Pass |
| `sync: false` variables accepted | Pass |

### Fresh PostgreSQL migration and bootstrap

A fresh database `seatlock_remediation` was created on the local PostgreSQL 19 instance at `127.0.0.1:55432`. The packaged JAR was started with `SPRING_PROFILES_ACTIVE=prod`, `PORT=8098`, and bootstrap enabled.

| Check | Observed |
| --- | --- |
| Flyway V1–V8 | All `success = true` |
| Hibernate schema validation | Passed (application started) |
| Health | `UP` on port `8098` (dynamic `PORT` honored) |
| Demo seed account after V8 | `SeatLock Demo Catalog`, role `USER`, hash length 60, prefix `$2a$12$` |
| Demo catalog | 6 events preserved |
| Bootstrap organizer | `bootstrap-org@example.com`, role `ORGANIZER`, hash length 60, prefix `$2a$12$` |
| Bootstrap login | `200`, role `ORGANIZER` |
| Organizer event creation | `201` (new event created) |
| Retired demo login | `401` |
| Password encoder | Bootstrap password was hashed by the configured BCrypt encoder; plaintext was not stored |

### Production CORS

The backend was restarted with `CORS_ALLOWED_ORIGINS=https://seatlock-web.example.com`.

| Request | Result |
| --- | --- |
| Preflight from `https://seatlock-web.example.com` | `200`; `Access-Control-Allow-Origin: https://seatlock-web.example.com` |
| Preflight from `https://seatlock.vercel.app` | `403`; no allow-origin header |

## Tests skipped and reasons

| Skipped item | Count | Reason |
| --- | --- | --- |
| `SeatLockApiIntegrationTest` | 7 | Testcontainers requires a Docker daemon; none is installed |
| `InventoryConcurrencyIntegrationTest` | 6 | Same |
| Backend Docker image build | 1 | No `docker`, `podman`, `buildah`, or `nerdctl` CLI available |
| Frontend Docker image build | 1 | Same |
| Live Render Blueprint creation | — | Not authorized; no Render account/resources were touched |
| Public frontend/backend/Swagger URL checks | — | No deployment exists |
| Browser E2E / k6 load tests | — | No deployed environment; booking/hold logic was not changed |

The skip is **not** a pass. The previous audit's live concurrency/idempotency/expiry/cancellation results remain the last behavioral evidence; this remediation did not alter those code paths.

## Remaining risks and blockers

### Must resolve before a production launch

1. **Free plans are still in `render.yaml`.** Free PostgreSQL expires 30 days after creation and has no backups; free web services spin down after 15 minutes of inactivity. Choose paid plans and enable backups/PITR, or explicitly accept a demo-only deployment.
2. **No live Render deployment or public URL has been verified.** The Blueprint passes the schema, but Render's build environment, health check, port binding, managed PostgreSQL 18, HTTPS, and SPA rewrite have not been exercised.
3. **Docker images were not built.** The backend/frontend Dockerfiles are unchanged and their build steps were simulated by Maven/npm, but the actual images, non-root runtime, nginx path, and container health were not verified.
4. **The 13 Testcontainers tests remain skipped.** Run them in Docker-capable CI before production sign-off.
5. **`CORS_ALLOWED_ORIGINS` and `VITE_API_BASE_URL` are intentionally unset** (`sync: false`). They must be supplied with the real Render URLs during Blueprint creation. Without them, the backend fails to start (CORS is required) or the frontend build fails (API URL is required).
6. **Backups/restore were not configured or tested.** A free database has no backups; a paid plan needs a restore drill.
7. **PostgreSQL version mismatch in evidence.** Local verification used PostgreSQL 19; the Blueprint pins 18. Re-run the fresh-schema startup on 18 (or the chosen Render version).
8. **Demo catalog policy.** V8 preserves the six demo events and turns the seed account into a non-privileged, non-login catalog owner. Decide whether demo events belong in production; if not, add a separate forward migration after approval.

### Recommended before a public launch

- Disable or protect Swagger/OpenAPI and `/actuator/info`.
- Add rate limiting/lockout for login and registration.
- Add a CSP and review JWT storage (`sessionStorage`).
- Add refresh-token rotation/revocation.
- Add Render alerts, uptime checks, and a log drain.
- Pin Node and base-image versions; add `.dockerignore` files.
- Move event filtering/pagination into SQL and cap page size.
- Add CI that runs Testcontainers, Docker builds, frontend build/lint, and Blueprint schema validation.

These are documented in the audit and are not regressions introduced by this change.

## Render deployment instructions

Full details are in [DEPLOYMENT.md](DEPLOYMENT.md). The short sequence is:

1. **Validate locally:** `render.yaml` already passes the official schema. Re-run the validation after any edit.
2. **Create the database and backend first:** apply the Blueprint, provide a temporary/expected `CORS_ALLOWED_ORIGINS`, wait for the backend to become Live, and verify `https://<backend-host>/actuator/health` returns `UP`.
3. **Create the frontend Static Site:** root `frontend`, build `npm ci && npm run build`, publish `dist`, set `VITE_API_BASE_URL=https://<backend-host>/api/v1`, keep the `/*` → `/index.html` rewrite, and deploy.
4. **Set CORS and redeploy the backend:** `CORS_ALLOWED_ORIGINS=https://<frontend-host>` (exact origin, no trailing slash).
5. **Provision the first organizer:** register a normal account, set `BOOTSTRAP_ORGANIZER_ENABLED=true` and `BOOTSTRAP_ORGANIZER_EMAIL=<email>`, restart, sign out/in, then remove the bootstrap variables and restart. If creating a new account instead, set `BOOTSTRAP_ORGANIZER_PASSWORD`, remove it immediately after creation.
6. **Verify:** health, event discovery, frontend root and deep links, browser CORS, registration/login, organizer event creation, hold → confirm → cancel, idempotent retry, expiry, cross-user `403`, reconciliation `mismatch: false`.
7. **Record the real URLs** (frontend, backend, health, Swagger if enabled, API base), commit, database version, plan, and date. Do not store secrets.

Do not treat the deployment as complete until the checklist in `DEPLOYMENT.md` passes against the real public URLs.

## Updated readiness score

| Area | Weight | Score | Weighted | Rationale |
| --- | ---: | ---: | ---: | --- |
| Backend functional correctness | 20% | 90 | 18.0 | Core logic unchanged and previously verified; new bootstrap unit-tested |
| Database and migrations | 15% | 88 | 13.2 | V1–V8 fresh-schema pass, bootstrap verified; free-plan/backup gaps remain |
| Frontend build and quality | 10% | 85 | 8.5 | Build/lint pass, production URL safeguard verified; no frontend tests, single large chunk |
| Security | 15% | 65 | 9.75 | CORS and seeded credential fixed; public docs, no rate limiting, sessionStorage JWT, no CSP remain |
| Docker/container | 10% | 70 | 7.0 | Dockerfiles source-reviewed and build steps simulated; images not built |
| Render configuration | 20% | 80 | 16.0 | Schema-valid, static site/rewrite/headers/CORS/API/PG pin added; free plans remain |
| Deployment verification | 10% | 0 | 0.0 | No live Render deployment or public URL tested |
| **Total** | **100%** |  | **72.45 / 100** | **Reported as 72/100** |

**Why 72 and not higher:** the configuration and bootstrap blockers are fixed and locally verified, but deployment verification is still 0/10, Docker images are unbuilt, 13 integration/concurrency tests are skipped, and the Blueprint still uses free plans. The score is evidence-based, not a claim of production readiness.

**What would raise it:** choose paid plans and enable/test backups (+5–8), run Docker builds and Testcontainers in CI (+4–6), deploy to Render and pass the public checklist (+15–20), and complete security hardening (+4–6). A verified staging deployment with paid plans and CI would support a score in the mid-80s to low-90s.

## Preservation check

| Requirement | Status |
| --- | --- |
| Existing APIs preserved | Yes — no controller/service/DTO changes |
| Student/user, organizer, admin workflows | Yes — organizer bootstrap is additive; registration still creates `USER` |
| Event creation/management | Yes — unchanged; live organizer event creation returned `201` |
| Booking and cancellation | Yes — unchanged |
| Hold expiration | Yes — unchanged |
| Inventory concurrency guarantees | Yes — unchanged |
| Idempotency | Yes — unchanged |
| Audit and reconciliation | Yes — unchanged |
| Existing UI | Yes — only the footer's API-origin import changed; no visual redesign |
| Local Docker Compose frontend | Yes — the localhost guard has an explicit local-only opt-in; the Render build does not set it |
| Existing Flyway history | Yes — V1–V7 untouched; V8 is new and forward-only |
| No unnecessary dependencies | Yes — no new runtime dependencies |
| No secrets committed | Yes — CORS/API values are `sync: false`; JWT uses `generateValue`; bootstrap password is env-only |

## Git diff comparison

- **Tracked files modified:** 12 (`README.md`, `render.yaml`, `docker-compose.yml`, `docs/DEPLOYMENT.md`, `backend/src/main/resources/application.yml`, `frontend/src/services/api.ts`, `frontend/src/components/SiteFooter.tsx`, `frontend/src/vite-env.d.ts`, `frontend/vite.config.ts`, `frontend/Dockerfile`, `frontend/.env.example`, `frontend/README.md`).
- **New files:** bootstrap Java sources/tests, V8 migration, frontend API config, the audit report, and this report.
- **Deleted files:** none.
- **Existing Flyway migrations modified:** none.
- **`git diff --check`:** no whitespace errors (Git reports only expected LF→CRLF warnings on Windows).

## Next step

Phase 1 is complete and ready for review. No Render deployment has been performed. The next approval-gated step is to choose production plans, provide the real Render URLs for `CORS_ALLOWED_ORIGINS` and `VITE_API_BASE_URL`, run the Docker builds/Testcontainers suite in CI, deploy to a staging environment, and execute the public verification checklist.
