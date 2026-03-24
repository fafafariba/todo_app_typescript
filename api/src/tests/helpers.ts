import { prisma } from "../lib/prisma";

export async function cleanupTodos() {
  await prisma.todo.deleteMany();
}

export async function cleanupUsers() {
  await prisma.user.deleteMany();
}

export async function disconnectDb() {
  await cleanupTodos();
  await cleanupUsers();
  await prisma.$disconnect();
}
