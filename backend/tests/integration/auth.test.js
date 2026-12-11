import request from "supertest";
import app from '../../src/app.js';
import {
    connectTestDB,
    clearTestDB,
    disconnectTestDB
} from '../helpers/db.js';

const REGISTER_URL = "/api/auth/register";

const validUser= {
    name:"Test user",
    email:"user@test.com",
    password:"password123"
}

beforeAll( async() => {
    await connectTestDB();
}, 30000);

beforeEach(async () => {
  await clearTestDB();
});

afterAll( async() => {
    await disconnectTestDB();
});

// Verify the standard error response structure
const expectError = (response, statusCode) => {
  expect(response.status).toBe(statusCode);

  expect(response.body).toEqual({
    error: {
      code: expect.any(String),
      message: expect.any(String),
    },
  });
};

describe("POST /api/auth/register", () => {
  // Successful registration
  it("should register a valid user and return user details and token", async () => {
    const response = await request(app)
      .post(REGISTER_URL)
      .send(validUser);

    expect(response.status).toBe(201);

    expect(response.body.user).toEqual({
      id: expect.any(String),
      name: validUser.name,
      email: validUser.email,
      role: "user",
    });

    expect(response.body.token).toEqual(expect.any(String));
    expect(response.body.token).not.toBe("");

    expect(response.body.user).not.toHaveProperty("password");
    expect(response.body.user).not.toHaveProperty("passwordHash");
    expect(response.body).not.toHaveProperty("password");
    expect(response.body).not.toHaveProperty("passwordHash");
  });

  // Duplicate email prevention
  it("should reject registration with an existing email", async () => {
    const firstResponse = await request(app)
      .post(REGISTER_URL)
      .send(validUser);

    expect(firstResponse.status).toBe(201);

    const response = await request(app)
      .post(REGISTER_URL)
      .send(validUser);

    expectError(response, 409);
  });

  // Email uniqueness must be case-insensitive
  it("should reject duplicate emails regardless of case", async () => {
    const firstResponse = await request(app)
      .post(REGISTER_URL)
      .send({
        ...validUser,
        email: "User@Test.com",
      });

    expect(firstResponse.status).toBe(201);
    expect(firstResponse.body.user.email).toBe("user@test.com");

    const response = await request(app)
      .post(REGISTER_URL)
      .send(validUser);

    expectError(response, 409);
  });

  // Required field validation
  it.each(["name", "email", "password"])(
    "should reject registration when %s is missing",
    async (field) => {
      const payload = { ...validUser };
      delete payload[field];

      const response = await request(app)
        .post(REGISTER_URL)
        .send(payload);

      expectError(response, 400);
    }
  );

  // Email format validation
  it("should reject an invalid email format", async () => {
    const response = await request(app)
      .post(REGISTER_URL)
      .send({
        ...validUser,
        email: "invalid-email",
      });

    expectError(response, 400);
  });

  // Minimum password length validation
  it("should reject a password shorter than 6 characters", async () => {
    const response = await request(app)
      .post(REGISTER_URL)
      .send({
        ...validUser,
        password: "12345",
      });

    expectError(response, 400);
  });

  // Prevent privilege escalation through role injection
  it("should assign user role even when admin role is provided", async () => {
    const response = await request(app)
      .post(REGISTER_URL)
      .send({
        ...validUser,
        role: "admin",
      });

    expect(response.status).toBe(201);
    expect(response.body.user.role).toBe("user");
  });
});
