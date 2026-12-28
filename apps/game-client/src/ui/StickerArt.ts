import { STICKER_BY_ID, type StickerId } from "@ene/shared-types";

const INK = "#2E2018";
const dataUrlCache = new Map<StickerId, string>();
const customImageCache = new Map<StickerId, HTMLImageElement | null>();
const customProbeStarted = new Set<StickerId>();

/** Probes `/assets/stickers/<id>.png` once lazily and caches if available. */
function probeCustomSticker(id: StickerId): void {
  if (customProbeStarted.has(id) || typeof window === "undefined") return;
  customProbeStarted.add(id);

  const src = `/assets/stickers/${id}.png`;
  fetch(src, { method: "HEAD" })
    .then((res) => {
      const ct = res.headers.get("content-type") ?? "";
      if (!res.ok || ct.includes("text/html")) {
        customImageCache.set(id, null);
        return;
      }
      const img = new Image();
      img.onload = () => {
        customImageCache.set(id, img);
        dataUrlCache.delete(id);
      };
      img.onerror = () => customImageCache.set(id, null);
      img.src = src;
    })
    .catch(() => {
      customImageCache.set(id, null);
    });
}

/**
 * Draws a crisp, expressive die-cut reaction sticker (thick white sticker outline,
 * hand-crafted illustrated mood face OR Charminar sunset skyline, plus bold
 * hand-lettered caption pill underneath). Uses drop-in custom PNG if present.
 */
