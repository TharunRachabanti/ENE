import { ENE_CONSTANTS } from "@ene/shared-types";

const INK = "#3A261A";

/**
 * Cozy illustrated 1280×720 top-down 3/4 Villa Bedroom matching BEDROOM_LAYOUT.
 * Includes quilted bed, tall wardrobe, locked-drawer dresser, bedside lamp table,
 * memory photo wall, and soft sage/lavender rug.
 */
export function createBedroomCanvas(): HTMLCanvasElement {
  const W = ENE_CONSTANTS.WORLD_WIDTH;
  const H = ENE_CONSTANTS.WORLD_HEIGHT;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d")!;

  ctx.fillStyle = "#2E2019";
  ctx.fillRect(0, 0, W, H);

  // Soft warm lavender-cream wall
  const wallGrad = ctx.createLinearGradient(0, 44, 0, 198);
  wallGrad.addColorStop(0, "#F3E9F5");
  wallGrad.addColorStop(1, "#E5D3E8");
  ctx.fillStyle = wallGrad;
  ctx.fillRect(86, 44, W - 172, 154);

  // Warm walnut wainscoting
  ctx.fillStyle = "#C7A78B";
  ctx.fillRect(86, 146, W - 172, 52);
  ctx.fillStyle = "#9C7B60";
  ctx.fillRect(86, 142, W - 172, 6);

  // Memory Photo Wall gallery (left wall)
  const frames = [
    [164, 78, 52, 46, "#DF6442"],
    [228, 70, 62, 54, "#3C8C88"],
    [302, 82, 46, 42, "#E9A949"],
  ] as const;
  for (const [fx, fy, fw, fh, accent] of frames) {
    ctx.fillStyle = "#6E4326";
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.6;
    ctx.fillRect(fx, fy, fw, fh);
    ctx.strokeRect(fx, fy, fw, fh);
    ctx.fillStyle = "#FFF8EC";
    ctx.fillRect(fx + 5, fy + 5, fw - 10, fh - 10);
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.arc(fx + fw / 2, fy + fh / 2, 10, 0, Math.PI * 2);
    ctx.fill();
  }

  // Starry twilight window right of bed
  ctx.fillStyle = "#483E6B";
  ctx.strokeStyle = "#6E4326";
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.roundRect(780, 64, 118, 78, [59, 59, 4, 4]);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#FFE79E";
  ctx.beginPath();
  ctx.arc(820, 92, 12, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#483E6B";
  ctx.beginPath();
  ctx.arc(826, 89, 10, 0, Math.PI * 2);
  ctx.fill();

  // Hyderabad Charminar sunset framed print (right of window)
  drawCharminarSunsetFrame(ctx, 938, 62, 92, 74);

  // Warm walnut wood plank floor
  const floorX = 86;
  const floorY = 196;
  const floorW = W - 172;
  const floorH = H - 240;
  ctx.save();
  ctx.beginPath();
  ctx.rect(floorX, floorY, floorW, floorH);
  ctx.clip();

  const floorGrad = ctx.createLinearGradient(0, floorY, 0, floorY + floorH);
  floorGrad.addColorStop(0, "#BF9164");
  floorGrad.addColorStop(1, "#A6764C");
  ctx.fillStyle = floorGrad;
  ctx.fillRect(floorX, floorY, floorW, floorH);

  for (let row = 0; row * 34 < floorH + 34; row++) {
    const py = floorY + row * 34;
    ctx.strokeStyle = "rgba(74, 44, 22, 0.2)";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(floorX, py);
    ctx.lineTo(floorX + floorW, py);
    ctx.stroke();
  }

  // Soft plush sage-and-cream rug
  ctx.fillStyle = "rgba(48, 28, 16, 0.16)";
  ctx.beginPath();
  ctx.roundRect(384, 384, 456, 200, 26);
  ctx.fill();
  ctx.fillStyle = "#DCEAD8";
  ctx.strokeStyle = "#6B8F71";
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.roundRect(378, 378, 456, 200, 24);
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = "#E7B98A";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(398, 398, 416, 160, 14);
  ctx.stroke();
  ctx.restore();

  // Perimeter frame
  ctx.strokeStyle = "#4A2F1F";
  ctx.lineWidth = 16;
  ctx.strokeRect(86, 44, W - 172, H - 88);
  ctx.strokeStyle = "#8C5A34";
  ctx.lineWidth = 4;
  ctx.strokeRect(94, 52, W - 188, H - 104);

  // Left door back to Living Room
  ctx.fillStyle = "#E6CAA4";
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4;
  ctx.fillRect(76, 392, 34, 108);
  ctx.strokeRect(76, 392, 34, 108);
  ctx.fillStyle = "rgba(58, 38, 26, 0.78)";
  ctx.beginPath();
  ctx.roundRect(96, 434, 72, 24, 12);
  ctx.fill();
  ctx.fillStyle = "#FFF4DA";
  ctx.font = "bold 10px Trebuchet MS, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("LIVING", 132, 447);

  // Bedside lamp table
  ctx.fillStyle = "#8C5A34";
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(394, 204, 62, 58, 10);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#FCE39D";
  ctx.beginPath();
  ctx.arc(425, 232, 16, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Cozy double bed
  ctx.fillStyle = "rgba(44, 24, 12, 0.25)";
  ctx.beginPath();
  ctx.roundRect(474, 200, 280, 174, 18);
  ctx.fill();
  // Headboard
  ctx.fillStyle = "#6F4326";
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(468, 178, 280, 38, 14);
  ctx.fill();
  ctx.stroke();
  // Mattress sheet
  ctx.fillStyle = "#FFF8EC";
  ctx.beginPath();
  ctx.roundRect(472, 206, 272, 154, 14);
  ctx.fill();
  ctx.stroke();
  // Pillows
  ctx.fillStyle = "#F7E6D5";
  ctx.beginPath();
  ctx.roundRect(496, 218, 98, 44, 14);
  ctx.roundRect(622, 218, 98, 44, 14);
  ctx.fill();
  ctx.stroke();
  // Warm quilted terracotta blanket
  ctx.fillStyle = "#DF6F52";
  ctx.beginPath();
  ctx.roundRect(472, 274, 272, 86, [0, 0, 14, 14]);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#F6C15B";
  ctx.fillRect(474, 274, 268, 14);

  // Tall wooden wardrobe (upper-right)
  ctx.fillStyle = "#7D4C2B";
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(966, 146, 184, 134, 10);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(1058, 152);
  ctx.lineTo(1058, 274);
  ctx.stroke();
  ctx.fillStyle = "#F6C15B";
  ctx.beginPath();
  ctx.arc(1042, 224, 5, 0, Math.PI * 2);
  ctx.arc(1074, 224, 5, 0, Math.PI * 2);
  ctx.fill();

  // Vanity dresser with locked crescent keyhole drawer (lower-right)
  ctx.fillStyle = "rgba(44, 24, 12, 0.24)";
  ctx.beginPath();
  ctx.roundRect(950, 524, 202, 84, 12);
  ctx.fill();
  ctx.fillStyle = "#915B36";
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.roundRect(944, 516, 202, 84, 10);
  ctx.fill();
  ctx.stroke();
  // Mirror reflection strip
  ctx.fillStyle = "#C9E0EB";
  ctx.beginPath();
  ctx.roundRect(974, 528, 142, 28, 8);
  ctx.fill();
  ctx.stroke();
  // Silver crescent keyhole indicator
  ctx.fillStyle = "#E9F1F7";
  ctx.beginPath();
  ctx.arc(1045, 580, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Crumpled storyboard sheets & half-packed Goa duffel near bed
  ctx.fillStyle = "#FAF0DC";
  ctx.strokeStyle = "rgba(58, 38, 26, 0.45)";
  ctx.lineWidth = 1.4;
  ctx.save();
  ctx.translate(316, 488);
  ctx.rotate(0.28);
  ctx.fillRect(-14, -10, 28, 20);
  ctx.strokeRect(-14, -10, 28, 20);
  ctx.restore();
  ctx.fillStyle = "#627358";
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.roundRect(216, 496, 56, 26, 10);
  ctx.fill();
  ctx.stroke();

  // Subtle floor-wall ambient occlusion
  const ao = ctx.createLinearGradient(0, 196, 0, 232);
  ao.addColorStop(0, "rgba(28, 16, 10, 0.28)");
  ao.addColorStop(1, "rgba(28, 16, 10, 0)");
  ctx.fillStyle = ao;
  ctx.fillRect(86, 196, W - 172, 36);

  return canvas;
}

function drawCharminarSunsetFrame(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number
): void {
  ctx.fillStyle = "#5D3922";
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.6;
  ctx.fillRect(x, y, w, h);
  ctx.strokeRect(x, y, w, h);

  // Golden Hyderabad sunset gradient
  const sky = ctx.createLinearGradient(0, y + 5, 0, y + h - 5);
  sky.addColorStop(0, "#CC5B38");
  sky.addColorStop(0.55, "#F4AD54");
  sky.addColorStop(1, "#FFE4A3");
  ctx.fillStyle = sky;
  ctx.fillRect(x + 5, y + 5, w - 10, h - 10);

  // Low sun halo
  ctx.fillStyle = "#FFF5D6";
  ctx.beginPath();
  ctx.arc(x + w / 2, y + h * 0.62, 18, Math.PI, 0);
  ctx.fill();

  // Charminar silhouette
  const cx = x + w / 2;
  const baseY = y + h - 7;
  ctx.fillStyle = "#4A271D";
  // Ground line
  ctx.fillRect(x + 5, baseY - 2, w - 10, 4);
  // Central block & arch cutout
  ctx.fillRect(cx - 16, baseY - 24, 32, 22);
  ctx.fillStyle = "#F4AD54";
  ctx.beginPath();
  ctx.arc(cx, baseY - 12, 6, Math.PI, 0);
  ctx.lineTo(cx + 6, baseY - 2);
  ctx.lineTo(cx - 6, baseY - 2);
  ctx.closePath();
  ctx.fill();

  // Four slender minarets (front two prominent, rear two framed slightly inner)
  ctx.fillStyle = "#4A271D";
  for (const mx of [cx - 21, cx - 12, cx + 10, cx + 18]) {
    const outer = mx === cx - 21 || mx === cx + 18;
    const mh = outer ? 42 : 36;
    ctx.fillRect(mx, baseY - mh, 4, mh);
    ctx.beginPath();
    ctx.arc(mx + 2, baseY - mh - 1, 3.2, 0, Math.PI * 2);
    ctx.fill();
  }
}
