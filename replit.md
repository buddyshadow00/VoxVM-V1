# VoxVM

A full-stack VPS management panel — manage virtual private servers, nodes, users, and panel settings with a dark premium UI similar to Proxmox/Pterodactyl.

## Run & Operate

- `pnpm --filter @workspace/api-server run dev` — run the API server (port 8080, mounted at `/api`)
- `pnpm --filter @workspace/voxvm run dev` — run the frontend (mounted at `/`)
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from the OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- Required env: `DATABASE_URL` — Postgres connection string
- Required env: `SESSION_SECRET` — Secret for express-session cookie signing

## Default Credentials

- Username: `admin`
- Password: `admin123`

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- Frontend: React + Vite, Tailwind CSS, shadcn/ui, wouter, TanStack Query, recharts
- API: Express 5 + express-session + bcrypt
- DB: PostgreSQL + Drizzle ORM
- Validation: Zod (`zod/v4`), `drizzle-zod`
- API codegen: Orval (from OpenAPI spec)
- Build: esbuild (CJS bundle)

## Where things live

- `lib/api-spec/openapi.yaml` — OpenAPI spec (source of truth for all API contracts)
- `lib/db/src/schema/` — DB schema (users, nodes, servers, activity, panelSettings)
- `artifacts/api-server/src/routes/` — Express route handlers
- `artifacts/voxvm/src/pages/` — React pages
- `artifacts/voxvm/src/components/layout.tsx` — Sidebar layout + auth guard

## Architecture decisions

- Session-based auth via express-session (cookies with `credentials: 'include'` in fetch)
- Dark mode applied via `document.documentElement.classList.add("dark")` in main.tsx
- Server stats use real `os` module for the local node; simulated for remote nodes
- LXC commands are simulated (exec model ready to wire to real lxc/incus CLI)
- Activity feed logs all server/node lifecycle events

## Product

VoxVM is a VPS management control panel with:
- **Dashboard** — live CPU/RAM/storage gauges, server/node counts, uptime, activity feed
- **Servers** — create/manage LXC VPS containers with start/stop/restart/delete
- **Server Manager** — live resource graphs + interactive terminal console per server
- **Nodes** — manage compute nodes (local node auto-created with real host specs)
- **Users** — admin user management with role-based access
- **Panel Settings** — global configuration (name, maintenance mode, session timeout, etc.)
- **Profile** — change username/email/password/avatar

## User preferences

_Populate as you build — explicit user instructions worth remembering across sessions._

## Gotchas

- Always run codegen after changing `lib/api-spec/openapi.yaml`
- `credentials: 'include'` is set in `lib/api-client-react/src/custom-fetch.ts` — required for session cookies
- Dark mode is forced via `document.documentElement.classList.add("dark")` in `artifacts/voxvm/src/main.tsx`
- bcrypt is in the `external` list in `build.mjs` (native bindings) — must be installed in api-server
- The API server must be restarted after code changes (it builds+starts on `pnpm dev`)

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details
