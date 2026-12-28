import { ENE_CONSTANTS, type Rect } from "@ene/shared-types";

// Excludes easily confused characters (0, O, 1, I, L)
const ROOM_CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

export function generateRoomCode(length: number = ENE_CONSTANTS.ROOM_CODE_LENGTH): string {
  let code = "";
  for (let i = 0; i < length; i++) {
    const idx = Math.floor(Math.random() * ROOM_CODE_ALPHABET.length);
    code += ROOM_CODE_ALPHABET[idx];
  }
  return code;
}

export function normalizeRoomCode(input: string): string {
  return input.trim().toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, ENE_CONSTANTS.ROOM_CODE_LENGTH);
}

export function isValidRoomCode(input: string): boolean {
  const normalized = normalizeRoomCode(input);
  return normalized.length === ENE_CONSTANTS.ROOM_CODE_LENGTH;
}

export function sanitizeDisplayName(input: string): string {
  const cleaned = input.replace(/\s+/g, " ").trim().slice(0, ENE_CONSTANTS.DISPLAY_NAME_MAX_LENGTH);
  return cleaned.length > 0 ? cleaned : "Guest";
}

export function sanitizeChatMessage(input: string): string {
  return input.replace(/\s+/g, " ").trim().slice(0, ENE_CONSTANTS.CHAT_MAX_LENGTH);
}

export function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export function circleIntersectsRect(cx: number, cy: number, radius: number, rect: Rect): boolean {
  const closestX = clamp(cx, rect.x, rect.x + rect.width);
  const closestY = clamp(cy, rect.y, rect.y + rect.height);
  const dx = cx - closestX;
  const dy = cy - closestY;
  return dx * dx + dy * dy < radius * radius;
}

export function resolvePosition(
  prevX: number,
  prevY: number,
  nextX: number,
  nextY: number,
  radius: number,
  walkBounds: Rect,
  colliders: Rect[]
): { x: number; y: number } {
  const minX = walkBounds.x + radius;
  const maxX = walkBounds.x + walkBounds.width - radius;
  const minY = walkBounds.y + radius;
  const maxY = walkBounds.y + walkBounds.height - radius;

  let resolvedX = clamp(nextX, minX, maxX);
  let resolvedY = clamp(prevY, minY, maxY);

  if (colliders.some((c) => circleIntersectsRect(resolvedX, resolvedY, radius, c))) {
    resolvedX = clamp(prevX, minX, maxX);
  }

  const candidateY = clamp(nextY, minY, maxY);
  if (!colliders.some((c) => circleIntersectsRect(resolvedX, candidateY, radius, c))) {
    resolvedY = candidateY;
  }

  return { x: resolvedX, y: resolvedY };
}

export class SlidingWindowRateLimiter {
  private readonly timestamps = new Map<string, number[]>();

  constructor(
    private readonly maxEvents: number,
    private readonly windowMs: number
  ) {}

  allow(key: string, now: number = Date.now()): boolean {
    const cutoff = now - this.windowMs;
    const history = (this.timestamps.get(key) ?? []).filter((t) => t > cutoff);
    if (history.length >= this.maxEvents) {
      this.timestamps.set(key, history);
      return false;
    }
    history.push(now);
    this.timestamps.set(key, history);
    return true;
  }

  clear(key: string): void {
    this.timestamps.delete(key);
  }
}

export function distance(x1: number, y1: number, x2: number, y2: number): number {
  return Math.hypot(x2 - x1, y2 - y1);
}

export {
  SPATIAL_AUDIO_CONSTANTS,
  computeSpatialAudio,
  type SpatialAudioInput,
  type SpatialAudioResult,
} from "./spatial.js";
