# SeatLock API Documentation

Base URL (local default):

```text
http://localhost:8080/api/v1
```

Every controller is also mapped under `/api` as a compatibility alias. The
repository's local verification environment used port `8081` because port
`8080` was occupied; set `SERVER_PORT` and `VITE_API_BASE_URL` together if you
do the same.

Interactive documentation:

- Swagger UI: `http://localhost:8080/swagger-ui.html`
- OpenAPI JSON: `http://localhost:8080/v3/api-docs`
- Health: `http://localhost:8080/actuator/health`

All request and response bodies are JSON unless stated otherwise.

## Authentication

Public endpoints:

- `POST /auth/register`
- `POST /auth/login`
- `GET /events`
- `GET /events/{id}`
- `GET /actuator/health`, `/actuator/health/liveness`,
  `/actuator/health/readiness`
- Swagger UI and `/v3/api-docs`

Everything else requires a Bearer token:

```http
Authorization: Bearer <accessToken>
```

Tokens are stateless JWTs. The frontend stores the token in `sessionStorage`,
so it is scoped to the browser tab. There is no refresh-token endpoint and no
server-side revocation list in this version.

## Response envelopes

### Success

```json
{
  "success": true,
  "data": {},
  "timestamp": "2026-12-02T13:30:00Z"
}
```

`data` is the endpoint-specific payload. For a delete with no payload, `data` is
`null`.

### Error

```json
{
  "success": false,
  "error": {
    "code": "CONFLICT",
    "message": "Not enough seats available for this hold.",
    "details": [],
    "path": "/api/v1/events/10000000-0000-0000-0000-000000000001/holds",
    "traceId": "4f8c2f1e-7b0a-4f4e-9e1a-2c5a3f6d7e8f",
    "timestamp": "2026-12-02T13:30:00Z"
  }
}
```

- `details` is populated for validation failures with `{ "field", "message" }`
  entries.
- Every response includes an `X-Request-Id` header. The same value is returned
  as `error.traceId` on failures. A caller-supplied `X-Request-Id` is accepted
  when it matches `[A-Za-z0-9._-]{8,64}`.
- Stack traces are never returned.

## Authentication endpoints

### POST /api/v1/auth/register

Creates a `USER` account and returns a JWT.

Request:

```json
{
  "name": "Ada Lovelace",
  "email": "ada@example.com",
  "password": "SeatLock123"
}
```

Validation:

- `name`: required, at most 120 characters.
- `email`: required, valid email, at most 254 characters.
- `password`: 8–72 characters, at least one letter and one digit.

Response `201 Created`:

```json
{
  "success": true,
  "data": {
    "accessToken": "<jwt>",
    "tokenType": "Bearer",
    "expiresAt": "2026-12-02T15:30:00Z",
    "user": {
      "id": "7a1d4e9c-2b3f-4c5d-8e6f-1a2b3c4d5e6f",
      "name": "Ada Lovelace",
      "email": "ada@example.com",
      "role": "USER",
      "createdAt": "2026-12-02T13:30:00Z"
    }
  },
  "timestamp": "2026-12-02T13:30:00Z"
}
```

Duplicate email returns `409` with `error.code = "EMAIL_ALREADY_EXISTS"`.

### POST /api/v1/auth/login

Request:

```json
{
  "email": "ada@example.com",
  "password": "SeatLock123"
}
```

Response `200 OK`: same `AuthResponse` shape as registration.

Invalid credentials return `401` with `error.code = "UNAUTHORIZED"` and
`message = "Invalid email or password."`.

### GET /api/v1/users/me

Requires a Bearer token. Returns the current profile:

```json
{
  "success": true,
  "data": {
    "id": "7a1d4e9c-2b3f-4c5d-8e6f-1a2b3c4d5e6f",
    "name": "Ada Lovelace",
    "email": "ada@example.com",
    "role": "USER",
    "createdAt": "2026-12-02T13:30:00Z"
  },
  "timestamp": "2026-12-02T13:30:00Z"
}
```

## Events

Event discovery is public. Event writes require `ORGANIZER` or `ADMIN`
authentication; update and delete additionally require the event creator or an
`ADMIN`.

### GET /api/v1/events

Public. Returns a paginated event list with live availability.

| Query parameter | Default | Meaning |
| --- | --- | --- |
| `page` | `0` | Zero-based page number. Negative values are treated as `0`. |
| `size` | `9` | Page size. Values below `1` are treated as `1`. |
| `q` | — | Case-insensitive substring match against event name or venue. |
| `city` | — | Case-insensitive substring match against venue. |
| `sortBy` | `date` | `date`, `name`, or `capacity`. Unknown values fall back to `date`. |
| `direction` | `asc` | `asc` or `desc`. Unknown values fall back to `asc`. |

Search and city filtering currently run in application memory after loading the
events. See `README.md` for the scale limitation.

