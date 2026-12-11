import request from "supertest";
import mongoose from "mongoose";
import app from "../../src/app.js";
import User from "../../src/models/User.js";
import {
  connectTestDB,
  clearTestDB,
  disconnectTestDB,
} from "../helpers/db.js";

const BOOKINGS_URL = "/api/bookings";
const EVENTS_URL = "/api/events";

let adminToken;
let userToken;
let secondUserToken;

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

// Verify standard error response
const expectError = (response, statusCode) => {
  expect(response.status).toBe(statusCode);

  expect(response.body).toEqual({
    error: {
      code: expect.any(String),
      message: expect.any(String),
    },
  });
};

// Create an event with the given number of seats
const createEvent = async (totalSeats = 100) => {
  const response = await request(app)
    .post(EVENTS_URL)
    .set("Authorization", `Bearer ${adminToken}`)
    .send({
      title: "Tech Conference",
      description: "A conference for developers",
      date: new Date(Date.now() + 86400000).toISOString(),
      location: "Nagpur",
      totalSeats,
      price: 499,
    });

  expect(response.status).toBe(201);

  return response.body;
};

// Send a booking request
const bookEvent = async (eventId, seats, token = userToken) => {
  return request(app)
    .post(BOOKINGS_URL)
    .set("Authorization", `Bearer ${token}`)
    .send({ eventId, seats });
};

// Create a successful booking
const createBooking = async (eventId, seats = 2, token = userToken) => {
  const response = await bookEvent(eventId, seats, token);

  expect(response.status).toBe(201);

  return response.body;
};

// Check remaining seats on an event
const expectAvailableSeats = async (eventId, seats) => {
  const response = await request(app)
    .get(`${EVENTS_URL}/${eventId}`);

  expect(response.status).toBe(200);
  expect(response.body.availableSeats).toBe(seats);
};

describe("POST /api/bookings", () => {
  // Authentication check
  it("should reject booking without a token", async () => {
    const event = await createEvent();

    const response = await request(app)
      .post(BOOKINGS_URL)
      .send({ eventId: event.id, seats: 2 });

    expectError(response, 401);
  });

  // Invalid event ID
  it("should reject an invalid event ID", async () => {
    const response = await bookEvent("invalid-id", 2);

    expectError(response, 400);
  });

  // Invalid seat quantities
  it.each([0, -2, 1.5])(
    "should reject booking with %s seats",
    async (seats) => {
      const event = await createEvent();

      const response = await bookEvent(event.id, seats);

      expectError(response, 400);

      // Invalid booking must not reduce seats
      await expectAvailableSeats(event.id, 100);
    }
  );

  // Event does not exist
  it("should return 404 when the event does not exist", async () => {
    const eventId = new mongoose.Types.ObjectId().toString();

    const response = await bookEvent(eventId, 2);

    expectError(response, 404);
  });

  // Insufficient seats
  it("should reject booking when not enough seats are available", async () => {
    const event = await createEvent(2);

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
      seats: 2,
      totalPrice: event.price * 2,
      status: "confirmed",
    });

    await expectAvailableSeats(event.id, 98);
  });

  // Prevent overbooking during concurrent requests
  it("should allow only one user to book the last 2 seats", async () => {
    const event = await createEvent(2);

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

    await expectAvailableSeats(event.id, 0);
  });
});

describe("GET /api/bookings/me", () => {
  // Authentication check
  it("should reject requests without a token", async () => {
    const response = await request(app)
      .get(`${BOOKINGS_URL}/me`);

    expectError(response, 401);
  });

  // Users should only see their own bookings
  it("should return only the logged-in user's bookings", async () => {
    const event = await createEvent();

    const firstBooking = await createBooking(event.id, 2, userToken);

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
      eventId: event.id,
      seats: 2,
      totalPrice: event.price * 2,
      status: "confirmed",
    });

    expect(response.body[0].id).not.toBe(secondBooking.id);
  });
});

describe("DELETE /api/bookings/:id", () => {
  // Authentication check
  it("should reject cancellation without a token", async () => {
    const event = await createEvent();
    const booking = await createBooking(event.id);

    const response = await request(app)
      .delete(`${BOOKINGS_URL}/${booking.id}`);

    expectError(response, 401);
  });

  // Invalid booking ID
  it("should return 400 for an invalid booking ID", async () => {
    const response = await request(app)
      .delete(`${BOOKINGS_URL}/invalid-id`)
      .set("Authorization", `Bearer ${userToken}`);

    expectError(response, 400);
  });

  // Booking does not exist
  it("should return 404 when the booking does not exist", async () => {
    const id = new mongoose.Types.ObjectId().toString();

    const response = await request(app)
      .delete(`${BOOKINGS_URL}/${id}`)
      .set("Authorization", `Bearer ${userToken}`);

    expectError(response, 404);
  });

  // Only the booking owner can cancel
  it("should reject cancellation by another user", async () => {
    const event = await createEvent();
    const booking = await createBooking(event.id);

    const response = await request(app)
      .delete(`${BOOKINGS_URL}/${booking.id}`)
      .set("Authorization", `Bearer ${secondUserToken}`);

    expectError(response, 403);

    await expectAvailableSeats(event.id, 98);
  });

  // Successful cancellation
  it("should allow the owner to cancel and restore seats", async () => {
    const event = await createEvent();
    const booking = await createBooking(event.id);

    await expectAvailableSeats(event.id, 98);

    const response = await request(app)
      .delete(`${BOOKINGS_URL}/${booking.id}`)
      .set("Authorization", `Bearer ${userToken}`);

    expect(response.status).toBe(200);

    await expectAvailableSeats(event.id, 100);
  });

  // Prevent double cancellation
  it("should reject cancellation of an already cancelled booking", async () => {
    const event = await createEvent();
    const booking = await createBooking(event.id);

    const firstResponse = await request(app)
      .delete(`${BOOKINGS_URL}/${booking.id}`)
      .set("Authorization", `Bearer ${userToken}`);

    expect(firstResponse.status).toBe(200);

    const response = await request(app)
      .delete(`${BOOKINGS_URL}/${booking.id}`)
      .set("Authorization", `Bearer ${userToken}`);

    expect([400, 409]).toContain(response.status);
    expectError(response, response.status);

    // Seats must not be restored twice
    await expectAvailableSeats(event.id, 100);
  });
});