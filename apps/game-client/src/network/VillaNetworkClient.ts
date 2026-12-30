import { Client, Callbacks, type Room } from "@colyseus/sdk";
import {
  normalizeCharacterId,
  type AccessoryId,
  type CharacterAnimationState,
  type CharacterId,
  type ChatMessagePayload,
  type DrawStrokePayload,
  type EmoteId,
  type EndingChoice,
  type FinaleStateSnapshot,
  type GamePhase,
  type GardenLivingProp,
  type KeySymbol,
  type MissionActionMessage,
  type MissionEventPayload,
  type MissionId,
  type MissionRole,
  type MissionStateSnapshot,
  type MissionStatus,
  type MoveInputMessage,
  type OutfitId,
  type PlayerSnapshot,
  type QuickMessageId,
  type RoomLookupResponse,
  type SelectProfileMessage,
  type StickerBroadcastPayload,
  type StickerId,
  type SurpriseEventSnapshot,
  type VillaRoomId,
} from "@ene/shared-types";
import { normalizeRoomCode } from "@ene/utilities";

export interface LocalProfile {
  playerId: string;
  displayName: string;
  characterId: CharacterId;
  outfitId: OutfitId;
  accessoryId: AccessoryId;
}

export interface ClientMissionSnapshot extends MissionStateSnapshot {
  currentClueText: string;
}

export interface RoomStateSnapshot {
  roomId: string;
  roomCode: string;
  ownerSessionId: string;
  phase: GamePhase;
  maxPlayers: number;
  countdownRemaining: number;
  tvChannel: number;
  bedroomLampOn: boolean;
  stoveBubbling: boolean;
  musicPlaying: boolean;
  unlockedClues: string[];
  gardenProps: GardenLivingProp[];
  surpriseEvent: SurpriseEventSnapshot | null;
  finale: FinaleStateSnapshot | null;
  players: PlayerSnapshot[];
  missions: Record<string, ClientMissionSnapshot>;
}

export type ConnectionStatus = "disconnected" | "connecting" | "connected" | "reconnecting" | "error";

export interface RelayClueItem {
  stationIndex: number;
  targetName: string;
  requiredSymbol: KeySymbol;
}

export interface VillaNetworkListeners {
  onStateChange?: (snapshot: RoomStateSnapshot) => void;
  onChatMessage?: (message: ChatMessagePayload) => void;
  onChatHistory?: (messages: ChatMessagePayload[]) => void;
  onInteractionEvent?: (event: { sessionId: string; objectId: string; feedback: string }) => void;
  onMissionEvent?: (event: MissionEventPayload) => void;
  onMissionSecret?: (payload: { missionId: MissionId; prompt: string; roundIndex: number }) => void;
  onMissionDrawStroke?: (payload: { missionId: MissionId; stroke: DrawStrokePayload }) => void;
  onSurpriseEvent?: (event: SurpriseEventSnapshot) => void;
  onPlayerSticker?: (payload: StickerBroadcastPayload) => void;
  onFinaleClues?: (clues: RelayClueItem[]) => void;
  onVoicePeerJoined?: (sessionId: string) => void;
  onVoicePeerLeft?: (sessionId: string) => void;
  onVoiceSignal?: (msg: { fromSessionId: string; signalType: "offer" | "answer" | "ice"; payload: unknown }) => void;
  onServerError?: (message: string) => void;
  onStatusChange?: (status: ConnectionStatus, detail?: string) => void;
  onLeave?: (code: number) => void;
}

function getDefaultWsUrl(): string {
  const configured = import.meta.env.VITE_MULTIPLAYER_URL as string | undefined;
  if (configured && configured.trim().length > 0) return configured.trim();
  if (typeof window !== "undefined") {
    const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
    const host = window.location.hostname || "localhost";
    return `${protocol}//${host}:2567`;
  }
  return "ws://localhost:2567";
}

