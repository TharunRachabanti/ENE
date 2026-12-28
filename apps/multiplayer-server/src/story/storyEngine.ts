import {
  ACHIEVEMENT_DEFS,
  CROSS_TEAM_INTEL,
  SIX_KEY_SYMBOLS,
  SURPRISE_EVENTS,
  type SurpriseEventDefinition,
} from "@ene/mission-configs";
import type {
  AchievementAward,
  AchievementId,
  EndingChoice,
  FinaleStateSnapshot,
  KeyStationSnapshot,
  KeySymbol,
  PlayerActivityStats,
  SurpriseEventSnapshot,
} from "@ene/shared-types";

export interface RuntimeFinaleRecord {
  snapshot: FinaleStateSnapshot;
  /** Server-private required symbol for each of the 6 stations. */
  requiredSymbols: KeySymbol[];
}

export function createIdleFinaleRecord(): RuntimeFinaleRecord {
  return {
    requiredSymbols: SIX_KEY_SYMBOLS.map((s) => s.id),
    snapshot: {
      stage: "idle",
      timerSeconds: 300,
      stations: [],
      feedbackText: "",
      mistakes: 0,
      votes: {},
      winningEnding: "",
      achievements: [],
      completedAt: 0,
    },
  };
}

export function startSixKeysFinale(
  players: Array<{ sessionId: string; displayName: string }>,
  shuffleSeed?: number
): RuntimeFinaleRecord {
  const symbols: KeySymbol[] = SIX_KEY_SYMBOLS.map((s) => s.id);
  // Deterministic optional shuffle so tests stay predictable while real games vary
  const requiredSymbols = [...symbols];
  for (let i = requiredSymbols.length - 1; i > 0; i--) {
    const r =
      typeof shuffleSeed === "number"
        ? Math.abs(Math.sin(shuffleSeed + i * 17.3)) % 1
        : Math.random();
    const j = Math.floor(r * (i + 1));
    [requiredSymbols[i], requiredSymbols[j]] = [requiredSymbols[j], requiredSymbols[i]];
  }

  const assigned = players.length > 0 ? players : [{ sessionId: "solo", displayName: "Friend" }];
  const stations: KeyStationSnapshot[] = requiredSymbols.map((_, idx) => {
    const owner = assigned[idx % assigned.length];
    return {
      index: idx,
      ownerSessionId: owner.sessionId,
      ownerName: owner.displayName,
      activated: false,
      selectedSymbol: "",
    };
  });

  return {
    requiredSymbols,
    snapshot: {
      stage: "six_keys",
      timerSeconds: 300,
      stations,
      feedbackText: "Check your secret relay note and guide your teammates to activate all 6 keys!",
      mistakes: 0,
      votes: {},
      winningEnding: "",
      achievements: [],
      completedAt: 0,
    },
  };
}

/**
 * Circular relay clues: each player privately receives the target symbol for
 * ANOTHER player's station(s). In 1-player solo test mode, the player sees all 6.
 */
export function buildRelayCluesByPlayer(
  record: RuntimeFinaleRecord,
  players: Array<{ sessionId: string; displayName: string }>
): Record<string, Array<{ stationIndex: number; targetName: string; requiredSymbol: KeySymbol }>> {
  const result: Record<
    string,
    Array<{ stationIndex: number; targetName: string; requiredSymbol: KeySymbol }>
  > = {};
  if (players.length === 0) return result;

  for (const p of players) result[p.sessionId] = [];

  if (players.length === 1) {
    const solo = players[0];
    result[solo.sessionId] = record.snapshot.stations.map((st, idx) => ({
      stationIndex: idx,
      targetName: st.ownerName,
      requiredSymbol: record.requiredSymbols[idx],
    }));
    return result;
  }

  // Assign each station's clue to the previous player in the circle so nobody holds their own!
  record.snapshot.stations.forEach((st, idx) => {
    const ownerIdx = players.findIndex((p) => p.sessionId === st.ownerSessionId);
    const giverIdx = ownerIdx >= 0 ? (ownerIdx - 1 + players.length) % players.length : idx % players.length;
    const giver = players[giverIdx];
    result[giver.sessionId].push({
      stationIndex: idx,
      targetName: st.ownerName,
      requiredSymbol: record.requiredSymbols[idx],
    });
  });

  return result;
}

export function applyKeySelection(
  record: RuntimeFinaleRecord,
  sessionId: string,
  stationIndex: number,
  symbol: KeySymbol,
  actorName: string
): { activated: boolean; completedAll: boolean; message: string } {
  const s = record.snapshot;
  if (s.stage !== "six_keys") {
    return { activated: false, completedAll: false, message: "The Six Keys aren't active right now." };
  }
  const station = s.stations[stationIndex];
  if (!station) {
    return { activated: false, completedAll: false, message: "Unknown key station." };
  }
  if (station.activated) {
    return { activated: true, completedAll: false, message: `Station ${stationIndex + 1} is already glowing!` };
  }

  // Only allow the station owner (or anyone after 1 mistake? keep strict ownership for >1 player, soft hint)
  const expected = record.requiredSymbols[stationIndex];
  station.selectedSymbol = symbol;

  if (symbol === expected) {
    station.activated = true;
    const symDef = SIX_KEY_SYMBOLS.find((k) => k.id === symbol);
    const allDone = s.stations.every((st) => st.activated);
    if (allDone) {
      s.stage = "vote";
      s.feedbackText = "All six keys shimmer in harmony! Time to make your group's final choice.";
      return {
        activated: true,
        completedAll: true,
        message: "ALL SIX KEYS ACTIVATED! The Mystery Room chest hums with light!",
      };
    }
    const msg = `${actorName} locked in ${symDef?.symbol ?? ""} ${symDef?.label ?? symbol} at Station ${stationIndex + 1}!`;
    s.feedbackText = msg;
    return { activated: true, completedAll: false, message: msg };
  }

  s.mistakes += 1;
  // Assisted retry feedback without permanently blocking!
  const msg =
    s.mistakes >= 3
      ? `Not quite at Station ${stationIndex + 1}! Assisted hint: double-check with the friend holding the note for ${station.ownerName}.`
      : `Station ${stationIndex + 1} chimes playfully — try asking your friends which symbol fits ${station.ownerName}'s lock!`;
  s.feedbackText = msg;
  void sessionId;
  return { activated: false, completedAll: false, message: msg };
}

