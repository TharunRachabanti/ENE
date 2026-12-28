import { randomUUID } from "node:crypto";
import { CloseCode, Room, type Client } from "colyseus";
import {
  EMOTE_BY_ID,
  EPISODE_ONE,
  FINALE_EMPTY_CHEST_MESSAGE,
  LIVING_ROOM_LAYOUT,
  MISSION_DEFINITIONS,
  QUICK_MESSAGE_BY_ID,
  ROOM_LAYOUTS,
  SIX_KEY_SYMBOLS,
} from "@ene/mission-configs";
import {
  ENE_CONSTANTS,
  isValidStickerId,
  STICKER_BY_ID,
  type ChatMessagePayload,
  type ChatSendMessage,
  type EmoteMessage,
  type EndingChoice,
  type EnterDoorMessage,
  type GardenLivingProp,
  type InteractMessage,
  type KeySymbol,
  type MissionActionMessage,
  type MissionBriefingMessage,
  type MissionDrawStrokeMessage,
  type MissionId,
  type MissionStartMessage,
  type MoveInputMessage,
  type PlayerActivityStats,
  type RoomTransitionEvent,
  type SelectProfileMessage,
  type StickerBroadcastPayload,
  type SurpriseEventSnapshot,
  type VillaRoomId,
} from "@ene/shared-types";
import {
  applyKeySelection,
  buildRelayCluesByPlayer,
  canTriggerSurpriseEvent,
  castFinalVote,
  computeSessionAchievements,
  createIdleFinaleRecord,
  getCrossTeamHintForClue,
  pickNextSurpriseEvent,
  startSixKeysFinale,
  type RuntimeFinaleRecord,
} from "../story/storyEngine.js";
import { persistenceService } from "../persistence/PersistenceService.js";
import {
  SlidingWindowRateLimiter,
  distance,
  generateRoomCode,
  normalizeRoomCode,
  resolvePosition,
  sanitizeChatMessage,
  sanitizeDisplayName,
} from "@ene/utilities";
import { MissionState, PlayerState, VillaState } from "../state/VillaState.js";
import {
  applyMissionAction,
  createIdleMissionRecord,
  getActiveCookingClue,
  isValidMissionId,
  openMissionBriefing,
  startMissionRecord,
  tickMissionSecond,
  type RuntimeMissionRecord,
} from "../missions/missionEngine.js";
import {
  isFiniteNumber,
  isValidAccessoryId,
  isValidCharacterId,
  isValidEmoteId,
  isValidOutfitId,
  isValidQuickMessageId,
  isValidVillaRoomId,
} from "../validation/validators.js";

export interface VillaRoomJoinOptions {
  roomCode?: string;
  playerId?: string;
  displayName?: string;
  characterId?: string;
  outfitId?: string;
  accessoryId?: string;
}

const activeRoomsByCode = new Map<string, string>();
const roomSnapshotRegistry = new Map<
  string,
  { roomId: string; roomCode: string; playerCount: number; maxPlayers: number; phase: string }
>();

export function lookupRoomByCode(code: string) {
  const normalized = normalizeRoomCode(code);
  const roomId = activeRoomsByCode.get(normalized);
  if (!roomId) return null;
  return roomSnapshotRegistry.get(roomId) ?? null;
}

function allocateUniqueRoomCode(requested?: string): string {
  const normalized = requested ? normalizeRoomCode(requested) : "";
  if (normalized.length === ENE_CONSTANTS.ROOM_CODE_LENGTH && !activeRoomsByCode.has(normalized)) {
    return normalized;
  }
  for (let i = 0; i < 40; i++) {
    const candidate = generateRoomCode();
    if (!activeRoomsByCode.has(candidate)) {
      return candidate;
    }
  }
  throw new Error("Could not allocate unique room code.");
}

export class VillaRoom extends Room<{ state: VillaState }> {
  maxClients = ENE_CONSTANTS.MAX_PLAYERS;
  autoDispose = true;

  private readonly chatLimiter = new SlidingWindowRateLimiter(6, 4000);
  private readonly emoteLimiter = new SlidingWindowRateLimiter(4, 2500);
  private readonly stickerLimiter = new SlidingWindowRateLimiter(5, 3500);
  private readonly interactLimiter = new SlidingWindowRateLimiter(8, 2500);
  private readonly drawLimiter = new SlidingWindowRateLimiter(35, 1000);
  private readonly chatHistory: ChatMessagePayload[] = [];
  private readonly playerInputs = new Map<string, { dx: number; dy: number; lastMoveAt: number }>();
  private readonly lastTransitionAt = new Map<string, number>();
  private readonly runtimeMissions = new Map<MissionId, RuntimeMissionRecord>();
  private readonly unlockedClues = new Set<string>();
  private readonly gardenProps: GardenLivingProp[] = [];
  private readonly activityStats = new Map<string, PlayerActivityStats>();
  private finaleRecord: RuntimeFinaleRecord = createIdleFinaleRecord();
  private activeSurprise: SurpriseEventSnapshot | null = null;
  private lastSurpriseId = "";
  private nextSurpriseAt = Date.now() + 42_000;
  private persistentSessionId = "";
  private missionTickTimer: ReturnType<typeof setInterval> | null = null;
  private readonly lastDtTick = 1000 / 20; // 20 Hz simulation tick
  private countdownTimer: ReturnType<typeof setInterval> | null = null;
  private reconnectionSeconds: number = ENE_CONSTANTS.RECONNECTION_SECONDS;

