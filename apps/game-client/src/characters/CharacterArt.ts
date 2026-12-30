import { CHARACTER_BY_ID } from "@ene/mission-configs";
import {
  normalizeCharacterId,
  type AccessoryId,
  type CharacterAnimationState,
  type CharacterId,
  type OutfitId,
} from "@ene/shared-types";

export interface CharacterDrawOptions {
  characterId: CharacterId;
  outfitId?: OutfitId;
  accessoryId?: AccessoryId;
  anim?: CharacterAnimationState;
  timeSec?: number;
  facing?: "left" | "right";
  scale?: number;
}

export type SpriteFrameName =
  | "portrait"
  | "idle_0"
  | "idle_1"
  | "idle_2"
  | "idle_3"
  | "run_0"
  | "run_1"
  | "run_2"
  | "run_3"
  | "jump"
  | "attack"
  | "hurt"
  | "die";

const ALL_FRAMES: SpriteFrameName[] = [
  "portrait",
  "idle_0",
  "idle_1",
  "idle_2",
  "idle_3",
  "run_0",
  "run_1",
  "run_2",
  "run_3",
  "jump",
  "attack",
  "hurt",
  "die",
];

const ALL_CHARACTER_IDS: CharacterId[] = [
  "vivek",
  "kaushik",
  "karthik",
  "uppi",
  "shirley",
  "rishi",
];

const spriteCache = new Map<CharacterId, Partial<Record<SpriteFrameName, HTMLImageElement>>>();
const preloadStarted = new Set<CharacterId>();
const loadedListeners = new Set<() => void>();

/** Subscribe to painted sprite sheet load events (used to refresh Character Select / Lobby portraits). */
export function onCharacterSpritesLoaded(cb: () => void): () => void {
  loadedListeners.add(cb);
  return () => loadedListeners.delete(cb);
}

/** Eagerly loads painted sprite sheets & portraits from `/assets/avatars/<id>/<frame>.png`. */
export function preloadCharacterSprites(characterId?: CharacterId): void {
  if (typeof window === "undefined") return;
  const targets = characterId ? [normalizeCharacterId(characterId)] : ALL_CHARACTER_IDS;

  for (const id of targets) {
    if (preloadStarted.has(id)) continue;
    preloadStarted.add(id);
    const bag: Partial<Record<SpriteFrameName, HTMLImageElement>> = {};
    spriteCache.set(id, bag);

    for (const frame of ALL_FRAMES) {
      const img = new Image();
      img.onload = () => {
        bag[frame] = img;
        if (frame === "portrait" || frame === "idle_0") {
          for (const cb of loadedListeners) cb();
        }
      };
      img.src = `/assets/avatars/${id}/${frame}.png`;
    }
  }
}

/** Returns the crisp square bust portrait URL for Character Select & Lobby cards. */
export function getCharacterPortraitUrl(characterId: CharacterId): string {
  const id = normalizeCharacterId(characterId);
  preloadCharacterSprites(id);
  return `/assets/avatars/${id}/portrait.png`;
}

function pickFrame(
  bag: Partial<Record<SpriteFrameName, HTMLImageElement>> | undefined,
  anim: CharacterAnimationState,
  timeSec: number
): HTMLImageElement | null {
  if (!bag) return null;
  const idleIdx = Math.floor(timeSec * 5.2) % 4;
  const runIdx = Math.floor(timeSec * 10.5) % 4;

  switch (anim) {
    case "walk":
      return bag[`run_${runIdx}` as SpriteFrameName] ?? bag.run_0 ?? bag.idle_0 ?? null;
    case "wave":
      return bag.attack ?? bag.idle_0 ?? null;
    case "dance":
      return Math.floor(timeSec * 6) % 2 === 0
        ? (bag.jump ?? bag.run_1 ?? bag.idle_0 ?? null)
        : (bag.attack ?? bag.idle_2 ?? bag.idle_0 ?? null);
    case "surprise":
      return bag.jump ?? bag.idle_0 ?? null;
    case "cry":
      return bag.hurt ?? bag.idle_0 ?? null;
    case "laugh":
      return Math.floor(timeSec * 8) % 2 === 0
        ? (bag.jump ?? bag.idle_1 ?? bag.idle_0 ?? null)
        : (bag.die ?? bag.idle_3 ?? bag.idle_0 ?? null);
    case "sit":
      return bag.idle_0 ?? null;
    case "idle":
    default:
      return bag[`idle_${idleIdx}` as SpriteFrameName] ?? bag.idle_0 ?? null;
  }
}

