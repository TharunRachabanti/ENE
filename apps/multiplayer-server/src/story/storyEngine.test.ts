import { describe, expect, it } from "vitest";
import {
  applyKeySelection,
  buildRelayCluesByPlayer,
  canTriggerSurpriseEvent,
  castFinalVote,
  computeSessionAchievements,
  getCrossTeamHintForClue,
  pickNextSurpriseEvent,
  resolveVoteWinner,
  startSixKeysFinale,
} from "./storyEngine.js";

describe("Story Episode 1 Engine", () => {
  it("provides interconnected cross-team hints for all 3 clues", () => {
    expect(getCrossTeamHintForClue("clue_kitchen_recipe")).toContain("Bedroom");
    expect(getCrossTeamHintForClue("clue_bedroom_silver_key")).toContain("Garden");
    expect(getCrossTeamHintForClue("clue_garden_sketch")).toContain("Kitchen");
  });

  it("blocks Surprise Events during active mini-games and finale", () => {
    expect(canTriggerSurpriseEvent("exploring", false, "idle")).toBe(true);
    expect(canTriggerSurpriseEvent("exploring", true, "idle")).toBe(false);
    expect(canTriggerSurpriseEvent("intro", false, "idle")).toBe(false);
    expect(canTriggerSurpriseEvent("exploring", false, "six_keys")).toBe(false);
    expect(canTriggerSurpriseEvent("exploring", false, "vote")).toBe(false);

    const e1 = pickNextSurpriseEvent("", 1000, 0);
    const e2 = pickNextSurpriseEvent(e1.id, 2000);
    expect(e2.id).not.toBe(e1.id);
    expect(e2.endsAt).toBeGreaterThan(2000);
  });

  it("assigns circular relay clues so no friend holds their own clue in a 6-player finale", () => {
    const six = [
      { sessionId: "p1", displayName: "Sai" },
      { sessionId: "p2", displayName: "Anu" },
      { sessionId: "p3", displayName: "Ravi" },
      { sessionId: "p4", displayName: "Meena" },
      { sessionId: "p5", displayName: "Kiran" },
      { sessionId: "p6", displayName: "John" },
    ];
    const rec = startSixKeysFinale(six, 1.5);
    const clues = buildRelayCluesByPlayer(rec, six);
    expect(Object.keys(clues)).toHaveLength(6);
    for (const p of six) {
      expect(clues[p.sessionId]).toHaveLength(1);
      // Verify circular rule: no player holds their own station's answer
      expect(clues[p.sessionId][0].targetName).not.toBe(p.displayName);
    }

    // Complete all 6 stations (test assisted-retry mismatch first)
    const wrong = applyKeySelection(rec, "p1", 0, rec.requiredSymbols[1], "Sai");
    expect(wrong.activated).toBe(false);
    expect(rec.snapshot.mistakes).toBe(1);

    for (let i = 0; i < 6; i++) {
      const owner = rec.snapshot.stations[i];
      applyKeySelection(rec, owner.ownerSessionId, i, rec.requiredSymbols[i], owner.ownerName);
    }
    expect(rec.snapshot.stage).toBe("vote");
  });

  it("scales Six Keys relay cleanly for 1-player solo testing", () => {
    const solo = [{ sessionId: "s1", displayName: "Solo" }];
    const rec = startSixKeysFinale(solo, 2.2);
    const clues = buildRelayCluesByPlayer(rec, solo);
    expect(clues.s1).toHaveLength(6);
  });

  it("tallies final votes and breaks ties cleanly", () => {
    expect(resolveVoteWinner({ a: "take_treasure", b: "open_tomorrow" })).toBe("open_tomorrow");
    expect(resolveVoteWinner({ a: "take_treasure", b: "take_treasure", c: "open_tomorrow" })).toBe(
      "take_treasure"
    );

    const rec = startSixKeysFinale([{ sessionId: "a", displayName: "A" }], 1);
    rec.snapshot.stage = "vote";
    const r1 = castFinalVote(rec, "a", "take_treasure", 2);
    expect(r1.allVoted).toBe(false);
    const r2 = castFinalVote(rec, "b", "take_treasure", 2);
    expect(r2.allVoted).toBe(true);
    expect(r2.winningEnding).toBe("take_treasure");
    expect(rec.snapshot.stage).toBe("results");
  });

  it("spreads achievements across all active players fairly", () => {
    const awards = computeSessionAchievements([
      {
        sessionId: "p1",
        displayName: "Sai",
        roomsVisited: ["living_room", "kitchen"],
        chatCount: 5,
        emoteCount: 2,
        laughCount: 1,
        kitchenScore: 4,
        bedroomScore: 0,
        gardenScore: 0,
        finaleScore: 1,
      },
      {
        sessionId: "p2",
        displayName: "Anu",
        roomsVisited: ["living_room", "bedroom", "garden"],
        chatCount: 2,
        emoteCount: 6,
        laughCount: 3,
        kitchenScore: 0,
        bedroomScore: 4,
        gardenScore: 1,
        finaleScore: 1,
      },
    ]);
    expect(awards).toHaveLength(7);
    expect(awards.find((a) => a.id === "master_chef")?.winnerName).toBe("Sai");
    expect(awards.find((a) => a.id === "detective")?.winnerName).toBe("Anu");
    expect(awards.find((a) => a.id === "laughing_legend")?.winnerName).toBe("Anu");
    expect(awards.find((a) => a.id === "explorer")?.winnerName).toBe("Anu");
    expect(awards.find((a) => a.id === "best_communicator")?.winnerName).toBe("Sai");
  });
});
