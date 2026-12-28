# ENE V1 — Beta Release Checklist

Use this checklist before inviting your first group of 6 friends to a live beta session.

---

## 1. Environment Variables Pre-Launch Checklist

### Web Client (Cloudflare Pages)
- [ ] `VITE_MULTIPLAYER_URL` — production **`wss://`** Colyseus endpoint
- [ ] `VITE_API_URL` — production **`https://`** endpoint matching the server
- [ ] `VITE_SUPABASE_URL` — Supabase project URL *(optional; falls back to local guest mode)*
- [ ] `VITE_SUPABASE_ANON_KEY` — Supabase **anon** public key *(safe for browsers)*
- [ ] `VITE_SENTRY_DSN` — optional client error monitoring DSN (silent no-op if blank)
- [ ] `VITE_POSTHOG_KEY` — optional privacy-safe product analytics key (silent no-op if blank)
- [ ] `VITE_POSTHOG_HOST` — defaults to `https://app.posthog.com`
- [ ] Confirmed `SUPABASE_SERVICE_ROLE_KEY` is **NOT** present in any frontend env var!

### Multiplayer Server (Colyseus Cloud / Docker VPS)
- [ ] `NODE_ENV=production`
- [ ] `PORT=2567` (or platform-assigned port)
- [ ] `CORS_ORIGINS` — exact comma-separated origins (e.g., `https://ene.pages.dev,capacitor://localhost`) — NO wildcard `*`
- [ ] `RECONNECTION_SECONDS=45`
- [ ] `SUPABASE_URL` & `SUPABASE_SERVICE_ROLE_KEY` *(optional; if set, run migrations `001_initial_schema.sql` and `002_safety_reports.sql` first)*
- [ ] `SENTRY_DSN` — optional server error hook

---

## 2. Database & Security Checklist (If Supabase Enabled)
- [ ] Executed `database/migrations/001_initial_schema.sql` (9 tables + RLS enabled)
- [ ] Executed `database/migrations/002_safety_reports.sql` (`player_reports` + RLS enabled)
- [ ] Enabled **Anonymous Sign-Ins** in Supabase Auth → Providers
- [ ] Confirmed `GET /health` returns `"persistenceMode": "supabase"`
- [ ] Confirmed live player `(x, y)` coordinates and private chat messages are NOT persisted

---

## 3. Running Your First Live 6-Friend Beta Session

1. **Pre-flight check (5 min before):**
   - Open `https://<your-server>/health` → confirm `{ "ok": true }`.
   - Open the web URL on desktop Chrome/Safari AND one phone (Android/iOS).
   - Tap screen to confirm background music/SFX unlocks cleanly.
2. **Create room & invite friends:**
   - Host clicks **Play Together**, picks an avatar, and shares the 6-character code or **Copy Invite Link** (`?room=CODE`).
   - All 6 friends join, pick avatars/outfits/hats, and toggle **Ready**.
3. **Play Episode 1 — *The Seventh Guest* (~30 min):**
   - Watch or skip the opening letter intro.
   - Split into pairs across **Kitchen**, **Bedroom**, and **Garden** (or roam together!).
   - Share cross-team clues in Chat / Quick Messages.
   - Enjoy a free-roam Surprise Event between puzzles.
   - Reunite in the **Mystery Room** at `3/3` clues for **The Six Keys of Time** finale.
   - Vote on the final ending and download your **Group Memory Card PNG**!
4. **Collect feedback:**
   - Ask every friend to tap **💬 Share Feedback** on the Final Results screen.
   - Key success metric: **Will the group voluntarily schedule another ENE night within 7 days?**

---

## 4. Definition of Done — V1 Status

- [x] 6 players can create/join a private room via unique 6-character code & invite link
- [x] Synchronized movement, nameplates, text chat, 8 quick messages, 8 animated emotes
- [x] Disconnection grace window, reconnection recovery, and automatic owner transfer
- [x] All 5 illustrated villa rooms with symmetric door transitions, colliders & mini-map
- [x] All 3 playable multiplayer mini-games with roles, randomized variants, funny mistakes & No-Drawing Shadow Match
- [x] Full Episode 1 (*The Seventh Guest*): skippable intro, interconnected clues, 5 guarded Surprise Events, Six Keys finale, branching endings, 7 fair achievements & downloadable PNG Group Memory Card
- [x] Supabase PostgreSQL schema + RLS migrations + graceful local fallback + guest auth + feedback form
- [x] Mute / Block / Report safety controls + rate-limited `POST /api/reports`
- [x] PWA manifest, crisp icons, service worker, mobile safe areas, landscape tip & Capacitor Android project synced
- [x] Cloudflare Pages configs + production multi-stage server `Dockerfile`

---

## 5. Known Limitations & V2 Backlog (Clearly Out of V1 Scope)
- **External art upgrade:** Procedural Canvas2D art ships in V1; drop-in Krita/Aseprite PNGs are ready via `apps/game-client/public/assets/README.md`.
- **iOS Xcode archive:** Requires macOS + Xcode (`docs/deployment/MOBILE_BUILDS.md`).
- **Voice chat:** Intentionally excluded from V1.
- **Additional episodes & 12–15 mini-game variants:** Planned for V2 once beta feedback validates Episode 1 retention.
- **Full Sentry SDK bundle swap:** Currently uses lightweight env-gated console/fetch hooks; swap in `@sentry/browser` & `@sentry/node` once Sentry DSNs are provisioned.