  onCreate(options: VillaRoomJoinOptions): void {
    const envRecon = Number(process.env.RECONNECTION_SECONDS);
    if (Number.isFinite(envRecon) && envRecon >= 5 && envRecon <= 180) {
      this.reconnectionSeconds = envRecon;
    }

    const roomCode = allocateUniqueRoomCode(options?.roomCode);
    const state = new VillaState();
    state.roomCode = roomCode;
    state.phase = "lobby";
    state.maxPlayers = ENE_CONSTANTS.MAX_PLAYERS;
    this.setState(state);

    activeRoomsByCode.set(roomCode, this.roomId);
    this.setPrivate(true);
    this.updateRegistry();
    this.registerMetadata(roomCode);

    // Register authoritative message handlers
    this.onMessage("select_profile", (client, msg: SelectProfileMessage) => {
      this.handleSelectProfile(client, msg);
    });
    this.onMessage("toggle_ready", (client, msg: { ready?: boolean }) => {
      this.handleToggleReady(client, msg);
    });
    this.onMessage("start_game", (client, msg: { forcePrototype?: boolean }) => {
      this.handleStartGame(client, Boolean(msg?.forcePrototype));
    });
    this.onMessage("return_lobby", (client) => {
      this.handleReturnLobby(client);
    });
    this.onMessage("move_input", (client, msg: MoveInputMessage) => {
      this.handleMoveInput(client, msg);
    });
    this.onMessage("chat_send", (client, msg: ChatSendMessage) => {
      this.handleChatSend(client, msg);
    });
    this.onMessage("emote", (client, msg: EmoteMessage) => {
      this.handleEmote(client, msg);
    });
    this.onMessage("send_sticker", (client, msg: { stickerId?: string }) => {
      this.handleSendSticker(client, msg);
    });
    this.onMessage("interact", (client, msg: InteractMessage) => {
      this.handleInteract(client, msg);
    });
    this.onMessage("enter_door", (client, msg: EnterDoorMessage) => {
      this.handleEnterDoor(client, msg);
    });
    this.onMessage("mission_open_briefing", (client, msg: MissionBriefingMessage) => {
      this.handleMissionOpenBriefing(client, msg);
    });
    this.onMessage("mission_start", (client, msg: MissionStartMessage) => {
      this.handleMissionStart(client, msg);
    });
    this.onMessage("mission_action", (client, msg: MissionActionMessage) => {
      this.handleMissionAction(client, msg);
    });
    this.onMessage("mission_draw_stroke", (client, msg: MissionDrawStrokeMessage) => {
      this.handleMissionDrawStroke(client, msg);
    });
    this.onMessage("mission_dismiss_results", (client, msg: MissionBriefingMessage) => {
      this.handleMissionDismissResults(client, msg);
    });
    this.onMessage("intro_skip", () => {
      if (this.state.phase === "intro") {
        this.state.phase = "exploring";
        this.nextSurpriseAt = Date.now() + 38_000;
        this.broadcastSystemMessage(
          "Explore all 5 rooms! Complete the Kitchen, Bedroom & Garden challenges to unlock the Mystery Room chest."
        );
      }
    });
    this.onMessage("finale_open_chest", () => {
      this.handleOpenMysteryChest();
    });
    this.onMessage("finale_start_keys", () => {
      this.handleStartSixKeys();
    });
    this.onMessage("finale_select_key", (client, msg: { stationIndex: number; symbol: KeySymbol }) => {
      this.handleSelectKey(client, msg);
    });
    this.onMessage("finale_vote", (client, msg: { choice: EndingChoice }) => {
      this.handleFinalVote(client, msg);
    });
    this.onMessage("episode_play_again", (client) => {
      if (this.state.ownerSessionId !== client.sessionId) return;
      this.resetEpisodeForReplay();
    });
    this.onMessage("trigger_surprise_event", (_client, msg?: { index?: number }) => {
      this.tryFireSurpriseEvent(true, msg?.index);
    });

    // Lightweight validated WebRTC audio-only mesh signaling
    this.onMessage("voice_join", (client) => {
      const p = this.state.players.get(client.sessionId);
      if (!p) return;
      p.voiceJoined = true;
      p.voiceMuted = false;
      p.voiceSpeaking = false;
      this.broadcast("voice_peer_joined", { sessionId: client.sessionId }, { except: client });
    });
    this.onMessage("voice_leave", (client) => {
      const p = this.state.players.get(client.sessionId);
      if (!p) return;
      p.voiceJoined = false;
      p.voiceMuted = true;
      p.voiceSpeaking = false;
      this.broadcast("voice_peer_left", { sessionId: client.sessionId }, { except: client });
    });
    this.onMessage("voice_mute_state", (client, msg: { muted?: boolean }) => {
      const p = this.state.players.get(client.sessionId);
      if (!p) return;
      p.voiceMuted = Boolean(msg?.muted);
      if (p.voiceMuted) p.voiceSpeaking = false;
    });
    this.onMessage("voice_speaking", (client, msg: { speaking?: boolean }) => {
      const p = this.state.players.get(client.sessionId);
      if (!p) return;
      p.voiceSpeaking = p.voiceJoined && !p.voiceMuted && Boolean(msg?.speaking);
    });
    this.onMessage(
      "voice_signal",
      (
        client,
        msg: {
          targetSessionId?: string;
          signalType?: "offer" | "answer" | "ice";
          payload?: unknown;
        }
      ) => {
        if (!msg || typeof msg.targetSessionId !== "string") return;
        if (msg.signalType !== "offer" && msg.signalType !== "answer" && msg.signalType !== "ice") {
          return;
        }
        const target = this.clients.find((c) => c.sessionId === msg.targetSessionId);
        if (!target) return;
        target.send("voice_signal", {
          fromSessionId: client.sessionId,
          signalType: msg.signalType,
          payload: msg.payload,
        });
      }
    );

    this.state.finaleJson = JSON.stringify(this.finaleRecord.snapshot);

    // Initialize all 3 cooperative villa missions cleanly in idle state
    (Object.keys(MISSION_DEFINITIONS) as MissionId[]).forEach((id) => {
      const rec = createIdleMissionRecord(id);
      this.runtimeMissions.set(id, rec);
      this.syncMissionToState(rec);
    });

    this.missionTickTimer = setInterval(() => this.tickMissions(), 1000);

    // Server-authoritative simulation tick (movement + emote expiry)
    this.setSimulationInterval((deltaTime) => this.tick(deltaTime), this.lastDtTick);
    console.log(`[ENE] VillaRoom created: roomId=${this.roomId} code=${roomCode}`);
  }

