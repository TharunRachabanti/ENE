# ENE — Multiplayer 2D Social Villa Adventure

> Six friends. One villa. One mysterious invitation.

ENE is a multiplayer 2D social adventure game built with **Phaser 3**, **TypeScript**, **Vite**, and **Colyseus** (authoritative WebSocket multiplayer server), designed for browsers first with Android/iOS packaging readiness via Capacitor in Phase 6.

## Quick Start (Local Development)

### 1. Install dependencies
```bash
npm install
```

### 2. Build shared packages
```bash
npm run build
```

### 3. Start the multiplayer server (Terminal 1)
```bash
npm run dev:server
```
- WebSocket server: `ws://localhost:2567`
- Health check: `http://localhost:2567/health`

### 4. Start the game client (Terminal 2)
```bash
npm run dev:client
```
- Open the Vite URL (usually `http://localhost:5173`).
- Click **Play Together** to create a private room and get a 6-character invitation code + link.
- Open additional browser tabs (or another device on the same LAN) and click **Join Friends** with that code!
- Want to test the illustrated Living Room without running the server? Click **Explore Living Room (Solo)**.

## Project Structure

```text
ENE/
├── apps/
│   ├── game-client/         # Phaser 3 + TypeScript + Vite web client
│   └── multiplayer-server/  # Colyseus authoritative WebSocket server
├── packages/
│   ├── shared-types/        # Shared TypeScript interfaces & constants
│   ├── mission-configs/     # Characters, emotes, quick messages, room layouts
│   └── utilities/           # Room codes, collision math, sanitization, rate limiting
├── database/migrations/     # Supabase PostgreSQL migrations (Phase 5)
├── docs/                    # Architecture, gameplay, setup & deployment docs
├── ARCHITECTURE.md
├── DEVELOPMENT_STATUS.md
├── TESTING.md
└── .env.example
```

## Scripts

| Command | Description |
| --- | --- |
| `npm run dev:server` | Run Colyseus multiplayer server with live reload |
| `npm run dev:client` | Run Phaser/Vite client dev server |
| `npm run build` | Build all packages, server, and client |
| `npm run typecheck` | Run TypeScript checks across the monorepo |
| `npm test` | Run Vitest unit tests (24 tests) |
| `npm run test:e2e` | Run live 6-player stress, resilience & full-episode E2E suite |
| `npm run format` | Format code with Prettier |

## Enabling Supabase Persistence (Optional — Works Locally Without It)

ENE runs completely fine locally using safe in-memory server persistence + `localStorage` guest profiles. To enable durable cloud persistence:

1. Create a free project at [supabase.com](https://supabase.com).
2. Open **SQL Editor** and run [`database/migrations/001_initial_schema.sql`](./database/migrations/001_initial_schema.sql) (idempotent, enables RLS on all 9 tables).
3. In **Authentication → Providers**, enable **Anonymous Sign-Ins** (for seamless guest identity with optional email linking).
4. Copy `.env.example` to `.env` and fill in:
   - Client (browser-safe): `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`
   - Server (secret — **never** expose to frontend): `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`
5. Restart `npm run dev:server` and `npm run dev:client`. `GET /health` will report `"persistenceMode": "supabase"`.

## Documentation

- [DEVELOPMENT_STATUS.md](./DEVELOPMENT_STATUS.md) — Current milestone, completed features, and next steps
- [ARCHITECTURE.md](./ARCHITECTURE.md) — Technical decisions, locked stack & multiplayer protocol
- [TESTING.md](./TESTING.md) — How to test single-player, multi-tab, and 6-device multiplayer
- [docs/deployment/DEPLOYMENT.md](./docs/deployment/DEPLOYMENT.md) — Cloudflare Pages & Docker/Colyseus Cloud deployment guide
- [docs/deployment/MOBILE_BUILDS.md](./docs/deployment/MOBILE_BUILDS.md) — Capacitor Android & iOS build steps
- [docs/deployment/BETA_RELEASE_CHECKLIST.md](./docs/deployment/BETA_RELEASE_CHECKLIST.md) — Final V1 Beta Release Checklist & first 6-friend test runbook
