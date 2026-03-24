import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import { usersDao } from "../dao/users";

const SALT_ROUNDS = 10; // OWASP recommended minimum; increase as hardware improves
const JWT_SECRET = process.env.JWT_SECRET!;
const JWT_EXPIRES_IN = "1d";

export const authService = {
  async register(data: { email: string; name?: string; password: string }) {
    const existing = await usersDao.findByEmail(data.email);
    if (existing) {
      throw new Error("EMAIL_TAKEN");
    }

    const hashedPassword = await bcrypt.hash(data.password, SALT_ROUNDS);
    const user = await usersDao.create({ ...data, password: hashedPassword });
    console.log("[auth] User registered", { userId: user.id });

    return { user, token: signToken(user.id) };
  },

  async login(data: { email: string; password: string }) {
    const user = await usersDao.findByEmail(data.email);
    if (!user) {
      throw new Error("INVALID_CREDENTIALS");
    }

    const valid = await bcrypt.compare(data.password, user.password);
    if (!valid) {
      throw new Error("INVALID_CREDENTIALS");
    }

    return { user, token: signToken(user.id) };
  },
};

function signToken(userId: string) {
  return jwt.sign({ userId }, JWT_SECRET, { expiresIn: JWT_EXPIRES_IN });
}
