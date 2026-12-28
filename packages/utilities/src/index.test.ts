import { describe, expect, it } from "vitest";
import {
  SlidingWindowRateLimiter,
  generateRoomCode,
  isValidRoomCode,
  normalizeRoomCode,
  resolvePosition,
  sanitizeChatMessage,
  sanitizeDisplayName,
} from "./index.js";

describe("@ene/utilities", () => {
  it("generates valid 6-character room codes without ambiguous characters", () => {
    for (let i = 0; i < 30; i++) {
      const code = generateRoomCode();
      expect(code).toHaveLength(6);
      expect(isValidRoomCode(code)).toBe(true);
      expect(code).not.toMatch(/[01OIL]/);
    }
  });

  it("normalizes and validates user room code input", () => {
    expect(normalizeRoomCode("  ab-c234  ")).toBe("ABC234");
    expect(isValidRoomCode("abc234")).toBe(true);
    expect(isValidRoomCode("abc")).toBe(false);
  });

  it("sanitizes display names and chat messages", () => {
    expect(sanitizeDisplayName("   ")).toBe("Guest");
    expect(sanitizeDisplayName("  Tharun   Friend  ")).toBe("Tharun Friend");
    expect(sanitizeChatMessage("  hello   world  ")).toBe("hello world");
    expect(sanitizeChatMessage("x".repeat(300)).length).toBe(160);
  });

  it("clamps movement to walk bounds and resolves collider overlap", () => {
    const bounds = { x: 100, y: 100, width: 400, height: 300 };
    const colliders = [{ x: 240, y: 200, width: 80, height: 60 }];

    const clamped = resolvePosition(150, 150, 20, 20, 20, bounds, colliders);
    expect(clamped.x).toBe(120);
    expect(clamped.y).toBe(120);

    const blocked = resolvePosition(200, 230, 260, 230, 20, bounds, colliders);
    expect(blocked.x).toBe(200);
    expect(blocked.y).toBe(230);
  });

  it("enforces sliding window rate limits", () => {
    const limiter = new SlidingWindowRateLimiter(2, 1000);
    expect(limiter.allow("p1", 100)).toBe(true);
    expect(limiter.allow("p1", 200)).toBe(true);
    expect(limiter.allow("p1", 300)).toBe(false);
    expect(limiter.allow("p1", 1200)).toBe(true);
  });
});
