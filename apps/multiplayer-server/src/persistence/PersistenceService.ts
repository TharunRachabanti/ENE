import { randomUUID } from "node:crypto";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type {
  AchievementAward,
  AchievementId,
  EndingChoice,
  PersistentAchievementRecord,
  PlayerHistoryResponse,
  PlayerReportSubmission,
  SessionFeedbackSubmission,
  SessionHistorySummary,
} from "@ene/shared-types";

export interface SessionStartInput {
  roomCode: string;
  episodeId: string;
  ownerId: string | null;
}

export interface SessionPlayerInput {
  sessionId: string;
  playerId: string;
  displayName: string;
  characterId: string;
}

export interface MissionResultInput {
  sessionId: string;
  playerId: string;
  missionId: string;
  score: number;
  completionStatus: "success" | "failed";
}

export interface CompleteSessionInput {
  sessionId: string;
  episodeId: string;
  roomCode: string;
  endingChoice: EndingChoice;
  cluesCount: number;
  playerNames: string[];
  achievements: AchievementAward[];
  sessionPlayerIdsBySocket: Record<string, string>;
}

/**
 * Authoritative server-side persistence layer supporting Supabase PostgreSQL
 * (via service role key — NEVER exposed to browsers) with an automatic safe
 * in-memory fallback when credentials are not yet configured.
 *
 * Strictly excludes live player (x, y) coordinates and private chat messages.
 */
export class PersistenceService {
  private readonly supabase: SupabaseClient | null = null;
  private readonly mode: "supabase" | "local";

  // Local fallback memory store (for zero-config local dev & testing)
  private readonly localSessions = new Map<string, SessionHistorySummary>();
  private readonly localSessionPlayers = new Map<string, Set<string>>();
  private readonly localAchievements: Array<PersistentAchievementRecord & { playerId: string }> = [];
  private readonly localClues = new Map<string, Set<string>>();
  private readonly localMissionResults: MissionResultInput[] = [];
  private readonly localFeedback: SessionFeedbackSubmission[] = [];
  private readonly localReports: PlayerReportSubmission[] = [];

  constructor(
    url = process.env.SUPABASE_URL,
    serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY
  ) {
    const hasCreds = Boolean(url && serviceRoleKey && !url.includes("your-project"));
    if (hasCreds) {
      this.supabase = createClient(url!, serviceRoleKey!, {
        auth: { persistSession: false, autoRefreshToken: false },
      });
      this.mode = "supabase";
      console.log("[ENE Persistence] Connected to Supabase PostgreSQL (service role).");
    } else {
      this.mode = "local";
      console.log(
        "[ENE Persistence] Supabase credentials not configured — running in safe local in-memory mode. Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY to enable PostgreSQL persistence."
      );
    }
  }

  getMode(): "supabase" | "local" {
    return this.mode;
  }

  getLocalFeedbackCount(): number {
    return this.localFeedback.length;
  }

  getLocalReportCount(): number {
    return this.localReports.length;
  }

  async createSession(input: SessionStartInput): Promise<string> {
    const id = randomUUID();
    const nowIso = new Date().toISOString();

    if (this.supabase) {
      const { error } = await this.supabase.from("game_sessions").insert({
        id,
        episode_id: input.episodeId,
        room_code: input.roomCode,
        owner_id: input.ownerId,
        status: "active",
        started_at: nowIso,
      });
      if (error) console.warn("[ENE Persistence] createSession error:", error.message);
      return id;
    }

    this.localSessions.set(id, {
      sessionId: id,
      episodeId: input.episodeId,
      roomCode: input.roomCode,
      endingChoice: null,
      status: "active",
      startedAt: nowIso,
      completedAt: null,
      cluesUnlocked: 0,
      playerNames: [],
    });
    this.localSessionPlayers.set(id, new Set());
    this.localClues.set(id, new Set());
    return id;
  }

  async recordPlayerJoined(input: SessionPlayerInput): Promise<void> {
    if (this.supabase) {
      const { error } = await this.supabase.from("session_players").upsert(
        {
          session_id: input.sessionId,
          player_id: input.playerId,
          display_name: input.displayName,
          character_id: input.characterId,
          participation_status: "active",
          disconnected_at: null,
        },
        { onConflict: "session_id,player_id" }
      );
      if (error) console.warn("[ENE Persistence] recordPlayerJoined error:", error.message);
      return;
    }

    const set = this.localSessionPlayers.get(input.sessionId) ?? new Set<string>();
    set.add(input.playerId);
    this.localSessionPlayers.set(input.sessionId, set);
    const s = this.localSessions.get(input.sessionId);
    if (s && !s.playerNames.includes(input.displayName)) {
      s.playerNames.push(input.displayName);
    }
  }

