import request from "supertest";
import { app } from "../app";
import { cleanupTodos, disconnectDb } from "../tests/helpers";

describe("todos routes", () => {
  const email = "todos-test@test.com";
  const password = "password123";

  let token: string;
  let userId: string;

  beforeAll(async () => {
    const res = await request(app)
      .post("/api/v1/auth/register")
      .send({ email, password });

    token = res.body.data.token;
    userId = res.body.data.user.id;
  });

  afterEach(async () => {
    await cleanupTodos();
  });

  afterAll(async () => {
    await disconnectDb();
  });

  const authHeader = () => ({ Authorization: `Bearer ${token}` });

  describe("POST /api/v1/todos", () => {
    it("creates a todo", async () => {
      const res = await request(app)
        .post("/api/v1/todos")
        .set(authHeader())
        .send({ title: "Test todo" });

      expect(res.status).toBe(201);
      expect(res.body.data.id).toBeDefined();
      expect(res.body.data.title).toBe("Test todo");
      expect(res.body.data.userId).toBe(userId);
    });

    it("returns 400 if title is missing", async () => {
      const res = await request(app)
        .post("/api/v1/todos")
        .set(authHeader())
        .send({});

      expect(res.status).toBe(400);
    });

    it("returns 401 without a token", async () => {
      const res = await request(app)
        .post("/api/v1/todos")
        .send({ title: "Test todo" });

      expect(res.status).toBe(401);
    });
  });

  describe("GET /api/v1/todos", () => {
    it("returns the user's todos", async () => {
      await request(app).post("/api/v1/todos").set(authHeader()).send({ title: "Todo 1" });
      await request(app).post("/api/v1/todos").set(authHeader()).send({ title: "Todo 2" });

      const res = await request(app).get("/api/v1/todos").set(authHeader());

      expect(res.status).toBe(200);
      expect(res.body.data).toHaveLength(2);
    });

    it("returns 401 without a token", async () => {
      const res = await request(app).get("/api/v1/todos");
      expect(res.status).toBe(401);
    });
  });

  describe("PATCH /api/v1/todos/:id", () => {
    it("updates a todo", async () => {
      const created = await request(app)
        .post("/api/v1/todos")
        .set(authHeader())
        .send({ title: "Original" });

      const res = await request(app)
        .patch(`/api/v1/todos/${created.body.data.id}`)
        .set(authHeader())
        .send({ title: "Updated" });

      expect(res.status).toBe(200);
      expect(res.body.data.title).toBe("Updated");
    });

    it("returns 404 for a non-existent todo", async () => {
      const res = await request(app)
        .patch("/api/v1/todos/nonexistent-id")
        .set(authHeader())
        .send({ title: "Updated" });

      expect(res.status).toBe(404);
    });
  });

  describe("DELETE /api/v1/todos/:id", () => {
    it("soft deletes a todo", async () => {
      const created = await request(app)
        .post("/api/v1/todos")
        .set(authHeader())
        .send({ title: "To delete" });

      const res = await request(app)
        .delete(`/api/v1/todos/${created.body.data.id}`)
        .set(authHeader());

      expect(res.status).toBe(200);
      expect(res.body.data.id).toBe(created.body.data.id);

      const todos = await request(app).get("/api/v1/todos").set(authHeader());
      expect(todos.body.data).toHaveLength(0);
    });

    it("returns 404 for a non-existent todo", async () => {
      const res = await request(app)
        .delete("/api/v1/todos/nonexistent-id")
        .set(authHeader());

      expect(res.status).toBe(404);
    });
  });
});
