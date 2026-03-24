import { z } from "zod";
import { Priority } from "@shared/types";

export const CreateTodoSchema = z.object({
  title: z.string().min(1),
  description: z.string().optional(),
  priority: z.nativeEnum(Priority).default(Priority.MEDIUM),
  dueDate: z.coerce.date().optional(),
});

// TODO: revisit — consider splitting into separate schemas (editTodo, completeTodo)
// if update operations need different validation rules or business logic
export const UpdateTodoSchema = z.object({
  title: z.string().min(1).optional(),
  description: z.string().optional(),
  priority: z.nativeEnum(Priority).optional(),
  dueDate: z.coerce.date().nullable().optional(),
  completedAt: z.coerce.date().nullable().optional(),
}).refine(data => Object.keys(data).length > 0, {
  message: "At least one field must be provided",
});
