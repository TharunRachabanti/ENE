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
  /** Set false to always draw the illustrated chibi face instead of drop-in PNG. */
  useCustomPhoto?: boolean;
}

const OUTLINE = "#2E2018";

const customAvatarCache = new Map<CharacterId, HTMLImageElement | null>();
const customProbeStarted = new Set<CharacterId>();
const avatarLoadListeners = new Set<() => void>();

/** Registers a callback fired when any drop-in `/assets/avatars/<id>.png` finishes loading. */
export function onCustomAvatarLoaded(cb: () => void): () => void {
  avatarLoadListeners.add(cb);
  return () => avatarLoadListeners.delete(cb);
}

/** Returns true if a custom PNG headshot has loaded for the given avatar ID. */
export function hasCustomAvatarImage(characterId: CharacterId): boolean {
  return Boolean(customAvatarCache.get(normalizeCharacterId(characterId)));
}

/** Returns the public drop-in URL if a custom PNG exists (for crisp UI tiles). */
export function getCustomAvatarUrl(characterId: CharacterId): string | null {
  const id = normalizeCharacterId(characterId);
  probeCustomAvatar(id);
  return customAvatarCache.get(id) ? `/assets/avatars/${id}.png` : null;
}

function probeCustomAvatar(id: CharacterId): void {
  if (customProbeStarted.has(id) || typeof window === "undefined") return;
  customProbeStarted.add(id);

  const src = `/assets/avatars/${id}.png`;
  fetch(src, { method: "HEAD" })
    .then((res) => {
      const ct = res.headers.get("content-type") ?? "";
      if (!res.ok || ct.includes("text/html")) {
        customAvatarCache.set(id, null);
        return;
      }
      const img = new Image();
      img.onload = () => {
        customAvatarCache.set(id, img);
        for (const cb of avatarLoadListeners) cb();
      };
      img.onerror = () => customAvatarCache.set(id, null);
      img.src = src;
    })
    .catch(() => {
      customAvatarCache.set(id, null);
    });
}

/** Kick off eager background probing for all 6 ENE crew PNG headshots. */
export function preloadCustomAvatars(): void {
  const ids: CharacterId[] = ["vivek", "kaushik", "karthik", "uppi", "shirley", "rishi"];
  for (const id of ids) probeCustomAvatar(id);
}

interface HumanStyle {
  skin: string;
  skinShade: string;
  hair: string;
  blush: string;
}

const HUMAN_STYLES: Record<CharacterId, HumanStyle> = {
  vivek: { skin: "#D9A47C", skinShade: "#B87E57", hair: "#1F1A18", blush: "#E39B83" },
  kaushik: { skin: "#D29B72", skinShade: "#AE744C", hair: "#201B18", blush: "#DF947A" },
  karthik: { skin: "#DEAA82", skinShade: "#BC825A", hair: "#241D18", blush: "#E8A28A" },
  uppi: { skin: "#D6A178", skinShade: "#B57B52", hair: "#1C1816", blush: "#E09980" },
  shirley: { skin: "#E2B28B", skinShade: "#C18B62", hair: "#241A18", blush: "#EA9F92" },
  rishi: { skin: "#CF966E", skinShade: "#AB7149", hair: "#201916", blush: "#DC9178" },
};

/**
 * Draws an expressive, human ENE buddy-trip chibi character centered at (0, 0)
 * where y=0 is the feet contact line. Automatically uses drop-in PNG headshots
 * from `/assets/avatars/<id>.png` inside a crisp sticker-outlined chibi head
 * while keeping full outfit, arm/leg swing, idle breathing, and hat animations.
 */