function getDefaultHttpUrl(): string {
  const configured = import.meta.env.VITE_API_URL as string | undefined;
  if (configured && configured.trim().length > 0) return configured.trim();
  return getDefaultWsUrl().replace(/^wss:/, "https:").replace(/^ws:/, "http:");
}

export class VillaNetworkClient {
  private client: Client;
  private room: Room | null = null;
  private listeners: VillaNetworkListeners = {};
  private status: ConnectionStatus = "disconnected";
  private lastInputSeq = 0;

  constructor(private readonly wsUrl: string = getDefaultWsUrl(), private readonly httpUrl: string = getDefaultHttpUrl()) {
    this.client = new Client(this.wsUrl);
  }

  getServerUrl(): string {
    return this.wsUrl;
  }

  getHttpApiUrl(): string {
    return this.httpUrl;
  }

  getSessionId(): string {
    return this.room?.sessionId ?? "";
  }

  getStatus(): ConnectionStatus {
    return this.status;
  }

  isConnected(): boolean {
    return Boolean(this.room && this.status === "connected");
  }

  setListeners(listeners: VillaNetworkListeners): void {
    this.listeners = listeners;
  }

  async lookupRoom(code: string): Promise<RoomLookupResponse> {
    const normalized = normalizeRoomCode(code);
    try {
      const response = await fetch(`${this.httpUrl}/api/rooms/${encodeURIComponent(normalized)}`);
      const data = (await response.json()) as RoomLookupResponse;
      return data;
    } catch {
      return {
        exists: false,
        error: `Cannot reach ENE server at ${this.httpUrl}. Make sure the multiplayer server is running.`,
      };
    }
  }

  async createRoom(profile: LocalProfile): Promise<RoomStateSnapshot> {
    this.setStatus("connecting", "Creating private villa...");
    try {
      const room = await this.client.create("villa", {
        playerId: profile.playerId,
        displayName: profile.displayName,
        characterId: profile.characterId,
        outfitId: profile.outfitId,
        accessoryId: profile.accessoryId,
      });
      this.attachRoom(room);
      this.setStatus("connected");
      return this.buildSnapshot();
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : "Unable to create a room. Check that the server is running.";
      this.setStatus("error", message);
      throw new Error(message);
    }
  }

  async joinRoomByCode(code: string, profile: LocalProfile): Promise<RoomStateSnapshot> {
    const normalized = normalizeRoomCode(code);
    this.setStatus("connecting", `Looking up villa ${normalized}...`);
    const lookup = await this.lookupRoom(normalized);
    if (!lookup.exists || !lookup.roomId) {
      const msg = lookup.error ?? `No active villa found for code "${normalized}".`;
      this.setStatus("error", msg);
      throw new Error(msg);
    }
    if (
      typeof lookup.playerCount === "number" &&
      typeof lookup.maxPlayers === "number" &&
      lookup.playerCount >= lookup.maxPlayers
    ) {
      const msg = "That villa is already full (6/6 players).";
      this.setStatus("error", msg);
      throw new Error(msg);
    }

    try {
      const room = await this.client.joinById(lookup.roomId, {
        playerId: profile.playerId,
        displayName: profile.displayName,
        characterId: profile.characterId,
        outfitId: profile.outfitId,
        accessoryId: profile.accessoryId,
      });
      this.attachRoom(room);
      this.setStatus("connected");
      return this.buildSnapshot();
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to join the villa.";
      this.setStatus("error", message);
      throw new Error(message);
    }
  }

  sendProfile(profile: SelectProfileMessage): void {
    this.room?.send("select_profile", profile);
  }

  sendReady(ready: boolean): void {
    this.room?.send("toggle_ready", { ready });
  }

  sendStartGame(forcePrototype = false): void {
    this.room?.send("start_game", { forcePrototype });
  }

  sendReturnLobby(): void {
    this.room?.send("return_lobby");
  }

  sendMoveInput(dx: number, dy: number): void {
    if (!this.room || this.status !== "connected") return;
    this.lastInputSeq += 1;
    const msg: MoveInputMessage = { dx, dy, seq: this.lastInputSeq };
    this.room.send("move_input", msg);
  }

