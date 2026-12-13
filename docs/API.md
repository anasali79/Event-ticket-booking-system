# Event Ticket Booking System — REST API Reference

Base URL (local development): `http://localhost:5000`

## Conventions & Security

- **Response Envelope**:
  - Success: `{ "data": <payload> }` (except `DELETE /api/events/:id`, which returns `204 No Content`)
  - Error: `{ "error": { "code": "<ERROR_CODE>", "message": "<human-readable message>", "details": <optional> } }`
- **Authentication**: Protected endpoints require `Authorization: Bearer <jwt>` (HS256 JWT with `sub` and `role`, default TTL `1d`). Missing, malformed, or expired tokens return `401 UNAUTHORIZED`.
- **Body Size Limit**: JSON payloads larger than `10kb` return `413 PAYLOAD_TOO_LARGE`.
- **NoSQL Injection Guard**: Strict Zod validation rejects operator objects (`{ "$gt": ... }`) and unexpected non-primitive types with `400`.
- **Global Errors**:
  - `401 UNAUTHORIZED`: Missing, invalid, or expired Bearer token.
  - `403 FORBIDDEN`: Authenticated role lacks access (`admin` required) or ownership check failed (`NOT_BOOKING_OWNER`).
  - `404 ROUTE_NOT_FOUND`: Unmatched HTTP method/path.
  - `413 PAYLOAD_TOO_LARGE`: JSON body exceeds `10kb`.
  - `500 INTERNAL_ERROR`: Unexpected server error (stack trace and internal message are omitted when `NODE_ENV=production`).

---

## Health

### `GET /api/health`

- **Auth**: Public
- **Success**: `200 OK`

```json
{
  "data": {
    "status": "ok"
  }
}
```

- **cURL**:

```bash
curl -s http://localhost:5000/api/health
```

---

## Authentication (`/api/auth`)

Rate-limited to **30 requests per 15 minutes** per IP (`429 RATE_LIMIT_EXCEEDED` when exceeded).

### `POST /api/auth/register`

Registers a new customer account. Any `role` passed in the request body is stripped/ignored; created accounts always have `role: "user"`.

- **Auth**: Public
- **Body** (`application/json`):
  - `name` (`string`, trimmed, 2–60 chars, required)
  - `email` (`string`, trimmed, lowercased, valid email, required)
  - `password` (`string`, 8–72 chars, at least 1 letter and 1 digit, required)
- **Success**: `201 Created`

```json
{
  "data": {
    "user": {
      "id": "6765319f8e1a2b3c4d5e6f01",
      "name": "Anas Ali",
      "email": "anas.ali@example.com",
      "role": "user",
      "createdAt": "2026-12-20T10:00:00.000Z"
    },
    "token": "<jwt>"
  }
}
```

- **Error Codes**:
  - `400 VALIDATION_ERROR`: Invalid name, email, or password rules.
  - `409 EMAIL_ALREADY_REGISTERED`: Email already exists (case-insensitive).
  - `429 RATE_LIMIT_EXCEEDED`: Auth rate limit exceeded.
- **cURL**:

```bash
curl -X POST http://localhost:5000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{"name":"Anas Ali","email":"anas.ali@example.com","password":"Password1"}'
```

---

### `POST /api/auth/login`

Authenticates an existing user or admin and issues a Bearer JWT. Returns identical `401 INVALID_CREDENTIALS` responses for unknown emails and wrong passwords.

- **Auth**: Public
- **Body** (`application/json`):
  - `email` (`string`, trimmed, lowercased, valid email, required)
  - `password` (`string`, non-empty, required)
- **Success**: `200 OK`

```json
{
  "data": {
    "user": {
      "id": "6765319f8e1a2b3c4d5e6f01",
      "name": "Anas Ali",
      "email": "anas.ali@example.com",
      "role": "user",
      "createdAt": "2026-12-20T10:00:00.000Z"
    },
    "token": "<jwt>"
  }
}
```

- **Error Codes**:
  - `400 VALIDATION_ERROR`: Malformed email or empty password.
  - `401 INVALID_CREDENTIALS`: Unknown email or incorrect password.
  - `429 RATE_LIMIT_EXCEEDED`: Auth rate limit exceeded.
- **cURL**:

```bash
curl -X POST http://localhost:5000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"anas.ali@example.com","password":"Password1"}'
```

---

## Events (`/api/events`)

## Events

`GET /api/events`, `GET /api/events/search`, and `GET /api/events/images/:id` are public read endpoints. All mutating `/api/events` routes (`POST`, `PUT`, `DELETE`, `add-seats`, `upload-image`) require a valid Bearer token (`401 UNAUTHORIZED`) and `admin` role (`403 FORBIDDEN`).

### `POST /api/events/upload-image`

