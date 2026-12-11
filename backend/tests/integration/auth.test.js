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


describe("POST /api/auth/login", () => {
  const LOGIN_URL = "/api/auth/login";

  // Register a user before testing login
  const registerTestUser = async () => {
    const response = await request(app)
      .post(REGISTER_URL)
      .send(validUser);

    expect(response.status).toBe(201);

    return response.body.user;
  };

  // Successful login
  it("should login a registered user and return user details and token", async () => {
    const registeredUser = await registerTestUser();

    const response = await request(app)
      .post(LOGIN_URL)
      .send({
        email: validUser.email,
        password: validUser.password,
      });

    expect(response.status).toBe(200);

    expect(response.body.user).toEqual({
      id: registeredUser.id,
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

  // Case-insensitive email login
  it("should login regardless of email case", async () => {
    await registerTestUser();

    const response = await request(app)
      .post(LOGIN_URL)
      .send({
        email: "User@Test.com",
        password: validUser.password,
      });

    expect(response.status).toBe(200);
    expect(response.body.user.email).toBe(validUser.email);
  });

  // Incorrect password
  it("should reject login with an incorrect password", async () => {
    await registerTestUser();

    const response = await request(app)
      .post(LOGIN_URL)
      .send({
        email: validUser.email,
        password: "wrongpassword",
      });

    expectError(response, 401);
  });

  // Prevent email enumeration through error responses
  it("should return the same error for an unregistered email and wrong password", async () => {
    await registerTestUser();

    const wrongPasswordResponse = await request(app)
      .post(LOGIN_URL)
      .send({
        email: validUser.email,
        password: "wrongpassword",
      });

    const response = await request(app)
      .post(LOGIN_URL)
      .send({
        email: "unknown@test.com",
        password: validUser.password,
      });

    expectError(wrongPasswordResponse, 401);
    expectError(response, 401);

    expect(response.body).toEqual(wrongPasswordResponse.body);
  });

  // Required field validation
  it.each(["email", "password"])(
    "should reject login when %s is missing",
    async (field) => {
      const payload = {
        email: validUser.email,
        password: validUser.password,
      };

      delete payload[field];

      const response = await request(app)
        .post(LOGIN_URL)
        .send(payload);

      expectError(response, 400);
    }
  );
});