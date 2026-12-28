import {
  COOKING_VARIANTS,
  DRAWING_VARIANTS,
  FUNNY_MISTAKE_LINES,
  GARDEN_PROP_SPOTS,
  MEMORY_VARIANTS,
  MISSION_DEFINITIONS,
  isGuessMatch,
} from "@ene/mission-configs";
import type {
  CookingStep,
  GardenLivingProp,
  MissionActionMessage,
  MissionEventPayload,
  MissionId,
  MissionRole,
  MissionStateSnapshot,
  VillaRoomId,
} from "@ene/shared-types";

export interface RuntimeMissionRecord {
  snapshot: MissionStateSnapshot;
  /** Mutable working copy of cooking steps (so mid-game twist can safely swap steps!). */
  cookingSteps?: CookingStep[];
  /** Variant indices for deterministic lookups. */
  variantIndex: number;
  /** Optional explicit secret prompt ID for drawing rounds. */
  currentRoundIndex: number;
  /** Active drawing/shadow target answer kept private on server. */
  activeSecretPrompt?: string;
}

export function isValidMissionId(value: unknown): value is MissionId {
  return typeof value === "string" && value in MISSION_DEFINITIONS;
}

export function assignMissionRoles(
  missionId: MissionId,
  sessionIds: string[]
): Record<string, MissionRole> {
  const roles: Record<string, MissionRole> = {};
  if (sessionIds.length === 0) return roles;

  if (sessionIds.length === 1) {
    roles[sessionIds[0]] = "solo_all";
    return roles;
  }

  if (missionId === "kitchen_impossible_dinner") {
    sessionIds.forEach((id, idx) => {
      roles[id] = idx % 2 === 0 ? "recipe_reader" : "ingredient_collector";
    });
  } else if (missionId === "bedroom_phantom_photo") {
    sessionIds.forEach((id) => {
      roles[id] = "detective";
    });
  } else {
    sessionIds.forEach((id, idx) => {
      roles[id] = idx === 0 ? "artist" : "guesser";
    });
  }
  return roles;
}

export function createIdleMissionRecord(missionId: MissionId): RuntimeMissionRecord {
  const def = MISSION_DEFINITIONS[missionId];
  return {
    variantIndex: 0,
    currentRoundIndex: 0,
    snapshot: {
      missionId,
      roomId: def.roomId,
      status: "idle",
      variantId: "",
      mode: "default",
      phaseDetail: "",
      observeSecondsLeft: 0,
      timerSeconds: def.durationSeconds,
      progress: 0,
      maxProgress: 0,
      roles: {},
      assignedPlayers: [],
      clueReward: def.clueRewardTitle,
      funnyEventText: "",
      foundIds: [],
      twistTriggered: false,
      twistText: "",
      currentStepIndex: 0,
      mistakes: 0,
      contributions: {},
    },
  };
}

export function openMissionBriefing(
  missionId: MissionId,
  roomSessionIds: string[]
): RuntimeMissionRecord {
  const record = createIdleMissionRecord(missionId);
  record.snapshot.status = "briefing";
  record.snapshot.assignedPlayers = [...roomSessionIds];
  record.snapshot.roles = assignMissionRoles(missionId, roomSessionIds);
  return record;
}

