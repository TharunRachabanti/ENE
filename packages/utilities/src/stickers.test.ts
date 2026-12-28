import { describe, expect, it } from "vitest";
import { STICKER_BY_ID, STICKER_DEFINITIONS, isValidStickerId } from "@ene/shared-types";
import { SlidingWindowRateLimiter } from "./index.js";

describe("ENE Reaction Sticker System", () => {
  it("defines all 12 expressive Tenglish reaction stickers with unique IDs", () => {
    expect(STICKER_DEFINITIONS).toHaveLength(12);
    expect(new Set(STICKER_DEFINITIONS.map((s) => s.id)).size).toBe(12);

    const expectedIds = [
      "em_chestunnam",
      "evaru_nuvvu",
      "cool_ra",
      "ayyoo",
      "navvu_osthundi",
      "chill_ra",
      "serious_ga",
      "hello_cheppandi",
      "life_moments",
      "hyderabad_feel",
      "good_vibes",
      "malli_kaluddam",
    ];
    for (const id of expectedIds) {
      expect(isValidStickerId(id)).toBe(true);
      expect(STICKER_BY_ID[id as keyof typeof STICKER_BY_ID].caption.length).toBeGreaterThan(2);
    }
  });

  it("rejects invalid or forged sticker IDs", () => {
    expect(isValidStickerId("not_a_sticker")).toBe(false);
    expect(isValidStickerId("")).toBe(false);
    expect(isValidStickerId(null)).toBe(false);
    expect(isValidStickerId(42)).toBe(false);
  });

  it("rate limits rapid sticker spam per player", () => {
    const limiter = new SlidingWindowRateLimiter(5, 3500);
    for (let i = 0; i < 5; i++) {
      expect(limiter.allow("p1", 1000 + i * 100)).toBe(true);
    }
    expect(limiter.allow("p1", 1600)).toBe(false);
    expect(limiter.allow("p2", 1600)).toBe(true);
    expect(limiter.allow("p1", 5000)).toBe(true);
  });
});
