import { describe, expect, it } from "vitest";
import { CHARACTERS, EMOTES, LIVING_ROOM_LAYOUT, QUICK_MESSAGES } from "./index.js";

describe("@ene/mission-configs", () => {
  it("defines 8 distinct cartoon characters", () => {
    expect(CHARACTERS).toHaveLength(8);
    expect(new Set(CHARACTERS.map((c) => c.id)).size).toBe(8);
  });

  it("defines 8 quick messages and 8 emotes", () => {
    expect(QUICK_MESSAGES).toHaveLength(8);
    expect(EMOTES).toHaveLength(8);
  });

  it("defines 6 living room spawn points inside walk bounds", () => {
    expect(LIVING_ROOM_LAYOUT.spawnPoints).toHaveLength(6);
    const b = LIVING_ROOM_LAYOUT.walkBounds;
    for (const sp of LIVING_ROOM_LAYOUT.spawnPoints) {
      expect(sp.x).toBeGreaterThanOrEqual(b.x);
      expect(sp.x).toBeLessThanOrEqual(b.x + b.width);
      expect(sp.y).toBeGreaterThanOrEqual(b.y);
      expect(sp.y).toBeLessThanOrEqual(b.y + b.height);
    }
  });
});
