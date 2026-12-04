# SeatLock / Snovasys — Render Production Deployment Audit

- **Audit date:** 2026-12-04
- **Repository:** `B:\snovasys`
- **Commit audited:** `fdaa336a9ddde43921d8df6999fa6f119eb6aa4d`
- **Audit type:** read-only production deployment audit
- **Target architecture:** React frontend on Render Static Site → Spring Boot backend on Render Docker Web Service → Render Managed PostgreSQL, with Flyway migrations, JWT authentication, and HTTPS
- **Status:** Audit complete. **Not approved for production deployment as-is.** No application source or configuration was modified during this audit; this report is the only new repository file.
- **Phase 1 remediation (2026-12-04):** The confirmed Blueprint/runtime, static-site, frontend API URL, CORS, and organizer-bootstrap blockers have been addressed in a separate, reviewable change. See [RENDER_REMEDIATION_REPORT.md](RENDER_REMEDIATION_REPORT.md). Docker builds and a live Render deployment remain unverified; the free plans and other operational items below remain open.

## How to read this report

| Label | Meaning |
| --- | --- |
| **Verified** | Executed in this audit and observed to pass. |
| **Partially verified** | Source/configuration inspected, or behavior observed only in a local/non-Render environment. |
| **Missing** | The feature/configuration is not present in the repository. |
| **Untested** | Could not be executed in this environment. |
| **Not claimed** | No evidence exists; do not treat as working. |

**Severity definitions**

| Severity | Meaning |
| --- | --- |
| **Critical** | Prevents deployment, causes data loss, or creates an unacceptable production security exposure. Must be fixed before deployment. |
| **High** | Likely deployment failure or major functional/security impact. Should be fixed before production. |
| **Medium** | Significant operational or security risk. Fix before production or explicitly accept with mitigation. |
| **Low** | Quality, scalability, or hardening item. Can be deferred. |

Every finding below includes severity, exact file path, existing implementation, problem, recommended fix, and whether it is required before deployment. Findings are numbered by area (`B-`, `F-`, `D-`, `C-`, `S-`, `K-`, `R-`, `M-`, `RF-`).

---

## 1. Executive Summary

### Verdict

The backend’s core booking logic is in good shape and was exercised successfully against a fresh PostgreSQL schema in this audit. The repository is **not ready for a production Render deployment** because the Render Blueprint is invalid under Render’s current schema, the frontend is not represented in the Blueprint, production CORS/API URLs are wrong or absent, and both services are configured on free plans that Render explicitly says are not for production.

The application can be made deployable with a small, targeted configuration pass, followed by a real staging deployment and verification. The backend business logic does not need to be rewritten.

### Deployment readiness score

