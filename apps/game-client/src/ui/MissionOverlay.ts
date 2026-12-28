import {
  COOKING_VARIANTS,
  DRAWING_VARIANTS,
  MEMORY_VARIANTS,
  MISSION_DEFINITIONS,
} from "@ene/mission-configs";
import type {
  DrawStrokePayload,
  MissionActionMessage,
  MissionId,
  MissionRole,
  PlayerSnapshot,
} from "@ene/shared-types";
import type { ClientMissionSnapshot } from "../network/VillaNetworkClient";
import { drawBedroomPhotograph } from "../minigames/BedroomPhotoArt";
import { getShadowSilhouetteSvg } from "../minigames/ShadowArt";
import { icon } from "./icons";

export interface MissionOverlayCallbacks {
  onStartMission: (missionId: MissionId, mode: "default" | "alt") => void;
  onAction: (msg: MissionActionMessage) => void;
  onDrawStroke: (missionId: MissionId, stroke: DrawStrokePayload) => void;
  onDismiss: (missionId: MissionId) => void;
}

const DRAW_COLORS = ["#3A261A", "#DF6442", "#3C8C88", "#E9A949", "#549E7B", "#5E5496"];

export class MissionOverlayController {
  private selectedGardenMode: "default" | "alt" = "default";
  private brushColor = DRAW_COLORS[0];
  private brushSize = 5;
  private strokeHistory: DrawStrokePayload[] = [];
  private activeCanvas: HTMLCanvasElement | null = null;
  private lastRenderedKey = "";
  private activeMissionId: MissionId | null = null;
  private isDrawing = false;
  private currentStrokePoints: Array<{ x: number; y: number }> = [];
  private lastSentStrokeAt = 0;

  constructor(
    private readonly container: HTMLElement,
    private readonly callbacks: MissionOverlayCallbacks
  ) {}

  clear(): void {
    this.container.innerHTML = "";
    this.activeCanvas = null;
    this.lastRenderedKey = "";
    this.activeMissionId = null;
  }

  getActiveMissionId(): MissionId | null {
    return this.activeMissionId;
  }

  applyRemoteStroke(stroke: DrawStrokePayload): void {
    if (stroke.isClear) {
      this.strokeHistory = [];
      this.redrawCanvas();
      return;
    }
    if (stroke.isUndo) {
      this.strokeHistory.pop();
      this.redrawCanvas();
      return;
    }
    if (stroke.points.length > 0) {
      this.strokeHistory.push(stroke);
      this.redrawCanvas();
    }
  }

  render(
    mission: ClientMissionSnapshot | null,
    mySessionId: string,
    players: PlayerSnapshot[],
    secretPrompt: string
  ): void {
    if (!mission || mission.status === "idle") {
      this.clear();
      return;
    }

    this.activeMissionId = mission.missionId;
    const myRole: MissionRole = mission.roles[mySessionId] ?? "solo_all";

    // Avoid tearing down drawing canvas on every 1-second timer tick!
    const renderKey = [
      mission.missionId,
      mission.status,
      mission.variantId,
      mission.mode,
      mission.phaseDetail,
      mission.progress,
      mission.mistakes,
      mission.foundIds.join(","),
      mission.twistTriggered ? "tw" : "nt",
      mission.currentClueText,
      myRole,
      secretPrompt,
      mission.status === "briefing" ? this.selectedGardenMode : "",
    ].join("|");

    if (renderKey === this.lastRenderedKey && mission.status === "active") {
      // Patch timer & funny line in place to preserve input focus & drawing strokes!
      const timerEl = this.container.querySelector("#m-timer");
      if (timerEl) timerEl.textContent = formatTime(mission.timerSeconds);
      const obsEl = this.container.querySelector("#m-observe-timer");
      if (obsEl) obsEl.textContent = `${mission.observeSecondsLeft}s`;
      const funnyEl = this.container.querySelector("#m-funny-banner");
      if (funnyEl) {
        funnyEl.textContent = mission.funnyEventText;
        (funnyEl as HTMLElement).style.display = mission.funnyEventText ? "block" : "none";
      }
      return;
    }

    this.lastRenderedKey = renderKey;
    if (mission.status !== "active" || mission.missionId !== "garden_living_drawings") {
      this.activeCanvas = null;
    }
    if (mission.status === "briefing") {
      this.strokeHistory = [];
    }

    const def = MISSION_DEFINITIONS[mission.missionId];
    this.container.innerHTML = "";

    const wrap = document.createElement("div");
    wrap.className = "ene-mission-layer";

    if (mission.status === "briefing") {
      wrap.appendChild(this.buildBriefingCard(def, mission, myRole, players));
    } else if (mission.status === "success" || mission.status === "failed") {
      wrap.appendChild(this.buildResultsCard(def, mission, players));
    } else if (mission.missionId === "kitchen_impossible_dinner") {
      wrap.appendChild(this.buildKitchenActive(def, mission, myRole));
    } else if (mission.missionId === "bedroom_phantom_photo") {
      wrap.appendChild(this.buildBedroomActive(def, mission));
    } else if (mission.missionId === "garden_living_drawings") {
      wrap.appendChild(this.buildGardenActive(def, mission, myRole, secretPrompt));
    }

    this.container.appendChild(wrap);
  }