export function startMissionRecord(
  missionId: MissionId,
  roomSessionIds: string[],
  mode: "default" | "alt" = "default",
  variantPick?: number
): RuntimeMissionRecord {
  const def = MISSION_DEFINITIONS[missionId];
  const assigned = [...roomSessionIds];
  const roles = assignMissionRoles(missionId, assigned);
  const contributions: Record<string, number> = {};
  for (const id of assigned) contributions[id] = 0;

  if (missionId === "kitchen_impossible_dinner") {
    const idx =
      typeof variantPick === "number"
        ? Math.abs(variantPick) % COOKING_VARIANTS.length
        : Math.floor(Math.random() * COOKING_VARIANTS.length);
    const variant = COOKING_VARIANTS[idx];
    return {
      variantIndex: idx,
      currentRoundIndex: 0,
      cookingSteps: variant.steps.map((s) => ({ ...s })),
      snapshot: {
        missionId,
        roomId: def.roomId,
        status: "active",
        variantId: variant.id,
        mode: "default",
        phaseDetail: "cooking",
        observeSecondsLeft: 0,
        timerSeconds: def.durationSeconds,
        progress: 0,
        maxProgress: variant.steps.length,
        roles,
        assignedPlayers: assigned,
        clueReward: def.clueRewardTitle,
        funnyEventText: "",
        foundIds: [],
        twistTriggered: false,
        twistText: "",
        currentStepIndex: 0,
        mistakes: 0,
        contributions,
      },
    };
  }

  if (missionId === "bedroom_phantom_photo") {
    const idx =
      typeof variantPick === "number"
        ? Math.abs(variantPick) % MEMORY_VARIANTS.length
        : Math.floor(Math.random() * MEMORY_VARIANTS.length);
    const variant = MEMORY_VARIANTS[idx];
    return {
      variantIndex: idx,
      currentRoundIndex: 0,
      snapshot: {
        missionId,
        roomId: def.roomId,
        status: "active",
        variantId: variant.id,
        mode: "default",
        phaseDetail: "observe",
        observeSecondsLeft: variant.observeSeconds,
        timerSeconds: def.durationSeconds,
        progress: 0,
        maxProgress: variant.hotspots.length,
        roles,
        assignedPlayers: assigned,
        clueReward: def.clueRewardTitle,
        funnyEventText: "",
        foundIds: [],
        twistTriggered: false,
        twistText: "",
        currentStepIndex: 0,
        mistakes: 0,
        contributions,
      },
    };
  }

  // Garden: Living Drawings (default) or Shadow Match (alt)
  const idx =
    typeof variantPick === "number"
      ? Math.abs(variantPick) % DRAWING_VARIANTS.length
      : Math.floor(Math.random() * DRAWING_VARIANTS.length);
  const variant = DRAWING_VARIANTS[idx];
  const maxProgress = mode === "alt" ? variant.shadowRounds.length : variant.rounds.length;
  const activeSecretPrompt =
    mode === "alt" ? variant.shadowRounds[0].correctAnswer : variant.rounds[0].prompt;

  return {
    variantIndex: idx,
    currentRoundIndex: 0,
    activeSecretPrompt,
    snapshot: {
      missionId,
      roomId: def.roomId,
      status: "active",
      variantId: variant.id,
      mode,
      phaseDetail: mode === "alt" ? "shadow" : "draw",
      observeSecondsLeft: 0,
      timerSeconds: def.durationSeconds,
      progress: 0,
      maxProgress,
      roles,
      assignedPlayers: assigned,
      clueReward: def.clueRewardTitle,
      funnyEventText: "",
      foundIds: [],
      twistTriggered: false,
      twistText: "",
      currentStepIndex: 0,
      mistakes: 0,
      contributions,
    },
  };
}

export interface MissionActionOutcome {
  events: MissionEventPayload[];
  clueUnlocked?: { id: string; title: string };
  spawnedProp?: GardenLivingProp;
  clearDrawing?: boolean;
}

function pickRandomLine(list: readonly string[], seed: number): string {
  return list[Math.abs(seed) % list.length];
}

