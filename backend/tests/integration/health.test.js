import request from "supertest";
import mongoose from "mongoose";
import app from "../../src/app.js";
import {
  connectTestDB,
  disconnectTestDB,
} from "../helpers/db.js";

beforeAll(async () => {
  await connectTestDB();
}, 30000);

afterAll(async () => {
  await disconnectTestDB();
});

describe("GET /api/health", () => {
  it("should return 200 and verify database connection", async () => {
    expect(mongoose.connection.readyState).toBe(1);

    const response = await request(app).get("/api/health");

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ status: "ok" });
  });
});