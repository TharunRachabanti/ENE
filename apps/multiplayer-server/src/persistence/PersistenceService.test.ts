import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { PersistenceService } from "./PersistenceService.js";

describe("PersistenceService (local fallback mode)", () => {
  it("falls back cleanly to local mode when Supabase env vars are missing", () => {
    const svc = new PersistenceService(undefined, undefined);
    expect(svc.getMode()).toBe("local");
  });

  it("records full episode lifecycle without Supabase credentials", async () => {
    const svc = new PersistenceService("", "");
    const sessionId = await svc.createSession({
      roomCode: "ABC234",
      episodeId: "the-seventh-guest",
      ownerId: "player-1",
    });

    await svc.recordPlayerJoined({
      sessionId,
      playerId: "player-1",
      displayName: "Sai",
      characterId: "vivek",
    });
    await svc.recordClueUnlocked(sessionId, "clue_kitchen_recipe");
    await svc.recordMissionResult({
      sessionId,
      playerId: "player-1",
      missionId: "kitchen_impossible_dinner",
      score: 4,
      completionStatus: "success",
    });
    await svc.completeSession({
      sessionId,
      episodeId: "the-seventh-guest",
      roomCode: "ABC234",
      endingChoice: "open_tomorrow",
      cluesCount: 3,
      playerNames: ["Sai"],
      achievements: [
        {
          id: "master_chef",
          title: "Master Chef",
          symbol: "👨‍🍳",
          description: "Chef award",
          winnerSessionId: "sock-1",
          winnerName: "Sai",
        },
      ],
      sessionPlayerIdsBySocket: { "sock-1": "player-1" },
    });

    const history = await svc.getPlayerHistory("player-1");
    expect(history.mode).toBe("local");
    expect(history.sessions).toHaveLength(1);
    expect(history.sessions[0].status).toBe("completed");
    expect(history.sessions[0].endingChoice).toBe("open_tomorrow");
    expect(history.achievements).toHaveLength(1);
    expect(history.achievements[0].achievementType).toBe("master_chef");
  });

  it("stores post-session feedback cleanly", async () => {
    const svc = new PersistenceService(undefined, undefined);
    await svc.saveFeedback({
      playerId: "player-1",
      favouriteActivity: "The Impossible Dinner (Kitchen)",
      mostBoringActivity: "",
      everyoneInvolved: "Yes!",
      easyToUnderstand: "Yes!",
      wouldPlayAgain: "Definitely!",
      suggestions: "More funny twists!",
    });
    expect(svc.getLocalFeedbackCount()).toBe(1);
  });
});

describe("SQL Migration 001_initial_schema.sql", () => {
  it("defines all required tables with RLS enabled and no live coordinate columns", () => {
    const sqlPath = resolve(process.cwd(), "database/migrations/001_initial_schema.sql");
    const sql = readFileSync(sqlPath, "utf8");

    const requiredTables = [
      "profiles",
      "game_sessions",
      "session_players",
      "mission_results",
      "clue_collections",
      "achievements",
      "memory_cards",
      "friends",
      "session_feedback",
    ];
    for (const table of requiredTables) {
      expect(sql).toContain(`CREATE TABLE IF NOT EXISTS public.${table}`);
      expect(sql).toContain(`ALTER TABLE public.${table} ENABLE ROW LEVEL SECURITY`);
    }

    // Confirm no per-frame coordinates stored in PostgreSQL
    expect(sql).not.toMatch(/\bpos_x\b|\bpos_y\b|\bvelocity\b/i);
  });
});
