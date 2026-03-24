import { Router } from "express";
import { authController } from "../controllers/auth";

export const authRouter = Router();

authRouter.post("/register", authController.register);
authRouter.post("/login", authController.login);
