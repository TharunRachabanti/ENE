import { ENE_CONSTANTS } from "@ene/shared-types";

const INK = "#3A261A";

/**
 * Cozy illustrated 1280×720 top-down 3/4 Villa Kitchen matching KITCHEN_LAYOUT.
 * Includes terracotta/cream checkered floor, mint retro fridge, stove with soup pot,
 * spice pantry, and the grand dining table with SEVEN chairs.
 */
export function createKitchenCanvas(): HTMLCanvasElement {
  const W = ENE_CONSTANTS.WORLD_WIDTH;
  const H = ENE_CONSTANTS.WORLD_HEIGHT;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d")!;

  ctx.fillStyle = "#2E2019";
  ctx.fillRect(0, 0, W, H);

  // Warm cream plaster wall + sage tile backsplash
  const wallGrad = ctx.createLinearGradient(0, 44, 0, 198);
  wallGrad.addColorStop(0, "#FFF5E0");
  wallGrad.addColorStop(1, "#F0D8B5");
  ctx.fillStyle = wallGrad;
  ctx.fillRect(86, 44, W - 172, 154);

  // Sage backsplash tile band
  ctx.fillStyle = "#B8D2C0";
  ctx.fillRect(240, 134, 720, 64);
  ctx.strokeStyle = "rgba(58, 38, 26, 0.14)";
  ctx.lineWidth = 1.5;
  for (let tx = 240; tx < 960; tx += 36) {
    ctx.beginPath();
    ctx.moveTo(tx, 134);
    ctx.lineTo(tx, 198);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(240, 166);
  ctx.lineTo(960, 166);
  ctx.stroke();

  // Sunlit herb window above sink
  ctx.fillStyle = "#A9E0F7";
  ctx.strokeStyle = "#6E4326";
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.roundRect(660, 60, 150, 78, 12);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#6AB06F";
  ctx.fillRect(664, 108, 142, 26);
  // Little herb pots on sill
  for (const hx of [690, 735, 780]) {
    ctx.fillStyle = "#C96A49";
    ctx.fillRect(hx - 10, 118, 20, 16);
    ctx.fillStyle = "#488D5E";
    ctx.beginPath();
    ctx.arc(hx, 112, 10, 0, Math.PI * 2);
    ctx.fill();
  }

  // Warm cream & terracotta checkered tile floor
  const floorX = 86;
  const floorY = 196;
  const floorW = W - 172;
  const floorH = H - 240;
  ctx.save();
  ctx.beginPath();
  ctx.rect(floorX, floorY, floorW, floorH);
  ctx.clip();

  const tile = 54;
  for (let r = 0; r * tile < floorH + tile; r++) {
    for (let c = 0; c * tile < floorW + tile; c++) {
      ctx.fillStyle = (r + c) % 2 === 0 ? "#F2DFC2" : "#DFB48E";
      ctx.fillRect(floorX + c * tile, floorY + r * tile, tile, tile);
      ctx.strokeStyle = "rgba(96, 62, 34, 0.14)";
      ctx.lineWidth = 1.2;
      ctx.strokeRect(floorX + c * tile, floorY + r * tile, tile, tile);
    }
  }

  // Soft sunlight glow on right floor
  const sun = ctx.createRadialGradient(740, 290, 20, 740, 290, 280);
  sun.addColorStop(0, "rgba(255, 244, 198, 0.25)");
  sun.addColorStop(1, "rgba(255, 244, 198, 0)");
  ctx.fillStyle = sun;
  ctx.fillRect(floorX, floorY, floorW, floorH);
  ctx.restore();

  // Outer perimeter frame
  ctx.strokeStyle = "#4A2F1F";
  ctx.lineWidth = 16;
  ctx.strokeRect(86, 44, W - 172, H - 88);
  ctx.strokeStyle = "#8C5A34";
  ctx.lineWidth = 4;
  ctx.strokeRect(94, 52, W - 188, H - 104);

  // Right door back to Living Room
  drawDoorRight(ctx, W - 110, 392, 34, 108, "LIVING");

  // Mint retro refrigerator (upper-left)
  ctx.fillStyle = "rgba(44, 24, 12, 0.24)";
  ctx.beginPath();
  ctx.roundRect(126, 174, 106, 118, 14);
  ctx.fill();
  ctx.fillStyle = "#8CC7B5";
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.roundRect(120, 140, 106, 142, 16);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(120, 196);
  ctx.lineTo(226, 196);
  ctx.stroke();
  ctx.fillStyle = "#E9C46A";
  ctx.fillRect(204, 164, 10, 20);
  ctx.fillRect(204, 212, 10, 34);

  // Main wooden counter + marble top
  ctx.fillStyle = "rgba(44, 24, 12, 0.22)";
  ctx.fillRect(260, 212, 690, 66);
  ctx.fillStyle = "#8C5A34";
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3.5;
  ctx.fillRect(256, 184, 690, 84);
  ctx.strokeRect(256, 184, 690, 84);
  ctx.fillStyle = "#FFF7EA";
  ctx.fillRect(256, 184, 690, 56);
  ctx.strokeRect(256, 184, 690, 56);

  // Stove burners & copper soup pot
  ctx.fillStyle = "#3E434D";
  ctx.beginPath();
  ctx.roundRect(470, 190, 118, 46, 8);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#2A2E36";
  ctx.beginPath();
  ctx.arc(500, 213, 15, 0, Math.PI * 2);
  ctx.arc(558, 213, 15, 0, Math.PI * 2);
  ctx.fill();
  // Copper pot
  ctx.fillStyle = "#D46E3C";
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.arc(500, 211, 20, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#F4BE63";
  ctx.beginPath();
  ctx.arc(500, 211, 14, 0, Math.PI * 2);
  ctx.fill();

  // Sink basin
  ctx.fillStyle = "#C6D7DB";
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.roundRect(692, 192, 86, 40, 8);
  ctx.fill();
  ctx.stroke();

  // Hanging copper pans on top wall
  for (const [px, r] of [
    [320, 16],
    [370, 20],
    [420, 14],
  ]) {
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(px, 90);
    ctx.lineTo(px, 118);
    ctx.stroke();
    ctx.fillStyle = "#C97142";
    ctx.beginPath();
    ctx.arc(px, 118 + r * 0.6, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Pantry shelves (lower-left)
  ctx.fillStyle = "#7D4C2B";
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.roundRect(120, 510, 126, 120, 8);
  ctx.fill();
  ctx.stroke();
  const jarColors = ["#F4BE63", "#DF6442", "#67B99A", "#E9D8A6", "#B56576"];
  for (let i = 0; i < 5; i++) {
    ctx.fillStyle = jarColors[i];
    ctx.beginPath();
    ctx.roundRect(134 + (i % 3) * 34, 530 + Math.floor(i / 3) * 44, 24, 30, 6);
    ctx.fill();
    ctx.stroke();
  }

  // Grand Dining Table with SEVEN chairs ("The Seventh Guest"!)
  // Chairs: 3 along top, 3 along bottom, 1 mystery 7th chair at the head (left)!
  const topChairs = [480, 590, 700];
  const botChairs = [480, 590, 700];
  for (const cx of topChairs) drawChair(ctx, cx, 386, "#C96A49");
  for (const cx of botChairs) drawChair(ctx, cx, 536, "#C96A49");
  // The 7th Chair in cozy gold/plum velvet!
  drawChair(ctx, 398, 460, "#E9B44C", true);

  // Table shadow + top
  ctx.fillStyle = "rgba(44, 24, 12, 0.28)";
  ctx.beginPath();
  ctx.roundRect(436, 414, 320, 112, 18);
  ctx.fill();
  ctx.fillStyle = "#9A6136";
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(430, 404, 320, 112, 16);
  ctx.fill();
  ctx.stroke();
  // Table runner
  ctx.fillStyle = "#FAF0DC";
  ctx.fillRect(450, 444, 280, 32);
  ctx.strokeStyle = "#C95E42";
  ctx.lineWidth = 2;
  ctx.strokeRect(450, 444, 280, 32);
  // Centerpiece bowl of lemons & bread
  ctx.fillStyle = "#E8B955";
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(590, 460, 28, 16, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Late-night ENE realism: steel chai kettle + 2 cutting chai glasses on counter
  ctx.fillStyle = "#C7CFD6";
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(846, 212, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#D4884B";
  for (const gx of [876, 894]) {
    ctx.beginPath();
    ctx.arc(gx, 216, 5.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Subtle ambient occlusion along counter baseboard
  const ao = ctx.createLinearGradient(0, 196, 0, 232);
  ao.addColorStop(0, "rgba(28, 16, 10, 0.25)");
  ao.addColorStop(1, "rgba(28, 16, 10, 0)");
  ctx.fillStyle = ao;
  ctx.fillRect(86, 196, W - 172, 36);

  return canvas;
}

function drawChair(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  color: string,
  highlight = false
): void {
  if (highlight) {
    const glow = ctx.createRadialGradient(cx, cy, 4, cx, cy, 42);
    glow.addColorStop(0, "rgba(246, 193, 91, 0.45)");
    glow.addColorStop(1, "rgba(246, 193, 91, 0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(cx, cy, 42, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = color;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.roundRect(cx - 22, cy - 20, 44, 40, 10);
  ctx.fill();
  ctx.stroke();
}

function drawDoorRight(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  label: string
): void {
  ctx.fillStyle = "#E6CAA4";
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4;
  ctx.fillRect(x, y, w, h);
  ctx.strokeRect(x, y, w, h);
  ctx.fillStyle = "rgba(58, 38, 26, 0.78)";
  ctx.beginPath();
  ctx.roundRect(x - 58, y + h / 2 - 12, 72, 24, 12);
  ctx.fill();
  ctx.fillStyle = "#FFF4DA";
  ctx.font = "bold 10px Trebuchet MS, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(label, x - 22, y + h / 2 + 1);
}