  onJoin(client: Client, options: VillaRoomJoinOptions): void {
    const requestedPlayerId =
      typeof options?.playerId === "string" && options.playerId.trim().length >= 4
        ? options.playerId.trim().slice(0, 64)
        : randomUUID();

    // Duplicate connection protection: kick older session if same playerId reconnects fresh
    for (const [existingSessionId, existingPlayer] of this.state.players.entries()) {
      if (existingPlayer.playerId === requestedPlayerId && existingSessionId !== client.sessionId) {
        const oldClient = this.clients.find((c) => c.sessionId === existingSessionId);
        if (oldClient) {
          oldClient.leave(CloseCode.CONSENTED, "Duplicate session replaced");
        }
        this.state.players.delete(existingSessionId);
      }
    }

    const slotIndex = this.state.players.size % LIVING_ROOM_LAYOUT.spawnPoints.length;
    const spawn = LIVING_ROOM_LAYOUT.spawnPoints[slotIndex];

    const player = new PlayerState();
    player.sessionId = client.sessionId;
    player.playerId = requestedPlayerId;
    player.displayName = sanitizeDisplayName(options?.displayName ?? "Guest");
    player.characterId = isValidCharacterId(options?.characterId) ? options.characterId : "fox";
    player.outfitId = isValidOutfitId(options?.outfitId) ? options.outfitId : "classic";
    player.accessoryId = isValidAccessoryId(options?.accessoryId) ? options.accessoryId : "none";
    player.x = spawn.x;
    player.y = spawn.y;
    player.vx = 0;
    player.vy = 0;
    player.facing = "right";
    player.anim = "idle";
    player.currentRoom = "living_room";
    player.isReady = false;
    player.isConnected = true;

    const hasOwner =
      Boolean(this.state.ownerSessionId) && this.state.players.has(this.state.ownerSessionId);
    if (!hasOwner) {
      this.state.ownerSessionId = client.sessionId;
      player.isOwner = true;
    }

    this.state.players.set(client.sessionId, player);
    this.playerInputs.set(client.sessionId, { dx: 0, dy: 0, lastMoveAt: Date.now() });
    if (this.persistentSessionId) {
      void persistenceService.recordPlayerJoined({
        sessionId: this.persistentSessionId,
        playerId: requestedPlayerId,
        displayName: player.displayName,
        characterId: player.characterId,
      });
    }
    this.activityStats.set(client.sessionId, {
      sessionId: client.sessionId,
      displayName: player.displayName,
      roomsVisited: ["living_room"],
      chatCount: 0,
      emoteCount: 0,
      laughCount: 0,
      kitchenScore: 0,
      bedroomScore: 0,
      gardenScore: 0,
      finaleScore: 0,
    });

    // Send recent chat history to joining player
    client.send("chat_history", this.chatHistory);
    this.broadcastSystemMessage(`${player.displayName} arrived at the villa!`);
    this.updateRegistry();
  }

  async onLeave(client: Client, code?: number): Promise<void> {
    const player = this.state.players.get(client.sessionId);
    if (!player) return;

    const consented = code === CloseCode.CONSENTED;
    player.isConnected = false;
    this.playerInputs.delete(client.sessionId);
    this.updateRegistry();
    if (this.persistentSessionId) {
      void persistenceService.recordPlayerDisconnected(
        this.persistentSessionId,
        player.playerId,
        consented ? "left" : "reconnecting"
      );
    }

    if (consented) {
      this.removePlayer(client.sessionId);
      return;
    }

    try {
      this.broadcastSystemMessage(`${player.displayName} lost connection. Waiting to reconnect...`);
      await this.allowReconnection(client, this.reconnectionSeconds);
      player.isConnected = true;
      this.playerInputs.set(client.sessionId, { dx: 0, dy: 0, lastMoveAt: Date.now() });
      this.broadcastSystemMessage(`${player.displayName} is back!`);
      this.updateRegistry();
    } catch {
      this.removePlayer(client.sessionId);
    }
  }

  onDispose(): void {
    this.clearCountdown();
    if (this.missionTickTimer) {
      clearInterval(this.missionTickTimer);
      this.missionTickTimer = null;
    }
    activeRoomsByCode.delete(this.state.roomCode);
    roomSnapshotRegistry.delete(this.roomId);
    console.log(`[ENE] VillaRoom disposed: roomId=${this.roomId} code=${this.state.roomCode}`);
  }

  private removePlayer(sessionId: string): void {
    const player = this.state.players.get(sessionId);
    const name = player?.displayName ?? "A friend";
    const wasOwner = this.state.ownerSessionId === sessionId;

    this.state.players.delete(sessionId);
    this.playerInputs.delete(sessionId);
    this.lastTransitionAt.delete(sessionId);
    this.broadcast("voice_peer_left", { sessionId });
    this.chatLimiter.clear(sessionId);
    this.emoteLimiter.clear(sessionId);
    this.stickerLimiter.clear(sessionId);
    this.interactLimiter.clear(sessionId);
    this.drawLimiter.clear(sessionId);

    if (wasOwner) {
      let nextOwnerId = "";
      for (const [id, p] of this.state.players.entries()) {
        if (p.isConnected) {
          nextOwnerId = id;
          break;
        }
      }
      if (!nextOwnerId) {
        const firstKey = this.state.players.keys().next().value;
        nextOwnerId = typeof firstKey === "string" ? firstKey : "";
      }
      this.state.ownerSessionId = nextOwnerId;
      if (nextOwnerId) {
        const nextOwner = this.state.players.get(nextOwnerId);
        if (nextOwner) {
          nextOwner.isOwner = true;
          this.broadcastSystemMessage(`${nextOwner.displayName} is now the room host.`);
        }
      }
    }

    this.broadcastSystemMessage(`${name} left the villa.`);
    this.updateRegistry();
  }

  private handleSelectProfile(client: Client, msg: SelectProfileMessage): void {
    const player = this.state.players.get(client.sessionId);
    if (!player || !msg) return;

    if (typeof msg.displayName === "string") {
      player.displayName = sanitizeDisplayName(msg.displayName);
    }
    if (isValidCharacterId(msg.characterId)) {
      player.characterId = msg.characterId;
    }
    if (isValidOutfitId(msg.outfitId)) {
      player.outfitId = msg.outfitId;
    }
    if (isValidAccessoryId(msg.accessoryId)) {
      player.accessoryId = msg.accessoryId;
    }
  }

  private handleToggleReady(client: Client, msg: { ready?: boolean }): void {
    const player = this.state.players.get(client.sessionId);
    if (!player || this.state.phase !== "lobby") return;
    player.isReady = typeof msg?.ready === "boolean" ? msg.ready : !player.isReady;
  }

  private handleStartGame(client: Client, forcePrototype: boolean): void {
    if (this.state.ownerSessionId !== client.sessionId) {
      client.send("server_error", { message: "Only the room owner can start the session." });
      return;
    }
    if (this.state.phase !== "lobby") return;

    const connectedPlayers = Array.from(this.state.players.values()).filter(
      (p: PlayerState) => p.isConnected
    );
    const readyCount = connectedPlayers.filter((p: PlayerState) => p.isReady).length;

    if (!forcePrototype) {
      if (connectedPlayers.length < ENE_CONSTANTS.MIN_PLAYERS_FULL_ADVENTURE) {
        client.send("server_error", {
          message: `Need at least ${ENE_CONSTANTS.MIN_PLAYERS_FULL_ADVENTURE} players for the full adventure, or use "Enter Living Room Now".`,
        });
        return;
      }
      if (readyCount < connectedPlayers.length) {
        client.send("server_error", { message: "Everyone must press Ready first." });
        return;
      }
    }

    this.clearCountdown();
    this.state.countdownRemaining = ENE_CONSTANTS.START_COUNTDOWN_SECONDS;
    this.broadcastSystemMessage("Opening the villa doors...");

    this.countdownTimer = setInterval(() => {
      this.state.countdownRemaining = Math.max(0, this.state.countdownRemaining - 1);
      if (this.state.countdownRemaining <= 0) {
        this.clearCountdown();
        this.state.phase = "intro";
        this.broadcastSystemMessage("Episode 1: The Seventh Guest begins!");
        this.updateRegistry();
        void this.initializePersistentSession();
      }
    }, 1000);
  }

