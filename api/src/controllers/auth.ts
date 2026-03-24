import { Request, Response } from "express";
import { RegisterSchema, LoginSchema } from "../schemas/auth";
import { authService } from "../services/auth";

export const authController = {
  async register(req: Request, res: Response) {
    const result = RegisterSchema.safeParse(req.body);
    if (!result.success) {
      res.status(400).json({ error: result.error.flatten() });
      return;
    }

    try {
      const { user, token } = await authService.register(result.data);
      res.status(201).json({
        data: { token, user: { id: user.id, email: user.email, name: user.name } },
      });
    } catch (err: any) {
      if (err.message === "EMAIL_TAKEN") {
        res.status(409).json({ error: "Email already in use" });
        return;
      }
      throw err;
    }
  },

  async login(req: Request, res: Response) {
    const result = LoginSchema.safeParse(req.body);
    if (!result.success) {
      res.status(400).json({ error: result.error.flatten() });
      return;
    }

    try {
      const { user, token } = await authService.login(result.data);
      res.json({
        data: { token, user: { id: user.id, email: user.email, name: user.name } },
      });
    } catch (err: any) {
      if (err.message === "INVALID_CREDENTIALS") {
        res.status(401).json({ error: "Invalid email or password" });
        return;
      }
      throw err;
    }
  },
};