  private buildBriefingCard(
    def: (typeof MISSION_DEFINITIONS)[MissionId],
    mission: ClientMissionSnapshot,
    myRole: MissionRole,
    players: PlayerSnapshot[]
  ): HTMLElement {
    const card = document.createElement("div");
    card.className = "ene-mission-card interactive";
    const roleRows = mission.assignedPlayers
      .map((sid) => {
        const p = players.find((x) => x.sessionId === sid);
        const r = mission.roles[sid] ?? "solo_all";
        return `<span class="ene-role-chip"><strong>${escapeHtml(p?.displayName ?? "Friend")}</strong>: ${escapeHtml(def.roleLabels[r] ?? r)}</span>`;
      })
      .join("");

    const isGarden = mission.missionId === "garden_living_drawings";

    card.innerHTML = `
      <div class="ene-card-header" style="margin-bottom:8px;">
        <div>
          <div class="ene-label" style="color:var(--ene-coral);">${escapeHtml(def.subtitle)}</div>
          <h2 class="ene-mission-title">${escapeHtml(def.title)}</h2>
        </div>
        <button class="ene-btn ene-btn-cream ene-btn-sm" id="m-close" aria-label="Close">${icon("close", 15)}</button>
      </div>
      <p class="ene-mission-desc">${escapeHtml(def.description)}</p>
      <ul class="ene-mission-steps">
        ${def.instructions.map((step) => `<li>${escapeHtml(step)}</li>`).join("")}
      </ul>
      <div class="ene-mission-meta">
        <span class="ene-meta-pill">${icon("clock", 13)} ${def.durationSeconds}s</span>
        <span class="ene-meta-pill">${icon("key", 13)} ${escapeHtml(def.clueRewardTitle)}</span>
        <span class="ene-meta-pill">${icon("profile", 13)} ${escapeHtml(def.roleLabels[myRole] ?? myRole)}</span>
      </div>
      ${roleRows ? `<div class="ene-role-list">${roleRows}</div>` : ""}

      ${
        isGarden
          ? `<div class="ene-mode-toggle">
               <button class="ene-chip ${this.selectedGardenMode === "default" ? "selected" : ""}" id="m-mode-draw">${icon("brush", 13)} Drawing Mode</button>
               <button class="ene-chip ${this.selectedGardenMode === "alt" ? "selected" : ""}" id="m-mode-shadow">${icon("eye", 13)} Shadow Match</button>
             </div>`
          : ""
      }

      <div style="display:flex; gap:10px; margin-top:14px;">
        <button class="ene-btn ene-btn-primary" id="m-start" style="flex:1;">${icon("play", 15)} Start Mission</button>
        <button class="ene-btn ene-btn-cream" id="m-cancel">Later</button>
      </div>
    `;

    card.querySelector("#m-close")?.addEventListener("click", () => this.callbacks.onDismiss(mission.missionId));
    card.querySelector("#m-cancel")?.addEventListener("click", () => this.callbacks.onDismiss(mission.missionId));
    card.querySelector("#m-mode-draw")?.addEventListener("click", () => {
      this.selectedGardenMode = "default";
      this.lastRenderedKey = "";
      this.render(mission, Object.keys(mission.roles).find((k) => mission.roles[k] === myRole) ?? "", players, "");
    });
    card.querySelector("#m-mode-shadow")?.addEventListener("click", () => {
      this.selectedGardenMode = "alt";
      this.lastRenderedKey = "";
      this.render(mission, Object.keys(mission.roles).find((k) => mission.roles[k] === myRole) ?? "", players, "");
    });
    card.querySelector("#m-start")?.addEventListener("click", () => {
      this.callbacks.onStartMission(mission.missionId, isGarden ? this.selectedGardenMode : "default");
    });
    return card;
  }