  private handleReturnLobby(client: Client): void {
    if (this.state.ownerSessionId !== client.sessionId) return;
    this.clearCountdown();
    this.state.phase = "lobby";
    this.state.countdownRemaining = 0;
    for (const p of this.state.players.values()) {
      p.isReady = false;
      p.seatedAtId = "";
      p.anim = "idle";
    }
    this.updateRegistry();
  }

  private handleMoveInput(client: Client, msg: MoveInputMessage): void {
    const player = this.state.players.get(client.sessionId);
    if (!player || !msg) return;
    if (!isFiniteNumber(msg.dx) || !isFiniteNumber(msg.dy)) return;

    const len = Math.hypot(msg.dx, msg.dy);
    const dx = len > 1 ? msg.dx / len : msg.dx;
    const dy = len > 1 ? msg.dy / len : msg.dy;

    const inputState = this.playerInputs.get(client.sessionId) ?? {
      dx: 0,
      dy: 0,
      lastMoveAt: Date.now(),
    };
    inputState.dx = Math.max(-1, Math.min(1, dx));
    inputState.dy = Math.max(-1, Math.min(1, dy));
    inputState.lastMoveAt = Date.now();
    this.playerInputs.set(client.sessionId, inputState);

    if (isFiniteNumber(msg.seq) && msg.seq >= player.lastInputSeq) {
      player.lastInputSeq = msg.seq;
    }

    if (Math.abs(dx) > 0.05 || Math.abs(dy) > 0.05) {
      player.seatedAtId = "";
      if (dx < -0.05) player.facing = "left";
      if (dx > 0.05) player.facing = "right";
    }
  }

  private handleChatSend(client: Client, msg: ChatSendMessage): void {
    const player = this.state.players.get(client.sessionId);
    if (!player || !msg) return;
    if (!this.chatLimiter.allow(client.sessionId)) {
      client.send("server_error", { message: "Slow down a bit! Too many messages." });
      return;
    }

    let text = "";
    let kind: ChatMessagePayload["kind"] = "chat";
    if (msg.kind === "quick" && isValidQuickMessageId(msg.quickId)) {
      const quick = QUICK_MESSAGE_BY_ID[msg.quickId];
      text = `${quick.icon} ${quick.text}`;
      kind = "quick";
    } else if (typeof msg.text === "string") {
      text = sanitizeChatMessage(msg.text);
    }

    if (!text) return;

    const payload: ChatMessagePayload = {
      id: randomUUID(),
      sessionId: client.sessionId,
      senderName: player.displayName,
      characterId: isValidCharacterId(player.characterId) ? player.characterId : "fox",
      text,
      kind,
      timestamp: Date.now(),
    };

    this.chatHistory.push(payload);
    if (this.chatHistory.length > 50) {
      this.chatHistory.shift();
    }
    const stat = this.activityStats.get(client.sessionId);
    if (stat) stat.chatCount += 1;
    this.broadcast("chat_message", payload);
  }

  private handleEmote(client: Client, msg: EmoteMessage): void {
    const player = this.state.players.get(client.sessionId);
    if (!player || !msg || !isValidEmoteId(msg.emoteId)) return;
    if (!this.emoteLimiter.allow(client.sessionId)) return;

    const def = EMOTE_BY_ID[msg.emoteId];
    player.activeEmote = def.id;
    player.emoteUntil = Date.now() + def.durationMs;
    player.anim = player.seatedAtId ? "sit" : def.animation;
    const stat = this.activityStats.get(client.sessionId);
    if (stat) {
      stat.emoteCount += 1;
      if (def.id === "laugh") stat.laughCount += 1;
    }
    this.broadcast("player_emote", { sessionId: client.sessionId, emoteId: def.id });
  }

  private handleSendSticker(client: Client, msg: { stickerId?: string }): void {
    const player = this.state.players.get(client.sessionId);
    if (!player || !msg || !isValidStickerId(msg.stickerId)) {
      client.send("server_error", { message: "Invalid sticker selection." });
      return;
    }
    if (!this.stickerLimiter.allow(client.sessionId)) {
      client.send("server_error", { message: "Whoa, easy on the stickers ra! Try again in a moment." });
      return;
    }

    const def = STICKER_BY_ID[msg.stickerId];
    const payload: StickerBroadcastPayload = {
      id: randomUUID(),
      sessionId: client.sessionId,
      playerId: player.playerId,
      playerName: player.displayName,
      stickerId: def.id,
      timestamp: Date.now(),
    };
    const stat = this.activityStats.get(client.sessionId);
    if (stat) stat.emoteCount += 1;
    this.broadcast("player_sticker", payload);
  }

  private handleEnterDoor(client: Client, msg: EnterDoorMessage): void {
    const player = this.state.players.get(client.sessionId);
    if (!player || !msg || typeof msg.doorId !== "string") return;

    const now = Date.now();
    const prev = this.lastTransitionAt.get(client.sessionId) ?? 0;
    if (now - prev < 650) return;

    const currentRoomId: VillaRoomId = isValidVillaRoomId(player.currentRoom)
      ? player.currentRoom
      : "living_room";
    const roomLayout = ROOM_LAYOUTS[currentRoomId];
    const door = roomLayout.doors.find((d) => d.id === msg.doorId);
    if (!door) return;

    const cx = door.x + door.width / 2;
    const cy = door.y + door.height / 2;
    const maxDist = Math.max(door.width, door.height) + 100;
    if (distance(player.x, player.y, cx, cy) > maxDist) return;

    const targetLayout = ROOM_LAYOUTS[door.targetRoom];
    if (!targetLayout) return;

    const safe = resolvePosition(
      door.targetX,
      door.targetY,
      door.targetX,
      door.targetY,
      ENE_CONSTANTS.PLAYER_RADIUS,
      targetLayout.walkBounds,
      targetLayout.colliders
    );

    this.lastTransitionAt.set(client.sessionId, now);
    this.playerInputs.set(client.sessionId, { dx: 0, dy: 0, lastMoveAt: now });
    player.currentRoom = door.targetRoom;
    player.x = safe.x;
    player.y = safe.y;
    player.vx = 0;
    player.vy = 0;
    player.seatedAtId = "";
    player.anim = "idle";

    const stat = this.activityStats.get(client.sessionId);
    if (stat && !stat.roomsVisited.includes(door.targetRoom)) {
      stat.roomsVisited.push(door.targetRoom);
    }

    const evt: RoomTransitionEvent = {
      sessionId: client.sessionId,
      fromRoom: currentRoomId,
      toRoom: door.targetRoom,
      x: safe.x,
      y: safe.y,
      doorId: door.id,
    };
    this.broadcast("room_transition", evt);
  }

