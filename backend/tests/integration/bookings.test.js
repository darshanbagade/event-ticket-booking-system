import request from "supertest";
import mongoose from "mongoose";
import app from "../../src/app.js";
import User from "../../src/models/User.js";
import Event from "../../src/models/Event.js";

import {
  connectTestDB,
  clearTestDB,
  disconnectTestDB,
} from "../helpers/db.js";

const EVENTS_URL = "/api/events";
const BOOKINGS_URL = "/api/bookings";

let adminToken;
let userToken;
let secondUserToken;

// Generate future or past dates
const getDate = (days) => {
  return new Date(Date.now() + days * 86400000).toISOString();
};

beforeAll(async () => {
  await connectTestDB();
}, 30000);

beforeEach(async () => {
  await clearTestDB();

  // Create admin
  await User.create({
    name: "Admin",
    email: "admin@test.com",
    passwordHash: "password123",
    role: "admin",
  });

  const adminResponse = await request(app)
    .post("/api/auth/login")
    .send({
      email: "admin@test.com",
      password: "password123",
    });

  expect(adminResponse.status).toBe(200);
  adminToken = adminResponse.body.token;

  // Register first user
  const userResponse = await request(app)
    .post("/api/auth/register")
    .send({
      name: "First User",
      email: "user@test.com",
      password: "password123",
    });

  expect(userResponse.status).toBe(201);
  userToken = userResponse.body.token;

  // Register second user
  const secondUserResponse = await request(app)
    .post("/api/auth/register")
    .send({
      name: "Second User",
      email: "second@test.com",
      password: "password123",
    });

  expect(secondUserResponse.status).toBe(201);
  secondUserToken = secondUserResponse.body.token;
}, 30000);

afterAll(async () => {
  await disconnectTestDB();
});

// Check standard error response
const expectError = (response, statusCode) => {
  expect(response.status).toBe(statusCode);

  expect(response.body).toEqual({
    error: {
      code: expect.any(String),
      message: expect.any(String),
    },
  });
};

// Generate a valid but nonexistent ID
const getNonexistentId = () => {
  return new mongoose.Types.ObjectId().toString();
};

// Create an event with optional custom fields
const createEvent = async (overrides = {}) => {
  const response = await request(app)
    .post(EVENTS_URL)
    .set("Authorization", `Bearer ${adminToken}`)
    .send({
      eventCode: "EVT001",
      name: "Tech Conference",
      venue: "Nagpur",
      category: "conference",
      date: getDate(5),
      price: 499,
      availableSeats: 100,
      ...overrides,
    });

  expect(response.status).toBe(201);

  return response.body;
};

// Send a booking request
const bookEvent = async (eventId, tickets, token = userToken) => {
  return request(app)
    .post(`${EVENTS_URL}/${eventId}/book`)
    .set("Authorization", `Bearer ${token}`)
    .send({ tickets });
};

// Create a successful booking
const createBooking = async (
  eventId,
  tickets = 2,
  token = userToken
) => {
  const response = await bookEvent(eventId, tickets, token);

  expect(response.status).toBe(201);

  return response.body;
};

// Send a cancellation request
const cancelBooking = async (bookingId, token = userToken) => {
  return request(app)
    .post(`${BOOKINGS_URL}/${bookingId}/cancel`)
    .set("Authorization", `Bearer ${token}`);
};

// Check available seats directly from the database
const expectAvailableSeats = async (eventId, seats) => {
  const event = await Event.findById(eventId);

  expect(event).not.toBeNull();
  expect(event.availableSeats).toBe(seats);
};

describe("POST /api/events/:id/book", () => {
  // Authentication
  it("should reject booking without a token", async () => {
    const event = await createEvent();

    const response = await request(app)
      .post(`${EVENTS_URL}/${event.id}/book`)
      .send({ tickets: 2 });

    expectError(response, 401);
  });

  // Invalid event ID
  it("should reject an invalid event ID", async () => {
    const response = await bookEvent("invalid-id", 2);

    expectError(response, 400);
  });

  // Invalid ticket quantities
  it.each([0, -2, 1.5, "2", null, undefined])(
    "should reject booking with %s tickets",
    async (tickets) => {
      const event = await createEvent();

      const response = await bookEvent(event.id, tickets);

      expectError(response, 400);

      // Seats must remain unchanged
      await expectAvailableSeats(event.id, 100);
    }
  );

  // Event does not exist
  it("should return 404 when the event does not exist", async () => {
    const response = await bookEvent(getNonexistentId(), 2);

    expectError(response, 404);
  });

  // Booking a past event is not allowed
  it("should reject booking when the event has already started", async () => {
    const event = await createEvent();

    // Move the event date into the past
    await Event.findByIdAndUpdate(event.id, {
      date: getDate(-1),
    });

    const response = await bookEvent(event.id, 2);

    expectError(response, 400);

    await expectAvailableSeats(event.id, 100);
  });

  // Insufficient seats
  it("should reject booking when not enough seats are available", async () => {
    const event = await createEvent({
      availableSeats: 2,
    });

    const response = await bookEvent(event.id, 3);

    expectError(response, 409);

    await expectAvailableSeats(event.id, 2);
  });

  // Successful booking
  it("should create a booking and reduce available seats", async () => {
    const event = await createEvent();

    const response = await bookEvent(event.id, 2);

    expect(response.status).toBe(201);

    expect(response.body).toMatchObject({
      id: expect.any(String),
      eventId: event.id,
      tickets: 2,
      totalPrice: event.price * 2,
      bookedAt: expect.any(String),
      status: "confirmed",
    });

    // Check that bookedAt is a valid date
    expect(
      Number.isNaN(Date.parse(response.body.bookedAt))
    ).toBe(false);

    await expectAvailableSeats(event.id, 98);

    // Verify the booking was saved
    const bookingsResponse = await request(app)
      .get(`${BOOKINGS_URL}/me`)
      .set("Authorization", `Bearer ${userToken}`);

    expect(bookingsResponse.status).toBe(200);
    expect(bookingsResponse.body).toHaveLength(1);

    expect(bookingsResponse.body[0]).toMatchObject({
      id: response.body.id,
      tickets: 2,
      totalPrice: event.price * 2,
      bookedAt: response.body.bookedAt,
      status: "confirmed",
    });
  });

  // Prevent concurrent overbooking
  it("should allow only one user to book the last 2 tickets", async () => {
    const event = await createEvent({
      availableSeats: 2,
    });

    const responses = await Promise.all([
      bookEvent(event.id, 2, userToken),
      bookEvent(event.id, 2, secondUserToken),
    ]);

    const statuses = responses
      .map((response) => response.status)
      .sort();

    // Only one booking should succeed
    expect(statuses).toEqual([201, 409]);

    const failedResponse = responses.find(
      (response) => response.status === 409
    );

    expectError(failedResponse, 409);

    // No seats should remain
    await expectAvailableSeats(event.id, 0);
  });
});

