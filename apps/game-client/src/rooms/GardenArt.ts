import { ENE_CONSTANTS } from "@ene/shared-types";

const INK = "#2F3D2A";

/**
 * Lush golden-twilight illustrated 1280×720 Villa Garden matching GARDEN_LAYOUT.
 * Includes winding stepping stones, lily fountain, courtyard bench, glowing blooms,
 * and wooden gazebo painter's easel nook.
 */
export function createGardenCanvas(): HTMLCanvasElement {
  const W = ENE_CONSTANTS.WORLD_WIDTH;
  const H = ENE_CONSTANTS.WORLD_HEIGHT;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d")!;

  // Rich soft garden grass backdrop
  const grass = ctx.createRadialGradient(W / 2, H / 2, 120, W / 2, H / 2, 760);
  grass.addColorStop(0, "#6BA36B");
  grass.addColorStop(1, "#3F6F49");
  ctx.fillStyle = grass;
  ctx.fillRect(0, 0, W, H);

  // Subtle villa exterior stone terrace wall at top
  ctx.fillStyle = "#F0DFC2";
  ctx.strokeStyle = "#3A261A";
  ctx.lineWidth = 5;
  ctx.fillRect(86, 40, W - 172, 158);
  ctx.strokeRect(86, 40, W - 172, 158);
  // Terracotta awning trim
  ctx.fillStyle = "#C95E42";
  ctx.fillRect(86, 174, W - 172, 24);
  // Warm arched windows looking in
  for (const wx of [260, 420, 810, 960]) {
    ctx.fillStyle = "#FFE59C";
    ctx.strokeStyle = "#5A3820";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(wx, 72, 78, 86, [39, 39, 4, 4]);
    ctx.fill();
    ctx.stroke();
  }

  // Arched garden doorway back into Living Room
  ctx.fillStyle = "#7D4827";
  ctx.strokeStyle = "#3A261A";
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.roundRect(592, 92, 96, 110, [48, 48, 4, 4]);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "rgba(58, 38, 26, 0.82)";
  ctx.beginPath();
  ctx.roundRect(598, 212, 84, 24, 12);
  ctx.fill();
  ctx.fillStyle = "#FFF4DA";
  ctx.font = "bold 10px Trebuchet MS, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("VILLA INSIDE", 640, 225);

  // Soft garden hedges framing edges
  for (let hx = 100; hx <= W - 100; hx += 95) {
    drawHedge(ctx, hx, H - 36, 54);
  }
  for (let hy = 240; hy <= H - 90; hy += 95) {
    drawHedge(ctx, 80, hy, 48);
    drawHedge(ctx, W - 80, hy, 48);
  }

  // Stepping stone loop paths around fountain
  ctx.fillStyle = "#DECBB0";
  ctx.strokeStyle = "#9C8466";
  ctx.lineWidth = 2.5;
  const stones = [
    [640, 265, 38, 20],
    [640, 315, 36, 18],
    [495, 365, 30, 18],
    [445, 420, 30, 18],
    [480, 515, 32, 18],
    [570, 555, 34, 18],
    [640, 560, 38, 20],
    [720, 555, 34, 18],
    [800, 515, 32, 18],
    [840, 425, 30, 18],
    [785, 365, 30, 18],
    [905, 405, 28, 16],
  ];
  for (const [sx, sy, rw, rh] of stones) {
    ctx.beginPath();
    ctx.ellipse(sx, sy, rw, rh, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Central stone lily fountain
  ctx.fillStyle = "rgba(30, 46, 28, 0.28)";
  ctx.beginPath();
  ctx.ellipse(640, 446, 98, 66, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#C7BFB0";
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.ellipse(640, 438, 92, 58, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#6BB9C9";
  ctx.beginPath();
  ctx.ellipse(640, 438, 76, 44, 0, 0, Math.PI * 2);
  ctx.fill();
  // Lily pads & soft lotus
  ctx.fillStyle = "#488D5E";
  ctx.beginPath();
  ctx.arc(602, 442, 12, 0.3, Math.PI * 2 - 0.3);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(676, 428, 10, 0.5, Math.PI * 2 - 0.5);
  ctx.fill();
  ctx.fillStyle = "#F4A4B4";
  ctx.beginPath();
  ctx.arc(602, 442, 5, 0, Math.PI * 2);
  ctx.fill();
  // Stone center spout
  ctx.fillStyle = "#DED7CA";
  ctx.beginPath();
  ctx.arc(640, 434, 16, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Courtyard wooden bench (left)
  ctx.fillStyle = "rgba(30, 46, 28, 0.26)";
  ctx.beginPath();
  ctx.roundRect(216, 404, 154, 58, 10);
  ctx.fill();
  ctx.fillStyle = "#A46B3E";
  ctx.strokeStyle = "#3A261A";
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.roundRect(210, 396, 154, 48, 8);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(210, 420);
  ctx.lineTo(364, 420);
  ctx.stroke();

  // Gazebo deck & painter's easel (right)
  ctx.fillStyle = "rgba(232, 204, 158, 0.65)";
  ctx.strokeStyle = "#7E512F";
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(1010, 412, 92, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // Wooden easel + playful mini canvas
  ctx.strokeStyle = "#5A3820";
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(988, 434);
  ctx.lineTo(1012, 366);
  ctx.lineTo(1038, 434);
  ctx.stroke();
  ctx.fillStyle = "#FFF8EC";
  ctx.strokeStyle = "#3A261A";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(982, 376, 60, 46, 4);
  ctx.fill();
  ctx.stroke();
  // Cute elephant doodle hint on canvas
  ctx.fillStyle = "#8C9CB5";
  ctx.beginPath();
  ctx.arc(1012, 400, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#DF6442";
  ctx.beginPath();
  ctx.arc(1024, 389, 8, Math.PI, 0);
  ctx.fill();

  // Glowing lantern flowerbeds (bottom-left & bottom-right)
  const bloomSpots = [
    [280, 568],
    [326, 586],
    [378, 564],
    [414, 594],
    [886, 570],
    [934, 592],
    [986, 566],
    [1028, 590],
  ];
  for (const [bx, by] of bloomSpots) {
    const glow = ctx.createRadialGradient(bx, by, 2, bx, by, 26);
    glow.addColorStop(0, "rgba(255, 232, 148, 0.72)");
    glow.addColorStop(1, "rgba(255, 200, 96, 0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(bx, by, 26, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#FFF0A8";
    ctx.strokeStyle = "#3A261A";
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(bx, by, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Overhead warm string-light party festoons draping across the courtyard
  drawStringLights(ctx, 130, 196, 600, 212, 9);
  drawStringLights(ctx, 680, 212, 1150, 196, 9);
  drawStringLights(ctx, 140, 290, 1080, 324, 14);

  // Subtle natural gravel texture speckles around pathways
  for (let i = 0; i < 160; i++) {
    const gx = 160 + ((i * 197) % (W - 320));
    const gy = 250 + ((i * 83) % (H - 320));
    ctx.fillStyle = i % 2 === 0 ? "rgba(240, 224, 196, 0.22)" : "rgba(42, 32, 22, 0.16)";
    ctx.beginPath();
    ctx.arc(gx, gy, (i % 3) + 1, 0, Math.PI * 2);
    ctx.fill();
  }

  return canvas;
}

function drawStringLights(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  bulbs: number
): void {
  const mx = (x1 + x2) / 2;
  const sagY = Math.max(y1, y2) + 46;

  // Delicate dark cable
  ctx.save();
  ctx.strokeStyle = "rgba(46, 32, 24, 0.55)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.quadraticCurveTo(mx, sagY, x2, y2);
  ctx.stroke();

  // Warm glowing Edison bulbs spaced along quadratic bezier
  for (let i = 1; i <= bulbs; i++) {
    const t = i / (bulbs + 1);
    const inv = 1 - t;
    const bx = inv * inv * x1 + 2 * inv * t * mx + t * t * x2;
    const by = inv * inv * y1 + 2 * inv * t * sagY + t * t * y2 + 3;

    const halo = ctx.createRadialGradient(bx, by, 1, bx, by, 17);
    halo.addColorStop(0, "rgba(255, 224, 128, 0.65)");
    halo.addColorStop(1, "rgba(255, 192, 82, 0)");
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(bx, by, 17, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = i % 2 === 0 ? "#FFF4C4" : "#FFD57A";
    ctx.strokeStyle = "rgba(58, 38, 26, 0.5)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(bx, by, 4.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

function drawHedge(ctx: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  ctx.fillStyle = "#346240";
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "rgba(130, 190, 120, 0.16)";
  ctx.beginPath();
  ctx.arc(x - r * 0.25, y - r * 0.25, r * 0.45, 0, Math.PI * 2);
  ctx.fill();
}