  private handleInteract(client: Client, msg: InteractMessage): void {
    const player = this.state.players.get(client.sessionId);
    if (!player || !msg || typeof msg.objectId !== "string") return;
    if (!this.interactLimiter.allow(client.sessionId)) return;

    const currentRoomId: VillaRoomId = isValidVillaRoomId(player.currentRoom)
      ? player.currentRoom
      : "living_room";
    const roomLayout = ROOM_LAYOUTS[currentRoomId];

    // Allow using a door via interact as well
    const doorMatch = roomLayout.doors.find((d) => d.id === msg.objectId);
    if (doorMatch) {
      this.handleEnterDoor(client, { doorId: doorMatch.id });
      return;
    }

    const obj = roomLayout.interactables.find((i) => i.id === msg.objectId);
    if (!obj) return;

    const cx = obj.x + obj.width / 2;
    const cy = obj.y + obj.height / 2;
    if (distance(player.x, player.y, cx, cy) > Math.max(obj.width, obj.height) + 100) {
      return;
    }

    if (obj.action === "sit") {
      if (player.seatedAtId === obj.id) {
        player.seatedAtId = "";
        player.anim = "idle";
      } else {
        player.seatedAtId = obj.id;
        player.x = obj.seatX ?? cx;
        player.y = obj.seatY ?? obj.y + obj.height - 6;
        player.anim = "sit";
      }
      this.broadcast("interaction_event", {
        sessionId: client.sessionId,
        objectId: obj.id,
        roomId: currentRoomId,
        feedback: player.seatedAtId
          ? `${player.displayName} sat on the ${obj.label.toLowerCase()}.`
          : `${player.displayName} stood up.`,
      });
    } else if (obj.action === "tv") {
      this.state.tvChannel = (this.state.tvChannel + 1) % 4;
      const shows = [
        "Cozy Fireplace",
        "Mystery Static...?",
        "Cartoon Cooking Show",
        "Starlight Weather",
      ];
      this.broadcast("interaction_event", {
        sessionId: client.sessionId,
        objectId: obj.id,
        roomId: currentRoomId,
        feedback: `TV changed to: ${shows[this.state.tvChannel]}`,
      });
    } else if (obj.action === "lamp") {
      this.state.bedroomLampOn = !this.state.bedroomLampOn;
      this.broadcast("interaction_event", {
        sessionId: client.sessionId,
        objectId: obj.id,
        roomId: currentRoomId,
        feedback: this.state.bedroomLampOn
          ? "Warm bedside lamp switched ON."
          : "Bedside lamp dimmed OFF — spooky!",
      });
    } else if (obj.action === "stove") {
      this.state.stoveBubbling = !this.state.stoveBubbling;
      this.handleMissionOpenBriefing(client, { missionId: "kitchen_impossible_dinner" });
      this.broadcast("interaction_event", {
        sessionId: client.sessionId,
        objectId: obj.id,
        roomId: currentRoomId,
        feedback: "Opening Kitchen Mission: The Impossible Dinner!",
      });
    } else if (obj.id === "bedroom_photos") {
      this.handleMissionOpenBriefing(client, { missionId: "bedroom_phantom_photo" });
      this.broadcast("interaction_event", {
        sessionId: client.sessionId,
        objectId: obj.id,
        roomId: currentRoomId,
        feedback: "Opening Bedroom Mission: The Photograph That Never Happened!",
      });
    } else if (obj.id === "garden_easel") {
      this.handleMissionOpenBriefing(client, { missionId: "garden_living_drawings" });
      this.broadcast("interaction_event", {
        sessionId: client.sessionId,
        objectId: obj.id,
        roomId: currentRoomId,
        feedback: "Opening Garden Mission: The Garden of Living Drawings!",
      });
    } else if (obj.id === "mystery_chest") {
      if (this.unlockedClues.size >= 3) {
        this.handleOpenMysteryChest();
      } else {
        this.broadcast("interaction_event", {
          sessionId: client.sessionId,
          objectId: obj.id,
          roomId: currentRoomId,
          feedback: `You have discovered ${this.unlockedClues.size} of 3 clues. ${3 - this.unlockedClues.size} more remain hidden in the villa!`,
        });
      }
    } else if (obj.action === "phone") {
      this.broadcast("interaction_event", {
        sessionId: client.sessionId,
        objectId: obj.id,
        roomId: currentRoomId,
        feedback: `"Click... seven chairs await you in the kitchen." The line goes quiet!`,
      });
    } else if (obj.action === "photos") {
      this.broadcast("interaction_event", {
        sessionId: client.sessionId,
        objectId: obj.id,
        roomId: currentRoomId,
        feedback:
          obj.flavorText ?? "A framed photo of six smiling friends... wait, who took the picture?",
      });
    } else if (obj.action === "inspect") {
      this.broadcast("interaction_event", {
        sessionId: client.sessionId,
        objectId: obj.id,
        roomId: currentRoomId,
        feedback: obj.flavorText ?? `You inspect the ${obj.label}.`,
      });
    }
  }

  private tick(deltaMs: number): void {
    const dt = Math.min(0.1, Math.max(0.001, deltaMs / 1000));
    const now = Date.now();

    for (const [sessionId, player] of this.state.players.entries()) {
      if (player.activeEmote && now >= player.emoteUntil) {
        player.activeEmote = "";
        player.emoteUntil = 0;
      }

      const input = this.playerInputs.get(sessionId);
      const stale = !input || now - input.lastMoveAt > 650;
      const dx = stale ? 0 : input.dx;
      const dy = stale ? 0 : input.dy;

      const moving = Math.abs(dx) > 0.02 || Math.abs(dy) > 0.02;
      if (moving && !player.seatedAtId) {
        const currentRoomId: VillaRoomId = isValidVillaRoomId(player.currentRoom)
          ? player.currentRoom
          : "living_room";
        const layout = ROOM_LAYOUTS[currentRoomId];
        const vx = dx * ENE_CONSTANTS.PLAYER_SPEED;
        const vy = dy * ENE_CONSTANTS.PLAYER_SPEED;
        const resolved = resolvePosition(
          player.x,
          player.y,
          player.x + vx * dt,
          player.y + vy * dt,
          ENE_CONSTANTS.PLAYER_RADIUS,
          layout.walkBounds,
          layout.colliders
        );
        player.x = resolved.x;
        player.y = resolved.y;
        player.vx = vx;
        player.vy = vy;
        player.anim = "walk";
      } else {
        player.vx = 0;
        player.vy = 0;
        if (player.seatedAtId) {
          player.anim = "sit";
        } else if (player.activeEmote && isValidEmoteId(player.activeEmote)) {
          const emoteDef = EMOTE_BY_ID[player.activeEmote];
          player.anim = emoteDef.animation;
        } else {
          player.anim = "idle";
        }
      }
    }
  }

