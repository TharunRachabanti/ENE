# ENE Testing Guide

## Automated Tests & Checks

```bash
# Run unit tests (24 tests across utilities, room layouts, missions, story & persistence)
npm test

# Run live 6-player stress, resilience & full-episode E2E test suite
npm run test:e2e

# Typecheck all workspaces
npm run typecheck

# Build all packages, server, and client
npm run build
```

### What `npm run test:e2e` Verifies
1. **6 simultaneous players** moving, chatting, emoting & spreading across all 5 villa rooms concurrently
2. **Rate limiting & validation** (chat spam blocked, distant door teleport rejected)
3. **Unexpected drop & reconnection** within the reconnection window (no crash, no duplicate player)
4. **Mid-mission player disconnect** (mission stays completable, never soft-locks)
5. **Room owner disconnect** mid-session (clean automatic owner transfer)
6. **Full Episode replay** (all 3 missions → Six Keys finale → vote → `Play Again` reset by new host + `POST /api/reports`)

## Manual Verification: Phase 1 (Six Friends, One Villa)

### 1. Start server & client
Terminal 1:
```bash
npm run dev:server
```
Terminal 2:
```bash
npm run dev:client
```

### 2. Verify health endpoint
Open `http://localhost:2567/health` → expect JSON `{ "ok": true, "service": "ene-multiplayer-server", ... }`.

### 3. Test 6-player real-time sync
1. Open the game client in Tab 1 (`http://localhost:5173`).
2. Click **Play Together**, enter a name, click **Create Private Room**.
3. Pick an animal character, outfit, and hat; confirm into the **Friend Lobby**.
4. Copy the 6-character invitation code or click **Copy Invite Link**.
5. Open 5 more browser tabs (or phones on the same Wi-Fi using your computer's LAN IP) and join using the code or link.
6. Verify all 6 slots fill with distinct names, avatars, and online statuses.
7. Toggle **Ready** on each player, then have the host click **Start Full Adventure** (or **Enter Living Room Now** with fewer players).
8. After the `3... 2... 1...` countdown, move each character using `WASD` / Arrow keys / mobile joystick:
   - Movement should look smooth and jitter-free across tabs.
   - Test Sofa sitting (`E`), TV channel switching (`E`), Red Telephone (`E`), and Photo Shelf (`E`).
   - Send text chat messages, quick messages, and emotes (`Wave`, `Laugh`, `Dance`, etc.) and verify all players see them.
9. Close one tab temporarily and reopen/disconnect to confirm host transfer and clean departure messages.

### 4. Test Offline Solo Preview
Without starting the server, click **Explore Living Room (Solo)** from the Welcome Screen to verify character rendering, animations, movement, collisions, and furniture interactions.
