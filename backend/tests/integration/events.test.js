import request from "supertest";
import mongoose from "mongoose";
import app from "../../src/app.js";
import User from "../../src/models/User.js";
import {
  connectTestDB,
  clearTestDB,
  disconnectTestDB,
} from "../helpers/db.js";

const EVENTS_URL = "/api/events";

const validEvent = {
  title: "Tech Conference",
  description: "A conference for developers",
  date: new Date(Date.now() + 86400000).toISOString(),
  location: "Nagpur",
  totalSeats: 100,
  price: 499,
};

let adminToken;
let userToken;

beforeAll(async () => {
  await connectTestDB();
}, 30000);

beforeEach(async () => {
  await clearTestDB();

  // Create an admin directly in the database
  await User.create({
    name: "Admin",
    email: "admin@test.com",
    passwordHash: "password123",
    role: "admin",
  });

  // Login as admin
  const adminResponse = await request(app)
    .post("/api/auth/login")
    .send({
      email: "admin@test.com",
      password: "password123",
    });

  expect(adminResponse.status).toBe(200);
  adminToken = adminResponse.body.token;

  // Register a normal user
  const userResponse = await request(app)
    .post("/api/auth/register")
    .send({
      name: "Test User",
      email: "user@test.com",
      password: "password123",
    });

  expect(userResponse.status).toBe(201);
  userToken = userResponse.body.token;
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

// Create an event using the admin token
const createEvent = async () => {
  const response = await request(app)
    .post(EVENTS_URL)
    .set("Authorization", `Bearer ${adminToken}`)
    .send(validEvent);

  expect(response.status).toBe(201);

  return response.body;
};

describe("POST /api/events", () => {
  // Authentication check
  it("should reject requests without a token", async () => {
    const response = await request(app)
      .post(EVENTS_URL)
      .send(validEvent);

    expectError(response, 401);
  });

  // Authorization check
  it("should reject normal users from creating events", async () => {
    const response = await request(app)
      .post(EVENTS_URL)
      .set("Authorization", `Bearer ${userToken}`)
      .send(validEvent);

    expectError(response, 403);
  });

  // Required field validation
  it.each([
    "title",
    "description",
    "date",
    "location",
    "totalSeats",
    "price",
  ])("should reject event creation when %s is missing", async (field) => {
    const payload = { ...validEvent };
    delete payload[field];

    const response = await request(app)
      .post(EVENTS_URL)
      .set("Authorization", `Bearer ${adminToken}`)
      .send(payload);

    expectError(response, 400);
  });

  // Successful event creation
  it("should allow an admin to create an event", async () => {
    const response = await request(app)
      .post(EVENTS_URL)
      .set("Authorization", `Bearer ${adminToken}`)
      .send(validEvent);

    expect(response.status).toBe(201);

    expect(response.body).toMatchObject({
      ...validEvent,
      availableSeats: validEvent.totalSeats,
    });
  });
});

describe("GET /api/events", () => {
  // Public access without authentication
  it("should return the list of events without a token", async () => {
    await createEvent();

    const response = await request(app).get(EVENTS_URL);

    expect(response.status).toBe(200);
    expect(Array.isArray(response.body)).toBe(true);
    expect(response.body).toHaveLength(1);

    expect(response.body[0]).toMatchObject({
      ...validEvent,
      availableSeats: validEvent.totalSeats,
    });
  });
});

describe("GET /api/events/:id", () => {
  // Fetch an existing event
  it("should return an event by its ID", async () => {
    const event = await createEvent();

    const response = await request(app)
      .get(`${EVENTS_URL}/${event.id}`);

    expect(response.status).toBe(200);

    expect(response.body).toMatchObject({
      id: event.id,
      ...validEvent,
      availableSeats: validEvent.totalSeats,
    });
  });

  // Valid ID but event does not exist
  it("should return 404 when the event does not exist", async () => {
    const id = new mongoose.Types.ObjectId().toString();

    const response = await request(app)
      .get(`${EVENTS_URL}/${id}`);

    expectError(response, 404);
  });

  // Invalid MongoDB ObjectId
  it("should return 400 when the event ID is invalid", async () => {
    const response = await request(app)
      .get(`${EVENTS_URL}/invalid-id`);

    expectError(response, 400);
  });
});