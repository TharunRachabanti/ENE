import { spawn } from "node:child_process";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { Client } = require("../node_modules/@colyseus/sdk");

const PORT = 2594;
const HTTP = `http://localhost:${PORT}`;
const WS = `ws://localhost:${PORT}`;

const COOKING_MAP = {
  "Tears of the chef (makes everyone cry!)": "onion",
  "Snow from the highest mountain": "salt",
  "Golden river guarded by bees": "honey",
  "The angry red vegetable": "chilli",
  "Tiny white vampire repellent": "garlic",
  "A sour yellow sun": "lemon",
  "Leaves that make breath feel breezy": "mint",
  "Blushing red berry pretending to be a veggie": "tomato",
};

const MEMORY_SPOTS = {
  midnight_tea_party: ["spot_lamp", "spot_clock", "spot_teddy", "spot_teacup"],
  shifted_suitcases: ["spot_hat", "spot_frame", "spot_book", "spot_slippers"],
};

async function waitForHealth() {
  for (let i = 0; i < 40; i++) {
    try {
      const r = await fetch(`${HTTP}/health`);
      if (r.ok) return await r.json();
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error("Server health check timed out");
}

function attachListeners(room) {
  room.onMessage("chat_history", () => {});
  room.onMessage("chat_message", () => {});
  room.onMessage("room_transition", () => {});
  room.onMessage("interaction_event", () => {});
  room.onMessage("player_emote", () => {});
  room.onMessage("mission_event", () => {});
  room.onMessage("mission_draw_stroke", () => {});
  room.onMessage("surprise_event", () => {});
}

async function moveToward(room, tx, ty, steps = 55) {
  for (let i = 0; i < steps; i++) {
    const me = room.state.players.get(room.sessionId);
    if (!me) return;
    const dx = tx - me.x;
    const dy = ty - me.y;
    const d = Math.hypot(dx, dy);
    if (d < 46) {
      room.send("move_input", { dx: 0, dy: 0, seq: i + 1 });
      await new Promise((r) => setTimeout(r, 60));
      return;
    }
    room.send("move_input", { dx: dx / d, dy: dy / d, seq: i + 1 });
    await new Promise((r) => setTimeout(r, 55));
  }
  room.send("move_input", { dx: 0, dy: 0, seq: 999 });
}

async function run() {
  const srv = spawn(process.execPath, ["apps/multiplayer-server/dist/index.js"], {
    env: {
      ...process.env,
      PORT: String(PORT),
      RECONNECTION_SECONDS: "10",
      SUPABASE_URL: "",
      SUPABASE_SERVICE_ROLE_KEY: "",
    },
    stdio: ["ignore", "pipe", "pipe"],
  });

  const activeRooms = [];
  try {
    const health = await waitForHealth();
    console.log("[1/6] Health OK:", health.service, "persistenceMode:", health.persistenceMode);

    // Scenario 1: 6 simultaneous players moving, chatting, emoting & transitioning concurrently
    const names = ["Sai", "Anu", "Ravi", "Meena", "Kiran", "John"];
    const chars = ["vivek", "kaushik", "karthik", "uppi", "shirley", "rishi"];
    const serverErrors = [];
    const relayBySid = {};
    let artistSecret = "";

    const hostClient = new Client(WS);
    const host = await hostClient.create("villa", {
      playerId: "stress-1",
      displayName: names[0],
      characterId: chars[0],
    });
    activeRooms.push(host);

    await new Promise((r) => setTimeout(r, 120));
    for (let i = 1; i < 6; i++) {
      const c = new Client(WS);
      const r = await c.joinById(host.roomId, {
        playerId: `stress-${i + 1}`,
        displayName: names[i],
        characterId: chars[i],
      });
      activeRooms.push(r);
    }

    for (const r of activeRooms) {
      attachListeners(r);
      r.onMessage("server_error", (e) => serverErrors.push(e?.message ?? "err"));
      r.onMessage("mission_secret", (p) => (artistSecret = p.prompt));
      r.onMessage("finale_clues", (p) => (relayBySid[r.sessionId] = p.clues));
    }

    await new Promise((r) => setTimeout(r, 200));
    if (host.state.players.size !== 6) {
      throw new Error(`Expected 6 players, got ${host.state.players.size}`);
    }

    // Start episode -> skip intro
    for (const r of activeRooms) r.send("toggle_ready", { ready: true });
    await new Promise((r) => setTimeout(r, 120));
    host.send("start_game", { forcePrototype: false });
    await new Promise((r) => setTimeout(r, 3400));
    host.send("intro_skip");
    await new Promise((r) => setTimeout(r, 150));

    // Concurrent movement, chat, and emotes across all 6 players
    await Promise.all([
      moveToward(activeRooms[0], 145, 446), // Kitchen door
      moveToward(activeRooms[1], 1135, 446), // Bedroom door
      moveToward(activeRooms[2], 640, 610), // Garden door
      moveToward(activeRooms[3], 950, 232), // Mystery door
      (async () => {
        activeRooms[4].send("chat_send", { text: "Checking sofa!", kind: "chat" });
        activeRooms[4].send("emote", { emoteId: "dance" });
      })(),
      (async () => {
        activeRooms[5].send("chat_send", { text: "I'm waving!", kind: "chat" });
        activeRooms[5].send("emote", { emoteId: "wave" });
      })(),
    ]);

    // Transition 4 friends into 4 different rooms simultaneously!
    activeRooms[0].send("enter_door", { doorId: "door_living_to_kitchen" });
    activeRooms[1].send("enter_door", { doorId: "door_living_to_bedroom" });
    activeRooms[2].send("enter_door", { doorId: "door_living_to_garden" });
    activeRooms[3].send("enter_door", { doorId: "door_living_to_mystery" });
    await new Promise((r) => setTimeout(r, 350));

    const roomsSeen = new Set();
    for (const p of host.state.players.values()) roomsSeen.add(p.currentRoom);
    if (roomsSeen.size < 5) {
      throw new Error(`Expected players spread across all 5 rooms, got: ${[...roomsSeen].join(",")}`);
    }
    console.log("[2/6] OK: 6 players active simultaneously across ALL 5 rooms:", [...roomsSeen].join(", "));

    // Scenario 5 (early check): Rate limiting & distant door teleport rejection
    activeRooms[4].send("enter_door", { doorId: "door_living_to_kitchen" }); // invalid from far away
    for (let i = 0; i < 10; i++) {
      activeRooms[4].send("chat_send", { text: `spam ${i}`, kind: "chat" });
    }
    await new Promise((r) => setTimeout(r, 250));
    if (!serverErrors.some((m) => m.toLowerCase().includes("slow down"))) {
      throw new Error("Expected chat rate limiter server_error!");
    }
    const spammerRoom = host.state.players.get(activeRooms[4].sessionId).currentRoom;
    if (spammerRoom !== "living_room") {
      throw new Error("Distant door teleport was NOT rejected!");
    }
    console.log("[3/6] OK: Chat spam rate-limited & distant door teleport rejected.");

    // Scenario 3: Player unexpected drop + reconnection without crashing/duplicating
    const dropPlayer = activeRooms[5];
    const dropPid = "stress-6";
    const reconToken = dropPlayer.reconnectionToken;
    dropPlayer.connection.close(4001); // simulate unexpected network drop
    await new Promise((r) => setTimeout(r, 400));

    const reconClient = new Client(WS);
    const rejoined = await reconClient.reconnect(reconToken);
    attachListeners(rejoined);
    rejoined.onMessage("server_error", (e) => serverErrors.push(e?.message ?? "err"));
    rejoined.onMessage("mission_secret", (p) => (artistSecret = p.prompt));
    rejoined.onMessage("finale_clues", (p) => (relayBySid[rejoined.sessionId] = p.clues));
    activeRooms[5] = rejoined;
    await new Promise((r) => setTimeout(r, 250));

    let dupCount = 0;
    for (const p of host.state.players.values()) {
      if (p.playerId === dropPid) dupCount += 1;
    }
    if (dupCount !== 1 || !host.state.players.get(rejoined.sessionId)?.isConnected) {
      throw new Error(`Reconnection check failed: dupCount=${dupCount}`);
    }
    console.log("[4/6] OK: Disconnected player reconnected cleanly (no crash, no duplicate).");

    // Scenario 4: Mission interruption (start mission, assigned player leaves mid-mission, still completable!)
    activeRooms[1].send("mission_start", { missionId: "bedroom_phantom_photo" });
    await new Promise((r) => setTimeout(r, 150));
    activeRooms[1].send("mission_action", {
      missionId: "bedroom_phantom_photo",
      actionType: "ready_to_spot",
      value: "1",
    });
    await new Promise((r) => setTimeout(r, 150));
    const bv = host.state.missions.get("bedroom_phantom_photo").variantId;
    // Simulate Bedroom detective leaving mid-mission!
    await activeRooms[1].leave(true);
    activeRooms.splice(1, 1);
    await new Promise((r) => setTimeout(r, 200));

    // Another connected friend steps in and finishes the mission cleanly!
    for (const spot of MEMORY_SPOTS[bv]) {
      activeRooms[0].send("mission_action", {
        missionId: "bedroom_phantom_photo",
        actionType: "spot_difference",
        value: spot,
      });
      await new Promise((r) => setTimeout(r, 80));
    }
    if (host.state.missions.get("bedroom_phantom_photo").status !== "success") {
      throw new Error("Mission soft-locked after player disconnect!");
    }
    console.log("[5/6] OK: Mission remained completable after mid-mission player disconnect.");

    // Scenario 2: Room owner disconnect mid-session -> automatic owner transfer!
    const oldOwnerId = host.sessionId;
    await host.leave(true);
    activeRooms.shift();
    await new Promise((r) => setTimeout(r, 250));
    const newHost = activeRooms[0];
    const newOwnerId = newHost.state.ownerSessionId;
    if (!newOwnerId || newOwnerId === oldOwnerId) {
      throw new Error(`Owner transfer failed! old=${oldOwnerId} new=${newOwnerId}`);
    }
    console.log("[6/6] OK: Owner disconnected -> ownership transferred cleanly to:", newOwnerId);

    // Scenario 6: Complete remaining missions -> Six Keys -> Vote -> Play Again reset!
    newHost.send("mission_start", { missionId: "kitchen_impossible_dinner" });
    await new Promise((r) => setTimeout(r, 150));
    const kRoles = JSON.parse(newHost.state.missions.get("kitchen_impossible_dinner").rolesJson);
    const collector =
      activeRooms.find((r) => kRoles[r.sessionId] === "ingredient_collector") ?? newHost;
    for (let i = 0; i < 4; i++) {
      const m = newHost.state.missions.get("kitchen_impossible_dinner");
      collector.send("mission_action", {
        missionId: "kitchen_impossible_dinner",
        actionType: "pick_ingredient",
        value: COOKING_MAP[m.currentClueText],
      });
      await new Promise((r) => setTimeout(r, 90));
    }

    newHost.send("mission_start", { missionId: "garden_living_drawings", mode: "default" });
    await new Promise((r) => setTimeout(r, 150));
    for (let round = 0; round < 2; round++) {
      activeRooms[activeRooms.length - 1].send("mission_action", {
        missionId: "garden_living_drawings",
        actionType: "submit_guess",
        value: artistSecret,
      });
      await new Promise((r) => setTimeout(r, 130));
    }

    newHost.send("finale_open_chest");
    await new Promise((r) => setTimeout(r, 100));
    newHost.send("finale_start_keys");
    await new Promise((r) => setTimeout(r, 200));

    const finale = JSON.parse(newHost.state.finaleJson);
    const allRelays = Object.values(relayBySid).flat().filter(Boolean);
    for (const c of allRelays) {
      const st = finale.stations[c.stationIndex];
      const ownerRoom = activeRooms.find((r) => r.sessionId === st.ownerSessionId) ?? newHost;
      ownerRoom.send("finale_select_key", {
        stationIndex: c.stationIndex,
        symbol: c.requiredSymbol,
      });
      await new Promise((r) => setTimeout(r, 60));
    }
    await new Promise((r) => setTimeout(r, 150));

    for (const r of activeRooms) r.send("finale_vote", { choice: "open_tomorrow" });
    await new Promise((r) => setTimeout(r, 220));
    if (newHost.state.phase !== "final_results") {
      throw new Error(`Expected final_results after vote, got ${newHost.state.phase}`);
    }

    // Play Again reset by the NEW transferred owner!
    const transferredOwnerRoom = activeRooms.find((r) => r.sessionId === newOwnerId);
    transferredOwnerRoom.send("episode_play_again");
    await new Promise((r) => setTimeout(r, 200));
    if (
      newHost.state.phase !== "intro" ||
      JSON.parse(newHost.state.unlockedCluesJson).length !== 0
    ) {
      throw new Error("Play Again failed to reset episode state after owner transfer!");
    }

    // Verify POST /api/reports endpoint + rate limit
    const repRes = await fetch(`${HTTP}/api/reports`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        reporterId: "stress-2",
        reportedPlayerId: "stress-5",
        reportedName: "Kiran",
        roomCode: newHost.state.roomCode,
        reason: "Spamming messages",
        details: "Automated stress test report",
      }),
    });
    if (!repRes.ok) throw new Error("POST /api/reports failed!");
    console.log("[EXTRA] OK: Full replay reset + POST /api/reports safety endpoint verified!");

    for (const r of activeRooms) await r.leave(true);
    console.log("ALL 6-PLAYER STRESS, RESILIENCE & REPLAY TESTS PASSED!");
  } finally {
    srv.kill();
  }
}

run().catch((err) => {
  console.error("Stress test FAILED:", err);
  process.exit(1);
});