  sendChat(text: string): void {
    this.room?.send("chat_send", { text, kind: "chat" });
  }

  sendQuickMessage(quickId: QuickMessageId): void {
    this.room?.send("chat_send", { text: "", kind: "quick", quickId });
  }

  sendEmote(emoteId: EmoteId): void {
    this.room?.send("emote", { emoteId });
  }

  sendSticker(stickerId: StickerId): void {
    this.room?.send("send_sticker", { stickerId });
  }

  sendInteract(objectId: string): void {
    this.room?.send("interact", { objectId });
  }

  sendEnterDoor(doorId: string): void {
    this.room?.send("enter_door", { doorId });
  }

  sendMissionOpenBriefing(missionId: MissionId): void {
    this.room?.send("mission_open_briefing", { missionId });
  }

  sendMissionStart(missionId: MissionId, mode: "default" | "alt" = "default"): void {
    this.room?.send("mission_start", { missionId, mode });
  }

  sendMissionAction(msg: MissionActionMessage): void {
    this.room?.send("mission_action", msg);
  }

  sendMissionDrawStroke(missionId: MissionId, stroke: DrawStrokePayload): void {
    this.room?.send("mission_draw_stroke", { missionId, stroke });
  }

  sendMissionDismissResults(missionId: MissionId): void {
    this.room?.send("mission_dismiss_results", { missionId });
  }

  sendIntroSkip(): void {
    this.room?.send("intro_skip");
  }

  sendOpenMysteryChest(): void {
    this.room?.send("finale_open_chest");
  }

  sendStartSixKeys(): void {
    this.room?.send("finale_start_keys");
  }

  sendSelectKey(stationIndex: number, symbol: KeySymbol): void {
    this.room?.send("finale_select_key", { stationIndex, symbol });
  }

  sendFinalVote(choice: EndingChoice): void {
    this.room?.send("finale_vote", { choice });
  }

  sendPlayAgain(): void {
    this.room?.send("episode_play_again");
  }

  sendTriggerSurprise(index?: number): void {
    this.room?.send("trigger_surprise_event", { index });
  }

  sendVoiceJoin(): void {
    this.room?.send("voice_join");
  }

  sendVoiceLeave(): void {
    this.room?.send("voice_leave");
  }

  sendVoiceMuteState(muted: boolean): void {
    this.room?.send("voice_mute_state", { muted });
  }

  sendVoiceSpeaking(speaking: boolean): void {
    this.room?.send("voice_speaking", { speaking });
  }

  sendVoiceSignal(msg: { targetSessionId: string; signalType: "offer" | "answer" | "ice"; payload: unknown }): void {
    this.room?.send("voice_signal", msg);
  }

  async leaveRoom(): Promise<void> {
    if (this.room) {
      const active = this.room;
      this.room = null;
      try {
        await active.leave(true);
      } catch {
        /* Already disconnected */
      }
    }
    this.setStatus("disconnected");
  }

