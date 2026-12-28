import { describe, expect, it } from "vitest";
import {
  COOKING_VARIANTS,
  DRAWING_VARIANTS,
  MEMORY_VARIANTS,
  isGuessMatch,
} from "@ene/mission-configs";
import {
  applyMissionAction,
  assignMissionRoles,
  startMissionRecord,
  tickMissionSecond,
} from "./missionEngine.js";

describe("Server Mission Engine", () => {
  it("assigns roles gracefully for solo, pairs, and larger groups", () => {
    expect(assignMissionRoles("kitchen_impossible_dinner", ["s1"])).toEqual({
      s1: "solo_all",
    });
    expect(assignMissionRoles("kitchen_impossible_dinner", ["s1", "s2"])).toEqual({
      s1: "recipe_reader",
      s2: "ingredient_collector",
    });
    expect(assignMissionRoles("garden_living_drawings", ["s1", "s2", "s3", "s4"])).toEqual({
      s1: "artist",
      s2: "guesser",
      s3: "guesser",
      s4: "guesser",
    });
  });

  it("validates Kitchen mission steps, funny mistakes, mid-game twist, and clue unlock", () => {
    const rec = startMissionRecord("kitchen_impossible_dinner", ["reader", "collector"], "default", 0);
    const variant = COOKING_VARIANTS[0];

    // Recipe reader cannot pick ingredients in multiplayer mode
    const blocked = applyMissionAction(rec, "reader", "Reader", {
      missionId: "kitchen_impossible_dinner",
      actionType: "pick_ingredient",
      value: variant.steps[0].ingredientId,
    });
    expect(blocked.events[0].kind).toBe("funny");
    expect(rec.snapshot.progress).toBe(0);

    // Wrong ingredient triggers funny smoke message without failing the mission
    const wrong = applyMissionAction(rec, "collector", "Collector", {
      missionId: "kitchen_impossible_dinner",
      actionType: "pick_ingredient",
      value: "wrong_item",
    });
    expect(wrong.events[0].kind).toBe("funny");
    expect(rec.snapshot.mistakes).toBe(1);
    expect(rec.snapshot.status).toBe("active");

    // Step 1 & 2 succeed and trigger mid-game twist swapping steps 3 and 4
    applyMissionAction(rec, "collector", "Collector", {
      missionId: "kitchen_impossible_dinner",
      actionType: "pick_ingredient",
      value: rec.cookingSteps![0].ingredientId,
    });
    const step2 = applyMissionAction(rec, "collector", "Collector", {
      missionId: "kitchen_impossible_dinner",
      actionType: "pick_ingredient",
      value: rec.cookingSteps![1].ingredientId,
    });
    expect(rec.snapshot.twistTriggered).toBe(true);
    expect(step2.events.some((e) => e.kind === "twist")).toBe(true);

    // Finish remaining steps (using swapped server step list)
    applyMissionAction(rec, "collector", "Collector", {
      missionId: "kitchen_impossible_dinner",
      actionType: "pick_ingredient",
      value: rec.cookingSteps![2].ingredientId,
    });
    const done = applyMissionAction(rec, "collector", "Collector", {
      missionId: "kitchen_impossible_dinner",
      actionType: "pick_ingredient",
      value: rec.cookingSteps![3].ingredientId,
    });
    expect(rec.snapshot.status).toBe("success");
    expect(done.clueUnlocked?.id).toBe("clue_kitchen_recipe");
  });

  it("validates Bedroom observe window, early ready, hotspot spotting, and Silver Key unlock", () => {
    const rec = startMissionRecord("bedroom_phantom_photo", ["p1", "p2"], "default", 0);
    expect(rec.snapshot.phaseDetail).toBe("observe");

    // Early ready transitions immediately to spotting phase
    applyMissionAction(rec, "p1", "Anu", {
      missionId: "bedroom_phantom_photo",
      actionType: "ready_to_spot",
      value: "1",
    });
    expect(rec.snapshot.phaseDetail).toBe("spot");

    // Spot all 4 differences collaboratively
    const hotspots = MEMORY_VARIANTS[0].hotspots;
    let lastOutcome;
    for (let i = 0; i < hotspots.length; i++) {
      lastOutcome = applyMissionAction(rec, i % 2 === 0 ? "p1" : "p2", "Friend", {
        missionId: "bedroom_phantom_photo",
        actionType: "spot_difference",
        value: hotspots[i].id,
      });
    }
    expect(rec.snapshot.status).toBe("success");
    expect(lastOutcome?.clueUnlocked?.id).toBe("clue_bedroom_silver_key");
  });

  it("supports fuzzy Garden guesses, Shadow Match alt mode, and living prop spawning", () => {
    expect(isGuessMatch("cat cooking biriyani!!", "Cat cooking biryani", ["cat chef"])).toBe(true);
    expect(isGuessMatch("unrelated toaster", "Cat cooking biryani", ["cat chef"])).toBe(false);

    // Drawing mode
    const drawRec = startMissionRecord("garden_living_drawings", ["artist", "guesser"], "default", 0);
    const v = DRAWING_VARIANTS[0];
    const r1 = applyMissionAction(drawRec, "guesser", "Ravi", {
      missionId: "garden_living_drawings",
      actionType: "submit_guess",
      value: v.rounds[0].prompt.toUpperCase(),
    });
    expect(r1.spawnedProp?.propType).toBe(v.rounds[0].propType);
    expect(r1.clearDrawing).toBe(true);

    const r2 = applyMissionAction(drawRec, "guesser", "Ravi", {
      missionId: "garden_living_drawings",
      actionType: "submit_guess",
      value: "elephant with umbrella",
    });
    expect(drawRec.snapshot.status).toBe("success");
    expect(r2.clueUnlocked?.id).toBe("clue_garden_sketch");

    // Shadow Match (no-drawing alternative)
    const altRec = startMissionRecord("garden_living_drawings", ["s1"], "alt", 1);
    for (const round of DRAWING_VARIANTS[1].shadowRounds) {
      applyMissionAction(altRec, "s1", "Solo", {
        missionId: "garden_living_drawings",
        actionType: "shadow_answer",
        value: round.correctAnswer,
      });
    }
    expect(altRec.snapshot.status).toBe("success");
  });

  it("fails gracefully with a funny message when the mission timer expires", () => {
    const rec = startMissionRecord("kitchen_impossible_dinner", ["s1"], "default", 0);
    rec.snapshot.timerSeconds = 1;
    const events = tickMissionSecond(rec);
    expect(rec.snapshot.status).toBe("failed");
    expect(events[0].kind).toBe("failed");
    expect(rec.snapshot.funnyEventText.length).toBeGreaterThan(10);
  });
});