  private getPlayersInRoom(roomId: VillaRoomId): string[] {
    const ids: string[] = [];
    for (const [sid, p] of this.state.players.entries()) {
      if (p.isConnected && p.currentRoom === roomId) {
        ids.push(sid);
      }
    }
    return ids;
  }

  private handleMissionOpenBriefing(client: Client, msg: MissionBriefingMessage): void {
    if (!msg || !isValidMissionId(msg.missionId)) return;
    const def = MISSION_DEFINITIONS[msg.missionId];
    const existing = this.runtimeMissions.get(msg.missionId);
    if (existing && existing.snapshot.status === "active") return;

    const roomPlayers = this.getPlayersInRoom(def.roomId);
    const assigned = roomPlayers.includes(client.sessionId)
      ? roomPlayers
      : [client.sessionId, ...roomPlayers];

    const record = openMissionBriefing(msg.missionId, assigned);
    this.runtimeMissions.set(msg.missionId, record);
    this.syncMissionToState(record);
  }

  private handleMissionStart(client: Client, msg: MissionStartMessage): void {
    if (!msg || !isValidMissionId(msg.missionId)) return;
    const def = MISSION_DEFINITIONS[msg.missionId];
    const roomPlayers = this.getPlayersInRoom(def.roomId);
    const assigned = roomPlayers.includes(client.sessionId)
      ? roomPlayers
      : [client.sessionId, ...roomPlayers];
    const mode = msg.mode === "alt" ? "alt" : "default";

    const record = startMissionRecord(msg.missionId, assigned, mode);
    this.runtimeMissions.set(msg.missionId, record);
    this.syncMissionToState(record);
    this.sendSecretPromptIfNeeded(record);
    this.broadcast("mission_event", {
      missionId: msg.missionId,
      roomId: def.roomId,
      kind: "twist",
      text: `${def.title} has started!`,
    });
  }

  private handleMissionAction(client: Client, msg: MissionActionMessage): void {
    if (!msg || !isValidMissionId(msg.missionId)) return;
    const record = this.runtimeMissions.get(msg.missionId);
    const player = this.state.players.get(client.sessionId);
    if (!record || !player || record.snapshot.status !== "active") return;

    // Auto-include late-joining friend currently in the room as guesser/detective
    if (!record.snapshot.assignedPlayers.includes(client.sessionId)) {
      record.snapshot.assignedPlayers.push(client.sessionId);
      record.snapshot.roles[client.sessionId] =
        msg.missionId === "garden_living_drawings"
          ? "guesser"
          : msg.missionId === "bedroom_phantom_photo"
            ? "detective"
            : "ingredient_collector";
    }

    const outcome = applyMissionAction(
      record,
      client.sessionId,
      player.displayName,
      msg,
      this.gardenProps.length
    );

    if (outcome.clueUnlocked) {
      const wasNew = !this.unlockedClues.has(outcome.clueUnlocked.id);
      this.unlockedClues.add(outcome.clueUnlocked.id);
      this.state.unlockedCluesJson = JSON.stringify(Array.from(this.unlockedClues));

      if (wasNew && this.persistentSessionId) {
        void persistenceService.recordClueUnlocked(
          this.persistentSessionId,
          outcome.clueUnlocked.id
        );
      }

      if (wasNew) {
        const crossHint = getCrossTeamHintForClue(outcome.clueUnlocked.id);
        if (crossHint) {
          this.broadcastSystemMessage(`📖 Clue Shared! ${crossHint}`);
        }
        if (this.unlockedClues.size >= 3) {
          this.broadcastSystemMessage(
            "✨ All 3 clues discovered! Everyone reunite in the Mystery Room to open the treasure chest!"
          );
        }
      }
    }

    const updatedStatus: string = record.snapshot.status;
    if (
      this.persistentSessionId &&
      (updatedStatus === "success" || updatedStatus === "failed")
    ) {
      for (const sid of record.snapshot.assignedPlayers) {
        const p = this.state.players.get(sid);
        if (!p) continue;
        void persistenceService.recordMissionResult({
          sessionId: this.persistentSessionId,
          playerId: p.playerId,
          missionId: msg.missionId,
          score: record.snapshot.contributions[sid] ?? 0,
          completionStatus: updatedStatus === "success" ? "success" : "failed",
        });
      }
    }

    // Track per-player mission contribution scores for fair achievements
    const stat = this.activityStats.get(client.sessionId);
    if (stat && outcome.events.some((e) => e.kind === "correct" || e.kind === "complete")) {
      if (msg.missionId === "kitchen_impossible_dinner") stat.kitchenScore += 1;
      if (msg.missionId === "bedroom_phantom_photo") stat.bedroomScore += 1;
      if (msg.missionId === "garden_living_drawings") stat.gardenScore += 1;
    }
    if (outcome.spawnedProp) {
      this.gardenProps.push(outcome.spawnedProp);
      this.state.gardenPropsJson = JSON.stringify(this.gardenProps);
    }
    if (outcome.clearDrawing) {
      this.broadcast("mission_draw_stroke", {
        missionId: msg.missionId,
        stroke: { points: [], color: "#3A261A", size: 4, isClear: true },
      });
    }

    this.syncMissionToState(record);
    this.sendSecretPromptIfNeeded(record);
    for (const evt of outcome.events) {
      this.broadcast("mission_event", evt);
    }
  }

