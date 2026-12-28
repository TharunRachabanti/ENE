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

  // Warm golden-twilight illustrated frame
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, "#3D315B");
  bg.addColorStop(0.5, "#6E4B6C");
  bg.addColorStop(1, "#C97D5B");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Subtle decorative stars
  ctx.fillStyle = "rgba(255, 240, 190, 0.55)";
  for (let i = 0; i < 24; i++) {
    const sx = ((i * 137) % (W - 60)) + 30;
    const sy = ((i * 59) % 140) + 18;
    ctx.beginPath();
    ctx.arc(sx, sy, (i % 3) + 1.4, 0, Math.PI * 2);
    ctx.fill();
  }

  // Cream polaroid-style inner keepsake card
  ctx.fillStyle = "#FFF8EC";
  ctx.strokeStyle = "#F6C15B";
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.roundRect(38, 34, W - 76, H - 68, 28);
  ctx.fill();
  ctx.stroke();

  // Header band
  ctx.fillStyle = "#3A261A";
  ctx.font = "bold 40px Fredoka, Trebuchet MS, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("ENE · The Seventh Guest", W / 2, 92);

  ctx.fillStyle = "#8E562C";
  ctx.font = "bold 18px Nunito, Segoe UI, sans-serif";
  ctx.fillText(
    `${endingInfo.icon} Ending: ${endingInfo.headline}  •  ${data.dateText}${data.roomCode ? `  •  Villa ${data.roomCode}` : ""}`,
    W / 2,
    124
  );

  // Group Portrait Stage
  const stageGrad = ctx.createLinearGradient(0, 148, 0, 346);
  stageGrad.addColorStop(0, "#F5E2C0");
  stageGrad.addColorStop(1, "#E8C391");
  ctx.fillStyle = stageGrad;
  ctx.strokeStyle = "#B88454";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(74, 148, W - 148, 198, 20);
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
    ctx.fillText(`${a.symbol} ${a.title} — ${a.winnerName}`, ax, ay + 4);
  });

  ctx.fillStyle = "#8E562C";
  ctx.font = "bold 12px Nunito, Segoe UI, sans-serif";
  ctx.fillText("Reserved: The Seventh Chair for your next ENE adventure.", W / 2, H - 46);

  return canvas.toDataURL("image/png");
}
