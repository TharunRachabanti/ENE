/**
 * Renders the cozy illustrated Bedroom photograph (original vs altered) onto a
 * crisp 520×300 Canvas2D frame for "The Photograph That Never Happened".
 */
export function drawBedroomPhotograph(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  variantId: string,
  altered: boolean
): void {
  const sx = width / 100;
  const sy = height / 100;
  const INK = "#3A261A";

  ctx.clearRect(0, 0, width, height);

  // Wall & floor background
  ctx.fillStyle = "#EADAF0";
  ctx.fillRect(0, 0, width, height * 0.56);
  ctx.fillStyle = "#C39467";
  ctx.fillRect(0, height * 0.56, width, height * 0.44);
  ctx.fillStyle = "#9C785A";
  ctx.fillRect(0, height * 0.54, width, height * 0.04);

  // Cozy rug
  ctx.fillStyle = "#DDEBD8";
  ctx.strokeStyle = "#6B8F71";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(22 * sx, 70 * sy, 56 * sx, 22 * sy, 12);
  ctx.fill();
  ctx.stroke();

  // Bed frame
  ctx.fillStyle = "#7B4A2A";
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.roundRect(29 * sx, 38 * sy, 42 * sx, 28 * sy, 8);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#FFF8EC";
  ctx.fillRect(31 * sx, 43 * sy, 38 * sx, 20 * sy);
  // Quilt
  ctx.fillStyle = "#DF6F52";
  ctx.fillRect(31 * sx, 51 * sy, 38 * sx, 13 * sy);
  // Pillows
  ctx.fillStyle = "#F7E6D5";
  ctx.beginPath();
  ctx.roundRect(33 * sx, 41 * sy, 14 * sx, 10 * sy, 5);
  ctx.roundRect(53 * sx, 41 * sy, 14 * sx, 10 * sy, 5);
  ctx.fill();
  ctx.stroke();

  // Side table (left)
  ctx.fillStyle = "#8C5A34";
  ctx.fillRect(11 * sx, 45 * sy, 14 * sx, 16 * sy);
  ctx.strokeRect(11 * sx, 45 * sy, 14 * sx, 16 * sy);

  // Dresser (right)
  ctx.fillStyle = "#8C5A34";
  ctx.fillRect(75 * sx, 58 * sy, 16 * sx, 20 * sy);
  ctx.strokeRect(75 * sx, 58 * sy, 16 * sx, 20 * sy);

  // Armchair (bottom-left)
  ctx.fillStyle = "#E9B44C";
  ctx.beginPath();
  ctx.roundRect(16 * sx, 68 * sy, 16 * sx, 14 * sy, 6);
  ctx.fill();
  ctx.stroke();

  // Gallery frame (upper-right)
  const frameIsAltered = variantId === "shifted_suitcases" && altered;
  ctx.fillStyle = "#6E4326";
  ctx.fillRect(72 * sx, 14 * sy, 14 * sx, 20 * sy);
  ctx.strokeRect(72 * sx, 14 * sy, 14 * sx, 20 * sy);
  ctx.fillStyle = frameIsAltered ? "#48375E" : "#89C9B8";
  ctx.fillRect(74 * sx, 17 * sy, 10 * sx, 14 * sy);

  // Bedside lamp (upper-left) — Variant 1 changes color!
  const lampChanged = variantId === "midnight_tea_party" && altered;
  ctx.fillStyle = lampChanged ? "#5DA9E9" : "#F6C15B";
  ctx.beginPath();
  ctx.moveTo(13 * sx, 38 * sy);
  ctx.lineTo(16 * sx, 26 * sy);
  ctx.lineTo(20 * sx, 26 * sy);
  ctx.lineTo(23 * sx, 38 * sy);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#3A261A";
  ctx.fillRect(17 * sx, 38 * sy, 2 * sx, 7 * sy);

  if (variantId === "midnight_tea_party") {
    // Wall clock (disappears when altered!)
    if (!altered) {
      ctx.fillStyle = "#FFF8EC";
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(50 * sx, 22 * sy, 7.5 * sx * 0.62, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(50 * sx, 22 * sy);
      ctx.lineTo(50 * sx, 16 * sy);
      ctx.moveTo(50 * sx, 22 * sy);
      ctx.lineTo(53.5 * sx, 23 * sy);
      ctx.stroke();
    }

    // Teddy bear (shifts to right when altered!)
    const teddyX = altered ? 61 * sx : 42 * sx;
    ctx.fillStyle = "#A46B3E";
    ctx.beginPath();
    ctx.arc(teddyX, 55 * sy, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(teddyX - 9, 45 * sy, 5, 0, Math.PI * 2);
    ctx.arc(teddyX + 9, 45 * sy, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Teacup on dresser (vanishes when altered!)
    if (!altered) {
      ctx.fillStyle = "#FFF8EC";
      ctx.beginPath();
      ctx.roundRect(79.5 * sx, 52 * sy, 14, 12, 4);
      ctx.fill();
      ctx.stroke();
    }
  } else {
    // Variant 2: Shifted Keepsakes
    // Explorer hat on armchair (vanishes!)
    if (!altered) {
      ctx.fillStyle = "#DF6442";
      ctx.beginPath();
      ctx.ellipse(24 * sx, 71 * sy, 18, 7, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(24 * sx, 68 * sy, 9, Math.PI, 0);
      ctx.fill();
      ctx.stroke();
    }

    // Mystery book on bed (swaps color/symbol!)
    ctx.fillStyle = altered ? "#E9C46A" : "#5E5496";
    ctx.beginPath();
    ctx.roundRect(58 * sx, 52 * sy, 22, 16, 3);
    ctx.fill();
    ctx.stroke();

    // Cozy slippers on rug (vanish!)
    if (!altered) {
      ctx.fillStyle = "#DF6D7B";
      ctx.beginPath();
      ctx.ellipse(48 * sx, 84 * sy, 12, 6, -0.1, 0, Math.PI * 2);
      ctx.ellipse(55 * sx, 84 * sy, 12, 6, 0.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  }
}