export function drawCharacterOnCanvas(
  ctx: CanvasRenderingContext2D,
  options: CharacterDrawOptions
): void {
  const {
    outfitId = "classic",
    accessoryId = "none",
    anim = "idle",
    timeSec = 0,
    facing = "right",
    scale = 1,
    useCustomPhoto = true,
  } = options;

  const characterId = normalizeCharacterId(options.characterId);
  probeCustomAvatar(characterId);

  const def = CHARACTER_BY_ID[characterId];
  const style = HUMAN_STYLES[characterId];
  const customImg = useCustomPhoto ? customAvatarCache.get(characterId) : null;

  const isSit = anim === "sit";
  const isWalk = anim === "walk";
  const isWave = anim === "wave";
  const isLaugh = anim === "laugh";
  const isDance = anim === "dance";
  const isCry = anim === "cry";
  const isSurprise = anim === "surprise";

  const breathe = Math.sin(timeSec * 3.1) * 1.3;
  const walkBob = isWalk ? Math.abs(Math.sin(timeSec * 12)) * 5.0 : 0;
  const walkSwing = isWalk ? Math.sin(timeSec * 12) * 7.5 : 0;
  const danceBob = isDance ? Math.abs(Math.sin(timeSec * 9.5)) * 7.5 : 0;
  const danceTilt = isDance ? Math.sin(timeSec * 4.75) * 0.13 : 0;
  const laughShake = isLaugh ? Math.sin(timeSec * 22) * 2.0 : 0;
  const surpriseHop = isSurprise ? Math.abs(Math.sin(timeSec * 8)) * 6 : 0;
  const cryDroop = isCry ? 3 : 0;

  ctx.save();
  ctx.scale(facing === "left" ? -scale : scale, scale);

  // Soft ground shadow
  ctx.fillStyle = "rgba(38, 22, 12, 0.25)";
  ctx.beginPath();
  ctx.ellipse(0, 2, isSit ? 21 : 19, 6.8, 0, 0, Math.PI * 2);
  ctx.fill();

  const bodyOffsetY = (isSit ? 6 : 0) - walkBob - danceBob - surpriseHop + cryDroop + breathe * 0.35;
  ctx.translate(0, bodyOffsetY);
  ctx.rotate(danceTilt);

  // Pants & sneakers
  ctx.lineWidth = 2.4;
  ctx.strokeStyle = OUTLINE;
  const pantsColor =
    characterId === "uppi" ? "#2E3545" : characterId === "rishi" ? "#4A3F32" : "#353B48";

  if (isSit) {
    ctx.fillStyle = pantsColor;
    drawRoundRect(ctx, -14, -10, 10, 9, 4.5);
    drawRoundRect(ctx, 4, -10, 10, 9, 4.5);
    ctx.fillStyle = "#FFF8EC";
    drawRoundRect(ctx, -15, -5, 11, 5, 2.5);
    drawRoundRect(ctx, 4, -5, 11, 5, 2.5);
  } else {
    // Left leg
    ctx.fillStyle = pantsColor;
    drawRoundRect(ctx, -11, -15 + walkSwing * 0.45, 8.5, 12, 3.8);
    ctx.fillStyle = "#FFF8EC";
    drawRoundRect(ctx, -12, -5.5 + walkSwing * 0.45, 10.5, 6, 3);
    // Right leg
    ctx.fillStyle = pantsColor;
    drawRoundRect(ctx, 2.5, -15 - walkSwing * 0.45, 8.5, 12, 3.8);
    ctx.fillStyle = "#FFF8EC";
    drawRoundRect(ctx, 2, -5.5 - walkSwing * 0.45, 10.5, 6, 3);
  }

  // Torso & outfit
  const shirtColor =
    outfitId === "cozy_sweater"
      ? "#D96647"
      : outfitId === "adventure_vest"
        ? "#4F8A6B"
        : outfitId === "party_jacket"
          ? "#5E5496"
          : def.primaryColor;

  ctx.fillStyle = shirtColor;
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.roundRect(-15.5, -39, 31, 27, 10);
  ctx.fill();
  ctx.stroke();

  // Character-specific outfit details (when classic outfit selected)
  if (outfitId === "classic") {
    drawSignatureOutfitDetails(ctx, characterId, def.accentColor, def.bellyColor);
  } else if (outfitId === "cozy_sweater") {
    ctx.strokeStyle = "#FFE6BA";
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-13, -27);
    ctx.lineTo(13, -27);
    ctx.moveTo(-13, -20);
    ctx.lineTo(13, -20);
    ctx.stroke();
  } else if (outfitId === "adventure_vest") {
    ctx.fillStyle = "#F5E9D3";
    ctx.fillRect(-5, -38, 10, 25);
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 2;
    ctx.strokeRect(-5, -38, 10, 25);
  } else if (outfitId === "party_jacket") {
    ctx.fillStyle = "#F6C15B";
    ctx.beginPath();
    ctx.moveTo(-8, -38);
    ctx.lineTo(0, -24);
    ctx.lineTo(8, -38);
    ctx.closePath();
    ctx.fill();
  }

  // Expressive arms
  drawArms(
    ctx,
    shirtColor,
    style.skin,
    characterId,
    isWave,
    isWalk,
    isDance,
    isLaugh,
    walkSwing,
    timeSec
  );

  // Oversized Chibi Human Head
  ctx.save();
  ctx.translate(laughShake, -58 + breathe * 0.45);

  if (customImg) {
    // Crisp white sticker halo behind real photo headshot
    ctx.fillStyle = "#FFFFFF";
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 3.0;
    ctx.beginPath();
    ctx.arc(0, -3, 25.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Un-flip horizontally when facing left so the friend's face never mirrors oddly
    ctx.save();
    if (facing === "left") ctx.scale(-1, 1);
    ctx.beginPath();
    ctx.arc(0, -3, 22.8, 0, Math.PI * 2);
    ctx.clip();
    ctx.drawImage(customImg, -23.5, -26.5, 47, 47);
    ctx.restore();
  } else {
    drawStylizedHumanHead(ctx, characterId, style, anim, timeSec);
  }

  // Optional wearable hat/accessory perched cleanly on top of chibi head
  drawAccessory(ctx, accessoryId, def.accentColor, Boolean(customImg));

  // Emote accents
  if (isCry) {
    ctx.fillStyle = "#79C5F2";
    ctx.beginPath();
    ctx.arc(-10, 4, 3.2, 0, Math.PI * 2);
    ctx.arc(10, 4, 3.2, 0, Math.PI * 2);
    ctx.fill();
  } else if (isSurprise) {
    ctx.strokeStyle = "#F6C15B";
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(-16, -29);
    ctx.lineTo(-22, -35);
    ctx.moveTo(0, -31);
    ctx.lineTo(0, -39);
    ctx.moveTo(16, -29);
    ctx.lineTo(22, -35);
    ctx.stroke();
  }

  ctx.restore();
  ctx.restore();
}