Response `200 OK`:

```json
{
  "success": true,
  "data": {
    "content": [
      {
        "id": "10000000-0000-0000-0000-000000000001",
        "name": "The Last Laugh Comedy Night",
        "venue": "The Velvet Room, Austin",
        "eventDate": "2026-12-07T20:00:00Z",
        "capacity": 220,
        "activeHoldQuantity": 2,
        "confirmedBookingQuantity": 10,
        "availableQuantity": 208,
        "bookingStatus": "OPEN",
        "createdBy": "00000000-0000-0000-0000-000000000001",
        "createdAt": "2026-12-02T13:00:00Z"
      }
    ],
    "page": 0,
    "size": 9,
    "totalElements": 6,
    "totalPages": 1,
    "first": true,
    "last": true
  },
  "timestamp": "2026-12-02T13:30:00Z"
}
```

`bookingStatus` is `OPEN` when `availableQuantity > 0`, otherwise `SOLD_OUT`.

### GET /api/v1/events/{id}

Public. Returns `EventDetailResponse`, which has the same availability fields as
the summary plus `description`.

Response `404` with `error.code = "NOT_FOUND"` when the event does not exist.

### POST /api/v1/events

Requires `ORGANIZER` or `ADMIN`.

Request:

```json
{
  "name": "My Event",
  "description": "An evening of live music.",
  "venue": "Hall A, Austin",
  "eventDate": "2026-12-25T20:00:00Z",
  "capacity": 100
}
```

- `name` and `venue` are required.
- `eventDate` is an ISO-8601 instant.
- `capacity` must be at least `1`.

Response `201 Created` with the created `EventDetailResponse`.

### PUT /api/v1/events/{id}

Requires the event creator or `ADMIN`. The request body is the same as create.

Capacity may be increased freely. It cannot be reduced below the event's current
committed inventory (`active holds + confirmed bookings`); that returns `409`.

### DELETE /api/v1/events/{id}

Requires the event creator or `ADMIN`.

Blocked with `409` when the event still has active holds or confirmed bookings,
or when any booking history exists for the event. Successful deletion returns:

```json
{
  "success": true,
  "data": null,
  "timestamp": "2026-12-02T13:30:00Z"
}
```

## Holds

All hold endpoints require authentication. A hold reserves a quantity of seats
for a short window (default 120 seconds).

### POST /api/v1/events/{eventId}/holds

Request:

```json
{
  "quantity": 2
}
```

`quantity` must be at least `1`.

Response `201 Created`:

```json
{
  "success": true,
  "data": {
    "holdId": "a3f1c2d4-5e6b-7c8d-9e0f-1a2b3c4d5e6f",
    "eventId": "10000000-0000-0000-0000-000000000001",
    "quantity": 2,
    "status": "ACTIVE",
    "expiresAt": "2026-12-02T13:32:00Z",
    "remainingSeconds": 120
  },
  "timestamp": "2026-12-02T13:30:00Z"
}
```

Insufficient capacity returns `409` with
`message = "Not enough seats available for this hold."`.

### GET /api/v1/holds

Returns the current user's holds as a JSON array of `HoldResponse` objects.
There is no pagination on this endpoint. The list can include `ACTIVE`,
`CONFIRMED`, `CANCELLED`, and `EXPIRED` holds.

### GET /api/v1/holds/{id}

Returns one hold owned by the current user. Another user's hold returns `403`;
a missing hold returns `404`.

### POST /api/v1/holds/{id}/cancel

Cancels an `ACTIVE` hold and returns the updated `HoldResponse` with
`status = "CANCELLED"`.

- Another user's hold: `403`.
- A hold that is not `ACTIVE`: `409`.
- A missing hold: `404`.

### POST /api/v1/holds/{id}/confirm

Confirms an active hold and creates a booking. This is the primary booking
endpoint.

Required header:

```http
Idempotency-Key: <unique-key>
```

No request body is required.

Response `201 Created`:

```json
{
  "success": true,
  "data": {
    "id": "b4e2d3c5-6f7a-8b9c-0d1e-2f3a4b5c6d7e",
    "holdId": "a3f1c2d4-5e6b-7c8d-9e0f-1a2b3c4d5e6f",
    "eventId": "10000000-0000-0000-0000-000000000001",
    "eventName": "The Last Laugh Comedy Night",
    "userId": "7a1d4e9c-2b3f-4c5d-8e6f-1a2b3c4d5e6f",
    "quantity": 2,
    "status": "CONFIRMED",
    "bookingReference": "BK-7F3A2C91",
    "createdAt": "2026-12-02T13:31:00Z",
    "cancelledAt": null
  },
  "timestamp": "2026-12-02T13:31:00Z"
}
```

Idempotency behavior:

- Retrying with the same key and the same hold returns the original booking with
  `201`, even if that booking was later cancelled.
