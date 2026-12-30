import { ENE_CONSTANTS } from "@ene/shared-types";

const INK = "#3A261A";

/**
 * Generates an original, richly illustrated 1280×720 top-down 3/4 cozy Villa
 * Living Room texture matching LIVING_ROOM_LAYOUT colliders and interactables.
 */
export function createLivingRoomCanvas(): HTMLCanvasElement {
  const W = ENE_CONSTANTS.WORLD_WIDTH;
  const H = ENE_CONSTANTS.WORLD_HEIGHT;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d")!;

  // Outer villa timber frame backdrop
  ctx.fillStyle = "#2E2019";
  ctx.fillRect(0, 0, W, H);

  // Cream upper wall & warm wainscoting
  const wallX = 86;
  const wallY = 44;
  const wallW = W - 172;
  const wallH = 154;

  const wallGrad = ctx.createLinearGradient(0, wallY, 0, wallY + wallH);
  wallGrad.addColorStop(0, "#FFF2DA");
  wallGrad.addColorStop(1, "#F3DCBA");
  ctx.fillStyle = wallGrad;
  ctx.fillRect(wallX, wallY, wallW, wallH);

  // Sage green wainscoting along lower portion of top wall
  ctx.fillStyle = "#95B39A";
  ctx.fillRect(wallX, wallY + 98, wallW, 56);
  ctx.fillStyle = "#6F8E75";
  ctx.fillRect(wallX, wallY + 94, wallW, 6);
  ctx.strokeStyle = "rgba(58, 38, 26, 0.14)";
  ctx.lineWidth = 2;
  for (let px = wallX + 18; px < wallX + wallW - 18; px += 52) {
    ctx.strokeRect(px, wallY + 108, 38, 36);
  }

  // Sunlit arched windows overlooking garden greenery
  drawWallWindow(ctx, 515, 62, 110, 88);
  drawWallWindow(ctx, 665, 62, 110, 88);

  // Mystery door on upper-right wall (brass-trimmed arch)
  drawMysteryDoor(ctx, 902, 74, 96, 126);

  // Honey-oak wood plank floor
  const floorX = 86;
  const floorY = 196;
  const floorW = W - 172;
  const floorH = H - 240;

  ctx.save();
  ctx.beginPath();
  ctx.rect(floorX, floorY, floorW, floorH);
  ctx.clip();

  const floorGrad = ctx.createLinearGradient(0, floorY, 0, floorY + floorH);
  floorGrad.addColorStop(0, "#D39C62");
  floorGrad.addColorStop(1, "#BA814B");
  ctx.fillStyle = floorGrad;
  ctx.fillRect(floorX, floorY, floorW, floorH);

  // Staggered wood planks with subtle tone variation
  const plankH = 34;
  for (let row = 0; row * plankH < floorH + plankH; row++) {
    const py = floorY + row * plankH;
    const offset = row % 2 === 0 ? 0 : 72;
    for (let px = floorX - 80; px < floorX + floorW + 80; px += 144) {
      const shade = ((row * 7 + Math.floor(px / 144) * 3) % 5) * 0.025;
      ctx.fillStyle = row % 2 === 0 ? `rgba(255, 224, 178, ${shade})` : `rgba(88, 46, 16, ${shade})`;
      ctx.fillRect(px + offset, py, 144, plankH);
      ctx.strokeStyle = "rgba(92, 54, 24, 0.22)";
      ctx.lineWidth = 1.6;
      ctx.strokeRect(px + offset, py, 144, plankH);
    }
  }

  // Soft warm sunlight beams streaming from the arched windows
  ctx.fillStyle = "rgba(255, 244, 198, 0.16)";
  ctx.beginPath();
  ctx.moveTo(518, 196);
  ctx.lineTo(626, 196);
  ctx.lineTo(540, 480);
  ctx.lineTo(400, 480);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(668, 196);
  ctx.lineTo(776, 196);
  ctx.lineTo(690, 480);
  ctx.lineTo(550, 480);
  ctx.closePath();
  ctx.fill();

  // Cozy cream & terracotta woven rug centered in walking space
  drawWovenRug(ctx, 416, 360, 448, 214);

  ctx.restore();

  // Thick cozy perimeter wall frame
  ctx.strokeStyle = "#4A2F1F";
  ctx.lineWidth = 16;
  ctx.strokeRect(86, 44, W - 172, H - 88);
  ctx.strokeStyle = "#8C5A34";
  ctx.lineWidth = 4;
  ctx.strokeRect(94, 52, W - 188, H - 104);

  // Side & bottom arched doorways (clearly inviting Phase 2 rooms)
  drawSideDoor(ctx, 76, 392, 34, 108, "KITCHEN", "left");
  drawSideDoor(ctx, W - 110, 392, 34, 108, "BEDROOM", "right");
  drawBottomDoor(ctx, 592, H - 62, 96, 32, "GARDEN");

  // Furniture — Bookshelf & family photos (upper-left)
  drawBookshelf(ctx, 118, 128, 150, 124);

  // Round side table + vintage red rotary telephone
  drawTelephoneTable(ctx, 380, 240);

  // Plush teal sofa + warm mustard pillows (upper-center)
  drawSofa(ctx, 520, 210, 240, 88);

  // Warm wooden coffee table with tea set & mystery wax-sealed envelope
  drawCoffeeTable(ctx, 558, 316, 164, 62);

  // Two cute mustard armchairs flanking the sofa
  drawArmchair(ctx, 434, 294);
  drawArmchair(ctx, 790, 294);

  // Retro TV console on right wall
  drawTvConsole(ctx, 1030, 378, 84, 104);

  // Lush potted plants in room corners
  drawPottedPlant(ctx, 146, 598, 1.15);
  drawPottedPlant(ctx, 1126, 232, 1.05);
  drawPottedPlant(ctx, 1128, 596, 1.1);

  // Warm floor lamp near sofa
  drawFloorLamp(ctx, 844, 206);

  // Cozy wall painting above sofa-left
  drawWallFrame(ctx, 316, 84, 72, 54, "#E9A949", "#549E7B");
  drawWallFrame(ctx, 408, 92, 54, 42, "#DF6442", "#F6D59B");

  // ENE Hyderabad-to-Goa vintage road-trip poster (upper wall right of windows)
  drawRoadTripPoster(ctx, 796, 68, 86, 72);

  // Indie short-film clapperboard prop on lower coffee table corner
  drawClapperboard(ctx, 574, 358);

  // ENE film-set realism: vintage film camera on tripod, Goa duffel bag, scattered scripts & canisters
  drawFilmTripodCamera(ctx, 294, 520);
  drawGoaDuffelAndScripts(ctx, 916, 540);
  drawWallAmbientOcclusion(ctx, W, H);

  return canvas;
}

