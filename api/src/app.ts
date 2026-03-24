import "dotenv/config";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import logger from "morgan";
import { authRouter } from "./routes/auth";
import { todosRouter } from "./routes/todos";
import { authenticate } from "./middleware/authenticate";
import { errorHandler } from "./middleware/errorHandler";

export const app = express();

app.use(helmet());
app.use(cors());
app.use(express.json());
app.use(logger("dev"));

// Public routes
app.use("/api/v1/auth", authRouter);

// Protected routes - require a valid JWT
app.use("/api/v1/todos", authenticate, todosRouter);

// Global error handler — must be registered after all routes
app.use(errorHandler);
