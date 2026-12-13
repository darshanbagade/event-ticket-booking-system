# Event Ticket Booking System — Architecture

> **Design-stage document:** Written upfront before TDD implementation. During development, several details were simplified or renamed—specifically API fields (`date`, `price`, `availableSeats`, `startDate`/`endDate`), backend filenames (`User.js`, `Event.js`, `Booking.js`, `auth.middleware.js`), and concurrency control (direct atomic `findOneAndUpdate` + compensating rollback instead of an extra event mutation guard). Refer to [README.md](README.md) for the authoritative implemented API and architecture.

## Approach
A modular monolith: React + Tailwind client, Express REST API, Mongoose and MongoDB (Atlas or standalone). Keep business rules in services and persistence in models. No microservices, queues, cache or separate repository layer required.

## Folder structure
```text
project/
  SPEC.md
  ARCHITECTURE.md
  prompts/
  backend/
    src/
      app.js
      server.js
      config/
        db.js
        env.js
      routes/
        auth.routes.js
        event.routes.js
        booking.routes.js
      controllers/
        auth.controller.js
        event.controller.js
        booking.controller.js
      services/
        auth.service.js
        event.service.js
        booking.service.js
      models/
        user.model.js
        event.model.js
        booking.model.js
      middleware/
        authenticate.js
        authorize.js
        validate.js
        errorHandler.js
      validators/
        auth.validator.js
        event.validator.js
        booking.validator.js
      utils/
        AppError.js
    tests/
      integration/
        auth.test.js
        events.test.js
        bookings.test.js
        concurrency.test.js
      helpers/
        db.js
        fixtures.js
    scripts/
      seedAdmin.js
    .env.example
    package.json
  frontend/
    src/
      api/
      components/
      pages/
      context/
      routes/
      App.jsx
      main.jsx
    package.json
  .gitignore
```

## Responsibilities
- Routes: endpoint mapping and middleware composition; register /events/search before any competing parameter route.
- Middleware/validators: authenticate, authorize, validate raw request types and allowlisted fields; central error mapping.
- Controllers: translate HTTP input into service arguments and service results into HTTP responses. No business rules or direct database writes.
- Services: ownership, eligibility, conditional writes and compensation, pricing, seat operations and cross-collection invariants. No Express req/res dependencies.
- Models: schema constraints, references and indexes. Do not rely on Mongoose casting or update validators alone for numeric safety; $inc needs explicit guards.
- app.js: configure and export Express app without listening or connecting automatically. server.js: validate environment, connect database, ensure required indexes, start listener and handle shutdown.
- Frontend: API client, auth state, route guards, event/search views, admin management and personal booking history. Client validation is for UX only. Login returns token and sanitized user including role. Persist the JWT in localStorage and attach it as a Bearer token; restore auth state on reload using token claims for UI only. Clear expired/invalid tokens; no refresh flow. localStorage is accessible to injected JavaScript, so XSS can steal tokens. Avoid unsafe HTML rendering and use a restrictive CSP in deployment. Server is authoritative.

## Request flow
Client -> route -> authentication -> authorization (when required) -> validation -> controller -> service -> Mongoose -> MongoDB. Errors flow to central error middleware.

## Consistency and compensation
Use atomic conditional updates and compensating writes, without transactions. This works on Atlas and standalone MongoDB.

### Booking
- Validate input; acquire the event mutation guard described below.
- Use findOneAndUpdate with event ID, dateTime > server time and seatsAvailable >= tickets; decrement using $inc and return the matched price.
- If no match, reject without creating a booking. Compute totalPrice in rupees using safe integer hundredths for intermediate arithmetic, then convert back to a two-decimal rupee number. Validate price precision and safe range before writing the booking.
- Insert the confirmed booking. On definitive insertion failure (or invalid computed total), restore seats using atomic $inc without a date restriction. Return success only after both writes succeed.

### Cancellation
- Acquire the same event guard. Conditionally change confirmed to cancelled using booking ID and owner.
- Restore seats using atomic $inc with dateTime > server time and an overflow guard. If restoration definitively fails, conditionally revert cancelled to confirmed before releasing the guard.
- Concurrent cancellation must not restore seats twice.

