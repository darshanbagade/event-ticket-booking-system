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

let adminToken;
let userToken;

// Generate a date relative to today
const getDate = (days) => {
  return new Date(Date.now() + days * 86400000).toISOString();
};

// Default valid event
const validEvent = {
  eventCode: "EVT001",
  name: "Tech Conference",
  venue: "Nagpur",
  category: "conference",
  date: getDate(5),
  price: 499,
  availableSeats: 100,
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

  // Register normal user
  const userResponse = await request(app)
    .post("/api/auth/register")
    .send({
      name: "Normal User",
      email: "user@test.com",
      password: "password123",
    });

  expect(userResponse.status).toBe(201);
  userToken = userResponse.body.token;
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

// Create an event with optional custom fields
const createEvent = async (overrides = {}) => {
  const response = await request(app)
    .post(EVENTS_URL)
    .set("Authorization", `Bearer ${adminToken}`)
    .send({ ...validEvent, ...overrides });

  expect(response.status).toBe(201);

  return response.body;
};

// Generate a valid but nonexistent ID
const getNonexistentId = () => {
  return new mongoose.Types.ObjectId().toString();
};

describe("POST /api/events", () => {
  // Authentication
  it("should reject requests without a token", async () => {
    const response = await request(app)
      .post(EVENTS_URL)
      .send(validEvent);

    expectError(response, 401);
  });

  // Authorization
  it("should reject normal users from creating events", async () => {
    const response = await request(app)
      .post(EVENTS_URL)
      .set("Authorization", `Bearer ${userToken}`)
      .send(validEvent);

    expectError(response, 403);
  });

  // Required fields
  it.each([
    "eventCode",
    "name",
    "venue",
    "category",
    "date",
    "price",
    "availableSeats",
  ])("should reject missing %s", async (field) => {
    const payload = { ...validEvent };

    delete payload[field];

    const response = await request(app)
      .post(EVENTS_URL)
      .set("Authorization", `Bearer ${adminToken}`)
      .send(payload);

    expectError(response, 400);
  });

  // Invalid field values
  it.each([
    ["empty eventCode", { eventCode: "" }],
    ["empty name", { name: "" }],
    ["empty venue", { venue: "" }],
    ["empty category", { category: "" }],
    ["invalid date", { date: "invalid-date" }],
    ["negative price", { price: -100 }],
    ["invalid price type", { price: "499" }],
    ["negative seats", { availableSeats: -5 }],
    ["fractional seats", { availableSeats: 2.5 }],
  ])("should reject %s", async (description, payload) => {
    const response = await request(app)
      .post(EVENTS_URL)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ ...validEvent, ...payload });

    expectError(response, 400);
  });

  // Unique event code
  it("should reject duplicate eventCode", async () => {
    await createEvent();

    const response = await request(app)
      .post(EVENTS_URL)
      .set("Authorization", `Bearer ${adminToken}`)
      .send(validEvent);

    expectError(response, 409);
  });

  // Successful creation
  it("should allow an admin to create an event", async () => {
    const response = await request(app)
      .post(EVENTS_URL)
      .set("Authorization", `Bearer ${adminToken}`)
      .send(validEvent);

    expect(response.status).toBe(201);

    expect(response.body).toMatchObject({
      id: expect.any(String),
      ...validEvent,
    });
  });
});

describe("GET /api/events", () => {
  // Authentication
  it("should reject requests without a token", async () => {
    const response = await request(app).get(EVENTS_URL);

    expectError(response, 401);
  });

  it("should reject an invalid token", async () => {
    const response = await request(app)
      .get(EVENTS_URL)
      .set("Authorization", "Bearer invalid-token");

    expectError(response, 401);
  });

  // Return only future events
  it("should return upcoming events and exclude past events", async () => {
    const upcomingEvent = await createEvent();

    // Insert a past event directly into the database
    await Event.create({
      ...validEvent,
      eventCode: "EVT002",
      name: "Past Conference",
      date: getDate(-5),
    });

    const response = await request(app)
      .get(EVENTS_URL)
      .set("Authorization", `Bearer ${userToken}`);

    expect(response.status).toBe(200);
    expect(Array.isArray(response.body)).toBe(true);
    expect(response.body).toHaveLength(1);
    expect(response.body[0]).toMatchObject(upcomingEvent);
  });

  // No upcoming events
  it("should return an empty array when no events exist", async () => {
    const response = await request(app)
      .get(EVENTS_URL)
      .set("Authorization", `Bearer ${userToken}`);

    expect(response.status).toBe(200);
    expect(response.body).toEqual([]);
  });

  it("should reject creating an event with a past date", async () => {
    const response = await request(app)
      .post("/api/events")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        eventCode: "PAST001",
        name: "Past Event",
        venue: "Main Hall",
        category: "Technology",
        date: new Date(Date.now() - 86400000).toISOString(),
        price: 500,
        availableSeats: 50,
      });

    expect(response.status).toBe(400);
    expect(response.body.error.message).toMatch(/future/i);
  });

  it("should reject creating an event with the current date and time", async () => {
    const response = await request(app)
      .post("/api/events")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        eventCode: "NOW001",
        name: "Current Time Event",
        venue: "Main Hall",
        category: "Technology",
        date: new Date().toISOString(),
        price: 500,
        availableSeats: 50,
      });

    expect(response.status).toBe(400);
    expect(response.body.error.message).toMatch(/future/i);
  });
});

