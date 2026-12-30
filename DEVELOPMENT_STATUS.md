# ENE Development Status

Last updated: 2026-12-28

## Current Milestone: ENE V1 Release Candidate (Phases 0–7 Completed)

### Completed Features

#### Phase 0: Environment & Architecture
- [x] Verified empty workspace and toolchain (`Node v24.12.0`, `npm 11.6.2`, `Git 2.53.0`).
- [x] Verified latest compatible npm package versions directly from the npm registry:
  - `phaser@3.90.0` (latest Phaser 3.x matching locked stack)
  - `colyseus@^0.18.12`, `@colyseus/sdk@^0.18.11`, `@colyseus/schema@^5.0.53`, `@colyseus/ws-transport@^0.18.5`
  - `typescript@^5.9.3`, `vite@^7.3.8`, `vitest@^5.1.2`, `express@^5.3.0`
- [x] Monorepo workspace structure (`apps/game-client`, `apps/multiplayer-server`, `packages/shared-types`, `packages/utilities`, `packages/mission-configs`).
- [x] `.env.example`, `.gitignore`, `.prettierrc`, `tsconfig.base.json`, `README.md`, `ARCHITECTURE.md`, `TESTING.md`.

#### Phase 1: Six-Player Prototype & Live-Test Fixes
- [x] **Fixed missing player character in Living Room**: Phaser `scene.isActive()` returns `false` during `create()` (`CREATING` status), preventing initial player spawn in 1-player rooms. Replaced with explicit `isSceneReady` flag + pre-drawn initial CanvasTexture frames before registering textures for WebGL safety.
- [x] **Polished Welcome Screen layout**: Switched Welcome scene to full-bleed `ENVELOP` scaling (zero purple sidebars), moved logo & tagline higher into upper twilight sky with soft contrast pill, and positioned the 4 waving porch characters cleanly above the compact bottom button dock.
- [x] **Added collapsible chat panel** with unread dot badge when minimized.
- [x] Create/Join Room flow with unique 6-character codes, `?room=CODE` invite link support, Copy Link, and native Share.
- [x] Character Selection screen (8 original cartoon animals, 4 outfits, 7 hats/accessories, live animation preview).
- [x] 6-slot Friend Lobby with ready checks, owner crown, countdown, and immediate test entry.
- [x] Authoritative Colyseus `VillaRoom` with 20 Hz movement, rate-limited chat/emotes/interactions, reconnection grace window, duplicate session replacement, and owner transfer.

