# Rifa.cr

A full-stack raffle ("Rifa") platform for Costa Rican lottery-style giveaways — mobile-first customer experience plus an admin dashboard.

## Run & Operate

- `pnpm --filter @workspace/rifa-app run dev` — run the frontend (defaults to port 5173 unless PORT is set)
- `pnpm --filter @workspace/api-server run dev` — run the API server (port 8080)
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from the OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- Required env: `DATABASE_URL` — Postgres connection string
- Required env: `CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY`, `VITE_CLERK_PUBLISHABLE_KEY` — Clerk auth

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- Frontend: React + Vite, TailwindCSS v4, Wouter, Clerk (@clerk/react), shadcn/ui
- API: Express 5 + Clerk (@clerk/express)
- DB: PostgreSQL + Drizzle ORM
- Validation: Zod (`zod/v4`), `drizzle-zod`
- API codegen: Orval (from OpenAPI spec)
- Auth: Clerk-managed sessions with publishable/secret keys provided by environment variables

## Where things live

- `lib/api-spec/openapi.yaml` — API contract (source of truth)
- `lib/db/src/schema/` — DB tables: settings, raffles, tickets, orders, uploads
- `artifacts/api-server/src/routes/` — Route handlers by domain
- `artifacts/rifa-app/src/` — React frontend

## Architecture decisions

- **Lock-then-order**: Ticket numbers are locked for 10 min (with a token) before an order is created, preventing double-booking during checkout.
- **Admin auth via Clerk**: Admin routes check `email === "admin@rifa.cr"` on the session claim. Change this in `artifacts/api-server/src/routes/middleware.ts`.
- **File uploads as base64**: Upload endpoint accepts `{ filename, contentBase64, purpose }` and stores files under `artifacts/api-server/uploads/`. Switch to S3/Cloudinary for production.
- **Ticket generation**: When a raffle is created, all ticket rows are bulk-inserted automatically in 500-row batches.
- **SINPE payment**: No automated payment verification — admin manually reviews screenshots and approves/rejects orders.

## Product

- **Public pages**: Landing (raffle list), Raffle detail (number grid, countdown, prizes), Checkout (SINPE upload), Mis Números (lookup by cedula/phone)
- **Admin pages**: Dashboard metrics, Raffle CRUD, Order inbox & review (with WhatsApp deep links), Draw runner, Site settings

## User preferences

_Populate as you build — explicit user instructions worth remembering across sessions._

## Gotchas

- After changing `lib/api-spec/openapi.yaml`, always run codegen before changing backend routes.
- After changing any `lib/*` schema, run `pnpm run typecheck:libs` before typechecking artifacts.
- The admin email check is hardcoded to `admin@rifa.cr` — update `requireAdmin` in middleware.ts if needed.
- Ticket locks expire in 10 minutes; an expired lock returns 409 and user must restart checkout.

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details
