import { prisma } from "../lib/prisma";

export const usersDao = {
  findByEmail(email: string) {
    return prisma.user.findFirst({
      where: { email, deletedAt: null },
    });
  },

  create(data: { email: string; name?: string; password: string }) {
    return prisma.user.create({ data });
  },
};