describe("GET /api/events/search", () => {
  // Create events for search testing
  beforeEach(async () => {
    await createEvent();

    await createEvent({
      eventCode: "EVT002",
      name: "Music Concert",
      venue: "Mumbai",
      category: "concert",
      date: getDate(10),
      price: 999,
    });

    await createEvent({
      eventCode: "EVT003",
      name: "Cricket Match",
      venue: "Pune",
      category: "sports",
      date: getDate(15),
      price: 1499,
    });

    // Past event matching the first event's details
    await Event.create({
      ...validEvent,
      eventCode: "EVT004",
      date: getDate(-5),
    });
  });

  // Authentication
  it("should reject search without a token", async () => {
    const response = await request(app)
      .get(`${EVENTS_URL}/search`);

    expectError(response, 401);
  });

  // Filter by name, venue or category
  it.each([
    ["name", "Tech Conference", "EVT001"],
    ["venue", "Mumbai", "EVT002"],
    ["category", "sports", "EVT003"],
  ])("should filter events by %s", async (field, value, eventCode) => {
    const response = await request(app)
      .get(`${EVENTS_URL}/search`)
      .set("Authorization", `Bearer ${userToken}`)
      .query({ [field]: value });

    expect(response.status).toBe(200);
    expect(response.body).toHaveLength(1);
    expect(response.body[0].eventCode).toBe(eventCode);
  });

  // Filter by date range
  it("should filter events by date range", async () => {
    const response = await request(app)
      .get(`${EVENTS_URL}/search`)
      .set("Authorization", `Bearer ${userToken}`)
      .query({
        startDate: getDate(8),
        endDate: getDate(12),
      });

    expect(response.status).toBe(200);
    expect(response.body).toHaveLength(1);
    expect(response.body[0].eventCode).toBe("EVT002");
  });

  // Filter by price range
  it("should filter events by price range", async () => {
    const response = await request(app)
      .get(`${EVENTS_URL}/search`)
      .set("Authorization", `Bearer ${userToken}`)
      .query({
        minPrice: 800,
        maxPrice: 1200,
      });

    expect(response.status).toBe(200);
    expect(response.body).toHaveLength(1);
    expect(response.body[0].eventCode).toBe("EVT002");
  });

  // Apply multiple filters together
  it("should support multiple search filters", async () => {
    const response = await request(app)
      .get(`${EVENTS_URL}/search`)
      .set("Authorization", `Bearer ${userToken}`)
      .query({
        venue: "Mumbai",
        category: "concert",
        minPrice: 500,
        maxPrice: 1500,
      });

    expect(response.status).toBe(200);
    expect(response.body).toHaveLength(1);
    expect(response.body[0].eventCode).toBe("EVT002");
  });

  // Search must exclude past events
  it("should exclude past events from search results", async () => {
    const response = await request(app)
      .get(`${EVENTS_URL}/search`)
      .set("Authorization", `Bearer ${userToken}`)
      .query({ name: "Tech Conference" });

    expect(response.status).toBe(200);
    expect(response.body).toHaveLength(1);
    expect(response.body[0].eventCode).toBe("EVT001");
  });

  // No matching events
  it("should return an empty array when no events match", async () => {
    const response = await request(app)
      .get(`${EVENTS_URL}/search`)
      .set("Authorization", `Bearer ${userToken}`)
      .query({ name: "Nonexistent Event" });

    expect(response.status).toBe(200);
    expect(response.body).toEqual([]);
  });

  // Invalid search filters
  it.each([
    ["invalid start date", { startDate: "invalid-date" }],
    ["invalid end date", { endDate: "invalid-date" }],
    ["negative minimum price", { minPrice: -100 }],
    ["negative maximum price", { maxPrice: -100 }],
    ["invalid price", { minPrice: "abc" }],
    ["reversed price range", { minPrice: 1000, maxPrice: 500 }],
    [
      "reversed date range",
      { startDate: getDate(15), endDate: getDate(5) },
    ],
  ])("should reject %s", async (description, filters) => {
    const response = await request(app)
      .get(`${EVENTS_URL}/search`)
      .set("Authorization", `Bearer ${userToken}`)
      .query(filters);

    expectError(response, 400);
  });
});

