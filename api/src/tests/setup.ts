import { execSync } from "child_process";
import { prisma } from "../lib/prisma";

beforeAll(() => {
  execSync("npx prisma db push --skip-generate", { stdio: "inherit" });
});

afterAll(async () => {
  await prisma.$disconnect();
});