**59 / 100** — see [Section 15](#15-deployment-readiness-score) for the weighted breakdown and what remains unverified.

### What was verified in this audit

- Backend `./mvnw clean test`: **18 tests run, 5 passed, 13 skipped, 0 failed**, `BUILD SUCCESS`.
- Backend `./mvnw -DskipTests package`: `BUILD SUCCESS`; runnable JAR produced.
- Frontend `npm ci`: completed; **0 vulnerabilities reported** at install time.
- Frontend `npm run build`: passed; only the existing >500 kB chunk warning.
- Frontend `npm run lint`: **5 warnings, 0 errors**.
- Fresh database `seatlock_audit` on local PostgreSQL 19: Flyway **V1–V7 applied successfully**, Hibernate schema validation passed, `/actuator/health` returned `UP`.
- Live concurrency/idempotency checks against the packaged backend on port `8099`:
  - 100 concurrent hold attempts for a capacity-1 event: **1 created, 99 conflicts, 0 server errors**.
  - 20 concurrent confirmations with the same `Idempotency-Key`: **all returned the same single booking**.
  - Cancellation restored availability; expiry restored availability and confirmation returned `409`; sweeper marked the hold `EXPIRED`.
  - Cross-user hold confirm/cancel returned `403` for both.
  - Event deletion with booking history returned `409`.
  - Admin reconciliation returned `200` with `mismatch: false`.
- `render.yaml` was validated against Render’s official schema (`https://render.com/schema/render.yaml.json`, downloaded 2026-12-04). The current file **fails**; a corrected variant **passes**.
- Render documentation was reachable on 2026-12-04 for Blueprint syntax, static sites, free-tier limits, Node versions, and connection pooling.

### What was not verified

- No Docker engine was available, so **Docker image builds were not run**.
- The 13 Testcontainers integration tests were **skipped**, not passed.
- No live Render account, service, database, or public URL was available. **No frontend, backend, or Swagger deployment URL has been verified.**
- Render runtime behavior (health checks, spin-down, build environment, managed PostgreSQL 18) was not exercised.
- Multi-instance backend behavior and k6 load tests were not executed in this audit.
- Browser end-to-end flows, custom domains, and backup restoration were not executed.

### Top blockers

| ID | Severity | Blocker | File |
| --- | --- | --- | --- |
| R-01 | **Critical** | Blueprint uses obsolete `env: docker`; current Render schema requires `runtime: docker`. | `render.yaml:13` |
| R-02 | **Critical** | No frontend Static Site in the Blueprint; target architecture is incomplete. | `render.yaml` |
| R-03 | **High** | CORS is hardcoded to `https://seatlock.vercel.app`, not the Render frontend. | `render.yaml:47-48` |
| R-04 | **High** | `VITE_API_BASE_URL` is not set for a Render frontend; the app silently falls back to localhost. | `frontend/src/services/api.ts:8` |
| R-05 | **Critical for production** | Both web service and PostgreSQL use `plan: free`; free web services spin down and free databases expire after 30 days with no backups. | `render.yaml:8,16` |
| R-06 | **High** | No SPA rewrite on the static site; deep links will 404. | `render.yaml` |
| D-03 | **High** | Flyway V7 seeds demo data and an organizer with an unusable password hash into every environment. | `backend/src/main/resources/db/migration/V7__seed_demo_catalog.sql:3-9` |

### Recommendation

1. Approve the required configuration/data fixes in [Section 12](#12-required-fixes).
2. Apply them as minimal, targeted changes.
3. Deploy to a Render staging environment on paid plans (or explicitly accept demo-only free-tier limits).
4. Execute the checklist in [Section 17](#17-post-deployment-verification-checklist) against real public URLs.
5. Only then call the deployment complete.

---

## 2. Actual Project Architecture

### Repository layout

| Path | Purpose | State |
| --- | --- | --- |
| `backend/` | Spring Boot REST API, JWT security, Flyway migrations, tests | Implemented |
| `frontend/` | React + Vite SPA, React Router, TanStack Query, Axios, Tailwind | Implemented |
| `backend/Dockerfile` | Multi-stage Maven build, non-root JRE runtime | Implemented |
| `frontend/Dockerfile` + `frontend/nginx.conf` | Vite build served by nginx with SPA fallback | Implemented |
| `docker-compose.yml` | Local PostgreSQL + backend + frontend | Implemented |
| `compose.yaml` | Local PostgreSQL only | Implemented |
| `render.yaml` | Render Blueprint for backend + managed PostgreSQL | Implemented, but invalid/incomplete |
| `frontend/vercel.json` | Vercel SPA rewrite | Implemented, but deployment docs target Vercel |
| `docs/` | Design, deployment, test, expiration, and audit documentation | Implemented |
| `load-tests/` | k6 smoke, browse/auth, and concurrent-booking scripts | Implemented, not run in this audit |

### Current documented topology

`docs/DEPLOYMENT.md` and `README.md` currently describe:

- Frontend: **Vercel** static Vite build.
- Backend: **Render or Railway** Docker service built from `backend/Dockerfile`.
- Database: Render PostgreSQL, Neon, or Railway PostgreSQL.

`render.yaml` only provisions the backend Docker service and a Render PostgreSQL database. It does **not** provision a frontend.

### Target topology for this audit

```text
Browser
  │  HTTPS
  ▼
Render Static Site (React/Vite build, CDN, SPA rewrite)
  │  HTTPS + Bearer JWT, JSON
  ▼
Render Docker Web Service (Spring Boot 4, Java 21)
  │  JDBC (private network)
  ▼
Render Managed PostgreSQL (Flyway-managed schema)
```

- Frontend and backend are separate origins; CORS must allow the exact frontend origin.
- The frontend API base URL is baked in at build time by Vite.
- The backend runs Flyway on startup and validates the schema with Hibernate `ddl-auto: validate`.
- Render terminates TLS for both services; the backend honors forwarded headers via `server.forward-headers-strategy: framework`.
- No public frontend, backend, or Swagger URL exists in this repository snapshot.

### Actual request flow

1. Browser loads the static site from Render’s CDN.
2. React Router handles client-side routes; the static host must rewrite unknown paths to `index.html`.
3. Axios sends requests to `VITE_API_BASE_URL` (expected `https://<backend>/api/v1`).
4. Spring Security validates the JWT, then controllers/services enforce roles and ownership.
5. Inventory-changing operations lock the PostgreSQL `events` row before reading/writing holds or bookings.
6. Flyway migrations are applied at backend startup; Hibernate validates the resulting schema.

---

## 3. Technology and Version Inventory

### Backend

| Component | Version | Source | Notes |
| --- | --- | --- | --- |
| Java | 21 | `backend/pom.xml:17`; local `java -version` | Build and runtime target |
| Spring Boot | 4.1.3 | `backend/pom.xml:8` | Parent/BOM |
| Spring Framework / Security / Data JPA / Hibernate | Managed by Spring Boot 4.1.3 BOM | `backend/pom.xml` | Exact transitive versions are BOM-resolved |
| Flyway | Managed by Spring Boot 4.1.3 | `spring-boot-starter-flyway` | PostgreSQL support included |
| PostgreSQL JDBC | Managed by Spring Boot 4.1.3 | `backend/pom.xml:86-90` | Runtime scope |
| springdoc OpenAPI | 3.2.1 | `backend/pom.xml:18,23-27` | Swagger UI enabled by default |
| JJWT | 0.13.0 | `backend/pom.xml:19,28-44` | HS256-family signing |
| Maven Wrapper | 3.10.2 | `backend/.mvn/wrapper/maven-wrapper.properties` | `distributionType=only-script` |
| Maven build image | `maven:3.9.9-eclipse-temurin-21` | `backend/Dockerfile:3` | Wrapper downloads 3.10.2 inside build |
| JRE runtime image | `eclipse-temurin:21-jre-jammy` | `backend/Dockerfile:17` | Non-root user |

### Frontend

| Component | Version | Source | Notes |
| --- | --- | --- | --- |
| React / React DOM | 19.3.1 | `frontend/package.json:20-21` | |
| React Router | 7.18.7 | `frontend/package.json:22` | SPA routing requires rewrite |
| TanStack Query | 5.108.4 | `frontend/package.json:16` | |
| Axios | 1.21.1 | `frontend/package.json:17` | 15-second timeout |
| Vite | 8.4.0 | `frontend/package.json:34` | Build-time env vars |
| TypeScript | ~7.0.2 | `frontend/package.json:33` | |
| Tailwind CSS | 4.3.5 | `frontend/package.json:32` | |
| oxlint | 1.94.0 | `frontend/package.json:31` | Lint only |
| Node used locally | 24.14.1 | `node --version` | Build/lint passed |
| npm used locally | 11.11.0 | `npm --version` | `npm ci` uses lockfile |
| Node used by frontend Dockerfile | `node:22-alpine` | `frontend/Dockerfile:3` | Not pinned to exact minor |
| nginx runtime image | `nginx:1.27-alpine` | `frontend/Dockerfile:15` | |
| Render default Node | 24.22.1 (as of 2026-10-21) | Render docs, 2026-12-04 | Not pinned in repo |

### Database and platform

| Component | Version / setting | Source | Notes |
| --- | --- | --- | --- |
| Local audit PostgreSQL | 19.0 on `127.0.0.1:55432` | `psql` / Flyway log | Used for fresh-schema verification |
| Docker Compose PostgreSQL | `postgres:18-alpine` | `docker-compose.yml:3` | Closer to Flyway’s verified version |
| Render PostgreSQL major version | Not pinned | `render.yaml:4-8` | Recommended: pin `18` |
| Flyway verified PostgreSQL version | 18 | Startup warning | Local 19 produced a warning but passed |
| Render web plan | `free` | `render.yaml:16` | Not for production |
| Render database plan | `free` | `render.yaml:8` | Expires after 30 days |
| Render region | Not set | `render.yaml` | Default region |

### Build/test tooling observed

- Java 21.0.11 (Oracle JDK) used explicitly because the default `java` on PATH is version 26.
- Maven 3.10.2 via wrapper.
- Node 24.14.1 / npm 11.11.0 for local frontend build.
- Docker unavailable; Testcontainers and Docker image builds could not run.

---

## 4. Backend Audit

### Structure and API surface

The backend is organized by feature: `auth`, `user`, `event`, `hold`, `booking`, `audit`, `security`, `common`, `config`, and `exception`. The API uses a consistent success envelope (`ApiResponse`) and error envelope (`ErrorResponse`) with a trace ID.

| Area | Endpoints (under `/api/v1` and legacy `/api`) | Access |
| --- | --- | --- |
| Auth | `POST /auth/register`, `POST /auth/login` | Public |
| Profile | `GET /users/me` (and profile operations) | Authenticated |
| Events | `GET /events`, `GET /events/{id}` | Public |
| Events | `POST /events`, `PUT /events/{id}`, `DELETE /events/{id}` | Authenticated; create requires `ORGANIZER`/`ADMIN`; update/delete require owner or `ADMIN` |
| Holds | `POST /events/{id}/holds`, `GET /holds`, `GET /holds/{id}`, `POST /holds/{id}/cancel`, `POST /holds/{id}/confirm` | Authenticated; ownership enforced |
| Bookings | `GET /bookings`, `GET /bookings/{id}`, `POST /bookings/{id}/cancel` | Authenticated; ownership enforced |
| Admin | `GET /admin/reconciliation`, `GET /admin/reconciliation/{eventId}` | `ADMIN` via class-level `@PreAuthorize` |

### Verified backend controls

| Control | Evidence | Status |
| --- | --- | --- |
| Standard success/error envelope | `ApiResponse`, `ErrorResponse`; live API responses | Verified |
| Bean validation on auth/event/hold inputs | `RegisterRequest`, `LoginRequest`, `CreateEventRequest`; live `400` for missing idempotency key | Verified |
| JWT signature, issuer, expiry validation | `JwtService`; `JwtServiceTest` 5/5 passed | Verified |
| JWT secret length fail-fast | `JwtProperties` requires ≥32 bytes | Verified by source |
| BCrypt password hashing | `SecurityConfig.passwordEncoder()` uses cost 12 | Verified by source |
| Stateless sessions / CSRF disabled intentionally | `SecurityConfig:49-53` | Verified by source |
| CORS exact origins, credentials disabled | `SecurityConfig:85-99`; live preflight allowed local origin, rejected `https://evil.example` with `403` | Verified locally |
| Ownership checks on holds/bookings | `HoldService`, `BookingService`; live cross-user `403` | Verified |
| Role checks for event creation and admin audit | `EventController:65-66`, `AuditController:27` | Verified by source |
| Hibernate schema validation | `ddl-auto: validate`; fresh DB startup passed | Verified |
| Flyway validate-on-migrate | `application.yml:27-31`; fresh DB applied V1–V7 | Verified |
| Graceful shutdown / forwarded headers / compression | `application-prod.yml:29-34` | Verified by source |
| Health/info actuator exposure | `application-prod.yml:51-60`; live health `UP` | Verified |
| Swagger/OpenAPI reachable | `/v3/api-docs` 200; `/swagger-ui.html` 302 → `/swagger-ui/index.html` 200 | Verified locally |
| No stack traces in API errors | `server.error.include-*: never`; error envelope | Verified by source |

### Findings

#### B-01 — Swagger/OpenAPI is publicly exposed in production

- **Severity:** Medium
- **File:** `backend/src/main/java/com/seatlock/security/SecurityConfig.java:65`; `backend/src/main/resources/application.yml:81-90`
- **Existing implementation:** `/v3/api-docs/**`, `/swagger-ui/**`, and `/swagger-ui.html` are `permitAll()`. springdoc is enabled with `try-it-out-enabled: true`. Startup logs explicitly warn that both endpoints are enabled by default in production.
- **Problem:** The full API contract, schemas, and interactive “Try it out” console are publicly reachable. This is information disclosure and gives attackers a convenient interface to probe the API. It is not a direct data breach because authentication is still required for protected operations, but it is unnecessary production exposure.
- **Recommended fix:** Set `springdoc.api-docs.enabled=false` and `springdoc.swagger-ui.enabled=false` in `application-prod.yml`, or protect the docs paths with `ADMIN` in `SecurityConfig`. Keep them enabled for local/dev profiles.
- **Required before deployment:** No — recommended before public production. If the deployment is a public demo, explicitly decide whether public docs are acceptable.

#### B-02 — No rate limiting or account lockout on authentication

- **Severity:** Medium
- **File:** `backend/src/main/java/com/seatlock/auth/AuthController.java`; `backend/src/main/java/com/seatlock/security/SecurityConfig.java`
- **Existing implementation:** Registration and login are public; there is no request-rate limiter, login-attempt counter, CAPTCHA, or account lockout in the backend. Render does not provide application-layer auth rate limiting by default.
- **Problem:** Password guessing, credential stuffing, and registration abuse are possible. BCrypt cost 12 slows each attempt but does not prevent sustained abuse.
- **Recommended fix:** Add a rate limiter (for example Bucket4j or a Render/edge/WAF rule) keyed by IP and email for `/auth/login` and `/auth/register`; add tests for 429 behavior. If a WAF/edge limiter is used, document it in the deployment runbook.
- **Required before deployment:** No — recommended before a public production launch.

#### B-03 — Registration reveals whether an email already exists

- **Severity:** Low
- **File:** `backend/src/main/java/com/seatlock/auth/AuthService.java:41-43`
- **Existing implementation:** `existsByEmailIgnoreCase` returns `409 EMAIL_ALREADY_EXISTS` with “An account with this email already exists.”
- **Problem:** An attacker can enumerate registered email addresses. This is a common trade-off for usability, but it is still an information leak.
- **Recommended fix:** Return a generic success/verification response for registration, or accept the enumeration risk explicitly and document it. If keeping the current UX, add rate limiting (B-02) to reduce enumeration speed.
- **Required before deployment:** No.

#### B-04 — Exception logging can capture PII or SQL parameter values

- **Severity:** Low
- **File:** `backend/src/main/java/com/seatlock/exception/GlobalExceptionHandler.java:126-137`
- **Existing implementation:** `DataIntegrityViolationException` is logged at WARN with the full exception; unexpected exceptions are logged at ERROR with the full exception. The response body is sanitized.
- **Problem:** JDBC/Hibernate exception messages can include constraint names and sometimes row values (for example an email or event name). Production logs may therefore contain PII or sensitive business data. Logs are also retained by the platform.
- **Recommended fix:** Log the trace ID, request method/path, and a sanitized exception class/message; keep full stack traces only behind a secure debug flag. Ensure the log pipeline has access controls and retention limits.
- **Required before deployment:** No — recommended.

#### B-05 — Event listing is unbounded, in-memory, and issues repeated availability queries

- **Severity:** Medium
- **File:** `backend/src/main/java/com/seatlock/event/EventService.java:42-64`; `backend/src/main/java/com/seatlock/event/EventController.java:44-56`
- **Existing implementation:** `listEvents` loads **all** events with `findAll(sort)`, filters/sorts in memory, then paginates with `PageRequest.of(...)`. Each summary calls `activeHolds`, `confirmedBookings`, `availableQuantity`, and `bookingStatus`; `bookingStatus` calls `availableQuantity` again. That is roughly **6 inventory queries per event** plus the full table load. The controller accepts an unbounded `size` parameter (default 9) and `page` is only clamped to ≥0.
- **Problem:** A public request with a large `size` can force a large in-memory slice and response; a large `page` can overflow the `(int) pageable.getOffset()` cast and produce a 500. As the catalog grows, response time and database load grow linearly or worse. This is a scalability and availability risk, not a correctness bug at demo scale.
- **Recommended fix:** Move search/filter/sort/pagination into a database query; add `@Max(100)` (or similar) to `size` and a sane maximum for `page`; compute inventory with a single aggregate query or the `event_inventory` view. Add a test for oversized `size`/`page`.
- **Required before deployment:** No for a small demo catalog; yes before public scale or load testing.

#### B-06 — Event text fields are not length-validated before persistence

- **Severity:** Low
- **File:** `backend/src/main/java/com/seatlock/event/CreateEventRequest.java:10-15`
- **Existing implementation:** `name` and `venue` are `@NotBlank`; `capacity` is `@Min(1)`; `description` has no size limit. The database columns are `varchar(200)`, `varchar(240)`, and `varchar(4000)`.
- **Problem:** An overlong name/venue/description reaches the database and fails as a `DataIntegrityViolationException`, which the global handler maps to a generic `409` rather than a field-level `400`. This is a poor API contract and makes client-side correction harder.
- **Recommended fix:** Add `@Size(max=200)` to `name`, `@Size(max=240)` to `venue`, and `@Size(max=4000)` to `description`; add validation tests.
- **Required before deployment:** No.

#### B-07 — Event update/delete rely on service checks without method-level authorization

- **Severity:** Low
- **File:** `backend/src/main/java/com/seatlock/event/EventController.java:75-90`
- **Existing implementation:** `createEvent` has `@PreAuthorize("hasAnyRole('ORGANIZER','ADMIN')")`, but `updateEvent` and `deleteEvent` have no `@PreAuthorize`. They are authenticated by `anyRequest().authenticated()`, and `EventService` checks owner-or-`ADMIN`.
- **Problem:** Authorization is correct today because the service check is present, but it is inconsistent and fragile. A future refactor could remove the service check and silently allow any authenticated user to modify events.
- **Recommended fix:** Add `@PreAuthorize("hasAnyRole('ORGANIZER','ADMIN')")` to update/delete as defense in depth; keep the ownership check.
- **Required before deployment:** No.

#### B-08 — No supported organizer/admin bootstrap path

- **Severity:** High
- **File:** `backend/src/main/java/com/seatlock/auth/AuthService.java:46-50`; `backend/src/main/resources/db/migration/V7__seed_demo_catalog.sql:3-9`
- **Existing implementation:** Registration always creates `Role.USER`. The only organizer in a fresh database is the seeded `organizer@seatlock.test`, whose password hash is a 61-character placeholder (`$2a$12$abcdefghijklmnopqrstuuABCDEFGHIJKLMNOPQRSTUVWXYZ012345`). BCrypt hashes are 60 characters; login returns `401` and logs “Encoded password does not look like BCrypt.” There is no admin user-management API.
- **Problem:** A production operator cannot create an organizer or admin through the product. Promoting a user requires direct SQL (`update users set role='ORGANIZER' ...`) and a re-login. The seeded organizer cannot log in. This blocks the core “organizer creates an event” workflow on a fresh production database.
- **Recommended fix:** Provide a documented, secure bootstrap procedure (for example a one-time SQL runbook using the Render PSQL console) and/or a protected admin endpoint. Do not ship a default password. If the demo seed is kept, make the organizer login usable or explicitly remove the organizer-dependent demo flow. Add a deployment test that promotes a registered user and creates an event.
- **Required before deployment:** **Yes** for production operations; at minimum the bootstrap runbook must be documented and tested.

#### B-09 — JWT role claims remain valid until expiry; no revocation

- **Severity:** Low
- **File:** `backend/src/main/java/com/seatlock/security/JwtService.java:50-51`; `backend/src/main/java/com/seatlock/security/JwtAuthenticationFilter.java:38-47`
- **Existing implementation:** The JWT contains `email` and `role`. The filter builds authorities from the token role; it does not re-read the user from the database. Access tokens last `PT2H` by default. There is no revocation list or token version.
- **Problem:** If a user is promoted, demoted, or disabled, the old token retains the old role until it expires (up to 2 hours). A stolen token remains valid until expiry. Logout only clears client storage.
- **Recommended fix:** Keep the access-token TTL short; add refresh-token rotation with server-side revocation, or a token-version/`jti` denylist. At minimum, document the 2-hour role-change delay and require re-login after promotion.
- **Required before deployment:** No — recommended before public production.

#### B-10 — `/actuator/info` is public and exposes application metadata

- **Severity:** Low
- **File:** `backend/src/main/java/com/seatlock/security/SecurityConfig.java:66`; `backend/src/main/resources/application.yml:71-79`
- **Existing implementation:** `/actuator/info` is `permitAll()`, and `management.info.env.enabled: true` with `info.app.*` values.
- **Problem:** The endpoint reveals the application name, description, and version. This is low-sensitivity but unnecessary fingerprinting surface.
- **Recommended fix:** Remove `info` from the public matcher or from the exposed endpoints in production; keep `/actuator/health` public for Render.
- **Required before deployment:** No.

#### B-11 — No HSTS header on backend responses

- **Severity:** Low
- **File:** `backend/src/main/java/com/seatlock/security/SecurityConfig.java`; `backend/src/main/resources/application-prod.yml`
- **Existing implementation:** Spring Security’s default headers are present (verified: `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `X-XSS-Protection: 0`), but no `Strict-Transport-Security` header was observed.
- **Problem:** Without HSTS, a browser could be downgraded to HTTP on a first/rare visit. Render serves HTTPS and redirects HTTP for static sites, but HSTS is still a useful defense-in-depth control.
- **Recommended fix:** Add `Strict-Transport-Security: max-age=31536000; includeSubDomains` via Spring Security headers or Render response headers after confirming the domain is HTTPS-only.
- **Required before deployment:** No.

#### B-12 — Stale development comment in event update logic

- **Severity:** Low
- **File:** `backend/src/main/java/com/seatlock/event/EventService.java:111-112`
- **Existing implementation:** The comment reads: “Mutate via reflection? Event fields are final-ish (no setters). Add setters or recreate. We'll add setters to Event entity.”
- **Problem:** The setters already exist and are used. The comment is misleading and lowers confidence during maintenance/review.
- **Recommended fix:** Remove the stale comment.
- **Required before deployment:** No.

### Backend conclusion

The backend’s core behavior is credible: fresh-schema startup, JWT validation, ownership checks, inventory locking, idempotency, expiry, cancellation, and reconciliation all passed local or live checks. The main production gaps are operational and security-hardening items, not a need to redesign the booking flow. The organizer bootstrap and demo-seed issues are the most important functional gaps for a real deployment.

---

## 5. Frontend Audit

### Structure and build

The frontend is a React 19 + Vite 8 single-page application using React Router 7, TanStack Query, Axios, Tailwind CSS 4, and a small set of self-hosted fonts. It has a shared API client, an auth provider, route pages for discovery, event details, holds, bookings, account, organizer event management, and admin reconciliation, plus reusable UI components.

### Verified frontend results

| Check | Command | Result |
| --- | --- | --- |
| Dependency install | `npm ci` | Completed; **0 vulnerabilities reported** at install time |
| Type-check + production build | `npm run build` | Passed; 1,850 modules transformed; `dist/` produced |
| Lint | `npm run lint` | **5 warnings, 0 errors** |
| Bundle size | Build output | `dist/assets/index-BtnKJ7rq.js` = **502.80 kB** (149.55 kB gzip); warning only |
| Dangerous HTML sinks | `grep` for `dangerouslySetInnerHTML`, `innerHTML`, `eval`, `new Function`, `document.write` | **No matches** |
| API error normalization | `frontend/src/utils/api-error.ts`; Axios interceptor | Implemented; 401 clears the session and emits an event |
| Idempotency key generation | `frontend/src/utils/idempotency.ts:8` | Uses `crypto.randomUUID()` and a scope prefix |
| Booking confirmation sends `Idempotency-Key` | `frontend/src/services/booking-service.ts:6-10` | Implemented |

### Findings

#### F-01 — Missing `VITE_API_BASE_URL` silently falls back to localhost

- **Severity:** High
- **File:** `frontend/src/services/api.ts:8`
- **Existing implementation:** `const baseURL = (import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:8080/api/v1').replace(/\/+$/, '')`
- **Problem:** Vite variables are baked in at build time. If the Render Static Site build does not define `VITE_API_BASE_URL`, the deployed site builds successfully but every API request goes to the visitor’s own `localhost:8080`. The failure appears as a generic “couldn’t reach the API” error, not as a build error. This is a silent production misconfiguration and was one of the likely causes of prior deployment failures.
- **Recommended fix:** Make the variable required for production builds. For example, throw during build when `import.meta.env.PROD && !import.meta.env.VITE_API_BASE_URL`, or centralize the value in one config module that fails fast. Set `VITE_API_BASE_URL=https://<backend-host>/api/v1` in the Render Static Site build environment and redeploy after any change.
- **Required before deployment:** **Yes.**

#### F-02 — Footer derives the API origin from the same localhost fallback

- **Severity:** Medium
- **File:** `frontend/src/components/SiteFooter.tsx:6-15`
- **Existing implementation:** `const baseUrl = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:8080/api/v1'`; the footer then links to `${apiOrigin}/swagger-ui.html` and `${apiOrigin}/actuator/health`.
- **Problem:** If the API URL is missing, the footer advertises localhost Swagger/health links. If the API URL is set, the links are correct, but this duplicates the fallback logic from F-01 and can drift.
- **Recommended fix:** Import the same validated API base URL/config from one module; do not duplicate the fallback. Optionally hide developer links when the URL is not configured.
- **Required before deployment:** **Yes**, as part of the F-01 fix.

#### F-03 — SPA deep-link fallback exists for Vercel/nginx but not for the Render Static Site

- **Severity:** High
- **File:** `frontend/vercel.json:5-7`; `frontend/nginx.conf:7-10`; `render.yaml` (no static site)
- **Existing implementation:** Vercel has `rewrites: [{ "source": "/(.*)", "destination": "/index.html" }]`; nginx has `try_files $uri $uri/ /index.html`. The Render Blueprint has no frontend service, so there is no Render rewrite rule.
- **Problem:** React Router routes such as `/events`, `/login`, and `/account` are client-side. On a Render Static Site without a rewrite, a direct visit or refresh on those paths returns a 404 from the CDN. The app only works if users always enter at `/` and navigate client-side.
- **Recommended fix:** When adding the Render Static Site, add `routes: [{ type: rewrite, source: "/*", destination: "/index.html" }]`. Verify direct navigation and refresh on at least `/events`, `/login`, and `/account`.
- **Required before deployment:** **Yes.**

#### F-04 — No security headers or Content Security Policy on the frontend

- **Severity:** Medium
- **File:** `frontend/nginx.conf:1-21`; `render.yaml` (no static site headers)
- **Existing implementation:** nginx sets caching and gzip but no `Content-Security-Policy`, `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, or `Permissions-Policy`. The Render Static Site does not exist yet, so it has no headers either.
- **Problem:** The app stores a JWT in `sessionStorage` (see S-01), so an XSS bug would be able to read and exfiltrate the token. Missing framing/referrer/MIME headers increase the impact of other classes of bugs.
- **Recommended fix:** Add response headers in the Render Static Site `headers` block and in `frontend/nginx.conf` for the Docker path. Start with `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, and `Permissions-Policy: camera=(), microphone=(), geolocation=()`. Add a CSP after confirming the API origin and any inline-style needs; a safe starting point is `default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self' data:; connect-src 'self' https://<backend-host>; frame-ancestors 'none'; base-uri 'self'; form-action 'self'`.
- **Required before deployment:** No — strongly recommended before public production.

#### F-05 — 15-second Axios timeout is shorter than a free-tier cold start

- **Severity:** Medium (free plan only)
- **File:** `frontend/src/services/api.ts:12`
- **Existing implementation:** `timeout: 15_000`.
- **Problem:** Render free web services spin down after 15 minutes without inbound traffic and take about one minute to spin back up. The first API request after a spin-down can exceed 15 seconds and fail, even though the backend is healthy. This produces a confusing first-visit failure on the free plan.
- **Recommended fix:** Use a paid web service plan (no spin-down) for production, or increase the timeout/retry behavior for cold starts (for example 60–90 seconds with one retry and a clear “waking up” message). Do not hide real timeouts indefinitely.
- **Required before deployment:** No if using a paid plan; **Yes** if deploying on the free plan for a demo.

#### F-06 — Node version is not pinned for the frontend build

- **Severity:** Low
- **File:** `frontend/package.json:1-36`; no `.node-version` or `.nvmrc`
- **Existing implementation:** No `engines.node` field and no Node version file. Local build used Node 24.14.1; Render’s default as of 2026-12-04 is Node 24.22.1. The frontend Dockerfile uses `node:22-alpine`.
- **Problem:** Builds are not reproducible across Render, Docker, and developer machines. A future Render default change could break Vite 8 or a dependency without a repository change.
- **Recommended fix:** Add `"engines": { "node": ">=22.12 <25" }` or a `.node-version` file, and align the Dockerfile base image. Rebuild and test with the chosen version.
- **Required before deployment:** No — recommended for reproducibility.

#### F-07 — Production JavaScript bundle is a single 502.80 kB chunk

- **Severity:** Low
- **File:** `frontend/src/` build output (Vite); no route-level code splitting
- **Existing implementation:** The production build emits one main JS chunk above Vite’s 500 kB warning threshold.
- **Problem:** The first load downloads the entire application, including organizer/admin screens that many visitors will never use. On slow mobile connections this delays interactivity.
- **Recommended fix:** Use route-level `React.lazy`/dynamic imports for organizer, admin, account, and booking pages; consider manual vendor chunking. Re-check the bundle size.
- **Required before deployment:** No.

#### F-08 — No frontend automated tests or end-to-end tests

- **Severity:** Low
- **File:** `frontend/package.json:6-11`
- **Existing implementation:** Scripts are `dev`, `build`, `typecheck`, `lint`, and `preview`; there is no unit/component/E2E test script.
- **Problem:** There is no regression safety for auth flows, route guards, hold countdown, booking confirmation, or organizer/admin screens. Lint and type-check do not exercise behavior.
- **Recommended fix:** Add Vitest/React Testing Library for components and Playwright for the critical flows (register/login, create event as organizer, hold → confirm → cancel, expiry, admin reconciliation). Run them in CI.
- **Required before deployment:** No — recommended.

### Frontend conclusion

The frontend builds cleanly and the code avoids obvious dangerous HTML sinks. Its deployment risk is configuration, not compilation: the API URL can silently point at localhost, the Render static host has no SPA rewrite or headers, and the free-tier cold start conflicts with the 15-second timeout. These are fixable without redesigning the UI.

---

## 6. PostgreSQL and Flyway Audit

### Schema summary

Flyway migrations V1–V7 define the complete schema:

| Migration | Object | Key constraints/indexes |
| --- | --- | --- |
| `V1__create_users.sql` | `users` | UUID PK, unique email, role check (`USER`/`ORGANIZER`/`ADMIN`), role index |
| `V2__create_events.sql` | `events` | UUID PK, capacity > 0, FK `created_by` → users (restrict), event-date/creator/lower(name) indexes |
| `V3__create_holds.sql` | `holds` | UUID PK, quantity > 0, status check (`ACTIVE`/`CONFIRMED`/`CANCELLED`/`EXPIRED`), FKs to events/users (cascade), event/status/expiry indexes |
| `V4__create_bookings.sql` | `bookings` | UUID PK, quantity > 0, status check (`CONFIRMED`/`CANCELLED`), **unique `hold_id`**, unique `booking_reference`, FKs (restrict), event/user/status/created indexes |
| `V5__create_idempotency_keys.sql` | `idempotency_keys` | UUID PK, **unique `(user_id, idempotency_key)`**, request hash, nullable booking FK (set null), booking/created indexes |
| `V6__create_inventory_view.sql` | `event_inventory` view | `capacity - active non-expired holds - confirmed bookings` |
| `V7__seed_demo_catalog.sql` | Seed data | Six demo events + demo organizer |

The schema is normalized and uses database constraints for the important invariants: one booking per hold, unique booking references, unique idempotency keys per user, positive quantities/capacity, and valid status values. Inventory is derived, not stored as a mutable counter.

### Verified fresh-database result

A new database `seatlock_audit` was created on the local PostgreSQL 19 instance at `127.0.0.1:55432`. The packaged backend was started with `SPRING_PROFILES_ACTIVE=prod`, `DB_URL` pointing at that database, and `PORT=8099`.

Observed:

- Flyway applied **V1, V2, V3, V4, V5, V6, V7** with `success = true`.
- Hibernate `ddl-auto: validate` passed (the application started).
- `/actuator/health` returned `{"groups":["liveness","readiness"],"status":"UP"}`.
- Tables present: `bookings`, `event_inventory` (view), `events`, `flyway_schema_history`, `holds`, `idempotency_keys`, `users`.
- Seed count: **6 events**; `event_inventory` returned **6 rows**.
- Flyway warned: “Using PostgreSQL 19.0 which is newer than the version Flyway has been verified with. The latest verified version of PostgreSQL is 18.” The migration still passed.

This verifies the migration chain and production-profile startup against a clean schema. It does **not** verify Render’s managed PostgreSQL version or network path.

### Findings

#### D-01 — Free Render PostgreSQL expires after 30 days and has no backups

- **Severity:** Critical (for production)
- **File:** `render.yaml:4-8`
- **Existing implementation:** `plan: free` for `seatlock-db`.
- **Problem:** Render’s current free-tier documentation states that free PostgreSQL databases:
  - expire **30 days after creation**;
  - become inaccessible on expiry, with a 14-day grace period to upgrade before Render deletes the database and all data;
  - have a fixed **1 GB** storage limit;
  - allow only **one free database per workspace**;
  - do **not support any form of backups**;
  - do **not support managed connection pooling**;
  - may be restarted or taken down for maintenance at any time.
  A production deployment on this plan will lose its database unless it is upgraded before the 30-day deadline.
- **Recommended fix:** Use a paid PostgreSQL plan for production (for example `0.1c-256mb` or larger, depending on load) and enable the provider’s backup/PITR options where available. If the free plan is used for a demo, add a calendar reminder and document the expiry/upgrade procedure; do not call it production.
- **Required before deployment:** **Yes** for production. No only for an explicitly temporary demo with accepted data-loss risk.

#### D-02 — PostgreSQL major version is not pinned

- **Severity:** Medium
- **File:** `render.yaml:4-8`
- **Existing implementation:** The database declares `name`, `databaseName`, `user`, and `plan`, but no `postgresMajorVersion`.
- **Problem:** Render may create the database on a version that differs from the version Flyway and the application were tested against. Flyway’s verified ceiling is PostgreSQL 18; local testing on 19 passed with a warning. An unexpected major-version jump can change behavior or fail validation. `docker-compose.yml` uses `postgres:18-alpine`, which is the closest tested version.
- **Recommended fix:** Pin `postgresMajorVersion: "18"` in `render.yaml` (or whichever major version is explicitly tested and supported by the workspace), and re-run the fresh-schema startup test against that version. Update `docker-compose.yml` only if the team standardizes on a different version.
- **Required before deployment:** **Yes** — recommended to avoid version drift.

#### D-03 — V7 seeds demo data and an unusable organizer into every environment

- **Severity:** High
- **File:** `backend/src/main/resources/db/migration/V7__seed_demo_catalog.sql:3-9` (organizer), `:11-34` (events)
- **Existing implementation:** V7 inserts six demo events owned by `organizer@seatlock.test` with role `ORGANIZER`. The password hash is:
  `$2a$12$abcdefghijklmnopqrstuuABCDEFGHIJKLMNOPQRSTUVWXYZ012345`
  This is 61 characters; a valid BCrypt hash is 60. Login returns `401` and the backend logs “Encoded password does not look like BCrypt.”
- **Problem:** Every environment, including production, receives demo events and an organizer account that cannot log in. The demo catalog may be desirable for a hackathon, but it is production data pollution and it makes the organizer workflow look broken. The invalid hash is a latent credential-quality issue even if the account is not meant to be used.
- **Recommended fix:** Decide explicitly whether demo data belongs in production. If not, add a **forward-only** migration (V8) that removes the demo events/organizer, or move the seed to a profile-specific mechanism (for example a `db/demo` Flyway location enabled only for demo/dev). If the demo is kept, replace the placeholder hash with a real BCrypt hash generated for a documented demo password, and document that the account is demo-only. Never ship a default admin/organizer password for a real production environment.
- **Required before deployment:** **Yes** — at minimum a documented decision and a tested organizer path.

#### D-04 — No tested backup/restore procedure; free plan has no backups

- **Severity:** High (for production)
- **File:** `docs/DEPLOYMENT.md:53-56`; `README.md:636-640`; `render.yaml:8`
- **Existing implementation:** Documentation says to use the provider’s automated backups and retain at least seven days, and to test a restore before relying on backups. No backup job, retention configuration, restore script, or restore test exists in the repository. The configured free database has no backups at all.
- **Problem:** A bad migration, accidental deletion, or database corruption would be unrecoverable on the free plan. Even on a paid plan, an untested backup is not a recovery plan.
- **Recommended fix:** Use a paid plan with backups/PITR; add a scheduled `pg_dump` job (or Render’s logical export) with encrypted off-platform storage and a documented retention period; perform and record a restore into a separate database; include the restore steps in the runbook.
- **Required before deployment:** **Yes** for production.

#### D-05 — Flyway runs during application startup rather than as a pre-deploy step

- **Severity:** Low
- **File:** `backend/src/main/resources/application-prod.yml:24-27`; `render.yaml`
- **Existing implementation:** `spring.flyway.enabled: true`, `validate-on-migrate: true`; migrations run when the Spring Boot application starts. `render.yaml` has no `preDeployCommand`.
- **Problem:** A long migration delays readiness and can interact with Render’s health-check/deploy timeout. With multiple instances, Flyway’s schema-history lock prevents concurrent migration, but startup still couples migration time to instance startup. A failed migration makes the new instance fail health checks, which is safe but can leave the previous deploy serving an older schema.
- **Recommended fix:** For production, run migrations as a Render `preDeployCommand` (using a Flyway CLI or a dedicated migration entry point) before starting the new instance, or keep startup migration and document the deploy timeout/rollback behavior. Test with a realistic migration duration.
- **Required before deployment:** No for a single-instance demo; recommended for zero-downtime production.

#### D-06 — Idempotency keys have no retention/cleanup policy

- **Severity:** Low
- **File:** `backend/src/main/resources/db/migration/V5__create_idempotency_keys.sql`; `backend/src/main/java/com/seatlock/booking/BookingService.java:153-154`
- **Existing implementation:** Every confirmation stores a row in `idempotency_keys`; there is no TTL, partition, or cleanup job.
- **Problem:** The table grows forever. At low volume this is harmless; over time it increases storage, index size, and backup time. On the free 1 GB database it contributes to the storage ceiling.
- **Recommended fix:** Add a scheduled cleanup job that deletes keys older than a documented retention window (for example 30–90 days), or partition the table by month. Ensure the retention window is longer than the client retry window.
- **Required before deployment:** No.

#### D-07 — Inventory view does not clamp negative availability

- **Severity:** Low
- **File:** `backend/src/main/resources/db/migration/V6__create_inventory_view.sql:5-26`
- **Existing implementation:** `available = capacity - active_held - confirmed_booked` with no `greatest(..., 0)`.
- **Problem:** If data corruption or a future bug causes holds/bookings to exceed capacity, the view reports a negative available count. The application’s `availableQuantity` clamps at zero, so the API and the view can disagree. Reconciliation currently detects the mismatch, which is good, but the view itself is less defensive.
- **Recommended fix:** Wrap the expression in `greatest(..., 0)` for presentation/reporting, while keeping reconciliation’s raw arithmetic to detect overcommitment. Add a test for the overcapacity case.
- **Required before deployment:** No.

#### D-08 — `updated_at` is application-managed, not database-enforced

- **Severity:** Low
- **File:** `backend/src/main/resources/db/migration/V1__create_users.sql` through `V4__create_bookings.sql`; `backend/src/main/java/com/seatlock/common/entity/AuditableEntity.java`
- **Existing implementation:** Tables default `updated_at` to `now()`, and the JPA base entity updates it on application writes. There is no database trigger.
- **Problem:** Direct SQL updates (including operator runbooks or future services) can leave `updated_at` stale. This is an auditability/consistency gap, not a booking correctness issue.
- **Recommended fix:** Add a database trigger function for `updated_at`, or document that all writes must go through the application. If adding a trigger, do it in a forward migration and test with JPA updates.
- **Required before deployment:** No.

### Verified database positives

- `bookings.hold_id` is unique, preventing double-booking of one hold at the database level.
- `bookings.booking_reference` is unique.
- `idempotency_keys (user_id, idempotency_key)` is unique.
- `holds` has a composite `(event_id, status, expires_at)` index suitable for active-hold sums.
- `events.capacity` has a `> 0` check; hold/booking quantities have `> 0` checks.
- FKs use `restrict` where history must be preserved and `cascade` where child rows are disposable.
- Flyway uses `validate-on-migrate: true` and `baseline-on-migrate: false`.
- Hibernate uses `ddl-auto: validate`, so schema drift is detected at startup.
- Hikari `maximum-pool-size: 10` is within Render’s published 100-connection limit for the free/basic PostgreSQL plans; no pool-size blocker was found. This should be rechecked against the selected paid plan.

### Database conclusion

The schema and migration chain are solid and passed a clean-schema startup test. The production blockers are operational: the free database expires and has no backups, the major version is unpinned, and V7 puts demo data/invalid organizer credentials into every environment. Fix those before calling the database production-ready.

---

## 7. Booking and Concurrency Audit

### Flow

1. **Create hold:** `POST /events/{id}/holds` with `quantity`.
2. **Confirm hold:** `POST /holds/{id}/confirm` with an `Idempotency-Key` header; creates a booking.
3. **Cancel booking:** `POST /bookings/{id}/cancel`; confirmed quantity is released.
4. **Cancel hold:** `POST /holds/{id}/cancel`; active hold quantity is released.
5. **Expire hold:** scheduler flips overdue `ACTIVE` holds to `EXPIRED`; inventory reads also exclude them by `expires_at > now()`.
6. **Reconcile:** `GET /admin/reconciliation` compares capacity, active holds, confirmed bookings, and available seats for every event.

### Locking protocol

The implementation follows a consistent lock order: **event row first, then hold/booking row**.

- `HoldService.createHold` calls `EventRepository.findByIdForUpdate(eventId)` (`SELECT ... FOR UPDATE`, 3-second lock timeout), expires overdue holds for that event, sums active holds and confirmed bookings, checks capacity, then inserts the hold.
- `HoldService.cancelHold` discovers the event via a scalar projection, locks the event, re-reads the hold with `findByIdForUpdate`, rechecks ownership/status, then marks it cancelled.
- `BookingService.confirmBooking` discovers the event via a scalar projection, locks the event, re-reads the hold under the lock, lazily expires overdue holds using `databaseNow()`, checks idempotency, validates the hold, inserts the booking (unique `hold_id`), marks the hold confirmed, and stores the idempotency key.
- `BookingService.cancelBooking` discovers the event, locks the event, re-reads the booking under the lock, rechecks ownership/status, then cancels.
- `HoldService.expireStaleHolds` groups expired holds by event, locks each event, rechecks each hold under the lock, and uses a conditional update (`status = 'ACTIVE' AND expires_at <= now`) so only one instance flips a row.
- `EventService.updateEvent` and `deleteEvent` also lock the event before checking capacity/usage, so capacity changes and deletes cannot race with holds/confirmations.

This is database-level serialization, not an in-process lock, so it is suitable for multiple backend instances. The 3-second lock timeout is a deliberate failure mode: a blocked request returns a conflict/error rather than waiting indefinitely.

### Live concurrency and idempotency results

The packaged JAR was started with the `prod` profile against the fresh `seatlock_audit` database on port `8099`. A temporary Node.js script used the public API and direct SQL only for test setup/verification. Results:

| Check | Requests / setup | Observed result | Verdict |
| --- | --- | --- | --- |
| Last-seat race | Capacity 1; 100 concurrent hold requests for 1 seat | **1 × 201**, **99 × 409**, **0 × 5xx** | Pass |
| Idempotent confirmation | Same hold; 20 concurrent `POST /holds/{id}/confirm` with one `Idempotency-Key` | **20 × 201**, **1 unique booking ID** | Pass |
| Inventory after confirmation | Read event after confirm | available `0`, active holds `0`, confirmed bookings `1` | Pass |
| Cancellation | Cancel the booking | available `1`, active holds `0`, confirmed bookings `0` | Pass |
| Expired hold | Create hold, force `expires_at` into the past in SQL | available `1` immediately; confirm `409`; sweeper marked hold `EXPIRED` | Pass |
| Cross-user hold confirm | User B confirms User A’s hold | `403` | Pass |
| Cross-user hold cancel | User B cancels User A’s hold | `403` | Pass |
| Event delete with booking history | Delete event after a cancelled booking left history | `409` | Pass |
| Reconciliation | Admin reconciliation for the audit event | `200`; `mismatch: false` | Pass |
| Row counts | Direct SQL after the run | 1 booking row, 3 hold rows for the audit event | Pass |

These results are stronger than the earlier manual smoke check because they were run against a fresh schema with the production profile and a live packaged JAR. They are still **not a substitute for the skipped Testcontainers suite or a CI run**.

### Findings

#### C-01 — The 13 integration/concurrency tests are skipped without Docker

- **Severity:** Medium (confidence gap; High for production evidence)
- **File:** `backend/src/test/java/com/seatlock/SeatLockApiIntegrationTest.java`; `backend/src/test/java/com/seatlock/InventoryConcurrencyIntegrationTest.java`; `docs/TEST_REPORT.md:47-58`
- **Existing implementation:** Both classes use `@Testcontainers(disabledWithoutDocker = true)`. In this environment, `SeatLockApiIntegrationTest` ran 7 tests with 7 skipped; `InventoryConcurrencyIntegrationTest` ran 6 tests with 6 skipped. Only `JwtServiceTest` (5 tests) executed.
- **Problem:** The repository’s automated suite does not prove the API or concurrency behavior in CI. The live audit script passed, but it is not committed and does not run on every change. A regression could merge without detection.
- **Recommended fix:** Run the Testcontainers suite in a Docker-capable CI job (GitHub Actions services or a Docker-enabled runner). Add the live concurrency scenario as a repeatable integration test, not a temporary script. Publish the CI result in the deployment record.
- **Required before deployment:** **Yes** for production confidence; the code path itself is not blocked.

#### C-02 — Same idempotency key used concurrently for different holds can surface a 500

- **Severity:** Medium (code-path risk; not exercised by the live test)
- **File:** `backend/src/main/java/com/seatlock/booking/BookingService.java:116-126,153-154`
- **Existing implementation:** The service checks `findByUserIdAndIdempotencyKey` before creating the booking, then inserts a new `IdempotencyKey` row. The database has a unique `(user_id, idempotency_key)` constraint. The live test used the same hold for all 20 retries, so the event lock serialized them and the first insert won.
- **Problem:** If the same user sends the same key concurrently for **two different holds/events**, the requests lock different event rows and can both pass the “key not found” check. The second insert violates the unique constraint. Unlike `AuthService.register`, this path does not catch/re-read the duplicate-key failure around the idempotency insert, so the client may receive a `500` instead of the expected `409` (key reused with a different request) or the original booking. This is a narrow race, but it is exactly the kind of edge case idempotency is meant to handle.
- **Recommended fix:** Catch `DataIntegrityViolationException` around the idempotency-key save, re-read the existing key, compare `requestHash`, and return `409` for a different request or the existing booking for the same request. Add a concurrent test with two different holds and one key.
- **Required before deployment:** No — recommended before public production; add the test.

#### C-03 — Expiry boundary uses `isBefore` while the sweeper uses `<=`

- **Severity:** Low
- **File:** `backend/src/main/java/com/seatlock/booking/BookingService.java:129`; `backend/src/main/java/com/seatlock/hold/HoldRepository.java:52-60`
- **Existing implementation:** Confirmation rejects when `hold.getExpiresAt().isBefore(dbNow)`. The bulk expiry update uses `expires_at <= :now`. If `expires_at` equals `dbNow` exactly, the hold is considered expired by the sweeper but not by the `isBefore` check. The in-memory `hold` entity may also be stale after the bulk update because `@Modifying` does not clear the persistence context.
- **Problem:** An exact-equality boundary could allow a confirmation at the same instant the hold is expired. The probability is low, and the unique/state checks provide defense, but the predicates should agree.
- **Recommended fix:** Use `!hold.getExpiresAt().isAfter(dbNow)` (i.e., `<=`) or re-read the hold after `expireOverdue`. Add a boundary test with `expires_at = now`.
- **Required before deployment:** No.

#### C-04 — No test for reusing an idempotency key with a different payload/hold

- **Severity:** Low
- **File:** `backend/src/main/java/com/seatlock/booking/BookingService.java:116-126`; test suite
- **Existing implementation:** `requestHash` is `sha256(holdId + ":" + userId + ":confirm-booking")`; a different hold produces a different hash and should return `409`. The live test did not exercise this.
- **Problem:** The intended “key reused with a different request” behavior is source-verified but not test-verified. A regression could return the wrong booking or a 500.
- **Recommended fix:** Add tests for: same key + same hold → same booking; same key + different hold → `409`; same key + same hold after cancellation → original booking; two users + same key → independent.
- **Required before deployment:** No — recommended.

#### C-05 — Multi-instance sweeper behavior is source-verified but not executed

- **Severity:** Low
- **File:** `backend/src/main/java/com/seatlock/hold/HoldService.java:114-139`; `backend/src/main/java/com/seatlock/hold/HoldRepository.java:52-60`
- **Existing implementation:** The sweeper locks each event and uses a conditional update, so two instances should not double-expire. The live audit ran a single instance.
- **Problem:** The multi-instance claim is important for Render scaling and is not proven by an automated test. A future change to the conditional update or transaction boundaries could break it.
- **Recommended fix:** Add an integration test with two concurrent sweepers (or two service instances) and assert one effective transition per hold. Run it in CI.
- **Required before deployment:** No — recommended before scaling beyond one instance.

#### C-06 — Sweeper loads all expired holds into memory per tick

- **Severity:** Low (scale)
- **File:** `backend/src/main/java/com/seatlock/hold/HoldService.java:114-139`; `backend/src/main/java/com/seatlock/hold/HoldRepository.java:49-50`
- **Existing implementation:** `findExpiredActive(now)` returns every expired `ACTIVE` hold, then the service groups them by event and rechecks each one.
- **Problem:** After a long outage or a large backlog, one scheduler tick can load a large result set and hold many rows in memory. The default 5-second interval may then overlap with the next tick (Spring’s default scheduler is single-threaded, so it queues rather than overlaps, but the backlog still delays expiry).
- **Recommended fix:** Batch the query (for example `LIMIT`/keyset pagination), process a bounded number per tick, and add an index-friendly query plan. Add a test for a large expired backlog.
- **Required before deployment:** No for demo scale; recommended for production.

#### C-07 — Mixed clock sources for expiry (`Instant.now()` vs database `now()`)

- **Severity:** Low
- **File:** `backend/src/main/java/com/seatlock/hold/HoldService.java:49,65,116`; `backend/src/main/java/com/seatlock/booking/BookingService.java:112`
- **Existing implementation:** Hold creation and the sweeper use the JVM clock (`Instant.now()`); confirmation uses `holdRepository.databaseNow()` for the expiry check. The database view uses `now()`.
- **Problem:** If the application and database clocks drift, a hold could be considered expired by one path and active by another. Render’s clocks are normally synchronized, so this is a robustness issue rather than a known failure.
- **Recommended fix:** Standardize on database time for all expiry decisions (or document a bounded clock-skew assumption). Add a test with a controlled clock.
- **Required before deployment:** No.

#### C-08 — Legacy `POST /bookings` requires a `requestHash` field that the service ignores

- **Severity:** Low
- **File:** `backend/src/main/java/com/seatlock/booking/CreateBookingRequest.java:8-11`; `README.md:701-702`
- **Existing implementation:** The legacy request record requires `holdId`, `idempotencyKey`, and `requestHash`. The README notes that the service ignores `requestHash` and recommends `POST /holds/{id}/confirm`.
- **Problem:** The API contract is confusing and the ignored field suggests protection that does not exist on that path. A client may believe it is supplying a meaningful request hash.
- **Recommended fix:** Deprecate/remove the legacy endpoint, or compute and validate the hash server-side and document the contract. Keep the confirm endpoint as the supported path.
- **Required before deployment:** No.

### Verified booking guarantees

- **No overselling:** event row lock + capacity check; live 100-request test produced one hold.
- **No duplicate booking per hold:** unique `hold_id` + state check; live 20-request idempotent test produced one booking.
- **Idempotent retry:** same key/same hold returns the same booking; live test passed.
- **Automatic expiry:** expired holds are excluded immediately and swept to `EXPIRED`; live test passed.
- **Cancellation restores inventory:** live test passed.
- **Owner-only access:** cross-user confirm/cancel returned `403`; live test passed.
- **Event deletion preserves history:** delete with booking history returned `409`; live test passed.
- **Reconciliation:** admin endpoint reported `mismatch: false`; live test passed.

### Booking/concurrency conclusion

The core concurrency design is sound and the live results support the claims in `docs/TEST_REPORT.md`. The remaining work is test automation and a few edge-case fixes, not a redesign. Do not claim the skipped Testcontainers suite passed; run it in Docker-capable CI before production sign-off.

---

## 8. Security Audit

### Authentication and authorization summary

- **Authentication:** Email/password login returns a signed JWT access token (HS256-family, issuer `seatlock-api`, default TTL `PT2H`). Passwords are BCrypt-hashed with cost 12. The token is sent as `Authorization: Bearer <token>`.
- **Session model:** Stateless; no server session, no cookies, CSRF disabled intentionally because there is no ambient cookie credential.
- **Authorization:** `anyRequest().authenticated()` except public auth, event GETs, Swagger, health/info, and error. Event creation requires `ORGANIZER`/`ADMIN`; update/delete require owner or `ADMIN`; admin reconciliation requires `ADMIN`; holds/bookings enforce ownership in services.
- **CORS:** Exact allowed origins from `CORS_ALLOWED_ORIGINS`; credentials disabled; allowed headers include `Authorization`, `Content-Type`, `Accept`, `Origin`, `X-Requested-With`, and `Idempotency-Key`; exposed header `X-Request-Id`.
- **Secrets:** `JWT_SECRET` is supplied by environment. `JwtProperties` rejects secrets shorter than 32 bytes and non-positive TTLs. Render’s Blueprint uses `generateValue: true` for the JWT secret. Database credentials come from Render’s `fromDatabase` references.
- **Error handling:** Standard error envelope with trace ID; stack traces and exception messages are not included in responses. Full exceptions are logged server-side (see S-06).

### Security findings

| ID | Severity | File | Existing implementation | Problem | Recommended fix | Required before deployment |
| --- | --- | --- | --- | --- | --- | --- |
| S-01 | Medium | `frontend/src/utils/token-storage.ts:6-12,47-50` | JWT and user object are stored in `window.sessionStorage`. | Any XSS can read and exfiltrate the token; sessionStorage is not a hardened credential store. | Prefer an HttpOnly, Secure, SameSite cookie with CSRF protection, or keep bearer tokens only with a strict CSP and short TTL. Document the trade-off. | No — recommended. |
| S-02 | Medium | `frontend/nginx.conf:1-21`; `render.yaml` (no static headers) | No CSP, `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, or `Permissions-Policy`. | Increases XSS/clickjacking/MIME-sniffing impact, especially with S-01. | Add headers at the Render Static Site and in nginx; add a CSP after confirming the API origin and inline-style needs. | No — strongly recommended. |
| S-03 | Medium | `backend/src/main/java/com/seatlock/security/SecurityConfig.java:65`; `backend/src/main/resources/application.yml:81-90` | Swagger/OpenAPI paths are public and `try-it-out-enabled: true`. | Public API contract and interactive console aid probing; unnecessary production exposure. | Disable springdoc in prod or protect the docs paths with `ADMIN`. | No — recommended. |
| S-04 | Medium | `backend/src/main/java/com/seatlock/auth/AuthController.java`; `backend/src/main/java/com/seatlock/security/SecurityConfig.java` | No auth rate limiter, lockout, or CAPTCHA. | Password guessing, credential stuffing, and registration abuse. | Add Bucket4j/edge/WAF rate limiting keyed by IP and email; test 429 behavior. | No — recommended before public launch. |
| S-05 | Low | `backend/src/main/java/com/seatlock/auth/AuthService.java:41-43` | Registration returns `409 EMAIL_ALREADY_EXISTS`. | Email address enumeration. | Return a generic response, or accept/document the risk and rate-limit registration. | No. |
| S-06 | Low | `backend/src/main/java/com/seatlock/exception/GlobalExceptionHandler.java:126-137` | Full exceptions are logged at WARN/ERROR. | JDBC/Hibernate messages may contain PII or row values; logs may be retained. | Log trace ID + sanitized class/message; restrict full stack traces to secure debug; set retention/access controls. | No. |
| S-07 | Low | `backend/src/main/java/com/seatlock/security/JwtService.java:50-51`; `backend/src/main/java/com/seatlock/security/JwtAuthenticationFilter.java:38-47` | Role/email are claims; authorities come from the token; no revocation list. | Promotions/demotions/disablement take effect only after token expiry (up to 2h); stolen tokens remain valid until expiry; logout is client-side. | Shorten access TTL; add refresh rotation/revocation or token version/`jti` denylist; document re-login after role changes. | No — recommended. |
| S-08 | Low | `backend/src/main/java/com/seatlock/security/SecurityConfig.java:66`; `backend/src/main/resources/application.yml:71-79` | `/actuator/info` is public and exposes app name/description/version. | Low-sensitivity fingerprinting surface. | Remove `info` from public exposure or protect it; keep `/actuator/health` public for Render. | No. |
| S-09 | Low | `backend/src/main/java/com/seatlock/security/SecurityConfig.java`; `backend/src/main/resources/application-prod.yml` | No `Strict-Transport-Security` header observed. | Theoretically allows an HTTP downgrade on a first/rare visit. | Add HSTS after confirming HTTPS-only domains. | No. |
| S-10 | Low | Repository/CI (no CI configuration) | No automated dependency or secret scanning. `npm ci` reported 0 vulnerabilities at audit time; Maven dependency scanning was not run. | Vulnerable dependencies or committed secrets could go unnoticed. | Add Dependabot/Renovate, `npm audit`, OWASP Dependency-Check or equivalent, and secret scanning (GitHub/GitLab) to CI. | No — recommended. |
| S-11 | **High** | `render.yaml:47-48` | `CORS_ALLOWED_ORIGINS` is hardcoded to `https://seatlock.vercel.app`. | A Render frontend on a different origin will be blocked by CORS; API calls fail in the browser. | Set the exact Render Static Site origin (no trailing slash) in the Blueprint/dashboard, or use `sync: false` and set it after the frontend URL is known. | **Yes.** |
| S-12 | Low | `backend/src/main/java/com/seatlock/auth/` | No email verification, password reset, or account recovery flow. | Users cannot recover accounts; unverified email addresses are possible. | Product decision: add verification/recovery before public launch, or document the limitation. | No for a demo; recommended for production. |

### Security positives

| Control | Evidence |
| --- | --- |
| Password hashing | BCrypt cost 12 in `SecurityConfig.passwordEncoder()`; seeded placeholder is rejected (see D-03). |
| JWT secret strength | `JwtProperties` enforces ≥32 bytes and positive TTL; Render generates a 256-bit value. |
| JWT validation | Signature, issuer, and expiry checked; invalid tokens are ignored and result in `401`. |
| Stateless sessions | `SessionCreationPolicy.STATELESS`; no cookies; CSRF disabled intentionally. |
| CORS credentials | `setAllowCredentials(false)`; exact origins, no wildcard. |
| SQL injection | JPA/repository queries with parameter binding; no string-concatenated SQL in the reviewed paths. |
| XSS sinks | No `dangerouslySetInnerHTML`, `innerHTML`, `eval`, `new Function`, or `document.write` in `frontend/src`. |
| Ownership | Cross-user hold confirm/cancel returned `403` in live testing. |
| Role checks | Event create and admin audit are protected; update/delete have service-level owner/admin checks. |
| Error responses | No stack traces or exception messages; standard error envelope with trace ID. |
| Input validation | Auth/event/hold DTOs use Jakarta Validation; passwords are 8–72 chars with letter+number. |
| Registration role | Public registration always creates `USER`; no role escalation field. |
| Login error | Generic “Invalid email or password”; no distinction between unknown email and bad password. |
| CORS preflight | Allowed local origin returned `Access-Control-Allow-Origin`; disallowed origin returned `403`. |
| Security headers on API | Verified `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `X-XSS-Protection: 0`. |

### Security conclusion

The authentication/authorization model is coherent and the high-risk booking operations are protected. The main production concerns are operational hardening: public API docs, no rate limiting, JWT storage in `sessionStorage`, missing frontend security headers, and no refresh/revocation. None of these require a redesign of the backend, but they should be addressed before a public production launch. The CORS hardcoding (S-11) is a deployment blocker, not just a hardening item.

---

## 9. Docker Audit

### Backend Dockerfile

`backend/Dockerfile` is a two-stage build:

1. `maven:3.9.9-eclipse-temurin-21` builds with the Maven wrapper (`./mvnw -DskipTests package`).
2. `eclipse-temurin:21-jre-jammy` runs the JAR as a non-root `seatlock` user.
3. `EXPOSE 8080`; `JAVA_OPTS` includes container support, 75% max RAM, and a secure random seed.
4. `ENTRYPOINT` uses `exec java ... -jar /app/app.jar`.

This is appropriate for Render’s Docker runtime. Spring Boot reads `PORT` in the `prod` profile, so Render’s assigned port is respected.

### Frontend Dockerfile

`frontend/Dockerfile` is a two-stage build:

1. `node:22-alpine` runs `npm ci` and `npm run build`; `VITE_API_BASE_URL` is accepted as a build `ARG` and exported as `ENV`.
2. `nginx:1.27-alpine` serves `dist/` with `frontend/nginx.conf` (SPA fallback, immutable asset caching, gzip).

This is a valid alternative to a Render Static Site, but it is not what the target Render architecture uses.

### Docker findings

#### K-01 — Backend build context has no `.dockerignore`

- **Severity:** Low (Medium for local builds)
- **File:** `backend/Dockerfile`; no `backend/.dockerignore`
- **Existing implementation:** The Docker build context is `./backend` in `docker-compose.yml` and (after the proposed fix) `backend` in `render.yaml`. The Dockerfile copies only `pom.xml`, `.mvn`, `mvnw`, and `src`, so build output is not copied into the runtime image. However, the entire context is sent to the builder.
- **Problem:** A local `target/` directory, `.env`, logs, or IDE files are included in the build context. This slows builds and can expose local secrets to the builder/logs. On Render, the context comes from Git and `target/`/`.env` are ignored, so the risk is lower, but a local `docker build` can still include them.
- **Recommended fix:** Add `backend/.dockerignore` with at least `target/`, `.env`, `.env.*`, `*.log`, `.git/`, `.idea/`, `.vscode/`, and `*.iml`.
- **Required before deployment:** No — recommended.

#### K-02 — Frontend `COPY . .` can overwrite `node_modules` and copy `.env.local`

- **Severity:** Medium (Docker frontend path only)
- **File:** `frontend/Dockerfile:9-13`; no `frontend/.dockerignore`
- **Existing implementation:** `RUN npm ci` installs Linux dependencies, then `COPY . .` copies the entire build context over `/app`, including any host `node_modules` and `.env.local`. The build then runs `npm run build` with `VITE_API_BASE_URL` from the Docker `ARG`/`ENV`.
- **Problem:** On a Windows host, copying host `node_modules` into a Linux image can overwrite platform-specific native binaries (esbuild/rollup) and break the build. A local `.env.local` can also be copied into the image; if `VITE_API_BASE_URL` is empty, Vite may bake the localhost value into the production bundle. On Render, the Git context excludes `node_modules`/`.env.local`, so this is mainly a local Docker risk — but it is a real one.
- **Recommended fix:** Add `frontend/.dockerignore` with `node_modules/`, `dist/`, `.env*`, `*.log`, `.git/`, `.idea/`, `.vscode/`. Keep `ARG VITE_API_BASE_URL` and make the build fail if it is empty for production images. Consider `COPY package*.json` then `npm ci`, then copy only source files.
- **Required before deployment:** No for Render Static Site; **Yes** if the Docker frontend is used.

#### K-03 — Node version differs between local, Docker, and Render

- **Severity:** Low
- **File:** `frontend/Dockerfile:3`; `frontend/package.json`; Render default
- **Existing implementation:** Docker uses `node:22-alpine`; local audit used Node 24.14.1; Render’s default as of 2026-12-04 is Node 24.22.1. No `engines.node` or `.node-version`.
- **Problem:** The build environment is not reproducible. A dependency or Vite upgrade could behave differently across the three environments.
- **Recommended fix:** Pin a supported Node version in `package.json` `engines`, `.node-version`, and the Dockerfile; test the production build with that version.
- **Required before deployment:** No — recommended.

#### K-04 — Base images are tag-pinned, not digest-pinned

- **Severity:** Low
- **File:** `backend/Dockerfile:3,17`; `frontend/Dockerfile:3,15`
- **Existing implementation:** `maven:3.9.9-eclipse-temurin-21`, `eclipse-temurin:21-jre-jammy`, `node:22-alpine`, `nginx:1.27-alpine`.
- **Problem:** Tags can move to new patch builds. This is usually desirable for security patches but reduces reproducibility and supply-chain certainty.
- **Recommended fix:** Decide on a patch policy. For maximum reproducibility, pin digests and use an automated updater; otherwise document that tags are intentionally floating within a minor line.
- **Required before deployment:** No.

#### K-05 — No Docker `HEALTHCHECK` in either image

- **Severity:** Low
- **File:** `backend/Dockerfile`; `frontend/Dockerfile`
- **Existing implementation:** No `HEALTHCHECK` instruction. Render uses `healthCheckPath: /actuator/health` for the backend; nginx serves the frontend.
- **Problem:** `docker run`/Docker Compose have no built-in health signal. `docker-compose.yml` starts the frontend after the backend container starts, not after it is healthy.
- **Recommended fix:** Add a backend `HEALTHCHECK` using `curl`/`wget` against `/actuator/health` (install a small client or use a Java-based check), and an nginx health check. In Compose, use `depends_on: condition: service_healthy` for the frontend.
- **Required before deployment:** No — recommended for local/Compose reliability.

#### K-06 — nginx frontend has no security headers

- **Severity:** Medium (Docker frontend path only)
- **File:** `frontend/nginx.conf:1-21`
- **Existing implementation:** SPA fallback, asset caching, and gzip; no security headers.
- **Problem:** Same impact as S-02: no CSP/frame/MIME/referrer protections.
- **Recommended fix:** Add the headers described in S-02 to the nginx `server` block; mirror them in the Render Static Site `headers` block.
- **Required before deployment:** No for Render Static Site; recommended if the Docker frontend is used.

#### K-07 — Docker image builds were not executed

- **Severity:** High (evidence gap)
- **File:** `backend/Dockerfile`; `frontend/Dockerfile`
- **Existing implementation:** Dockerfiles are present and source-reviewed.
- **Problem:** No Docker engine was available in this environment. The backend image build, frontend image build, non-root runtime, and nginx behavior are **unverified**. A Dockerfile syntax or base-image issue would not be caught by the Maven/npm builds alone.
- **Recommended fix:** Build both images in CI (`docker build`) on every change, run the backend container against a disposable PostgreSQL, and smoke-test the frontend container. Record the image digests in the deployment record.
- **Required before deployment:** **Yes** if Docker images are used; for Render Static Site + Docker backend, at least the backend image must be built and smoke-tested in CI.

#### K-08 — Compose frontend starts before the backend is healthy

- **Severity:** Low
- **File:** `docker-compose.yml:46-48`
- **Existing implementation:** `frontend` has `depends_on: - backend`, which waits for container start, not health.
- **Problem:** The frontend container may start while the backend is still migrating/starting; the UI can show API errors until the backend is ready. This is a local development annoyance, not a production issue.
- **Recommended fix:** Add a backend health check and use `depends_on: backend: condition: service_healthy`; keep the frontend retry-friendly.
- **Required before deployment:** No.

#### K-09 — JVM memory settings may be tight on the 512 MB free plan

- **Severity:** Low (free plan only)
- **File:** `backend/Dockerfile:28`
- **Existing implementation:** `-XX:MaxRAMPercentage=75.0` on a 512 MB free web service allows roughly 384 MB of Java heap, plus metaspace, code cache, threads, and native memory.
- **Problem:** A Spring Boot application with Hikari, Hibernate, and Flyway may approach the 512 MB container limit under load, causing OOM kills or restarts. This was not measured.
- **Recommended fix:** Measure RSS on the target plan; if needed, lower `MaxRAMPercentage` (for example 60–65%), set `-XX:MaxMetaspaceSize`, and/or use a paid 1 GB+ plan. Do not guess — load-test the actual image.
- **Required before deployment:** No if using a paid plan with sufficient memory; verify before relying on the free plan.

### Docker conclusion

The backend image design is production-shaped: multi-stage, non-root, Java 21 JRE, Render-compatible port handling. The frontend image is a reasonable alternative but has a build-context risk without `.dockerignore`. The largest gap is evidence: **no image was built in this audit**. Add Docker builds to CI before using the Docker path for production.

---

## 10. Render Configuration Audit

### Current Blueprint

`render.yaml` currently declares:

- One Render PostgreSQL database `seatlock-db`, `databaseName: seatlock`, `user: seatlock`, `plan: free`.
- One Docker web service `seatlock-api`, `env: docker`, `dockerfilePath: ./backend/Dockerfile`, `dockerContext: ./backend`, `plan: free`, `healthCheckPath: /actuator/health`.
- Environment variables: `SPRING_PROFILES_ACTIVE=prod`; `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USERNAME`, `DB_PASSWORD` from the database; generated `JWT_SECRET`; `JWT_ISSUER`, `JWT_ACCESS_TOKEN_TTL`; hardcoded `CORS_ALLOWED_ORIGINS=https://seatlock.vercel.app`; `HOLD_TTL_SECONDS=120`; `HOLD_EXPIRY_SWEEP_MS=5000`.
- No frontend service, no static site, no SPA rewrite, no custom domain, no region, no pinned PostgreSQL version.

### Schema validation evidence

Render publishes a JSON schema for `render.yaml` at `https://render.com/schema/render.yaml.json`. On 2026-12-04, the downloaded schema was used with Python `jsonschema` (Draft 7).

**Current `render.yaml`: FAILED.**

Representative errors:

- `services/0`: `'ipAllowList' is a required property`
- `services/0`: `'dockerContext', 'dockerfilePath', 'env', 'envVars', 'healthCheckPath' were unexpected`
- `services/0`: `'runtime' is a required property`

The root cause is that the current schema expects `runtime: docker`, not the legacy `env: docker`. Because `env` is not recognized, the validator falls through to other service shapes and reports unrelated missing fields.

**Corrected variants: PASSED.**

- Changing `env: docker` to `runtime: docker` and keeping the existing Docker paths: **PASS**.
- Adding a `runtime: static` frontend service with `rootDir: frontend`, `buildCommand`, `staticPublishPath`, `envVars`, and `routes`: **PASS**.
- Adding production-shaped plans, `postgresMajorVersion`, and `maxShutdownDelaySeconds`: **PASS**.

The full proposed Blueprint is shown at the end of this section. It is **not applied**; it is the validated target for the required fix.

### Render findings

#### R-01 — Blueprint uses obsolete `env: docker`

- **Severity:** **Critical**
- **File:** `render.yaml:13`
- **Existing implementation:** `env: docker` with `dockerfilePath: ./backend/Dockerfile` and `dockerContext: ./backend`.
- **Problem:** Render’s current Blueprint schema requires `runtime: docker`. The current file fails schema validation, which explains the prior “Render Blueprint error.” Deployment cannot be created from this Blueprint as-is.
- **Recommended fix:** Replace `env: docker` with `runtime: docker`. Optionally simplify to `rootDir: backend`, `dockerfilePath: ./Dockerfile`, `dockerContext: .`. Validate the file against Render’s schema before pushing.
- **Required before deployment:** **Yes.**

#### R-02 — No frontend Static Site in the Blueprint

- **Severity:** **Critical** (target architecture incomplete)
- **File:** `render.yaml:10-52`
- **Existing implementation:** Only the backend web service and PostgreSQL database are declared. The frontend is documented for Vercel, with a Docker/nginx alternative.
- **Problem:** The target architecture is “React frontend → Render Static Site.” With the current Blueprint, there is no Render frontend to deploy, no static build configuration, no SPA rewrite, and no place to set `VITE_API_BASE_URL`. The deployment cannot match the target architecture.
- **Recommended fix:** Add a `type: web`, `runtime: static` service with `rootDir: frontend`, `buildCommand: npm ci && npm run build`, `staticPublishPath: ./dist`, a `VITE_API_BASE_URL` env var, and a `/*` → `/index.html` rewrite. See the proposed Blueprint below.
- **Required before deployment:** **Yes.**

#### R-03 — CORS is hardcoded to a Vercel origin

- **Severity:** **High**
- **File:** `render.yaml:47-48`
- **Existing implementation:** `CORS_ALLOWED_ORIGINS` is a literal `https://seatlock.vercel.app`.
- **Problem:** A Render Static Site will have an `onrender.com` origin (or a custom domain), not the Vercel origin. The browser will block API requests with CORS errors. The exact origin matters: scheme, host, and port must match; a trailing slash will not match.
- **Recommended fix:** Set `CORS_ALLOWED_ORIGINS` to the exact deployed frontend origin, for example `https://seatlock-web.onrender.com` (no trailing slash), or use `sync: false` and set it in the Render Dashboard after the frontend URL is known. If both Vercel and Render frontends are kept, use a comma-separated list of both exact origins.
- **Required before deployment:** **Yes.**

#### R-04 — No `VITE_API_BASE_URL` for the Render frontend

- **Severity:** **High**
- **File:** `render.yaml` (no static service); `frontend/src/services/api.ts:8`; `frontend/src/components/SiteFooter.tsx:7`
- **Existing implementation:** The frontend reads `VITE_API_BASE_URL` at build time and falls back to `http://localhost:8080/api/v1`. The Blueprint has no frontend and therefore no build-time API URL.
- **Problem:** A deployed static site built without this variable will call the visitor’s localhost. The build succeeds, so the failure is silent until runtime.
- **Recommended fix:** Add a static-site env var `VITE_API_BASE_URL=https://<backend-host>/api/v1` (or `sync: false` and set it in the dashboard). Redeploy the frontend after any backend URL change. Make the build fail fast if the variable is missing in production (see F-01).
- **Required before deployment:** **Yes.**

#### R-05 — Both services use free plans that Render says are not for production

- **Severity:** **Critical for production**
- **File:** `render.yaml:8` (database), `render.yaml:16` (web service)
- **Existing implementation:** `plan: free` for both.
- **Problem:** Render’s current free-tier documentation:
  - Free web services **spin down after 15 minutes without inbound traffic** and take about **one minute** to wake; the local filesystem is ephemeral.
  - Free PostgreSQL databases **expire 30 days after creation**, have **1 GB** storage, **no backups**, **no managed connection pooling**, and may be restarted/maintenance-windowed at any time.
  - Free instances are explicitly described as “not for production applications.”
  The application is stateless, so ephemeral filesystem is acceptable, but database expiry and spin-down are not production-grade.
- **Recommended fix:** For production, use paid plans. Current Render pricing (2026-12-04) lists `0.5c-512mb` web at $7/month and `0.1c-256mb` PostgreSQL at $6/month, with larger plans available. Choose based on measured memory/CPU and database size. If the deployment is intentionally a demo, document the 30-day expiry and cold-start behavior, and do not call it production.
- **Required before deployment:** **Yes** for production. No only for an explicitly temporary demo with accepted limits.

#### R-06 — No SPA rewrite for the static site

- **Severity:** **High**
- **File:** `render.yaml` (no static service); `frontend/vercel.json:5-7`; `frontend/nginx.conf:7-10`
- **Existing implementation:** Vercel and nginx have SPA fallbacks; Render has none because there is no static service.
- **Problem:** Direct navigation or refresh on `/events`, `/login`, `/account`, etc. returns a 404 on a static host without a rewrite.
- **Recommended fix:** Add `routes: [{ type: rewrite, source: "/*", destination: "/index.html" }]` to the static service. Verify with direct URL visits and hard refreshes.
- **Required before deployment:** **Yes.**

#### R-07 — PostgreSQL major version is not pinned

- **Severity:** Medium
- **File:** `render.yaml:4-8`
- **Existing implementation:** No `postgresMajorVersion`.
- **Problem:** Render may create the database on a version different from the tested one. Flyway’s verified ceiling is 18; local 19 passed with a warning. Version drift complicates support and migrations.
- **Recommended fix:** Pin `postgresMajorVersion: "18"` (or the explicitly tested version) and re-run the fresh-schema test against it.
- **Required before deployment:** **Yes** — recommended.

#### R-08 — No region is specified

- **Severity:** Low
- **File:** `render.yaml`
- **Existing implementation:** No `region` for the web service or database.
- **Problem:** The default region may be far from users and, more importantly, the web service and database may not be co-located, adding latency to every query.
- **Recommended fix:** Set the same `region` (for example `oregon`, `ohio`, `virginia`, `frankfurt`, or `singapore`) for both the database and the web service, chosen for the user base.
- **Required before deployment:** No — recommended.

#### R-09 — No security headers on the static site

- **Severity:** Medium
- **File:** `render.yaml` (no static service)
- **Existing implementation:** No static `headers` block.
- **Problem:** The frontend has no CSP/frame/MIME/referrer protections (see S-02).
- **Recommended fix:** Add a `headers` block to the static service; mirror the headers in nginx for the Docker path.
- **Required before deployment:** No — strongly recommended.

#### R-10 — No Node version pin for the static build

- **Severity:** Low
- **File:** `render.yaml` (no static service); `frontend/package.json`
- **Existing implementation:** Render’s default Node (24.22.1 as of 2026-12-04) would be used; no `NODE_VERSION`, `.node-version`, or `engines.node`.
- **Problem:** Builds are not reproducible and may break when Render changes its default.
- **Recommended fix:** Pin a Node version in the repo (`engines.node` or `.node-version`) or set `NODE_VERSION` in the static service env. Test with that version.
- **Required before deployment:** No — recommended.

#### R-11 — No build filters; every push can rebuild both services

- **Severity:** Low
- **File:** `render.yaml`
- **Existing implementation:** No `buildFilter` or `autoDeployTrigger`.
- **Problem:** A frontend-only change can trigger a backend rebuild/deploy (and vice versa), wasting build minutes and increasing risk. On free plans, build minutes are limited.
- **Recommended fix:** Add `buildFilter.paths` for `backend/**` and `frontend/**` (plus shared docs/config as needed), or use separate deploy triggers. Keep `render.yaml` changes triggering both.
- **Required before deployment:** No — optimization.

#### R-12 — No `preDeployCommand`; migrations run at startup

- **Severity:** Low
- **File:** `render.yaml`
- **Existing implementation:** Flyway runs at Spring Boot startup; no pre-deploy migration step.
- **Problem:** Migration time is coupled to instance startup/health-check time; a long migration can delay or fail a deploy. See D-05.
- **Recommended fix:** For production, run migrations in a `preDeployCommand` using a dedicated migration entry point or Flyway CLI; keep startup validation. If staying with startup migration, document the timeout and rollback behavior.
- **Required before deployment:** No for a single-instance demo; recommended for zero-downtime production.

#### R-13 — No monitoring, alerting, or log drain configuration

- **Severity:** Medium (operational)
- **File:** Repository (no monitoring config); Render dashboard
- **Existing implementation:** Render provides service logs and metrics in the dashboard, but the repository defines no alerts, log drain, uptime check, or error tracking.
- **Problem:** Database expiry, failed migrations, 5xx spikes, and spin-down/cold-start problems may go unnoticed. A production deployment needs an external signal, not just logs someone remembers to read.
- **Recommended fix:** Add Render alerts (deploy failed, service unhealthy, high 5xx/latency), an external uptime check for `/actuator/health` and the frontend, and a log drain/Sentry integration if available. Document who receives alerts.
- **Required before deployment:** No — recommended before production.

#### R-14 — Deployment documentation still targets Vercel

- **Severity:** Low
- **File:** `docs/DEPLOYMENT.md:5-7,28-41`; `README.md:620-629`
- **Existing implementation:** The documented topology says Vercel frontend; `VITE_API_BASE_URL` example is `https://seatlock-api.onrender.com/api/v1`; `CORS_ALLOWED_ORIGINS` example is `https://seatlock.vercel.app`.
- **Problem:** The documentation does not describe the Render Static Site target, the Blueprint schema fix, the frontend rewrite, or the exact CORS/API URL update sequence. Operators following it will repeat the current mismatch.
- **Recommended fix:** After the fixes are approved and applied, update `docs/DEPLOYMENT.md` and `README.md` to the Render Static Site topology, with the exact env vars and verification steps. Record the real URLs after deployment.
- **Required before deployment:** No — but required for a maintainable deployment.

#### R-15 — No custom domain or TLS policy

- **Severity:** Low (optional)
- **File:** `render.yaml`
- **Existing implementation:** No `domain`/`domains`; the app would use `onrender.com` hostnames.
- **Problem:** `onrender.com` is fine for a demo, but a production product usually wants a branded domain and a documented TLS/HSTS policy.
- **Recommended fix:** Add custom domains in Render after the default URLs are verified; update CORS and `VITE_API_BASE_URL` to the custom origins; add HSTS after HTTPS-only is confirmed.
- **Required before deployment:** No.

### Render documentation verified on 2026-12-04

| Topic | Verified statement |
| --- | --- |
| Blueprint runtime | Docker services use `runtime: docker`; static sites use `runtime: static`. |
| Static sites | Free to deploy; support SPA redirects/rewrites and custom response headers. |
| Free web service | Spins down after 15 minutes without inbound traffic; ~1 minute to wake; ephemeral filesystem; 750 instance hours/month per workspace. |
| Free PostgreSQL | 30-day expiry; 14-day grace to upgrade; 1 GB storage; 256 MB RAM; 100 connections; no backups; no managed connection pooling; one free DB per workspace; may be restarted/maintenance-windowed. |
| Free tier guidance | “Do not use them for production applications.” |
| Node default | 24.22.1 for services created after 2026-10-21. |
| Connection pooling | Not available for free databases; paid databases can enable PgBouncer. |

These statements are from Render’s live documentation on the audit date. Recheck them before purchase/deployment because plans and limits can change.

---

### Proposed Blueprint (validated, not applied)

The following `render.yaml` shape was validated against Render’s official schema on 2026-12-04 and **passed**. It is a proposal for the required fix, not a change made by this audit. Plans, region, and PostgreSQL version are examples; adjust them to the chosen production budget and region.

```yaml
databases:
  - name: seatlock-db
    databaseName: seatlock
    user: seatlock
    plan: 0.1c-256mb          # paid plan; free expires after 30 days
    postgresMajorVersion: "18"
    region: oregon

services:
  - type: web
    name: seatlock-api
    runtime: docker           # current schema; replaces env: docker
    rootDir: backend
    dockerfilePath: ./Dockerfile
    dockerContext: .
    plan: 0.5c-512mb          # paid plan; free spins down after 15 minutes
    region: oregon
    healthCheckPath: /actuator/health
    maxShutdownDelaySeconds: 30
    envVars:
      - key: SPRING_PROFILES_ACTIVE
        value: prod
      - key: DB_HOST
        fromDatabase:
          name: seatlock-db
          property: host
      - key: DB_PORT
        fromDatabase:
          name: seatlock-db
          property: port
      - key: DB_NAME
        fromDatabase:
          name: seatlock-db
          property: database
      - key: DB_USERNAME
        fromDatabase:
          name: seatlock-db
          property: user
      - key: DB_PASSWORD
        fromDatabase:
          name: seatlock-db
          property: password
      - key: JWT_SECRET
        generateValue: true
      - key: JWT_ISSUER
        value: seatlock-api
      - key: JWT_ACCESS_TOKEN_TTL
        value: PT2H
      - key: CORS_ALLOWED_ORIGINS
        sync: false            # set to the exact frontend origin in the dashboard
      - key: HOLD_TTL_SECONDS
        value: "120"
      - key: HOLD_EXPIRY_SWEEP_MS
        value: "5000"

  - type: web
    name: seatlock-web
    runtime: static
    rootDir: frontend
    buildCommand: npm ci && npm run build
    staticPublishPath: ./dist
    envVars:
      - key: VITE_API_BASE_URL
        sync: false            # set to https://<backend-host>/api/v1
    routes:
      - type: rewrite
        source: /*
        destination: /index.html
    headers:
      - path: /*
        name: X-Content-Type-Options
        value: nosniff
      - path: /*
        name: X-Frame-Options
        value: DENY
      - path: /*
        name: Referrer-Policy
        value: strict-origin-when-cross-origin
      - path: /*
        name: Permissions-Policy
        value: camera=(), microphone=(), geolocation=()
```

Notes:

- `sync: false` makes Render prompt for the value during Blueprint creation and stops future Blueprint syncs from overwriting it. Set `CORS_ALLOWED_ORIGINS` to the exact frontend origin (no trailing slash) and `VITE_API_BASE_URL` to `https://<backend-host>/api/v1`.
- If the frontend and backend are created in the same Blueprint, the frontend build may run before the backend URL is known. Enter the expected backend URL, or deploy the backend first, then the frontend, then set CORS and redeploy the backend. See Section 16 for the exact sequence.
- The static `headers` block intentionally omits CSP. Add a CSP after confirming the API origin and any inline-style requirements; a broken CSP will break the SPA.
- `postgresMajorVersion: "18"` matches `docker-compose.yml` and Flyway’s verified ceiling. If the workspace requires 19, test the full startup and migration path on 19 first.
- The paid plans shown are examples from Render’s pricing page on 2026-12-04. Recheck current pricing and capacity before purchasing.

### Render configuration conclusion

The current Blueprint is not deployable under Render’s current schema and does not describe the target architecture. The fix is a focused configuration change: `runtime: docker`, add the static site, add the SPA rewrite, set the API URL, set the exact CORS origin, pin PostgreSQL, and choose production plans. The proposed Blueprint above is schema-valid and is the basis for Section 16.

---

## 11. Missing Features and Configurations

The following items are absent from the repository or from the current deployment configuration. They are listed with the same severity/file/problem/fix/required fields as the audit findings.

| ID | Severity | File / area | Existing implementation | Problem | Recommended fix | Required before deployment |
| --- | --- | --- | --- | --- | --- | --- |
| M-01 | **Critical** | `render.yaml` | No frontend service. | Target architecture cannot be deployed. | Add a `runtime: static` service (see Section 10). | **Yes.** |
| M-02 | **High** | `render.yaml`; `frontend/src/services/api.ts:8` | No `VITE_API_BASE_URL` for Render; localhost fallback. | Deployed frontend calls localhost. | Set the build-time API URL; fail build if missing. | **Yes.** |
| M-03 | **High** | `render.yaml:47-48` | CORS hardcoded to Vercel. | Render frontend blocked by CORS. | Set the exact Render frontend origin. | **Yes.** |
| M-04 | **High** | `render.yaml`; `frontend/vercel.json`; `frontend/nginx.conf` | SPA fallback only for Vercel/nginx. | Deep links 404 on Render Static Site. | Add `/*` → `/index.html` rewrite. | **Yes.** |
| M-05 | **Critical for production** | `render.yaml:8,16` | Free web + free PostgreSQL. | Spin-down, 30-day DB expiry, no backups. | Use paid plans or explicitly accept demo-only limits. | **Yes** for production. |
| M-06 | Medium | `render.yaml:4-8` | No `postgresMajorVersion`. | Version drift; Flyway tested to 18. | Pin a tested major version. | **Yes** recommended. |
| M-07 | Low | `frontend/package.json`; `frontend/Dockerfile:3`; `render.yaml` | No Node pin. | Non-reproducible builds. | Add `engines.node`/`.node-version`/`NODE_VERSION`. | No. |
| M-08 | Medium | `frontend/nginx.conf`; `render.yaml` | No CSP/security headers. | XSS/framing/MIME risk; token in sessionStorage. | Add headers; add CSP after testing. | No — strongly recommended. |
| M-09 | Medium | Backend auth; Render edge | No rate limiting/lockout. | Brute force/credential stuffing. | Add Bucket4j or edge/WAF rate limits. | No — recommended. |
| M-10 | Low | `JwtService`; frontend auth | No refresh rotation/revocation. | Stolen token valid up to 2h; role changes delayed. | Short TTL + refresh/revocation. | No. |
| M-11 | **High** | `AuthService`; `V7__seed_demo_catalog.sql` | Registration always `USER`; seeded organizer unusable. | No supported organizer/admin bootstrap. | Document/test a secure bootstrap; remove default credentials. | **Yes** for production ops. |
| M-12 | **High** | `V7__seed_demo_catalog.sql` | Demo events/organizer seeded in every environment. | Production data pollution; broken demo login. | Remove via forward migration or make profile-specific; decide explicitly. | **Yes** — decision/test. |
| M-13 | Medium | `backend/Dockerfile`; `frontend/Dockerfile` | No `.dockerignore` files. | Build context bloat; host `node_modules`/`.env.local` risk. | Add `.dockerignore` to both. | No for Render Static Site; **Yes** if Docker frontend. |
| M-14 | **High** | Repository/CI | No CI pipeline. | Integration/Docker/build checks are manual. | Add CI: Maven tests, Testcontainers, frontend build/lint, Docker build, schema validation. | **Yes** for production confidence. |
| M-15 | **High** | `docs/DEPLOYMENT.md`; `render.yaml` | No backup job/restore test; free DB has no backups. | Unrecoverable data loss risk. | Paid backups/PITR + `pg_dump` + tested restore. | **Yes** for production. |
| M-16 | Medium | Repository/Render dashboard | No alerts/log drain/uptime check. | Failures may go unnoticed. | Add Render alerts, uptime checks, log drain/Sentry. | No — recommended. |
| M-17 | Low | `render.yaml` | No custom domain. | `onrender.com` only. | Add custom domains after default URLs pass; update CORS/API URL. | No. |
| M-18 | Low/Medium | `backend/src/main/java/com/seatlock/auth/` | No password reset/email verification. | No account recovery; unverified emails. | Product decision; add flows or document limitation. | No for demo; recommended for production. |
| M-19 | Low | `V5__create_idempotency_keys.sql` | No key retention/cleanup. | Table grows forever; free DB storage pressure. | Scheduled cleanup/retention. | No. |
| M-20 | Medium | `EventService.listEvents` | In-memory filtering + 6 queries/event; unbounded `size`. | Scale/DoS risk. | DB pagination/filtering + max page size. | No for demo; before scale. |
| M-21 | Low | `docs/` | No deployment record with real URLs/versions/digests. | No auditable deployment history. | Record frontend/backend/health/Swagger URLs, commit, image digests, DB version, date, operator. | No — recommended. |
| M-22 | Low | `docs/DEPLOYMENT.md`; `README.md` | Docs still target Vercel; no Render Static Site steps. | Operators repeat the mismatch. | Update after fixes; include the exact sequence. | No — required for maintainability. |
| M-23 | Low | Repository/CI | No dependency/secret scanning. | Vulnerable deps/secrets can slip through. | Add Dependabot/Renovate, `npm audit`, OWASP Dependency-Check, secret scanning. | No — recommended. |
| M-24 | Low | Repository root | No `LICENSE`. | Distribution/legal ambiguity. | Add a license before distributing. | No. |

### Minimum set that must exist before a production deployment

1. A valid Render Blueprint with the backend, static frontend, and managed PostgreSQL.
2. Exact production CORS origin and build-time API URL.
3. SPA rewrite on the static site.
4. Production plans (or an explicit, documented demo-only exception).
5. Pinned PostgreSQL major version.
6. A supported organizer/admin bootstrap path.
7. A decision on demo seed data and a working organizer login path.
8. A backup/restore plan.
9. A CI run of the integration/concurrency suite and Docker build.
10. A real staging deployment verified with Section 17.

---

## 12. Required Fixes

These are the fixes that must be approved and applied before a production deployment. They are intentionally minimal and preserve the existing API, business logic, and UI.

| ID | Severity | File | Exact change | Why it is required | Blocks deployment? |
| --- | --- | --- | --- | --- | --- |
| RF-01 | **Critical** | `render.yaml:13` | Replace `env: docker` with `runtime: docker`. Optionally use `rootDir: backend`, `dockerfilePath: ./Dockerfile`, `dockerContext: .`. | The current file fails Render’s schema; no Blueprint can be created. | **Yes** |
| RF-02 | **Critical** | `render.yaml` | Add the `seatlock-web` static service: `runtime: static`, `rootDir: frontend`, `buildCommand: npm ci && npm run build`, `staticPublishPath: ./dist`, `VITE_API_BASE_URL`, and `routes: [{type: rewrite, source: "/*", destination: "/index.html"}]`. | Target architecture and SPA routing require a Render frontend. | **Yes** |
| RF-03 | **High** | `render.yaml`; `frontend/src/services/api.ts:8`; `frontend/src/components/SiteFooter.tsx:7` | Set `VITE_API_BASE_URL=https://<backend-host>/api/v1` in the static site build env; make production builds fail if it is missing. | Without it, the deployed frontend calls localhost. | **Yes** |
| RF-04 | **High** | `render.yaml:47-48` | Set `CORS_ALLOWED_ORIGINS` to the exact Render frontend origin (no trailing slash), or use `sync: false` and set it in the dashboard. | The hardcoded Vercel origin blocks the Render frontend. | **Yes** |
| RF-05 | **Critical for production** | `render.yaml:8,16` | Change both `plan: free` values to paid plans (for example `0.5c-512mb` web and `0.1c-256mb` or larger database), or explicitly document a demo-only exception. | Free web services spin down; free databases expire after 30 days and have no backups. | **Yes** for production |
| RF-06 | Medium | `render.yaml:4-8` | Add `postgresMajorVersion: "18"` (or the tested version). | Avoid version drift; Flyway’s verified ceiling is 18. | **Yes** recommended |
| RF-07 | **High** | `V7__seed_demo_catalog.sql`; `AuthService.java:46-50` | Decide demo-data policy. Add a forward-only V8 if removing it; replace the invalid 61-char hash if keeping it; document/test a secure organizer/admin bootstrap. | Fresh production DB currently has an unusable organizer and demo data. | **Yes** — decision/test |
| RF-08 | **High** | CI configuration | Add CI that runs `./mvnw clean test` with Docker/Testcontainers, `npm ci && npm run build && npm run lint`, both `docker build`s, and `render.yaml` schema validation. | The 13 integration tests and Docker builds are currently unverified. | **Yes** for production confidence |
| RF-09 | **High** | `docs/DEPLOYMENT.md`; operations | Enable paid backups/PITR; add a scheduled `pg_dump`/logical export; perform and record a restore into a separate database. | Free DB has no backups; an untested backup is not recovery. | **Yes** for production |
| RF-10 | Low | `docs/DEPLOYMENT.md`; `README.md` | Update the topology to Render Static Site, include the exact deployment sequence, and record the real URLs after verification. | Prevents repeating the Vercel/Render mismatch. | No — required for maintainability |
| RF-11 | Medium | `frontend/nginx.conf`; `render.yaml` | Add security headers (nosniff, frame deny, referrer policy, permissions policy; CSP after testing). | Reduces XSS/framing/MIME impact; token is in sessionStorage. | No — strongly recommended |
| RF-12 | Medium | `backend/.dockerignore`; `frontend/.dockerignore` | Add `.dockerignore` files; keep the Docker build context clean. | Prevents host `node_modules`/`.env.local` from affecting builds. | No for Static Site; **Yes** if Docker frontend |
| RF-13 | Low/Medium | `BookingService.java:129,153-154` | Align expiry predicate with `<=`; catch/re-read duplicate idempotency-key insert. | Edge-case correctness under exact expiry and concurrent different-hold retries. | No — recommended before production |
| RF-14 | **High** | Deployment process | Deploy to a real Render staging environment and execute Section 17 against public URLs. | No public URL has ever been verified; local checks cannot prove Render behavior. | **Yes** |
| RF-15 | Low | `frontend/package.json`; `frontend/Dockerfile:3`; `render.yaml` | Pin Node 22/24 consistently. | Reproducible frontend builds. | No |

### Deployment gate

Do not call the deployment complete until all of the following are true:

- [ ] `render.yaml` passes Render’s official schema validation.
- [ ] The Blueprint creates the backend, static frontend, and PostgreSQL database successfully.
- [ ] Backend health is `UP` on the public URL.
- [ ] Frontend root and deep links load on the public URL.
- [ ] Browser requests from the frontend to the backend succeed with no CORS errors.
- [ ] Registration/login work from the deployed frontend.
- [ ] An organizer can be bootstrapped and can create an event.
- [ ] Hold → confirm → cancel works; idempotent retry returns the same booking.
- [ ] Expiry restores availability and confirmation returns `409`.
- [ ] Cross-user access returns `403`; unauthenticated access returns `401`.
- [ ] Admin reconciliation returns `mismatch: false`.
- [ ] Flyway history shows V1–V7 (and any later migrations) successful.
- [ ] Backups are configured and a restore has been tested.
- [ ] The real URLs, commit, image digests, database version, and date are recorded.

---

## 13. Recommended Improvements

These are not deployment blockers but materially improve production quality. They can be scheduled after the first verified deployment.

| Priority | Area | Recommendation | Benefit |
| --- | --- | --- | --- |
| P1 | Auth abuse | Add rate limiting/lockout for login and registration (S-04). | Reduces credential stuffing and brute force. |
| P1 | API exposure | Disable or protect Swagger/OpenAPI in production (S-03); remove public `/actuator/info` (S-08). | Smaller attack surface. |
| P1 | Frontend security | Add CSP and security headers (S-02/F-04); consider moving the JWT out of `sessionStorage` (S-01). | Reduces XSS impact. |
| P1 | Organizer bootstrap | Add a documented, tested promotion runbook or protected admin flow (B-08). | Makes the product operable on a fresh production DB. |
| P1 | Demo data | Remove or profile-gate V7 demo data; replace the invalid hash (D-03). | Clean production data and a working demo path. |
| P2 | Test automation | Run Testcontainers in CI; add Playwright E2E; add the concurrency/idempotency edge tests (C-01, C-02, C-04, C-05). | Prevents regressions. |
| P2 | Docker | Add `.dockerignore`; build both images in CI; add health checks (K-01, K-02, K-05, K-07). | Reproducible, testable images. |
| P2 | Database ops | Paid backups/PITR; scheduled `pg_dump`; tested restore; idempotency-key cleanup (D-04, D-06). | Recoverability and controlled growth. |
| P2 | Observability | Render alerts, uptime checks, log drain/Sentry, deploy notifications (R-13). | Faster incident detection. |
| P2 | Scale | Move event filtering/pagination into SQL; add `@Max` page size; aggregate inventory queries (B-05/M-20). | Predictable performance as the catalog grows. |
| P3 | Token lifecycle | Refresh-token rotation/revocation or a `jti` denylist (S-07/M-10). | Shorter stolen-token window; immediate role changes. |
| P3 | Build hygiene | Pin Node and base-image versions; add build filters (R-10, R-11, K-03, K-04). | Reproducible, efficient builds. |
| P3 | Product | Password reset/email verification (S-12/M-18); custom domain (R-15); code splitting (F-07). | Production UX and performance. |
| P3 | Supply chain | Dependabot/Renovate, `npm audit`, OWASP Dependency-Check, secret scanning (S-10/M-23). | Earlier vulnerability detection. |
| P3 | Documentation | Update deployment docs and keep a deployment record (R-14/M-21/M-22). | Maintainable operations. |

---

## 14. Test Results

### Environment

| Item | Value |
| --- | --- |
| OS | Windows 11 |
| Repository commit | `fdaa336a9ddde43921d8df6999fa6f119eb6aa4d` |
| JDK | 21.0.11 (Oracle JDK, used explicitly via `JAVA_HOME`) |
| Maven | 3.10.2 via `backend/mvnw` |
| Node | 24.14.1 |
| npm | 11.11.0 |
| Local PostgreSQL | 19.0 at `127.0.0.1:55432` |
| Docker | **Unavailable** |
| Live Render account | **Unavailable** |
| Default `java` on PATH | Version 26; not used for the build |

### Commands and results

| # | Command / check | Result | Evidence |
| --- | --- | --- | --- |
| 1 | `backend/./mvnw clean test` | **BUILD SUCCESS**; 18 tests run, 5 passed, 13 skipped, 0 failed | Surefire reports |
| 2 | `backend/./mvnw -DskipTests package` | **BUILD SUCCESS**; `target/seatlock-api-0.0.1-SNAPSHOT.jar` (66,635,873 bytes) | Build output / file |
| 3 | `frontend/npm ci` | Completed; **0 vulnerabilities reported** | npm output |
| 4 | `frontend/npm run build` | **Passed**; 1,850 modules; `dist/` produced; JS 502.80 kB (149.55 kB gzip) | Build output |
| 5 | `frontend/npm run lint` | **5 warnings, 0 errors** | oxlint output |
| 6 | Fresh DB `seatlock_audit` + `prod` profile startup | **Passed**; Flyway V1–V7, Hibernate validate, health `UP` | Backend logs / psql |
| 7 | Live last-seat concurrency (100 requests, capacity 1) | **1 × 201, 99 × 409, 0 × 5xx** | Temporary Node audit script |
| 8 | Live idempotent confirmation (20 concurrent, same key) | **20 × 201, 1 unique booking** | Temporary Node audit script |
| 9 | Live expiry/cancel/ownership/reconciliation checks | **All passed** | Temporary Node audit script |
| 10 | Seeded organizer login | **401**; BCrypt warning | Live API call / logs |
| 11 | `render.yaml` schema validation (current) | **FAILED** | Official Render schema |
| 12 | Proposed `render.yaml` schema validation | **PASSED** | Official Render schema |
| 13 | Docker image builds | **Not run** | Docker unavailable |
| 14 | Testcontainers integration suite | **Skipped (13 tests)** | Surefire reports |
| 15 | k6 load tests | **Not run** | k6 not executed |
| 16 | Live Render deployment / public URLs | **Not run / none exist** | No Render account |

### Automated test breakdown

| Test class | Run | Passed | Failed | Skipped | Notes |
| --- | --- | --- | --- | --- | --- |
| `com.seatlock.security.JwtServiceTest` | 5 | 5 | 0 | 0 | Includes expired-token rejection |
| `com.seatlock.SeatLockApiIntegrationTest` | 7 | 0 | 0 | 7 | `@Testcontainers(disabledWithoutDocker = true)` |
| `com.seatlock.InventoryConcurrencyIntegrationTest` | 6 | 0 | 0 | 6 | `@Testcontainers(disabledWithoutDocker = true)` |
| **Total** | **18** | **5** | **0** | **13** | |

The 13 skipped tests are **not** claimed as passed. They compile, but their runtime behavior was not exercised in this environment.

### Fresh-database verification

A new database was created on the local PostgreSQL 19 instance and the packaged backend was started with the `prod` profile.

| Check | Observed |
| --- | --- |
| Flyway schema history | V1–V7, all `success = true` |
| Tables | `bookings`, `events`, `flyway_schema_history`, `holds`, `idempotency_keys`, `users` |
| View | `event_inventory` present |
| Hibernate schema validation | Passed (`ddl-auto: validate`) |
| Health | `{"groups":["liveness","readiness"],"status":"UP"}` |
| Seed events | 6 |
| Inventory rows | 6 |
| Flyway warning | PostgreSQL 19 is newer than Flyway’s verified 18; migration still passed |

### Live concurrency and idempotency verification

| Check | Observed | Verdict |
| --- | --- | --- |
| 100 concurrent holds, capacity 1 | 1 success, 99 conflicts, 0 server errors | Pass |
| 20 concurrent confirms, one key | 20 successes, one unique booking ID | Pass |
| Inventory after confirm | available 0, active holds 0, confirmed 1 | Pass |
| Cancel booking | available 1, active holds 0, confirmed 0 | Pass |
| Expired hold | available 1, confirm 409, sweeper `EXPIRED` | Pass |
| Cross-user confirm/cancel | 403 / 403 | Pass |
| Delete event with booking history | 409 | Pass |
| Admin reconciliation | 200, `mismatch: false` | Pass |
| Row counts | 1 booking, 3 holds for the audit event | Pass |

The temporary script used direct SQL only for test setup (promoting users to `ORGANIZER`/`ADMIN`, forcing a hold expiry) and verification (row counts). It was not added to the repository. The repository’s k6 scripts remain the closest committed load-test tooling, but they were not run.

### Render schema validation

| File | Result | Details |
| --- | --- | --- |
| Current `render.yaml` | **FAIL** | `env: docker` unrecognized; validator reports `runtime` required and Docker/health fields unexpected |
| `runtime: docker` variant | **PASS** | Same Docker paths |
| Variant with static frontend | **PASS** | `runtime: static`, `rootDir`, build command, publish path, env, rewrite |
| Production-shaped variant | **PASS** | Paid plans, PostgreSQL 18, shutdown delay |
| Proposed full Blueprint in Section 10 | **PASS** | Validated with the official schema |

### Render documentation verification

The following Render pages were fetched successfully on 2026-12-04:

- Blueprint YAML reference (`/docs/blueprint-spec`)
- Static Sites (`/docs/static-sites`)
- Free tier (`/docs/free`)
- Node version (`/docs/node-version`)
- Connection pooling (`/docs/postgresql-connection-pooling`)
- Pricing (`/pricing`)

The free-tier statements in this report are based on those pages. Plans/limits can change; recheck before purchase.

### Environmental limitations and confidence

| Limitation | Effect on confidence |
| --- | --- |
| No Docker | Docker image builds, non-root runtime, nginx behavior, and Testcontainers suite are unverified. |
| No live Render account | No public frontend/backend/Swagger URL, Blueprint creation, health check, spin-down, or managed PostgreSQL behavior was verified. |
| Local PostgreSQL 19 vs Render 18 | The migration chain passed on 19 with a warning; Render 18 behavior is expected but unverified. |
| Temporary concurrency script | Strong evidence, but not committed/CI; it does not replace the integration suite. |
| No k6 run | Throughput/latency thresholds are unverified. |
| No browser E2E | UI route guards, countdown, CORS, and full user journeys are unverified in a deployed browser. |
| Default Java 26 on PATH | The build used JDK 21 explicitly; CI must also pin Java 21. |

### Claims explicitly not made

- Docker images build successfully.
- The Testcontainers integration/concurrency suite passes.
- The application is deployed or reachable at any public URL.
- Render’s health check, spin-down, or managed PostgreSQL behavior works for this app.
- The free plan is suitable for production.
- The frontend/backend CORS configuration works on Render.
- Backups can be restored.

### Test conclusion

The backend core is well-tested at the unit level and passed a meaningful fresh-schema/live concurrency audit. The deployment evidence is incomplete because Docker and Render were unavailable. The report therefore distinguishes “source/locally verified” from “deployment verified” and does not claim the latter.

---

## 15. Deployment Readiness Score

### Weighted rubric

| Area | Weight | Score (0–100) | Weighted | Rationale |
| --- | ---: | ---: | ---: | --- |
| Backend functional correctness | 20% | 90 | 18.0 | Core booking, auth, ownership, expiry, idempotency, and reconciliation verified locally/live. Minor API/scale issues; integration suite skipped. |
| Database and migrations | 15% | 85 | 12.75 | Clean schema, constraints, indexes, fresh V1–V7 migration, Hibernate validation. Free-tier expiry/no-backups and demo seed are serious operational gaps. |
| Frontend build and quality | 10% | 75 | 7.5 | Build and lint pass; no dangerous HTML sinks; API URL fallback, missing headers, no tests, single large chunk. |
| Security | 15% | 60 | 9.0 | Strong auth/ownership fundamentals; public Swagger, no rate limiting, sessionStorage JWT, no CSP, no revocation. |
| Docker/container | 10% | 70 | 7.0 | Backend image design is production-shaped; frontend build-context risk; **no image was built**. |
| Render configuration | 20% | 25 | 5.0 | Blueprint is schema-invalid, has no frontend, hardcoded CORS, no API URL/rewrite, free plans. |
| Deployment verification | 10% | 0 | 0.0 | No live Render deployment, no public URL, no browser/CORS verification. |
| **Total** | **100%** |  | **59.25 / 100** | **Reported as 59 / 100.** |

### Why 59, not higher

- The backend and database are the strongest parts and are worth roughly 31 of the 35 available points in those areas.
- The frontend is buildable but its deployment configuration is fragile; it earns 7.5 of 10.
- Security is coherent but not hardened; it earns 9 of 15.
- Docker is source-reviewed but unbuilt; it earns 7 of 10.
- Render configuration is the weakest area: 5 of 20. The Blueprint cannot be created as-is, and the target frontend is absent.
- Deployment verification is 0 of 10 because nothing was deployed or publicly verified.

A score below 60 reflects that the application is **not deployable to production as currently configured**, even though the core code is credible. The score is not a judgment of the application’s business logic.

### What remains unverified

1. Docker image builds for both backend and frontend.
2. The 13 Testcontainers integration/concurrency tests.
3. A real Render Blueprint creation with the corrected file.
4. Render’s health check, port binding, and startup behavior.
5. Render managed PostgreSQL version/network/TLS behavior.
6. Public frontend, backend, health, and Swagger URLs.
7. Browser CORS between the deployed frontend and backend.
8. SPA deep links on the Render Static Site.
9. Free-tier spin-down/wake behavior and its effect on the UI.
10. Paid-plan memory/CPU/database sizing.
11. Multi-instance backend behavior.
12. k6 throughput/latency thresholds.
13. Backup/restore and PITR.
14. Custom domains/TLS/HSTS.
15. End-to-end user journeys in a real browser.

### What would raise the score

| Action | Approximate impact |
| --- | --- |
| Fix RF-01/RF-02/RF-03/RF-04/RF-06 (valid Blueprint, static site, API URL, CORS, PG pin) | +15–20 |
| Deploy to Render and pass Section 17 | +15–20 |
| Choose paid plans with backups (RF-05/RF-09) | +5–8 |
| Run CI with Testcontainers + Docker builds (RF-08) | +4–6 |
| Security hardening (headers, rate limiting, docs protection, JWT storage) | +4–6 |
| Fix organizer bootstrap/demo seed (RF-07) | +2–4 |

A realistic target after the required fixes and a verified staging deployment is **85–90/100**. A fully hardened production setup with CI, backups, monitoring, and security hardening could reach **95+**.

---

## 16. Exact Render Deployment Instructions

> **Do not deploy the current `render.yaml` as-is.** It fails Render’s current schema and does not include the frontend. Apply the required fixes in Section 12 first, or use the manual dashboard path below.

### Prerequisites

- A GitHub/GitLab repository containing this project at the audited commit (or later).
- A Render account with permission to create Blueprints, web services, static sites, and PostgreSQL databases.
- A production budget/plan decision (free vs paid). For production, use paid plans.
- The repository’s `render.yaml` corrected as described in Section 10.
- No secrets committed to Git. `JWT_SECRET` is generated by Render; database credentials come from Render’s database references.

### Recommended sequence (two-phase, robust)

The frontend needs the backend URL at build time, and the backend needs the frontend URL for CORS. Deploy the backend first, then the frontend, then close the loop.

#### Phase 0 — Apply and validate the fixes locally

1. Apply the approved fixes to `render.yaml`, the frontend API config, and any approved data/seed changes.
2. Validate the Blueprint against Render’s schema:

```powershell
# From the repository root, with Python + PyYAML + jsonschema installed
python -c "import json,yaml; from jsonschema import Draft7Validator; s=json.load(open('render-schema.json',encoding='utf-8')); d=yaml.safe_load(open('render.yaml',encoding='utf-8')); es=list(Draft7Validator(s).iter_errors(d)); print('PASS' if not es else es)"
```

Download the schema first if needed:

```powershell
Invoke-WebRequest -Uri 'https://render.com/schema/render.yaml.json' -OutFile 'render-schema.json'
```

3. Run the backend and frontend builds locally:

```powershell
cd backend
$env:JAVA_HOME='C:\Program Files\Java\jdk-21.0.11'
.\mvnw clean test
.\mvnw -DskipTests package

cd ..\frontend
npm ci
npm run build
npm run lint
```

4. Commit the approved fixes and push to the deployment branch.

#### Phase 1 — Create the PostgreSQL database and backend

**Option A: Blueprint with the backend only (recommended for the first phase)**

1. In the Render Dashboard, choose **New → Blueprint**.
2. Connect the repository and select the deployment branch.
3. If the Blueprint contains both services, temporarily comment out the `seatlock-web` block, or create the backend manually with Option B.
4. Apply the Blueprint. Render creates:
   - `seatlock-db` (PostgreSQL)
   - `seatlock-api` (Docker web service)
5. Wait for the backend deploy to become **Live**. The first deploy builds the Docker image and runs Flyway.
6. Confirm the backend health URL:

```powershell
curl.exe -fsS https://<backend-host>/actuator/health
# Expected: {"groups":["liveness","readiness"],"status":"UP"}
```

7. Record the actual backend host. Render may append a suffix if the service name is already taken. Do not assume `seatlock-api.onrender.com`.

**Option B: Manual backend service**

1. **New → PostgreSQL**. Choose a paid plan, region, and PostgreSQL major version (18 recommended). Create the database.
2. **New → Web Service**:
   - Repository: this repo.
   - Runtime: **Docker**.
   - Root directory: `backend`.
   - Dockerfile path: `Dockerfile`.
   - Docker build context: `.`.
   - Health check path: `/actuator/health`.
   - Plan: paid (for example `0.5c-512mb`).
3. Add the backend environment variables from the table below. Use the database’s internal connection details for `DB_HOST`/`DB_PORT`/`DB_NAME`/`DB_USERNAME`/`DB_PASSWORD`.
4. Deploy and wait for **Live**.
5. Record the backend host and verify health.

#### Phase 2 — Create the frontend Static Site

1. **New → Static Site** (or add the `seatlock-web` block to the Blueprint and apply it).
2. Repository: this repo.
3. Root directory: `frontend`.
4. Build command: `npm ci && npm run build`.
5. Publish directory: `dist`.
6. Environment variable:
   - `VITE_API_BASE_URL=https://<backend-host>/api/v1`
7. Add the rewrite:
   - Type: **Rewrite**
   - Source: `/*`
   - Destination: `/index.html`
8. Add the security headers from Section 10 (optional but recommended).
9. Deploy and wait for the static build to finish.
10. Record the actual frontend host. Render may append a suffix.
11. Verify the root and a deep link:

```powershell
curl.exe -I https://<frontend-host>/
curl.exe -I https://<frontend-host>/events
# Both should return 200 (the deep link is rewritten to index.html)
```

#### Phase 3 — Set CORS and redeploy the backend

1. In the Render Dashboard, open `seatlock-api` → **Environment**.
2. Set:

```text
CORS_ALLOWED_ORIGINS=https://<frontend-host>
```

Use the exact origin, with **no trailing slash**. If both a Render and a Vercel frontend are intentionally supported, use a comma-separated list of both exact origins.

3. Save and redeploy the backend.
4. Verify CORS preflight from the frontend origin:

```powershell
curl.exe -i -X OPTIONS "https://<backend-host>/api/v1/events" `
  -H "Origin: https://<frontend-host>" `
  -H "Access-Control-Request-Method: GET" `
  -H "Access-Control-Request-Headers: Authorization"
# Expected: 200 and Access-Control-Allow-Origin: https://<frontend-host>
```

5. Verify a disallowed origin is rejected:

```powershell
curl.exe -i -X OPTIONS "https://<backend-host>/api/v1/events" `
  -H "Origin: https://evil.example" `
  -H "Access-Control-Request-Method: GET"
# Expected: 403 and no Access-Control-Allow-Origin
```

#### Phase 4 — Bootstrap an organizer/admin

Public registration creates `USER` accounts. Promote a registered account through the Render PostgreSQL console or an external `psql` connection:

```sql
-- Run once, after registering the account through the UI/API.
update users
set role = 'ORGANIZER', updated_at = now()
where email = 'you@example.com';

-- For an admin/reconciliation account:
update users
set role = 'ADMIN', updated_at = now()
where email = 'admin@example.com';
```

Then sign out and sign in again so the new JWT contains the new role. Verify:

```powershell
curl.exe -fsS https://<backend-host>/api/v1/users/me `
  -H "Authorization: Bearer <token>"
```

Do not use the seeded `organizer@seatlock.test` account unless its password hash has been replaced with a valid, documented demo hash. Do not ship a default admin password.

#### Phase 5 — Record and verify

1. Record the actual URLs:

```text
Frontend:  https://<frontend-host>
Backend:   https://<backend-host>
Health:    https://<backend-host>/actuator/health
Swagger:   https://<backend-host>/swagger-ui.html   (if enabled)
API base:  https://<backend-host>/api/v1
```

2. Execute the full checklist in Section 17.
3. Store the deployment record (commit, URLs, image digests, database version, date, operator) in the repository or an internal runbook. Do not store secrets.

### Manual fallback if the Blueprint still fails

If Render rejects the Blueprint, deploy the three resources manually:

1. **PostgreSQL:** create a paid database; note host, port, database, user, password, major version.
2. **Backend:** Docker web service from `backend/`; health `/actuator/health`; set the backend env vars.
3. **Frontend:** Static Site from `frontend/`; build `npm ci && npm run build`; publish `dist`; set `VITE_API_BASE_URL`; add the `/*` → `/index.html` rewrite.
4. Set `CORS_ALLOWED_ORIGINS` on the backend to the frontend origin and redeploy.
5. Verify with Section 17.

The manual path is functionally equivalent; the Blueprint is preferable for repeatability.

---

### Environment variable reference

#### Backend (`seatlock-api`)

| Variable | Required | Value / source | Notes |
| --- | --- | --- | --- |
| `SPRING_PROFILES_ACTIVE` | Yes | `prod` | Activates `application-prod.yml` |
| `DB_HOST` | Yes | Render database host | Or use `DB_URL` instead |
| `DB_PORT` | Yes | Render database port | Usually `5432` |
| `DB_NAME` | Yes | `seatlock` | From the database |
| `DB_USERNAME` | Yes | Render database user | From the database |
| `DB_PASSWORD` | Yes | Render database password | From the database; never commit |
| `DB_URL` | No | `jdbc:postgresql://...` | Takes precedence over `DB_HOST`/`DB_PORT`/`DB_NAME`; use only if needed |
| `DB_POOL_SIZE` | No | `10` | Keep within the selected database plan’s connection limit |
| `JWT_SECRET` | Yes | Render `generateValue: true` | 256-bit generated value; rotating it invalidates all sessions |
| `JWT_ISSUER` | No | `seatlock-api` | Must match between issue/parse |
| `JWT_ACCESS_TOKEN_TTL` | No | `PT2H` | Shorter TTL reduces stolen-token window |
| `CORS_ALLOWED_ORIGINS` | Yes | `https://<frontend-host>` | Exact origin, no trailing slash; comma-separate multiple origins |
| `HOLD_TTL_SECONDS` | No | `120` | Hold lifetime |
| `HOLD_EXPIRY_SWEEP_MS` | No | `5000` | Sweeper interval |
| `PORT` | Auto | Set by Render | Do not override; the app binds `${PORT:8080}` |

#### Frontend (`seatlock-web`)

| Variable | Required | Value | Notes |
| --- | --- | --- | --- |
| `VITE_API_BASE_URL` | Yes | `https://<backend-host>/api/v1` | **Build-time**; changing it requires a frontend redeploy |
| `NODE_VERSION` | No | For example `24` or `22` | Pins the static build runtime |

#### Secret handling

- Do not put `JWT_SECRET`, database passwords, or connection strings in `render.yaml` values or Git.
- Render’s `fromDatabase` references and `generateValue` keep secrets out of the repository.
- If `sync: false` is used, Render prompts for the value and stores it; future Blueprint syncs do not overwrite it.
- Rotate the JWT secret and database credentials if either is exposed; expect all sessions to be invalidated on JWT rotation.

### Useful verification commands

```powershell
# Health
curl.exe -fsS https://<backend-host>/actuator/health

# Public event discovery
curl.exe -i "https://<backend-host>/api/v1/events?size=1"

# Unauthenticated protected endpoint (expect 401)
curl.exe -i https://<backend-host>/api/v1/users/me

# Swagger (if left enabled)
curl.exe -I https://<backend-host>/swagger-ui.html

# Frontend root and SPA deep link (expect 200)
curl.exe -I https://<frontend-host>/
curl.exe -I https://<frontend-host>/events

# CORS preflight (expect 200 + the exact allow-origin)
curl.exe -i -X OPTIONS "https://<backend-host>/api/v1/events" `
  -H "Origin: https://<frontend-host>" `
  -H "Access-Control-Request-Method: GET" `
  -H "Access-Control-Request-Headers: Authorization"

# Flyway history (use the external database URL from Render)
psql "$env:DATABASE_URL" -c "select installed_rank, version, description, success from flyway_schema_history order by installed_rank;"

# Inventory sanity
psql "$env:DATABASE_URL" -c "select count(*) as events from events;"
psql "$env:DATABASE_URL" -c "select count(*) as inventory_rows from event_inventory;"
psql "$env:DATABASE_URL" -c "select * from event_inventory where available < 0;"
```

Replace `$env:DATABASE_URL` with the external connection string from the Render database dashboard. Do not paste credentials into the report or commit them.

### Render-specific notes

- **Build-time vs runtime:** `VITE_API_BASE_URL` is read by Vite during the static build, not at runtime. Changing it in the Render dashboard is not enough; trigger a new deploy.
- **CORS:** `CORS_ALLOWED_ORIGINS` is read at backend startup. Changing it requires a backend restart/redeploy.
- **Health check:** Render uses `/actuator/health`. The endpoint is public by design; it returns no details (`show-details: never`).
- **Flyway:** Migrations run on backend startup. Watch the deploy logs for `Successfully applied` and `Started SeatLockApplication`.
- **Free plan:** If used, expect a ~1 minute cold start after 15 minutes of inactivity and a 30-day database expiry. The frontend’s 15-second timeout may need adjustment (F-05).
- **No root page on the backend:** Opening `https://<backend-host>/` returns `401` by design; use the frontend, `/actuator/health`, or `/swagger-ui.html`.
- **Custom domains:** If added, update both `CORS_ALLOWED_ORIGINS` and `VITE_API_BASE_URL` to the custom origins and redeploy both services.

---

## 17. Post-deployment Verification Checklist

Run this against the **real public URLs** after the Render deployment. Record the actual values; do not use the placeholders as evidence.

### Platform and deployment

- [ ] Render dashboard shows `seatlock-api`, `seatlock-web`, and `seatlock-db` as **Live/Available**.
- [ ] Backend deploy logs show Flyway V1–V7 (and any later migrations) successful.
- [ ] Backend deploy logs show `Started SeatLockApplication` and no startup errors.
- [ ] Static site build completed without errors.
- [ ] The deployed commit matches the intended commit.
- [ ] The database plan/version matches the intended production configuration.
- [ ] If on a free database, the 30-day expiry date is recorded and an upgrade reminder is set.
- [ ] Backups/PITR are enabled and a restore has been tested (paid plan).
- [ ] Monitoring/alerts/uptime checks are configured.

### Backend

- [ ] `GET https://<backend-host>/actuator/health` returns `200` with `"status":"UP"`.
- [ ] `GET https://<backend-host>/` returns `401` by design (no public landing page).
- [ ] `GET https://<backend-host>/api/v1/events?size=1` returns `200` and one event.
- [ ] `GET https://<backend-host>/api/v1/users/me` without a token returns `401`.
- [ ] `GET https://<backend-host>/v3/api-docs` returns `200` if docs are intentionally enabled; otherwise `401`/`404`.
- [ ] `GET https://<backend-host>/swagger-ui.html` redirects to `/swagger-ui/index.html` and returns `200` if enabled.
- [ ] HTTPS is enforced; an `http://` request redirects to `https://`.
- [ ] Response headers include `X-Content-Type-Options: nosniff` and `X-Frame-Options: DENY`.
- [ ] No stack traces or SQL details appear in error responses.

### Frontend

- [ ] `GET https://<frontend-host>/` returns `200` and the SeatLock UI.
- [ ] `GET https://<frontend-host>/events` returns `200` (SPA rewrite).
- [ ] `GET https://<frontend-host>/login` returns `200`.
- [ ] `GET https://<frontend-host>/account` returns `200` (redirects to login if unauthenticated).
- [ ] A hard refresh on each deep link still works.
- [ ] Static assets (JS/CSS/fonts) load with `200`; no 404s in the browser console.
- [ ] The browser console has no CORS errors and no uncaught exceptions.
- [ ] The frontend calls `https://<backend-host>/api/v1`, not `localhost`.
- [ ] Security headers are present (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`; CSP if added).

### CORS

- [ ] Preflight from the exact frontend origin returns `200` and `Access-Control-Allow-Origin: https://<frontend-host>`.
- [ ] Preflight from a disallowed origin returns `403` and no allow-origin header.
- [ ] A real `POST`/`GET` with `Authorization` from the frontend succeeds in the browser.
- [ ] Changing the frontend URL (if applicable) is reflected in `CORS_ALLOWED_ORIGINS` and the backend is redeployed.

### Authentication and authorization

- [ ] Register a new account from the deployed frontend: `201`.
- [ ] Login returns a JWT and the UI reaches the account page.
- [ ] `GET /users/me` with the token returns the user; without it returns `401`.
- [ ] Invalid/expired token returns `401` and the UI clears the session.
- [ ] A normal `USER` cannot create an event (`403`).
- [ ] Promote a registered account to `ORGANIZER`; sign out/in; create an event (`201`).
- [ ] Promote a registered account to `ADMIN`; sign out/in; reconciliation (`200`).
- [ ] Cross-user hold confirm/cancel returns `403`.

### Booking flow

- [ ] Create an event as organizer; it appears in discovery.
- [ ] Create a hold; availability decreases by the requested quantity.
- [ ] Confirm with a new `Idempotency-Key`; a booking reference is returned.
- [ ] Retry the same key/hold; the **same** booking ID/reference is returned.
- [ ] Cancel the booking; availability increases.
- [ ] Create a hold, wait past `HOLD_TTL_SECONDS`; availability is restored.
- [ ] Confirm the expired hold; returns `409`.
- [ ] The sweeper marks the expired hold `EXPIRED` (check logs/DB).
- [ ] Delete an event with booking history; returns `409`.
- [ ] Admin reconciliation returns `200` and every event has `mismatch: false`.
- [ ] No `event_inventory` row has `available < 0`.

### Database

- [ ] `flyway_schema_history` shows all migrations with `success = true`.
- [ ] `events`, `holds`, `bookings`, `users`, and `idempotency_keys` exist.
- [ ] `event_inventory` returns the expected rows.
- [ ] Row counts match the UI/API (no orphaned/duplicate bookings).
- [ ] The database is reachable only through the intended Render network/credentials.
- [ ] A backup/export has been taken and restored into a separate database; the restored app starts and serves events.
- [ ] If on a free database, the expiry/upgrade plan is documented.

### Security

- [ ] Swagger/OpenAPI is disabled or protected if the production policy says so.
- [ ] `/actuator/info` is not publicly exposed (or the exposure is accepted/documented).
- [ ] Rate limiting is active on login/register (if implemented).
- [ ] The JWT is not present in URLs or logs.
- [ ] No secrets appear in the repository, Render build logs, or browser bundle.
- [ ] `npm audit`/dependency scan is clean or triaged.
- [ ] The frontend CSP (if added) does not break the app and blocks unexpected origins.

### Performance and resilience

- [ ] The first request after a free-tier spin-down wakes the backend within the documented time; the UI handles the wait or the plan is paid.
- [ ] k6 smoke/browse/concurrent-booking scripts pass against staging (not production with real data).
- [ ] The backend handles the expected concurrent hold/confirm load without 5xx.
- [ ] A backend restart does not lose data (stateless app + managed DB).
- [ ] A frontend redeploy does not require a backend change (and vice versa), unless the API contract changed.

### Final record

Record the following in the deployment log:

```text
Date:
Operator:
Commit:
Backend URL:
Frontend URL:
Health URL:
Swagger URL (if enabled):
API base URL:
Render service IDs/names:
Database plan/version:
Docker image digests:
Backend plan:
Frontend plan:
Backup/PITR status:
Verification result: PASS / FAIL
Notes:
```

**Do not mark the deployment complete until every required item above passes.** If an item fails, use Section 18.

---

## 18. Rollback and Recovery Plan

### Principles

- Every deploy must be reversible to the last known-good commit and database state.
- Prefer **forward-only Flyway migrations**. Do not edit an applied migration; add a compensating migration.
- Take a database backup/export **before** any migration or destructive change.
- Roll back the frontend and backend independently when possible.
- Never roll back the database by restoring over production without first preserving the current data.

### Rollback triggers

Roll back or halt the rollout if any of these occur after a deploy:

- Backend health check fails or the service crash-loops.
- Flyway fails or Hibernate schema validation fails at startup.
- Login/registration or the hold → confirm → cancel flow returns unexpected `5xx`.
- CORS blocks the deployed frontend.
- Availability can go negative or reconciliation reports `mismatch: true`.
- Error rate/latency exceeds the agreed threshold.
- A security regression is detected (secrets in logs, public admin access, etc.).

### Application rollback (no schema change)

1. Open the Render service (`seatlock-api` or `seatlock-web`).
2. Go to **Deploys** and select the last known-good deploy.
3. Choose **Redeploy** (or **Rollback** if offered).
4. Wait for **Live**.
5. Verify `/actuator/health` is `UP` and the frontend loads.
6. Run the relevant parts of Section 17.
7. Record the rollback (time, reason, commit, operator).

If the dashboard rollback is unavailable, revert the offending commit on the deployment branch and push; Render redeploys automatically.

#### Frontend-only rollback

- Redeploy the previous static build. Because `VITE_API_BASE_URL` is baked in, a frontend rollback must use a build that points at the current backend. If the backend URL changed, update the variable and redeploy.
- The static site is immutable/CDN-hosted; there is no server state to clean up.

#### Backend-only rollback

- Redeploy the previous image. Confirm the previous version is compatible with the current database schema. If the new deploy applied a migration that the old code cannot read, a code-only rollback may fail; use the database recovery path below.
- Keep at least one previous image/deploy available; Render retains recent deploys, but record the image digest for critical releases.

### Database rollback and recovery

#### Before any migration

1. Create an on-demand backup (paid plan) or run `pg_dump`:

```powershell
pg_dump "$env:DATABASE_URL" --format=custom --no-owner --file="seatlock-$(Get-Date -Format yyyyMMdd-HHmmss).dump"
```

2. Store the dump encrypted, off-platform, with a documented retention period.
3. Record the Flyway version and row counts.

#### If a migration fails at startup

- The app should fail fast and Render keeps the previous deploy serving (if available). Do not repeatedly restart the failed deploy.
- Inspect the Flyway error and `flyway_schema_history`.
- If the migration partially applied, Flyway marks it failed. Repair deliberately:
  - Prefer a new forward migration that completes the change.
  - If the failed migration must be removed, use `flyway repair` **only after** understanding exactly what was applied, and only on a backed-up database.
- Do not delete `flyway_schema_history` rows casually; that causes re-application and potential data loss.

#### If data is corrupted or a destructive migration ran

1. Stop writes: scale the backend to zero or put it in maintenance mode.
2. Preserve the current database (snapshot/export) for forensics.
3. Restore the pre-change backup into a **new** database.
4. Point a staging backend at the restored database and verify Flyway history/data.
5. Repoint production to the restored database (or restore in place after confirming the backup).
6. Restart the backend and run Section 17.
7. Document the incident, data-loss window, and preventive action.

#### Point-in-time recovery (paid plans)

If Render PITR is enabled:

1. Choose a recovery timestamp before the incident.
2. Create a new database from that point in time (do not overwrite production immediately).
3. Validate the recovered data.
4. Repoint the backend or promote the recovered database per Render’s procedure.
5. Record the recovery timestamp and verification.

### Free-tier recovery limitations

- Free PostgreSQL has **no backups** and expires after 30 days. Recovery from data loss is generally **not possible** on the free plan.
- Free web services have an ephemeral filesystem; do not store data there.
- If a demo runs on free plans, take manual `pg_dump` exports on a schedule and accept that an outage/expiry may be unrecoverable.
- Do not describe a free-plan deployment as production.

### Secret and credential recovery

- **JWT secret rotation:** generate a new secret in Render, redeploy, and expect all users to be signed out. Communicate the session invalidation.
- **Database credential rotation:** rotate in Render, update the service references/redeploy, and confirm the backend reconnects.
- **Leaked secret:** rotate immediately, audit logs for misuse, and remove the secret from Git history if committed (rewrite history or revoke; assume it is compromised).
- Never store the recovery dump or credentials in the repository.

### Post-rollback verification

- [ ] Backend health `UP`.
- [ ] Frontend loads and deep links work.
- [ ] Login and the hold → confirm → cancel flow work.
- [ ] Flyway history is consistent.
- [ ] Reconciliation reports `mismatch: false`.
- [ ] No new errors in logs.
- [ ] The incident/rollback is recorded with time, cause, commit, and operator.

### Recovery objectives (to be agreed)

| Objective | Suggested target | Notes |
| --- | --- | --- |
| RTO (recovery time) | 1–2 hours for a paid plan with backups | Depends on database size and Render restore time |
| RPO (data loss) | ≤ 24 hours with daily backups; minutes with PITR | Free plan has no guarantee |
| Rollback of a bad code deploy | < 15 minutes | Redeploy previous Render deploy |
| Rollback of a bad migration | 1–4 hours | Requires backup restore + verification |

These are proposals, not measured guarantees. Agree them with the product owner before launch and verify with a restore drill.

---

## Appendix A — Evidence index

| Claim | Where verified |
| --- | --- |
| Clean backend test/package | `backend/target/surefire-reports/`; Maven output |
| Frontend build/lint | `frontend/dist/`; npm/oxlint output |
| Fresh-schema migrations | Local `seatlock_audit` DB; Flyway log; `psql` |
| Concurrency/idempotency/expiry/cancel/reconciliation | Live packaged JAR on port `8099`; temporary Node audit script; direct SQL verification |
| Seeded organizer failure | Live `POST /auth/login` 401; BCrypt warning in backend log |
| Render schema failure/pass | Official schema `https://render.com/schema/render.yaml.json`; Python `jsonschema` |
| Render limits/pricing | Render docs fetched 2026-12-04 (Blueprint, Static Sites, Free, Node, Pooling, Pricing) |
| CORS behavior | Live preflight: allowed origin `200` + header; disallowed `403` |
| Swagger/health exposure | Live `GET /v3/api-docs` `200`; `/swagger-ui.html` `302`; `/actuator/health` `UP` |

## Appendix B — Commands used (reproducible)

```powershell
# Backend
cd backend
$env:JAVA_HOME='C:\Program Files\Java\jdk-21.0.11'
.\mvnw clean test
.\mvnw -DskipTests package

# Frontend
cd ..\frontend
npm ci
npm run build
npm run lint

# Fresh database (example; credentials are local-only)
# createdb -h 127.0.0.1 -p 55432 -U seatlock seatlock_audit
# Run the packaged JAR with the prod profile and DB_URL/PORT overrides, then:
curl.exe -fsS http://127.0.0.1:8099/actuator/health

# Render schema validation
Invoke-WebRequest -Uri 'https://render.com/schema/render.yaml.json' -OutFile 'render-schema.json'
python -c "import json,yaml; from jsonschema import Draft7Validator; s=json.load(open('render-schema.json',encoding='utf-8')); d=yaml.safe_load(open('render.yaml',encoding='utf-8')); es=list(Draft7Validator(s).iter_errors(d)); print('PASS' if not es else es)"
```

---

## Appendix C — Finding index

| ID | Severity | Title | Section |
| --- | --- | --- | --- |
| R-01 | Critical | Blueprint uses obsolete `env: docker` | 10 |
| R-02 | Critical | No frontend Static Site | 10 |
| R-03 | High | CORS hardcoded to Vercel | 10 |
| R-04 | High | No `VITE_API_BASE_URL` | 10 |
| R-05 | Critical (prod) | Free plans not for production | 10 |
| R-06 | High | No SPA rewrite | 10 |
| R-07 | Medium | PostgreSQL major version unpinned | 10 |
| R-08 | Low | No region | 10 |
| R-09 | Medium | No static security headers | 10 |
| R-10 | Low | No Node pin | 10 |
| R-11 | Low | No build filters | 10 |
| R-12 | Low | No pre-deploy migration | 10 |
| R-13 | Medium | No monitoring/alerts | 10 |
| R-14 | Low | Vercel-centric docs | 10 |
| R-15 | Low | No custom domain/TLS policy | 10 |
| B-01 | Medium | Public Swagger/OpenAPI | 4 |
| B-02 | Medium | No auth rate limiting | 4 |
| B-03 | Low | Email enumeration | 4 |
| B-04 | Low | PII in exception logs | 4 |
| B-05 | Medium | Unbounded event listing | 4 |
| B-06 | Low | Missing event length validation | 4 |
| B-07 | Low | No method-level authz on update/delete | 4 |
| B-08 | High | No organizer/admin bootstrap | 4 |
| B-09 | Low | JWT role claims not revocable | 4 |
| B-10 | Low | Public `/actuator/info` | 4 |
| B-11 | Low | No HSTS | 4 |
| B-12 | Low | Stale comment | 4 |
| F-01 | High | Localhost API fallback | 5 |
| F-02 | Medium | Duplicate footer fallback | 5 |
| F-03 | High | No Render SPA fallback | 5 |
| F-04 | Medium | No frontend security headers | 5 |
| F-05 | Medium (free) | 15s timeout vs cold start | 5 |
| F-06 | Low | Node unpinned | 5 |
| F-07 | Low | 502.80 kB single chunk | 5 |
| F-08 | Low | No frontend tests | 5 |
| D-01 | Critical (prod) | Free DB expires/no backups | 6 |
| D-02 | Medium | PG version unpinned | 6 |
| D-03 | High | Demo seed + invalid organizer hash | 6 |
| D-04 | High (prod) | No tested backup/restore | 6 |
| D-05 | Low | Flyway at startup | 6 |
| D-06 | Low | No idempotency-key cleanup | 6 |
| D-07 | Low | Negative availability in view | 6 |
| D-08 | Low | App-managed `updated_at` | 6 |
| C-01 | Medium | Testcontainers skipped | 7 |
| C-02 | Medium | Concurrent same-key/different-hold race | 7 |
| C-03 | Low | Expiry boundary mismatch | 7 |
| C-04 | Low | No key-reuse tests | 7 |
| C-05 | Low | Multi-instance sweeper untested | 7 |
| C-06 | Low | Sweeper unbounded load | 7 |
| C-07 | Low | Mixed clock sources | 7 |
| C-08 | Low | Legacy booking contract | 7 |
| S-01 | Medium | JWT in sessionStorage | 8 |
| S-02 | Medium | No frontend security headers | 8 |
| S-03 | Medium | Public Swagger | 8 |
| S-04 | Medium | No auth rate limiting | 8 |
| S-05 | Low | Email enumeration | 8 |
| S-06 | Low | PII in logs | 8 |
| S-07 | Low | No token revocation | 8 |
| S-08 | Low | Public actuator info | 8 |
| S-09 | Low | No HSTS | 8 |
| S-10 | Low | No dependency/secret scanning | 8 |
| S-11 | High | CORS hardcoded | 8 |
| S-12 | Low | No verification/recovery | 8 |
| K-01 | Low | No backend `.dockerignore` | 9 |
| K-02 | Medium | Frontend `COPY . .` risk | 9 |
| K-03 | Low | Node version drift | 9 |
| K-04 | Low | Tags not digests | 9 |
| K-05 | Low | No Docker healthcheck | 9 |
| K-06 | Medium | nginx no security headers | 9 |
| K-07 | High | Docker builds not executed | 9 |
| K-08 | Low | Compose start order | 9 |
| K-09 | Low | JVM memory on free plan | 9 |
| M-01 … M-24 | Mixed | Missing features/configurations | 11 |
| RF-01 … RF-15 | Mixed | Required fixes | 12 |

---

*End of audit. This report is read-only analysis; no application code or deployment configuration was changed. Approval is required before implementing any fix.*

## Verdict

**Not approved for production deployment as currently configured.**

The backend booking implementation is sound and was verified against a fresh PostgreSQL schema, including concurrency, idempotency, expiry, cancellation, and reconciliation. The blockers are deployment configuration and operational readiness: the Render Blueprint is invalid under the current schema, there is no Render static frontend, the API/CORS URLs are wrong or missing, free plans are unsuitable for production, the organizer bootstrap path is unusable on a fresh database, and no live Render deployment or public URL has been verified.

**Recommended next step:** approve the required fixes in [Section 12](#12-required-fixes), apply them as minimal targeted changes, deploy to a Render staging environment, and execute [Section 17](#17-post-deployment-verification-checklist) against the real public URLs before declaring the deployment complete.