Uploads a custom event cover image (`PNG`, `JPEG`, or `WebP`, max `2 MB`, validated by binary magic bytes) into MongoDB (`eventimages`) and returns a permanent relative image URL.

- **Auth / Role**: Authenticated + `admin` (`403 FORBIDDEN` for `user`)
- **Body** (`multipart/form-data`):
  - `image` (binary file field, max `2097152` bytes)
- **Success**: `201 Created`

```json
{
  "data": {
    "id": "676532008e1a2b3c4d5e6f10",
    "imageUrl": "/api/events/images/676532008e1a2b3c4d5e6f10",
    "contentType": "image/png",
    "sizeBytes": 14280
  }
}
```

- **Error Codes**:
  - `400 VALIDATION_ERROR`: Missing/empty file, unexpected upload field, or non-PNG/JPEG/WebP binary signature.
  - `401 UNAUTHORIZED` / `403 FORBIDDEN`: Missing auth or non-admin role.
  - `413 PAYLOAD_TOO_LARGE`: Uploaded file exceeds `2 MB`.

---

### `GET /api/events/images/:id`

Serves a stored event cover image binary directly from MongoDB with `Cross-Origin-Resource-Policy: cross-origin` and immutable caching headers.

- **Auth / Role**: Public
- **Error Codes**: `400 VALIDATION_ERROR` (malformed ObjectId), `404 NOT_FOUND` (missing image).

---

### `POST /api/events`

Creates a new upcoming event.

- **Auth / Role**: Authenticated + `admin` (`403 FORBIDDEN` for `user`)
- **Body** (`application/json`):
  - `eventCode` (`string`, trimmed & uppercased, `/^[A-Z0-9-]{3,20}$/`, unique, required)
  - `name` (`string`, trimmed, 2–120 chars, required)
  - `venue` (`string`, trimmed, 2–120 chars, required)
  - `category` (`"concert" | "conference" | "sports" | "theatre" | "other"`, required)
  - `dateTime` (`string`, ISO-8601 datetime with timezone offset, strictly in the future, required)
  - `ticketPrice` (`number`, finite `0..1000000`, max 2 decimal places, required)
  - `seatsAvailable` (`number`, integer `0..100000`, required)
  - `imageUrl` (`string`, optional uploaded `/api/events/images/:id` path or HTTP/HTTPS URL up to 500 chars; on `PUT /api/events/:id`, `null` clears it back to category fallback)
- **Success**: `201 Created`

```json
{
  "data": {
    "id": "676532008e1a2b3c4d5e6f10",
    "eventCode": "CONC-MUM-01",
    "name": "Mumbai Indie Acoustic Night",
    "venue": "NCPA Tata Theatre",
    "category": "concert",
    "dateTime": "2026-12-28T18:00:00.000Z",
    "ticketPrice": 1499.5,
    "seatsAvailable": 200,
    "createdAt": "2026-12-20T10:00:00.000Z",
    "updatedAt": "2026-12-20T10:00:00.000Z"
  }
}
```

- **Error Codes**:
  - `400 VALIDATION_ERROR`: Schema failure or `dateTime` not in the future.
  - `401 UNAUTHORIZED` / `403 FORBIDDEN`: Missing auth or non-admin role.
  - `409 DUPLICATE_EVENT_CODE`: Another event uses the normalized `eventCode`.
- **cURL**:

```bash
curl -X POST http://localhost:5000/api/events \
  -H "Authorization: Bearer $ADMIN_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "eventCode": "CONC-MUM-01",
    "name": "Mumbai Indie Acoustic Night",
    "venue": "NCPA Tata Theatre",
    "category": "concert",
    "dateTime": "2026-12-28T18:00:00.000Z",
    "ticketPrice": 1499.5,
    "seatsAvailable": 200
  }'
```

---

### `GET /api/events`

Lists all upcoming events (`dateTime > now`), ordered ascending by `dateTime`, including sold-out events (`seatsAvailable === 0`).

- **Auth / Role**: Public (no token required)
- **Success**: `200 OK`

```json
{
  "data": [
    {
      "id": "676532008e1a2b3c4d5e6f10",
      "eventCode": "CONC-MUM-01",
      "name": "Mumbai Indie Acoustic Night",
      "venue": "NCPA Tata Theatre",
      "category": "concert",
      "dateTime": "2026-12-28T18:00:00.000Z",
      "ticketPrice": 1499.5,
      "seatsAvailable": 200,
      "createdAt": "2026-12-20T10:00:00.000Z",
      "updatedAt": "2026-12-20T10:00:00.000Z"
    }
  ]
}
```

- **cURL**:

```bash
curl -s http://localhost:5000/api/events
```

---

### `GET /api/events/search`

Searches events using optional AND-combined filters, sorted ascending by `dateTime`. When neither `startDate` nor `endDate` is provided, results default to upcoming events (`dateTime > now`).

