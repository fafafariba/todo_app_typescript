# Explanations

A running log of concepts, decisions, and deep dives from building this project.

---

## Why Prisma over other ORMs

Top Node.js ORMs: Sequelize, Objection.js, TypeORM, Drizzle, Prisma.

Prisma was chosen because:
- **TypeScript-first** — generates a fully typed client from the schema, so every query result is typed without manual interface definitions
- **Readable query syntax** — `prisma.todo.findMany({ where: { completedAt: null } })` reads like plain English
- **Single source of truth** — `schema.prisma` defines models, relations, and DB config in one place
- **Maps to EF Core** — this project will be ported to .NET. Prisma and EF Core share the same schema-first, generated-client pattern, so the architectural concepts transfer directly

---

## Priority: TypeScript enum vs const object + union type

We store priority as a `const` object with a union type instead of a TypeScript `enum`:

```ts
export const Priority = { LOW: "LOW", MEDIUM: "MEDIUM", HIGH: "HIGH" } as const;
export type Priority = typeof Priority[keyof typeof Priority];
```

**Why not a TypeScript enum?**

TypeScript enums have a runtime quirk: they compile to a JavaScript object at runtime. This causes problems when sharing types across packages — the Prisma client returns plain strings like `"MEDIUM"`, not the enum object, so TypeScript would reject them as incompatible.

The const approach stores plain strings that match exactly at both compile time and runtime. `Priority.MEDIUM === "MEDIUM"` is always true, making it safe to share across the API, shared types package, and frontend.

**Zod validation** — use `z.nativeEnum(Priority)` (not `z.enum(...)`) when validating against a const object. `z.nativeEnum` accepts a const object and validates that the input is one of its values.

---

## SQLite: no native enum support

SQLite doesn't support column-level enum types (unlike Postgres). We enforce valid priority values with a CHECK constraint in the migration SQL:

```sql
"priority" TEXT NOT NULL DEFAULT 'MEDIUM' CHECK ("priority" IN ('LOW', 'MEDIUM', 'HIGH'))
```

Prisma doesn't generate CHECK constraints automatically — they have to be added manually to the migration file.

---

## Soft deletes

Todos and users are never hard-deleted. Instead a `deletedAt` timestamp is set. Benefits:
- Enables undo/restore
- Preserves audit history
- All queries filter `WHERE deletedAt IS NULL`

---

## completedAt instead of a boolean

Rather than a `completed: boolean` flag, todos track a `completedAt` timestamp. This gives completion time for free and is more useful for sorting, filtering, and displaying history.

---

## DAO returning null vs throwing on not-found

When a todo isn't found (Prisma error code `P2025`), the DAO catches the error and returns `null` instead of letting it propagate. This keeps DB internals out of the layers above — callers get a consistent `null | result` interface and decide how to handle it (the controller returns a 404).

---

## Service layer (thin pass-through)

The service layer currently passes calls straight to the DAO with no added logic. It's kept intentionally — as the app grows, business logic belongs here: sending notifications on completion, enforcing ownership rules, triggering side effects. Adding the layer now avoids a painful refactor later.

---

## Why app.ts is separate from index.ts

`index.ts` is the entry point that calls `app.listen()` to start the server. `app.ts` sets up Express middleware and routes but doesn't start listening.

Supertest (the API integration test library) imports `app` directly and handles its own test server — if `listen()` was called on import, it would start a real server on every test run and leave ports open.

---

## Morgan for HTTP logging

Morgan is a request logger middleware for Express. It logs each incoming request (method, path, status code, response time). Chosen for simplicity in development — for production, `Pino` would be used instead as it outputs structured JSON logs that can be ingested by a log aggregator (Datadog, Splunk, CloudWatch).

---

## Vite

Vite is a build tool and dev server for frontend projects. It replaces the older Create React App (CRA), which is now essentially deprecated (the React docs recommend Vite for SPAs).

Key advantages over CRA:
- **Fast dev server** — uses native ES modules, so it doesn't bundle everything upfront on each change. Hot Module Replacement (HMR) updates only the changed module instantly.
- **Faster builds** — uses Rollup under the hood for production bundling
- Env vars prefixed with `VITE_` are exposed to browser code via `import.meta.env`

---

## React Router

React Router is a library for client-side routing in React. "Routing" means: when the URL is `/login`, show the login page; when it's `/todos`, show the todos page — without a full browser reload. This is what makes it a Single Page App (SPA).

Options considered:
- **React Router v6** — industry standard, huge ecosystem, well documented
- **TanStack Router** — fully type-safe routes, newer API, smaller community
- **No router (useState)** — zero deps but the URL never changes, so back button and bookmarks don't work

We went with React Router v6 as the standard recognisable choice.

