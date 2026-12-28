import { ENE_CONSTANTS } from "@ene/shared-types";

const INK = "#221829";

/**
 * Atmospheric candlelit 1280×720 illustrated Mystery Room matching MYSTERY_ROOM_LAYOUT.
 * Features carved 6-symbol wall mural, grandfather clock, locked antique cabinet,
 * plush plum runner, and sealed treasure chest pedestal bathed in amber light.
 */
export function createMysteryRoomCanvas(): HTMLCanvasElement {
  const W = ENE_CONSTANTS.WORLD_WIDTH;
  const H = ENE_CONSTANTS.WORLD_HEIGHT;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d")!;

  ctx.fillStyle = "#1E1626";
  ctx.fillRect(0, 0, W, H);

  // Rich twilight plum wall
  const wallGrad = ctx.createLinearGradient(0, 44, 0, 198);
  wallGrad.addColorStop(0, "#3D2E54");
  wallGrad.addColorStop(1, "#54416E");
  ctx.fillStyle = wallGrad;
  ctx.fillRect(86, 44, W - 172, 154);

  // Gold wall trim moulding
  ctx.fillStyle = "#B98D3E";
  ctx.fillRect(86, 152, W - 172, 6);
  ctx.fillStyle = "#322544";
  ctx.fillRect(86, 158, W - 172, 40);

  // Central carved symbol mural (6 keys of time foreshadowing!)
  ctx.fillStyle = "#2E223D";
  ctx.strokeStyle = "#D4A850";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(472, 62, 336, 86, 16);
  ctx.fill();
  ctx.stroke();

  const symbols = ["☀", "☾", "★", "◆", "✿", "⚡"];
  const symColors = ["#F6C15B", "#A7C7E7", "#FFE69A", "#7FD1C8", "#F4A4B4", "#F6B26B"];
  symbols.forEach((sym, i) => {
    const sx = 508 + i * 52;
    ctx.fillStyle = "#3F3056";
    ctx.strokeStyle = symColors[i];
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(sx, 105, 19, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = symColors[i];
    ctx.font = "bold 20px Segoe UI Symbol, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(sym, sx, 106);
  });

  // Warm stone floor tiles
  const floorX = 86;
  const floorY = 196;
  const floorW = W - 172;
  const floorH = H - 240;
  ctx.save();
  ctx.beginPath();
  ctx.rect(floorX, floorY, floorW, floorH);
  ctx.clip();

  const floorGrad = ctx.createRadialGradient(W / 2, 360, 60, W / 2, 360, 640);
  floorGrad.addColorStop(0, "#6E587E");
  floorGrad.addColorStop(1, "#3A2D49");
  ctx.fillStyle = floorGrad;
  ctx.fillRect(floorX, floorY, floorW, floorH);

  // Subtle tile grid
  ctx.strokeStyle = "rgba(255, 224, 168, 0.08)";
  ctx.lineWidth = 1.6;
  for (let gx = floorX; gx < floorX + floorW; gx += 64) {
    ctx.beginPath();
    ctx.moveTo(gx, floorY);
    ctx.lineTo(gx, floorY + floorH);
    ctx.stroke();
  }
  for (let gy = floorY; gy < floorY + floorH; gy += 64) {
    ctx.beginPath();
    ctx.moveTo(floorX, gy);
    ctx.lineTo(floorX + floorW, gy);
    ctx.stroke();
  }

  // Ornate velvet runner carpet leading up to treasure chest
  ctx.fillStyle = "#8C3B4A";
  ctx.strokeStyle = "#E0B25A";
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.roundRect(574, 340, 132, 286, 12);
  ctx.fill();
  ctx.stroke();

  // Soft warm spotlight around chest pedestal
  const spot = ctx.createRadialGradient(640, 354, 16, 640, 354, 190);
  spot.addColorStop(0, "rgba(255, 220, 126, 0.42)");
  spot.addColorStop(1, "rgba(255, 200, 96, 0)");
  ctx.fillStyle = spot;
  ctx.beginPath();
  ctx.arc(640, 354, 190, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Perimeter stone frame
  ctx.strokeStyle = "#2E213B";
  ctx.lineWidth = 16;
  ctx.strokeRect(86, 44, W - 172, H - 88);
  ctx.strokeStyle = "#B98D3E";
  ctx.lineWidth = 4;
  ctx.strokeRect(94, 52, W - 188, H - 104);

  // Bottom door back to Living Room
  ctx.fillStyle = "#7D4827";
  ctx.strokeStyle = "#D4A850";
  ctx.lineWidth = 4;
  ctx.fillRect(592, H - 62, 96, 32);
  ctx.strokeRect(592, H - 62, 96, 32);
  ctx.fillStyle = "rgba(32, 22, 42, 0.85)";
  ctx.beginPath();
  ctx.roundRect(598, H - 90, 84, 24, 12);
  ctx.fill();
  ctx.fillStyle = "#F6E2B3";
  ctx.font = "bold 10px Trebuchet MS, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("LIVING ROOM", 640, H - 77);

  // Grandfather clock (upper-left)
  ctx.fillStyle = "#5A3825";
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(160, 114, 84, 152, [42, 42, 8, 8]);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#FFF4DA";
  ctx.strokeStyle = "#D4A850";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(202, 160, 26, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(202, 160);
  ctx.lineTo(202, 142);
  ctx.moveTo(202, 160);
  ctx.lineTo(216, 166);
  ctx.stroke();

  // Locked antique cabinet (upper-right)
  ctx.fillStyle = "#5C3D2E";
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(980, 146, 156, 126, 10);
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = "#D4A850";
  ctx.lineWidth = 2.5;
  ctx.strokeRect(994, 160, 60, 96);
  ctx.strokeRect(1062, 160, 60, 96);
  ctx.fillStyle = "#F6C15B";
  ctx.beginPath();
  ctx.arc(1058, 210, 8, 0, Math.PI * 2);
  ctx.fill();

  // Sealed treasure chest pedestal (center)
  ctx.fillStyle = "rgba(18, 10, 26, 0.35)";
  ctx.beginPath();
  ctx.roundRect(580, 326, 128, 84, 16);
  ctx.fill();
  ctx.fillStyle = "#544162";
  ctx.strokeStyle = "#D4A850";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(576, 316, 128, 84, 14);
  ctx.fill();
  ctx.stroke();
  // Treasure chest
  ctx.fillStyle = "#7D4827";
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.roundRect(598, 324, 84, 58, 10);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#E5B454";
  ctx.fillRect(598, 348, 84, 9);
  ctx.beginPath();
  ctx.roundRect(631, 342, 18, 22, 4);
  ctx.fill();
  ctx.stroke();

  // Warm corner candle stands
  for (const [cx, cy] of [
    [154, 580],
    [1126, 580],
    [432, 232],
    [848, 232],
  ]) {
    const glow = ctx.createRadialGradient(cx, cy, 2, cx, cy, 56);
    glow.addColorStop(0, "rgba(255, 222, 134, 0.55)");
    glow.addColorStop(1, "rgba(255, 190, 90, 0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(cx, cy, 56, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#F6C15B";
    ctx.beginPath();
    ctx.arc(cx, cy, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#FFF8DC";
    ctx.beginPath();
    ctx.arc(cx, cy - 1, 3.5, 0, Math.PI * 2);
    ctx.fill();
  }

  return canvas;
}
