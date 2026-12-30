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

const OUTLINE = "#2A1C14";

interface ChibiPalette {
  skin: string;
  skinShade: string;
  skinHighlight: string;
  hair: string;
  hairHighlight: string;
  blush: string;
  pants: string;
  shoeBody: string;
  shoeSole: string;
}

const CHIBI_PALETTES: Record<CharacterId, ChibiPalette> = {
  vivek: {
    // Tharun (Host slot): warm skin, dark curly hair, full beard, black tee, dark cargo pants, black/white sneakers
    skin: "#D69D74",
    skinShade: "#B37850",
    skinHighlight: "#EAC09E",
    hair: "#1B1615",
    hairHighlight: "#3D312E",
    blush: "#E08D77",
    pants: "#2C3038",
    shoeBody: "#1F2229",
    shoeSole: "#F5F2EC",
  },
  kaushik: {
    skin: "#D29A72",
    skinShade: "#AF754D",
    skinHighlight: "#E6BC9A",
    hair: "#1E1917",
    hairHighlight: "#443732",
    blush: "#DF8B76",
    pants: "#323B4B",
    shoeBody: "#2E3A4D",
    shoeSole: "#FFF9EE",
  },
  karthik: {
    skin: "#DDA67D",
    skinShade: "#BA8058",
    skinHighlight: "#F0C8A7",
    hair: "#231C18",
    hairHighlight: "#4B3B31",
    blush: "#E5947E",
    pants: "#2F394A",
    shoeBody: "#FFF6E8",
    shoeSole: "#C84B3F",
  },
  uppi: {
    skin: "#D6A078",
    skinShade: "#B27A52",
    skinHighlight: "#EBC3A2",
    hair: "#191514",
    hairHighlight: "#382F2C",
    blush: "#DE8E79",
    pants: "#363D49",
    shoeBody: "#243044",
    shoeSole: "#F3EFE8",
  },
  shirley: {
    skin: "#E2B28A",
    skinShade: "#BF8A62",
    skinHighlight: "#F3CFAF",
    hair: "#211716",
    hairHighlight: "#4A3431",
    blush: "#EA968C",
    pants: "#3F4A59",
    shoeBody: "#FFF5EA",
    shoeSole: "#D96A52",
  },
  rishi: {
    skin: "#CE946B",
    skinShade: "#AA6E47",
    skinHighlight: "#E2B593",
    hair: "#1E1815",
    hairHighlight: "#42342D",
    blush: "#DA8A75",
    pants: "#4E4234",
    shoeBody: "#4A3828",
    shoeSole: "#F2EBDD",
  },
};

