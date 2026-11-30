# SeatLock API Documentation

Base URL: `http://localhost:8080/api/v1` (also available under `/api`).

Interactive docs: `/swagger-ui.html`. OpenAPI JSON: `/v3/api-docs`.

## Authentication

All endpoints except register/login/health/swagger require a Bearer token:

```
Authorization: Bearer <accessToken>
```

### POST /api/v1/auth/register

Create an account.

Request:
```json
{ "name": "Ada Lovelace", "email": "ada@example.com", "password": "SeatLock123" }
```

Response `201`:
```json
{
  "success": true,
  "data": {
    "accessToken": "<jwt>",
    "tokenType": "Bearer",
    "expiresAt": "2026-11-30T08:32:50Z",
    "user": { "id": "uuid", "name": "Ada Lovelace", "email": "ada@example.com", "role": "USER", "createdAt": "..." }
  },
  "timestamp": "..."
}
```

### POST /api/v1/auth/login

Request:
```json
{ "email": "ada@example.com", "password": "SeatLock123" }
```

Response `200`: same as register (without 201).

### GET /api/v1/users/me

Response `200`:
```json
{ "success": true, "data": { "id": "uuid", "name": "...", "email": "...", "role": "USER", "createdAt": "..." }, "timestamp": "..." }
```

## Events

### GET /api/v1/events

Query params: `page` (default 0), `size` (default 9), `q`, `sortBy` (date|name|capacity), `direction` (asc|desc).

Response `200`: paginated `EventSummaryResponse` with `id, name, venue, eventDate, capacity, activeHoldQuantity, confirmedBookingQuantity, availableQuantity, bookingStatus, createdBy, createdAt`.

### GET /api/v1/events/{id}

Response `200`: `EventDetailResponse`.

### POST /api/v1/events

Requires role ORGANIZER or ADMIN.

Request:
```json
{ "name": "My Event", "description": "...", "venue": "Hall A", "eventDate": "2026-12-25T20:00:00Z", "capacity": 100 }
```

Response `201`.

### PUT /api/v1/events/{id}

Owner or admin. Same body as create. Capacity cannot be reduced below committed inventory.

### DELETE /api/v1/events/{id}

Owner or admin. Blocked if active holds or confirmed bookings exist.

## Holds

### POST /api/v1/events/{eventId}/holds

Request:
```json
{ "quantity": 2 }
```

Response `201`:
```json
{
  "success": true,
  "data": {
    "holdId": "uuid",
    "eventId": "uuid",
    "quantity": 2,
    "status": "ACTIVE",
    "expiresAt": "2026-...",
    "remainingSeconds": 120
  }
}
```

### GET /api/v1/holds

List current user's holds. Response `200`: array of `HoldResponse`.

### GET /api/v1/holds/{id}

Owner only. Response `200`: `HoldResponse`.

### POST /api/v1/holds/{id}/cancel

Owner only. Response `200`: updated `HoldResponse`.

## Bookings

### POST /api/v1/holds/{holdId}/confirm

Required header: `Idempotency-Key: <unique-key>`.

Response `201`:
```json
{
  "success": true,
  "data": {
    "id": "uuid",
    "holdId": "uuid",
    "eventId": "uuid",
    "eventName": "Midnight Food Market",
    "userId": "uuid",
    "quantity": 2,
    "status": "CONFIRMED",
    "bookingReference": "BK-XXXXXXXX",
    "createdAt": "...",
    "cancelledAt": null
  }
}
```

### GET /api/v1/bookings

List current user's bookings. Response `200`: array of `BookingResponse`.

### GET /api/v1/bookings/{id}

Owner only.

### POST /api/v1/bookings/{id}/cancel

Owner only. Idempotent. Response `200`.

## Admin

### GET /api/v1/admin/reconciliation

Admin only. Response `200`: array of `{ eventId, eventName, capacity, activeHolds, confirmedBookings, available, mismatch }`.

## Health

### GET /actuator/health

Response `200`: `{ "status": "UP" }`.

## Error envelope

```json
{
  "success": false,
  "error": {
    "code": "NOT_FOUND",
    "message": "Event was not found.",
    "details": [],
    "path": "/api/v1/events/...",
    "traceId": "uuid",
    "timestamp": "..."
  }
}
```

## Status codes

- `200` OK
- `201` Created
- `400` Validation failed
- `401` Unauthorized (missing/invalid/expired JWT)
- `403` Forbidden (insufficient role or ownership)
- `404` Not found
- `409` Conflict (capacity, duplicate idempotency key, already confirmed, etc.)
- `500` Internal error
