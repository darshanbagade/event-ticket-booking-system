import express from "express";
import request from "supertest";
import jwt from "jsonwebtoken";
import env from "../../src/config/env.js";
import errorHandler from "../../src/middleware/errorHandler.js";
import {
  authenticate,
  requireAdmin,
} from "../../src/middleware/auth.middleware.js";

// Temporary Express app used only inside this test file to test both middlewares
const createTestApp = () => {
  const app = express();

  app.get("/protected", authenticate, (req, res) => {
    res.status(200).json({ user: req.user });
  });

  app.get("/admin", authenticate, requireAdmin, (req, res) => {
    res.status(200).json({ ok: true, user: req.user });
  });

  app.use(errorHandler);
  return app;
};

const app = createTestApp();

const expectError = (response, statusCode) => {
  expect(response.status).toBe(statusCode);
  expect(response.body).toEqual({
    error: {
      code: expect.any(String),
      message: expect.any(String),
    },
  });
};

const signToken = (payload, secret = env.JWT_SECRET, options = {}) =>
  jwt.sign(payload, secret, options);

describe("Auth & Admin Middleware", () => {
  it("should return 401 when Authorization header is missing", async () => {
    const response = await request(app).get("/protected");
    expectError(response, 401);
  });

  it("should return 401 when Authorization header format is invalid", async () => {
    const token = signToken({ userId: "user123", role: "user" });

    const response = await request(app)
      .get("/protected")
      .set("Authorization", `Token ${token}`);

    expectError(response, 401);
  });

  it("should return 401 when token is invalid or signed with wrong secret", async () => {
    const badToken = signToken(
      { userId: "user123", role: "user" },
      "wrong-secret"
    );

    const response = await request(app)
      .get("/protected")
      .set("Authorization", `Bearer ${badToken}`);

    expectError(response, 401);
  });

  it("should return 401 when token is expired", async () => {
    const expiredToken = signToken(
      { userId: "user123", role: "user" },
      env.JWT_SECRET,
      { expiresIn: "-1s" }
    );

    const response = await request(app)
      .get("/protected")
      .set("Authorization", `Bearer ${expiredToken}`);

    expectError(response, 401);
  });

  it("should allow valid user token on /protected and attach req.user", async () => {
    const token = signToken({ userId: "user123", role: "user" });

    const response = await request(app)
      .get("/protected")
      .set("Authorization", `Bearer ${token}`);

    expect(response.status).toBe(200);
    expect(response.body.user).toEqual({
      userId: "user123",
      role: "user",
    });
  });

  it("should return 403 when a normal user accesses /admin", async () => {
    const userToken = signToken({ userId: "user123", role: "user" });

    const response = await request(app)
      .get("/admin")
      .set("Authorization", `Bearer ${userToken}`);

    expectError(response, 403);
  });

  it("should allow an admin token on /admin", async () => {
    const adminToken = signToken({ userId: "admin123", role: "admin" });

    const response = await request(app)
      .get("/admin")
      .set("Authorization", `Bearer ${adminToken}`);

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      ok: true,
      user: {
        userId: "admin123",
        role: "admin",
      },
    });
  });
});