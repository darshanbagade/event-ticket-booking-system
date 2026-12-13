# Event Ticket Booking System — Specification

> **Design-stage document:** Written upfront before TDD implementation. During development, several details were simplified or renamed—specifically API fields (`date`, `price`, `availableSeats`, `startDate`/`endDate`), backend filenames (`User.js`, `Event.js`, `Booking.js`, `auth.middleware.js`), and concurrency control (direct atomic `findOneAndUpdate` + compensating rollback instead of an extra event mutation guard). Refer to [README.md](README.md) for the authoritative implemented API and architecture.

## Scope
MERN application with JWT registration/login, admin event management, upcoming event listing/search, booking, seat addition, personal booking history and cancellation. No payment, refresh-token, refund, notification or seat-selection features.

## Conventions
- Public registration accepts name, email and password; server assigns user role. Seed the initial admin privately. Both roles may use authenticated booking endpoints.
- Use Bearer access tokens with expiry. Normalize email to lowercase; trim eventCode and treat it as case-sensitive.
- Use MongoDB ObjectIds and UTC timestamps. Store and return prices as rupee numbers, non-negative with at most two decimal places. Require safe integer quantities and seat increments; reject monetary values or totals outside the safe cent-precision range.
- Upcoming means dateTime strictly greater than server time. Evaluate eligibility at the conditional database operation, not client time. A multi-write operation may finish after that instant.
- Allow repeated bookings by the same user. No retry deduplication guarantee; a repeated successful request is a new booking.
- Reject event deletion and dateTime changes if any booking exists, including cancelled bookings. Other event metadata and price may change; historical totalPrice does not change. Reject direct seat changes via PUT.
- Require future dates on creation and when changing dateTime. Initial seats may be zero; price may be zero. Require nonempty trimmed name, venue, category and eventCode.

The frontend persists the access token in localStorage and sends it as a Bearer token. Login returns the sanitized user, including role.

## Data models
| Collection | Fields |
|---|---|
| User | _id, name, email (unique), passwordHash, role (user/admin) |
| Event | _id, eventCode (unique), name, venue, category, dateTime, ticketPrice, seatsAvailable |
| Booking | _id, user (User reference), event (Event reference), tickets, totalPrice, bookedAt, status (confirmed/cancelled) |

Booking fields are immutable except status. Server generates IDs, bookedAt, owner, totalPrice and status. Never expose passwordHash. Reject unexpected writable fields; do not pass raw client objects to database filters or updates.

## API contract
All routes except registration and login require a valid JWT. JSON request and response bodies; successful deletion returns no body. Successful reads return arrays or objects; errors use `{ "error": { "code": "...", "message": "..." } }`.

| Method and path | Access | Input / behavior | Success |
|---|---|---|---|
| POST /api/auth/register | Public | name, email, password; ignore any role in body (always assign "user") | 201 { token, user } (excluding password/passwordHash) |
| POST /api/auth/login | Public | email, password | 200 { token, user } (user without passwordHash) |
| POST /api/events | Admin | eventCode, name, venue, category, dateTime, ticketPrice, seatsAvailable | 201 event |
| GET /api/events | Authenticated | Upcoming events sorted by dateTime then _id | 200 events |
| GET /api/events/search | Authenticated | Optional name, venue, category, from, to, minPrice, maxPrice | 200 events |
| PUT /api/events/:id | Admin | Partial update of allowed event metadata; no seatsAvailable | 200 event |
| DELETE /api/events/:id | Admin | Only when no bookings exist | 204 |
| POST /api/events/:id/book | Authenticated | tickets | 201 booking |
| POST /api/events/:id/add-seats | Admin | seats | 200 event |
| GET /api/bookings/me | Authenticated | Own bookings, including cancelled, newest first | 200 bookings |
| POST /api/bookings/:id/cancel | Owner | No body required | 200 cancelled booking |

Search combines filters with AND. Name and venue are case-insensitive literal substring matches; category is case-insensitive exact match. Date and price bounds are inclusive, subject to the upcoming-only rule. Accept ISO 8601 timestamps with timezone. Reject invalid or reversed ranges and unknown query keys. Empty filters return all upcoming events. Escape regex metacharacters and bound text lengths. No pagination required in this scope; large lists are a known limitation.

## Booking rules
1. Validate tickets as a JSON number, safe integer >= 1; reject strings, fractions, null and missing values.
2. Atomically and conditionally decrement event seats only if the event exists, is upcoming and has sufficient seats.
3. Calculate totalPrice from the matched event price and tickets, rounded to two decimal places; reject unsafe totals. Create confirmed booking with authenticated user and server timestamp.
4. If booking creation definitively fails, restore the decremented seats with atomic $inc. Invalid requests must not change inventory or create bookings. Compensation is not a cross-document atomic guarantee; see ARCHITECTURE.md.

## Cancellation rules
Only owner may cancel a confirmed booking before the event starts. Conditionally transition confirmed to cancelled using owner and booking ID; conditionally increment the referenced event seats only while upcoming. If restoration definitively fails, conditionally revert the status to confirmed. A second cancellation must fail without changing seats. Keep cancelled record.

## Seat addition
Require positive safe integer seats. Atomically increment seatsAvailable with a guard against overflow. Admin only. No additional date restriction is imposed on seat addition because none was requested.

## Errors
| Status | Meaning |
|---|---|
| 400 | Invalid body, query, ID, disallowed field or numeric overflow |
| 401 | Missing/invalid/expired token or invalid login credentials |
| 403 | Insufficient role or booking not owned by caller |
| 404 | Valid ID but resource not found |
| 409 | Duplicate email/eventCode, insufficient seats, event started, already cancelled, event has bookings preventing deletion/rescheduling |
| 500 | Unexpected internal failure; generic response, no stack trace |

For conditional failures, diagnostic reads may distinguish reasons but can observe a newer state under concurrency. Never use diagnostic reads to authorize an unconditional write.

## Acceptance criteria
- All protected routes reject unauthenticated callers; admin routes reject normal users; registration cannot elevate privileges.
- Database unique indexes enforce email and eventCode, including concurrent create/update.
- Invalid booking or seat addition inputs do not mutate inventory.
- Past and exact-start events cannot be booked or cancelled.
- Concurrent bookings never produce negative inventory; last-seat race yields exactly one successful booking.
- Definitive booking insertion failure triggers seat restoration; definitive seat restoration failure triggers status rollback. Test successful compensation and report compensation failures.
- Concurrent cancellation restores seats exactly once; non-owner cancellation never mutates data.
- Price updates never change existing totalPrice; booking uses price from its successful conditional update.
- Serialize booking, cancellation and admin mutations per event using the database guard described in ARCHITECTURE.md.
- Search obeys all filter combinations; personal history never leaks another user's bookings.