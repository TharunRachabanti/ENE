# ENE Architecture

## Locked Technology Stack (Verified 2026-12-28)

| Layer | Technology | Version | Reason |
| --- | --- | --- | --- |
| Game Client | Phaser 3 + TypeScript + Vite | `phaser@3.90.0`, `vite@^7.3.8`, `ts@^5.9.3` | Locked stack; fast HMR, small solo-friendly toolchain, WebGL/Canvas rendering. |
| Multiplayer Server | Colyseus + Express + WebSocket | `colyseus@^0.18.12`, `@colyseus/sdk@^0.18.11`, `@colyseus/schema@^5.0.53` | Authoritative room state, built-in reconnection, decorator-free Schema 5 state sync. |
| Shared Packages | npm workspaces | Built-in with Node 24 | Zero extra build tools; single source of truth for types, layouts, and validators. |
| Database (Phase 5) | Supabase PostgreSQL + Auth + RLS | Pending credentials | Guest auth, persistent profiles, achievements, memory cards. Live coordinates never hit DB. |
| Mobile (Phase 6) | Capacitor (Android & iOS) | Pending Phase 6 | Reuses the same Phaser/Vite web bundle with safe-area & touch support. |

## Single Source of Truth (5-Room Villa)

`packages/mission-configs/src/rooms.ts` exports `ROOM_LAYOUTS` for all five connected rooms (`living_room`, `kitchen`, `bedroom`, `garden`, `mystery_room`):
- Room dimensions (`1280×720`)
- Walkable interior bounds & furniture colliders
- Symmetric door portals with safe non-overlapping arrival spawn coordinates
- Interactable object bounding boxes, seat anchors, actions & flavor text
- Six spawn points per room

Both `VillaRoom` (server-authoritative physics, door validation & interactions) and `VillaRoomScene` (client-side prediction, fade transitions & rendering) import the exact same `ROOM_LAYOUTS` and `resolvePosition()` collision helper from `@ene/utilities`.

### Multi-Room Architecture
- **Room Topology**: `Living Room` is the central hub connected to `Kitchen` (west), `Bedroom` (east), `Garden` (south), and `Mystery Room` (north-east arch).
- **Door Portal Validation (`enter_door`)**: Server verifies the player is near a valid portal in their `currentRoom`, enforces a `650ms` transition cooldown, moves `player.currentRoom` + `(x, y)` to a collision-resolved arrival spawn, clears `seatedAtId`, and broadcasts `room_transition`.
- **Presence Filtering**: Clients render only players whose `currentRoom` matches the local player's room while displaying every friend's room dot on the compact **Villa Mini-Map**.
- **Viewport Scaling**: `WelcomeScene` uses `Phaser.Scale.ENVELOP` (full-bleed hero art with zero sidebars); `VillaRoomScene` switches to `Phaser.Scale.FIT` so all four walls and doorways remain visible on desktop and mobile.

## Multiplayer Protocol (Phase 1)

### HTTP Endpoints
- `GET /health` — Server status check
- `GET /api/rooms/:code` — Validates a 6-character code and returns `roomId`, `playerCount`, `maxPlayers`, `phase` without exposing internal room list.

### Client → Server Messages
- `select_profile` — Updates validated display name, character, outfit, accessory.
- `toggle_ready` — Sets ready state while in `lobby`.
- `start_game` — Room owner only; starts countdown (`forcePrototype: true` allows testing with < 4 players).
- `return_lobby` — Room owner only; resets session back to lobby.
- `move_input` — Throttled normalized directional vector `{ dx, dy, seq }`; server clamps speed and resolves collisions at 20 Hz.
- `chat_send` — Rate-limited free text or quick message ID.
- `emote` — Rate-limited emote animation trigger.
- `interact` — Distance-checked furniture/door interaction.

### Server → Client Messages
- Colyseus Schema state patches (`VillaState` + `PlayerState` map)
- `chat_history` / `chat_message`
- `player_emote`
- `interaction_event`
- `server_error`

### Security & Reconnection
- `allowReconnection(client, RECONNECTION_SECONDS)` keeps disconnected friends' slots reserved (default 45s).
- Duplicate `playerId` connections replace the stale session cleanly.
- Room ownership automatically transfers if the owner leaves.
- Sliding-window rate limiters protect chat, emotes, interactions, and drawing strokes (35 strokes/s max).

