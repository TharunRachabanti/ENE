import { CHARACTER_BY_ID } from "@ene/mission-configs";
import type {
  AccessoryId,
  CharacterAnimationState,
  CharacterId,
  OutfitId,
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

const OUTLINE = "#3A261A";

/**
 * Draws an expressive, original cartoon ENE character centered near (0, 0) where
 * y=0 is the feet contact line. Used by both Character Select previews, Lobby
 * avatars, and live Phaser characters for 100% consistent visual identity.
 */
export function drawCharacterOnCanvas(
  ctx: CanvasRenderingContext2D,
  options: CharacterDrawOptions
): void {
  const {
    characterId,
    outfitId = "classic",
    accessoryId = "none",
    anim = "idle",
    timeSec = 0,
    facing = "right",
    scale = 1,
  } = options;

  const def = CHARACTER_BY_ID[characterId];
  const isSit = anim === "sit";
  const isWalk = anim === "walk";
  const isWave = anim === "wave";
  const isLaugh = anim === "laugh";
  const isDance = anim === "dance";
  const isCry = anim === "cry";
  const isSurprise = anim === "surprise";

  const breathe = Math.sin(timeSec * 3.1) * 1.4;
  const walkBob = isWalk ? Math.abs(Math.sin(timeSec * 12)) * 5.2 : 0;
  const walkSwing = isWalk ? Math.sin(timeSec * 12) * 7 : 0;
  const danceBob = isDance ? Math.abs(Math.sin(timeSec * 9.5)) * 8 : 0;
  const danceTilt = isDance ? Math.sin(timeSec * 4.75) * 0.14 : 0;
  const laughShake = isLaugh ? Math.sin(timeSec * 22) * 2.2 : 0;
  const surpriseHop = isSurprise ? Math.abs(Math.sin(timeSec * 8)) * 6 : 0;
  const cryDroop = isCry ? 3 : 0;

  ctx.save();
  ctx.scale(facing === "left" ? -scale : scale, scale);

  // Soft ground shadow
  ctx.fillStyle = "rgba(44, 26, 14, 0.24)";
  ctx.beginPath();
  ctx.ellipse(0, 2, isSit ? 22 : 20, 7, 0, 0, Math.PI * 2);
  ctx.fill();

  const bodyOffsetY = (isSit ? 7 : 0) - walkBob - danceBob - surpriseHop + cryDroop + breathe * 0.4;
  ctx.translate(0, bodyOffsetY);
  ctx.rotate(danceTilt);

  // Feet / Legs
  ctx.lineWidth = 2.6;
  ctx.strokeStyle = OUTLINE;
  ctx.fillStyle = def.secondaryColor;
  if (isSit) {
    // Tucked cute sitting feet sticking forward
    drawRoundRect(ctx, -15, -10, 11, 10, 5);
    drawRoundRect(ctx, 4, -10, 11, 10, 5);
  } else {
    drawRoundRect(ctx, -12, -13 + walkSwing * 0.5, 9.5, 13, 4.5);
    drawRoundRect(ctx, 2.5, -13 - walkSwing * 0.5, 9.5, 13, 4.5);
  }

  // Tail behind body for expressive silhouette
  drawTail(ctx, characterId, def.primaryColor, def.bellyColor, def.secondaryColor, timeSec);

  // Body & outfit
  const bodyColor =
    outfitId === "cozy_sweater"
      ? "#DF6442"
      : outfitId === "adventure_vest"
        ? "#4F9B78"
        : outfitId === "party_jacket"
          ? "#5E5496"
          : def.primaryColor;

  ctx.fillStyle = bodyColor;
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.ellipse(0, -24, 18.5, 17, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Belly patch / outfit details
  if (outfitId === "classic") {
    ctx.fillStyle = def.bellyColor;
    ctx.beginPath();
    ctx.ellipse(0, -22, 11.5, 11.5, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (outfitId === "cozy_sweater") {
    ctx.strokeStyle = "#FFE6BA";
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-14, -22);
    ctx.lineTo(14, -22);
    ctx.moveTo(-12, -16);
    ctx.lineTo(12, -16);
    ctx.stroke();
    ctx.strokeStyle = OUTLINE;
  } else if (outfitId === "adventure_vest") {
    ctx.fillStyle = "#F5E2B8";
    ctx.fillRect(-5, -36, 10, 24);
    ctx.fillStyle = "#E8B955";
    ctx.beginPath();
    ctx.arc(7.5, -21, 3.2, 0, Math.PI * 2);
    ctx.fill();
  } else if (outfitId === "party_jacket") {
    ctx.fillStyle = "#F6C15B";
    ctx.beginPath();
    ctx.moveTo(-4, -36);
    ctx.lineTo(0, -25);
    ctx.lineTo(4, -36);
    ctx.closePath();
    ctx.fill();
  }

  // Arms
  const leftArmAngle = isDance
    ? -0.9 + Math.sin(timeSec * 9.5) * 0.65
    : isSurprise
      ? -1.25
      : isCry
        ? -0.35
        : -0.2 + walkSwing * 0.04;
  const rightArmAngle = isWave
    ? -2.15 + Math.sin(timeSec * 14) * 0.45
    : isDance
      ? -0.9 - Math.sin(timeSec * 9.5) * 0.65
      : isSurprise
        ? -1.25
        : 0.2 - walkSwing * 0.04;

  ctx.fillStyle = outfitId === "classic" ? def.primaryColor : bodyColor;
  ctx.save();
  ctx.translate(-16, -29);
  ctx.rotate(leftArmAngle);
  drawRoundRect(ctx, -4.5, 0, 9, 14, 4.5);
  ctx.restore();

  ctx.save();
  ctx.translate(16, -29);
  ctx.rotate(rightArmAngle);
  drawRoundRect(ctx, -4.5, 0, 9, 14, 4.5);
  ctx.restore();

  // Head group
  ctx.save();
  ctx.translate(laughShake, -48 + (isLaugh ? Math.abs(Math.sin(timeSec * 18)) * 2.5 : 0));

  // Ears behind head
  drawEars(ctx, characterId, def.primaryColor, def.secondaryColor, def.bellyColor, timeSec);

  // Main head shape
  ctx.fillStyle = def.primaryColor;
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.ellipse(0, 0, 21.5, 19, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Species facial markings
  drawFaceMarkings(ctx, characterId, def.secondaryColor, def.bellyColor, def.accentColor);

  // Eyes & expressions
  if (isLaugh) {
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.arc(-8, -2, 4.2, Math.PI * 1.1, Math.PI * 1.9);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(8, -2, 4.2, Math.PI * 1.1, Math.PI * 1.9);
    ctx.stroke();
  } else if (isCry) {
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(-12, -3);
    ctx.lineTo(-4, 0);
    ctx.moveTo(12, -3);
    ctx.lineTo(4, 0);
    ctx.stroke();
    // Tears
    ctx.fillStyle = "#69C7F5";
    const tearDrop = (timeSec * 22) % 10;
    ctx.beginPath();
    ctx.ellipse(-9, 3 + tearDrop, 2.3, 3.8, 0, 0, Math.PI * 2);
    ctx.ellipse(9, 3 + ((tearDrop + 5) % 10), 2.3, 3.8, 0, 0, Math.PI * 2);
    ctx.fill();
  } else {
    const eyeR = isSurprise ? 4.4 : 3.5;
    ctx.fillStyle = OUTLINE;
    ctx.beginPath();
    ctx.arc(-8, -2.5, eyeR, 0, Math.PI * 2);
    ctx.arc(8, -2.5, eyeR, 0, Math.PI * 2);
    ctx.fill();
    // Eye sparkle
    ctx.fillStyle = "#FFFFFF";
    ctx.beginPath();
    ctx.arc(-9.1, -3.9, 1.4, 0, Math.PI * 2);
    ctx.arc(6.9, -3.9, 1.4, 0, Math.PI * 2);
    ctx.fill();
  }

  // Rosy cheeks
  ctx.fillStyle = "rgba(235, 114, 110, 0.36)";
  ctx.beginPath();
  ctx.ellipse(-13.5, 4.5, 4.2, 2.6, 0, 0, Math.PI * 2);
  ctx.ellipse(13.5, 4.5, 4.2, 2.6, 0, 0, Math.PI * 2);
  ctx.fill();

  // Nose / beak
  if (characterId === "penguin") {
    ctx.fillStyle = "#F08C4B";
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-5, 3);
    ctx.lineTo(5, 3);
    ctx.lineTo(0, 9.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else {
    ctx.fillStyle = OUTLINE;
    ctx.beginPath();
    ctx.ellipse(0, 3.2, 3.6, 2.6, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Mouth
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 2.2;
  if (isSurprise) {
    ctx.fillStyle = "#B84942";
    ctx.beginPath();
    ctx.ellipse(0, 10.5, 3.8, 4.6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (isLaugh) {
    ctx.fillStyle = "#B84942";
    ctx.beginPath();
    ctx.arc(0, 8, 6.2, 0, Math.PI);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (isCry) {
    ctx.beginPath();
    ctx.arc(0, 13, 4.5, Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();
  } else if (characterId !== "penguin") {
    ctx.beginPath();
    ctx.arc(-2.6, 6.8, 2.8, 0.15, Math.PI * 0.9);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(2.6, 6.8, 2.8, 0.1, Math.PI * 0.85);
    ctx.stroke();
  }

  // Accessory / Hat
  drawAccessory(ctx, accessoryId, def.accentColor);

  ctx.restore();
  ctx.restore();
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

function drawTail(
  ctx: CanvasRenderingContext2D,
  id: CharacterId,
  primary: string,
  belly: string,
  secondary: string,
  timeSec: number
): void {
  const wag = Math.sin(timeSec * 6.5) * 0.18;
  ctx.save();
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 2.4;

  if (id === "fox" || id === "cat" || id === "monkey") {
    ctx.translate(-15, -18);
    ctx.rotate(wag - 0.3);
    ctx.fillStyle = id === "fox" ? primary : secondary;
    ctx.beginPath();
    ctx.ellipse(-9, -4, 11, id === "fox" ? 6.5 : 4.2, -0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    if (id === "fox") {
      ctx.fillStyle = belly;
      ctx.beginPath();
      ctx.ellipse(-15, -6.5, 5, 4, -0.4, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (id === "rabbit") {
    ctx.fillStyle = "#FFFFFF";
    ctx.beginPath();
    ctx.arc(-17, -17, 6.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (id === "dog") {
    ctx.translate(-16, -18);
    ctx.rotate(Math.sin(timeSec * 12) * 0.32 - 0.4);
    ctx.fillStyle = secondary;
    ctx.beginPath();
    ctx.ellipse(-6, -4, 7, 3.6, -0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

function drawEars(
  ctx: CanvasRenderingContext2D,
  id: CharacterId,
  primary: string,
  secondary: string,
  belly: string,
  timeSec: number
): void {
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 2.6;

  if (id === "rabbit") {
    const wiggle = Math.sin(timeSec * 3.5) * 0.06;
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.translate(side * 10, -15);
      ctx.rotate(side * (0.14 + wiggle));
      ctx.fillStyle = primary;
      ctx.beginPath();
      ctx.ellipse(0, -13, 6.5, 16, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#F7B7C4";
      ctx.beginPath();
      ctx.ellipse(0, -13, 3.4, 10.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  } else if (id === "fox" || id === "cat") {
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.translate(side * 12, -13);
      ctx.fillStyle = id === "fox" ? primary : primary;
      ctx.beginPath();
      ctx.moveTo(side * -5, 2);
      ctx.lineTo(side * 2, -15);
      ctx.lineTo(side * 10, 4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = id === "fox" ? belly : "#F0B9C2";
      ctx.beginPath();
      ctx.moveTo(side * -2, 1);
      ctx.lineTo(side * 2, -9.5);
      ctx.lineTo(side * 6, 2);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  } else if (id === "panda" || id === "bear" || id === "monkey") {
    for (const side of [-1, 1]) {
      ctx.fillStyle = id === "panda" ? secondary : primary;
      ctx.beginPath();
      ctx.arc(side * 16, -13, id === "monkey" ? 7.8 : 7.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = id === "panda" ? "#474F61" : belly;
      ctx.beginPath();
      ctx.arc(side * 16, -13, 3.8, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (id === "dog") {
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.translate(side * 19, -6);
      ctx.rotate(side * 0.25);
      ctx.fillStyle = secondary;
      ctx.beginPath();
      ctx.ellipse(0, 7, 6.2, 12.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }
}

function drawFaceMarkings(
  ctx: CanvasRenderingContext2D,
  id: CharacterId,
  secondary: string,
  belly: string,
  _accent: string
): void {
  if (id === "panda") {
    ctx.fillStyle = secondary;
    ctx.beginPath();
    ctx.ellipse(-8.5, -2.5, 6.2, 5.2, -0.3, 0, Math.PI * 2);
    ctx.ellipse(8.5, -2.5, 6.2, 5.2, 0.3, 0, Math.PI * 2);
    ctx.fill();
  } else if (id === "fox" || id === "monkey" || id === "penguin") {
    ctx.fillStyle = belly;
    ctx.beginPath();
    ctx.ellipse(0, 6.5, id === "penguin" ? 15.5 : 13.5, id === "penguin" ? 10 : 8.5, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (id === "bear" || id === "dog") {
    ctx.fillStyle = belly;
    ctx.beginPath();
    ctx.ellipse(0, 6.8, 9.5, 6.8, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawAccessory(
  ctx: CanvasRenderingContext2D,
  accessoryId: AccessoryId,
  accent: string
): void {
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 2.2;

  if (accessoryId === "glasses") {
    ctx.fillStyle = "rgba(215, 240, 255, 0.25)";
    ctx.beginPath();
    ctx.arc(-8, -2.5, 6.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(8, -2.5, 6.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-1.8, -2.5);
    ctx.lineTo(1.8, -2.5);
    ctx.stroke();
  } else if (accessoryId === "beret") {
    ctx.fillStyle = "#C84B47";
    ctx.beginPath();
    ctx.ellipse(-2, -18, 15, 7, -0.18, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#912F2C";
    ctx.beginPath();
    ctx.arc(-4, -24, 2.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (accessoryId === "beanie") {
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.arc(0, -14, 15, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#FFF8EC";
    drawRoundRect(ctx, -16, -16, 32, 6, 3);
    ctx.beginPath();
    ctx.arc(0, -30, 4.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (accessoryId === "sunhat") {
    ctx.fillStyle = "#F0CA78";
    ctx.beginPath();
    ctx.ellipse(0, -15, 24, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, -16, 12, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#DF6442";
    ctx.fillRect(-12, -19, 24, 3.5);
  } else if (accessoryId === "party_hat") {
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.moveTo(-10, -16);
    ctx.lineTo(0, -38);
    ctx.lineTo(10, -16);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#FFF8EC";
    ctx.beginPath();
    ctx.arc(0, -39, 3.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (accessoryId === "bow") {
    ctx.fillStyle = "#DF6477";
    ctx.beginPath();
    ctx.ellipse(10, -17, 6.5, 4.2, -0.3, 0, Math.PI * 2);
    ctx.ellipse(18, -14, 6.5, 4.2, 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(14, -15.5, 2.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
}

/** Helper to produce a small crisp dataURL avatar for lobby cards. */
export function renderCharacterAvatarDataUrl(
  characterId: CharacterId,
  outfitId: OutfitId = "classic",
  accessoryId: AccessoryId = "none",
  size = 96
): string {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) return "";
  ctx.translate(size / 2, size * 0.86);
  drawCharacterOnCanvas(ctx, {
    characterId,
    outfitId,
    accessoryId,
    anim: "idle",
    scale: size / 88,
  });
  return canvas.toDataURL("image/png");
}
