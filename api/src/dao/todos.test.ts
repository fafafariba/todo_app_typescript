import { prisma } from "../lib/prisma";
import { todosDao } from "./todos";
import { usersDao } from "./users";
import { Priority } from "@shared/types";
import { cleanupTodos, disconnectDb } from "../tests/helpers";

describe("todosDao", () => {
  const email = "test@test.com";
  const password = "hashedpassword";

  let userId: string;

  beforeAll(async () => {
    const user = await usersDao.create({ email, password });
    userId = user.id;
  });

  afterAll(async () => {
    await disconnectDb();
  });

  afterEach(async () => {
    await cleanupTodos();
  });

  describe("create", () => {
    it("creates a todo with required fields", async () => {
      const todo = await todosDao.create({
        userId,
        title: "Test todo",
        priority: Priority.MEDIUM,
      });

      expect(todo.id).toBeDefined();
      expect(todo.createdAt).toBeInstanceOf(Date);
      expect(todo.updatedAt).toBeInstanceOf(Date);
      expect(todo.title).toBe("Test todo");
      expect(todo.priority).toBe(Priority.MEDIUM);
      expect(todo.userId).toBe(userId);
      expect(todo.completedAt).toBeNull();
      expect(todo.deletedAt).toBeNull();
    });

    it("creates a todo with optional fields", async () => {
      const dueDate = new Date("2026-12-31");
      const todo = await todosDao.create({
        userId,
        title: "Test todo",
        priority: Priority.HIGH,
        description: "A description",
        dueDate,
      });

      expect(todo.description).toBe("A description");
      expect(todo.dueDate).toEqual(dueDate);
    });
  });

  describe("findMany", () => {
    it("returns empty array if no todos", async () => {
      const todos = await todosDao.findMany(userId);
      expect(todos).toHaveLength(0);
    });

    it("returns only the user's todos", async () => {
      const otherUser = await usersDao.create({
        email: "other@test.com",
        password,
      });

      const [myTodo] = await Promise.all([
        todosDao.create({ userId, title: "My todo", priority: Priority.MEDIUM }),
        todosDao.create({ userId: otherUser.id, title: "Other todo", priority: Priority.MEDIUM }),
      ]);

      const todos = await todosDao.findMany(userId);

      expect(todos).toHaveLength(1);
      expect(todos[0].id).toBe(myTodo.id);

      await prisma.user.delete({ where: { id: otherUser.id } });
    });

    it("excludes soft deleted todos", async () => {
      const todo = await todosDao.create({ userId, title: "To delete", priority: Priority.MEDIUM });
      await todosDao.softDelete({ id: todo.id, userId });

      const todos = await todosDao.findMany(userId);
      expect(todos).toHaveLength(0);
    });
  });

  describe("update", () => {
    it("updates todo fields", async () => {
      const todo = await todosDao.create({ userId, title: "Original", priority: Priority.LOW });

      const updated = await todosDao.update({
        id: todo.id,
        userId,
        data: { title: "Updated", priority: Priority.HIGH },
      });

      expect(updated?.title).toBe("Updated");
      expect(updated?.priority).toBe(Priority.HIGH);
    });

    it("returns null if todo does not exist", async () => {
      const result = await todosDao.update({
        id: "nonexistent-id",
        userId,
        data: { title: "Updated" },
      });

      expect(result).toBeNull();
    });

    it("returns null if todo belongs to another user", async () => {
      const otherUser = await usersDao.create({
        email: "another@test.com",
        password,
      });
      const todo = await todosDao.create({ userId: otherUser.id, title: "Not mine", priority: Priority.MEDIUM });

      const result = await todosDao.update({
        id: todo.id,
        userId,
        data: { title: "Hijacked" },
      });

      expect(result).toBeNull();
      await prisma.user.delete({ where: { id: otherUser.id } });
    });
  });

  describe("softDelete", () => {
    it("sets deletedAt instead of removing the record", async () => {
      const todo = await todosDao.create({ userId, title: "To delete", priority: Priority.MEDIUM });
      await todosDao.softDelete({ id: todo.id, userId });

      const raw = await prisma.todo.findUnique({ where: { id: todo.id } });
      expect(raw?.deletedAt).not.toBeNull();
    });

    it("returns null if todo does not exist", async () => {
      const result = await todosDao.softDelete({ id: "nonexistent-id", userId });
      expect(result).toBeNull();
    });
  });
});