- Reusing the same key with a different hold returns `409`.
- A missing `Idempotency-Key` header returns `400`.
- A blank key returns `400`.
- A hold owned by another user returns `403`.
- An expired, cancelled, or already-confirmed hold returns `409`.

The server computes the request hash from the hold id and authenticated user id;
the client does not send a request hash to this endpoint.

## Bookings

All booking endpoints require authentication.

### GET /api/v1/bookings

Returns the current user's bookings as a JSON array of `BookingResponse`
objects. There is no pagination.

### GET /api/v1/bookings/{id}

Returns one booking owned by the current user. Another user's booking returns
`403`; a missing booking returns `404`.

### POST /api/v1/bookings/{id}/cancel

Cancels a `CONFIRMED` booking and returns the updated `BookingResponse` with
`status = "CANCELLED"` and `cancelledAt` set.

Repeated cancellation is idempotent and returns `200` with the already-cancelled
booking. The hold remains `CONFIRMED`; inventory is released because only
`CONFIRMED` bookings count.

### POST /api/v1/bookings (legacy)

This endpoint predates `POST /holds/{id}/confirm` and is kept for compatibility.

Request:

```json
{
  "holdId": "a3f1c2d4-5e6b-7c8d-9e0f-1a2b3c4d5e6f",
  "idempotencyKey": "my-unique-key",
  "requestHash": "legacy-field-required-by-validation"
}
```

`holdId`, `idempotencyKey`, and `requestHash` are all required by bean
validation. The service ignores the client-supplied `requestHash` and computes
its own server-side hash. New clients should use
`POST /api/v1/holds/{holdId}/confirm` with the `Idempotency-Key` header instead.

Response `201 Created` with the same `BookingResponse` shape.

## Admin

Both endpoints require `ADMIN`.

### GET /api/v1/admin/reconciliation

Returns one report per event:

```json
{
  "success": true,
  "data": [
    {
      "eventId": "10000000-0000-0000-0000-000000000001",
      "eventName": "The Last Laugh Comedy Night",
      "capacity": 220,
      "activeHolds": 2,
      "confirmedBookings": 10,
      "available": 208,
      "mismatch": false
    }
  ],
  "timestamp": "2026-12-02T13:30:00Z"
}
```

The endpoint is a read-only audit. It does not repair inventory and does not
take event locks, so run a strict check when the system is not under concurrent
mutation.

### GET /api/v1/admin/reconciliation/{eventId}

Returns a single report with the same shape. A missing event returns `404`.

## Health and info

Public:

```http
GET /actuator/health
GET /actuator/health/liveness
GET /actuator/health/readiness
GET /actuator/info
```

Example health response:

```json
{
  "status": "UP"
}
```

Health details are hidden (`show-details: never`).

## Status codes and error codes

| HTTP | Error code | Typical cause |
| --- | --- | --- |
| `400` | `VALIDATION_FAILED` | Bean-validation failure, blank quantity, blank `Idempotency-Key` |
| `400` | `BAD_REQUEST` | Malformed JSON, invalid UUID/path parameter, missing query parameter or required header |
| `401` | `UNAUTHORIZED` | Missing, malformed, expired, or invalid JWT; bad login credentials |
| `403` | `FORBIDDEN` | Insufficient role, or accessing another user's hold/booking |
| `404` | `NOT_FOUND` | Event, hold, or booking does not exist; unknown route |
| `405` | `METHOD_NOT_ALLOWED` | Unsupported HTTP method for an existing route |
| `409` | `CONFLICT` | Insufficient capacity, expired/confirmed hold, key reuse, duplicate booking, capacity reduction, event deletion guard |
| `409` | `EMAIL_ALREADY_EXISTS` | Registration with an existing email |
| `415` | `UNSUPPORTED_MEDIA_TYPE` | Non-JSON request body where JSON is required |
| `500` | `INTERNAL_ERROR` | Unexpected server failure; details are logged with the trace id |

## CORS

Default allowed origins:

```text
http://localhost:5173
http://127.0.0.1:5173
```

Default allowed headers include `Authorization`, `Content-Type`, `Accept`,
`Origin`, `X-Requested-With`, and `Idempotency-Key`. `X-Request-Id` is exposed
to browsers. Credentials are disabled because the API uses bearer tokens rather
than cookies.

Set `CORS_ALLOWED_ORIGINS` to the exact deployed frontend origin(s) in
production.

## Related documents

- [`README.md`](README.md) — setup, configuration, testing, deployment
- [`INVENTORY_DESIGN.md`](INVENTORY_DESIGN.md) — locking and idempotency design
- [`docs/TEST_REPORT.md`](docs/TEST_REPORT.md) — recorded test results
- [`docs/EXPIRATION_DESIGN.md`](docs/EXPIRATION_DESIGN.md) — expiry and
  cancellation details