  private buildResultsCard(
    def: (typeof MISSION_DEFINITIONS)[MissionId],
    mission: ClientMissionSnapshot,
    players: PlayerSnapshot[]
  ): HTMLElement {
    const ok = mission.status === "success";
    const card = document.createElement("div");
    card.className = "ene-mission-card interactive";
    const contribHtml = Object.entries(mission.contributions)
      .map(([sid, count]) => {
        const name = players.find((p) => p.sessionId === sid)?.displayName ?? "Friend";
        return `<span class="ene-role-chip"><strong>${escapeHtml(name)}</strong>: ${count} step${count === 1 ? "" : "s"}</span>`;
      })
      .join("");

    card.innerHTML = `
      <div style="text-align:center;">
        <div style="display:inline-flex; width:60px; height:60px; border-radius:16px; align-items:center; justify-content:center; background:${ok ? "#e7f7ef" : "#fceee8"}; color:${ok ? "var(--ene-sage-shadow)" : "var(--ene-coral-shadow)"}; margin-bottom:8px;">
          ${icon(ok ? "trophy" : "refresh", 30)}
        </div>
        <h2 class="ene-mission-title">${ok ? "Scene Complete!" : "Cut! Take Two?"}</h2>
        <p class="ene-mission-desc" style="margin-top:6px;">${escapeHtml(mission.funnyEventText || (ok ? def.clueRewardDescription : "Give it another shot, gang."))}</p>
        ${
          ok
            ? `<div class="ene-clue-banner">${icon("key", 14)} Clue Unlocked: <strong>${escapeHtml(def.clueRewardTitle)}</strong><br/><span style="font-size:0.8rem;">${escapeHtml(def.clueRewardDescription)}</span></div>`
            : ""
        }
        <div class="ene-mission-meta" style="justify-content:center; margin-top:10px;">
          <span class="ene-meta-pill">Progress: ${mission.progress}/${mission.maxProgress}</span>
          <span class="ene-meta-pill">Funny Oopsies: ${mission.mistakes}</span>
        </div>
        ${contribHtml ? `<div class="ene-role-list" style="justify-content:center; margin-top:8px;">${contribHtml}</div>` : ""}
        <button class="ene-btn ene-btn-primary" id="m-continue" style="width:100%; margin-top:16px;">Continue Exploring</button>
      </div>
    `;
    card.querySelector("#m-continue")?.addEventListener("click", () => this.callbacks.onDismiss(mission.missionId));
    return card;
  }