  async recordPlayerDisconnected(
    sessionId: string,
    playerId: string,
    status: "reconnecting" | "left"
  ): Promise<void> {
    if (this.supabase) {
      const { error } = await this.supabase
        .from("session_players")
        .update({
          disconnected_at: new Date().toISOString(),
          participation_status: status,
        })
        .eq("session_id", sessionId)
        .eq("player_id", playerId);
      if (error) console.warn("[ENE Persistence] recordPlayerDisconnected error:", error.message);
      return;
    }
    void sessionId;
    void playerId;
  }

  async recordClueUnlocked(sessionId: string, clueId: string): Promise<void> {
    if (this.supabase) {
      const { error } = await this.supabase.from("clue_collections").upsert(
        {
          session_id: sessionId,
          clue_id: clueId,
          unlocked_at: new Date().toISOString(),
        },
        { onConflict: "session_id,clue_id" }
      );
      if (error) console.warn("[ENE Persistence] recordClueUnlocked error:", error.message);
      return;
    }

    const clues = this.localClues.get(sessionId) ?? new Set<string>();
    clues.add(clueId);
    this.localClues.set(sessionId, clues);
    const s = this.localSessions.get(sessionId);
    if (s) s.cluesUnlocked = clues.size;
  }

  async recordMissionResult(input: MissionResultInput): Promise<void> {
    if (this.supabase) {
      const { error } = await this.supabase.from("mission_results").insert({
        session_id: input.sessionId,
        player_id: input.playerId,
        mission_id: input.missionId,
        score: Math.max(0, Math.floor(input.score)),
        completion_status: input.completionStatus,
      });
      if (error) console.warn("[ENE Persistence] recordMissionResult error:", error.message);
      return;
    }
    this.localMissionResults.push(input);
  }

  async completeSession(input: CompleteSessionInput): Promise<void> {
    const completedAt = new Date().toISOString();
    const summaryJson = {
      roomCode: input.roomCode,
      cluesCount: input.cluesCount,
      playerNames: input.playerNames,
      achievements: input.achievements.map((a) => ({
        id: a.id,
        title: a.title,
        winnerName: a.winnerName,
      })),
    };

    if (this.supabase) {
      await this.supabase
        .from("game_sessions")
        .update({
          status: "completed",
          ending_choice: input.endingChoice,
          completed_at: completedAt,
        })
        .eq("id", input.sessionId);

      await this.supabase.from("memory_cards").upsert(
        {
          session_id: input.sessionId,
          episode_id: input.episodeId,
          ending_choice: input.endingChoice,
          summary_json: summaryJson,
          image_reference: `generated://memory-card/${input.sessionId}`,
        },
        { onConflict: "session_id" }
      );

      if (input.achievements.length > 0) {
        const rows = input.achievements.map((a) => ({
          session_id: input.sessionId,
          player_id: input.sessionPlayerIdsBySocket[a.winnerSessionId] ?? a.winnerSessionId,
          achievement_type: a.id,
          unlocked_at: completedAt,
        }));
        await this.supabase
          .from("achievements")
          .upsert(rows, { onConflict: "session_id,player_id,achievement_type" });
      }
      return;
    }

    const s = this.localSessions.get(input.sessionId);
    if (s) {
      s.status = "completed";
      s.endingChoice = input.endingChoice;
      s.completedAt = completedAt;
      s.cluesUnlocked = input.cluesCount;
      s.playerNames = [...input.playerNames];
    }

    for (const a of input.achievements) {
      const pid = input.sessionPlayerIdsBySocket[a.winnerSessionId] ?? a.winnerSessionId;
      const exists = this.localAchievements.some(
        (x) =>
          x.sessionId === input.sessionId &&
          x.playerId === pid &&
          x.achievementType === a.id
      );
      if (!exists) {
        this.localAchievements.push({
          playerId: pid,
          sessionId: input.sessionId,
          achievementType: a.id,
          unlockedAt: completedAt,
        });
      }
    }
  }

