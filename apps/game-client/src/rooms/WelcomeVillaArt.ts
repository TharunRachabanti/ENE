import { ENE_CONSTANTS } from "@ene/shared-types";

/**
 * Generates an original, warm, golden-hour illustrated storybook villa exterior
 * canvas texture (1280×720) for the Welcome / Lobby backdrop.
 */
export function createWelcomeVillaCanvas(): HTMLCanvasElement {
  const W = ENE_CONSTANTS.WORLD_WIDTH;
  const H = ENE_CONSTANTS.WORLD_HEIGHT;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d")!;

  // Warm twilight-peach sky gradient
  const sky = ctx.createLinearGradient(0, 0, 0, H * 0.72);
  sky.addColorStop(0, "#4B3B6B");
  sky.addColorStop(0.32, "#875C7E");
  sky.addColorStop(0.62, "#D8896D");
  sky.addColorStop(1, "#F7C582");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);

  // Soft setting sun halo
  const sun = ctx.createRadialGradient(W * 0.5, H * 0.48, 24, W * 0.5, H * 0.48, 340);
  sun.addColorStop(0, "rgba(255, 242, 198, 0.85)");
  sun.addColorStop(0.35, "rgba(255, 204, 128, 0.35)");
  sun.addColorStop(1, "rgba(255, 180, 120, 0)");
  ctx.fillStyle = sun;
  ctx.fillRect(0, 0, W, H);

  // Subtle twinkling stars in upper sky
  ctx.fillStyle = "rgba(255, 248, 224, 0.72)";
  const stars = [
    [120, 74, 2.2],
    [240, 118, 1.8],
    [390, 62, 2.5],
    [870, 58, 2.2],
    [1010, 110, 1.9],
    [1140, 78, 2.6],
    [680, 48, 1.8],
    [540, 92, 1.5],
  ];
  for (const [sx, sy, r] of stars) {
    ctx.beginPath();
    ctx.arc(sx, sy, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Soft clouds
  drawCloud(ctx, 180, 165, 1.15);
  drawCloud(ctx, 1080, 148, 1.3);
  drawCloud(ctx, 410, 210, 0.85);

  // Rolling background hills
  ctx.fillStyle = "#5B646F";
  ctx.beginPath();
  ctx.moveTo(0, 520);
  ctx.quadraticCurveTo(280, 390, 620, 465);
  ctx.quadraticCurveTo(960, 365, W, 470);
  ctx.lineTo(W, H);
  ctx.lineTo(0, H);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = "#486B58";
  ctx.beginPath();
  ctx.moveTo(0, 560);
  ctx.quadraticCurveTo(330, 460, 640, 530);
  ctx.quadraticCurveTo(960, 455, W, 540);
  ctx.lineTo(W, H);
  ctx.lineTo(0, H);
  ctx.closePath();
  ctx.fill();

  // Courtyard lawn foreground
  const lawn = ctx.createLinearGradient(0, 510, 0, H);
  lawn.addColorStop(0, "#4E7F5B");
  lawn.addColorStop(1, "#2F5841");
  ctx.fillStyle = lawn;
  ctx.fillRect(0, 515, W, H - 515);

  // Stone path leading to the villa front doors
  ctx.fillStyle = "#CBB596";
  ctx.beginPath();
  ctx.moveTo(575, 532);
  ctx.lineTo(705, 532);
  ctx.lineTo(850, H);
  ctx.lineTo(430, H);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = "#9C8466";
  ctx.lineWidth = 3;
  for (let i = 0; i < 6; i++) {
    const t = i / 6;
    const py = 545 + t * 175;
    const spread = 68 + t * 120;
    ctx.beginPath();
    ctx.moveTo(W / 2 - spread, py);
    ctx.lineTo(W / 2 + spread, py);
    ctx.stroke();
  }

  // Villa main structure (warm cream storybook plaster)
  ctx.save();
  ctx.fillStyle = "#2E1E16";
  ctx.globalAlpha = 0.25;
  ctx.beginPath();
  ctx.ellipse(W / 2, 548, 355, 28, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Side wings
  drawVillaWall(ctx, 320, 355, 190, 185, "#F2DEC0");
  drawVillaWall(ctx, 770, 355, 190, 185, "#F2DEC0");

  // Center main hall
  drawVillaWall(ctx, 480, 265, 320, 275, "#FFF0D6");

  // Terracotta roofs
  drawRoof(ctx, 295, 358, 228, 62, "#C65A3D");
  drawRoof(ctx, 757, 358, 228, 62, "#C65A3D");
  drawRoof(ctx, 452, 270, 376, 86, "#D46545");

  // Chimney with soft curl of warm smoke
  ctx.fillStyle = "#B8533A";
  ctx.strokeStyle = "#3A261A";
  ctx.lineWidth = 3;
  ctx.fillRect(732, 188, 36, 56);
  ctx.strokeRect(732, 188, 36, 56);
  ctx.fillStyle = "rgba(255, 245, 230, 0.35)";
  ctx.beginPath();
  ctx.arc(756, 168, 13, 0, Math.PI * 2);
  ctx.arc(776, 146, 18, 0, Math.PI * 2);
  ctx.arc(798, 122, 14, 0, Math.PI * 2);
  ctx.fill();

  // Glowing arched windows
  drawArchedWindow(ctx, 526, 315, 58, 72);
  drawArchedWindow(ctx, 696, 315, 58, 72);
  drawArchedWindow(ctx, 610, 305, 60, 74);
  drawArchedWindow(ctx, 372, 405, 58, 70);
  drawArchedWindow(ctx, 850, 405, 58, 70);

  // Wooden arched double front doors with warm porch glow
  const porchGlow = ctx.createRadialGradient(W / 2, 495, 16, W / 2, 495, 135);
  porchGlow.addColorStop(0, "rgba(255, 212, 118, 0.55)");
  porchGlow.addColorStop(1, "rgba(255, 212, 118, 0)");
  ctx.fillStyle = porchGlow;
  ctx.beginPath();
  ctx.arc(W / 2, 495, 135, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#7D4827";
  ctx.strokeStyle = "#3A261A";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(592, 430, 96, 110, [48, 48, 4, 4]);
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(640, 430);
  ctx.lineTo(640, 540);
  ctx.stroke();

  ctx.fillStyle = "#F6C15B";
  ctx.beginPath();
  ctx.arc(627, 494, 4.5, 0, Math.PI * 2);
  ctx.arc(653, 494, 4.5, 0, Math.PI * 2);
  ctx.fill();

  // Hanging lantern glows beside doorway
  drawLantern(ctx, 566, 456);
  drawLantern(ctx, 714, 456);

  // Cozy cypress trees & flowering bushes framing the villa
  drawCypress(ctx, 195, 545, 1.15);
  drawCypress(ctx, 255, 550, 0.92);
  drawCypress(ctx, 1025, 550, 0.96);
  drawCypress(ctx, 1090, 545, 1.2);

  drawBush(ctx, 315, 546, "#3C7050");
  drawBush(ctx, 430, 552, "#46805B");
  drawBush(ctx, 845, 550, "#46805B");
  drawBush(ctx, 965, 546, "#3C7050");
  drawBush(ctx, 120, 625, "#335E45");
  drawBush(ctx, 1165, 625, "#335E45");

  // Warm garden string lights across courtyard foreground edges
  ctx.strokeStyle = "#3A261A";
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(0, 260);
  ctx.quadraticCurveTo(220, 325, 340, 360);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(W, 255);
  ctx.quadraticCurveTo(1060, 320, 945, 360);
  ctx.stroke();

  const bulbPoints = [
    [60, 280],
    [130, 302],
    [200, 322],
    [270, 340],
    [1220, 275],
    [1150, 297],
    [1080, 318],
    [1010, 338],
  ];
  for (const [bx, by] of bulbPoints) {
    const glow = ctx.createRadialGradient(bx, by, 2, bx, by, 22);
    glow.addColorStop(0, "rgba(255, 232, 152, 0.95)");
    glow.addColorStop(1, "rgba(255, 200, 100, 0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(bx, by, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#FFF7CC";
    ctx.beginPath();
    ctx.arc(bx, by, 4.5, 0, Math.PI * 2);
    ctx.fill();
  }

  return canvas;
}

function drawCloud(ctx: CanvasRenderingContext2D, x: number, y: number, s: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.fillStyle = "rgba(255, 229, 204, 0.32)";
  ctx.beginPath();
  ctx.arc(0, 0, 34, 0, Math.PI * 2);
  ctx.arc(34, -8, 28, 0, Math.PI * 2);
  ctx.arc(-34, 6, 24, 0, Math.PI * 2);
  ctx.arc(62, 8, 22, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawVillaWall(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  color: string
): void {
  ctx.fillStyle = color;
  ctx.strokeStyle = "#3A261A";
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 8);
  ctx.fill();
  ctx.stroke();

  // Warm base stone trim
  ctx.fillStyle = "#C9AF90";
  ctx.fillRect(x + 2, y + h - 22, w - 4, 20);
}

function drawRoof(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  color: string
): void {
  ctx.fillStyle = color;
  ctx.strokeStyle = "#3A261A";
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + w * 0.5, y - h);
  ctx.lineTo(x + w, y);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Subtle tile highlights
  ctx.strokeStyle = "rgba(255, 225, 195, 0.25)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x + w * 0.24, y - h * 0.45);
  ctx.lineTo(x + w * 0.76, y - h * 0.45);
  ctx.stroke();
}

function drawArchedWindow(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number
): void {
  const cx = x + w / 2;
  const glow = ctx.createRadialGradient(cx, y + h * 0.5, 6, cx, y + h * 0.5, w * 1.1);
  glow.addColorStop(0, "rgba(255, 214, 120, 0.45)");
  glow.addColorStop(1, "rgba(255, 214, 120, 0)");
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(cx, y + h * 0.5, w * 1.1, 0, Math.PI * 2);
  ctx.fill();

  const pane = ctx.createLinearGradient(0, y, 0, y + h);
  pane.addColorStop(0, "#FFE59C");
  pane.addColorStop(1, "#F5A64B");
  ctx.fillStyle = pane;
  ctx.strokeStyle = "#52321E";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, [w / 2, w / 2, 4, 4]);
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(cx, y);
  ctx.lineTo(cx, y + h);
  ctx.moveTo(x, y + h * 0.55);
  ctx.lineTo(x + w, y + h * 0.55);
  ctx.stroke();
}

function drawLantern(ctx: CanvasRenderingContext2D, x: number, y: number): void {
  const glow = ctx.createRadialGradient(x, y, 2, x, y, 34);
  glow.addColorStop(0, "rgba(255, 232, 148, 0.9)");
  glow.addColorStop(1, "rgba(255, 198, 92, 0)");
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(x, y, 34, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#3A261A";
  ctx.fillRect(x - 6, y - 9, 12, 4);
  ctx.fillStyle = "#FFE58F";
  ctx.strokeStyle = "#3A261A";
  ctx.lineWidth = 2;
  ctx.fillRect(x - 5, y - 5, 10, 12);
  ctx.strokeRect(x - 5, y - 5, 10, 12);
}

function drawCypress(ctx: CanvasRenderingContext2D, x: number, y: number, s: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.fillStyle = "#5F3E28";
  ctx.fillRect(-7, -30, 14, 34);
  ctx.fillStyle = "#2F5B47";
  ctx.strokeStyle = "#1E3A2D";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(0, -110, 34, 92, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "rgba(130, 190, 130, 0.18)";
  ctx.beginPath();
  ctx.ellipse(-9, -118, 12, 66, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawBush(ctx: CanvasRenderingContext2D, x: number, y: number, color: string): void {
  ctx.fillStyle = color;
  ctx.strokeStyle = "#244332";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(x - 28, y, 28, Math.PI, 0);
  ctx.arc(x + 2, y - 10, 36, Math.PI, 0);
  ctx.arc(x + 34, y, 26, Math.PI, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Tiny warm blossoms
  ctx.fillStyle = "#FFD1A9";
  ctx.beginPath();
  ctx.arc(x - 18, y - 14, 3.8, 0, Math.PI * 2);
  ctx.arc(x + 12, y - 22, 4.2, 0, Math.PI * 2);
  ctx.arc(x + 28, y - 10, 3.5, 0, Math.PI * 2);
  ctx.fill();
}