## Phase 3: Mission Framework & Mini-Games
- **Concurrent Multi-Room Missions**: `VillaState.missions` maps each `MissionId` (`kitchen_impossible_dinner`, `bedroom_phantom_photo`, `garden_living_drawings`) to an independent `MissionState`, allowing pairs to run Kitchen, Bedroom, and Garden challenges in parallel.
- **Role Assignment**: Automatic per-room role distribution (`solo_all` for 1-player testing, `recipe_reader`/`ingredient_collector` for Kitchen, `detective` for Bedroom, `artist`/`guesser` for Garden).
- **Server-Side Authority**: All ingredient checks, mid-game step swaps, photo hotspot discoveries, fuzzy guess matching (`isGuessMatch`), Shadow Match answers, 1-second timers, clue unlocks (`unlockedCluesJson`), and living garden prop spawns (`gardenPropsJson`) are validated exclusively on the server.
- **Private Artist Prompt**: Drawing target prompts are sent directly to assigned `artist` / `solo_all` clients via `mission_secret` and never leaked in public room state.

## Phase 4: Story Episode 1, Surprise Events & Grand Finale
- **Episode Flow**: `lobby` → `intro` (skippable) → `exploring` (3 concurrent missions + cross-team clue broadcasts) → `finale` (`chest_reveal` → `six_keys` circular relay → `vote`) → `final_results` (future-selves ending + downloadable PNG Group Memory Card + `episode_play_again` reset).
- **Surprise Event Non-Interruption Guard**: `canTriggerSurpriseEvent()` blocks random events whenever any mini-game is `active` or during `six_keys` / `vote`. Active effects automatically expire and clear (`surpriseEventJson = "null"`).
- **Circular Relay Privacy**: Each player's `Six Keys of Time` instruction is sent privately via `finale_clues` so nobody holds their own station's answer in multiplayer (and 1-player solo testing displays all 6).
- **Fair Achievements**: `computeSessionAchievements()` spreads awards across all 7 categories (`Master Chef`, `Detective`, `Artist`, `Team Hero`, `Laughing Legend`, `Explorer`, `Best Communicator`) using fewest-awards tie-breaking so every active friend is recognized.

## Phase 5: Persistence, Auth & Privacy
- **Schema & RLS**: `database/migrations/001_initial_schema.sql` enables RLS on all 9 tables. Live player coordinates are never persisted; private chat content is never recorded in feedback or analytics.
- **Graceful Dual Mode**:
  - Server `PersistenceService` uses `SUPABASE_URL` + `SUPABASE_SERVICE_ROLE_KEY` (never exposed to clients) when present, and falls back to an in-memory store with clear startup logging when absent.
  - Client `AuthProfileService` uses `VITE_SUPABASE_URL` + `VITE_SUPABASE_ANON_KEY` for Supabase Anonymous Auth & optional email account linking, falling back seamlessly to `localStorage`.
- **Non-Blocking Writes**: `VillaRoom` invokes persistence asynchronously (`void ...`) so database latency never impacts real-time gameplay ticks.

## Phase 6: PWA, Mobile (Capacitor) & Deployment Readiness
- **PWA Shell**: `manifest.webmanifest` + `sw.js` cache static assets while explicitly excluding WebSocket, `/matchmake`, `/api/*`, and cross-origin traffic.
- **Capacitor 9 Wrapper**: `apps/game-client/capacitor.config.ts` (`com.ene.villa`) wraps the built `dist/` bundle directly for Android (`apps/game-client/android/`) and iOS (documented macOS/Xcode build flow).
- **Production Targets**: Cloudflare Pages (`_redirects`, `_headers`) for the client and a multi-stage Node 24 Docker image (`apps/multiplayer-server/Dockerfile`) for the Colyseus server behind TLS `wss://`.

## Spatial Proximity Voice Chat (WebRTC Audio Mesh)
- **Signaling**: Existing Colyseus `VillaRoom` relays targeted SDP `offer`/`answer` and `ice` candidates strictly to `targetSessionId` (`voice_signal`) with zero extra infrastructure.
- **Spatial Mixing**: `computeSpatialAudio()` (`@ene/utilities`) computes real-time gain & stereo pan from player coordinates and `currentRoom`, isolating different rooms automatically and overriding to centered 100% audio during `six_keys`/`vote`/`results` or manual **All-Villa Intercom**.
- **Ducking & Safety**: Active speech detected via Web Audio `AnalyserNode` ducks `AudioManager` BGM (~40%). Players muted/blocked in the Safety modal are silenced immediately (`gain = 0`).
