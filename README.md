# SeatCraft — Event Ticket Booking System

[![SeatCraft CI](https://github.com/darshanbagade/event-ticket-booking-system/actions/workflows/ci.yml/badge.svg)](https://github.com/darshanbagade/event-ticket-booking-system/actions/workflows/ci.yml)
![Node.js](https://img.shields.io/badge/Node.js-20-339933)
![Express](https://img.shields.io/badge/Express-API-000000)
![MongoDB](https://img.shields.io/badge/MongoDB-Atlas-47A248)
![React](https://img.shields.io/badge/React-Vite-61DAFB)
![Testing](https://img.shields.io/badge/Tests-226%20passing-brightgreen)

A full-stack MERN ticket booking application built with test-driven development, role-based access control, and concurrency-safe seat allocation.

**[Live application](https://seatcraft-theta.vercel.app)** · [Backend API health check](https://event-ticket-booking-system-27vq.onrender.com/api/health) · [Source code](https://github.com/darshanbagade/event-ticket-booking-system) · [CI runs](https://github.com/darshanbagade/event-ticket-booking-system/actions/workflows/ci.yml)

### Demo admin account

| Email | Password |
| --- | --- |
| `adminacc@seatcraft.com` | `adminacc` |

Regular users can create an account through the registration page. The demo administrator is shared; please avoid destructive changes to demo data.

> The backend runs on Render's free tier. The first request after inactivity may take approximately 30–50 seconds. Subsequent requests should be faster.

---

## Project overview and engineering highlights

SeatCraft allows authenticated users to discover upcoming events, search and filter the catalog, book tickets, and manage their own bookings. Administrators manage events and seat availability. The main engineering challenge is preserving inventory correctness when multiple users book the same event concurrently.

- **Atomic seat allocation:** MongoDB `findOneAndUpdate` combines the availability and future-date conditions with `$inc` to decrement seats in one atomic document operation.
- **Concurrency protection:** Two users competing for the last available seats cannot both succeed. An integration test verifies one `201` response, one `409` response, and zero remaining seats.
- **Compensating rollback:** If booking persistence fails after seat allocation, the service attempts to restore the deducted seats. This is not a multi-document ACID transaction; process crashes or compensation failures remain a limitation.
- **RBAC and ownership:** JWT authentication protects event and booking routes. Administrative mutations require the admin role; cancellation checks booking ownership.
- **Upcoming-only catalog:** Listing and search exclude past events. Booking also checks the event date on the server, rather than trusting the frontend.
- **Consistent errors:** Application errors use `{ error: { code, message } }` to give clients a predictable response structure.

---

## Architecture and data flow

<img src="docs/screenshots/00-architecture.jpg" alt="SeatCraft System Architecture" width="620" />

The backend separates routes, controllers, services, models, validators and middleware. Controllers handle HTTP requests and responses; services contain business rules; Mongoose models handle persistence. The frontend uses React Router and communicates with the API using JWT-authenticated requests.

### Booking flow

1. Authenticate the caller and validate the requested ticket quantity.
2. Atomically decrement available seats only when the event is upcoming and enough seats remain.
3. Persist the booking with its calculated total price.
4. If persistence fails, attempt to compensate by restoring the seats.
5. Return the confirmed booking; the frontend updates the affected event's availability.

### Concurrent booking of the last seat

<img src="docs/screenshots/00-concurrency-flow.png" alt="Concurrent Booking of the Last Seat" width="620" />

CI runs backend integration tests against an isolated MongoDB 7 service and frontend tests plus the production build in parallel. It does not require Atlas credentials.

**Initial design documents:** [Specification](SPEC.md) · [Architecture](ARCHITECTURE.md)

---

## Live application screenshots

| Search & filters | Upcoming events catalog |
| --- | --- |
| ![Search and filters](docs/screenshots/01-search-filters.jpg) | ![Upcoming events catalog](docs/screenshots/02-events-catalog.jpg) |
| **Booking flow** | **My bookings** |
| ![Booking flow](docs/screenshots/03-booking-flow.jpg) | ![My bookings](docs/screenshots/04-my-bookings.jpg) |
| **Admin dashboard** | **GitHub Actions CI** |
| ![Admin dashboard](docs/screenshots/05-admin-dashboard.jpg) | ![GitHub Actions CI](docs/screenshots/06-ci-pipeline.jpg) |

---

## Features and role matrix

| Capability | Guest | Authenticated user | Admin |
| --- | :---: | :---: | :---: |
| Register / log in | Yes | — | — |
| Browse upcoming events | No | Yes | Yes |
| Search and filter events | No | Yes | Yes |
| Book available tickets | No | Yes | Yes* |
| View own bookings | No | Yes | Yes* |
| Cancel own eligible bookings | No | Yes | Yes* |
| Create, update or delete events | No | No | Yes |
| Add available seats | No | No | Yes |

\* Booking API routes require authentication rather than a user-only role; this describes API permissions, not necessarily admin navigation.

Event categories include technology, music, business, education, entertainment, concert, conference, sports, and theatre. Search supports name, venue, category, date range and price range. Prices are stored in rupees with at most two decimal places; ticket and seat quantities are integers.

---

## REST API reference

Base URL: `https://event-ticket-booking-system-27vq.onrender.com/api`

Protected requests use `Authorization: Bearer <token>`.

| Method | Path (relative to `/api`) | Access | Key rules |
| --- | --- | --- | --- |
| GET | `/health` | Public | Service health check |
| POST | `/auth/register` | Public | Validate registration details; hash password |
| POST | `/auth/login` | Public | Verify credentials; return token and user |
| GET | `/events` | Authenticated | Upcoming events only |
| GET | `/events/search` | Authenticated | Upcoming events matching supplied filters |
| POST | `/events/:id/book` | Authenticated | Positive integer `tickets`; future event; sufficient seats |
| GET | `/bookings/me` | Authenticated | Return caller's bookings with event details |
| POST | `/bookings/:id/cancel` | Owner | Cancel eligible future booking; repeated cancellation is safe |
| POST | `/events` | Admin | Unique event code; valid fields; future date |
| PUT | `/events/:id` | Admin | Validate updated fields; unique event code; future date; invalid ID returns `400`, missing event returns `404` |
| DELETE | `/events/:id` | Admin | Delete event |
| POST | `/events/:id/add-seats` | Admin | Positive integer `seats`; atomic increment |

Search query parameters: `name`, `venue`, `category`, `startDate`, `endDate`, `minPrice`, `maxPrice`.

Event payload fields: `eventCode`, `name`, `venue`, `category`, `date`, `price`, `availableSeats`.

Booking request: `{ "tickets": 2 }`. Add-seats request: `{ "seats": 10 }`.

Typical error statuses include `400` for invalid input or past-event booking, `401` for missing or invalid authentication, `403` for forbidden operations, `404` for missing resources, and `409` for duplicate event codes or insufficient seats.

---

## Test suite and coverage report

| Layer | Tooling | Suites / files | Passing tests |
| --- | --- | ---: | ---: |
| Backend | Jest + Supertest | 5 | 121 |
| Frontend | Vitest + React Testing Library | 5 | 105 |
| **Total** | | **10** | **226** |

Backend tests cover authentication, authorization, health, event validation and management, booking, cancellation, concurrent seat allocation and rollback scenarios. Frontend tests cover authentication pages, catalog filters, booking interactions, booking history and administration. CI also checks the production frontend build.

### Backend coverage

| Statements | Branches | Functions | Lines |
| ---: | ---: | ---: | ---: |
| 90.93% | 84.44% | 96.82% | 91.1% |

The 244.7s local run executed over the network against MongoDB Atlas, whereas GitHub Actions CI runs the same suite against an ephemeral local `mongo:7` container, avoiding remote database latency.

These are measured local Jest results, not a CI coverage threshold. Coverage includes the test helper shown in the report. Uncovered branches remain, particularly in error handling and service failure paths. Frontend coverage percentages were not measured in the supplied run.

<details>
<summary>Backend coverage table and test summary (recorded output)</summary>

```text
------------------------|---------|----------|---------|---------|---------------------
File                    | % Stmts | % Branch | % Funcs | % Lines | Uncovered Line #s
------------------------|---------|----------|---------|---------|---------------------
All files               |   90.93 |    84.44 |   96.82 |    91.1 |
 src                    |     100 |      100 |     100 |     100 |
  app.js                |     100 |      100 |     100 |     100 |
 src/config             |   85.71 |    44.44 |     100 |   85.71 |
  db.js                 |      80 |    33.33 |     100 |      80 | 6
  env.js                |     100 |       50 |     100 |     100 | 6-11
 src/controllers        |   88.33 |      100 |   91.66 |   88.33 |
  auth.controller.js    |     100 |      100 |     100 |     100 |
  booking.controller.js |   93.33 |      100 |     100 |   93.33 | 29
  event.controller.js   |   82.85 |      100 |   85.71 |   82.85 | 29,40,46-51
 src/middleware         |      76 |    68.75 |     100 |      76 |
  auth.middleware.js    |   93.75 |       90 |     100 |   93.75 | 18
  errorHandler.js       |   44.44 |    33.33 |     100 |   44.44 | 5,19-31
 src/models             |   91.66 |       50 |     100 |     100 |
  Booking.js            |     100 |      100 |     100 |     100 |
  Event.js              |     100 |      100 |     100 |     100 |
  User.js               |    87.5 |       50 |     100 |     100 | 34
 src/routes             |     100 |      100 |     100 |     100 |
  auth.routes.js        |     100 |      100 |     100 |     100 |
  booking.routes.js     |     100 |      100 |     100 |     100 |
  event.routes.js       |     100 |      100 |     100 |     100 |
 src/services           |      90 |       86 |   96.15 |   89.78 |
  auth.service.js       |   88.46 |       75 |     100 |    87.5 | 50-54
  booking.service.js    |   86.27 |    83.33 |     100 |      86 | 107-111,187,207-227
  event.service.js      |   93.65 |    91.66 |   91.66 |   93.65 | 144-148,200
 src/utils              |     100 |        0 |     100 |     100 |
  AppError.js           |     100 |        0 |     100 |     100 | 2
 src/validators         |   98.78 |    93.68 |     100 |   98.78 |
  auth.validator.js     |     100 |    91.66 |     100 |     100 | 4,31
  booking.validator.js  |     100 |     87.5 |     100 |     100 | 13
  event.validator.js    |   98.11 |    95.23 |     100 |   98.11 | 109
 tests/helpers          |   78.94 |    66.66 |     100 |   78.94 |
  db.js                 |   78.94 |    66.66 |     100 |   78.94 | 10,16,24-25
------------------------|---------|----------|---------|---------|---------------------

Test Suites: 5 passed, 5 total
Tests:       121 passed, 121 total
Snapshots:   0 total
Time:        244.748 s
Ran all test suites.
```

</details>

<details>
<summary>Frontend test results (recorded output excerpts)</summary>

```text
 RUN  v5.1.2 D:/Code/event-ticket-booking-system/frontend
 ✓ src/pages/__tests__/AuthPages.test.jsx (13 tests) 12468ms
 ✓ src/pages/__tests__/EventDashboard.test.jsx (13 tests) 12641ms
 ✓ src/pages/__tests__/MyBookings.test.jsx (16 tests) 2591ms
 ✓ src/pages/__tests__/BookingFlow.test.jsx (18 tests) 7197ms
 ✓ src/pages/__tests__/AdminPanel.test.jsx (45 tests) 50898ms

 Test Files  5 passed (5)
      Tests  105 passed (105)
   Start at  13:14:37
   Duration  62.01s (tests 64%, environment 26%, setup 5%, import 4%, transform 1%)

Environment  jsdom was created 5 times · 34.72s total, 26% of tracked time
             create it once per worker with pool: 'vmThreads' (keeps per-file isolation) or isolate: false (shares it across files)
             learn more: https://vitest.dev/guide/improving-performance#test-environments
```

</details>

---

## TDD workflow and Git discipline

I followed Red → Green → Refactor rather than treating tests as a final verification step.

1. **Red:** Define expected behavior in tests, run them, and commit the failing tests before implementing the change.
2. **Green:** Implement the behavior and rerun both the new tests and existing regression suites.
3. **Refactor:** Improve readability and remove deprecated patterns while preserving passing tests.

For example, the updated booking suite initially reported 19 failures and 3 passes. I committed the test changes before implementing the booking behavior, then reached 117 passing backend tests across the full suite. Later validation changes brought the backend total to 121.

AI-assisted commits use `Co-authored-by:` trailers to acknowledge assistance. The commit history is the evidence for the actual sequence and attribution, rather than a reconstructed list of idealized commits.

[Commit history](https://github.com/darshanbagade/event-ticket-booking-system/commits/main/) · [CI workflow](.github/workflows/ci.yml)

---

## Local setup and seeding guide

Prerequisites: Node.js 20, npm, Git and a running MongoDB instance (local MongoDB 7 is suitable).

```bash
git clone https://github.com/darshanbagade/event-ticket-booking-system.git
cd event-ticket-booking-system
cd backend
npm ci
```

Create `backend/.env` with the following local-only example:

```dotenv
PORT=5000
MONGODB_URI=mongodb://127.0.0.1:27017/seatcraft_dev
MONGODB_TEST_URI=mongodb://127.0.0.1:27017/seatcraft_test
JWT_SECRET=replace-with-a-long-random-local-secret
JWT_EXPIRES_IN=1d
FRONTEND_ORIGIN=http://localhost:5173
ADMIN_NAME=Local Admin
ADMIN_EMAIL=admin@example.com
ADMIN_PASSWORD=replace-with-a-local-password
```

| Variable | Purpose |
| --- | --- |
| `PORT` | API port |
| `MONGODB_URI` | Application database connection |
| `MONGODB_TEST_URI` | Dedicated integration-test database |
| `JWT_SECRET` | JWT signing secret |
| `JWT_EXPIRES_IN` | Token lifetime |
| `FRONTEND_ORIGIN` | Allowed frontend origin |
| `ADMIN_NAME` | Admin seed name |
| `ADMIN_EMAIL` | Admin seed email |
| `ADMIN_PASSWORD` | Admin seed password |

Never point the test URI at production data. Keep `.env` files and real secrets out of Git.

From `backend/`, seed the local database and start the API:

```bash
npm run create-admin
npm run seed:events
npm run dev
```

The admin and event seed scripts are designed to avoid duplicate records when rerun. Event seeding includes upcoming events with low availability and sold-out examples.

Open a second terminal at the repository root:

```bash
cd frontend
npm ci
```

Create `frontend/.env`:

```dotenv
VITE_API_URL=http://localhost:5000/api
```

| Variable | Purpose |
| --- | --- |
| `VITE_API_URL` | Backend API base URL; defaults to `http://localhost:5000/api` |

```bash
npm run dev
```

Open `http://localhost:5173`.

### Run tests locally

From the repository root:

```bash
cd backend
npm test
npm run test:coverage
cd ../frontend
npm test
npm run build
```

The frontend `npm test` script uses `vitest run`, so it exits after a single run without requiring `--run`.

---

## My AI Usage

I used ChatGPT as a development partner for coding, TDD, implementation suggestions, refactoring and CI assistance. I used Gemini for planning, architecture and deployment review. I used the terminal, Jest, Vitest, Git and GitHub Actions to check the resulting behavior rather than relying on AI-generated explanations as proof of correctness.

Specific examples of how I directed and reviewed the work:

- **Booking correctness:** I specified the expected responses for insufficient seats, past events and concurrent bookings, ran the failing tests, and committed them before requesting implementation changes.
- **Regression protection:** I explicitly required new booking changes to preserve existing event, authentication and health tests.
- **Validation consistency:** I required future-date validation on the backend and corresponding admin form validation on the frontend.
- **Maintenance:** After observing Mongoose's deprecation warning, I searched for `new: true`, replaced it with `returnDocument: 'after'`, reran tests and committed the refactor separately.
- **Deployment:** I specified the actual environment variables and required CI to use a local MongoDB service instead of Atlas. I also added a Vercel SPA rewrite to support refreshing client-side routes.

AI assistance did not replace my responsibility for defining requirements, reviewing changes, running tests and making engineering decisions. Passing tests provide evidence for tested behavior, not proof that every possible failure is covered.

The raw, unedited AI conversations are available in [prompts/](prompts/). They document the development process, including iterations and corrections.

---

## Engineering trade-offs and future enhancements

| Decision | Current approach and rationale | Limitation / next step |
| --- | --- | --- |
| Authentication | Single stateless JWT with a one-day lifetime; stored in localStorage. Simple client/server authentication without a session store. | XSS can expose the token; revocation is limited. Move to short-lived access tokens and rotated HttpOnly refresh cookies with revocation and appropriate CSRF protection. |
| Event catalog | Upcoming-only listing and search for authenticated users, including administrators using the same catalog. | Add an admin-only `?status=upcoming\|past\|all` filter for historical management without changing the public-facing catalog rules. |
| Hosting | React on Vercel and Express on Render, with MongoDB Atlas for persistence. Independent frontend and backend deployments. | Cross-origin configuration and Render cold starts add operational complexity. Consider always-on hosting if latency requirements justify it. |
| Booking consistency | Atomic inventory update plus compensating rollback, avoiding multi-document transactions. | A crash between writes or failed compensation can leave inconsistent data. Evaluate transactions or durable reconciliation for stronger guarantees. |

The current implementation prioritizes explicit business rules, regression protection and a small operational footprint. Future work should preserve those guarantees while addressing the identified limitations.