describe("GET /api/bookings/me", () => {
  // Authentication
  it("should reject requests without a token", async () => {
    const response = await request(app)
      .get(`${BOOKINGS_URL}/me`);

    expectError(response, 401);
  });

  // Return only the logged-in user's bookings
  it("should return personal bookings with event details", async () => {
    const event = await createEvent();

    const firstBooking = await createBooking(
      event.id,
      2,
      userToken
    );

    const secondBooking = await createBooking(
      event.id,
      3,
      secondUserToken
    );

    const response = await request(app)
      .get(`${BOOKINGS_URL}/me`)
      .set("Authorization", `Bearer ${userToken}`);

    expect(response.status).toBe(200);
    expect(Array.isArray(response.body)).toBe(true);
    expect(response.body).toHaveLength(1);

    expect(response.body[0]).toMatchObject({
      id: firstBooking.id,
      tickets: 2,
      totalPrice: event.price * 2,
      bookedAt: expect.any(String),
      status: "confirmed",
      event: {
        id: event.id,
        eventCode: event.eventCode,
        name: event.name,
        venue: event.venue,
        category: event.category,
        date: event.date,
        price: event.price,
        availableSeats: 95,
      },
    });

    // Another user's booking must not appear
    expect(response.body[0].id).not.toBe(secondBooking.id);
  });
});

describe("POST /api/bookings/:id/cancel", () => {
  // Authentication
  it("should reject cancellation without a token", async () => {
    const response = await request(app)
      .post(`${BOOKINGS_URL}/${getNonexistentId()}/cancel`);

    expectError(response, 401);
  });

  // Invalid booking ID
  it("should reject an invalid booking ID", async () => {
    const response = await cancelBooking("invalid-id");

    expectError(response, 400);
  });

  // Booking does not exist
  it("should return 404 when the booking does not exist", async () => {
    const response = await cancelBooking(getNonexistentId());

    expectError(response, 404);
  });

  // Only the booking owner can cancel
  it("should reject cancellation by another user", async () => {
    const event = await createEvent();
    const booking = await createBooking(event.id);

    const response = await cancelBooking(
      booking.id,
      secondUserToken
    );

    expectError(response, 403);

    await expectAvailableSeats(event.id, 98);
  });

  // Cancellation after event start is not allowed
  it("should reject cancellation when the event has already started", async () => {
    const event = await createEvent();
    const booking = await createBooking(event.id);

    // Move the event date into the past
    await Event.findByIdAndUpdate(event.id, {
      date: getDate(-1),
    });

    const response = await cancelBooking(booking.id);

    expectError(response, 400);

    // Seats must not be restored
    await expectAvailableSeats(event.id, 98);

    // Booking must remain confirmed
    const bookingsResponse = await request(app)
      .get(`${BOOKINGS_URL}/me`)
      .set("Authorization", `Bearer ${userToken}`);

    expect(bookingsResponse.status).toBe(200);

    expect(bookingsResponse.body[0]).toMatchObject({
      id: booking.id,
      status: "confirmed",
    });
  });

  // Successful cancellation
  it("should allow the owner to cancel and restore seats", async () => {
    const event = await createEvent();
    const booking = await createBooking(event.id);

    await expectAvailableSeats(event.id, 98);

    const response = await cancelBooking(booking.id);

    expect(response.status).toBe(200);

    expect(response.body).toMatchObject({
      id: booking.id,
      status: "cancelled",
    });

    // Seats must be restored
    await expectAvailableSeats(event.id, 100);

    // Verify cancellation was saved
    const bookingsResponse = await request(app)
      .get(`${BOOKINGS_URL}/me`)
      .set("Authorization", `Bearer ${userToken}`);

    expect(bookingsResponse.status).toBe(200);
    expect(bookingsResponse.body).toHaveLength(1);

    expect(bookingsResponse.body[0]).toMatchObject({
      id: booking.id,
      status: "cancelled",
    });
  });

  // Prevent double cancellation
  it("should reject cancellation of an already cancelled booking", async () => {
    const event = await createEvent();
    const booking = await createBooking(event.id);

    const firstResponse = await cancelBooking(booking.id);

    expect(firstResponse.status).toBe(200);

    const secondResponse = await cancelBooking(booking.id);

    expect([400, 409]).toContain(secondResponse.status);
    expectError(secondResponse, secondResponse.status);

    // Seats must not be restored twice
    await expectAvailableSeats(event.id, 100);
  });
});
