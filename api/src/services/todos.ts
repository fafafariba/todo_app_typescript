import { Priority } from "@shared/types";
import { todosDao } from "../dao/todos";

export const todosService = {
  listTodos(userId: string) {
    return todosDao.findMany(userId);
  },

  async updateTodo({ id, userId, data }: {
    id: string;
    userId: string;
    data: {
      title?: string;
      description?: string;
      priority?: Priority;
      dueDate?: Date | null;
      completedAt?: Date | null;
    };
  }) {
    const todo = await todosDao.update({ id, userId, data });
    if (todo) console.log("[todos] Updated", { todoId: id, userId });
    return todo;
  },

  async deleteTodo({ id, userId }: { id: string; userId: string }) {
    const todo = await todosDao.softDelete({ id, userId });
    if (todo) console.log("[todos] Deleted", { todoId: id, userId });
    return todo;
  },

  async createTodo(data: {
    userId: string;
    title: string;
    description?: string;
    priority: Priority;
    dueDate?: Date;
  }) {
    const todo = await todosDao.create(data);
    console.log("[todos] Created", { todoId: todo.id, userId: data.userId });
    return todo;
  },
};
