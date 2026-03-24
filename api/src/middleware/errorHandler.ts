import { Request, Response, NextFunction } from "express";

export function errorHandler(err: Error, _req: Request, res: Response, _next: NextFunction) {
  console.error("[error] Unhandled exception", { message: err.message, stack: err.stack });
  res.status(500).json({ error: "Internal server error" });
}
