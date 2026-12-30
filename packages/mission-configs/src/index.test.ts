import { describe, expect, it } from "vitest";
import { ENE_CONSTANTS, normalizeCharacterId } from "@ene/shared-types";
import { circleIntersectsRect } from "@ene/utilities";
import {
  ALL_ROOM_IDS,
  CHARACTERS,
  EMOTES,
  QUICK_MESSAGES,
  ROOM_LAYOUTS,
} from "./index.js";

describe("@ene/mission-configs", () => {
  it("defines 6 distinct human ENE crew characters and migrates legacy animal IDs", () => {
    expect(CHARACTERS).toHaveLength(6);
    expect(new Set(CHARACTERS.map((c) => c.id)).size).toBe(6);
    expect(CHARACTERS.map((c) => c.id)).toEqual([
      "vivek",
      "kaushik",
      "karthik",
      "uppi",
      "shirley",
      "rishi",
    ]);
    expect(normalizeCharacterId("fox")).toBe("vivek");
    expect(normalizeCharacterId("panda")).toBe("kaushik");
    expect(normalizeCharacterId("rabbit")).toBe("karthik");
    expect(normalizeCharacterId("cat")).toBe("uppi");
    expect(normalizeCharacterId("bear")).toBe("shirley");
    expect(normalizeCharacterId("monkey")).toBe("rishi");
    expect(normalizeCharacterId("unknown")).toBe("vivek");
  });

  it("defines 8 quick messages and 8 emotes", () => {
    expect(QUICK_MESSAGES).toHaveLength(8);
    expect(EMOTES).toHaveLength(8);
  });

  it("defines all 5 villa rooms with valid spawn points", () => {
    expect(ALL_ROOM_IDS).toEqual([
      "living_room",
      "kitchen",
      "bedroom",
      "garden",
      "mystery_room",
    ]);

    for (const roomId of ALL_ROOM_IDS) {
      const room = ROOM_LAYOUTS[roomId];
      expect(room.spawnPoints).toHaveLength(6);
      const b = room.walkBounds;
      for (const sp of room.spawnPoints) {
        expect(sp.x).toBeGreaterThanOrEqual(b.x);
        expect(sp.x).toBeLessThanOrEqual(b.x + b.width);
        expect(sp.y).toBeGreaterThanOrEqual(b.y);
        expect(sp.y).toBeLessThanOrEqual(b.y + b.height);
      }
    }
  });

  it("connects every doorway symmetrically to a safe non-overlapping arrival point", () => {
    const r = ENE_CONSTANTS.PLAYER_RADIUS;
    for (const roomId of ALL_ROOM_IDS) {
      const room = ROOM_LAYOUTS[roomId];
      expect(room.doors.length).toBeGreaterThan(0);

      for (const door of room.doors) {
        const dest = ROOM_LAYOUTS[door.targetRoom];
        expect(dest).toBeDefined();

        // Arrival point must be inside destination walkBounds
        const b = dest.walkBounds;
        expect(door.targetX).toBeGreaterThanOrEqual(b.x + r);
        expect(door.targetX).toBeLessThanOrEqual(b.x + b.width - r);
        expect(door.targetY).toBeGreaterThanOrEqual(b.y + r);
        expect(door.targetY).toBeLessThanOrEqual(b.y + b.height - r);

        // Arrival point must NOT overlap any collider in destination room
        for (const col of dest.colliders) {
          expect(circleIntersectsRect(door.targetX, door.targetY, r, col)).toBe(false);
        }

        // Arrival point must NOT land immediately inside a return door portal (bounce prevention)
        for (const d of dest.doors) {
          const insidePortal =
            door.targetX >= d.x - 10 &&
            door.targetX <= d.x + d.width + 10 &&
            door.targetY >= d.y - 10 &&
            door.targetY <= d.y + d.height + 10;
          expect(insidePortal).toBe(false);
        }

        // Destination must have a door back to the originating room
        expect(dest.doors.some((d) => d.targetRoom === roomId)).toBe(true);
      }
    }
  });
});
