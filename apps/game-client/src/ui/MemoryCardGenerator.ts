import { EPISODE_ENDINGS, EPISODE_ONE } from "@ene/mission-configs";
import type {
  AchievementAward,
  EndingChoice,
  PlayerSnapshot,
} from "@ene/shared-types";
import { drawCharacterOnCanvas } from "../characters/CharacterArt";

export interface MemoryCardData {
  players: PlayerSnapshot[];
  ending: EndingChoice;
  achievements: AchievementAward[];
  roomCode: string;
  cluesCount: number;
  dateText: string;
}

/**
 * Generates an original, illustrated 960×540 Group Memory Card PNG on HTML5
 * Canvas so friends can download and share their ENE session keepsake.
 */
export function generateMemoryCardDataUrl(data: MemoryCardData): string {
  const W = 960;
  const H = 540;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d")!;

  const endingInfo = EPISODE_ENDINGS[data.ending] ?? EPISODE_ENDINGS.open_tomorrow;

  // Warm espresso outer frame like a real film-roll contact sheet
  ctx.fillStyle = "#2E2018";
  ctx.fillRect(0, 0, W, H);

  // Film sprocket perforations along left & right edges
  ctx.fillStyle = "rgba(255, 244, 224, 0.2)";
  for (let sy = 26; sy < H - 20; sy += 46) {
    ctx.beginPath();
    ctx.roundRect(12, sy, 16, 24, 4);
    ctx.roundRect(W - 28, sy, 16, 24, 4);
    ctx.fill();
  }

  // Cream polaroid-style inner keepsake card
  ctx.fillStyle = "#FFF8EC";
  ctx.strokeStyle = "#D8C2A2";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(42, 26, W - 84, H - 52, 18);
  ctx.fill();
  ctx.stroke();

  // Header band
  ctx.fillStyle = "#2E2018";
  ctx.font = "700 36px Fredoka, Trebuchet MS, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("ENE  /  The Seventh Guest", W / 2, 82);

  ctx.fillStyle = "#7D4E2A";
  ctx.font = "700 15px Nunito, Segoe UI, sans-serif";
  ctx.fillText(
    `${endingInfo.headline.toUpperCase()}  •  ${data.dateText}${data.roomCode ? `  •  VILLA ${data.roomCode}` : ""}`,
    W / 2,
    112
  );

  // Group Portrait Stage
  const stageGrad = ctx.createLinearGradient(0, 134, 0, 342);
  stageGrad.addColorStop(0, "#F6E8CC");
  stageGrad.addColorStop(1, "#E7C99E");
  ctx.fillStyle = stageGrad;
  ctx.strokeStyle = "#B88454";
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.roundRect(74, 134, W - 148, 206, 14);
  ctx.fill();
  ctx.stroke();

  // Draw up to 6 friend characters standing together for their group photo!
  const roster = data.players.slice(0, 6);
  const count = Math.max(1, roster.length);
  const spacing = Math.min(126, (W - 220) / count);
  const startX = W / 2 - ((count - 1) * spacing) / 2;

  roster.forEach((p, i) => {
    const cx = startX + i * spacing;
    const cy = 304;
    ctx.save();
    ctx.translate(cx, cy);
    drawCharacterOnCanvas(ctx, {
      characterId: p.characterId,
      outfitId: p.outfitId,
      accessoryId: p.accessoryId,
      anim: i % 2 === 0 ? "wave" : "laugh",
      timeSec: 0.4 * i,
      facing: i < count / 2 ? "right" : "left",
      scale: 1.28,
    });
    ctx.restore();

    ctx.fillStyle = "#3A261A";
    ctx.font = "bold 15px Fredoka, Trebuchet MS, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(p.displayName, cx, 330);
  });

  // Achievements strip
  ctx.fillStyle = "#5A3820";
  ctx.font = "bold 16px Nunito, Segoe UI, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(
    `Missions Cleared: ${data.cluesCount}/3 Clues  •  "${EPISODE_ONE.tagline}"`,
    W / 2,
    378
  );

  const awards = data.achievements.slice(0, 6);
  const cols = 3;
  const cellW = 260;
  const originX = W / 2 - (cols * cellW) / 2 + cellW / 2;
  awards.forEach((a, i) => {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const ax = originX + col * cellW;
    const ay = 414 + row * 40;
    ctx.fillStyle = "#F5E8D3";
    ctx.strokeStyle = "rgba(142, 86, 44, 0.35)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(ax - 122, ay - 16, 244, 30, 14);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#3A261A";
    ctx.font = "bold 13px Nunito, Segoe UI, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(`${a.title} — ${a.winnerName}`, ax, ay + 4);
  });

  ctx.fillStyle = "#8E562C";
  ctx.font = "bold 12px Nunito, Segoe UI, sans-serif";
  ctx.fillText("ROLL 01  •  Next trip? Nobody cancels.", W / 2, H - 42);

  return canvas.toDataURL("image/png");
}