  private handleMissionDrawStroke(client: Client, msg: MissionDrawStrokeMessage): void {
    if (!msg || msg.missionId !== "garden_living_drawings" || !msg.stroke) return;
    const record = this.runtimeMissions.get("garden_living_drawings");
    if (!record || record.snapshot.status !== "active" || record.snapshot.mode !== "default") return;
    const role = record.snapshot.roles[client.sessionId];
    if (role !== "artist" && role !== "solo_all") return;
    if (!this.drawLimiter.allow(client.sessionId)) return;

    const cleanPoints = Array.isArray(msg.stroke.points)
      ? msg.stroke.points
          .slice(0, 60)
          .filter((pt) => pt && isFiniteNumber(pt.x) && isFiniteNumber(pt.y))
          .map((pt) => ({
            x: Math.max(0, Math.min(1, pt.x)),
            y: Math.max(0, Math.min(1, pt.y)),
          }))
      : [];

    this.broadcast(
      "mission_draw_stroke",
      {
        missionId: msg.missionId,
        stroke: {
          points: cleanPoints,
          color: typeof msg.stroke.color === "string" ? msg.stroke.color.slice(0, 16) : "#3A261A",
          size: isFiniteNumber(msg.stroke.size) ? Math.max(2, Math.min(20, msg.stroke.size)) : 5,
          isClear: Boolean(msg.stroke.isClear),
          isUndo: Boolean(msg.stroke.isUndo),
        },
      },
      { except: client }
    );
  }

  private handleMissionDismissResults(client: Client, msg: MissionBriefingMessage): void {
    if (!msg || !isValidMissionId(msg.missionId)) return;
    const rec = this.runtimeMissions.get(msg.missionId);
    if (!rec) return;
    if (rec.snapshot.status === "briefing" || rec.snapshot.status === "success" || rec.snapshot.status === "failed") {
      const idle = createIdleMissionRecord(msg.missionId);
      this.runtimeMissions.set(msg.missionId, idle);
      this.syncMissionToState(idle);
      void client;
    }
  }

  private sendSecretPromptIfNeeded(record: RuntimeMissionRecord): void {
    if (record.snapshot.missionId !== "garden_living_drawings") return;
    if (record.snapshot.status !== "active" || record.snapshot.mode !== "default") return;
    if (!record.activeSecretPrompt) return;

    for (const c of this.clients) {
      const role = record.snapshot.roles[c.sessionId];
      if (role === "artist" || role === "solo_all") {
        c.send("mission_secret", {
          missionId: record.snapshot.missionId,
          prompt: record.activeSecretPrompt,
          roundIndex: record.currentRoundIndex,
        });
      }
    }
  }

  private tickMissions(): void {
    const now = Date.now();
    let anyActive = false;

    for (const record of this.runtimeMissions.values()) {
      if (record.snapshot.status !== "active") continue;
      anyActive = true;
      const events = tickMissionSecond(record);
      this.syncMissionToState(record);
      for (const evt of events) {
        this.broadcast("mission_event", evt);
      }
    }

    // Tick Six Keys finale timer (5 min countdown)
    if (this.finaleRecord.snapshot.stage === "six_keys") {
      this.finaleRecord.snapshot.timerSeconds = Math.max(
        0,
        this.finaleRecord.snapshot.timerSeconds - 1
      );
      if (this.finaleRecord.snapshot.timerSeconds <= 0) {
        // Gentle assisted reset rather than hard lock!
        this.finaleRecord.snapshot.timerSeconds = 300;
        this.finaleRecord.snapshot.feedbackText =
          "Time loop! The clock rewound gently — give the Six Keys another shot!";
      }
      this.syncFinaleToState();
    }

    // Clear expired surprise events cleanly
    if (this.activeSurprise && now >= this.activeSurprise.endsAt) {
      this.activeSurprise = null;
      this.state.surpriseEventJson = "null";
    }

    // Trigger occasional surprise events ONLY during free-roam exploration (never mid-puzzle!)
    if (!this.activeSurprise && now >= this.nextSurpriseAt) {
      this.tryFireSurpriseEvent(false);
    }
    void anyActive;
  }

  private tryFireSurpriseEvent(manual: boolean, forcedIndex?: number): void {
    const anyMissionActive = Array.from(this.runtimeMissions.values()).some(
      (r) => r.snapshot.status === "active"
    );
    if (!canTriggerSurpriseEvent(this.state.phase, anyMissionActive, this.finaleRecord.snapshot.stage)) {
      if (!manual) this.nextSurpriseAt = Date.now() + 18_000;
      return;
    }

    const evt = pickNextSurpriseEvent(this.lastSurpriseId, Date.now(), forcedIndex);
    this.lastSurpriseId = evt.id;
    this.activeSurprise = evt;
    this.nextSurpriseAt = Date.now() + 55_000;
    this.state.surpriseEventJson = JSON.stringify(evt);
    this.broadcast("surprise_event", evt);
    this.broadcastSystemMessage(`${evt.symbol} ${evt.title} — ${evt.message}`);

    if (evt.id === "random_dance") {
      for (const p of this.state.players.values()) {
        if (p.isConnected && !p.seatedAtId) {
          p.activeEmote = "dance";
          p.emoteUntil = Date.now() + 3600;
          p.anim = "dance";
        }
      }
    }
  }

  private handleOpenMysteryChest(): void {
    if (this.unlockedClues.size < 3) return;
    if (this.finaleRecord.snapshot.stage === "idle") {
      this.finaleRecord.snapshot.stage = "chest_reveal";
      this.finaleRecord.snapshot.feedbackText = FINALE_EMPTY_CHEST_MESSAGE;
      this.state.phase = "finale";
      this.syncFinaleToState();
      this.broadcastSystemMessage(`📦 ${FINALE_EMPTY_CHEST_MESSAGE}`);
    }
  }

  private handleStartSixKeys(): void {
    if (this.unlockedClues.size < 3) return;
    const connected = Array.from(this.state.players.values())
      .filter((p: PlayerState) => p.isConnected)
      .map((p: PlayerState) => ({ sessionId: p.sessionId, displayName: p.displayName }));
    this.finaleRecord = startSixKeysFinale(connected);
    this.state.phase = "finale";
    this.syncFinaleToState();

    // Send private circular relay instructions to each player
    const cluesByPlayer = buildRelayCluesByPlayer(this.finaleRecord, connected);
    for (const c of this.clients) {
      c.send("finale_clues", { clues: cluesByPlayer[c.sessionId] ?? [] });
    }
    this.broadcastSystemMessage("🔑 The Six Keys of Time challenge has begun! Share your relay clue!");
  }