export function applyMissionAction(
  record: RuntimeMissionRecord,
  sessionId: string,
  actorName: string,
  action: MissionActionMessage,
  existingPropCount = 0
): MissionActionOutcome {
  const s = record.snapshot;
  const events: MissionEventPayload[] = [];
  if (s.status !== "active") return { events };

  const bumpContribution = () => {
    s.contributions[sessionId] = (s.contributions[sessionId] ?? 0) + 1;
  };

  // --- KITCHEN: THE IMPOSSIBLE DINNER ---
  if (s.missionId === "kitchen_impossible_dinner" && action.actionType === "pick_ingredient") {
    const role = s.roles[sessionId] ?? "solo_all";
    if (s.assignedPlayers.length > 1 && role === "recipe_reader") {
      events.push({
        missionId: s.missionId,
        roomId: s.roomId,
        kind: "funny",
        text: "Psst! You're the Recipe Reader — tell your Ingredient Collector what to grab!",
        actorName,
      });
      return { events };
    }

    const variant = COOKING_VARIANTS[record.variantIndex] ?? COOKING_VARIANTS[0];
    const steps = record.cookingSteps ?? variant.steps;
    const currentStep = steps[s.currentStepIndex];
    if (!currentStep) return { events };

    if (action.value === currentStep.ingredientId) {
      s.foundIds.push(currentStep.id);
      s.progress += 1;
      s.currentStepIndex += 1;
      s.funnyEventText = "";
      bumpContribution();

      events.push({
        missionId: s.missionId,
        roomId: s.roomId,
        kind: "correct",
        text: `${actorName} tossed in the right ingredient! Delicious!`,
        actorName,
      });

      // Trigger hilarious mid-game swap twist once!
      if (!s.twistTriggered && s.currentStepIndex === variant.twistAtStep && s.currentStepIndex + 1 < steps.length) {
        s.twistTriggered = true;
        s.twistText = variant.twistMessage;
        s.funnyEventText = variant.twistMessage;
        const a = steps[s.currentStepIndex];
        steps[s.currentStepIndex] = steps[s.currentStepIndex + 1];
        steps[s.currentStepIndex + 1] = a;
        events.push({
          missionId: s.missionId,
          roomId: s.roomId,
          kind: "twist",
          text: variant.twistMessage,
        });
      }

      if (s.progress >= s.maxProgress) {
        s.status = "success";
        const def = MISSION_DEFINITIONS[s.missionId];
        s.funnyEventText = "Bon appétit! The soup smells incredible — and a note floated up from the steam!";
        events.push({
          missionId: s.missionId,
          roomId: s.roomId,
          kind: "complete",
          text: `Mission Complete! Unlocked clue: ${def.clueRewardTitle}`,
        });
        return { events, clueUnlocked: { id: def.clueRewardId, title: def.clueRewardTitle } };
      }
      return { events };
    }

    s.mistakes += 1;
    const line = pickRandomLine(FUNNY_MISTAKE_LINES.kitchen, s.mistakes + s.currentStepIndex);
    s.funnyEventText = line;
    events.push({
      missionId: s.missionId,
      roomId: s.roomId,
      kind: "funny",
      text: line,
      actorName,
    });
    return { events };
  }

  // --- BEDROOM: THE PHOTOGRAPH THAT NEVER HAPPENED ---
  if (s.missionId === "bedroom_phantom_photo") {
    if (action.actionType === "ready_to_spot" && s.phaseDetail === "observe") {
      s.phaseDetail = "spot";
      s.observeSecondsLeft = 0;
      events.push({
        missionId: s.missionId,
        roomId: s.roomId,
        kind: "twist",
        text: "FLASH! The photograph shifted — find all 4 differences!",
        actorName,
      });
      return { events };
    }

    if (action.actionType === "spot_difference" && s.phaseDetail === "spot") {
      const variant = MEMORY_VARIANTS[record.variantIndex] ?? MEMORY_VARIANTS[0];
      const spot = variant.hotspots.find((h) => h.id === action.value);
      if (spot && !s.foundIds.includes(spot.id)) {
        s.foundIds.push(spot.id);
        s.progress += 1;
        s.funnyEventText = `Spotted: ${spot.label}!`;
        bumpContribution();
        events.push({
          missionId: s.missionId,
          roomId: s.roomId,
          kind: "correct",
          text: `${actorName} spotted the changed ${spot.label}!`,
          actorName,
        });

        if (s.progress >= s.maxProgress) {
          s.status = "success";
          const def = MISSION_DEFINITIONS[s.missionId];
          s.funnyEventText = "Click! The secret crescent drawer popped open — Silver Key discovered!";
          events.push({
            missionId: s.missionId,
            roomId: s.roomId,
            kind: "complete",
            text: `Mission Complete! Unlocked clue: ${def.clueRewardTitle}`,
          });
          return { events, clueUnlocked: { id: def.clueRewardId, title: def.clueRewardTitle } };
        }
        return { events };
      }

      if (!spot) {
        s.mistakes += 1;
        const line = pickRandomLine(FUNNY_MISTAKE_LINES.bedroom, s.mistakes);
        s.funnyEventText = line;
        events.push({
          missionId: s.missionId,
          roomId: s.roomId,
          kind: "funny",
          text: line,
          actorName,
        });
      }
      return { events };
    }
  }

  // --- GARDEN: THE GARDEN OF LIVING DRAWINGS ---
  if (s.missionId === "garden_living_drawings") {
    const variant = DRAWING_VARIANTS[record.variantIndex] ?? DRAWING_VARIANTS[0];

    if (s.mode === "alt" && action.actionType === "shadow_answer") {
      const round = variant.shadowRounds[record.currentRoundIndex];
      if (!round) return { events };
      if (action.value === round.correctAnswer) {
        return advanceGardenRound(record, sessionId, actorName, round.id, round.propType, round.correctAnswer, existingPropCount, events);
      }
      s.mistakes += 1;
      const line = pickRandomLine(FUNNY_MISTAKE_LINES.garden, s.mistakes);
      s.funnyEventText = line;
      events.push({ missionId: s.missionId, roomId: s.roomId, kind: "funny", text: line, actorName });
      return { events };
    }

    if (s.mode === "default" && action.actionType === "submit_guess") {
      const round = variant.rounds[record.currentRoundIndex];
      if (!round) return { events };
      if (isGuessMatch(action.value, round.prompt, round.aliases)) {
        return advanceGardenRound(record, sessionId, actorName, round.id, round.propType, round.prompt, existingPropCount, events);
      }
      s.mistakes += 1;
      const line = pickRandomLine(FUNNY_MISTAKE_LINES.garden, s.mistakes);
      s.funnyEventText = line;
      events.push({ missionId: s.missionId, roomId: s.roomId, kind: "funny", text: line, actorName });
      return { events };
    }
  }

  return { events };
}

