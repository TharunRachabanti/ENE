import {
  CROSS_TEAM_INTEL,
  EPISODE_ENDINGS,
  EPISODE_INTRO_SLIDES,
  FINALE_EMPTY_CHEST_MESSAGE,
  SIX_KEY_SYMBOLS,
} from "@ene/mission-configs";
import type {
  EndingChoice,
  FinaleStateSnapshot,
  KeySymbol,
  PlayerSnapshot,
} from "@ene/shared-types";
import type { RelayClueItem } from "../network/VillaNetworkClient";
import { generateMemoryCardDataUrl } from "./MemoryCardGenerator";

export interface StoryOverlayCallbacks {
  onSkipIntro: () => void;
  onStartSixKeys: () => void;
  onSelectKey: (stationIndex: number, symbol: KeySymbol) => void;
  onVote: (choice: EndingChoice) => void;
  onPlayAgain: () => void;
  onReturnLobby: () => void;
  onCloseJournal: () => void;
  onReplayIntro: () => void;
  onOpenFeedback?: () => void;
  onTriggerSurpriseTest?: () => void;
}

export function renderIntroOverlay(
  slideIndex: number,
  onNext: () => void,
  onSkip: () => void
): HTMLElement {
  const slide = EPISODE_INTRO_SLIDES[Math.min(slideIndex, EPISODE_INTRO_SLIDES.length - 1)];
  const isLast = slideIndex >= EPISODE_INTRO_SLIDES.length - 1;
  const bd = document.createElement("div");
  bd.className = "ene-modal-backdrop";
  bd.innerHTML = `
    <div class="ene-card interactive" style="text-align:center; max-width:540px;">
      <div class="ene-label" style="color:var(--ene-coral);">Episode 1 · The Seventh Guest</div>
      <div style="font-size:3.6rem; margin:10px 0;">${slide.icon}</div>
      <h2 class="ene-card-title" style="margin-bottom:10px;">${escapeHtml(slide.title)}</h2>
      <p style="font-size:1.02rem; line-height:1.58; color:var(--ene-walnut-soft); margin:0 0 18px;">
        ${escapeHtml(slide.text)}
      </p>
      <div style="display:flex; justify-content:center; gap:6px; margin-bottom:16px;">
        ${EPISODE_INTRO_SLIDES.map(
          (_, i) =>
            `<span style="width:10px; height:10px; border-radius:50%; background:${
              i === slideIndex ? "var(--ene-coral)" : "rgba(58,38,26,0.2)"
            };"></span>`
        ).join("")}
      </div>
      <div style="display:flex; gap:10px; justify-content:center;">
        <button class="ene-btn ene-btn-primary" id="intro-next" style="flex:1;">
          ${isLast ? "Enter the Villa →" : "Next →"}
        </button>
        <button class="ene-btn ene-btn-cream" id="intro-skip">Skip</button>
      </div>
    </div>
  `;
  bd.querySelector("#intro-next")?.addEventListener("click", onNext);
  bd.querySelector("#intro-skip")?.addEventListener("click", onSkip);
  return bd;
}

export function renderStoryJournalModal(
  unlockedClues: string[],
  cb: StoryOverlayCallbacks
): HTMLElement {
  const count = unlockedClues.length;
  const bd = document.createElement("div");
  bd.className = "ene-modal-backdrop";
  bd.innerHTML = `
    <div class="ene-card interactive" style="max-width:580px;">
      <div class="ene-card-header">
        <div>
          <div class="ene-label" style="color:var(--ene-coral);">Episode 1 Story Journal</div>
          <h2 class="ene-card-title">The Seventh Guest (${count}/3 Clues)</h2>
        </div>
        <button class="ene-btn ene-btn-cream ene-btn-sm" id="j-close">✕</button>
      </div>

      <div class="ene-info" style="text-align:center;">
        ${
          count >= 3
            ? "✨ All 3 clues discovered! Reunite in the <strong>Mystery Room</strong> to open the treasure chest!"
            : `You have discovered <strong>${count} of 3</strong> clues. ${3 - count} more remain hidden in the villa.`
        }
      </div>

      <div style="display:flex; flex-direction:column; gap:10px; margin-bottom:14px;">
        ${CROSS_TEAM_INTEL.map((clue) => {
          const found = unlockedClues.includes(clue.clueId);
          return `
            <div style="border:2px solid ${found ? "var(--ene-sage)" : "var(--ene-border)"}; background:${found ? "#f0faf5" : "#faf3e6"}; border-radius:16px; padding:10px 14px;">
              <div style="display:flex; justify-content:space-between; align-items:center;">
                <strong>${found ? "🔑 " + escapeHtml(clue.title) : "🔒 Locked Clue"}</strong>
                <span style="font-size:0.74rem; font-weight:800; color:${found ? "var(--ene-sage-shadow)" : "var(--ene-walnut-soft)"};">
                  ${found ? "DISCOVERED" : "HIDDEN"}
                </span>
              </div>
              <p style="margin:4px 0 0; font-size:0.84rem; color:var(--ene-walnut-soft);">
                ${found ? escapeHtml(clue.summary) : "Complete the matching room challenge to unlock this clue."}
              </p>
              ${
                found
                  ? `<p style="margin:6px 0 0; font-size:0.8rem; font-weight:700; color:var(--ene-teal-dark);">💡 ${escapeHtml(clue.crossTeamHint)}</p>`
                  : ""
              }
            </div>`;
        }).join("")}
      </div>

      <div style="display:flex; gap:8px; flex-wrap:wrap;">
        <button class="ene-btn ene-btn-cream ene-btn-sm" id="j-replay">🎬 Replay Intro</button>
        ${
          cb.onTriggerSurpriseTest
            ? `<button class="ene-btn ene-btn-cream ene-btn-sm" id="j-surprise">⚡ Test Surprise Event</button>`
            : ""
        }
        <button class="ene-btn ene-btn-primary ene-btn-sm" id="j-ok" style="margin-left:auto;">Done</button>
      </div>
    </div>
  `;

  bd.querySelector("#j-close")?.addEventListener("click", cb.onCloseJournal);
  bd.querySelector("#j-ok")?.addEventListener("click", cb.onCloseJournal);
  bd.querySelector("#j-replay")?.addEventListener("click", () => {
    cb.onCloseJournal();
    cb.onReplayIntro();
  });
  bd.querySelector("#j-surprise")?.addEventListener("click", () => {
    cb.onTriggerSurpriseTest?.();
    cb.onCloseJournal();
  });
  return bd;
}

export function renderFinaleOverlay(
  finale: FinaleStateSnapshot,
  mySessionId: string,
  relayClues: RelayClueItem[],
  players: PlayerSnapshot[],
  roomCode: string,
  cluesCount: number,
  isOwner: boolean,
  cb: StoryOverlayCallbacks
): HTMLElement | null {
  if (finale.stage === "idle") return null;

  const bd = document.createElement("div");
  bd.className = "ene-modal-backdrop";

  if (finale.stage === "chest_reveal") {
    bd.innerHTML = `
      <div class="ene-card interactive" style="text-align:center; max-width:540px;">
        <div style="font-size:3.8rem; margin-bottom:6px;">📦</div>
        <div class="ene-label" style="color:var(--ene-coral);">Grand Finale · Mystery Room</div>
        <h2 class="ene-card-title" style="margin-bottom:10px;">The Treasure Chest is Empty...</h2>
        <p style="font-size:1.04rem; font-style:italic; line-height:1.58; color:var(--ene-walnut); margin:0 0 18px;">
          "${escapeHtml(FINALE_EMPTY_CHEST_MESSAGE)}"
        </p>
        <button class="ene-btn ene-btn-primary" id="f-start-keys" style="width:100%;">
          🔑 Begin: The Six Keys of Time
        </button>
      </div>
    `;
    bd.querySelector("#f-start-keys")?.addEventListener("click", cb.onStartSixKeys);
    return bd;
  }

  if (finale.stage === "six_keys") {
    const mins = Math.floor(finale.timerSeconds / 60);
    const secs = String(finale.timerSeconds % 60).padStart(2, "0");
    const activatedCount = finale.stations.filter((s) => s.activated).length;

    const relayHtml = relayClues
      .map((rc) => {
        const sym = SIX_KEY_SYMBOLS.find((s) => s.id === rc.requiredSymbol);
        return `<span class="ene-role-chip">Tell <strong>${escapeHtml(rc.targetName)}</strong> (Station ${rc.stationIndex + 1}) → <strong>${sym?.symbol ?? ""} ${sym?.label ?? rc.requiredSymbol}</strong></span>`;
      })
      .join("");

    bd.innerHTML = `
      <div class="ene-card ene-card-wide interactive" style="max-width:740px;">
        <div class="ene-card-header" style="margin-bottom:8px;">
          <div>
            <div class="ene-label" style="color:var(--ene-coral);">Grand Finale</div>
            <h2 class="ene-card-title">The Six Keys of Time (${activatedCount}/6)</h2>
          </div>
          <span class="ene-meta-pill ene-timer" style="font-size:1rem;">⏱ ${mins}:${secs}</span>
        </div>

        <div class="ene-info" style="margin-bottom:10px; font-size:0.86rem;">
          ${escapeHtml(finale.feedbackText)}
        </div>

        <div class="ene-recipe-card" style="text-align:left;">
          <div class="ene-label">🔒 Your Secret Relay Instructions</div>
          <div class="ene-role-list" style="margin-top:6px;">
            ${relayHtml || `<span>Share clues with your team via Chat!</span>`}
          </div>
        </div>

        <div class="ene-keys-grid">
          ${finale.stations
            .map((st) => {
              const isMine = st.ownerSessionId === mySessionId;
              const chosen = SIX_KEY_SYMBOLS.find((s) => s.id === st.selectedSymbol);
              return `
                <div class="ene-key-station ${st.activated ? "active" : ""} ${isMine ? "mine" : ""}">
                  <div style="display:flex; justify-content:space-between; font-size:0.78rem; font-weight:800;">
                    <span>Station ${st.index + 1}</span>
                    <span>${st.activated ? "✓ UNLOCKED" : escapeHtml(st.ownerName)}</span>
                  </div>
                  ${
                    st.activated
                      ? `<div style="font-size:1.7rem; text-align:center; padding:8px 0;">${chosen?.symbol ?? "✨"} ${escapeHtml(chosen?.label ?? "")}</div>`
                      : `<div class="ene-key-buttons">
                           ${SIX_KEY_SYMBOLS.map(
                             (sym) =>
                               `<button class="ene-symbol-btn" data-st="${st.index}" data-sym="${sym.id}" title="${sym.label}" style="border-color:${sym.color}">
                                  <span>${sym.symbol}</span>
                                  <small>${sym.label}</small>
                                </button>`
                           ).join("")}
                         </div>`
                  }
                </div>`;
            })
            .join("")}
        </div>
      </div>
    `;

    bd.querySelectorAll("[data-st]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const idx = Number(btn.getAttribute("data-st"));
        const sym = btn.getAttribute("data-sym") as KeySymbol;
        cb.onSelectKey(idx, sym);
      });
    });
    return bd;
  }

  if (finale.stage === "vote") {
    const myVote = finale.votes[mySessionId];
    const totalVotes = Object.keys(finale.votes).length;
    const connected = Math.max(1, players.filter((p) => p.isConnected).length);
    bd.innerHTML = `
      <div class="ene-card interactive" style="text-align:center; max-width:560px;">
        <div style="font-size:2.8rem; margin-bottom:4px;">✨</div>
        <div class="ene-label" style="color:var(--ene-coral);">All Six Keys Unlocked</div>
        <h2 class="ene-card-title" style="margin-bottom:8px;">Make Your Final Choice</h2>
        <p class="ene-subtitle" style="margin-bottom:14px;">Votes cast: ${totalVotes}/${connected}</p>
        <div style="display:grid; grid-template-columns:1fr 1fr; gap:12px;">
          <button class="ene-choice-card ${myVote === "take_treasure" ? "selected" : ""}" id="vote-treasure">
            <span style="font-size:2.3rem;">💎</span>
            <strong>${escapeHtml(EPISODE_ENDINGS.take_treasure.label)}</strong>
            <small>${escapeHtml(EPISODE_ENDINGS.take_treasure.buttonHint)}</small>
          </button>
          <button class="ene-choice-card ${myVote === "open_tomorrow" ? "selected" : ""}" id="vote-tomorrow">
            <span style="font-size:2.3rem;">🚪</span>
            <strong>${escapeHtml(EPISODE_ENDINGS.open_tomorrow.label)}</strong>
            <small>${escapeHtml(EPISODE_ENDINGS.open_tomorrow.buttonHint)}</small>
          </button>
        </div>
        ${myVote ? `<p class="ene-info" style="margin-top:12px;">Vote recorded! Waiting for friends...</p>` : ""}
      </div>
    `;
    bd.querySelector("#vote-treasure")?.addEventListener("click", () => cb.onVote("take_treasure"));
    bd.querySelector("#vote-tomorrow")?.addEventListener("click", () => cb.onVote("open_tomorrow"));
    return bd;
  }

  // Final Results & Shareable Group Memory Card
  const ending = EPISODE_ENDINGS[finale.winningEnding || "open_tomorrow"];
  const dateText = new Date(finale.completedAt || Date.now()).toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
  const cardDataUrl = generateMemoryCardDataUrl({
    players,
    ending: finale.winningEnding || "open_tomorrow",
    achievements: finale.achievements,
    roomCode,
    cluesCount,
    dateText,
  });

  bd.innerHTML = `
    <div class="ene-card ene-card-wide interactive" style="max-width:780px; text-align:center;">
      <div class="ene-label" style="color:var(--ene-coral);">Episode 1 Complete</div>
      <h2 class="ene-card-title">${ending.icon} ${escapeHtml(ending.headline)}</h2>
      <p style="font-size:0.95rem; line-height:1.5; margin:6px 0 8px;">${escapeHtml(ending.story)}</p>
      <div class="ene-info" style="font-style:italic;">${escapeHtml(ending.reveal)}</div>

      <img src="${cardDataUrl}" alt="ENE Group Memory Card" style="width:100%; border-radius:18px; border:3px solid #f6c15b; box-shadow:var(--ene-shadow-md); margin:10px 0;" />

      <div style="display:flex; gap:10px; flex-wrap:wrap; justify-content:center; margin-top:8px;">
        <a class="ene-btn ene-btn-sage" href="${cardDataUrl}" download="ENE-The-Seventh-Guest-Memory.png">📥 Download Memory Card</a>
        ${
          cb.onOpenFeedback
            ? `<button class="ene-btn ene-btn-cream" id="f-feedback">💬 Share Feedback</button>`
            : ""
        }
        ${
          isOwner
            ? `<button class="ene-btn ene-btn-primary" id="f-play-again">🔄 Play Again</button>
               <button class="ene-btn ene-btn-cream" id="f-lobby">Return to Lobby</button>`
            : `<button class="ene-btn ene-btn-cream" id="f-lobby">Back to Welcome</button>`
        }
      </div>
    </div>
  `;

  bd.querySelector("#f-feedback")?.addEventListener("click", () => cb.onOpenFeedback?.());
  bd.querySelector("#f-play-again")?.addEventListener("click", cb.onPlayAgain);
  bd.querySelector("#f-lobby")?.addEventListener("click", cb.onReturnLobby);
  return bd;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