  buildSnapshot(): RoomStateSnapshot {
    const room = this.room;
    const raw = (room?.state ?? {}) as {
      roomCode?: string;
      ownerSessionId?: string;
      phase?: string;
      maxPlayers?: number;
      countdownRemaining?: number;
      tvChannel?: number;
      bedroomLampOn?: boolean;
      stoveBubbling?: boolean;
      musicPlaying?: boolean;
      unlockedCluesJson?: string;
      gardenPropsJson?: string;
      surpriseEventJson?: string;
      finaleJson?: string;
      players?: Map<string, Record<string, unknown>> & {
        forEach?: (cb: (val: Record<string, unknown>, key: string) => void) => void;
      };
      missions?: Map<string, Record<string, unknown>> & {
        forEach?: (cb: (val: Record<string, unknown>, key: string) => void) => void;
      };
    };

    const players: PlayerSnapshot[] = [];
    if (raw.players && typeof raw.players.forEach === "function") {
      raw.players.forEach((p, sessionId) => {
        players.push({
          sessionId,
          playerId: String(p.playerId ?? ""),
          displayName: String(p.displayName ?? "Guest"),
          characterId: normalizeCharacterId(p.characterId),
          outfitId: (p.outfitId as OutfitId) ?? "classic",
          accessoryId: (p.accessoryId as AccessoryId) ?? "none",
          x: Number(p.x ?? 640),
          y: Number(p.y ?? 475),
          vx: Number(p.vx ?? 0),
          vy: Number(p.vy ?? 0),
          facing: p.facing === "left" ? "left" : "right",
          anim: (p.anim as CharacterAnimationState) ?? "idle",
          currentRoom: (p.currentRoom as VillaRoomId) ?? "living_room",
          isReady: Boolean(p.isReady),
          isOwner: Boolean(p.isOwner),
          isConnected: p.isConnected !== false,
          activeEmote: (p.activeEmote as EmoteId | "") ?? "",
          emoteUntil: Number(p.emoteUntil ?? 0),
          seatedAtId: String(p.seatedAtId ?? ""),
          voiceJoined: Boolean(p.voiceJoined),
          voiceMuted: p.voiceMuted !== false,
          voiceSpeaking: Boolean(p.voiceSpeaking),
        });
      });
    }

    const missions: Record<string, ClientMissionSnapshot> = {};
    if (raw.missions && typeof raw.missions.forEach === "function") {
      raw.missions.forEach((m, key) => {
        missions[key] = {
          missionId: (m.missionId as MissionId) ?? (key as MissionId),
          roomId: (m.roomId as VillaRoomId) ?? "living_room",
          status: (m.status as MissionStatus) ?? "idle",
          variantId: String(m.variantId ?? ""),
          mode: m.mode === "alt" ? "alt" : "default",
          phaseDetail: String(m.phaseDetail ?? ""),
          observeSecondsLeft: Number(m.observeSecondsLeft ?? 0),
          timerSeconds: Number(m.timerSeconds ?? 0),
          progress: Number(m.progress ?? 0),
          maxProgress: Number(m.maxProgress ?? 0),
          roles: safeParseJson<Record<string, MissionRole>>(String(m.rolesJson ?? "{}"), {}),
          assignedPlayers: safeParseJson<string[]>(String(m.assignedPlayersJson ?? "[]"), []),
          clueReward: String(m.clueReward ?? ""),
          funnyEventText: String(m.funnyEventText ?? ""),
          foundIds: safeParseJson<string[]>(String(m.foundIdsJson ?? "[]"), []),
          twistTriggered: Boolean(m.twistTriggered),
          twistText: String(m.twistText ?? ""),
          currentStepIndex: Number(m.currentStepIndex ?? 0),
          currentClueText: String(m.currentClueText ?? ""),
          mistakes: Number(m.mistakes ?? 0),
          contributions: safeParseJson<Record<string, number>>(
            String(m.contributionsJson ?? "{}"),
            {}
          ),
        };
      });
    }

    return {
      roomId: room?.roomId ?? "",
      roomCode: String(raw.roomCode ?? ""),
      ownerSessionId: String(raw.ownerSessionId ?? ""),
      phase: (raw.phase as GamePhase) ?? "lobby",
      maxPlayers: Number(raw.maxPlayers ?? 6),
      countdownRemaining: Number(raw.countdownRemaining ?? 0),
      tvChannel: Number(raw.tvChannel ?? 0),
      bedroomLampOn: raw.bedroomLampOn !== false,
      stoveBubbling: raw.stoveBubbling !== false,
      musicPlaying: Boolean(raw.musicPlaying),
      unlockedClues: safeParseJson<string[]>(String(raw.unlockedCluesJson ?? "[]"), []),
      gardenProps: safeParseJson<GardenLivingProp[]>(String(raw.gardenPropsJson ?? "[]"), []),
      surpriseEvent: safeParseJson<SurpriseEventSnapshot | null>(
        String(raw.surpriseEventJson ?? "null"),
        null
      ),
      finale: safeParseJson<FinaleStateSnapshot | null>(
        raw.finaleJson ? String(raw.finaleJson) : "null",
        null
      ),
      players,
      missions,
    };
  }