- **Auth / Role**: Public (no token required)
- **Query Parameters** (all optional; empty strings ignored):
  - `name` (`string`): Case-insensitive literal substring match on `name` (regex characters escaped).
  - `venue` (`string`): Case-insensitive literal substring match on `venue` (regex characters escaped).
  - `category` (`"concert" | "conference" | "sports" | "theatre" | "other"`): Exact category match.
  - `startDate` (`YYYY-MM-DD` or ISO-8601 datetime with offset): Inclusive lower bound (`YYYY-MM-DD` normalizes to `00:00:00.000Z`).
  - `endDate` (`YYYY-MM-DD` or ISO-8601 datetime with offset): Inclusive upper bound (`YYYY-MM-DD` normalizes to `23:59:59.999Z`).
  - `minPrice` (`number >= 0`): Inclusive minimum `ticketPrice`.
  - `maxPrice` (`number >= 0`): Inclusive maximum `ticketPrice`.
- **Success**: `200 OK` (`{ "data": Event[] }`)
- **Error Codes**:
  - `400 VALIDATION_ERROR`: Invalid query types/values, `startDate > endDate`, `minPrice > maxPrice`, or array/object query injection.
- **cURL**:

```bash
curl -s "http://localhost:5000/api/events/search?category=concert&minPrice=500&maxPrice=2000&startDate=2026-12-25"
```

---

### `PUT /api/events/:id`

Updates mutable fields of an existing event. Supplying `seatsAvailable` in the body is rejected (`400`) — seat inventory must be modified via `POST /api/events/:id/add-seats`. Changing `dateTime` to a non-future timestamp is rejected (`400`), while preserving an existing past event's `dateTime` (or omitting it) is allowed.

- **Auth / Role**: Authenticated + `admin`
- **Path Params**: `id` (24-hex ObjectId)
- **Body** (partial `application/json`): `eventCode`, `name`, `venue`, `category`, `dateTime`, `ticketPrice`
- **Success**: `200 OK` (`{ "data": Event }`)
- **Error Codes**:
  - `400 VALIDATION_ERROR`: Malformed `:id`, invalid field values, `seatsAvailable` present, or new `dateTime <= now`.
  - `401 UNAUTHORIZED` / `403 FORBIDDEN`
  - `404 EVENT_NOT_FOUND`: No event matches `:id`.
  - `409 DUPLICATE_EVENT_CODE`: Updated `eventCode` belongs to another event.
- **cURL**:

```bash
curl -X PUT http://localhost:5000/api/events/676532008e1a2b3c4d5e6f10 \
  -H "Authorization: Bearer $ADMIN_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"ticketPrice": 1750}'
```

---

### `DELETE /api/events/:id`

Deletes an event when no bookings (confirmed or cancelled) exist for it.

- **Auth / Role**: Authenticated + `admin`
- **Path Params**: `id` (24-hex ObjectId)
- **Success**: `204 No Content` (empty response body)
- **Error Codes**:
  - `400 VALIDATION_ERROR`: Malformed `:id`.
  - `401 UNAUTHORIZED` / `403 FORBIDDEN`
  - `404 EVENT_NOT_FOUND`: No event matches `:id`.
  - `409 EVENT_HAS_BOOKINGS`: One or more bookings reference this event.
- **cURL**:

```bash
curl -i -X DELETE http://localhost:5000/api/events/676532008e1a2b3c4d5e6f10 \
  -H "Authorization: Bearer $ADMIN_TOKEN"
```

---

### `POST /api/events/:id/add-seats`

Atomically increments `seatsAvailable` for an event without exceeding `100,000` total available seats.

- **Auth / Role**: Authenticated + `admin`
- **Path Params**: `id` (24-hex ObjectId)
- **Body** (`application/json`):
  - `seats` (`number`, integer `1..100000`, required)
- **Success**: `200 OK` (`{ "data": Event }`)
- **Error Codes**:
  - `400 VALIDATION_ERROR`: Malformed `:id`, invalid `seats`, or `seatsAvailable + seats > 100000`.
  - `401 UNAUTHORIZED` / `403 FORBIDDEN`
  - `404 EVENT_NOT_FOUND`: No event matches `:id`.
- **cURL**:

```bash
curl -X POST http://localhost:5000/api/events/676532008e1a2b3c4d5e6f10/add-seats \
  -H "Authorization: Bearer $ADMIN_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"seats": 50}'
```

---

### `POST /api/events/:id/book`

Atomically reserves seats and creates a confirmed ticket booking. Computes `totalPrice` in integer minor units (`Math.round(pricePerTicket * 100) * tickets / 100`) and snapshots `pricePerTicket` at booking time. Runs seat release compensation if booking persistence fails.

