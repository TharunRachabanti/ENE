# ENE Deployment Guide (Production)

> Do NOT publish, purchase, or expose real credentials until you approve production services.

## Architecture Overview
- **Web Client (PWA)** → **Cloudflare Pages** (static `apps/game-client/dist`)
- **Multiplayer Server (Colyseus)** → **Colyseus Cloud** or Docker-based VPS (Fly.io / Railway / Render / Hetzner) over **TLS `wss://`**
- **Database & Auth** → **Supabase PostgreSQL + Anonymous Auth** (optional; server falls back safely if unset)

---

## 1. Web Client — Cloudflare Pages

1. Connect your GitHub repo to Cloudflare Pages.
2. Build settings:
   - **Root directory:** `/` (or leave empty)
   - **Build command:** `npm run build`
   - **Build output directory:** `apps/game-client/dist`
3. Required environment variables (safe public browser vars):
   - `VITE_MULTIPLAYER_URL` = `wss://your-server-domain.example`
   - `VITE_API_URL` = `https://your-server-domain.example`
   - `VITE_SUPABASE_URL` = `https://your-project.supabase.co` *(optional)*
   - `VITE_SUPABASE_ANON_KEY` = `your-anon-key` *(optional)*
4. SPA routing & security headers are pre-configured automatically via:
   - `apps/game-client/public/_redirects`
   - `apps/game-client/public/_headers`

**Never** place `SUPABASE_SERVICE_ROLE_KEY` in Cloudflare Pages client variables.

---

## 2. Multiplayer Server — Docker / VPS / Colyseus Cloud

### Build & Run with Docker
```bash
docker build -f apps/multiplayer-server/Dockerfile -t ene-server .
docker run -p 2567:2567 \
  -e NODE_ENV=production \
  -e PORT=2567 \
  -e CORS_ORIGINS="https://your-app.pages.dev,capacitor://localhost" \
  -e RECONNECTION_SECONDS=45 \
  -e SUPABASE_URL="https://your-project.supabase.co" \
  -e SUPABASE_SERVICE_ROLE_KEY="your-service-role-key" \
  ene-server
```

### TLS / Secure WebSockets (`wss://`)
- Terminate TLS at your reverse proxy (Caddy, Nginx, Cloudflare Tunnel, or platform ingress) and forward WebSocket upgrade headers (`Upgrade`, `Connection`) to port `2567`.
- Verify health check: `GET https://your-server-domain.example/health` → expects `{ "ok": true, ... }`.

### CORS Checklist
Set `CORS_ORIGINS` to a comma-separated list of exact allowed origins (no wildcard `*` in production), including your Cloudflare Pages domain and `capacitor://localhost` for iOS/Android Capacitor builds.