  private handleSelectKey(
    client: Client,
    msg: { stationIndex: number; symbol: KeySymbol }
  ): void {
    if (!msg || typeof msg.stationIndex !== "number") return;
    if (!SIX_KEY_SYMBOLS.some((s) => s.id === msg.symbol)) return;
    const player = this.state.players.get(client.sessionId);
    if (!player) return;

    const outcome = applyKeySelection(
      this.finaleRecord,
      client.sessionId,
      msg.stationIndex,
      msg.symbol,
      player.displayName
    );
    if (outcome.activated) {
      const stat = this.activityStats.get(client.sessionId);
      if (stat) stat.finaleScore += 1;
    }
    this.syncFinaleToState();
    this.broadcast("interaction_event", {
      sessionId: client.sessionId,
      objectId: "mystery_chest",
      roomId: "mystery_room",
      feedback: outcome.message,
    });
  }

  private handleFinalVote(client: Client, msg: { choice: EndingChoice }): void {
    if (!msg || (msg.choice !== "take_treasure" && msg.choice !== "open_tomorrow")) return;
    const connectedCount = Array.from(this.state.players.values()).filter(
      (p: PlayerState) => p.isConnected
    ).length;
    const result = castFinalVote(
      this.finaleRecord,
      client.sessionId,
      msg.choice,
      connectedCount
    );
    if (result.allVoted) {
      const statsList = Array.from(this.activityStats.values());
      const awards = computeSessionAchievements(statsList);
      this.finaleRecord.snapshot.achievements = awards;
      this.state.phase = "final_results";

      if (this.persistentSessionId && result.winningEnding) {
        const sessionPlayerIdsBySocket: Record<string, string> = {};
        const playerNames: string[] = [];
        for (const [sid, p] of this.state.players.entries()) {
          sessionPlayerIdsBySocket[sid] = p.playerId;
          playerNames.push(p.displayName);
        }
        void persistenceService.completeSession({
          sessionId: this.persistentSessionId,
          episodeId: EPISODE_ONE.id,
          roomCode: this.state.roomCode,
          endingChoice: result.winningEnding,
          cluesCount: this.unlockedClues.size,
          playerNames,
          achievements: awards,
          sessionPlayerIdsBySocket,
        });
      }
    }
    this.syncFinaleToState();
  }

  private resetEpisodeForReplay(): void {
    this.unlockedClues.clear();
    this.gardenProps.length = 0;
    this.activeSurprise = null;
    this.state.unlockedCluesJson = "[]";
    this.state.gardenPropsJson = "[]";
    this.state.surpriseEventJson = "null";
    this.finaleRecord = createIdleFinaleRecord();
    this.syncFinaleToState();

    (Object.keys(MISSION_DEFINITIONS) as MissionId[]).forEach((id) => {
      const rec = createIdleMissionRecord(id);
      this.runtimeMissions.set(id, rec);
      this.syncMissionToState(rec);
    });

    for (const [sid, p] of this.state.players.entries()) {
      p.currentRoom = "living_room";
      const sp = LIVING_ROOM_LAYOUT.spawnPoints[0];
      p.x = sp.x;
      p.y = sp.y;
      p.seatedAtId = "";
      p.anim = "idle";
      this.activityStats.set(sid, {
        sessionId: sid,
        displayName: p.displayName,
        roomsVisited: ["living_room"],
        chatCount: 0,
        emoteCount: 0,
        laughCount: 0,
        kitchenScore: 0,
        bedroomScore: 0,
        gardenScore: 0,
        finaleScore: 0,
      });
    }

    this.state.phase = "intro";
    this.broadcastSystemMessage("🔄 Starting a fresh randomized run of The Seventh Guest!");
    void this.initializePersistentSession();
  }

  private async initializePersistentSession(): Promise<void> {
    try {
      const owner = this.state.players.get(this.state.ownerSessionId);
      const sessionId = await persistenceService.createSession({
        roomCode: this.state.roomCode,
        episodeId: EPISODE_ONE.id,
        ownerId: owner?.playerId ?? null,
      });
      this.persistentSessionId = sessionId;
      for (const p of this.state.players.values()) {
        await persistenceService.recordPlayerJoined({
          sessionId,
          playerId: p.playerId,
          displayName: p.displayName,
          characterId: p.characterId,
        });
      }
    } catch (err) {
      console.warn("[ENE Persistence] Session init failed (gameplay unaffected):", err);
    }
  }

  private syncFinaleToState(): void {
    this.state.finaleJson = JSON.stringify(this.finaleRecord.snapshot);
  }

  private syncMissionToState(record: RuntimeMissionRecord): void {
    const s = record.snapshot;
    let stateObj = this.state.missions.get(s.missionId);
    if (!stateObj) {
      stateObj = new MissionState();
      this.state.missions.set(s.missionId, stateObj);
    }
    stateObj.missionId = s.missionId;
    stateObj.roomId = s.roomId;
    stateObj.status = s.status;
    stateObj.variantId = s.variantId;
    stateObj.mode = s.mode;
    stateObj.phaseDetail = s.phaseDetail;
    stateObj.observeSecondsLeft = s.observeSecondsLeft;
    stateObj.timerSeconds = s.timerSeconds;
    stateObj.progress = s.progress;
    stateObj.maxProgress = s.maxProgress;
    stateObj.rolesJson = JSON.stringify(s.roles);
    stateObj.assignedPlayersJson = JSON.stringify(s.assignedPlayers);
    stateObj.clueReward = s.clueReward;
    stateObj.funnyEventText = s.funnyEventText;
    stateObj.foundIdsJson = JSON.stringify(s.foundIds);
    stateObj.twistTriggered = s.twistTriggered;
    stateObj.twistText = s.twistText;
    stateObj.currentStepIndex = s.currentStepIndex;
    const cookingClue = getActiveCookingClue(record);
    stateObj.currentClueText = cookingClue?.currentClue ?? "";
    stateObj.mistakes = s.mistakes;
    stateObj.contributionsJson = JSON.stringify(s.contributions);
  }

  private broadcastSystemMessage(text: string): void {
    const msg: ChatMessagePayload = {
      id: randomUUID(),
      sessionId: "system",
      senderName: "Villa",
      characterId: "cat",
      text,
      kind: "system",
      timestamp: Date.now(),
    };
    this.chatHistory.push(msg);
    if (this.chatHistory.length > 50) {
      this.chatHistory.shift();
    }
    this.broadcast("chat_message", msg);
  }

  private clearCountdown(): void {
    if (this.countdownTimer) {
      clearInterval(this.countdownTimer);
      this.countdownTimer = null;
    }
  }

  private registerMetadata(roomCode: string): void {
    this.setMetadata({ roomCode });
  }

  private updateRegistry(): void {
    roomSnapshotRegistry.set(this.roomId, {
      roomId: this.roomId,
      roomCode: this.state.roomCode,
      playerCount: this.state.players.size,
      maxPlayers: this.state.maxPlayers,
      phase: this.state.phase,
    });
  }
}
