import { Priority } from "@shared/types";
import { prisma } from "../lib/prisma";
import { Prisma } from "@prisma/client";

export const todosDao = {
  findMany(userId: string) {
    return prisma.todo.findMany({
      where: { userId, deletedAt: null },
      orderBy: { createdAt: "desc" },
    });
  },

  async update({ id, userId, data }: {
    id: string;
    userId: string;
    data: {
      title?: string;
      description?: string;
      priority?: Priority;
      dueDate?: Date | null;
      completedAt?: Date | null;
    };
  }) {
    try {
      return await prisma.todo.update({ where: { id, userId }, data });
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2025") {
        return null;
      }
      // TODO: replace with AppError that carries context (operation, id, userId)
      // so the global error handler can log it — avoids scattering console.error in the DAO
      console.error("[dao.todos] Database error on update", { id, userId, error: e });
      throw e;
    }
  },

  async softDelete({ id, userId }: { id: string; userId: string }) {
    try {
      return await prisma.todo.update({
        where: { id, userId },
        data: { deletedAt: new Date() },
      });
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2025") {
        return null;
      }
      // TODO: replace with AppError that carries context (operation, id, userId)
      // so the global error handler can log it — avoids scattering console.error in the DAO
      console.error("[dao.todos] Database error on delete", { id, userId, error: e });
      throw e;
    }
  },

  create(data: {
    userId: string;
    title: string;
    description?: string;
    priority: Priority;
    dueDate?: Date;
  }) {
    return prisma.todo.create({ data });
  },
};
