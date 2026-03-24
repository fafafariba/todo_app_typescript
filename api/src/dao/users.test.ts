import { prisma } from "../lib/prisma";
import { usersDao } from "./users";
import { cleanupUsers, disconnectDb } from "../tests/helpers";

describe("usersDao", () => {
  const email = "test@test.com";
  const password = "hashedpassword";

  afterEach(async () => {
    await cleanupUsers();
  });

  afterAll(async () => {
    await disconnectDb();
  });

  describe("create", () => {
    it("creates a user with required fields", async () => {
      const user = await usersDao.create({ email, password });

      expect(user.id).toBeDefined();
      expect(user.email).toBe(email);
      expect(user.name).toBeNull();
      expect(user.deletedAt).toBeNull();
      expect(user.createdAt).toBeInstanceOf(Date);
      expect(user.updatedAt).toBeInstanceOf(Date);
    });

    it("creates a user with an optional name", async () => {
      const user = await usersDao.create({ email, password, name: "Alice" });

      expect(user.name).toBe("Alice");
    });
  });

  describe("findByEmail", () => {
    it("returns a user by email", async () => {
      await usersDao.create({ email, password });

      const user = await usersDao.findByEmail(email);

      expect(user).not.toBeNull();
      expect(user?.email).toBe(email);
    });

    it("returns null if email does not exist", async () => {
      const user = await usersDao.findByEmail("nobody@test.com");
      expect(user).toBeNull();
    });

    it("returns null if user is soft deleted", async () => {
      const created = await usersDao.create({ email, password });
      await prisma.user.update({
        where: { id: created.id },
        data: { deletedAt: new Date() },
      });

      const user = await usersDao.findByEmail(email);
      expect(user).toBeNull();
    });
  });
});
