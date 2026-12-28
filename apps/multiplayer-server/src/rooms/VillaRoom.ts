import { randomUUID } from "node:crypto";
import { CloseCode, Room, type Client } from "colyseus";
import {
  EMOTE_BY_ID,
  LIVING_ROOM_LAYOUT,
  QUICK_MESSAGE_BY_ID,
  ROOM_LAYOUTS,
} from "@ene/mission-configs";
import {
  ENE_CONSTANTS,
  type ChatMessagePayload,
  type ChatSendMessage,
  type EmoteMessage,
  type EnterDoorMessage,
  type InteractMessage,
  type MoveInputMessage,
  type RoomTransitionEvent,
  type SelectProfileMessage,
  type VillaRoomId,
} from "@ene/shared-types";
import {
  SlidingWindowRateLimiter,
  distance,
  generateRoomCode,
  normalizeRoomCode,
  resolvePosition,
  sanitizeChatMessage,
  sanitizeDisplayName,
} from "@ene/utilities";
import { PlayerState, VillaState } from "../state/VillaState.js";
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
  private readonly interactLimiter = new SlidingWindowRateLimiter(8, 2500);
  private readonly chatHistory: ChatMessagePayload[] = [];
  private readonly playerInputs = new Map<string, { dx: number; dy: number; lastMoveAt: number }>();
  private readonly lastTransitionAt = new Map<string, number>();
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
    this.onMessage("interact", (client, msg: InteractMessage) => {
      this.handleInteract(client, msg);
    });
    this.onMessage("enter_door", (client, msg: EnterDoorMessage) => {
      this.handleEnterDoor(client, msg);
    });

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
    this.chatLimiter.clear(sessionId);
    this.emoteLimiter.clear(sessionId);
    this.interactLimiter.clear(sessionId);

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
        this.state.phase = "exploring";
        this.broadcastSystemMessage("Welcome to the Living Room! Use WASD/Arrows or joystick to move.");
        this.updateRegistry();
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
    this.broadcast("player_emote", { sessionId: client.sessionId, emoteId: def.id });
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
      this.broadcast("interaction_event", {
        sessionId: client.sessionId,
        objectId: obj.id,
        roomId: currentRoomId,
        feedback: this.state.stoveBubbling
          ? "The soup pot bubbles happily with golden steam!"
          : "You turned the burner down to simmer.",
      });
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