function drawFilmTripodCamera(ctx: CanvasRenderingContext2D, x: number, y: number): void {
  ctx.save();
  ctx.translate(x, y);
  // Soft shadow
  ctx.fillStyle = "rgba(32, 18, 10, 0.25)";
  ctx.beginPath();
  ctx.ellipse(0, 26, 26, 8, 0, 0, Math.PI * 2);
  ctx.fill();
  // Tripod legs
  ctx.strokeStyle = "#2A2420";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(0, -10);
  ctx.lineTo(-18, 25);
  ctx.moveTo(0, -10);
  ctx.lineTo(18, 25);
  ctx.moveTo(0, -10);
  ctx.lineTo(0, 28);
  ctx.stroke();
  // Vintage cinema camera body + lens + film reels
  ctx.fillStyle = "#2E3138";
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(-14, -24, 28, 18, 3);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#4A5260";
  ctx.fillRect(14, -20, 8, 10);
  ctx.strokeRect(14, -20, 8, 10);
  ctx.fillStyle = "#1E2228";
  ctx.beginPath();
  ctx.arc(-6, -30, 8, 0, Math.PI * 2);
  ctx.arc(8, -29, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#C94C42";
  ctx.beginPath();
  ctx.arc(-8, -19, 2.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawGoaDuffelAndScripts(ctx: CanvasRenderingContext2D, x: number, y: number): void {
  ctx.save();
  ctx.translate(x, y);
  // Scattered shooting scripts & folded Goa road map
  ctx.fillStyle = "#F7EBD2";
  ctx.strokeStyle = "rgba(58, 38, 26, 0.45)";
  ctx.lineWidth = 1.4;
  ctx.save();
  ctx.translate(-34, 16);
  ctx.rotate(-0.22);
  ctx.fillRect(-16, -12, 32, 24);
  ctx.strokeRect(-16, -12, 32, 24);
  ctx.strokeStyle = "#8C6D4E";
  ctx.beginPath();
  ctx.moveTo(-10, -5);
  ctx.lineTo(10, -5);
  ctx.moveTo(-10, 1);
  ctx.lineTo(6, 1);
  ctx.stroke();
  ctx.restore();

  // Olive canvas Goa duffel bag
  ctx.fillStyle = "rgba(32, 18, 10, 0.25)";
  ctx.beginPath();
  ctx.ellipse(0, 12, 30, 10, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#5D6F4B";
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.roundRect(-26, -12, 52, 24, 11);
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = "#3A261A";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-10, -12);
  ctx.quadraticCurveTo(0, -22, 10, -12);
  ctx.stroke();
  // Round film reel canister leaning next to bag
  ctx.fillStyle = "#8B939E";
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(34, 6, 12, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#D4DBE3";
  ctx.beginPath();
  ctx.arc(34, 6, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawWallAmbientOcclusion(ctx: CanvasRenderingContext2D, W: number, H: number): void {
  const topAO = ctx.createLinearGradient(0, 196, 0, 232);
  topAO.addColorStop(0, "rgba(28, 16, 10, 0.30)");
  topAO.addColorStop(1, "rgba(28, 16, 10, 0)");
  ctx.fillStyle = topAO;
  ctx.fillRect(86, 196, W - 172, 36);

  const botAO = ctx.createLinearGradient(0, H - 76, 0, H - 44);
  botAO.addColorStop(0, "rgba(28, 16, 10, 0)");
  botAO.addColorStop(1, "rgba(28, 16, 10, 0.24)");
  ctx.fillStyle = botAO;
  ctx.fillRect(86, H - 76, W - 172, 32);
}

function drawWallWindow(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number
): void {
  const sky = ctx.createLinearGradient(0, y, 0, y + h);
  sky.addColorStop(0, "#A9E0F7");
  sky.addColorStop(0.68, "#DFF5DA");
  sky.addColorStop(1, "#7BB974");
  ctx.fillStyle = sky;
  ctx.strokeStyle = "#6E4326";
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, [w / 2, w / 2, 4, 4]);
  ctx.fill();
  ctx.stroke();

  // Soft garden hills inside window
  ctx.fillStyle = "#5A9E62";
  ctx.beginPath();
  ctx.arc(x + 28, y + h - 8, 34, Math.PI, 0);
  ctx.arc(x + 82, y + h - 6, 36, Math.PI, 0);
  ctx.fill();

  // Window mullions
  ctx.strokeStyle = "#6E4326";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(x + w / 2, y);
  ctx.lineTo(x + w / 2, y + h);
  ctx.moveTo(x, y + h * 0.56);
  ctx.lineTo(x + w, y + h * 0.56);
  ctx.stroke();

  // Flowing cream curtains on left & right edges
  ctx.fillStyle = "#E87A5C";
  ctx.beginPath();
  ctx.moveTo(x - 10, y - 4);
  ctx.lineTo(x + 18, y - 4);
  ctx.quadraticCurveTo(x + 6, y + h * 0.55, x + 22, y + h + 8);
  ctx.lineTo(x - 12, y + h + 8);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(x + w + 10, y - 4);
  ctx.lineTo(x + w - 18, y - 4);
  ctx.quadraticCurveTo(x + w - 6, y + h * 0.55, x + w - 22, y + h + 8);
  ctx.lineTo(x + w + 12, y + h + 8);
  ctx.closePath();
  ctx.fill();
}

function drawMysteryDoor(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number
): void {
  // Subtle mysterious violet glow around locked door
  const glow = ctx.createRadialGradient(x + w / 2, y + h / 2, 10, x + w / 2, y + h / 2, 78);
  glow.addColorStop(0, "rgba(130, 96, 186, 0.34)");
  glow.addColorStop(1, "rgba(130, 96, 186, 0)");
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(x + w / 2, y + h / 2, 78, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#48375E";
  ctx.strokeStyle = "#C99A45";
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, [w / 2, w / 2, 4, 4]);
  ctx.fill();
  ctx.stroke();

  // Golden padlock crest
  ctx.fillStyle = "#F6C15B";
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.roundRect(x + w / 2 - 12, y + 66, 24, 20, 5);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x + w / 2, y + 66, 7, Math.PI, 0);
  ctx.stroke();

  // Label
  ctx.fillStyle = "#F7E4BA";
  ctx.font = "bold 11px Trebuchet MS, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("MYSTERY", x + w / 2, y + h - 10);
}

function drawWovenRug(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number
): void {
  ctx.fillStyle = "rgba(58, 32, 16, 0.16)";
  ctx.beginPath();
  ctx.roundRect(x + 4, y + 6, w, h, 18);
  ctx.fill();

  ctx.fillStyle = "#FAF0DC";
  ctx.strokeStyle = "#C95E42";
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 16);
  ctx.fill();
  ctx.stroke();

  ctx.strokeStyle = "#3C8C88";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(x + 18, y + 18, w - 36, h - 36, 10);
  ctx.stroke();

  // Center diamond motif
  ctx.fillStyle = "#E8B968";
  ctx.beginPath();
  ctx.moveTo(x + w / 2, y + 48);
  ctx.lineTo(x + w / 2 + 54, y + h / 2);
  ctx.lineTo(x + w / 2, y + h - 48);
  ctx.lineTo(x + w / 2 - 54, y + h / 2);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#C95E42";
  ctx.beginPath();
  ctx.arc(x + w / 2, y + h / 2, 18, 0, Math.PI * 2);
  ctx.fill();
}

function drawSideDoor(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  label: string,
  side: "left" | "right"
): void {
  ctx.fillStyle = "#E6CAA4";
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4;
  ctx.fillRect(x, y, w, h);
  ctx.strokeRect(x, y, w, h);

  ctx.save();
  ctx.translate(side === "left" ? x + 56 : x - 22, y + h / 2);
  ctx.fillStyle = "rgba(58, 38, 26, 0.72)";
  ctx.beginPath();
  ctx.roundRect(-36, -12, 72, 24, 12);
  ctx.fill();
  ctx.fillStyle = "#FFF4DA";
  ctx.font = "bold 10px Trebuchet MS, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(label, 0, 1);
  ctx.restore();
}

function drawBottomDoor(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  label: string
): void {
  ctx.fillStyle = "#76AA74";
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4;
  ctx.fillRect(x, y, w, h);
  ctx.strokeRect(x, y, w, h);

  ctx.fillStyle = "rgba(58, 38, 26, 0.76)";
  ctx.beginPath();
  ctx.roundRect(x + w / 2 - 42, y - 28, 84, 22, 11);
  ctx.fill();
  ctx.fillStyle = "#FFF4DA";
  ctx.font = "bold 10px Trebuchet MS, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(label, x + w / 2, y - 16);
}

function drawBookshelf(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number
): void {
  // Ground shadow
  ctx.fillStyle = "rgba(44, 24, 12, 0.25)";
  ctx.fillRect(x + 6, y + h - 8, w - 6, 18);

  ctx.fillStyle = "#7E4C2B";
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 8);
  ctx.fill();
  ctx.stroke();

  const bookColors = ["#DF6442", "#4F9B78", "#E9B44C", "#5E5496", "#3C8C88", "#D96D7B"];
  for (let shelf = 0; shelf < 3; shelf++) {
    const sy = y + 14 + shelf * 36;
    ctx.fillStyle = "#4A2C17";
    ctx.fillRect(x + 10, sy, w - 20, 26);
    for (let b = 0; b < 7; b++) {
      ctx.fillStyle = bookColors[(b + shelf * 2) % bookColors.length];
      const bh = 18 + ((b * 5 + shelf) % 6);
      ctx.fillRect(x + 14 + b * 17, sy + (25 - bh), 13, bh);
    }
    // Framed photo on top shelf
    if (shelf === 0) {
      ctx.fillStyle = "#FFF2CF";
      ctx.strokeStyle = "#E2B55A";
      ctx.lineWidth = 2.5;
      ctx.fillRect(x + w - 42, sy + 2, 24, 22);
      ctx.strokeRect(x + w - 42, sy + 2, 24, 22);
    }
  }
}

function drawTelephoneTable(ctx: CanvasRenderingContext2D, cx: number, cy: number): void {
  ctx.fillStyle = "rgba(44, 24, 12, 0.25)";
  ctx.beginPath();
  ctx.ellipse(cx, cy + 28, 34, 12, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#9C6136";
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(cx, cy, 32, 24, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Vintage red rotary telephone
  ctx.fillStyle = "#D4483D";
  ctx.beginPath();
  ctx.roundRect(cx - 16, cy - 12, 32, 20, 8);
  ctx.fill();
  ctx.stroke();
  // Receiver
  ctx.beginPath();
  ctx.roundRect(cx - 20, cy - 22, 40, 10, 5);
  ctx.fill();
  ctx.stroke();
  // Rotary dial
  ctx.fillStyle = "#FFF3D9";
  ctx.beginPath();
  ctx.arc(cx, cy - 1, 6.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
}

function drawSofa(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number
): void {
  ctx.fillStyle = "rgba(44, 24, 12, 0.26)";
  ctx.beginPath();
  ctx.roundRect(x + 4, y + 12, w, h, 20);
  ctx.fill();

  // Backrest
  ctx.fillStyle = "#2E7370";
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.roundRect(x, y, w, 40, 16);
  ctx.fill();
  ctx.stroke();

  // Cushions
  ctx.fillStyle = "#3C8C88";
  ctx.beginPath();
  ctx.roundRect(x + 14, y + 26, w - 28, 56, 12);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x + w / 3, y + 28);
  ctx.lineTo(x + w / 3, y + 80);
  ctx.moveTo(x + (w * 2) / 3, y + 28);
  ctx.lineTo(x + (w * 2) / 3, y + 80);
  ctx.stroke();

  // Armrests
  ctx.fillStyle = "#2B6966";
  ctx.beginPath();
  ctx.roundRect(x - 6, y + 16, 26, 68, 12);
  ctx.roundRect(x + w - 20, y + 16, 26, 68, 12);
  ctx.fill();
  ctx.stroke();

  // Mustard throw pillows
  drawPillow(ctx, x + 36, y + 36, -0.2, "#F6C15B");
  drawPillow(ctx, x + w - 36, y + 36, 0.2, "#E87A5C");
}

function drawPillow(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rot: number,
  color: string
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rot);
  ctx.fillStyle = color;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.roundRect(-15, -13, 30, 26, 7);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawArmchair(ctx: CanvasRenderingContext2D, x: number, y: number): void {
  ctx.fillStyle = "rgba(44, 24, 12, 0.24)";
  ctx.beginPath();
  ctx.roundRect(x + 4, y + 8, 62, 58, 16);
  ctx.fill();

  ctx.fillStyle = "#E9B44C";
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(x, y, 62, 56, 16);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#D49B33";
  ctx.beginPath();
  ctx.roundRect(x + 10, y + 12, 42, 34, 10);
  ctx.fill();
  ctx.stroke();
}

function drawCoffeeTable(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number
): void {
  ctx.fillStyle = "rgba(44, 24, 12, 0.28)";
  ctx.beginPath();
  ctx.roundRect(x + 5, y + 12, w, h, 14);
  ctx.fill();

  ctx.fillStyle = "#9C6136";
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 12);
  ctx.fill();
  ctx.stroke();

  // Warm wood rim highlight
  ctx.strokeStyle = "rgba(255, 228, 184, 0.35)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(x + 6, y + 6, w - 12, h - 12, 8);
  ctx.stroke();

  // Tea cups
  ctx.fillStyle = "#FFF8EC";
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(x + 34, y + 32, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#7D4827";
  ctx.beginPath();
  ctx.arc(x + 34, y + 32, 5, 0, Math.PI * 2);
  ctx.fill();

  // Mysterious wax-sealed invitation envelope ("The Seventh Guest")
  ctx.save();
  ctx.translate(x + w - 48, y + 30);
  ctx.rotate(0.14);
  ctx.fillStyle = "#FFF5DB";
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(-20, -13, 40, 26, 3);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-20, -12);
  ctx.lineTo(0, 2);
  ctx.lineTo(20, -12);
  ctx.stroke();
  ctx.fillStyle = "#C84B47";
  ctx.beginPath();
  ctx.arc(0, 2, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawTvConsole(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number
): void {
  ctx.fillStyle = "rgba(44, 24, 12, 0.28)";
  ctx.beginPath();
  ctx.roundRect(x + 6, y + 10, w, h, 10);
  ctx.fill();

  ctx.fillStyle = "#6E4226";
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.fill();
  ctx.stroke();

  // Retro TV screen base (animated channel glow overlaid by Phaser scene)
  ctx.fillStyle = "#2E4052";
  ctx.beginPath();
  ctx.roundRect(x + 12, y + 12, 42, h - 24, 8);
  ctx.fill();
  ctx.stroke();

  // Knobs
  ctx.fillStyle = "#E9C46A";
  ctx.beginPath();
  ctx.arc(x + 68, y + 34, 6, 0, Math.PI * 2);
  ctx.arc(x + 68, y + 54, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
}

function drawPottedPlant(ctx: CanvasRenderingContext2D, x: number, y: number, s: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.fillStyle = "rgba(44, 24, 12, 0.24)";
  ctx.beginPath();
  ctx.ellipse(0, 12, 24, 10, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#C96A49";
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.arc(0, 0, 19, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Monstera leaves
  const leaves = [
    [-14, -10, -0.5],
    [14, -12, 0.5],
    [0, -20, 0],
    [-18, 6, -1.2],
    [18, 6, 1.2],
  ];
  for (const [lx, ly, rot] of leaves) {
    ctx.save();
    ctx.translate(lx, ly);
    ctx.rotate(rot);
    ctx.fillStyle = "#488D5E";
    ctx.beginPath();
    ctx.ellipse(0, 0, 12, 17, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}

function drawFloorLamp(ctx: CanvasRenderingContext2D, x: number, y: number): void {
  const glow = ctx.createRadialGradient(x, y, 6, x, y, 88);
  glow.addColorStop(0, "rgba(255, 224, 140, 0.48)");
  glow.addColorStop(1, "rgba(255, 200, 100, 0)");
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(x, y, 88, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#F7D98C";
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(x, y, 22, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#FFF8DC";
  ctx.beginPath();
  ctx.arc(x, y, 8, 0, Math.PI * 2);
  ctx.fill();
}

function drawWallFrame(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  c1: string,
  c2: string
): void {
  ctx.fillStyle = "#6E4326";
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.5;
  ctx.fillRect(x, y, w, h);
  ctx.strokeRect(x, y, w, h);
  ctx.fillStyle = "#FFF6E5";
  ctx.fillRect(x + 5, y + 5, w - 10, h - 10);
  ctx.fillStyle = c1;
  ctx.beginPath();
  ctx.arc(x + w * 0.36, y + h * 0.42, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = c2;
  ctx.beginPath();
  ctx.moveTo(x + 6, y + h - 6);
  ctx.lineTo(x + w * 0.55, y + h * 0.48);
  ctx.lineTo(x + w - 6, y + h - 6);
  ctx.closePath();
  ctx.fill();
}

function drawRoadTripPoster(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number
): void {
  // Warm walnut frame
  ctx.fillStyle = "#5D3922";
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.6;
  ctx.fillRect(x, y, w, h);
  ctx.strokeRect(x, y, w, h);

  // Golden-hour sunset sky
  const sky = ctx.createLinearGradient(0, y + 5, 0, y + h - 5);
  sky.addColorStop(0, "#E07246");
  sky.addColorStop(0.58, "#F6C15B");
  sky.addColorStop(1, "#3B7A8C");
  ctx.fillStyle = sky;
  ctx.fillRect(x + 5, y + 5, w - 10, h - 10);

  // Setting sun & coastal horizon line
  ctx.fillStyle = "#FFF4D0";
  ctx.beginPath();
  ctx.arc(x + w * 0.64, y + h * 0.44, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#48373B";
  ctx.fillRect(x + 5, y + h * 0.62, w - 10, h * 0.31);

  // Vintage sky-blue convertible roadster silhouette
  ctx.fillStyle = "#4DA6C8";
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.roundRect(x + 17, y + h * 0.56, 38, 12, 5);
  ctx.fill();
  ctx.stroke();
  // Windshield
  ctx.fillStyle = "#DDF2FA";
  ctx.beginPath();
  ctx.moveTo(x + 28, y + h * 0.56);
  ctx.lineTo(x + 34, y + h * 0.48);
  ctx.lineTo(x + 42, y + h * 0.48);
  ctx.lineTo(x + 44, y + h * 0.56);
  ctx.closePath();
  ctx.fill();
  // Wheels
  ctx.fillStyle = "#2E2018";
  ctx.beginPath();
  ctx.arc(x + 26, y + h * 0.70, 4.5, 0, Math.PI * 2);
  ctx.arc(x + 46, y + h * 0.70, 4.5, 0, Math.PI * 2);
  ctx.fill();

  // Palm silhouette on right edge
  ctx.strokeStyle = "#3A261A";
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(x + w - 14, y + h - 6);
  ctx.quadraticCurveTo(x + w - 18, y + h * 0.52, x + w - 12, y + 22);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x + w - 12, y + 22, 6, Math.PI * 0.85, Math.PI * 2.15);
  ctx.stroke();
}

function drawClapperboard(ctx: CanvasRenderingContext2D, x: number, y: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-0.18);

  // Subtle contact shadow
  ctx.fillStyle = "rgba(38, 22, 12, 0.25)";
  ctx.beginPath();
  ctx.roundRect(-13, -6, 26, 18, 2);
  ctx.fill();

  // Slate body
  ctx.fillStyle = "#2D2A2E";
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.roundRect(-14, -8, 28, 17, 2);
  ctx.fill();
  ctx.stroke();

  // White chalk lines
  ctx.strokeStyle = "rgba(255, 248, 236, 0.72)";
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(-10, 0);
  ctx.lineTo(10, 0);
  ctx.moveTo(-10, 4);
  ctx.lineTo(4, 4);
  ctx.stroke();

  // Hinged top clapper arm with diagonal cream stripes
  ctx.save();
  ctx.translate(-14, -8);
  ctx.rotate(-0.22);
  ctx.fillStyle = "#FFF8EC";
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.6;
  ctx.fillRect(0, -6, 28, 6);
  ctx.strokeRect(0, -6, 28, 6);
  ctx.fillStyle = "#2D2A2E";
  for (let sx = 4; sx < 26; sx += 8) {
    ctx.beginPath();
    ctx.moveTo(sx, -6);
    ctx.lineTo(sx + 4, -6);
    ctx.lineTo(sx + 1, 0);
    ctx.lineTo(sx - 3, 0);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
  ctx.restore();
}