  private buildKitchenActive(
    def: (typeof MISSION_DEFINITIONS)[MissionId],
    mission: ClientMissionSnapshot,
    myRole: MissionRole
  ): HTMLElement {
    const variant = COOKING_VARIANTS.find((v) => v.id === mission.variantId) ?? COOKING_VARIANTS[0];
    const showClue = myRole === "recipe_reader" || myRole === "solo_all";
    const showPicker = myRole === "ingredient_collector" || myRole === "solo_all";

    const card = document.createElement("div");
    card.className = "ene-mission-card ene-mission-active interactive";
    card.innerHTML = `
      <div class="ene-mission-topbar">
        <div>
          <strong style="display:inline-flex; align-items:center; gap:6px;">${icon("chef", 16)} ${escapeHtml(def.title)}</strong>
          <span class="ene-role-tag">${escapeHtml(def.roleLabels[myRole] ?? myRole)}</span>
        </div>
        <div class="ene-mission-stats">
          <span class="ene-meta-pill">Step ${Math.min(mission.maxProgress, mission.progress + 1)}/${mission.maxProgress}</span>
          <span class="ene-meta-pill ene-timer" id="m-timer">${formatTime(mission.timerSeconds)}</span>
        </div>
      </div>

      <div class="ene-progress-track"><div class="ene-progress-fill" style="width:${(mission.progress / Math.max(1, mission.maxProgress)) * 100}%"></div></div>

      ${mission.twistTriggered ? `<div class="ene-twist-banner">⚡ ${escapeHtml(mission.twistText)}</div>` : ""}
      <div class="ene-funny-banner" id="m-funny-banner" style="display:${mission.funnyEventText ? "block" : "none"};">${escapeHtml(mission.funnyEventText)}</div>

      ${
        showClue
          ? `<div class="ene-recipe-card">
               <div class="ene-label">Recipe Riddle (${escapeHtml(variant.title)})</div>
               <div class="ene-riddle-text">"${escapeHtml(mission.currentClueText)}"</div>
               ${!showPicker ? `<span style="font-size:0.78rem; color:var(--ene-walnut-soft);">Share this clue with your Ingredient Collector via Chat or voice!</span>` : ""}
             </div>`
          : `<div class="ene-recipe-card">
               <div class="ene-label">Collector Station</div>
               <div class="ene-riddle-text">Ask your Recipe Reader what to toss into the pot next!</div>
             </div>`
      }

      ${
        showPicker
          ? `<div class="ene-ingredient-grid">
               ${variant.ingredients
                 .map(
                   (ing) => `
                 <button class="ene-ing-btn" data-ing="${ing.id}" style="--ing-bg:${ing.color}">
                   <span style="font-size:1.55rem;">${ing.symbol}</span>
                   <span>${escapeHtml(ing.label)}</span>
                 </button>`
                 )
                 .join("")}
             </div>`
          : ""
      }
    `;

    card.querySelectorAll("[data-ing]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.getAttribute("data-ing")!;
        this.callbacks.onAction({
          missionId: mission.missionId,
          actionType: "pick_ingredient",
          value: id,
        });
      });
    });

    return card;
  }

  private buildBedroomActive(
    def: (typeof MISSION_DEFINITIONS)[MissionId],
    mission: ClientMissionSnapshot
  ): HTMLElement {
    const variant = MEMORY_VARIANTS.find((v) => v.id === mission.variantId) ?? MEMORY_VARIANTS[0];
    const isObserving = mission.phaseDetail === "observe";

    const card = document.createElement("div");
    card.className = "ene-mission-card ene-mission-active ene-mission-wide interactive";
    card.innerHTML = `
      <div class="ene-mission-topbar">
        <div>
          <strong style="display:inline-flex; align-items:center; gap:6px;">${icon("camera", 16)} ${escapeHtml(def.title)}</strong>
          <span class="ene-role-tag">${isObserving ? "MEMORIZE" : "SPOT CHANGES"}</span>
        </div>
        <div class="ene-mission-stats">
          <span class="ene-meta-pill">Found ${mission.progress}/${mission.maxProgress}</span>
          <span class="ene-meta-pill ene-timer" id="m-timer">${formatTime(mission.timerSeconds)}</span>
        </div>
      </div>

      <div class="ene-funny-banner" id="m-funny-banner" style="display:${mission.funnyEventText ? "block" : "none"};">${escapeHtml(mission.funnyEventText)}</div>

      <div class="ene-photo-stage">
        <canvas id="m-photo-canvas" width="520" height="300"></canvas>
        ${
          !isObserving
            ? variant.hotspots
                .map((h) => {
                  const found = mission.foundIds.includes(h.id);
                  return `<button class="ene-photo-hotspot ${found ? "found" : ""}"
                    data-spot="${h.id}"
                    style="left:${h.x}%; top:${h.y}%;"
                    title="${found ? escapeAttr(h.label) : "Inspect spot"}">
                    ${found ? "✓" : ""}
                  </button>`;
                })
                .join("")
            : ""
        }
      </div>

      ${
        isObserving
          ? `<div style="display:flex; align-items:center; justify-content:space-between; gap:10px; margin-top:8px;">
               <span style="font-weight:700; font-size:0.9rem;">Study the photo! Shifting in <strong id="m-observe-timer">${mission.observeSecondsLeft}s</strong>...</span>
               <button class="ene-btn ene-btn-sage ene-btn-sm" id="m-ready-spot">Ready Early →</button>
             </div>`
          : `<div style="display:flex; flex-wrap:wrap; gap:6px; justify-content:space-between; align-items:center; margin-top:8px;">
               <span style="font-size:0.84rem; font-weight:700; color:var(--ene-walnut-soft);">Tap every object that changed, moved, or disappeared!</span>
               <button class="ene-btn ene-btn-cream ene-btn-sm" id="m-wrong-spot" style="display:none;">miss</button>
             </div>`
      }
    `;

    const canvas = card.querySelector("#m-photo-canvas") as HTMLCanvasElement;
    const ctx = canvas.getContext("2d");
    if (ctx) {
      drawBedroomPhotograph(ctx, canvas.width, canvas.height, variant.id, !isObserving);
    }

    card.querySelector("#m-ready-spot")?.addEventListener("click", () => {
      this.callbacks.onAction({
        missionId: mission.missionId,
        actionType: "ready_to_spot",
        value: "1",
      });
    });

    card.querySelectorAll("[data-spot]").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        this.callbacks.onAction({
          missionId: mission.missionId,
          actionType: "spot_difference",
          value: btn.getAttribute("data-spot")!,
        });
      });
    });

    // Clicking empty area triggers a gentle funny reaction
    canvas.addEventListener("click", () => {
      if (isObserving) return;
      this.callbacks.onAction({
        missionId: mission.missionId,
        actionType: "spot_difference",
        value: "__miss__",
      });
    });

    return card;
  }

  private buildGardenActive(
    def: (typeof MISSION_DEFINITIONS)[MissionId],
    mission: ClientMissionSnapshot,
    myRole: MissionRole,
    secretPrompt: string
  ): HTMLElement {
    const variant = DRAWING_VARIANTS.find((v) => v.id === mission.variantId) ?? DRAWING_VARIANTS[0];
    const card = document.createElement("div");
    card.className = "ene-mission-card ene-mission-active ene-mission-wide interactive";

    if (mission.mode === "alt") {
      const round = variant.shadowRounds[mission.currentStepIndex] ?? variant.shadowRounds[0];
      card.innerHTML = `
        <div class="ene-mission-topbar">
          <div>
            <strong>👥 Shadow Match (No Drawing)</strong>
            <span class="ene-role-tag">Round ${Math.min(mission.maxProgress, mission.progress + 1)}/${mission.maxProgress}</span>
          </div>
          <span class="ene-meta-pill ene-timer" id="m-timer">${formatTime(mission.timerSeconds)}</span>
        </div>
        <div class="ene-funny-banner" id="m-funny-banner" style="display:${mission.funnyEventText ? "block" : "none"};">${escapeHtml(mission.funnyEventText)}</div>
        <div class="ene-shadow-stage">${getShadowSilhouetteSvg(round.silhouette)}</div>
        <div class="ene-shadow-options">
          ${round.options
            .map(
              (opt) => `<button class="ene-btn ene-btn-cream ene-btn-sm" data-shadow="${escapeAttr(opt)}">${escapeHtml(opt)}</button>`
            )
            .join("")}
        </div>
      `;
      card.querySelectorAll("[data-shadow]").forEach((btn) => {
        btn.addEventListener("click", () => {
          this.callbacks.onAction({
            missionId: mission.missionId,
            actionType: "shadow_answer",
            value: btn.getAttribute("data-shadow")!,
          });
        });
      });
      return card;
    }

    const canDraw = myRole === "artist" || myRole === "solo_all";
    const canGuess = myRole === "guesser" || myRole === "solo_all";

    card.innerHTML = `
      <div class="ene-mission-topbar">
        <div>
          <strong style="display:inline-flex; align-items:center; gap:6px;">${icon("brush", 16)} ${escapeHtml(def.title)}</strong>
          <span class="ene-role-tag">${escapeHtml(def.roleLabels[myRole] ?? myRole)}</span>
        </div>
        <div class="ene-mission-stats">
          <span class="ene-meta-pill">Round ${Math.min(mission.maxProgress, mission.progress + 1)}/${mission.maxProgress}</span>
          <span class="ene-meta-pill ene-timer" id="m-timer">${formatTime(mission.timerSeconds)}</span>
        </div>
      </div>

      ${canDraw && secretPrompt ? `<div class="ene-twist-banner">Draw this: <strong>${escapeHtml(secretPrompt)}</strong></div>` : ""}
      <div class="ene-funny-banner" id="m-funny-banner" style="display:${mission.funnyEventText ? "block" : "none"};">${escapeHtml(mission.funnyEventText)}</div>

      <canvas id="m-draw-canvas" class="ene-draw-canvas" width="520" height="240"></canvas>

      ${
        canDraw
          ? `<div class="ene-draw-toolbar">
               <div style="display:flex; gap:5px; align-items:center;">
                 ${DRAW_COLORS.map(
                   (c) =>
                     `<button class="ene-swatch ${c === this.brushColor ? "active" : ""}" data-color="${c}" style="background:${c};" aria-label="Color"></button>`
                 ).join("")}
               </div>
               <div style="display:flex; gap:5px;">
                 ${[3, 6, 11]
                   .map(
                     (sz) =>
                       `<button class="ene-chip ${this.brushSize === sz ? "selected" : ""}" data-size="${sz}">${sz === 3 ? "S" : sz === 6 ? "M" : "L"}</button>`
                   )
                   .join("")}
                 <button class="ene-chip" id="m-undo">${icon("undo", 13)} Undo</button>
                 <button class="ene-chip" id="m-clear">${icon("trash", 13)} Clear</button>
               </div>
             </div>`
          : ""
      }

      ${
        canGuess
          ? `<form class="ene-guess-form" id="m-guess-form">
               <input class="ene-input" id="m-guess-input" placeholder="What is that living drawing?" autocomplete="off" style="padding:8px 14px;" />
               <button class="ene-btn ene-btn-sage ene-btn-sm" type="submit">Guess!</button>
             </form>`
          : ""
      }
    `;

    const canvas = card.querySelector("#m-draw-canvas") as HTMLCanvasElement;
    this.activeCanvas = canvas;
    this.redrawCanvas();

    if (canDraw) {
      this.attachDrawingHandlers(canvas, mission.missionId);
      card.querySelectorAll("[data-color]").forEach((btn) => {
        btn.addEventListener("click", () => {
          this.brushColor = btn.getAttribute("data-color")!;
          card.querySelectorAll("[data-color]").forEach((el) => el.classList.remove("active"));
          btn.classList.add("active");
        });
      });
      card.querySelectorAll("[data-size]").forEach((btn) => {
        btn.addEventListener("click", () => {
          this.brushSize = Number(btn.getAttribute("data-size"));
          card.querySelectorAll("[data-size]").forEach((el) => el.classList.remove("selected"));
          btn.classList.add("selected");
        });
      });
      card.querySelector("#m-undo")?.addEventListener("click", () => {
        this.strokeHistory.pop();
        this.redrawCanvas();
        this.callbacks.onDrawStroke(mission.missionId, {
          points: [],
          color: this.brushColor,
          size: this.brushSize,
          isUndo: true,
        });
      });
      card.querySelector("#m-clear")?.addEventListener("click", () => {
        this.strokeHistory = [];
        this.redrawCanvas();
        this.callbacks.onDrawStroke(mission.missionId, {
          points: [],
          color: this.brushColor,
          size: this.brushSize,
          isClear: true,
        });
      });
    }

    const guessForm = card.querySelector("#m-guess-form") as HTMLFormElement | null;
    guessForm?.addEventListener("submit", (e) => {
      e.preventDefault();
      const input = card.querySelector("#m-guess-input") as HTMLInputElement;
      const val = input.value.trim();
      if (!val) return;
      this.callbacks.onAction({
        missionId: mission.missionId,
        actionType: "submit_guess",
        value: val,
      });
      input.value = "";
    });

    return card;
  }

  private attachDrawingHandlers(canvas: HTMLCanvasElement, missionId: MissionId): void {
    const getNorm = (e: PointerEvent) => {
      const r = canvas.getBoundingClientRect();
      return {
        x: Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)),
        y: Math.max(0, Math.min(1, (e.clientY - r.top) / r.height)),
      };
    };

    const flush = (force = false) => {
      const now = Date.now();
      if (this.currentStrokePoints.length === 0) return;
      if (!force && now - this.lastSentStrokeAt < 65) return;
      this.lastSentStrokeAt = now;
      this.callbacks.onDrawStroke(missionId, {
        points: [...this.currentStrokePoints],
        color: this.brushColor,
        size: this.brushSize,
      });
      const last = this.currentStrokePoints[this.currentStrokePoints.length - 1];
      this.currentStrokePoints = [last];
    };

    canvas.addEventListener("pointerdown", (e) => {
      this.isDrawing = true;
      canvas.setPointerCapture(e.pointerId);
      const pt = getNorm(e);
      this.currentStrokePoints = [pt];
      this.strokeHistory.push({ points: [pt], color: this.brushColor, size: this.brushSize });
      this.redrawCanvas();
    });

    canvas.addEventListener("pointermove", (e) => {
      if (!this.isDrawing) return;
      const pt = getNorm(e);
      this.currentStrokePoints.push(pt);
      const lastLocal = this.strokeHistory[this.strokeHistory.length - 1];
      if (lastLocal) lastLocal.points.push(pt);
      this.redrawCanvas();
      flush(false);
    });

    const end = () => {
      if (!this.isDrawing) return;
      this.isDrawing = false;
      flush(true);
      this.currentStrokePoints = [];
    };
    canvas.addEventListener("pointerup", end);
    canvas.addEventListener("pointercancel", end);
  }

  private redrawCanvas(): void {
    const canvas = this.activeCanvas;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.fillStyle = "#FFFDF7";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    for (const s of this.strokeHistory) {
      if (s.points.length === 0) continue;
      ctx.strokeStyle = s.color;
      ctx.lineWidth = s.size;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.beginPath();
      if (s.points.length === 1) {
        ctx.fillStyle = s.color;
        ctx.arc(s.points[0].x * canvas.width, s.points[0].y * canvas.height, s.size / 2, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.moveTo(s.points[0].x * canvas.width, s.points[0].y * canvas.height);
        for (let i = 1; i < s.points.length; i++) {
          ctx.lineTo(s.points[i].x * canvas.width, s.points[i].y * canvas.height);
        }
        ctx.stroke();
      }
    }
  }
}

function formatTime(totalSec: number): string {
  const s = Math.max(0, Math.floor(totalSec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${String(rem).padStart(2, "0")}`;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function escapeAttr(text: string): string {
  return escapeHtml(text).replace(/'/g, "&#39;");
}
