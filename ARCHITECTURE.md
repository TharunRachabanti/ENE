# ENE Architecture

## Locked Technology Stack (Verified 2026-12-28)

| Layer | Technology | Version | Reason |
| --- | --- | --- | --- |
| Game Client | Phaser 3 + TypeScript + Vite | `phaser@3.90.0`, `vite@^7.3.8`, `ts@^5.9.3` | Locked stack; fast HMR, small solo-friendly toolchain, WebGL/Canvas rendering. |
| Multiplayer Server | Colyseus + Express + WebSocket | `colyseus@^0.18.12`, `@colyseus/sdk@^0.18.11`, `@colyseus/schema@^5.0.53` | Authoritative room state, built-in reconnection, decorator-free Schema 5 state sync. |
| Shared Packages | npm workspaces | Built-in with Node 24 | Zero extra build tools; single source of truth for types, layouts, and validators. |
| Database (Phase 5) | Supabase PostgreSQL + Auth + RLS | Pending credentials | Guest auth, persistent profiles, achievements, memory cards. Live coordinates never hit DB. |
| Mobile (Phase 6) | Capacitor (Android & iOS) | Pending Phase 6 | Reuses the same Phaser/Vite web bundle with safe-area & touch support. |

## Single Source of Truth

`packages/mission-configs` exports `LIVING_ROOM_LAYOUT` containing:
- Room dimensions (`1280×720`)
- Walkable interior bounds
- Furniture colliders
- Interactable object bounding boxes & actions
- Six spawn points

Both `VillaRoom` (server-authoritative physics) and `LivingRoomScene` (client-side prediction & rendering) import the exact same layout and `resolvePosition()` collision helper from `@ene/utilities`.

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

### Reconnection & Security
- `allowReconnection(client, RECONNECTION_SECONDS)` keeps disconnected friends' slots reserved (default 45s).
- Duplicate `playerId` connections replace the stale session cleanly.
- Room ownership automatically transfers if the owner leaves.
- Sliding-window rate limiters protect chat, emotes, and interactions.