### Admin mutations and event guard
- Use an internal event mutation guard (an operation ID field acquired by conditional atomic update) to serialize booking, cancellation, deletion, rescheduling and other admin event writes across server instances. Contending requests may receive 409 and retry. Release only using the owning operation ID after completion or successful compensation.
- Under the guard, reject deletion/rescheduling if any booking exists. Delete only the guarded event; no upsert. Seat addition uses guarded $inc; metadata updates use an explicit allowlist.
- Unique eventCode is enforced by the database index; map duplicate key errors to 409.
- The guard is internal, not an API field. Do not automatically expire it while a write may still be running. A crash can leave it held; manual reconciliation is required before clearing it.

### Trade-off
Single-document writes are atomic; the overall workflow is not. A crash, ambiguous write result or failed compensation can leave partial state or temporarily block an event. Do not blindly compensate or retry an ambiguous write: log operation IDs and affected records, retain the guard and reconcile before further mutations. Intermediate states may be visible to reads. This is weaker than transactions but avoids replica-set setup. The guard also reduces concurrency per event.

## Indexes
| Collection | Index | Purpose |
|---|---|---|
| User | email unique | Registration and login |
| Event | eventCode unique | Uniqueness |
| Event | dateTime, _id | Upcoming listing and ordering |
| Booking | user, bookedAt descending | Personal history |
| Booking | event | Deletion/rescheduling checks |

Substring regex search may scan many documents; do not claim ordinary indexes make it efficient. Add indexes only after measuring query needs. No search infrastructure in current scope.

## Security and configuration
Hash passwords with bcrypt and enforce a reasonable password length including bcrypt's byte limit. Validate email and normalize consistently. Sign JWT with strong environment secret, explicit algorithm and expiry; validate signature, expiry and claims. Server controls role; authorize admin routes from trusted identity. Use HTTPS in deployment, restricted CORS origins, bounded JSON payload and text lengths. Never log passwords or tokens. Use environment variables for database URI, JWT secret, token expiry, port and frontend origin. Keep secrets out of Git.

## TDD strategy
Use Jest + Supertest against a real, separate MongoDB test database (standalone or Atlas). Import app without binding a port. Connect once per suite/process as appropriate; ensure unique indexes are ready before tests. Use dedicated test URI and explicit database-name guard before destructive cleanup. Run integration suites serially initially; clear documents between tests while retaining indexes. Close connections after tests. Use fixtures for users, admin, events and bookings. Use controlled clock injection for exact-start tests and real concurrent requests for race tests.

| Order | Test group | Main cases |
|---|---|---|
| 1 | Auth | Register/login, duplicate email, invalid credentials, role injection, JWT expiry, role checks |
| 2 | Events | CRUD, duplicate code create/update, invalid IDs/fields, upcoming list, search ranges and combinations |
| 3 | Booking | Success, exact capacity, invalid quantities, insufficient seats, past/exact-start, price snapshot, own history |
| 4 | Cancellation | Owner, non-owner, past/exact-start, repeat cancellation, seat restoration |
| 5 | Admin inventory and restrictions | Add seats, overflow, blocked direct edits, deletion/rescheduling with bookings |
| 6 | Concurrency and rollback | Last seat, competing quantities, double cancellation, booking vs deletion/rescheduling, booking vs seat addition, duplicate codes, forced failure after first write |

For concurrency tests, issue independent requests concurrently; assert both HTTP results and final database state. For rollback tests, inject a controlled failure at the second write while keeping real MongoDB; verify successful compensation restores state. Also test failed compensation and guard contention. Do not rely on timing sleeps alone to prove races; coordinate operations where necessary.

## Known limitations and decisions
- Compensation is best-effort, not ACID; crash recovery requires manual reconciliation.
- Request retries after a lost response may create duplicate bookings; idempotency keys are not in scope.
- Eligibility is evaluated at conditional operation time, not guaranteed at workflow completion. Server clocks must be accurate.
- No pagination, payment, token refresh, audit history or capacity ceiling beyond safe integer range. seatsAvailable is inventory, not total venue capacity.