describe("PUT /api/events/:id", () => {
  // Authentication
  it("should reject updates without a token", async () => {
    const response = await request(app)
      .put(`${EVENTS_URL}/${getNonexistentId()}`)
      .send(validEvent);

    expectError(response, 401);
  });

  // Authorization
  it("should reject normal users from updating events", async () => {
    const event = await createEvent();

    const response = await request(app)
      .put(`${EVENTS_URL}/${event.id}`)
      .set("Authorization", `Bearer ${userToken}`)
      .send(validEvent);

    expectError(response, 403);
  });

  // Invalid event ID
  it("should reject an invalid event ID", async () => {
    const response = await request(app)
      .put(`${EVENTS_URL}/invalid-id`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send(validEvent);

    expectError(response, 400);
  });

  // Event does not exist
  it("should return 404 when the event does not exist", async () => {
    const response = await request(app)
      .put(`${EVENTS_URL}/${getNonexistentId()}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send(validEvent);

    expectError(response, 404);
  });

  // Invalid update values
  it.each([
    ["empty eventCode", { eventCode: "" }],
    ["empty name", { name: "" }],
    ["empty venue", { venue: "" }],
    ["empty category", { category: "" }],
    ["invalid date", { date: "invalid-date" }],
    ["negative price", { price: -100 }],
    ["negative seats", { availableSeats: -5 }],
    ["fractional seats", { availableSeats: 2.5 }],
  ])("should reject %s", async (description, payload) => {
    const event = await createEvent();

    const response = await request(app)
      .put(`${EVENTS_URL}/${event.id}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ ...validEvent, ...payload });

    expectError(response, 400);
  });

  // Duplicate event code
  it("should reject updating to an existing eventCode", async () => {
    const event = await createEvent();

    await createEvent({
      eventCode: "EVT002",
      name: "Music Concert",
    });

    const response = await request(app)
      .put(`${EVENTS_URL}/${event.id}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        ...validEvent,
        eventCode: "EVT002",
      });

    expectError(response, 409);
  });

  // Successful update
  it("should allow an admin to update event details", async () => {
    const event = await createEvent();

    const updatedEvent = {
      ...validEvent,
      eventCode: "EVT005",
      name: "Updated Conference",
      venue: "Mumbai",
      category: "conference",
      date: getDate(20),
      price: 699,
    };

    const response = await request(app)
      .put(`${EVENTS_URL}/${event.id}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send(updatedEvent);

    expect(response.status).toBe(200);

    expect(response.body).toMatchObject({
      id: event.id,
      ...updatedEvent,
    });

    // Verify changes were saved
    const savedEvent = await Event.findById(event.id);

    expect(savedEvent.eventCode).toBe("EVT005");
    expect(savedEvent.name).toBe("Updated Conference");
    expect(savedEvent.price).toBe(699);
  });

  // Keeping the same eventCode is allowed
  it("should allow updating without changing eventCode", async () => {
    const event = await createEvent();

    const response = await request(app)
      .put(`${EVENTS_URL}/${event.id}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        ...validEvent,
        price: 799,
      });

    expect(response.status).toBe(200);
    expect(response.body.eventCode).toBe(event.eventCode);
    expect(response.body.price).toBe(799);
  });

  it("should reject updating an event to a past date", async () => {
    const created = await request(app)
      .post("/api/events")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        eventCode: "UPDP001",
        name: "Future Event",
        venue: "Main Hall",
        category: "Technology",
        date: new Date(Date.now() + 7 * 86400000).toISOString(),
        price: 500,
        availableSeats: 50,
      });

    const eventId = created.body.id || created.body._id;

    const response = await request(app)
      .put(`/api/events/${eventId}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        eventCode: "UPDP001",
        name: "Future Event",
        venue: "Main Hall",
        category: "Technology",
        date: new Date(Date.now() - 86400000).toISOString(),
        price: 500,
        availableSeats: 50,
      });

    expect(response.status).toBe(400);
    expect(response.body.error.message).toMatch(/future/i);
  });

  it("should reject updating an event to the current date and time", async () => {
    const created = await request(app)
      .post("/api/events")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        eventCode: "UPDN001",
        name: "Future Event Two",
        venue: "Main Hall",
        category: "Technology",
        date: new Date(Date.now() + 7 * 86400000).toISOString(),
        price: 500,
        availableSeats: 50,
      });

    const eventId = created.body.id || created.body._id;

    const response = await request(app)
      .put(`/api/events/${eventId}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        eventCode: "UPDN001",
        name: "Future Event Two",
        venue: "Main Hall",
        category: "Technology",
        date: new Date().toISOString(),
        price: 500,
        availableSeats: 50,
      });

    expect(response.status).toBe(400);
    expect(response.body.error.message).toMatch(/future/i);
  });
});

describe("DELETE /api/events/:id", () => {
  // Authentication
  it("should reject deletion without a token", async () => {
    const response = await request(app)
      .delete(`${EVENTS_URL}/${getNonexistentId()}`);

    expectError(response, 401);
  });

  // Authorization
  it("should reject normal users from deleting events", async () => {
    const event = await createEvent();

    const response = await request(app)
      .delete(`${EVENTS_URL}/${event.id}`)
      .set("Authorization", `Bearer ${userToken}`);

    expectError(response, 403);
  });

  // Invalid event ID
  it("should reject an invalid event ID", async () => {
    const response = await request(app)
      .delete(`${EVENTS_URL}/invalid-id`)
      .set("Authorization", `Bearer ${adminToken}`);

    expectError(response, 400);
  });

  // Event does not exist
  it("should return 404 when the event does not exist", async () => {
    const response = await request(app)
      .delete(`${EVENTS_URL}/${getNonexistentId()}`)
      .set("Authorization", `Bearer ${adminToken}`);

    expectError(response, 404);
  });

  // Successful deletion
  it("should allow an admin to delete an event", async () => {
    const event = await createEvent();

    const response = await request(app)
      .delete(`${EVENTS_URL}/${event.id}`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(response.status).toBe(200);

    // Verify event was deleted
    const deletedEvent = await Event.findById(event.id);

    expect(deletedEvent).toBeNull();
  });
});

describe("POST /api/events/:id/add-seats", () => {
  // Authentication
  it("should reject requests without a token", async () => {
    const response = await request(app)
      .post(`${EVENTS_URL}/${getNonexistentId()}/add-seats`)
      .send({ seats: 50 });

    expectError(response, 401);
  });

  // Authorization
  it("should reject normal users from adding seats", async () => {
    const event = await createEvent();

    const response = await request(app)
      .post(`${EVENTS_URL}/${event.id}/add-seats`)
      .set("Authorization", `Bearer ${userToken}`)
      .send({ seats: 50 });

    expectError(response, 403);
  });

  // Invalid event ID
  it("should reject an invalid event ID", async () => {
    const response = await request(app)
      .post(`${EVENTS_URL}/invalid-id/add-seats`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ seats: 50 });

    expectError(response, 400);
  });

  // Event does not exist
  it("should return 404 when the event does not exist", async () => {
    const response = await request(app)
      .post(`${EVENTS_URL}/${getNonexistentId()}/add-seats`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ seats: 50 });

    expectError(response, 404);
  });

  // Invalid seat quantities
  it.each([0, -10, 2.5, "50", null, undefined])(
    "should reject adding %s seats",
    async (seats) => {
      const event = await createEvent();

      const response = await request(app)
        .post(`${EVENTS_URL}/${event.id}/add-seats`)
        .set("Authorization", `Bearer ${adminToken}`)
        .send({ seats });

      expectError(response, 400);

      // Invalid request must not change seats
      const savedEvent = await Event.findById(event.id);

      expect(savedEvent.availableSeats).toBe(100);
    }
  );

  // Successful seat addition
  it("should allow an admin to add seats", async () => {
    const event = await createEvent();

    const response = await request(app)
      .post(`${EVENTS_URL}/${event.id}/add-seats`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ seats: 50 });

    expect(response.status).toBe(200);
    expect(response.body.availableSeats).toBe(150);

    // Verify seats were saved
    const savedEvent = await Event.findById(event.id);

    expect(savedEvent.availableSeats).toBe(150);
  });

  // Prevent lost updates during concurrent requests
  it("should add seats atomically during parallel requests", async () => {
    const event = await createEvent();

    const responses = await Promise.all([
      request(app)
        .post(`${EVENTS_URL}/${event.id}/add-seats`)
        .set("Authorization", `Bearer ${adminToken}`)
        .send({ seats: 50 }),

      request(app)
        .post(`${EVENTS_URL}/${event.id}/add-seats`)
        .set("Authorization", `Bearer ${adminToken}`)
        .send({ seats: 30 }),
    ]);

    expect(responses[0].status).toBe(200);
    expect(responses[1].status).toBe(200);

    // Both seat additions must be saved
    const savedEvent = await Event.findById(event.id);

    expect(savedEvent.availableSeats).toBe(180);
  });
});