function drawSignatureOutfitDetails(
  ctx: CanvasRenderingContext2D,
  id: CharacterId,
  accent: string,
  light: string
): void {
  ctx.save();
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.6;
  switch (id) {
    case "vivek":
      // Grey director tee + open dark jacket lapels + wristband accent
      ctx.fillStyle = "#24272D";
      ctx.fillRect(-15, -38, 7, 25);
      ctx.fillRect(8, -38, 7, 25);
      ctx.fillStyle = accent;
      ctx.fillRect(-6, -34, 12, 3);
      break;
    case "kaushik":
      // Dark graphic tee with subtle retro block print
      ctx.strokeStyle = "#FFF8EC";
      ctx.lineWidth = 1.5;
      ctx.strokeRect(-7, -33, 14, 12);
      ctx.fillStyle = "#F6C15B";
      ctx.fillRect(-4, -30, 8, 2.5);
      ctx.fillRect(-4, -26, 6, 2.5);
      break;
    case "karthik":
      // Red casual shirt + subtle chain pendant
      ctx.strokeStyle = "#F6C15B";
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(0, -38, 7, 0.2, Math.PI - 0.2);
      ctx.stroke();
      ctx.fillStyle = "#F6C15B";
      ctx.beginPath();
      ctx.arc(0, -30, 2.4, 0, Math.PI * 2);
      ctx.fill();
      break;
    case "uppi":
      // Navy blue polo collar + buttons
      ctx.fillStyle = light;
      ctx.beginPath();
      ctx.moveTo(-7, -39);
      ctx.lineTo(0, -32);
      ctx.lineTo(7, -39);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#FFF8EC";
      ctx.beginPath();
      ctx.arc(0, -29, 1.5, 0, Math.PI * 2);
      ctx.arc(0, -24, 1.5, 0, Math.PI * 2);
      ctx.fill();
      break;
    case "shirley":
      // Cream casual tee with warm scarf accent
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.roundRect(-10, -39, 20, 6.5, 3);
      ctx.fill();
      ctx.stroke();
      break;
    case "rishi":
      // Olive overshirt + camera strap + hanging vintage camera
      ctx.strokeStyle = "#3A261A";
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(-10, -38);
      ctx.lineTo(0, -24);
      ctx.lineTo(10, -38);
      ctx.stroke();
      ctx.fillStyle = "#2E2018";
      ctx.beginPath();
      ctx.roundRect(-6.5, -26, 13, 9, 2);
      ctx.fill();
      ctx.fillStyle = "#7CD2DA";
      ctx.beginPath();
      ctx.arc(0, -21.5, 2.8, 0, Math.PI * 2);
      ctx.fill();
      break;
  }
  ctx.restore();
}