#### Phase 2: Complete 5-Room Interactive Villa
- [x] Structured shared room layouts, bounds, colliders, interactables, spawn points, and symmetric door portals (`packages/mission-configs/src/rooms.ts`) for:
  1. **Living Room** (sofa, retro TV, vintage phone, photo shelf, wax-sealed letter)
  2. **Kitchen** (stove & bubbling soup pot, mint fridge, spice pantry, dining table with **7 chairs**)
  3. **Bedroom** (quilted bed, toggleable bedside lamp, oak wardrobe, locked crescent-keyhole dresser, memory photo wall)
  4. **Garden** (lily fountain with animated ripples, courtyard bench, glowing lantern flowers, painter's easel nook)
  5. **Mystery Room** (carved 6-symbol mural wall, grandfather clock, locked cabinet, sealed treasure chest pedestal, floating dust motes)
- [x] Server-authoritative room transitions (`enter_door`) validating doorway proximity, `650ms` cooldown, and per-room bounds/colliders.
- [x] Clients render only players currently in the same room while the compact **Villa Mini-Map** shows all 5 rooms and colored avatar dots for every friend's location.
- [x] Smooth camera fade transitions between rooms with arrival cooldown so players never bounce back through doorways.
- [x] Synced room prop states (`tvChannel`, `bedroomLampOn`, `stoveBubbling`) + subtle door/switch/interaction SFX in `AudioManager`.
- [x] Multi-room unit tests + live multi-client 5-room WebSocket smoke test.

#### Phase 3: Cooperative Mini-Games & Mission Framework
- [x] Shared mission types, roles, variants, and fuzzy guess matcher (`packages/shared-types`, `packages/mission-configs/src/missions.ts`) — **2 randomized variants per mini-game** (6 variants total).
- [x] Authoritative Colyseus mission engine (`apps/multiplayer-server/src/missions/missionEngine.ts`) tracking concurrent missions across rooms in `VillaState`, role assignment (graceful solo/pair/group fallbacks), 1s timer ticks, funny mistakes, mid-game twists, unlocked clues, and living garden props.
- [x] **Kitchen — *The Impossible Dinner***: Recipe Reader vs Ingredient Collector roles, cryptic riddles, colorful smoke funny mistake messages, mid-game step-swap twist, and clue unlock.
- [x] **Bedroom — *The Photograph That Never Happened***: Crisp illustrated Canvas2D bedroom photo (`BedroomPhotoArt.ts`), 10s observation phase with **Ready Early**, 4 synced clickable differences, and Silver Crescent Key unlock.
- [x] **Garden — *The Garden of Living Drawings***: Smooth HTML5 Canvas drawing pad (6 colors, 3 sizes, Undo, Clear) with throttled WebSocket stroke relay, case-insensitive fuzzy guess matching, **No-Drawing Alternative (Shadow Match)** mode with illustrated SVG silhouettes, and live animated garden props spawned right in `VillaRoomScene`.
- [x] Clean non-blocking **Mission Briefing**, **Active Mission HUD**, and **Mission Results** overlays (`MissionOverlay.ts`) keeping Chat & Quick Messages accessible during gameplay, plus HUD `Play: <Mission>` shortcut and `🔑 X/3 Clues` counter.
- [x] Offline Solo Preview support for all 3 mini-games.
- [x] 14/14 unit tests passing + live multi-client WebSocket smoke test completing all 3 mini-games and unlocking all 3 clues.

#### Phase 4: Story Episode 1 — "The Seventh Guest"
- [x] Shared story, surprise event, Six Keys finale, ending choice, and achievement types (`packages/shared-types`, `packages/mission-configs/src/story.ts`).
- [x] Server-authoritative story engine (`apps/multiplayer-server/src/story/storyEngine.ts`):
  - **Villa Introduction (Screen 5)**: Skippable 3-slide opening story (arrival → 7 chairs → wax-sealed invitation letter) + Replay Intro button.
  - **Story Journal & Interconnected Clues (Screen 10)**: Cross-team hints broadcast on every clue unlock (Kitchen → Bedroom, Bedroom → Garden, Garden → Kitchen) without soft-locking.
  - **Surprise Event Manager**: 5 synchronized events (`power_outage` with lantern glow halos, `mystery_phone`, `robot_visitor` animated rolling NPC, `random_dance`, `silly_transform` sparkle bounce) — strictly guarded so they **never** interrupt active mini-games or the finale.
  - **Grand Finale — *The Six Keys of Time* (Screen 11)**: Empty chest reveal → 5-minute countdown → 6 symbol stations (`Moon`, `Star`, `Diamond`, `Flower`, `Lightning`, `Sun`) with private circular relay clues scaling gracefully for 1–6 players + assisted retry feedback.
  - **Branching Final Choice & Ending Reveal (Screen 12)**: Synchronized vote (`Take the treasure` vs `Open tomorrow's door`) with clean tie-breaking, future-selves reveal, and the 7th chair callback.
  - **Achievements & Downloadable Group Memory Card**: Fair session calculation across all 7 awards (`Master Chef`, `Detective`, `Artist`, `Team Hero`, `Laughing Legend`, `Explorer`, `Best Communicator`) + Canvas-generated PNG **Group Memory Card** (`MemoryCardGenerator.ts`) with player avatars, date, clues, ending, and awards + **Play Again** full episode reset.
- [x] 20/20 unit tests passing + live 6-player full-episode WebSocket smoke test (Lobby → Intro → Surprise Event + Active-Mission Guard → 3 Missions → Six Keys Finale → Vote → 7 Achievements → Play Again reset).

#### Phase 5: Persistence, Guest Auth & Feedback
- [x] Idempotent PostgreSQL/Supabase migration (`database/migrations/001_initial_schema.sql`) covering all 9 tables (`profiles`, `game_sessions`, `session_players`, `mission_results`, `clue_collections`, `achievements`, `memory_cards`, `friends`, `session_feedback`) with strict **Row Level Security (RLS)** enabled on every table and zero live coordinate storage.
- [x] Installed verified `@supabase/supabase-js@^2.121.0` in server and client.
- [x] Server-side `PersistenceService` (`apps/multiplayer-server/src/persistence/PersistenceService.ts`) with automatic non-fatal local in-memory fallback when Supabase credentials are absent.
- [x] Non-blocking lifecycle hooks inside `VillaRoom` (`game_sessions`, `session_players`, `clue_collections`, `mission_results`, `achievements`, `memory_cards`).
- [x] Express endpoints: `GET /api/players/:playerId/history`, `POST /api/feedback`, and `persistenceMode` reported in `GET /health`.
- [x] Client `AuthProfileService` (`apps/game-client/src/network/AuthProfileService.ts`) supporting Supabase Anonymous Auth + profile/preferences sync + optional email account linking, with automatic `localStorage` fallback.
- [x] **Profile & History modal** on Welcome screen + **6-question Post-Session Feedback form** on Final Results (zero private chat recording).
- [x] 24/24 unit tests passing + live fallback smoke test verified (`persistenceMode: "local"`, 1 completed session + 7 achievements persisted & fetched via HTTP, feedback accepted).

#### Phase 6: Mobile, PWA & Deployment Readiness
- [x] **PWA Manifest & Icons**: Added `manifest.webmanifest`, generated 5 crisp original ENE app icons (`192`, `512`, `maskable-512`, `apple-touch-icon`, `favicon-32`) in `apps/game-client/public/icons/`, and updated `index.html` with mobile viewport/safe-area & Apple meta tags.
- [x] **Lightweight Service Worker (`sw.js`)**: Caches static shell assets in production builds while explicitly bypassing `/api/*`, `/colyseus`, `/matchmake`, `/health`, and cross-origin/WebSocket requests.
- [x] **Mobile UX & Audio Unlock**: Safe-area inset padding across modals/HUD/joystick, `overscroll-behavior: none` & `touch-action: manipulation`, dismissible **Rotate to Landscape** banner on narrow portrait screens during gameplay, and global first-gesture Web Audio unlock in `main.ts` (iOS Safari & Android Chrome safe).
- [x] **Capacitor 9 Mobile Packaging**: Verified & installed `@capacitor/core`, `@capacitor/cli`, `@capacitor/android`, `@capacitor/ios` (`^9.2.1`), configured `capacitor.config.ts` (`com.ene.villa`), initialized Android project (`apps/game-client/android/`), and verified synced PWA assets. iOS Xcode steps documented in `docs/deployment/MOBILE_BUILDS.md` (`pod install` skipped on Windows).
- [x] **Deployment Configs (Not Deployed)**: Cloudflare Pages `_redirects` & `_headers`, production multi-stage server `Dockerfile` + `.dockerignore`, and `docs/deployment/DEPLOYMENT.md`.
- [x] 24/24 unit tests passing + full monorepo production build + Capacitor Android asset sync verified.

#### Phase 7: QA, Stress Testing, Safety, Monitoring & Beta Release Checklist
- [x] **Safety & Moderation Controls**: In-game **🛡️ Players & Safety** modal with instant local **Mute/Block** filtering for chat & quick messages + structured **Report Player** submission to rate-limited `POST /api/reports` (stored via `PersistenceService` with local fallback) + idempotent SQL migration `database/migrations/002_safety_reports.sql` (RLS enabled).
- [x] **Optional Env-Gated Monitoring & Analytics**: Zero-overhead client (`apps/game-client/src/utilities/telemetry.ts`) and server (`apps/multiplayer-server/src/utilities/telemetry.ts`) hooks for Sentry & PostHog (`VITE_SENTRY_DSN`, `SENTRY_DSN`, `VITE_POSTHOG_KEY`, `VITE_POSTHOG_HOST`) — silent no-ops when unset, strictly strips chat/PII keys.
- [x] **Automated 6-Player Stress & Resilience Suite** (`npm run test:e2e` → `scripts/stress-test-6p.mjs`):
  - [x] 6 simultaneous players active across all 5 villa rooms concurrently
  - [x] Chat spam rate limiting & distant door teleport rejection
  - [x] Unexpected network drop & reconnection recovery (zero crashes, zero duplicates)
  - [x] Mid-mission player disconnect (mission remains completable, zero soft-lock)
  - [x] Room owner disconnect (clean automatic owner transfer)
  - [x] Full Episode replay (`Play Again` reset by transferred host) + `POST /api/reports`
- [x] **Beta Release Checklist**: `docs/deployment/BETA_RELEASE_CHECKLIST.md` detailing env vars, Supabase migrations, first live 6-friend beta runbook, Definition of Done status, and V2 backlog.

#### Post-V1 Enhancement: Real-Time Spatial Proximity Voice Chat
- [x] WebRTC audio-only mesh signaled via Colyseus `VillaRoom` (`voice_join`, `voice_leave`, `voice_mute_state`, `voice_speaking`, targeted `voice_signal` SDP/ICE relay; automatic disconnect cleanup).
- [x] Pure spatial audio math in `packages/utilities/src/spatial.ts` (`100%` within `140px`, smooth falloff to `18%` at `520px`, stereo pan `±0.75`, strict cross-room privacy mute, Intercom/Finale override, Safety Mute/Block respect).
- [x] Client `VoiceManager.ts` using native `RTCPeerConnection` + Web Audio (`GainNode` + `StereoPannerNode` + `AnalyserNode`), optional `VITE_ICE_SERVERS_JSON`, automatic BGM ducking (~40%) when friends speak, and friendly HTTPS/mic-permission error messages.
- [x] Custom SVG Voice HUD pill (`Join Voice`, `Mic On/Muted` with `M` desktop shortcut, `Room / Intercom` toggle) and live animated speaking rings around speaking avatars in `VillaRoomScene`.
- [x] 29/29 unit tests passing (5 new spatial audio tests).

#### Post-V1 Enhancement: Die-Cut ENE Reaction Sticker System & Road-Trip Villa Props
- [x] 12 synced Tenglish buddy-trip reaction stickers (`STICKER_DEFINITIONS` + `isValidStickerId()` in `packages/shared-types`): *Em chestunnam ra...?*, *Evaru nuvvu?*, *Cool ra...*, *Ayyoo...*, *Navvu osthundi ra...*, *Chill ra...*, *Serious ga cheptunna...*, *Hello... cheppandi...*, *Life lo ilanti moments kavali...*, *Hyderabad feel* (Charminar sunset skyline), *Good vibes!*, and *Malli Kaluddam...*.
- [x] Rate-limited `send_sticker` handler (`SlidingWindowRateLimiter(5, 3500)`) in `VillaRoom.ts` validating IDs and broadcasting `player_sticker` to all room members (with Safety Mute/Block filtering locally).
- [x] Canvas2D die-cut sticker renderer (`apps/game-client/src/ui/StickerArt.ts`) with thick white sticker outline, drop shadow, and automatic lazy drop-in PNG probe (`/assets/stickers/<stickerId>.png`) documented in `apps/game-client/public/assets/stickers/README.md`.
- [x] In-world floating stickers popping above character heads (`VillaRoomScene.showSticker`) with spring-bounce scale, slight tilt, and 3.2s fade-out + compact die-cut sticker bubbles inside the Villa Chat feed + tabbed **Stickers & Emotes** 3-column mobile-friendly drawer (custom SVG icons, zero raw emojis).
- [x] ENE Hyderabad-to-Goa villa props: framed vintage sky-blue convertible sunset poster & film clapperboard (`LivingRoomArt.ts`), Charminar sunset silhouette print (`BedroomArt.ts`), and overhead warm string-light party festoons (`GardenArt.ts`).
- [x] 32/32 unit tests passing (3 new sticker validation & rate-limit tests) + full 5-workspace build.

#### Post-V1 Enhancement: Studio-Style Painted 2D Chibi Sprite Sheets (All 6 Friends)
- [x] Generated cohesive 2D illustrated character sheets matching Tharun's exact reference sheet style (`Idle` 4f, `Run` 4f, `Jump`, `Attack`, `Hurt`, `Die`, square bust portrait) for all 6 real friends: **Tharun** (`vivek`), **Kaushik**, **Karthik**, **Uppi**, **Shirley**, and **Rishi**.
- [x] Built reusable transparent flood-fill slicer (`scripts/slice_character_sheet.py`) and exported **78 crisp PNG frames** (`160×160` sprites + `256×256` `portrait.png`) into `apps/game-client/public/assets/avatars/<id>/`.
- [x] Upgraded `CharacterArt.ts` to play the real painted sprite-sheet animations (`idle_0..3`, `run_0..3`, `jump`, `attack`, `hurt`, `die`) with soft dynamic ground shadow, subtle squash/stretch breathing, wearable accessory overlays, and bust portraits in Character Select / Lobby / Profile cards.
- [x] 32/32 unit tests passing + full 5-workspace build + Capacitor Android copy verified.

#### Post-V1 Enhancement: Cinematic Atmosphere, Surface Foley & Acoustic Voice Occlusion
- [x] **Surface-aware footstep foley** (`AudioManager.playFootstep`): distinct Web Audio synthesis for `wood`, `rug`, `tile`, and `gravel`, synced to player stride cadence inside `VillaRoomScene`.
- [x] **Room ambient soundscapes** (`AudioManager.setRoomAmbience`): rhythmic ceiling-fan hum (Living Room), pot simmer + faint utensil clink (Kitchen), hushed evening breeze (Bedroom), cricket double-chirps (Garden), and grandfather clock tick-tock (Mystery Room).
- [x] **Acoustic voice occlusion** (`VoiceManager.ts`): Web Audio `BiquadFilterNode` low-pass filter (`18000 Hz` open in same room → smoothly muffled `720 Hz` across walls/doorways).
- [x] **Dynamic lighting & film-set dressing**: volumetric golden window light cones, sunlit dust motes, Garden evening fireflies, light-reactive directional cast shadows under every character, wall-floor ambient occlusion, vintage tripod cinema camera + Goa duffel + shooting scripts + film canisters (Living Room), steel chai kettle + cutting glasses (Kitchen), half-packed bag + storyboards (Bedroom), gravel speckles (Garden), and subtle SVG film grain + warm aged-parchment/brass CSS vignette.

### Next Recommended Action
1. Review [docs/deployment/BETA_RELEASE_CHECKLIST.md](./docs/deployment/BETA_RELEASE_CHECKLIST.md) and provision production hosting (Cloudflare Pages + Colyseus Cloud / Docker VPS + optional Supabase) when ready.
2. Run your first live 6-friend beta session and track the primary metric: whether the group voluntarily books another ENE night within 7 days!
