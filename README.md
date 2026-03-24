# Todo App

A full-stack todo task management application.

## Tech Stack

- **Backend:** Node.js, Express, TypeScript, Prisma, SQLite
- **Frontend:** React, TypeScript, Vite

---

## Architecture Decisions

### ORM: Prisma

Chose Prisma over other Node.js ORMs (Sequelize, Objection.js, TypeORM, Drizzle) for a few reasons:

- **TypeScript-first:** Prisma generates a fully typed client from the schema, so every query result is typed without manual interface definitions. This catches errors at compile time rather than runtime.
- **Readability:** Query syntax like `prisma.todo.findMany({ where: { completedAt: null } })` is expressive and easy to follow.
- **Single source of truth:** The `schema.prisma` file defines models, relations, and DB config in one place.
- **Mental model transfers to EF Core:** This project is intended to be ported to .NET. Prisma and EF Core share the same schema-first, generated-client pattern, so the architectural concepts map directly — even though Prisma itself only runs in Node.

### Database: SQLite

SQLite is a good fit for a self-contained MVP: no separate DB process to run, easy to inspect, and zero setup for anyone cloning the repo. The file is stored on disk so data persists between restarts.

For production at scale, this would be swapped for PostgreSQL with minimal code changes (only the Prisma datasource provider would change).

### Soft Deletes

Todos are never hard-deleted. Instead, a `deletedAt` timestamp is set. This preserves data for potential undo/restore features and audit history.

### API Versioning

Routes are prefixed with `/api/v1/`. If breaking changes are needed in the future, a `/api/v2/` prefix can be introduced without affecting existing clients.

### Service Layer

The app uses a four-layer architecture: route → controller → service → DAO. The service layer currently acts as a thin pass-through to the DAO, but is intentionally kept in place. As the app grows, business logic belongs here — for example, sending a notification when a task is completed, enforcing ownership rules, or triggering side effects on updates. Adding it now avoids a painful refactor later.

### Update Granularity

The `update` DAO method accepts a typed allowlist of fields, preventing accidental mutation of sensitive fields like `userId`. The service currently exposes a single `editTodo` method, which is sufficient for an MVP. As business needs grow, this would be split into more specific operations (e.g. `completeTodo`, `changePriority`) to support field-level validation, duplicate update checks, side effects like notifications, or more granular authorization rules.

### Token Storage

The frontend stores the JWT in localStorage for simplicity. localStorage is theoretically vulnerable to XSS (malicious scripts can read it), but React mitigates this by escaping output by default — you'd have to use `dangerouslySetInnerHTML` or load untrusted third-party scripts (analytics, ad trackers) to create an opening. For apps without third-party scripts, the risk is low. The more secure production pattern is httpOnly cookies, which the browser never exposes to JavaScript, paired with a `SameSite` cookie flag to prevent CSRF (where an attacker's site tricks the browser into making requests on the user's behalf).

### Error Handling

Unexpected errors are handled by a single global error-handling middleware rather than per-controller try/catch blocks. This avoids repetition across every route handler and gives one place to change logging behaviour (e.g. swapping `console.error` for a structured logger like Pino). Controllers focus on business logic and let errors bubble up naturally.

### Completed State

Rather than a boolean `completed` flag, todos track a `completedAt` timestamp. This gives you the completion time for free and is more useful for sorting, filtering, and displaying history.

---

## Prerequisites