---

## Token storage: localStorage vs httpOnly cookies

The frontend stores the JWT in localStorage and attaches it as an `Authorization: Bearer <token>` header.

**localStorage risks:**
- Theoretically vulnerable to XSS — if malicious JavaScript runs on the page, it can read localStorage
- React mitigates this by escaping output by default. You'd need `dangerouslySetInnerHTML` or untrusted third-party scripts (analytics, ad trackers) to create an opening. For apps without third-party scripts, the risk is low.

**httpOnly cookie alternative:**
- The browser never exposes httpOnly cookies to JavaScript — immune to XSS entirely
- Paired with a `SameSite` cookie flag to prevent CSRF (where an attacker's site tricks the browser into sending cookies on the user's behalf to your API)
- More complex to implement: `res.cookie()` on the backend, `credentials: "include"` on every fetch, CORS can no longer use `origin: "*"`, logout requires a server-side endpoint to clear the cookie

**Conclusion:** localStorage + Authorization header is widely used in production SPAs. httpOnly cookies are the theoretically more secure choice and more common in server-rendered apps (Next.js) or high-risk domains (fintech, banking).

---

## CSRF (Cross-Site Request Forgery)

An attacker tricks your browser into making a request to your site from a different site. Example: you're logged into your bank, you visit a malicious page that submits a hidden form to `bank.com/transfer`. Because the browser automatically sends cookies with every request to `bank.com`, the bank thinks it's you.

The fix is a `SameSite` cookie flag — tells the browser to only send the cookie when the request originates from your own domain.

localStorage is immune to CSRF because an attacker's site can't read your localStorage (scoped to origin), and the JavaScript that attaches the token as a header can't run cross-origin.

---

## Global error-handling middleware vs per-controller try/catch

Initially we added `try/catch` blocks with `console.error` to every controller method. This was repetitive — every catch block did the same thing: log the error and return a 500. Instead, we moved error handling into a single Express error-handling middleware (`errorHandler.ts`) registered after all routes.

Express recognises a middleware as an error handler when it has four parameters `(err, req, res, next)`. Any error thrown (or passed to `next(err)`) in a route handler bubbles up to this middleware. It logs the error with its stack trace and returns a generic `{ error: "Internal server error" }` response.

This keeps the controllers focused on business logic and gives us one place to change logging behaviour later (e.g. swapping `console.error` for Pino).

**Important:** the error handler must be registered *after* all routes — Express processes middleware in order, so an error handler before the routes would never see their errors.

---

## DELETE endpoint: 204 No Content vs 200 with JSON

Initially the delete endpoint returned `204 No Content` (no response body), which is the standard REST convention for a successful delete. However, the frontend's generic `request()` helper calls `res.json()` on every response — and `res.json()` throws on a 204 because there's no body to parse.

We could have added a special case in the frontend (`if (status === 204) return`) but that means every API endpoint no longer follows the same contract. Instead, we changed the delete endpoint to return `200` with `{ data: { id } }`. Now every endpoint returns JSON, the frontend helper stays simple, and the client gets the deleted ID back — which it can use to filter the item out of state without a refetch.

---

## Frontend usability decisions

Several small UX choices were made to keep the interface intuitive and reduce accidental actions:

- **"+ Add due date" button** — since due date is optional, showing an empty date input would suggest it's required. Instead, a dashed "+ Add due date" button visually communicates optionality. Clicking it reveals the date picker; an "x" clears it back to the button state.

- **One card editable at a time** — editing state is lifted to the parent (`editingId`). Clicking a different card automatically closes the previous one. This avoids a cluttered UI with multiple open edit forms.

- **Click outside to cancel** — a `mousedown` listener on the document checks if the click target is outside the card ref. If so, editing is cancelled. Escape key also works. This follows the convention users expect from dropdown menus and modals.

- **Delete lives inside edit mode only** — originally each card had an "x" button for deletion, but it was too easy to accidentally click. Moving delete into the edit view ensures the user has intentional focus on the card before they can destroy it. The delete button is styled quietly (muted text, red only on hover) to further reduce accidental clicks.

- **Time-based greeting** — the header shows "Good morning/afternoon/evening" based on the browser's local time, using the user's name when available and falling back to email.

- **"In Progress" and "Completed" sections** — todos are split into two labeled groups rather than a flat list. Any todo without a `completedAt` timestamp is shown under "In Progress"; completed todos are grouped below with a dimmed style.

- **Multiline descriptions visible on cards** — descriptions preserve newlines (`white-space: pre-line`) so the card view matches what the user typed. However, this could make the list feel busy when many todos have long descriptions. Worth revisiting later — a possible improvement would be showing only the title and a truncated single-line preview of the description, expanding to full content on click or hover.
