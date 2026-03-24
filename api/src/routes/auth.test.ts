import request from "supertest";
import { app } from "../app";
import { cleanupUsers, disconnectDb } from "../tests/helpers";

describe("Auth routes", () => {
  const email = "auth-test@test.com";
  const password = "password123";

  afterEach(async () => {
    await cleanupUsers();
  });

  afterAll(async () => {
    await disconnectDb();
  });

  describe("POST /api/v1/auth/register", () => {

    it("registers a new user and returns a token", async () => {
      const res = await request(app)
        .post("/api/v1/auth/register")
        .send({ email, password });

      expect(res.status).toBe(201);
      expect(res.body.data.token).toBeDefined();
      expect(res.body.data.user.email).toBe(email);
      expect(res.body.data.user.password).toBeUndefined();
    });

    it("returns 409 if email is already taken", async () => {
      await request(app)
        .post("/api/v1/auth/register")
        .send({ email, password });

      const res = await request(app)
        .post("/api/v1/auth/register")
        .send({ email, password });

      expect(res.status).toBe(409);
    });

    it("returns 400 if email is invalid", async () => {
      const res = await request(app)
        .post("/api/v1/auth/register")
        .send({ email: "not-an-email", password });

      expect(res.status).toBe(400);
    });

    it("returns 400 if password is too short", async () => {
      const res = await request(app)
        .post("/api/v1/auth/register")
        .send({ email, password: "short" });

      expect(res.status).toBe(400);
    });
  });

  describe("POST /api/v1/auth/login", () => {
    beforeEach(async () => {
      await request(app)
        .post("/api/v1/auth/register")
        .send({ email, password });
    });

    it("logs in and returns a token", async () => {
      const res = await request(app)
        .post("/api/v1/auth/login")
        .send({ email, password });

      expect(res.status).toBe(200);
      expect(res.body.data.token).toBeDefined();
    });

    it("returns 401 for wrong password", async () => {
      const res = await request(app)
        .post("/api/v1/auth/login")
        .send({ email, password: "wrongpassword" });

      expect(res.status).toBe(401);
    });

    it("returns 401 for non-existent email", async () => {
      const res = await request(app)
        .post("/api/v1/auth/login")
        .send({ email: "nobody@test.com", password });

      expect(res.status).toBe(401);
    });
  });
});