- **Node.js 20** — this project includes an `.nvmrc` file, so if you use [nvm](https://github.com/nvm-sh/nvm) you can run `nvm use` to switch to the correct version.

## Setup

```bash
# Install dependencies
npm install --prefix api
npm install --prefix client

# Set up environment
cp api/.env.example api/.env

# Set up the database
npm run db:push --prefix api

# Run both servers
npm run dev
```

API runs on `http://localhost:3000`
Frontend runs on `http://localhost:5173`

To browse the database visually:

```bash
npm run db:studio --prefix api

# Or to browse the test database (be sure there is actually data):
npm run db:studio:test --prefix api
```

---

## Tests

```bash
# Backend tests (API routes + DAO)
npm test --prefix api

# Frontend tests (component tests)
npm test --prefix client
```

---

## API

| Method | Route | Description |
|--------|-------|-------------|
| GET | `/api/todos` | List todos |
| POST | `/api/todos` | Create a todo |
| PATCH | `/api/todos/:id` | Update a todo |
| DELETE | `/api/todos/:id` | Soft delete a todo |

---

## Scalability Considerations

- **Database indexes** — `todos` has an index on `userId` for fast per-user queries. At scale, a composite index on `(userId, createdAt)` would improve the default sort without a full scan.
- **SQLite → PostgreSQL** — SQLite is great for a self-contained MVP but doesn't support concurrent writes well. Switching to PostgreSQL requires only changing the Prisma datasource provider.
- **Pagination** — the list endpoint currently returns all todos for a user. At scale, cursor-based pagination would be needed.

---

## How to Be Even More Production Ready

- **Email verification** — require users to verify their email address before allowing account creation. Send a verification link on registration; only activate the account once confirmed. This prevents spam accounts and ensures the user owns the email address.
- **Structured logging** — replace Morgan (used for development) with [Pino](https://getpino.io), which outputs JSON logs that can be ingested by a log aggregator (Datadog, Splunk, CloudWatch). Key considerations: log levels (debug/info/warn/error), sensitive data redaction (never log passwords or tokens), and correlation IDs to trace a request across multiple log lines
- **Authentication** — currently uses a single JWT with a 1-day expiry. This is acceptable for an MVP but in production the standard pattern is short-lived access tokens (15–60 min) paired with long-lived refresh tokens (7–30 days). If an access token is stolen, the attacker's window is limited. Refresh tokens can be revoked (stored in DB, deleted on logout), which single JWTs cannot. Also: verify email on registration before allowing login
- **Auth error responses** — currently returns `401` with distinct messages for "wrong password" vs "email not found". In production, consider returning a generic `401 Invalid email or password` for both to avoid leaking whether an email address exists in the system — useful against enumeration attacks
- **Pagination** on the list endpoint
- **Rate limiting** on auth endpoints to prevent brute force attacks
- **Input validation** — currently the backend validates all input with Zod, and the frontend relies on HTML attributes (`required`, `type="email"`, `minLength`). A production app would add explicit client-side validation to catch malformed data before it hits the network — better UX and fewer unnecessary round trips. Backend validation remains essential for robustness, since requests can come from sources other than the UI.
- **Security hardening** — Prisma uses parameterized queries by default, which protects against SQL injection. Additional production considerations: input sanitization to prevent XSS in stored data, CORS restricted to known origins (currently allows all), Content Security Policy headers, and regular dependency auditing for known vulnerabilities (`npm audit`).
- **More rigorous testing** — currently includes DAO unit tests (in-memory SQLite), API route tests (Supertest), and frontend component tests (Vitest + Testing Library). Missing from this are end-to-end integration tests (e.g. Playwright or Cypress) that exercise the full stack — browser interacting with the real API and database. A production setup would also use a dedicated test database with proper seeding and teardown, and a factory library like [Fishery](https://github.com/thoughtbot/fishery) for declarative test data setup.
- **Response serialization** — currently returning raw Prisma objects directly as JSON. A serialization layer would explicitly control the response shape, strip internal fields (`userId`, `deletedAt`), and ensure dates are consistently formatted. This decouples the API contract from the database model so schema changes don't accidentally break clients.
- **Docker** setup for consistent environments
- **CI/CD** pipeline

---

## Further Improvements

- **Trash / restore** — soft deletes are already in place (`deletedAt` timestamp), but the UI has no way to view or restore deleted todos. A production version would add a "Trash" view that lists soft-deleted items with the option to restore (set `deletedAt` back to `null`) or permanently delete them. The API would need a `GET /api/v1/todos/trash` endpoint and a `PATCH /api/v1/todos/:id/restore` endpoint.
- **User account management** — allow users to update their email and password from a settings/profile page. Would require email re-verification on change and current password confirmation before updating credentials.
- **Sorting** — allow users to sort todos by priority, due date, or creation date. Could be a dropdown in the UI that passes a `sortBy` and `order` query parameter to the list endpoint.
- **Richer error logging** — introduce a custom error class (e.g. `AppError`) that accepts a context object alongside the message. Controllers could throw `new AppError("Todo update failed", { todoId, userId, body })`, and the global error handler would log the attached context. This makes debugging production issues much easier without scattering `console.error` calls throughout the codebase.