function advanceGardenRound(
  record: RuntimeMissionRecord,
  sessionId: string,
  actorName: string,
  roundId: string,
  propType: GardenLivingProp["propType"],
  label: string,
  existingPropCount: number,
  events: MissionEventPayload[]
): MissionActionOutcome {
  const s = record.snapshot;
  const variant = DRAWING_VARIANTS[record.variantIndex] ?? DRAWING_VARIANTS[0];
  s.foundIds.push(roundId);
  s.progress += 1;
  s.contributions[sessionId] = (s.contributions[sessionId] ?? 0) + 1;
  record.currentRoundIndex += 1;
  s.currentStepIndex = record.currentRoundIndex;
  s.funnyEventText = `Poof! "${label}" sprang to life in the Garden!`;

  const spot = GARDEN_PROP_SPOTS[existingPropCount % GARDEN_PROP_SPOTS.length];
  const spawnedProp: GardenLivingProp = {
    id: `prop_${roundId}_${Date.now()}`,
    propType,
    label,
    x: spot.x,
    y: spot.y,
  };

  events.push({
    missionId: s.missionId,
    roomId: s.roomId,
    kind: "correct",
    text: `${actorName} guessed "${label}"! A living prop appeared in the Garden!`,
    actorName,
  });

  if (s.progress >= s.maxProgress) {
    s.status = "success";
    const def = MISSION_DEFINITIONS[s.missionId];
    events.push({
      missionId: s.missionId,
      roomId: s.roomId,
      kind: "complete",
      text: `Mission Complete! Unlocked clue: ${def.clueRewardTitle}`,
    });
    return {
      events,
      spawnedProp,
      clearDrawing: true,
      clueUnlocked: { id: def.clueRewardId, title: def.clueRewardTitle },
    };
  }

  // Advance secret prompt to next round
  const nextRound =
    s.mode === "alt"
      ? variant.shadowRounds[record.currentRoundIndex]
      : variant.rounds[record.currentRoundIndex];
  if (nextRound) {
    record.activeSecretPrompt =
      s.mode === "alt"
        ? (nextRound as (typeof variant.shadowRounds)[number]).correctAnswer
        : (nextRound as (typeof variant.rounds)[number]).prompt;
  }

  return { events, spawnedProp, clearDrawing: true };
}

/** Ticks all active mission timers by 1 second. Returns events for transitions/timeouts. */
export function tickMissionSecond(record: RuntimeMissionRecord): MissionEventPayload[] {
  const s = record.snapshot;
  const events: MissionEventPayload[] = [];
  if (s.status !== "active") return events;

  if (s.missionId === "bedroom_phantom_photo" && s.phaseDetail === "observe") {
    s.observeSecondsLeft = Math.max(0, s.observeSecondsLeft - 1);
    if (s.observeSecondsLeft <= 0) {
      s.phaseDetail = "spot";
      events.push({
        missionId: s.missionId,
        roomId: s.roomId,
        kind: "twist",
        text: "Time's up! FLASH — spot the 4 differences in the altered photo!",
      });
    }
    return events;
  }

  s.timerSeconds = Math.max(0, s.timerSeconds - 1);
  if (s.timerSeconds <= 0) {
    s.status = "failed";
    const funnyTimeout: Record<VillaRoomId, string> = {
      kitchen: "BOOM! The soup turned into harmless giant bubbles. Try again for the real recipe!",
      bedroom: "The photograph giggled and hid itself again. Give it another look!",
      garden: "The magic chalk melted into butterflies! Start a fresh sketch anytime.",
      living_room: "Time ran out!",
      mystery_room: "Time ran out!",
    };
    s.funnyEventText = funnyTimeout[s.roomId];
    events.push({
      missionId: s.missionId,
      roomId: s.roomId,
      kind: "failed",
      text: s.funnyEventText,
    });
  }
  return events;
}

/** Builds a client-safe view of active cooking clue/steps (hides future twists for Collector if desired). */
export function getActiveCookingClue(record: RuntimeMissionRecord): {
  currentClue: string;
  stepNumber: number;
  totalSteps: number;
} | null {
  if (record.snapshot.missionId !== "kitchen_impossible_dinner") return null;
  const steps = record.cookingSteps;
  if (!steps) return null;
  const current = steps[record.snapshot.currentStepIndex];
  if (!current) return null;
  return {
    currentClue: current.clue,
    stepNumber: record.snapshot.currentStepIndex + 1,
    totalSteps: steps.length,
  };
}
