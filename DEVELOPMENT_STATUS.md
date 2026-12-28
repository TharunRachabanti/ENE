# ENE Development Status

Last updated: 2026-12-28

## Current Milestone: Phase 1 — Six-Player Multiplayer Prototype

### Completed Features

#### Phase 0: Environment & Architecture
- [x] Verified empty workspace and toolchain (`Node v24.12.0`, `npm 11.6.2`, `Git 2.53.0`).
- [x] Verified latest compatible npm package versions directly from the npm registry:
  - `phaser@3.90.0` (latest Phaser 3.x matching locked stack)
  - `colyseus@^0.18.12`, `@colyseus/sdk@^0.18.11`, `@colyseus/schema@^5.0.53`, `@colyseus/ws-transport@^0.18.5`
  - `typescript@^5.9.3`, `vite@^7.3.8`, `vitest@^5.1.2`, `express@^5.3.0`
- [x] Monorepo workspace structure created (`apps/game-client`, `apps/multiplayer-server`, `packages/shared-types`, `packages/utilities`, `packages/mission-configs`).
- [x] `.env.example`, `.gitignore`, `.prettierrc`, `tsconfig.base.json`, `README.md`, `ARCHITECTURE.md`, `TESTING.md`.

#### Phase 1: Six-Player Prototype
- [x] Original cozy illustrated golden-hour villa Welcome Screen (Phaser animated porch guests + fireflies + crisp UI).
- [x] Create Room & Join Room flow with server-generated unique 6-character invitation codes (ambiguous chars `0/O/1/I/L` excluded).
- [x] Invitation link support (`?room=CODE`), Copy Invite Link, and native Web Share API button when available.
- [x] Character Selection screen with 8 original cartoon characters (Fox, Panda, Rabbit, Cat, Bear, Monkey, Dog, Penguin), 4 outfits, 7 hats/accessories, display name, and live animated preview for all 8 states.
- [x] 6-slot Friend Lobby showing avatar, display name, online/reconnecting status, Ready status, Room Owner crown, and countdown before entering.
- [x] Owner can start full adventure at 4–6 ready players OR click **Enter Living Room Now** to test multiplayer immediately with 1–6 players.
- [x] Authoritative Colyseus `VillaRoom`:
  - Max 6 players per room, private room codes, room lookup HTTP endpoint (`GET /api/rooms/:code`).
  - Server-side movement simulation (20 Hz), speed/bounds/collider validation, duplicate connection replacement, owner transfer on leave.
  - Disconnection grace window (`RECONNECTION_SECONDS`, default 45s).
  - Rate-limited text chat, 8 quick messages, 8 animated emotes, and furniture interaction validation.
- [x] Illustrated top-down 3/4 **Living Room** scene:
  - Honey-oak plank floor, sunlit arched windows, woven rug, plush teal sofa, armchairs, coffee table with wax-sealed invitation envelope, bookshelf with photo frames, vintage red rotary telephone, retro TV console with animated channels, lamps, potted plants, and doorways to Kitchen/Bedroom/Garden/Mystery Room.
  - Smooth 60 FPS local movement (WASD / Arrow keys / mobile touch joystick) + remote player interpolation + proximity interaction prompts (`E` key or tap).
  - Synthesized Web Audio ambient loop + SFX with Mute/Volume settings.
  - Clearly labeled Offline Solo Preview mode if running without the multiplayer server.
- [x] Unit tests for `@ene/utilities` and `@ene/mission-configs` passing (8/8 tests).
- [x] End-to-end 6-player WebSocket smoke test verified against live Colyseus server (room creation, code lookup, 6 simultaneous joins, movement simulation, chat delivery, emote broadcast, ready check + 3s countdown, clean room disposal).

### Pending / Remaining Phases
- **Phase 2 — Complete Villa:** Kitchen, Bedroom, Garden, and Mystery Room scenes + room transitions + mini-map.
- **Phase 3 — Mini-games:** *The Impossible Dinner* (Kitchen), *The Photograph That Never Happened* (Bedroom), *The Garden of Living Drawings* (Garden).
- **Phase 4 — Story Episode 1:** *The Seventh Guest* dialogues, clue sharing across pairs, surprise event manager, *Six Keys of Time* finale, branching endings.
- **Phase 5 — Persistence:** Supabase Auth (guest/anonymous + linking), PostgreSQL migrations, RLS policies, achievements, session history, group memory cards.
- **Phase 6 — Mobile & Browser Packaging:** PWA manifest, Capacitor Android/iOS setup, Cloudflare Pages + Colyseus Cloud deployment configs.
- **Phase 7 — QA & Beta Release:** 6-device stress test, low-end device profiling, security audit, Sentry & PostHog integration.

### Known Issues & Notes
- `image-generator` returned `HTTP 503 No capacity available` during initial setup; Phase 1 ships with clean, original procedural Canvas2D/Phaser illustrations and a documented PNG drop-in pipeline in `apps/game-client/public/assets/README.md`.
- Voice chat is intentionally excluded from V1 per product scope.
- Supabase, Sentry, and PostHog credentials are not yet configured (not needed for Phase 1 local multiplayer).

### Next Recommended Action
1. Verify 6 browser tabs/devices joining the same local room and moving/chatting/emoting in real time.
2. Begin **Phase 2**: build the remaining four illustrated villa rooms (Kitchen, Bedroom, Garden, Mystery Room) and synchronized door transitions between rooms.
