import { Request, Response } from "express";
import { CreateTodoSchema, UpdateTodoSchema } from "../schemas/todos";
import { todosService } from "../services/todos";

// TODO: revisit serialization — currently returning raw Prisma objects.
// Consider a serialization layer to control response shape, strip sensitive fields,
// and decouple the API contract from the database model.
export const todosController = {
  async list(req: Request, res: Response) {
    const todos = await todosService.listTodos(req.userId);
    res.json({ data: todos });
  },

  async create(req: Request, res: Response) {
    const result = CreateTodoSchema.safeParse(req.body);
    if (!result.success) {
      res.status(400).json({ error: result.error.flatten() });
      return;
    }

    const todo = await todosService.createTodo({ ...result.data, userId: req.userId });
    res.status(201).json({ data: todo });
  },

  async update(req: Request, res: Response) {
    const result = UpdateTodoSchema.safeParse(req.body);
    if (!result.success) {
      res.status(400).json({ error: result.error.flatten() });
      return;
    }

    const todo = await todosService.updateTodo({
      id: String(req.params.id),
      userId: req.userId,
      data: result.data,
    });

    if (!todo) {
      res.status(404).json({ error: "Todo not found" });
      return;
    }

    res.json({ data: todo });
  },

  async delete(req: Request, res: Response) {
    const todo = await todosService.deleteTodo({
      id: String(req.params.id),
      userId: req.userId,
    });

    if (!todo) {
      res.status(404).json({ error: "Todo not found" });
      return;
    }

    res.json({ data: { id: todo.id } });
  },
};
