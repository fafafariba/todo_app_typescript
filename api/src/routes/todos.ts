import { Router } from "express";
import { todosController } from "../controllers/todos";

export const todosRouter = Router();

todosRouter.get("/", todosController.list);
todosRouter.post("/", todosController.create);
todosRouter.patch("/:id", todosController.update);
todosRouter.delete("/:id", todosController.delete);