- **Auth / Role**: Authenticated (`user` or `admin`)
- **Path Params**: `id` (24-hex ObjectId)
- **Body** (`application/json`):
  - `tickets` (`number`, strict whole JSON number `>= 1`, required)
- **Success**: `201 Created`

```json
{
  "data": {
    "id": "676532808e1a2b3c4d5e6f20",
    "userId": "6765319f8e1a2b3c4d5e6f01",
    "eventId": "676532008e1a2b3c4d5e6f10",
    "tickets": 3,
    "pricePerTicket": 1499.5,
    "totalPrice": 4498.5,
    "bookedAt": "2026-12-20T10:05:00.000Z",
    "status": "confirmed"
  }
}
```

- **Error Codes**:
  - `400 INVALID_TICKET_COUNT`: `tickets` missing, `<= 0`, non-integer, string, `null`, or object.
  - `400 VALIDATION_ERROR`: Malformed `:id`.
  - `401 UNAUTHORIZED`
  - `404 EVENT_NOT_FOUND`: No event matches `:id`.
  - `409 EVENT_ALREADY_STARTED`: `event.dateTime <= now`.
  - `409 INSUFFICIENT_SEATS`: `tickets > event.seatsAvailable` or sold out.
- **cURL**:

```bash
curl -X POST http://localhost:5000/api/events/676532008e1a2b3c4d5e6f10/book \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"tickets": 3}'
```

---

## Bookings (`/api/bookings`)

All `/api/bookings` routes require a valid Bearer token (`401 UNAUTHORIZED` otherwise).

### `GET /api/bookings/me`

Returns only the authenticated caller's bookings, ordered newest-first (`bookedAt` descending), enriched with an event summary and computed `canCancel` (`status === "confirmed" && event.dateTime > now`).

- **Auth / Role**: Authenticated (`user` or `admin`)
- **Success**: `200 OK`

```json
{
  "data": [
    {
      "id": "676532808e1a2b3c4d5e6f20",
      "userId": "6765319f8e1a2b3c4d5e6f01",
      "eventId": "676532008e1a2b3c4d5e6f10",
      "tickets": 3,
      "pricePerTicket": 1499.5,
      "totalPrice": 4498.5,
      "bookedAt": "2026-12-20T10:05:00.000Z",
      "status": "confirmed",
      "canCancel": true,
      "event": {
        "id": "676532008e1a2b3c4d5e6f10",
        "eventCode": "CONC-MUM-01",
        "name": "Mumbai Indie Acoustic Night",
        "venue": "NCPA Tata Theatre",
        "dateTime": "2026-12-28T18:00:00.000Z"
      }
    }
  ]
}
```

- **Error Codes**:
  - `401 UNAUTHORIZED`
  - `404 EVENT_NOT_FOUND`: Referenced event missing.
- **cURL**:

```bash
curl -s http://localhost:5000/api/bookings/me \
  -H "Authorization: Bearer $TOKEN"
```

---

### `POST /api/bookings/:id/cancel`

Cancels a confirmed booking owned by the caller before the event starts. Atomically transitions `status` from `"confirmed"` to `"cancelled"` (setting `cancelledAt`) before returning `tickets` to `event.seatsAvailable`, and reverts the cancellation if seat restoration fails.

- **Auth / Role**: Authenticated (`user` or `admin`); must be the booking owner (`booking.userId === req.user.id`, otherwise `403 NOT_BOOKING_OWNER` even for an admin)
- **Path Params**: `id` (24-hex ObjectId)
- **Success**: `200 OK`

```json
{
  "data": {
    "id": "676532808e1a2b3c4d5e6f20",
    "userId": "6765319f8e1a2b3c4d5e6f01",
    "eventId": "676532008e1a2b3c4d5e6f10",
    "tickets": 3,
    "pricePerTicket": 1499.5,
    "totalPrice": 4498.5,
    "bookedAt": "2026-12-20T10:05:00.000Z",
    "status": "cancelled",
    "cancelledAt": "2026-12-20T10:15:00.000Z"
  }
}
```

- **Error Codes**:
  - `400 VALIDATION_ERROR`: Malformed `:id`.
  - `401 UNAUTHORIZED`
  - `403 NOT_BOOKING_OWNER`: Caller is not the owner of this booking.
  - `404 BOOKING_NOT_FOUND`: No booking matches `:id`.
  - `404 EVENT_NOT_FOUND`: Associated event not found.
  - `409 BOOKING_ALREADY_CANCELLED`: Booking is already cancelled (including concurrent cancel race).
  - `409 EVENT_ALREADY_STARTED`: `event.dateTime <= now`.
- **cURL**:

```bash
curl -X POST http://localhost:5000/api/bookings/676532808e1a2b3c4d5e6f20/cancel \
  -H "Authorization: Bearer $TOKEN"
```