export function castFinalVote(
  record: RuntimeFinaleRecord,
  sessionId: string,
  choice: EndingChoice,
  totalConnectedPlayers: number
): { allVoted: boolean; winningEnding: EndingChoice | "" } {
  const s = record.snapshot;
  if (s.stage !== "vote") return { allVoted: false, winningEnding: "" };
  s.votes[sessionId] = choice;

  const voteCount = Object.keys(s.votes).length;
  if (voteCount >= Math.max(1, totalConnectedPlayers)) {
    const winner = resolveVoteWinner(s.votes);
    s.winningEnding = winner;
    s.stage = "results";
    s.completedAt = Date.now();
    return { allVoted: true, winningEnding: winner };
  }
  return { allVoted: false, winningEnding: "" };
}

export function resolveVoteWinner(votes: Record<string, EndingChoice>): EndingChoice {
  let take = 0;
  let open = 0;
  for (const v of Object.values(votes)) {
    if (v === "take_treasure") take += 1;
    else open += 1;
  }
  // Ties break warmly toward "open_tomorrow"
  return take > open ? "take_treasure" : "open_tomorrow";
}

export function canTriggerSurpriseEvent(
  phase: string,
  anyMissionActive: boolean,
  finaleStage: FinaleStateSnapshot["stage"]
): boolean {
  if (phase !== "exploring") return false;
  if (anyMissionActive) return false;
  if (finaleStage === "six_keys" || finaleStage === "vote") return false;
  return true;
}

export function pickNextSurpriseEvent(
  lastEventId: string,
  now = Date.now(),
  forcedIndex?: number
): SurpriseEventSnapshot {
  let chosen: SurpriseEventDefinition;
  if (typeof forcedIndex === "number") {
    chosen = SURPRISE_EVENTS[Math.abs(forcedIndex) % SURPRISE_EVENTS.length];
  } else {
    const pool = SURPRISE_EVENTS.filter((e) => e.id !== lastEventId);
    chosen = pool[Math.floor(Math.random() * pool.length)] ?? SURPRISE_EVENTS[0];
  }
  return {
    id: chosen.id,
    title: chosen.title,
    message: chosen.message,
    symbol: chosen.symbol,
    endsAt: now + chosen.durationMs,
  };
}

export function getCrossTeamHintForClue(clueId: string): string | null {
  return CROSS_TEAM_INTEL.find((c) => c.clueId === clueId)?.crossTeamHint ?? null;
}

/**
 * Computes fun, fair session achievements so EVERY active player receives
 * recognition rather than rewarding only a single top scorer.
 */
export function computeSessionAchievements(statsList: PlayerActivityStats[]): AchievementAward[] {
  if (statsList.length === 0) return [];

  const awards: AchievementAward[] = [];
  const usedPlayers = new Map<string, number>();
  for (const p of statsList) usedPlayers.set(p.sessionId, 0);

  const pickWinner = (scoreFn: (p: PlayerActivityStats) => number): PlayerActivityStats => {
    const sorted = [...statsList].sort((a, b) => {
      const diff = scoreFn(b) - scoreFn(a);
      if (diff !== 0) return diff;
      // Spread awards across everyone so no one leaves empty-handed!
      return (usedPlayers.get(a.sessionId) ?? 0) - (usedPlayers.get(b.sessionId) ?? 0);
    });
    const winner = sorted[0];
    usedPlayers.set(winner.sessionId, (usedPlayers.get(winner.sessionId) ?? 0) + 1);
    return winner;
  };

  const assign = (id: AchievementId, scoreFn: (p: PlayerActivityStats) => number) => {
    const def = ACHIEVEMENT_DEFS[id];
    const w = pickWinner(scoreFn);
    awards.push({
      id: def.id,
      title: def.title,
      symbol: def.symbol,
      description: def.description,
      winnerSessionId: w.sessionId,
      winnerName: w.displayName,
    });
  };

  assign("master_chef", (p) => p.kitchenScore);
  assign("detective", (p) => p.bedroomScore);
  assign("artist", (p) => p.gardenScore);
  assign("team_hero", (p) => p.finaleScore);
  assign("laughing_legend", (p) => p.laughCount * 2 + p.emoteCount);
  assign("explorer", (p) => p.roomsVisited.length);
  assign("best_communicator", (p) => p.chatCount);

  return awards;
}