/**
 * Renders the painted illustrated 2D chibi game sprite sheet frames (`Idle`, `Run`,
 * `Jump`, `Attack`, `Hurt`, `Die`) centered at `(0, 0)` where `y=0` is the feet line.
 * Falls back cleanly to a minimal colored silhouette while the PNG frames finish loading.
 */
export function drawCharacterOnCanvas(
  ctx: CanvasRenderingContext2D,
  options: CharacterDrawOptions
): void {
  const {
    anim = "idle",
    timeSec = 0,
    facing = "right",
    scale = 1,
    accessoryId = "none",
  } = options;

  const characterId = normalizeCharacterId(options.characterId);
  preloadCharacterSprites(characterId);

  const bag = spriteCache.get(characterId);
  const frameImg = pickFrame(bag, anim, timeSec);

  const isWalk = anim === "walk";
  const isDance = anim === "dance";
  const isSit = anim === "sit";
  const isSurprise = anim === "surprise";
  const isLaugh = anim === "laugh";

  const breathe = Math.sin(timeSec * 3.1) * 0.015;
  const walkBob = isWalk ? Math.abs(Math.sin(timeSec * 10.5)) * 2.5 : 0;
  const danceBob = isDance ? Math.abs(Math.sin(timeSec * 8.5)) * 6.0 : 0;
  const surpriseHop = isSurprise ? Math.abs(Math.sin(timeSec * 8)) * 7.0 : 0;
  const laughShake = isLaugh ? Math.sin(timeSec * 20) * 1.6 : 0;

  ctx.save();
  ctx.scale(facing === "left" ? -scale : scale, scale);

  // Soft warm elliptical ground shadow matching the character sheet
  const shadowScale = Math.max(0.75, 1 - (danceBob + surpriseHop) * 0.024);
  ctx.fillStyle = "rgba(32, 18, 10, 0.30)";
  ctx.beginPath();
  ctx.ellipse(0, 1, 24 * shadowScale, 7.2 * shadowScale, 0, 0, Math.PI * 2);
  ctx.fill();

  const offsetY = (isSit ? 6 : 0) - walkBob - danceBob - surpriseHop;
  ctx.translate(laughShake, offsetY);

  if (frameImg) {
    // Subtle organic squash/stretch breathing while preserving crisp painted art
    ctx.scale(1 - breathe * 0.5, 1 + breathe);
    const drawSize = 104;
    ctx.drawImage(frameImg, -drawSize / 2, -drawSize + 8, drawSize, drawSize);
  } else {
    // Brief warm placeholder while sprite frames decode on first load
    const def = CHARACTER_BY_ID[characterId];
    ctx.fillStyle = def.primaryColor;
    ctx.strokeStyle = "#2A1C14";
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.roundRect(-14, -42, 28, 34, 10);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#D6A078";
    ctx.beginPath();
    ctx.arc(0, -56, 17, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Optional tiny floating accessory marker (party hat / crown / bow) perched above painted head
  if (accessoryId !== "none") {
    drawTinyAccessory(ctx, accessoryId, CHARACTER_BY_ID[characterId].accentColor);
  }

  ctx.restore();
}

function drawTinyAccessory(
  ctx: CanvasRenderingContext2D,
  accessoryId: AccessoryId,
  accent: string
): void {
  ctx.save();
  ctx.translate(2, -88);
  ctx.strokeStyle = "#2A1C14";
  ctx.lineWidth = 2;
  if (accessoryId === "party_hat") {
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.moveTo(-9, 0);
    ctx.lineTo(0, -20);
    ctx.lineTo(9, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (accessoryId === "beret") {
    ctx.fillStyle = "#C84B47";
    ctx.beginPath();
    ctx.ellipse(-2, -2, 14, 6.5, -0.18, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (accessoryId === "sunhat") {
    ctx.fillStyle = "#F0CA78";
    ctx.beginPath();
    ctx.ellipse(0, -1, 22, 5.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, -2, 11, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (accessoryId === "beanie") {
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.arc(0, 0, 14, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (accessoryId === "bow") {
    ctx.fillStyle = "#DF6477";
    ctx.beginPath();
    ctx.ellipse(8, -2, 6, 3.8, -0.3, 0, Math.PI * 2);
    ctx.ellipse(16, 1, 6, 3.8, 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

/** Returns the crisp square illustrated portrait URL for Character Select, Lobby & Profile cards. */
export function renderCharacterAvatarDataUrl(
  characterId: CharacterId,
  _outfitId: OutfitId = "classic",
  _accessoryId: AccessoryId = "none",
  _size = 96
): string {
  return getCharacterPortraitUrl(characterId);
}