/**
 * Pure, hand-crafted 2D vector chibi game sprite renderer (zero photo cutouts).
 * Draws unified cartoon ENE crew sprites centered at (0, 0) where y=0 is the feet
 * contact line, with elastic walk-cycle squash/stretch, head bob, arm/leg swing,
 * idle breathing, expressive anime-style eyes, and soft ground shadows.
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
  } = options;

  const characterId = normalizeCharacterId(options.characterId);
  const def = CHARACTER_BY_ID[characterId];
  const pal = CHIBI_PALETTES[characterId];

  const isSit = anim === "sit";
  const isWalk = anim === "walk";
  const isWave = anim === "wave";
  const isLaugh = anim === "laugh";
  const isDance = anim === "dance";
  const isCry = anim === "cry";
  const isSurprise = anim === "surprise";

  // Smooth elastic motion curves
  const idleBreath = Math.sin(timeSec * 3.0);
  const walkPhase = timeSec * 12.0;
  const walkLift = isWalk ? Math.abs(Math.sin(walkPhase)) * 5.5 : 0;
  const walkSwing = isWalk ? Math.sin(walkPhase) * 6.8 : 0;
  const walkSquash = isWalk ? Math.cos(walkPhase * 2) * 0.045 : 0;
  const headBob = isWalk ? Math.sin(walkPhase * 2 - 0.5) * 2.1 : idleBreath * 1.1;

  const dancePhase = timeSec * 9.2;
  const danceLift = isDance ? Math.abs(Math.sin(dancePhase)) * 7.5 : 0;
  const danceTilt = isDance ? Math.sin(dancePhase * 0.5) * 0.13 : 0;
  const danceSquash = isDance ? Math.cos(dancePhase * 2) * 0.055 : 0;

  const laughShake = isLaugh ? Math.sin(timeSec * 24) * 1.8 : 0;
  const surpriseHop = isSurprise ? Math.abs(Math.sin(timeSec * 8.5)) * 6.5 : 0;
  const cryDroop = isCry ? 3.2 : 0;

  const totalLift = walkLift + danceLift + surpriseHop;
  const stretchX = 1 + walkSquash + danceSquash + (isSurprise ? -0.04 : 0);
  const stretchY = 1 - walkSquash - danceSquash + (isSurprise ? 0.05 : 0) + idleBreath * 0.014;

  ctx.save();
  ctx.scale(facing === "left" ? -scale : scale, scale);

  // Soft ground shadow (contracts naturally when sprite hops!)
  const shadowShrink = Math.max(0.76, 1 - totalLift * 0.025);
  ctx.fillStyle = "rgba(38, 22, 12, 0.28)";
  ctx.beginPath();
  ctx.ellipse(0, 2, (isSit ? 21 : 19) * shadowShrink, 6.5 * shadowShrink, 0, 0, Math.PI * 2);
  ctx.fill();

  const bodyOffsetY = (isSit ? 6.5 : 0) - totalLift + cryDroop;
  ctx.translate(0, bodyOffsetY);
  ctx.rotate(danceTilt);
  ctx.scale(stretchX, stretchY);

  // Legs, cargo pockets & chunky chibi sneakers
  drawLegsAndShoes(ctx, characterId, pal, isSit, walkSwing);

  // Optional back hair behind shoulders for Shirley
  if (characterId === "shirley") {
    drawShirleyBackHair(ctx, pal, headBob);
  }

  // Tiny stylized chibi torso & custom crew outfit
  drawTorso(ctx, characterId, outfitId, def.primaryColor, def.bellyColor, def.accentColor, pal);

  // Expressive chibi arms
  drawArms(
    ctx,
    characterId,
    outfitId,
    def.primaryColor,
    pal.skin,
    isWave,
    isWalk,
    isDance,
    isLaugh,
    walkSwing,
    timeSec
  );

  // Oversized expressive hand-drawn chibi head
  ctx.save();
  ctx.translate(laughShake, -58 + headBob);
  drawChibiHead(ctx, characterId, pal, anim, timeSec);
  drawAccessory(ctx, accessoryId, def.accentColor);
  drawEmoteAccents(ctx, anim);
  ctx.restore();

  ctx.restore();
}

function drawLegsAndShoes(
  ctx: CanvasRenderingContext2D,
  id: CharacterId,
  pal: ChibiPalette,
  isSit: boolean,
  walkSwing: number
): void {
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 2.4;

  const isCargo = id === "vivek" || id === "rishi";

  if (isSit) {
    // Tucked cute sitting legs + forward-facing sneakers
    for (const sx of [-13.5, 4.0]) {
      ctx.fillStyle = pal.pants;
      drawRoundRect(ctx, sx, -11, 9.5, 9, 4);
      drawSneaker(ctx, sx - 0.8, -5.5, 11.2, 6.2, pal);
    }
    return;
  }

  const lOff = walkSwing * 0.45;
  const rOff = -walkSwing * 0.45;

  // Left leg
  ctx.fillStyle = pal.pants;
  drawRoundRect(ctx, -11.5, -16 + lOff, 9, 12.5, 4);
  if (isCargo) {
    ctx.fillStyle = "rgba(0,0,0,0.22)";
    ctx.fillRect(-11, -11.5 + lOff, 3.2, 4.8);
  }
  drawSneaker(ctx, -12.6, -5.8 + lOff, 11.2, 6.2, pal);

  // Right leg
  ctx.fillStyle = pal.pants;
  drawRoundRect(ctx, 2.5, -16 + rOff, 9, 12.5, 4);
  if (isCargo) {
    ctx.fillStyle = "rgba(0,0,0,0.22)";
    ctx.fillRect(7.8, -11.5 + rOff, 3.2, 4.8);
  }
  drawSneaker(ctx, 1.8, -5.8 + rOff, 11.2, 6.2, pal);
}

function drawSneaker(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  pal: ChibiPalette
): void {
  // Upper shoe
  ctx.fillStyle = pal.shoeBody;
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 3);
  ctx.fill();
  ctx.stroke();

  // Crisp rubber sole strip
  ctx.fillStyle = pal.shoeSole;
  ctx.beginPath();
  ctx.roundRect(x + 0.5, y + h - 2.6, w - 1, 2.4, 1.2);
  ctx.fill();
}

function drawTorso(
  ctx: CanvasRenderingContext2D,
  id: CharacterId,
  outfitId: OutfitId,
  primary: string,
  belly: string,
  accent: string,
  pal: ChibiPalette
): void {
  const baseColor =
    outfitId === "cozy_sweater"
      ? "#D96647"
      : outfitId === "adventure_vest"
        ? "#4F8A6B"
        : outfitId === "party_jacket"
          ? "#5B5091"
          : primary;

  // Tiny warm neck connecting chibi head to shoulders
  ctx.fillStyle = pal.skinShade;
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 2;
  ctx.fillRect(-4.5, -42, 9, 6);

  // Compact rounded chibi torso
  ctx.fillStyle = baseColor;
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.roundRect(-15, -39, 30, 26.5, 10.5);
  ctx.fill();
  ctx.stroke();

  // Soft cel-shade bottom band on shirt
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(-14.5, -38.5, 29, 25.5, 10);
  ctx.clip();
  ctx.fillStyle = "rgba(0,0,0,0.12)";
  ctx.fillRect(-16, -18, 32, 7);

  if (outfitId === "classic") {
    drawCrewOutfit(ctx, id, belly, accent, pal);
  } else if (outfitId === "cozy_sweater") {
    ctx.strokeStyle = "#FFE6BA";
    ctx.lineWidth = 2.3;
    ctx.beginPath();
    ctx.moveTo(-14, -27);
    ctx.lineTo(14, -27);
    ctx.moveTo(-14, -20.5);
    ctx.lineTo(14, -20.5);
    ctx.stroke();
  } else if (outfitId === "adventure_vest") {
    ctx.fillStyle = "#F5E9D3";
    ctx.fillRect(-5.5, -39, 11, 26);
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 2;
    ctx.strokeRect(-5.5, -39, 11, 26);
  } else if (outfitId === "party_jacket") {
    ctx.fillStyle = "#F6C15B";
    ctx.beginPath();
    ctx.moveTo(-8, -39);
    ctx.lineTo(0, -23);
    ctx.lineTo(8, -39);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function drawCrewOutfit(
  ctx: CanvasRenderingContext2D,
  id: CharacterId,
  light: string,
  accent: string,
  pal: ChibiPalette
): void {
  switch (id) {
    case "vivek":
      // Tharun: black crewneck tee + charcoal backpack straps & chest clip
      ctx.fillStyle = pal.skinShade;
      ctx.beginPath();
      ctx.arc(0, -39, 5.5, 0, Math.PI);
      ctx.fill();
      ctx.strokeStyle = "#4A505C";
      ctx.lineWidth = 4.2;
      ctx.beginPath();
      ctx.moveTo(-9.5, -39);
      ctx.lineTo(-9.5, -14);
      ctx.moveTo(9.5, -39);
      ctx.lineTo(9.5, -14);
      ctx.stroke();
      // Subtle sternum strap & silver buckle
      ctx.strokeStyle = "#5F6675";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-9, -27);
      ctx.lineTo(9, -27);
      ctx.stroke();
      ctx.fillStyle = "#CFD4DC";
      ctx.fillRect(-2.5, -28.8, 5, 3.6);
      break;

    case "kaushik":
      // Unbuttoned casual overshirt over dark graphic tee
      ctx.fillStyle = "#1E222A";
      ctx.fillRect(-7.5, -39, 15, 26);
      ctx.strokeStyle = "#FFF5DF";
      ctx.lineWidth = 1.4;
      ctx.strokeRect(-5, -32, 10, 9.5);
      ctx.fillStyle = accent;
      ctx.fillRect(-3.2, -29.8, 6.4, 2.2);
      ctx.fillRect(-3.2, -26.2, 4.6, 2);
      // Button edge accents
      ctx.fillStyle = "#8CA0B6";
      ctx.beginPath();
      ctx.arc(-9.5, -30, 1.3, 0, Math.PI * 2);
      ctx.arc(-9.5, -23, 1.3, 0, Math.PI * 2);
      ctx.fill();
      break;

    case "karthik":
      // Red casual open shirt over cream tee + warm gold pendant
      ctx.fillStyle = light;
      ctx.fillRect(-6, -39, 12, 26);
      ctx.strokeStyle = "#F4B95A";
      ctx.lineWidth = 1.7;
      ctx.beginPath();
      ctx.arc(0, -39, 6.2, 0.22, Math.PI - 0.22);
      ctx.stroke();
      ctx.fillStyle = "#F6C868";
      ctx.strokeStyle = OUTLINE;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(0, -30.5, 2.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;

    case "uppi":
      // Dark blue polo shirt with crisp collar & buttons
      ctx.fillStyle = "#1B345B";
      ctx.strokeStyle = OUTLINE;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-9, -39);
      ctx.lineTo(-2, -31.5);
      ctx.lineTo(0, -35.5);
      ctx.lineTo(2, -31.5);
      ctx.lineTo(9, -39);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = light;
      ctx.fillRect(-2, -34, 4, 11);
      ctx.fillStyle = "#FFF8EC";
      ctx.beginPath();
      ctx.arc(0, -30, 1.3, 0, Math.PI * 2);
      ctx.arc(0, -25.5, 1.3, 0, Math.PI * 2);
      ctx.fill();
      break;

    case "shirley":
      // Cream/beige casual top with soft coral neckline trim
      ctx.strokeStyle = accent;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, -39, 6.8, 0.15, Math.PI - 0.15);
      ctx.stroke();
      ctx.fillStyle = "#FFFDF8";
      ctx.globalAlpha = 0.5;
      ctx.beginPath();
      ctx.ellipse(-6, -28, 3.5, 7, 0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
      break;

    case "rishi":
      // Olive-green jacket over cream tee + miniature camera strap & camera
      ctx.fillStyle = light;
      ctx.fillRect(-6, -39, 12, 26);
      ctx.strokeStyle = "#2E2018";
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(-10.5, -39);
      ctx.lineTo(-2, -23.5);
      ctx.moveTo(10.5, -39);
      ctx.lineTo(2, -23.5);
      ctx.stroke();
      // Miniature retro camera body
      ctx.fillStyle = "#2A2420";
      ctx.strokeStyle = OUTLINE;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(-7, -26.5, 14, 9.5, 2.2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#C7BFB0";
      ctx.fillRect(-5, -28.5, 4.5, 2.4);
      ctx.fillStyle = "#7FD1DA";
      ctx.beginPath();
      ctx.arc(0, -21.8, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
  }
}

function drawArms(
  ctx: CanvasRenderingContext2D,
  id: CharacterId,
  outfitId: OutfitId,
  primary: string,
  skin: string,
  isWave: boolean,
  isWalk: boolean,
  isDance: boolean,
  isLaugh: boolean,
  walkSwing: number,
  timeSec: number
): void {
  const sleeveColor =
    outfitId === "cozy_sweater"
      ? "#D96647"
      : outfitId === "adventure_vest"
        ? "#4F8A6B"
        : outfitId === "party_jacket"
          ? "#5B5091"
          : primary;

  const waveAngle = isWave ? -2.25 + Math.sin(timeSec * 14) * 0.42 : 0;
  const leftRot = isDance
    ? -0.9 + Math.sin(timeSec * 9.2) * 0.45
    : isWalk
      ? walkSwing * 0.08
      : 0.16;
  const rightRot = isWave
    ? waveAngle
    : isDance
      ? 0.9 - Math.sin(timeSec * 9.2) * 0.45
      : isLaugh
        ? -0.45
        : isWalk
          ? -walkSwing * 0.08
          : -0.16;

  // Left arm
  ctx.save();
  ctx.translate(-14.8, -34);
  ctx.rotate(leftRot);
  ctx.fillStyle = sleeveColor;
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 2.2;
  drawRoundRect(ctx, -3.8, -1, 7.6, 12.5, 3.8);
  ctx.fillStyle = skin;
  ctx.beginPath();
  ctx.arc(0, 12.8, 4.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Right arm (subtle wristwatch on Tharun/Vivek & Rishi!)
  ctx.save();
  ctx.translate(14.8, -34);
  ctx.rotate(rightRot);
  ctx.fillStyle = sleeveColor;
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 2.2;
  drawRoundRect(ctx, -3.8, -1, 7.6, 12.5, 3.8);
  if (id === "vivek" || id === "rishi") {
    ctx.fillStyle = "#181A1F";
    ctx.fillRect(-3.8, 8.2, 7.6, 2.8);
  }
  ctx.fillStyle = skin;
  ctx.beginPath();
  ctx.arc(0, 12.8, 4.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawShirleyBackHair(
  ctx: CanvasRenderingContext2D,
  pal: ChibiPalette,
  headBob: number
): void {
  ctx.save();
  ctx.translate(0, -56 + headBob);
  ctx.fillStyle = pal.hair;
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(-22, -8);
  ctx.quadraticCurveTo(-29, 14, -22, 30);
  ctx.quadraticCurveTo(-12, 36, 0, 32);
  ctx.quadraticCurveTo(12, 36, 22, 30);
  ctx.quadraticCurveTo(29, 14, 22, -8);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawChibiHead(
  ctx: CanvasRenderingContext2D,
  id: CharacterId,
  pal: ChibiPalette,
  anim: CharacterAnimationState,
  timeSec: number
): void {
  // Cute side ears
  ctx.fillStyle = pal.skin;
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 2.3;
  ctx.beginPath();
  ctx.arc(-22.5, -1, 5.4, 0, Math.PI * 2);
  ctx.arc(22.5, -1, 5.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // Inner ear shade
  ctx.fillStyle = pal.skinShade;
  ctx.beginPath();
  ctx.arc(-22.2, -0.8, 2.3, 0, Math.PI * 2);
  ctx.arc(22.2, -0.8, 2.3, 0, Math.PI * 2);
  ctx.fill();

  // Slightly chubby rounded-square chibi face silhouette
  ctx.fillStyle = pal.skin;
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.moveTo(-22.5, -7);
  ctx.quadraticCurveTo(-23, 18.5, 0, 19.5);
  ctx.quadraticCurveTo(23, 18.5, 22.5, -7);
  ctx.quadraticCurveTo(22.5, -26, 0, -26);
  ctx.quadraticCurveTo(-22.5, -26, -22.5, -7);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Soft cheek highlight & blush
  ctx.fillStyle = pal.skinHighlight;
  ctx.globalAlpha = 0.25;
  ctx.beginPath();
  ctx.ellipse(-8, -11, 7, 4, -0.25, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = pal.blush;
  ctx.globalAlpha = 0.42;
  ctx.beginPath();
  ctx.ellipse(-13, 5.2, 4.6, 2.4, 0, 0, Math.PI * 2);
  ctx.ellipse(13, 5.2, 4.6, 2.4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;

  // Facial hair (drawn below eyes/nose, behind mouth)
  drawFacialHair(ctx, id, pal);

  // Expressive anime-inspired chibi eyes
  drawEyes(ctx, id, pal, anim, timeSec);

  // Cute minimal button nose
  ctx.strokeStyle = pal.skinShade;
  ctx.lineWidth = 1.9;
  ctx.beginPath();
  ctx.arc(0, 3.2, 1.8, 0.15 * Math.PI, 0.85 * Math.PI);
  ctx.stroke();

  // Expressive mouth
  drawMouth(ctx, id, anim);

  // Round wire-rim glasses for Tharun (vivek) & Kaushik
  if (id === "vivek" || id === "kaushik") {
    ctx.strokeStyle = id === "vivek" ? "#30343B" : "#241B17";
    ctx.lineWidth = id === "vivek" ? 2.0 : 2.3;
    ctx.fillStyle = "rgba(255, 255, 255, 0.14)";
    ctx.beginPath();
    ctx.arc(-9.2, -1.5, 6.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(9.2, -1.5, 6.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Nose bridge & double bar on Tharun's wire-rim frames
    ctx.beginPath();
    ctx.moveTo(-2.4, -2.0);
    ctx.lineTo(2.4, -2.0);
    if (id === "vivek") {
      ctx.moveTo(-4.0, -4.4);
      ctx.lineTo(4.0, -4.4);
    }
    ctx.stroke();
    // Cute lens shine ticks
    ctx.strokeStyle = "rgba(255,255,255,0.62)";
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-12.5, -5.0);
    ctx.lineTo(-9.5, -6.4);
    ctx.moveTo(5.9, -5.0);
    ctx.lineTo(8.9, -6.4);
    ctx.stroke();
  }

  // Distinct stylized 2D hairstyles with glossy comic highlight arcs
  drawHairTop(ctx, id, pal);
}

function drawFacialHair(ctx: CanvasRenderingContext2D, id: CharacterId, pal: ChibiPalette): void {
  if (id === "vivek") {
    // Full trimmed dark beard + connected mustache (Tharun!)
    ctx.fillStyle = pal.hair;
    ctx.beginPath();
    ctx.moveTo(-21.2, 2);
    ctx.quadraticCurveTo(-22.2, 18.8, 0, 20.6);
    ctx.quadraticCurveTo(22.2, 18.8, 21.2, 2);
    ctx.lineTo(18.2, 2.5);
    ctx.quadraticCurveTo(15.5, 13.5, 8.5, 11.5);
    ctx.quadraticCurveTo(0, 7.8, -8.5, 11.5);
    ctx.quadraticCurveTo(-15.5, 13.5, -18.2, 2.5);
    ctx.closePath();
    ctx.fill();
    // Clean mustache framing smile
    ctx.beginPath();
    ctx.moveTo(-8.5, 6.8);
    ctx.quadraticCurveTo(0, 4.2, 8.5, 6.8);
    ctx.quadraticCurveTo(0, 8.8, -8.5, 6.8);
    ctx.fill();
  } else if (id === "kaushik" || id === "rishi") {
    // Light subtle stubble
    ctx.fillStyle = "rgba(32, 23, 18, 0.22)";
    ctx.beginPath();
    ctx.arc(0, 5.5, 19.5, 0.12 * Math.PI, 0.88 * Math.PI);
    ctx.quadraticCurveTo(0, 12.5, -17.5, 11.5);
    ctx.closePath();
    ctx.fill();
  } else if (id === "uppi") {
    // Neat mustache + short beard / goatee
    ctx.fillStyle = "rgba(28, 20, 16, 0.34)";
    ctx.beginPath();
    ctx.arc(0, 5.8, 19.2, 0.14 * Math.PI, 0.86 * Math.PI);
    ctx.quadraticCurveTo(0, 12.5, -16.8, 11);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = pal.hair;
    // Mustache
    ctx.beginPath();
    ctx.roundRect(-8.2, 4.2, 16.4, 3.0, 1.5);
    ctx.fill();
    // Goatee tuft
    ctx.beginPath();
    ctx.ellipse(0, 16.2, 5.2, 2.6, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawEyes(
  ctx: CanvasRenderingContext2D,
  id: CharacterId,
  pal: ChibiPalette,
  anim: CharacterAnimationState,
  timeSec: number
): void {
  const blink = Math.sin(timeSec * 0.92 + id.length) > 0.975 && anim === "idle";

  // Expressive eyebrows
  ctx.strokeStyle = pal.hair;
  ctx.lineWidth = id === "vivek" || id === "uppi" ? 2.4 : 2.1;
  ctx.lineCap = "round";
  const browLift = anim === "surprise" ? -2.8 : anim === "cry" ? 1.0 : 0;
  ctx.beginPath();
  ctx.moveTo(-13.5, -9.8 + browLift);
  ctx.quadraticCurveTo(-9, -11.6 + browLift, -4.5, -9.5 + browLift);
  ctx.moveTo(4.5, -9.5 + browLift);
  ctx.quadraticCurveTo(9, -11.6 + browLift, 13.5, -9.8 + browLift);
  ctx.stroke();

  if (blink || anim === "laugh") {
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(-9.2, -1.2, 3.8, Math.PI * 1.08, Math.PI * 1.92);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(9.2, -1.2, 3.8, Math.PI * 1.08, Math.PI * 1.92);
    ctx.stroke();
    return;
  }

  for (const ex of [-9.2, 9.2]) {
    // White sclera glint base
    ctx.fillStyle = "#FFFDF8";
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(ex, -1.5, 4.1, 4.4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Rich dark espresso iris
    ctx.fillStyle = "#2F1D14";
    ctx.beginPath();
    ctx.ellipse(ex, -1.3, 2.9, 3.3, 0, 0, Math.PI * 2);
    ctx.fill();

    // Double glossy anime catchlights
    ctx.fillStyle = "#FFFFFF";
    ctx.beginPath();
    ctx.arc(ex - 1.0, -2.5, 1.35, 0, Math.PI * 2);
    ctx.arc(ex + 1.0, -0.2, 0.7, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawMouth(
  ctx: CanvasRenderingContext2D,
  id: CharacterId,
  anim: CharacterAnimationState
): void {
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 2.0;
  ctx.lineCap = "round";

  if (anim === "surprise") {
    ctx.fillStyle = "#7E2B26";
    ctx.beginPath();
    ctx.arc(0, 10.2, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (anim === "cry") {
    ctx.beginPath();
    ctx.arc(0, 14.5, 4.8, Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();
  } else if (anim === "laugh" || id === "karthik") {
    // Energetic wide grin showing teeth!
    ctx.fillStyle = "#FFFFFF";
    ctx.beginPath();
    ctx.arc(0, 8.6, id === "karthik" && anim === "idle" ? 6.2 : 6.8, 0.08 * Math.PI, 0.92 * Math.PI);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else {
    // Warm friendly smile (bright subtle curve against Tharun's beard too)
    ctx.strokeStyle = id === "vivek" ? "#FCE6D4" : OUTLINE;
    ctx.beginPath();
    ctx.arc(0, 8.4, 5.4, 0.16 * Math.PI, 0.84 * Math.PI);
    ctx.stroke();
  }
}

function drawHairTop(ctx: CanvasRenderingContext2D, id: CharacterId, pal: ChibiPalette): void {
  ctx.fillStyle = pal.hair;
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 2.2;

  if (id === "vivek") {
    // Messy dark curly hair (Tharun!)
    ctx.beginPath();
    ctx.arc(-18, -14, 9.5, 0, Math.PI * 2);
    ctx.arc(-10, -23, 11.2, 0, Math.PI * 2);
    ctx.arc(1, -26, 12, 0, Math.PI * 2);
    ctx.arc(12, -22, 10.8, 0, Math.PI * 2);
    ctx.arc(19, -13, 9.2, 0, Math.PI * 2);
    ctx.arc(0, -17, 13, 0, Math.PI * 2);
    ctx.fill();
    // Sideburn sweeps
    ctx.fillRect(-23.5, -13, 4.5, 16);
    ctx.fillRect(19, -13, 4.5, 16);
    // Glossy comic highlight curls
    ctx.strokeStyle = pal.hairHighlight;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(-7, -23, 6, Math.PI * 1.1, Math.PI * 1.75);
    ctx.moveTo(4, -27);
    ctx.quadraticCurveTo(9, -29, 13, -23);
    ctx.stroke();
  } else if (id === "kaushik") {
    // Fluffy unruly curly mop
    const puffs = [
      [-20, -15, 10.5],
      [-12, -25, 12],
      [-1, -29, 13],
      [11, -26, 12.2],
      [20, -16, 10.5],
      [-6, -18, 11],
      [7, -18, 11],
    ];
    ctx.beginPath();
    for (const [cx, cy, r] of puffs) {
      ctx.moveTo(cx + r, cy);
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
    }
    ctx.fill();
    ctx.strokeStyle = pal.hairHighlight;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(-4, -27, 7, Math.PI * 1.1, Math.PI * 1.8);
    ctx.stroke();
  } else if (id === "karthik") {
    // Wavy curly top with bouncy side fringe
    ctx.beginPath();
    ctx.moveTo(-23, -8);
    ctx.quadraticCurveTo(-24, -28, 0, -29);
    ctx.quadraticCurveTo(24, -28, 23, -8);
    ctx.quadraticCurveTo(16, -17, 7, -12);
    ctx.quadraticCurveTo(0, -19, -9, -12);
    ctx.quadraticCurveTo(-16, -18, -23, -8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = pal.hairHighlight;
    ctx.lineWidth = 2.1;
    ctx.beginPath();
    ctx.moveTo(-12, -21);
    ctx.quadraticCurveTo(-6, -25, 7, -23);
    ctx.stroke();
  } else if (id === "uppi") {
    // Neat dark side-parted hair
    ctx.beginPath();
    ctx.moveTo(-22.5, -8);
    ctx.quadraticCurveTo(-23, -27, -2, -27);
    ctx.quadraticCurveTo(22, -27, 22.5, -8);
    ctx.quadraticCurveTo(13, -15, 2, -16);
    ctx.quadraticCurveTo(-10, -11, -18, -14);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Subtle clean side-part highlight
    ctx.strokeStyle = pal.hairHighlight;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-9, -22);
    ctx.quadraticCurveTo(4, -25, 14, -19);
    ctx.stroke();
  } else if (id === "shirley") {
    // Wavy front bangs framing confident smile
    ctx.beginPath();
    ctx.moveTo(-23.5, -6);
    ctx.quadraticCurveTo(-24, -27.5, 0, -27.5);
    ctx.quadraticCurveTo(24, -27.5, 23.5, -6);
    ctx.quadraticCurveTo(16, -18, 6, -12);
    ctx.quadraticCurveTo(-4, -20, -13, -11);
    ctx.quadraticCurveTo(-19, -14, -23.5, -6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = pal.hairHighlight;
    ctx.lineWidth = 2.3;
    ctx.beginPath();
    ctx.moveTo(-10, -22);
    ctx.quadraticCurveTo(2, -26, 14, -20);
    ctx.stroke();
  } else {
    // Rishi: tousled swept fringe hair
    ctx.beginPath();
    ctx.moveTo(-23, -7);
    ctx.quadraticCurveTo(-24, -27, -3, -28);
    ctx.quadraticCurveTo(21, -28, 24, -11);
    ctx.quadraticCurveTo(16, -12, 10, -9);
    ctx.quadraticCurveTo(3, -15, -6, -9);
    ctx.quadraticCurveTo(-14, -16, -23, -7);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = pal.hairHighlight;
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(-11, -23);
    ctx.quadraticCurveTo(0, -26, 12, -20);
    ctx.stroke();
  }
}

function drawEmoteAccents(ctx: CanvasRenderingContext2D, anim: CharacterAnimationState): void {
  if (anim === "cry") {
    ctx.fillStyle = "#79C5F2";
    ctx.beginPath();
    ctx.arc(-11.5, 4.5, 3.2, 0, Math.PI * 2);
    ctx.arc(11.5, 4.5, 3.2, 0, Math.PI * 2);
    ctx.fill();
  } else if (anim === "surprise") {
    ctx.strokeStyle = "#F6C15B";
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(-16, -33);
    ctx.lineTo(-22, -39);
    ctx.moveTo(0, -35);
    ctx.lineTo(0, -43);
    ctx.moveTo(16, -33);
    ctx.lineTo(22, -39);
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
  accent: string
): void {
  if (accessoryId === "none") return;
  ctx.save();
  ctx.translate(0, -4);
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 2.2;

  if (accessoryId === "glasses") {
    ctx.fillStyle = "rgba(28, 32, 40, 0.55)";
    ctx.beginPath();
    ctx.roundRect(-14.5, -2.5, 11.5, 7.5, 2.5);
    ctx.roundRect(3, -2.5, 11.5, 7.5, 2.5);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-3, 1);
    ctx.lineTo(3, 1);
    ctx.stroke();
  } else if (accessoryId === "beret") {
    ctx.fillStyle = "#C84B47";
    ctx.beginPath();
    ctx.ellipse(-2, -23, 16, 7.5, -0.18, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#912F2C";
    ctx.beginPath();
    ctx.arc(-4, -29.5, 2.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (accessoryId === "beanie") {
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.arc(0, -19, 16, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#FFF8EC";
    drawRoundRect(ctx, -17, -21, 34, 6.2, 3);
    ctx.beginPath();
    ctx.arc(0, -35.5, 4.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (accessoryId === "sunhat") {
    ctx.fillStyle = "#F0CA78";
    ctx.beginPath();
    ctx.ellipse(0, -20, 26, 6.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, -21, 13, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#DF6442";
    ctx.fillRect(-13, -24, 26, 3.6);
  } else if (accessoryId === "party_hat") {
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.moveTo(-11, -21);
    ctx.lineTo(0, -44);
    ctx.lineTo(11, -21);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#FFF8EC";
    ctx.beginPath();
    ctx.arc(0, -45, 3.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (accessoryId === "bow") {
    ctx.fillStyle = "#DF6477";
    ctx.beginPath();
    ctx.ellipse(11, -22, 6.8, 4.4, -0.3, 0, Math.PI * 2);
    ctx.ellipse(19.5, -19, 6.8, 4.4, 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(15.2, -20.5, 2.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

/** Helper to produce a crisp 2D illustrated chibi dataURL for Character Select, Lobby & Profile cards. */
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
  ctx.translate(size / 2, size * 0.91);
  drawCharacterOnCanvas(ctx, {
    characterId: id,
    outfitId,
    accessoryId,
    anim: "idle",
    scale: size / 92,
  });
  return canvas.toDataURL("image/png");
}
