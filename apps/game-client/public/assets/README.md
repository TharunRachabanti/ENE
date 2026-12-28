# ENE Asset Replacement Pipeline

Because original illustrated art generation was temporarily unavailable (`503`), Phase 1 uses crisp, cozy procedural illustrations rendered directly inside Phaser (`VillaArt.ts` and `CharacterRenderer.ts`).

When you add Krita, Aseprite, or generated PNG artwork, place files at the exact paths below. The client automatically detects and upgrades to raster artwork once enabled in `apps/game-client/src/utilities/assetManifest.ts`:

- `backgrounds/welcome-villa-bg.png` — 1280×720+ warm golden-hour villa courtyard illustration (no text).
- `rooms/living-room-bg.png` — 1280×720 top-down 3/4 cozy living room interior.
- `rooms/kitchen-bg.png` — Phase 2.
- `rooms/bedroom-bg.png` — Phase 2.
- `rooms/garden-bg.png` — Phase 2.
- `rooms/mystery-room-bg.png` — Phase 2.
- `characters/<characterId>.png` — Sprite sheets for `fox`, `panda`, `rabbit`, `cat`, `bear`, `monkey`, `dog`, `penguin` supporting `idle`, `walk`, `sit`, `wave`, `laugh`, `dance`, `cry`, `surprise`.

All assets must be original or properly licensed for commercial distribution. Never commit copyrighted characters.