  private attachRoom(room: Room): void {
    this.room = room;
    this.lastInputSeq = 0;

    // Emit snapshot whenever Colyseus patches room state
    room.onStateChange(() => {
      this.listeners.onStateChange?.(this.buildSnapshot());
    });

    // Ensure collection changes trigger smoothly in Schema 5
    try {
      const $ = Callbacks.get(room);
      const stateAny = room.state as { players?: unknown };
      if ($ && stateAny?.players) {
        $.onAdd("players", () => this.listeners.onStateChange?.(this.buildSnapshot()));
        $.onRemove("players", () => this.listeners.onStateChange?.(this.buildSnapshot()));
      }
    } catch {
      // onStateChange still covers every update
    }

    room.onMessage("chat_message", (msg: ChatMessagePayload) => {
      this.listeners.onChatMessage?.(msg);
    });
    room.onMessage("chat_history", (messages: ChatMessagePayload[]) => {
      this.listeners.onChatHistory?.(messages);
    });
    room.onMessage("player_emote", () => {
      // Visual emote state is synced authoritatively through PlayerState.activeEmote
    });
    room.onMessage("player_sticker", (payload: StickerBroadcastPayload) => {
      this.listeners.onPlayerSticker?.(payload);
    });
    room.onMessage("room_transition", () => {
      // Triggered via authoritative state patch on PlayerState.currentRoom
    });
    room.onMessage("mission_event", (evt: MissionEventPayload) => {
      this.listeners.onMissionEvent?.(evt);
    });
    room.onMessage(
      "mission_secret",
      (payload: { missionId: MissionId; prompt: string; roundIndex: number }) => {
        this.listeners.onMissionSecret?.(payload);
      }
    );
    room.onMessage(
      "mission_draw_stroke",
      (payload: { missionId: MissionId; stroke: DrawStrokePayload }) => {
        this.listeners.onMissionDrawStroke?.(payload);
      }
    );
    room.onMessage("surprise_event", (evt: SurpriseEventSnapshot) => {
      this.listeners.onSurpriseEvent?.(evt);
    });
    room.onMessage("finale_clues", (payload: { clues: RelayClueItem[] }) => {
      this.listeners.onFinaleClues?.(payload?.clues ?? []);
    });
    room.onMessage("voice_peer_joined", (payload: { sessionId: string }) => {
      if (payload?.sessionId) this.listeners.onVoicePeerJoined?.(payload.sessionId);
    });
    room.onMessage("voice_peer_left", (payload: { sessionId: string }) => {
      if (payload?.sessionId) this.listeners.onVoicePeerLeft?.(payload.sessionId);
    });
    room.onMessage(
      "voice_signal",
      (payload: { fromSessionId: string; signalType: "offer" | "answer" | "ice"; payload: unknown }) => {
        if (payload?.fromSessionId) this.listeners.onVoiceSignal?.(payload);
      }
    );
    room.onMessage(
      "interaction_event",
      (event: { sessionId: string; objectId: string; feedback: string }) => {
        this.listeners.onInteractionEvent?.(event);
      }
    );
    room.onMessage("server_error", (err: { message?: string }) => {
      this.listeners.onServerError?.(err?.message ?? "Server error");
    });

    room.onDrop(() => {
      this.setStatus("reconnecting", "Connection dropped — trying to reconnect...");
    });
    room.onReconnect(() => {
      this.setStatus("connected");
      this.listeners.onStateChange?.(this.buildSnapshot());
    });
    room.onLeave((code) => {
      this.room = null;
      this.setStatus("disconnected");
      this.listeners.onLeave?.(code);
    });
  }

  private setStatus(status: ConnectionStatus, detail?: string): void {
    this.status = status;
    this.listeners.onStatusChange?.(status, detail);
  }
}

function safeParseJson<T>(raw: string, fallback: T): T {
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}