function drawArms(
  ctx: CanvasRenderingContext2D,
  sleeveColor: string,
  skin: string,
  id: CharacterId,
  isWave: boolean,
  isWalk: boolean,
  isDance: boolean,
  isLaugh: boolean,
  walkSwing: number,
  timeSec: number
): void {
  const waveAngle = isWave ? -2.2 + Math.sin(timeSec * 14) * 0.42 : 0;
  const leftSwing = isDance
    ? -0.85 + Math.sin(timeSec * 9.5) * 0.45
    : isWalk
      ? walkSwing * 0.065
      : 0.16;
  const rightSwing = isWave
    ? waveAngle
    : isDance
      ? 0.85 - Math.sin(timeSec * 9.5) * 0.45
      : isLaugh
        ? -0.45
        : isWalk
          ? -walkSwing * 0.065
          : -0.16;

  // Left arm
  ctx.save();
  ctx.translate(-15, -34);
  ctx.rotate(leftSwing);
  ctx.fillStyle = sleeveColor;
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 2.2;
  drawRoundRect(ctx, -4, -1, 8, 13, 4);
  ctx.fillStyle = skin;
  ctx.beginPath();
  ctx.arc(0, 13, 4.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Right arm (with Vivek's black wristband!)
  ctx.save();
  ctx.translate(15, -34);
  ctx.rotate(rightSwing);
  ctx.fillStyle = sleeveColor;
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 2.2;
  drawRoundRect(ctx, -4, -1, 8, 13, 4);
  if (id === "vivek") {
    ctx.fillStyle = "#1F2024";
    ctx.fillRect(-4, 8, 8, 3.2);
  }
  ctx.fillStyle = skin;
  ctx.beginPath();
  ctx.arc(0, 13, 4.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawStylizedHumanHead(
  ctx: CanvasRenderingContext2D,
  id: CharacterId,
  style: HumanStyle,
  anim: CharacterAnimationState,
  timeSec: number
): void {
  // Back hair layer for Shirley
  if (id === "shirley") {
    ctx.fillStyle = style.hair;
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(-24, -18, 48, 38, 18);
    ctx.fill();
    ctx.stroke();
  }

  // Cute side ears
  ctx.fillStyle = style.skin;
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.arc(-21, -2, 5.2, 0, Math.PI * 2);
  ctx.arc(21, -2, 5.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Face oval
  ctx.fillStyle = style.skin;
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 2.7;
  ctx.beginPath();
  ctx.ellipse(0, -3, 21.5, 20.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Subtle warm cheeks
  ctx.fillStyle = style.blush;
  ctx.globalAlpha = 0.38;
  ctx.beginPath();
  ctx.ellipse(-12, 3, 4.2, 2.5, 0, 0, Math.PI * 2);
  ctx.ellipse(12, 3, 4.2, 2.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;

  // Facial hair styles
  if (id === "vivek") {
    ctx.fillStyle = style.hair;
    ctx.beginPath();
    ctx.arc(0, 4, 19.5, 0.14 * Math.PI, 0.86 * Math.PI);
    ctx.quadraticCurveTo(0, 14, -18, 11);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = style.skin;
    ctx.beginPath();
    ctx.ellipse(0, 7, 8, 4.2, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (id === "kaushik") {
    ctx.fillStyle = "rgba(32, 24, 20, 0.24)";
    ctx.beginPath();
    ctx.arc(0, 5, 17, 0.2 * Math.PI, 0.8 * Math.PI);
    ctx.fill();
  } else if (id === "uppi") {
    ctx.fillStyle = "rgba(32, 24, 20, 0.28)";
    ctx.beginPath();
    ctx.arc(0, 6, 17.5, 0.2 * Math.PI, 0.8 * Math.PI);
    ctx.fill();
    // Classic mustache
    ctx.fillStyle = style.hair;
    ctx.beginPath();
    ctx.roundRect(-7, 2.5, 14, 3.2, 1.6);
    ctx.fill();
  }

  // Hair tops (distinct per ENE buddy!)
  ctx.fillStyle = style.hair;
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 2.2;
  if (id === "vivek" || id === "kaushik") {
    const curls = [
      [-15, -18, 9],
      [-6, -24, 10.5],
      [5, -24, 10.5],
      [15, -18, 9],
      [0, -19, 9.5],
    ];
    for (const [cx, cy, r] of curls) {
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (id === "karthik" || id === "rishi") {
    ctx.beginPath();
    ctx.arc(0, -12, 21.5, Math.PI, 0);
    ctx.quadraticCurveTo(10, -12, 3, -15);
    ctx.quadraticCurveTo(-8, -9, -18, -14);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (id === "uppi") {
    ctx.beginPath();
    ctx.arc(0, -12, 21, Math.PI, 0);
    ctx.lineTo(18, -12);
    ctx.quadraticCurveTo(6, -18, -12, -14);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else {
    // Shirley wavy bangs
    ctx.beginPath();
    ctx.arc(0, -12, 22, Math.PI, 0);
    ctx.quadraticCurveTo(12, -8, 4, -14);
    ctx.quadraticCurveTo(-8, -8, -18, -11);
    ctx.closePath();
    ctx.fill();
  }

  // Eyes / Glasses / Sunglasses
  const blink = Math.sin(timeSec * 0.9) > 0.975 && anim === "idle";
  if (id === "vivek") {
    // Director dark sunglasses
    ctx.fillStyle = "#1E222A";
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 2;
    drawRoundRect(ctx, -14, -9, 12, 8.5, 3);
    drawRoundRect(ctx, 2, -9, 12, 8.5, 3);
    ctx.beginPath();
    ctx.moveTo(-2, -6);
    ctx.lineTo(2, -6);
    ctx.stroke();
    ctx.fillStyle = "rgba(255,255,255,0.28)";
    ctx.fillRect(-11, -7.5, 3.5, 5);
    ctx.fillRect(5, -7.5, 3.5, 5);
  } else {
    // Expressive eyes
    ctx.fillStyle = OUTLINE;
    if (blink || anim === "laugh") {
      ctx.strokeStyle = OUTLINE;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(-8, -3, 3.6, Math.PI, 0);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(8, -3, 3.6, Math.PI, 0);
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.arc(-8, -3.5, 3.1, 0, Math.PI * 2);
      ctx.arc(8, -3.5, 3.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#FFFFFF";
      ctx.beginPath();
      ctx.arc(-7, -4.6, 1.1, 0, Math.PI * 2);
      ctx.arc(9, -4.6, 1.1, 0, Math.PI * 2);
      ctx.fill();
    }

    if (id === "kaushik") {
      // Round glasses
      ctx.strokeStyle = "#2E2018";
      ctx.lineWidth = 1.9;
      ctx.beginPath();
      ctx.arc(-8, -3.5, 6.2, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(8, -3.5, 6.2, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-1.8, -3.5);
      ctx.lineTo(1.8, -3.5);
      ctx.stroke();
    }
  }

  // Mouth
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 2.1;
  ctx.beginPath();
  if (anim === "surprise") {
    ctx.fillStyle = "#7D2C26";
    ctx.arc(0, 7.5, 3.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (anim === "cry") {
    ctx.arc(0, 11, 5, Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();
  } else if (anim === "laugh") {
    ctx.fillStyle = "#FFFFFF";
    ctx.arc(0, 5.5, 6.5, 0.1, Math.PI - 0.1);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else {
    ctx.arc(0, 5, 5.5, 0.18 * Math.PI, 0.82 * Math.PI);
    ctx.stroke();
  }
}

function drawRoundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fill();
  ctx.stroke();
}

function drawAccessory(
  ctx: CanvasRenderingContext2D,
  accessoryId: AccessoryId,
  accent: string,
  hasPhotoHead: boolean
): void {
  if (accessoryId === "none") return;
  ctx.save();
  ctx.translate(0, hasPhotoHead ? -8 : -4);
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 2.2;

  if (accessoryId === "glasses") {
    ctx.strokeStyle = "#2E2018";
    ctx.fillStyle = "rgba(46, 32, 24, 0.25)";
    ctx.beginPath();
    ctx.roundRect(-13.5, -2, 11, 7, 2.5);
    ctx.roundRect(2.5, -2, 11, 7, 2.5);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-2.5, 1.5);
    ctx.lineTo(2.5, 1.5);
    ctx.stroke();
  } else if (accessoryId === "beret") {
    ctx.fillStyle = "#C84B47";
    ctx.beginPath();
    ctx.ellipse(-2, -19, 15, 7, -0.18, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#912F2C";
    ctx.beginPath();
    ctx.arc(-4, -25, 2.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (accessoryId === "beanie") {
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.arc(0, -16, 15, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#FFF8EC";
    drawRoundRect(ctx, -16, -18, 32, 6, 3);
    ctx.beginPath();
    ctx.arc(0, -32, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (accessoryId === "sunhat") {
    ctx.fillStyle = "#F0CA78";
    ctx.beginPath();
    ctx.ellipse(0, -17, 24, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, -18, 12, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#DF6442";
    ctx.fillRect(-12, -21, 24, 3.5);
  } else if (accessoryId === "party_hat") {
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.moveTo(-10, -18);
    ctx.lineTo(0, -40);
    ctx.lineTo(10, -18);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#FFF8EC";
    ctx.beginPath();
    ctx.arc(0, -41, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (accessoryId === "bow") {
    ctx.fillStyle = "#DF6477";
    ctx.beginPath();
    ctx.ellipse(10, -18, 6.5, 4.2, -0.3, 0, Math.PI * 2);
    ctx.ellipse(18, -15, 6.5, 4.2, 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(14, -16.5, 2.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

/** Helper to produce a crisp dataURL avatar for Lobby / Character Select / Profile cards. */
export function renderCharacterAvatarDataUrl(
  characterId: CharacterId,
  outfitId: OutfitId = "classic",
  accessoryId: AccessoryId = "none",
  size = 96
): string {
  const id = normalizeCharacterId(characterId);
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) return "";
  ctx.translate(size / 2, size * 0.9);
  drawCharacterOnCanvas(ctx, {
    characterId: id,
    outfitId,
    accessoryId,
    anim: "idle",
    scale: size / 88,
  });
  return canvas.toDataURL("image/png");
}