export function drawStickerCanvas(stickerId: StickerId, size = 148): HTMLCanvasElement {
  probeCustomSticker(stickerId);
  const def = STICKER_BY_ID[stickerId];
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;

  const s = size / 148;
  ctx.save();
  ctx.translate(size / 2, size / 2 - 4 * s);
  ctx.rotate((def.tiltDeg * Math.PI) / 180);

  // Soft sticker drop shadow
  ctx.save();
  ctx.shadowColor = "rgba(32, 18, 10, 0.34)";
  ctx.shadowBlur = 10 * s;
  ctx.shadowOffsetY = 4 * s;
  ctx.fillStyle = "#FFFFFF";
  ctx.beginPath();
  ctx.arc(0, -10 * s, 46 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Inner mood backdrop
  ctx.fillStyle = def.bgColor;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.6 * s;
  ctx.beginPath();
  ctx.arc(0, -10 * s, 39 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  const customImg = customImageCache.get(stickerId);
  if (customImg) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(0, -10 * s, 37 * s, 0, Math.PI * 2);
    ctx.clip();
    ctx.drawImage(customImg, -38 * s, -48 * s, 76 * s, 76 * s);
    ctx.restore();
  } else {
    ctx.save();
    ctx.translate(0, -10 * s);
    ctx.scale(s, s);
    drawMoodArt(ctx, stickerId, def.accentColor);
    ctx.restore();
  }

  // Bold die-cut caption pill underneath
  ctx.font = `800 ${Math.round(10.5 * s)}px Fredoka, Trebuchet MS, sans-serif`;
  const shortCaption =
    def.caption.length > 21 ? def.caption.slice(0, 19) + "…" : def.caption;
  const tw = ctx.measureText(shortCaption).width;
  const pw = Math.min(size - 12 * s, tw + 18 * s);
  const ph = 22 * s;
  const py = 27 * s;

  // White die-cut border around caption pill
  ctx.fillStyle = "#FFFFFF";
  ctx.beginPath();
  ctx.roundRect(-pw / 2 - 4 * s, py - 4 * s, pw + 8 * s, ph + 8 * s, 999);
  ctx.fill();

  ctx.fillStyle = def.accentColor;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2 * s;
  ctx.beginPath();
  ctx.roundRect(-pw / 2, py, pw, ph, 999);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = "#FFFDF8";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(shortCaption, 0, py + ph / 2 + 0.5 * s);

  ctx.restore();
  return canvas;
}

export function getStickerDataUrl(stickerId: StickerId): string {
  const cached = dataUrlCache.get(stickerId);
  if (cached) return cached;
  const url = drawStickerCanvas(stickerId, 132).toDataURL("image/png");
  dataUrlCache.set(stickerId, url);
  return url;
}

function drawMoodArt(ctx: CanvasRenderingContext2D, id: StickerId, accent: string): void {
  // Special iconic Charminar skyline sunset for Hyderabad Feel!
  if (id === "hyderabad_feel") {
    const sky = ctx.createLinearGradient(0, -34, 0, 34);
    sky.addColorStop(0, "#E06D3B");
    sky.addColorStop(0.65, "#F6B75B");
    sky.addColorStop(1, "#FFE4A6");
    ctx.fillStyle = sky;
    ctx.beginPath();
    ctx.arc(0, 0, 37, 0, Math.PI * 2);
    ctx.fill();
    // Sun
    ctx.fillStyle = "#FFF4D2";
    ctx.beginPath();
    ctx.arc(0, -4, 15, 0, Math.PI * 2);
    ctx.fill();
    // Charminar silhouette
    ctx.fillStyle = "#3A221A";
    ctx.fillRect(-19, 8, 38, 22);
    // Four minarets
    for (const mx of [-20, -9, 5, 16]) {
      ctx.fillRect(mx, -14, 5, 34);
      ctx.beginPath();
      ctx.arc(mx + 2.5, -15, 3.6, Math.PI, 0);
      ctx.fill();
    }
    // Central grand arch
    ctx.fillStyle = "#F6B75B";
    ctx.beginPath();
    ctx.roundRect(-7, 14, 14, 16, [7, 7, 0, 0]);
    ctx.fill();
    return;
  }

  // Expressive warm cartoon face base for the other 11 stickers
  ctx.fillStyle = "#F8D2B0";
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.arc(0, 1, 22, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Stylish messy buddy-trip hair tuft
  ctx.fillStyle = "#3A261A";
  ctx.beginPath();
  ctx.arc(-4, -15, 16, Math.PI * 1.05, Math.PI * 1.98);
  ctx.arc(9, -12, 10, Math.PI * 1.1, Math.PI * 2.1);
  ctx.closePath();
  ctx.fill();

  // Rosy cheeks
  ctx.fillStyle = "rgba(223, 100, 66, 0.3)";
  ctx.beginPath();
  ctx.ellipse(-12, 7, 4.5, 2.5, 0, 0, Math.PI * 2);
  ctx.ellipse(12, 7, 4.5, 2.5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Mood-specific eyes, brows, mouth & props
  ctx.strokeStyle = INK;
  ctx.fillStyle = INK;
  ctx.lineWidth = 2.4;

  switch (id) {
    case "cool_ra":
      // Retro Goa sunglasses!
      ctx.fillStyle = "#221C29";
      ctx.beginPath();
      ctx.roundRect(-16, -6, 13, 9, 3);
      ctx.roundRect(3, -6, 13, 9, 3);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-3, -2);
      ctx.lineTo(3, -2);
      ctx.stroke();
      // Smirk
      ctx.beginPath();
      ctx.arc(2, 9, 7, 0.15, Math.PI * 0.72);
      ctx.stroke();
      break;

    case "navvu_osthundi":
      // Laughing hard with joyful tears
      ctx.beginPath();
      ctx.arc(-8, -2, 4.5, Math.PI * 1.1, Math.PI * 1.9);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(8, -2, 4.5, Math.PI * 1.1, Math.PI * 1.9);
      ctx.stroke();
      ctx.fillStyle = "#B84942";
      ctx.beginPath();
      ctx.arc(0, 6, 9, 0, Math.PI);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#69C7F5";
      ctx.beginPath();
      ctx.ellipse(-15, 3, 2.6, 4.5, 0.3, 0, Math.PI * 2);
      ctx.ellipse(15, 3, 2.6, 4.5, -0.3, 0, Math.PI * 2);
      ctx.fill();
      break;

    case "ayyoo":
      // Dramatic hands-on-cheeks despair
      ctx.beginPath();
      ctx.moveTo(-13, -7);
      ctx.lineTo(-4, -3);
      ctx.moveTo(13, -7);
      ctx.lineTo(4, -3);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(-8, 1, 2.6, 0, Math.PI * 2);
      ctx.arc(8, 1, 2.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#B84942";
      ctx.beginPath();
      ctx.ellipse(0, 12, 5.5, 6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;

    case "hello_cheppandi":
      // Vintage phone handset at ear
      ctx.fillStyle = "#C84B47";
      ctx.beginPath();
      ctx.roundRect(14, -10, 9, 26, 4.5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = INK;
      ctx.beginPath();
      ctx.arc(-7, -1, 2.8, 0, Math.PI * 2);
      ctx.arc(7, -1, 2.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(0, 8, 5, 0.1, Math.PI * 0.9);
      ctx.stroke();
      break;

    case "serious_ga":
      // Intense narrowed director stare
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-14, -7);
      ctx.lineTo(-4, -4);
      ctx.moveTo(14, -7);
      ctx.lineTo(4, -4);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(-8, 0, 2.4, 0, Math.PI * 2);
      ctx.arc(8, 0, 2.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-7, 11);
      ctx.lineTo(7, 11);
      ctx.stroke();
      break;

    case "em_chestunnam":
      // Confused looking-up + question mark
      ctx.beginPath();
      ctx.arc(-8, -3, 3.2, 0, Math.PI * 2);
      ctx.arc(8, -3, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-5, 11);
      ctx.quadraticCurveTo(0, 8, 5, 12);
      ctx.stroke();
      ctx.fillStyle = accent;
      ctx.font = "bold 20px Fredoka, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("?", 24, -14);
      break;

    case "good_vibes":
    case "life_moments":
      // Warm beaming smile + little star sparkle
      ctx.beginPath();
      ctx.arc(-8, -2, 3.8, Math.PI * 1.1, Math.PI * 1.9);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(8, -2, 3.8, Math.PI * 1.1, Math.PI * 1.9);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 6, 8, 0.1, Math.PI * 0.9);
      ctx.stroke();
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.arc(-24, -14, 4, 0, Math.PI * 2);
      ctx.arc(24, -12, 3.5, 0, Math.PI * 2);
      ctx.fill();
      break;

    case "chill_ra":
      // Closed relaxed eyes + easy smile
      ctx.beginPath();
      ctx.arc(-8, -1, 4, 0.15, Math.PI * 0.85);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(8, -1, 4, 0.15, Math.PI * 0.85);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 8, 6, 0.1, Math.PI * 0.9);
      ctx.stroke();
      break;

    case "malli_kaluddam":
      // Warm waving goodbye
      ctx.beginPath();
      ctx.arc(-7, -2, 2.8, 0, Math.PI * 2);
      ctx.arc(7, -2, 2.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(0, 8, 6.5, 0.1, Math.PI * 0.9);
      ctx.stroke();
      ctx.fillStyle = "#F8D2B0";
      ctx.beginPath();
      ctx.ellipse(24, -4, 6, 9, 0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;

    case "evaru_nuvvu":
    default:
      // Raised eyebrow curious look
      ctx.beginPath();
      ctx.moveTo(-13, -8);
      ctx.lineTo(-4, -9);
      ctx.moveTo(4, -5);
      ctx.lineTo(13, -7);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(-8, 0, 2.8, 0, Math.PI * 2);
      ctx.arc(8, 0, 3.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(0, 10, 4.5, 0, Math.PI * 2);
      ctx.stroke();
      break;
  }
}