  async saveFeedback(input: SessionFeedbackSubmission): Promise<void> {
    const clean: SessionFeedbackSubmission = {
      sessionId: input.sessionId,
      playerId: input.playerId.slice(0, 80),
      favouriteActivity: input.favouriteActivity.slice(0, 80),
      mostBoringActivity: input.mostBoringActivity.slice(0, 80),
      everyoneInvolved: input.everyoneInvolved.slice(0, 40),
      easyToUnderstand: input.easyToUnderstand.slice(0, 40),
      wouldPlayAgain: input.wouldPlayAgain.slice(0, 40),
      suggestions: input.suggestions.slice(0, 600),
    };

    if (this.supabase) {
      const { error } = await this.supabase.from("session_feedback").insert({
        session_id: clean.sessionId || null,
        player_id: clean.playerId,
        favourite_activity: clean.favouriteActivity,
        most_boring_activity: clean.mostBoringActivity,
        everyone_involved: clean.everyoneInvolved,
        easy_to_understand: clean.easyToUnderstand,
        would_play_again: clean.wouldPlayAgain,
        suggestions: clean.suggestions,
      });
      if (error) console.warn("[ENE Persistence] saveFeedback error:", error.message);
      return;
    }

    this.localFeedback.push(clean);
  }

  async savePlayerReport(input: PlayerReportSubmission): Promise<void> {
    const clean: PlayerReportSubmission = {
      reporterId: input.reporterId.slice(0, 80),
      reportedPlayerId: input.reportedPlayerId.slice(0, 80),
      reportedName: input.reportedName.slice(0, 40),
      roomCode: input.roomCode ? input.roomCode.slice(0, 12) : undefined,
      reason: input.reason.slice(0, 80),
      details: input.details ? input.details.slice(0, 500) : undefined,
    };

    if (this.supabase) {
      const { error } = await this.supabase.from("player_reports").insert({
        reporter_id: clean.reporterId,
        reported_player_id: clean.reportedPlayerId,
        reported_name: clean.reportedName,
        room_code: clean.roomCode ?? null,
        reason: clean.reason,
        details: clean.details ?? null,
      });
      if (error) console.warn("[ENE Persistence] savePlayerReport error:", error.message);
      return;
    }

    this.localReports.push(clean);
  }

  async getPlayerHistory(playerId: string): Promise<PlayerHistoryResponse> {
    const cleanId = playerId.trim().slice(0, 80);

    if (this.supabase) {
      const [achRes, spRes] = await Promise.all([
        this.supabase
          .from("achievements")
          .select("achievement_type, session_id, unlocked_at")
          .eq("player_id", cleanId)
          .order("unlocked_at", { ascending: false })
          .limit(50),
        this.supabase
          .from("session_players")
          .select(
            "session_id, game_sessions(id, episode_id, room_code, ending_choice, status, started_at, completed_at)"
          )
          .eq("player_id", cleanId)
          .order("joined_at", { ascending: false })
          .limit(20),
      ]);

      const achievements: PersistentAchievementRecord[] = (achRes.data ?? []).map((row) => ({
        achievementType: row.achievement_type as AchievementId,
        sessionId: String(row.session_id),
        unlockedAt: String(row.unlocked_at),
      }));

      const sessions: SessionHistorySummary[] = [];
      for (const row of spRes.data ?? []) {
        const rawGs = (row as unknown as { game_sessions?: Record<string, unknown> | Record<string, unknown>[] | null }).game_sessions;
        const gs = Array.isArray(rawGs) ? rawGs[0] : rawGs;
        if (!gs) continue;
        sessions.push({
          sessionId: String(gs.id),
          episodeId: String(gs.episode_id ?? "the-seventh-guest"),
          roomCode: String(gs.room_code ?? ""),
          endingChoice: (gs.ending_choice as EndingChoice | null) ?? null,
          status: String(gs.status ?? "completed"),
          startedAt: String(gs.started_at),
          completedAt: gs.completed_at ? String(gs.completed_at) : null,
          cluesUnlocked: 0,
          playerNames: [],
        });
      }

      return { mode: "supabase", playerId: cleanId, achievements, sessions };
    }

    const achievements: PersistentAchievementRecord[] = this.localAchievements
      .filter((a) => a.playerId === cleanId)
      .map(({ achievementType, sessionId, unlockedAt }) => ({
        achievementType,
        sessionId,
        unlockedAt,
      }));

    const sessions: SessionHistorySummary[] = [];
    for (const [sid, playerSet] of this.localSessionPlayers.entries()) {
      if (!playerSet.has(cleanId)) continue;
      const summary = this.localSessions.get(sid);
      if (summary) sessions.push(summary);
    }
    sessions.sort((a, b) => b.startedAt.localeCompare(a.startedAt));

    return { mode: "local", playerId: cleanId, achievements, sessions };
  }
}

export const persistenceService = new PersistenceService();
