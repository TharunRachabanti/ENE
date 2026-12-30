import type Phaser from "phaser";
import {
  ACCESSORY_LABELS,
  CHARACTER_BY_ID,
  CHARACTERS,
  COOKING_VARIANTS,
  DRAWING_VARIANTS,
  EMOTES,
  EPISODE_INTRO_SLIDES,
  FUNNY_MISTAKE_LINES,
  GARDEN_PROP_SPOTS,
  MEMORY_VARIANTS,
  MISSION_DEFINITIONS,
  OUTFIT_LABELS,
  QUICK_MESSAGES,
  ROOM_LAYOUTS,
  isGuessMatch,
} from "@ene/mission-configs";
import {
  DEFAULT_CHARACTER_ID,
  ENE_CONSTANTS,
  normalizeCharacterId,
  STICKER_BY_ID,
  STICKER_DEFINITIONS,
  type AccessoryId,
  type CharacterAnimationState,
  type CharacterId,
  type ChatMessagePayload,
  type DoorPortal,
  type EmoteId,
  type GardenLivingProp,
  type MissionActionMessage,
  type MissionId,
  type OutfitId,
  type QuickMessageId,
  type StickerId,
  type VillaRoomId,
} from "@ene/shared-types";
import { isValidRoomCode, normalizeRoomCode, sanitizeDisplayName } from "@ene/utilities";
import { audioManager } from "../audio/AudioManager";
import { VoiceManager } from "../audio/VoiceManager";
import {
  drawCharacterOnCanvas,
  onCustomAvatarLoaded,
  preloadCustomAvatars,
  renderCharacterAvatarDataUrl,
} from "../characters/CharacterArt";
import {
  VillaNetworkClient,
  type ClientMissionSnapshot,
  type ConnectionStatus,
  type LocalProfile,
  type RelayClueItem,
  type RoomStateSnapshot,
} from "../network/VillaNetworkClient";
import { AuthProfileService, type SavedGuestProfile } from "../network/AuthProfileService";
import type { RoomPromptTarget, VillaRoomScene } from "../scenes/VillaRoomScene";
import { MissionOverlayController } from "./MissionOverlay";
import {
  renderFinaleOverlay,
  renderIntroOverlay,
  renderStoryJournalModal,
} from "./StoryOverlay";
import { ACHIEVEMENT_DEFS } from "@ene/mission-configs";
import type { PlayerHistoryResponse } from "@ene/shared-types";
import { trackEvent } from "../utilities/telemetry";
import { icon } from "./icons";
import { getStickerDataUrl } from "./StickerArt";

type ScreenName = "welcome" | "room_setup" | "character_select" | "lobby" | "living_room";
type RoomSetupMode = "create" | "join";

const PROFILE_STORAGE_KEY = "ene_local_profile_v1";

function loadOrCreateProfile(): LocalProfile {
  try {
    const raw = localStorage.getItem(PROFILE_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<LocalProfile>;
      if (parsed.playerId) {
        return {
          playerId: parsed.playerId,
          displayName: sanitizeDisplayName(parsed.displayName ?? "Friend"),
          characterId: normalizeCharacterId(parsed.characterId),
          outfitId: (parsed.outfitId as OutfitId) ?? "classic",
          accessoryId: (parsed.accessoryId as AccessoryId) ?? "none",
        };
      }
    }
  } catch {
    // Ignore storage issues
  }
  const id =
    typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? crypto.randomUUID()
      : `ene_${Math.random().toString(36).slice(2)}`;
  const profile: LocalProfile = {
    playerId: id,
    displayName: "Friend",
    characterId: DEFAULT_CHARACTER_ID,
    outfitId: "classic",
    accessoryId: "none",
  };
  saveProfile(profile);
  return profile;
}

function saveProfile(profile: LocalProfile): void {
  try {
    localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(profile));
  } catch {
    // Ignore storage errors
  }
}

export class EneUIApp {
  private readonly network = new VillaNetworkClient();
  private readonly auth = new AuthProfileService(this.network.getHttpApiUrl());
  private readonly voice: VoiceManager;
  private screen: ScreenName = "welcome";
  private roomSetupMode: RoomSetupMode = "create";
  private playMode: "online" | "solo" = "online";
  private profile: LocalProfile = loadOrCreateProfile();
  private savedProfile: SavedGuestProfile;
  private playerHistory: PlayerHistoryResponse | null = null;
  private linkStatusMessage = "";
  private feedbackMessage = "";
  private roomSnapshot: RoomStateSnapshot | null = null;
  private chatMessages: Array<ChatMessagePayload & { stickerId?: StickerId }> = [];
  private connectionStatus: ConnectionStatus = "disconnected";
  private statusDetail = "";
  private errorMessage = "";
  private infoMessage = "";
  private joinCodeInput = "";
  private isBusy = false;
  private previewAnim: CharacterAnimationState = "wave";
  private previewRaf: number | null = null;
  private openModal: "none" | "how_to_play" | "settings" | "journal" | "profile" | "feedback" | "players" = "none";
  private mutedSessionIds = new Set<string>();
  private reportTarget: { playerId: string; displayName: string } | null = null;
  private reportStatusMessage = "";
  private introVisible = false;
  private introSlideIndex = 0;
  private relayClues: RelayClueItem[] = [];
  private hudTray: "none" | "emotes" | "quick" = "none";
  private reactionDrawerTab: "stickers" | "emotes" = "stickers";
  private chatCollapsed = typeof window !== "undefined" && window.innerHeight <= 520;
  private minimapExpanded =
    typeof window !== "undefined" && window.innerWidth >= 900 && window.innerHeight >= 560;
  private hasUnreadChat = false;
  private rotateBannerDismissed = false;
  private nearbyTarget: RoomPromptTarget | null = null;
  private currentRoomId: VillaRoomId = "living_room";
  private toastText = "";
  private toastTimer: number | null = null;
  private avatarCache = new Map<string, string>();
  private soloTvChannel = 0;
  private soloBedroomLampOn = true;
  private soloStoveBubbling = true;
  private soloClues = new Set<string>();
  private soloGardenProps: GardenLivingProp[] = [];
  private soloMission: ClientMissionSnapshot | null = null;
  private soloMissionTimer: number | null = null;
  private soloSecretPrompt = "";
  private soloCookingSteps: Array<{ id: string; clue: string; ingredientId: string }> = [];
  private soloVariantIdx = 0;
  private missionSecrets: Record<string, string> = {};
  private missionOverlay: MissionOverlayController | null = null;

  constructor(
    private readonly uiRoot: HTMLElement,
    private readonly game: Phaser.Game
  ) {
    // Load persistent guest identity & saved audio preferences immediately
    this.savedProfile = this.auth.loadLocalProfile();
    this.profile = {
      playerId: this.savedProfile.playerId,
      displayName: this.savedProfile.displayName,
      characterId: this.savedProfile.characterId,
      outfitId: this.savedProfile.outfitId,
      accessoryId: this.savedProfile.accessoryId,
    };
    audioManager.setMusicEnabled(this.savedProfile.preferences.musicEnabled);
    audioManager.setSfxEnabled(this.savedProfile.preferences.sfxEnabled);
    audioManager.setVolume(this.savedProfile.preferences.volume);

    // Preload real friend cutout PNGs from /assets/avatars/<id>.png & refresh cached cards
    preloadCustomAvatars();
    onCustomAvatarLoaded(() => {
      this.avatarCache.clear();
      if (this.screen === "character_select" || this.screen === "lobby" || this.openModal === "profile") {
        this.render();
      }
    });

    // Upgrade to Supabase Anonymous Auth seamlessly if env vars are configured
    void this.auth.ensureGuestSession().then((synced) => {
      this.savedProfile = synced;
      this.profile = {
        playerId: synced.playerId,
        displayName: synced.displayName,
        characterId: synced.characterId,
        outfitId: synced.outfitId,
        accessoryId: synced.accessoryId,
      };
      audioManager.setMusicEnabled(synced.preferences.musicEnabled);
      audioManager.setSfxEnabled(synced.preferences.sfxEnabled);
      audioManager.setVolume(synced.preferences.volume);
    });

    // Auto-fill join code when opened via invitation link `?room=ABCDEF`
    this.voice = new VoiceManager({
      sendJoin: () => this.network.sendVoiceJoin(),
      sendLeave: () => this.network.sendVoiceLeave(),
      sendMuteState: (muted) => this.network.sendVoiceMuteState(muted),
      sendSpeakingState: (speaking) => this.network.sendVoiceSpeaking(speaking),
      sendSignal: (msg) => this.network.sendVoiceSignal(msg),
      getPlayers: () => this.roomSnapshot?.players ?? [],
      getLocalSessionId: () => this.network.getSessionId(),
      getMutedBlockList: () => this.mutedSessionIds,
      isFinaleOverrideActive: () => {
        const stage = this.roomSnapshot?.finale?.stage;
        return stage === "six_keys" || stage === "vote" || stage === "results";
      },
      onStatusChange: () => this.updateVoiceControlsDOM(),
    });

    // Desktop shortcut: `M` toggles mic mute while in voice chat (ignored while typing)
    window.addEventListener("keydown", (e) => {
      if (e.key.toLowerCase() !== "m") return;
      const tag = document.activeElement?.tagName.toLowerCase();
      if (tag === "input" || tag === "textarea" || tag === "select") return;
      if (this.voice.isJoined()) {
        this.voice.toggleMute();
      }
    });

    const params = new URLSearchParams(window.location.search);
    const inviteCode = params.get("room");
    if (inviteCode) {
      this.joinCodeInput = normalizeRoomCode(inviteCode);
      this.roomSetupMode = "join";
      this.screen = "room_setup";
    }

    this.network.setListeners({
      onStateChange: (snapshot) => this.handleRoomState(snapshot),
      onChatMessage: (msg) => {
        this.chatMessages.push(msg);
        if (this.chatMessages.length > 60) this.chatMessages.shift();
        if (this.chatCollapsed && this.screen === "living_room") {
          this.hasUnreadChat = true;
          this.updateChatContainerDOM();
        } else if (this.screen === "living_room") {
          this.updateChatLogDOM();
        }
      },
      onChatHistory: (msgs) => {
        this.chatMessages = msgs.slice(-60);
        if (this.screen === "living_room") this.updateChatLogDOM();
      },
      onPlayerSticker: (payload) => {
        if (this.mutedSessionIds.has(payload.sessionId)) return;
        const def = STICKER_BY_ID[payload.stickerId];
        if (!def) return;
        if (payload.sessionId !== this.network.getSessionId()) {
          audioManager.playEmote();
        }
        this.getVillaScene()?.showSticker(payload.sessionId, payload.stickerId);
        const sender = this.roomSnapshot?.players.find((p) => p.sessionId === payload.sessionId);
        this.chatMessages.push({
          id: payload.id,
          sessionId: payload.sessionId,
          senderName: payload.playerName,
          characterId: sender?.characterId ?? DEFAULT_CHARACTER_ID,
          text: def.caption,
          kind: "chat",
          timestamp: payload.timestamp,
          stickerId: payload.stickerId,
        });
        if (this.chatMessages.length > 60) this.chatMessages.shift();
        if (this.chatCollapsed && this.screen === "living_room") {
          this.hasUnreadChat = true;
          this.updateChatContainerDOM();
        } else if (this.screen === "living_room") {
          this.updateChatLogDOM();
        }
      },
      onInteractionEvent: (evt) => {
        this.showToast(evt.feedback);
        if (evt.objectId === "living_phone") audioManager.playPhoneRing();
        else if (evt.objectId === "bedroom_lamp") audioManager.playSwitch();
        else audioManager.playPop();
      },
      onMissionEvent: (evt) => {
        if (evt.roomId === this.currentRoomId) {
          this.showToast(evt.text);
          if (evt.kind === "complete") audioManager.playChime();
          else if (evt.kind === "correct") audioManager.playEmote();
          else if (evt.kind === "funny" || evt.kind === "failed") audioManager.playDoorLocked();
          else audioManager.playPop();
        }
      },
      onMissionSecret: (payload) => {
        this.missionSecrets[payload.missionId] = payload.prompt;
        this.refreshMissionOverlay();
      },
      onMissionDrawStroke: (payload) => {
        if (this.missionOverlay?.getActiveMissionId() === payload.missionId) {
          this.missionOverlay.applyRemoteStroke(payload.stroke);
        }
      },
      onSurpriseEvent: (evt) => {
        this.showToast(`${evt.title} — ${evt.message}`);
        if (evt.id === "mystery_phone") audioManager.playPhoneRing();
        else if (evt.id === "power_outage") audioManager.playSwitch();
        else audioManager.playChime();
        this.getVillaScene()?.setSurpriseEvent(evt);
      },
      onFinaleClues: (clues) => {
        this.relayClues = clues;
        this.refreshStoryOverlay();
      },
      onVoicePeerJoined: (sid) => this.voice.handlePeerJoined(sid),
      onVoicePeerLeft: (sid) => this.voice.handlePeerLeft(sid),
      onVoiceSignal: (msg) => void this.voice.handleSignal(msg),
      onServerError: (message) => {
        this.errorMessage = message;
        this.showToast(message);
        if (this.screen === "lobby") this.render();
      },
      onStatusChange: (status, detail) => {
        const wasReconnecting = this.connectionStatus === "reconnecting";
        this.connectionStatus = status;
        this.statusDetail = detail ?? "";
        if (wasReconnecting && status === "connected") {
          trackEvent("reconnection_success", this.profile.playerId);
        }
        if (this.screen === "living_room") this.updateStatusDotDOM();
      },
      onLeave: () => {
        if (this.playMode === "online" && this.screen !== "welcome") {
          this.roomSnapshot = null;
          this.showToast("Left the villa room.");
          this.goToWelcome();
        }
      },
    });

    this.render();
  }

  private getVillaScene(): VillaRoomScene | null {
    const scene = this.game.scene.getScene("VillaRoomScene") as VillaRoomScene | null;
    return scene && this.game.scene.isActive("VillaRoomScene") ? scene : null;
  }

  private handleRoomState(snapshot: RoomStateSnapshot): void {
    this.roomSnapshot = snapshot;
    const myId = this.network.getSessionId();
    const me = snapshot.players.find((p) => p.sessionId === myId);
    if (me && me.currentRoom !== this.currentRoomId) {
      this.currentRoomId = me.currentRoom;
      audioManager.playDoorStep();
    }

    if ((snapshot.phase === "intro" || snapshot.phase === "exploring") && this.screen === "lobby") {
      this.introVisible = snapshot.phase === "intro";
      this.introSlideIndex = 0;
      this.enterLivingRoom("online");
      return;
    }

    if (snapshot.phase === "lobby" && this.screen === "living_room" && this.playMode === "online") {
      this.introVisible = false;
      this.relayClues = [];
      this.leaveToScene("WelcomeScene");
      this.screen = "lobby";
      this.render();
      return;
    }

    if (this.screen === "lobby") {
      this.render();
    } else if (this.screen === "living_room") {
      if (snapshot.phase === "exploring" && this.introVisible) {
        this.introVisible = false;
      }
      if (snapshot.phase === "intro" && !this.introVisible) {
        this.introVisible = true;
        this.introSlideIndex = 0;
      }
      const scene = this.getVillaScene();
      scene?.syncPlayers(snapshot.players);
      scene?.setRoomProps({
        tvChannel: snapshot.tvChannel,
        bedroomLampOn: snapshot.bedroomLampOn,
        stoveBubbling: snapshot.stoveBubbling,
      });
      scene?.setGardenProps(snapshot.gardenProps);
      scene?.setSurpriseEvent(snapshot.surpriseEvent);
      this.updateHudCountDOM();
      this.updateMiniMapDOM();
      this.updateMissionBadgeDOM();
      this.refreshMissionOverlay();
      this.refreshStoryOverlay();
    }
  }

  private enterLivingRoom(mode: "online" | "solo"): void {
    this.playMode = mode;
    this.screen = "living_room";
    this.hudTray = "none";
    this.nearbyTarget = null;
    this.hasUnreadChat = false;

    const latestSnap = mode === "online" ? this.network.buildSnapshot() : null;
    if (latestSnap) this.roomSnapshot = latestSnap;
    const myId = mode === "online" ? this.network.getSessionId() : "solo_local";
    const me = latestSnap?.players.find((p) => p.sessionId === myId);
    this.currentRoomId = me?.currentRoom ?? "living_room";

    if (this.game.scene.isActive("WelcomeScene")) {
      this.game.scene.stop("WelcomeScene");
    }
    this.game.scene.start("VillaRoomScene", {
      mode,
      roomId: this.currentRoomId,
      localSessionId: myId,
      localProfile: {
        displayName: this.profile.displayName,
        characterId: this.profile.characterId,
        outfitId: this.profile.outfitId,
        accessoryId: this.profile.accessoryId,
      },
      initialPlayers: latestSnap?.players ?? [],
      tvChannel: latestSnap?.tvChannel ?? this.soloTvChannel,
      bedroomLampOn: latestSnap?.bedroomLampOn ?? this.soloBedroomLampOn,
      stoveBubbling: latestSnap?.stoveBubbling ?? this.soloStoveBubbling,
      callbacks: {
        onMoveInput: (dx: number, dy: number) => {
          if (this.playMode === "online") {
            this.network.sendMoveInput(dx, dy);
          }
        },
        onInteractRequest: (objectId: string) => this.handleInteraction(objectId),
        onDoorRequest: (door: DoorPortal) => this.handleDoorRequest(door),
        onNearbyChange: (target: RoomPromptTarget | null) => {
          this.nearbyTarget = target;
          this.updatePromptDOM();
        },
        getLatestPlayers: () =>
          this.playMode === "online" ? this.network.buildSnapshot().players : [],
      },
    });

    if (mode === "solo") {
      this.chatMessages = [
        {
          id: "solo_sys",
          sessionId: "system",
          senderName: "Villa",
          characterId: "karthik",
          text: "Offline Solo Preview — walk through any doorway to explore all 5 rooms!",
          kind: "system",
          timestamp: Date.now(),
        },
      ];
    }

    audioManager.playChime();
    this.render();
  }

  private handleDoorRequest(door: DoorPortal): void {
    audioManager.playDoorStep();
    if (this.playMode === "online") {
      this.network.sendEnterDoor(door.id);
      return;
    }
    const scene = this.getVillaScene();
    if (!scene) return;
    this.currentRoomId = door.targetRoom;
    scene.transitionToRoom(door.targetRoom, door.targetX, door.targetY);
    scene.setGardenProps(this.soloGardenProps);
    this.updateHudCountDOM();
    this.updateMiniMapDOM();
    this.updateMissionBadgeDOM();
    this.refreshMissionOverlay();
    this.showToast(`Entered the ${ROOM_LAYOUTS[door.targetRoom].name}`);
  }

  private getRoomMissionId(roomId: VillaRoomId): MissionId | null {
    if (roomId === "kitchen") return "kitchen_impossible_dinner";
    if (roomId === "bedroom") return "bedroom_phantom_photo";
    if (roomId === "garden") return "garden_living_drawings";
    return null;
  }

  private openRoomMissionBriefing(missionId: MissionId): void {
    if (this.playMode === "online") {
      this.network.sendMissionOpenBriefing(missionId);
      return;
    }
    const def = MISSION_DEFINITIONS[missionId];
    this.soloMission = {
      missionId,
      roomId: def.roomId,
      status: "briefing",
      variantId: "",
      mode: "default",
      phaseDetail: "",
      observeSecondsLeft: 0,
      timerSeconds: def.durationSeconds,
      progress: 0,
      maxProgress: 0,
      roles: { solo_local: "solo_all" },
      assignedPlayers: ["solo_local"],
      clueReward: def.clueRewardTitle,
      funnyEventText: "",
      foundIds: [],
      twistTriggered: false,
      twistText: "",
      currentStepIndex: 0,
      currentClueText: "",
      mistakes: 0,
      contributions: { solo_local: 0 },
    };
    this.refreshMissionOverlay();
  }

  private startSoloMission(missionId: MissionId, mode: "default" | "alt"): void {
    if (this.soloMissionTimer) window.clearInterval(this.soloMissionTimer);
    const def = MISSION_DEFINITIONS[missionId];

    if (missionId === "kitchen_impossible_dinner") {
      this.soloVariantIdx = Math.floor(Math.random() * COOKING_VARIANTS.length);
      const v = COOKING_VARIANTS[this.soloVariantIdx];
      this.soloCookingSteps = v.steps.map((s) => ({ ...s }));
      this.soloMission = {
        missionId,
        roomId: def.roomId,
        status: "active",
        variantId: v.id,
        mode: "default",
        phaseDetail: "cooking",
        observeSecondsLeft: 0,
        timerSeconds: def.durationSeconds,
        progress: 0,
        maxProgress: v.steps.length,
        roles: { solo_local: "solo_all" },
        assignedPlayers: ["solo_local"],
        clueReward: def.clueRewardTitle,
        funnyEventText: "",
        foundIds: [],
        twistTriggered: false,
        twistText: "",
        currentStepIndex: 0,
        currentClueText: this.soloCookingSteps[0].clue,
        mistakes: 0,
        contributions: { solo_local: 0 },
      };
    } else if (missionId === "bedroom_phantom_photo") {
      this.soloVariantIdx = Math.floor(Math.random() * MEMORY_VARIANTS.length);
      const v = MEMORY_VARIANTS[this.soloVariantIdx];
      this.soloMission = {
        missionId,
        roomId: def.roomId,
        status: "active",
        variantId: v.id,
        mode: "default",
        phaseDetail: "observe",
        observeSecondsLeft: v.observeSeconds,
        timerSeconds: def.durationSeconds,
        progress: 0,
        maxProgress: v.hotspots.length,
        roles: { solo_local: "solo_all" },
        assignedPlayers: ["solo_local"],
        clueReward: def.clueRewardTitle,
        funnyEventText: "",
        foundIds: [],
        twistTriggered: false,
        twistText: "",
        currentStepIndex: 0,
        currentClueText: "",
        mistakes: 0,
        contributions: { solo_local: 0 },
      };
    } else {
      this.soloVariantIdx = Math.floor(Math.random() * DRAWING_VARIANTS.length);
      const v = DRAWING_VARIANTS[this.soloVariantIdx];
      this.soloSecretPrompt =
        mode === "alt" ? v.shadowRounds[0].correctAnswer : v.rounds[0].prompt;
      this.soloMission = {
        missionId,
        roomId: def.roomId,
        status: "active",
        variantId: v.id,
        mode,
        phaseDetail: mode === "alt" ? "shadow" : "draw",
        observeSecondsLeft: 0,
        timerSeconds: def.durationSeconds,
        progress: 0,
        maxProgress: mode === "alt" ? v.shadowRounds.length : v.rounds.length,
        roles: { solo_local: "solo_all" },
        assignedPlayers: ["solo_local"],
        clueReward: def.clueRewardTitle,
        funnyEventText: "",
        foundIds: [],
        twistTriggered: false,
        twistText: "",
        currentStepIndex: 0,
        currentClueText: "",
        mistakes: 0,
        contributions: { solo_local: 0 },
      };
    }

    this.soloMissionTimer = window.setInterval(() => {
      if (!this.soloMission || this.soloMission.status !== "active") return;
      if (
        this.soloMission.missionId === "bedroom_phantom_photo" &&
        this.soloMission.phaseDetail === "observe"
      ) {
        this.soloMission.observeSecondsLeft = Math.max(0, this.soloMission.observeSecondsLeft - 1);
        if (this.soloMission.observeSecondsLeft <= 0) {
          this.soloMission.phaseDetail = "spot";
        }
      } else {
        this.soloMission.timerSeconds = Math.max(0, this.soloMission.timerSeconds - 1);
        if (this.soloMission.timerSeconds <= 0) {
          this.soloMission.status = "failed";
          this.soloMission.funnyEventText = "Time's up! Give it another playful try!";
          audioManager.playDoorLocked();
        }
      }
      this.refreshMissionOverlay();
    }, 1000);

    audioManager.playChime();
    this.refreshMissionOverlay();
  }

  private handleSoloMissionAction(msg: MissionActionMessage): void {
    const m = this.soloMission;
    if (!m || m.status !== "active") return;

    if (m.missionId === "kitchen_impossible_dinner" && msg.actionType === "pick_ingredient") {
      const v = COOKING_VARIANTS[this.soloVariantIdx] ?? COOKING_VARIANTS[0];
      const step = this.soloCookingSteps[m.currentStepIndex];
      if (step && msg.value === step.ingredientId) {
        m.foundIds.push(step.id);
        m.progress += 1;
        m.currentStepIndex += 1;
        m.contributions.solo_local = (m.contributions.solo_local ?? 0) + 1;
        m.funnyEventText = "";
        audioManager.playEmote();

        if (!m.twistTriggered && m.currentStepIndex === v.twistAtStep && m.currentStepIndex + 1 < this.soloCookingSteps.length) {
          m.twistTriggered = true;
          m.twistText = v.twistMessage;
          m.funnyEventText = v.twistMessage;
          const a = this.soloCookingSteps[m.currentStepIndex];
          this.soloCookingSteps[m.currentStepIndex] = this.soloCookingSteps[m.currentStepIndex + 1];
          this.soloCookingSteps[m.currentStepIndex + 1] = a;
        }

        if (m.progress >= m.maxProgress) {
          m.status = "success";
          m.funnyEventText = "Bon appétit! Clue note discovered in the steam!";
          this.soloClues.add(MISSION_DEFINITIONS[m.missionId].clueRewardId);
          audioManager.playChime();
        } else {
          m.currentClueText = this.soloCookingSteps[m.currentStepIndex]?.clue ?? "";
        }
      } else {
        m.mistakes += 1;
        m.funnyEventText = FUNNY_MISTAKE_LINES.kitchen[m.mistakes % FUNNY_MISTAKE_LINES.kitchen.length];
        audioManager.playDoorLocked();
      }
    } else if (m.missionId === "bedroom_phantom_photo") {
      if (msg.actionType === "ready_to_spot") {
        m.phaseDetail = "spot";
        m.observeSecondsLeft = 0;
        audioManager.playPop();
      } else if (msg.actionType === "spot_difference") {
        const v = MEMORY_VARIANTS[this.soloVariantIdx] ?? MEMORY_VARIANTS[0];
        const spot = v.hotspots.find((h) => h.id === msg.value);
        if (spot && !m.foundIds.includes(spot.id)) {
          m.foundIds.push(spot.id);
          m.progress += 1;
          m.contributions.solo_local = (m.contributions.solo_local ?? 0) + 1;
          m.funnyEventText = `Spotted: ${spot.label}!`;
          audioManager.playEmote();
          if (m.progress >= m.maxProgress) {
            m.status = "success";
            m.funnyEventText = "Click! Secret crescent drawer popped open — Silver Key discovered!";
            this.soloClues.add(MISSION_DEFINITIONS[m.missionId].clueRewardId);
            audioManager.playChime();
          }
        } else if (!spot) {
          m.mistakes += 1;
          m.funnyEventText = FUNNY_MISTAKE_LINES.bedroom[m.mistakes % FUNNY_MISTAKE_LINES.bedroom.length];
          audioManager.playDoorLocked();
        }
      }
    } else if (m.missionId === "garden_living_drawings") {
      const v = DRAWING_VARIANTS[this.soloVariantIdx] ?? DRAWING_VARIANTS[0];
      const roundIdx = m.currentStepIndex;
      const matched =
        m.mode === "alt"
          ? msg.value === v.shadowRounds[roundIdx]?.correctAnswer
          : isGuessMatch(
              msg.value,
              v.rounds[roundIdx]?.prompt ?? "",
              v.rounds[roundIdx]?.aliases ?? []
            );

      if (matched) {
        const item = m.mode === "alt" ? v.shadowRounds[roundIdx] : v.rounds[roundIdx];
        const label = m.mode === "alt" ? v.shadowRounds[roundIdx].correctAnswer : v.rounds[roundIdx].prompt;
        m.foundIds.push(item.id);
        m.progress += 1;
        m.currentStepIndex += 1;
        m.contributions.solo_local = (m.contributions.solo_local ?? 0) + 1;
        m.funnyEventText = `Poof! "${label}" sprang to life in the Garden!`;
        const pt = GARDEN_PROP_SPOTS[this.soloGardenProps.length % GARDEN_PROP_SPOTS.length];
        this.soloGardenProps.push({
          id: `solo_prop_${Date.now()}`,
          propType: item.propType,
          label,
          x: pt.x,
          y: pt.y,
        });
        this.getVillaScene()?.setGardenProps([...this.soloGardenProps]);
        this.missionOverlay?.applyRemoteStroke({ points: [], color: "#3A261A", size: 4, isClear: true });
        audioManager.playEmote();

        if (m.progress >= m.maxProgress) {
          m.status = "success";
          this.soloClues.add(MISSION_DEFINITIONS[m.missionId].clueRewardId);
          audioManager.playChime();
        } else {
          this.soloSecretPrompt =
            m.mode === "alt"
              ? v.shadowRounds[m.currentStepIndex]?.correctAnswer ?? ""
              : v.rounds[m.currentStepIndex]?.prompt ?? "";
        }
      } else {
        m.mistakes += 1;
        m.funnyEventText = FUNNY_MISTAKE_LINES.garden[m.mistakes % FUNNY_MISTAKE_LINES.garden.length];
        audioManager.playDoorLocked();
      }
    }

    this.refreshMissionOverlay();
  }

  private handleInteraction(objectId: string): void {
    if (this.playMode === "online") {
      this.network.sendInteract(objectId);
      return;
    }

    const scene = this.getVillaScene();
    if (!scene) return;
    const room = ROOM_LAYOUTS[this.currentRoomId];
    const obj = room.interactables.find((i) => i.id === objectId);
    if (!obj) return;

    if (obj.action === "sit") {
      const seated = scene.setSoloSeated(
        obj.id,
        obj.seatX ?? obj.x + obj.width / 2,
        obj.seatY ?? obj.y + obj.height - 6
      );
      this.showToast(
        seated ? `Cozy! Press WASD or E to leave the ${obj.label.toLowerCase()}.` : "Back on your feet!"
      );
      audioManager.playPop();
    } else if (obj.action === "tv") {
      this.soloTvChannel = (this.soloTvChannel + 1) % 4;
      scene.setRoomProps({ tvChannel: this.soloTvChannel });
      const shows = ["Cozy Fireplace", "Mystery Static...?", "Cartoon Cooking Show", "Starlight Weather"];
      this.showToast(`TV changed to: ${shows[this.soloTvChannel]}`);
      audioManager.playPop();
    } else if (obj.action === "lamp") {
      this.soloBedroomLampOn = !this.soloBedroomLampOn;
      scene.setRoomProps({ bedroomLampOn: this.soloBedroomLampOn });
      this.showToast(
        this.soloBedroomLampOn ? "Warm bedside lamp switched ON." : "Bedside lamp dimmed OFF — spooky!"
      );
      audioManager.playSwitch();
    } else if (obj.action === "stove") {
      this.openRoomMissionBriefing("kitchen_impossible_dinner");
    } else if (obj.id === "bedroom_photos") {
      this.openRoomMissionBriefing("bedroom_phantom_photo");
    } else if (obj.id === "garden_easel") {
      this.openRoomMissionBriefing("garden_living_drawings");
    } else if (obj.action === "phone") {
      audioManager.playPhoneRing();
      this.showToast(`"Click... seven chairs await you in the kitchen." The line goes quiet!`);
    } else {
      audioManager.playPop();
      this.showToast(obj.flavorText ?? `You inspect the ${obj.label}.`);
    }
  }

  private leaveToScene(target: "WelcomeScene"): void {
    if (this.game.scene.isActive("VillaRoomScene")) {
      this.game.scene.stop("VillaRoomScene");
    }
    if (!this.game.scene.isActive(target)) {
      this.game.scene.start(target);
    }
  }

  private async goToWelcome(): Promise<void> {
    this.stopPreviewLoop();
    this.errorMessage = "";
    this.infoMessage = "";
    this.openModal = "none";
    this.hudTray = "none";
    this.nearbyTarget = null;
    if (this.soloMissionTimer) {
      window.clearInterval(this.soloMissionTimer);
      this.soloMissionTimer = null;
    }
    this.soloMission = null;
    this.missionOverlay = null;
    this.voice.leaveVoice();
    if (this.playMode === "online" && this.network.isConnected()) {
      await this.network.leaveRoom();
    }
    this.roomSnapshot = null;
    this.leaveToScene("WelcomeScene");
    this.screen = "welcome";
    this.render();
  }

  private showToast(text: string): void {
    this.toastText = text;
    if (this.toastTimer !== null) window.clearTimeout(this.toastTimer);
    let el = this.uiRoot.querySelector(".ene-toast") as HTMLElement | null;
    if (!el) {
      el = document.createElement("div");
      el.className = "ene-toast";
      this.uiRoot.appendChild(el);
    }
    el.textContent = text;
    this.toastTimer = window.setTimeout(() => {
      this.toastText = "";
      this.uiRoot.querySelector(".ene-toast")?.remove();
    }, 3400);
  }

  private render(): void {
    this.stopPreviewLoop();
    this.uiRoot.innerHTML = "";

    if (this.screen === "welcome") {
      this.uiRoot.appendChild(this.renderWelcomeScreen());
    } else if (this.screen === "room_setup") {
      this.uiRoot.appendChild(this.renderRoomSetupScreen());
    } else if (this.screen === "character_select") {
      this.uiRoot.appendChild(this.renderCharacterSelectScreen());
    } else if (this.screen === "lobby") {
      this.uiRoot.appendChild(this.renderLobbyScreen());
    } else if (this.screen === "living_room") {
      this.uiRoot.appendChild(this.renderLivingRoomHud());
    }

    if (this.openModal === "how_to_play") {
      this.uiRoot.appendChild(this.renderHowToPlayModal());
    } else if (this.openModal === "settings") {
      this.uiRoot.appendChild(this.renderSettingsModal());
    } else if (this.openModal === "journal") {
      const clues =
        this.playMode === "online"
          ? (this.roomSnapshot?.unlockedClues ?? [])
          : Array.from(this.soloClues);
      this.uiRoot.appendChild(renderStoryJournalModal(clues, this.getStoryCallbacks()));
    } else if (this.openModal === "profile") {
      this.uiRoot.appendChild(this.renderProfileModal());
    } else if (this.openModal === "feedback") {
      this.uiRoot.appendChild(this.renderFeedbackModal());
    } else if (this.openModal === "players") {
      this.uiRoot.appendChild(this.renderPlayersSafetyModal());
    }

    if (this.toastText) {
      const toast = document.createElement("div");
      toast.className = "ene-toast";
      toast.textContent = this.toastText;
      this.uiRoot.appendChild(toast);
    }
  }

  private isTouchDevice(): boolean {
    if (typeof window === "undefined") return false;
    return (
      window.matchMedia?.("(pointer: coarse)").matches ||
      "ontouchstart" in window ||
      navigator.maxTouchPoints > 0
    );
  }

  private formatPromptForDevice(text: string): string {
    if (!this.isTouchDevice()) return text;
    return text.replace(/Press E to\s+/gi, "Tap to ").replace(/Press E/gi, "Tap");
  }

  private toggleFullscreen(): void {
    try {
      if (document.fullscreenElement) {
        void document.exitFullscreen();
      } else {
        void document.documentElement.requestFullscreen?.();
      }
    } catch {
      this.showToast("Fullscreen is not supported on this browser.");
    }
  }

  // ------------------------------------------------------------------
  // SCREEN 1: WELCOME
  // ------------------------------------------------------------------
  private renderWelcomeScreen(): HTMLElement {
    const el = document.createElement("div");
    el.className = "ene-welcome";
    el.innerHTML = `
      <div class="ene-welcome-topbar">
        <div class="ene-badge-pill">
          <span class="ene-badge-full">${icon("film", 14)} Ep 01 · The Seventh Guest</span>
          <span class="ene-badge-short">${icon("film", 13)} Ep 1</span>
        </div>
        <div class="ene-welcome-topbar-actions">
          <button class="ene-btn ene-btn-ghost ene-btn-sm interactive" id="btn-profile" aria-label="Profile">
            ${icon("profile", 16)}<span class="ene-btn-label"> Profile</span>
          </button>
          <button class="ene-btn ene-btn-ghost ene-btn-sm interactive" id="btn-sound" aria-label="Toggle music">
            ${icon(audioManager.isMusicEnabled() ? "musicOn" : "musicOff", 16)}<span class="ene-btn-label"> ${audioManager.isMusicEnabled() ? "Music On" : "Muted"}</span>
          </button>
          <button class="ene-btn ene-btn-ghost ene-btn-sm interactive" id="btn-settings" aria-label="Settings">
            ${icon("settings", 16)}<span class="ene-btn-label"> Settings</span>
          </button>
        </div>
      </div>

      <div class="ene-welcome-hero">
        <div class="ene-logo-crest">
          <h1 class="ene-logo-wordmark">ENE</h1>
          <p class="ene-logo-tagline">Six friends. One villa. Zero cancelled plans.</p>
        </div>
      </div>

      <div class="ene-welcome-actions">
        <div class="ene-welcome-primary-row">
          <button class="ene-btn ene-btn-primary interactive" id="btn-create">${icon("play", 16)} Play Together</button>
          <button class="ene-btn ene-btn-sage interactive" id="btn-join">${icon("join", 16)} Join Room</button>
        </div>
        <div class="ene-welcome-secondary-row">
          <button class="ene-btn ene-btn-ghost ene-btn-sm interactive" id="btn-solo">${icon("solo", 15)} Solo Explore</button>
          <button class="ene-btn ene-btn-ghost ene-btn-sm interactive" id="btn-howto">${icon("info", 15)} How to Play</button>
        </div>
      </div>
    `;

    el.querySelector("#btn-profile")?.addEventListener("click", () => {
      audioManager.unlock();
      this.openModal = "profile";
      this.linkStatusMessage = "";
      this.render();
      void this.auth.fetchHistory(this.profile.playerId).then((hist) => {
        this.playerHistory = hist;
        if (this.openModal === "profile") this.render();
      });
    });
    el.querySelector("#btn-sound")?.addEventListener("click", () => {
      audioManager.unlock();
      audioManager.setMusicEnabled(!audioManager.isMusicEnabled());
      this.persistPreferences();
      audioManager.playPop();
      this.render();
    });
    el.querySelector("#btn-settings")?.addEventListener("click", () => {
      audioManager.unlock();
      this.openModal = "settings";
      this.render();
    });
    el.querySelector("#btn-howto")?.addEventListener("click", () => {
      audioManager.unlock();
      this.openModal = "how_to_play";
      this.render();
    });
    el.querySelector("#btn-create")?.addEventListener("click", () => {
      audioManager.unlock();
      audioManager.playPop();
      this.roomSetupMode = "create";
      this.errorMessage = "";
      this.infoMessage = "";
      this.screen = "room_setup";
      this.render();
    });
    el.querySelector("#btn-join")?.addEventListener("click", () => {
      audioManager.unlock();
      audioManager.playPop();
      this.roomSetupMode = "join";
      this.errorMessage = "";
      this.infoMessage = "";
      this.screen = "room_setup";
      this.render();
    });
    el.querySelector("#btn-solo")?.addEventListener("click", () => {
      audioManager.unlock();
      audioManager.playPop();
      this.playMode = "solo";
      this.screen = "character_select";
      this.render();
    });
    return el;
  }

  // ------------------------------------------------------------------
  // SCREEN 2: CREATE OR JOIN ROOM
  // ------------------------------------------------------------------
  private renderRoomSetupScreen(): HTMLElement {
    const wrap = document.createElement("div");
    wrap.className = "ene-screen-center";
    const isCreate = this.roomSetupMode === "create";

    wrap.innerHTML = `
      <div class="ene-card interactive">
        <div class="ene-card-header">
          <div>
            <h2 class="ene-card-title">${isCreate ? "Create a Private Villa" : "Join Your Friends"}</h2>
            <p class="ene-subtitle">${
              isCreate
                ? "We'll generate a unique 6-character code for up to 6 friends."
                : "Enter the 6-character invitation code your friend shared."
            }</p>
          </div>
          <button class="ene-btn ene-btn-cream ene-btn-sm" id="btn-back">← Back</button>
        </div>

        <div style="display:flex; gap:8px; margin-bottom:16px;">
          <button class="ene-btn ene-btn-sm ${isCreate ? "ene-btn-primary" : "ene-btn-cream"}" id="tab-create" style="flex:1;">Create Room</button>
          <button class="ene-btn ene-btn-sm ${!isCreate ? "ene-btn-sage" : "ene-btn-cream"}" id="tab-join" style="flex:1;">Join Room</button>
        </div>

        ${this.errorMessage ? `<div class="ene-error">${escapeHtml(this.errorMessage)}</div>` : ""}
        ${this.infoMessage ? `<div class="ene-info">${escapeHtml(this.infoMessage)}</div>` : ""}

        <div class="ene-field">
          <label class="ene-label" for="input-name">Your Display Name</label>
          <input class="ene-input" id="input-name" maxlength="${ENE_CONSTANTS.DISPLAY_NAME_MAX_LENGTH}" placeholder="e.g. Tharun, Anu, Sai..." value="${escapeAttr(this.profile.displayName)}" />
        </div>

        ${
          isCreate
            ? `
          <button class="ene-btn ene-btn-primary" id="btn-submit" style="width:100%;" ${this.isBusy ? "disabled" : ""}>
            ${this.isBusy ? "Setting up the villa..." : `${icon("door", 16)} Create Private Room`}
          </button>
          <p class="ene-subtitle" style="text-align:center; font-size:0.82rem; margin-top:10px;">
            Server: <code>${escapeHtml(this.network.getServerUrl())}</code>
          </p>
        `
            : `
          <div class="ene-field">
            <label class="ene-label" for="input-code">Invitation Code</label>
            <input class="ene-input ene-input-code" id="input-code" maxlength="${ENE_CONSTANTS.ROOM_CODE_LENGTH}" placeholder="ABC234" value="${escapeAttr(this.joinCodeInput)}" />
          </div>
          <button class="ene-btn ene-btn-sage" id="btn-submit" style="width:100%;" ${this.isBusy ? "disabled" : ""}>
            ${this.isBusy ? "Connecting..." : `${icon("join", 16)} Join Villa`}
          </button>
        `
        }

        <div style="margin-top:16px; padding-top:14px; border-top:1.5px dashed var(--ene-border); text-align:center;">
          <button class="ene-btn ene-btn-cream ene-btn-sm" id="btn-solo-fallback">
            Solo Preview (No Server Needed)
          </button>
        </div>
      </div>
    `;

    wrap.querySelector("#btn-back")?.addEventListener("click", () => this.goToWelcome());
    wrap.querySelector("#tab-create")?.addEventListener("click", () => {
      this.roomSetupMode = "create";
      this.errorMessage = "";
      this.render();
    });
    wrap.querySelector("#tab-join")?.addEventListener("click", () => {
      this.roomSetupMode = "join";
      this.errorMessage = "";
      this.render();
    });
    wrap.querySelector("#btn-solo-fallback")?.addEventListener("click", () => {
      const nameInput = wrap.querySelector("#input-name") as HTMLInputElement | null;
      if (nameInput) this.profile.displayName = sanitizeDisplayName(nameInput.value);
      saveProfile(this.profile);
      this.playMode = "solo";
      this.screen = "character_select";
      this.render();
    });

    const codeInput = wrap.querySelector("#input-code") as HTMLInputElement | null;
    codeInput?.addEventListener("input", () => {
      this.joinCodeInput = normalizeRoomCode(codeInput.value);
      codeInput.value = this.joinCodeInput;
    });

    wrap.querySelector("#btn-submit")?.addEventListener("click", async () => {
      audioManager.unlock();
      const nameInput = wrap.querySelector("#input-name") as HTMLInputElement | null;
      this.profile.displayName = sanitizeDisplayName(nameInput?.value ?? this.profile.displayName);
      saveProfile(this.profile);

      if (!isCreate && !isValidRoomCode(this.joinCodeInput)) {
        this.errorMessage = `Please enter a valid ${ENE_CONSTANTS.ROOM_CODE_LENGTH}-character room code.`;
        this.render();
        return;
      }

      this.isBusy = true;
      this.errorMessage = "";
      this.playMode = "online";
      this.render();

      try {
        const snapshot = isCreate
          ? await this.network.createRoom(this.profile)
          : await this.network.joinRoomByCode(this.joinCodeInput, this.profile);
        trackEvent(isCreate ? "room_created" : "room_joined", this.profile.playerId, {
          playerCount: snapshot.players.length,
        });
        this.roomSnapshot = snapshot;
        this.isBusy = false;
        this.screen = "character_select";
        audioManager.playChime();
        this.render();
      } catch (err) {
        this.isBusy = false;
        this.errorMessage =
          err instanceof Error
            ? err.message
            : "Could not connect to the multiplayer server. You can also try Solo Preview.";
        this.render();
      }
    });

    return wrap;
  }

  // ------------------------------------------------------------------
  // SCREEN 3: CHARACTER SELECTION
  // ------------------------------------------------------------------
  private renderCharacterSelectScreen(): HTMLElement {
    const wrap = document.createElement("div");
    wrap.className = "ene-screen-center";
    const selectedChar = CHARACTERS.find((c) => c.id === this.profile.characterId) ?? CHARACTERS[0];

    wrap.innerHTML = `
      <div class="ene-card ene-card-wide interactive">
        <div class="ene-card-header">
          <div>
            <h2 class="ene-card-title">Pick Your Villa Friend</h2>
            <p class="ene-subtitle">${
              this.playMode === "online" && this.roomSnapshot
                ? `Room ${escapeHtml(this.roomSnapshot.roomCode)} · Customize your look and preview animations`
                : "Offline Solo Preview · Customize your character before exploring"
            }</p>
          </div>
          <button class="ene-btn ene-btn-cream ene-btn-sm" id="btn-back">← Back</button>
        </div>

        <div class="ene-char-layout">
          <div class="ene-char-preview-box">
            <canvas class="ene-char-preview-canvas" id="char-preview" width="220" height="220"></canvas>
            <strong style="font-family:var(--ene-font-display); font-size:1.2rem;">${escapeHtml(selectedChar.name)}</strong>
            <span style="font-size:0.82rem; color:var(--ene-walnut-soft);">${escapeHtml(selectedChar.tagline)}</span>
            <div class="ene-chip-row" style="justify-content:center;">
              ${(["idle", "walk", "wave", "laugh", "dance", "sit", "cry", "surprise"] as CharacterAnimationState[])
                .map(
                  (a) =>
                    `<button class="ene-chip ${this.previewAnim === a ? "selected" : ""}" data-anim="${a}">${a}</button>`
                )
                .join("")}
            </div>
          </div>

          <div>
            <div class="ene-field">
              <label class="ene-label" for="char-name">Display Name</label>
              <input class="ene-input" id="char-name" maxlength="${ENE_CONSTANTS.DISPLAY_NAME_MAX_LENGTH}" value="${escapeAttr(this.profile.displayName)}" />
            </div>

            <div class="ene-field">
              <label class="ene-label">Pick Your ENE Crew Member</label>
              <div class="ene-char-grid">
                ${CHARACTERS.map((c) => {
                  const thumb = renderCharacterAvatarDataUrl(c.id, "classic", "none", 68);
                  return `
                  <button class="ene-char-tile ${c.id === this.profile.characterId ? "selected" : ""}" data-char="${c.id}" title="${escapeAttr(c.tagline)}">
                    <img class="ene-char-thumb" src="${thumb}" alt="${escapeAttr(c.name)}" />
                    <span>${escapeHtml(c.name)}</span>
                    <small class="ene-char-tagline">${escapeHtml(c.tagline)}</small>
                  </button>`;
                }).join("")}
              </div>
            </div>

            <div class="ene-field">
              <label class="ene-label">Outfit</label>
              <div class="ene-chip-row">
                ${Object.entries(OUTFIT_LABELS)
                  .map(
                    ([id, label]) =>
                      `<button class="ene-chip ${this.profile.outfitId === id ? "selected" : ""}" data-outfit="${id}">${escapeHtml(label)}</button>`
                  )
                  .join("")}
              </div>
            </div>

            <div class="ene-field">
              <label class="ene-label">Hat / Accessory</label>
              <div class="ene-chip-row">
                ${Object.entries(ACCESSORY_LABELS)
                  .map(
                    ([id, label]) =>
                      `<button class="ene-chip ${this.profile.accessoryId === id ? "selected" : ""}" data-acc="${id}">${escapeHtml(label)}</button>`
                  )
                  .join("")}
              </div>
            </div>

            <button class="ene-btn ene-btn-primary" id="btn-confirm-char" style="width:100%; margin-top:8px;">
              ${this.playMode === "online" ? "Enter Friend Lobby →" : "Enter Living Room →"}
            </button>
          </div>
        </div>
      </div>
    `;

    wrap.querySelector("#btn-back")?.addEventListener("click", () => this.goToWelcome());
    wrap.querySelectorAll("[data-char]").forEach((btn) => {
      btn.addEventListener("click", () => {
        this.profile.characterId = btn.getAttribute("data-char") as CharacterId;
        audioManager.playPop();
        this.render();
      });
    });
    wrap.querySelectorAll("[data-outfit]").forEach((btn) => {
      btn.addEventListener("click", () => {
        this.profile.outfitId = btn.getAttribute("data-outfit") as OutfitId;
        audioManager.playPop();
        this.render();
      });
    });
    wrap.querySelectorAll("[data-acc]").forEach((btn) => {
      btn.addEventListener("click", () => {
        this.profile.accessoryId = btn.getAttribute("data-acc") as AccessoryId;
        audioManager.playPop();
        this.render();
      });
    });
    wrap.querySelectorAll("[data-anim]").forEach((btn) => {
      btn.addEventListener("click", () => {
        this.previewAnim = btn.getAttribute("data-anim") as CharacterAnimationState;
        this.render();
      });
    });

    const nameEl = wrap.querySelector("#char-name") as HTMLInputElement | null;
    nameEl?.addEventListener("input", () => {
      this.profile.displayName = nameEl.value;
    });

    wrap.querySelector("#btn-confirm-char")?.addEventListener("click", () => {
      this.profile.displayName = sanitizeDisplayName(nameEl?.value ?? this.profile.displayName);
      saveProfile(this.profile);
      this.persistProfileToAuth();
      audioManager.playChime();
      if (this.playMode === "online") {
        this.network.sendProfile({
          displayName: this.profile.displayName,
          characterId: this.profile.characterId,
          outfitId: this.profile.outfitId,
          accessoryId: this.profile.accessoryId,
        });
        this.screen = "lobby";
        this.render();
      } else {
        this.enterLivingRoom("solo");
      }
    });

    const previewCanvas = wrap.querySelector("#char-preview") as HTMLCanvasElement | null;
    if (previewCanvas) {
      this.startPreviewLoop(previewCanvas);
    }

    return wrap;
  }

  private startPreviewLoop(canvas: HTMLCanvasElement): void {
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const start = performance.now();
    const loop = (now: number) => {
      const t = (now - start) / 1000;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.save();
      ctx.translate(canvas.width / 2, canvas.height - 28);
      drawCharacterOnCanvas(ctx, {
        characterId: this.profile.characterId,
        outfitId: this.profile.outfitId,
        accessoryId: this.profile.accessoryId,
        anim: this.previewAnim,
        timeSec: t,
        facing: "right",
        scale: 1.75,
      });
      ctx.restore();
      this.previewRaf = requestAnimationFrame(loop);
    };
    this.previewRaf = requestAnimationFrame(loop);
  }

  private stopPreviewLoop(): void {
    if (this.previewRaf !== null) {
      cancelAnimationFrame(this.previewRaf);
      this.previewRaf = null;
    }
  }

  // ------------------------------------------------------------------
  // SCREEN 4: FRIEND LOBBY (6 SLOTS)
  // ------------------------------------------------------------------
  private renderLobbyScreen(): HTMLElement {
    const wrap = document.createElement("div");
    wrap.className = "ene-screen-center";
    const snap = this.roomSnapshot;
    const myId = this.network.getSessionId();
    const players = snap?.players ?? [];
    const me = players.find((p) => p.sessionId === myId);
    const isOwner = Boolean(me?.isOwner || snap?.ownerSessionId === myId);
    const connectedCount = players.filter((p) => p.isConnected).length;
    const readyCount = players.filter((p) => p.isConnected && p.isReady).length;
    const inviteUrl = `${window.location.origin}${window.location.pathname}?room=${snap?.roomCode ?? ""}`;
    const canStartFull =
      connectedCount >= ENE_CONSTANTS.MIN_PLAYERS_FULL_ADVENTURE && readyCount === connectedCount;

    const slotsHtml = Array.from({ length: ENE_CONSTANTS.MAX_PLAYERS })
      .map((_, i) => {
        const p = players[i];
        if (!p) {
          return `
            <div class="ene-slot empty">
              <div style="opacity:0.45; color:var(--ene-oak-dark);">${icon("chair", 26)}</div>
              <strong style="font-size:0.86rem;">Chair ${i + 1}</strong>
              <span style="font-size:0.75rem;">Waiting for friend...</span>
            </div>`;
        }
        const avatarKey = `${p.characterId}_${p.outfitId}_${p.accessoryId}`;
        let avatarUrl = this.avatarCache.get(avatarKey);
        if (!avatarUrl) {
          avatarUrl = renderCharacterAvatarDataUrl(p.characterId, p.outfitId, p.accessoryId, 72);
          this.avatarCache.set(avatarKey, avatarUrl);
        }
        return `
          <div class="ene-slot ${p.isReady ? "ready" : ""}">
            ${p.isOwner ? `<span class="ene-slot-crown" title="Room Host">${icon("crown", 15)}</span>` : ""}
            <img src="${avatarUrl}" alt="${escapeAttr(p.displayName)}" width="56" height="56" />
            <strong style="font-size:0.9rem;">${escapeHtml(p.displayName)}${p.sessionId === myId ? " (You)" : ""}</strong>
            <span class="ene-slot-status ${
              !p.isConnected ? "ene-status-offline" : p.isReady ? "ene-status-ready" : "ene-status-waiting"
            }">
              ${!p.isConnected ? "Reconnecting" : p.isReady ? "Ready ✓" : "Getting Ready"}
            </span>
          </div>`;
      })
      .join("");

    wrap.innerHTML = `
      <div class="ene-card ene-card-wide interactive">
        <div class="ene-card-header">
          <div>
            <h2 class="ene-card-title">Friend Lobby (${connectedCount}/${ENE_CONSTANTS.MAX_PLAYERS})</h2>
            <p class="ene-subtitle">Share the code below so your friends can join from any device.</p>
          </div>
          <div style="display:flex; gap:8px;">
            <button class="ene-btn ene-btn-cream ene-btn-sm" id="btn-change-char">${icon("brush", 14)} Avatar</button>
            <button class="ene-btn ene-btn-cream ene-btn-sm" id="btn-leave">Leave</button>
          </div>
        </div>

        <div class="ene-room-code-box">
          <div>
            <div class="ene-label">Invitation Code</div>
            <div class="ene-room-code-value">${escapeHtml(snap?.roomCode ?? "------")}</div>
          </div>
          <div style="display:flex; gap:8px; flex-wrap:wrap;">
            <button class="ene-btn ene-btn-cream ene-btn-sm" id="btn-copy-link">${icon("copy", 14)} Copy Link</button>
            ${
              typeof navigator.share === "function"
                ? `<button class="ene-btn ene-btn-sage ene-btn-sm" id="btn-native-share">${icon("share", 14)} Share</button>`
                : ""
            }
          </div>
        </div>

        ${this.errorMessage ? `<div class="ene-error">${escapeHtml(this.errorMessage)}</div>` : ""}

        <div class="ene-slots-grid">${slotsHtml}</div>

        <div style="display:flex; gap:10px; flex-wrap:wrap; justify-content:space-between; align-items:center;">
          <button class="ene-btn ${me?.isReady ? "ene-btn-cream" : "ene-btn-sage"}" id="btn-ready">
            ${me?.isReady ? "Not Ready" : `${icon("check", 16)} Ready`}
          </button>

          ${
            isOwner
              ? `
            <div style="display:flex; gap:10px; flex-wrap:wrap;">
              <button class="ene-btn ene-btn-primary" id="btn-start-full" ${canStartFull ? "" : "disabled"}
                title="Requires 4–6 ready players">
                ${icon("film", 16)} Start Episode (${readyCount}/${Math.max(4, connectedCount)})
              </button>
              <button class="ene-btn ene-btn-cream" id="btn-start-proto"
                title="Enter the Living Room right now to test multiplayer movement & chat">
                ${icon("door", 16)} Enter Now
              </button>
            </div>`
              : `<span class="ene-subtitle">Waiting for the host to roll camera...</span>`
          }
        </div>
      </div>

      ${
        snap && snap.countdownRemaining > 0
          ? `<div class="ene-countdown-overlay">
               <div class="ene-countdown-number">${Math.ceil(snap.countdownRemaining)}</div>
             </div>`
          : ""
      }
    `;

    wrap.querySelector("#btn-change-char")?.addEventListener("click", () => {
      this.screen = "character_select";
      this.render();
    });
    wrap.querySelector("#btn-leave")?.addEventListener("click", () => this.goToWelcome());
    wrap.querySelector("#btn-copy-link")?.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(inviteUrl);
        this.showToast(`Copied invite link for ${snap?.roomCode ?? ""}!`);
      } catch {
        this.showToast(`Share code: ${snap?.roomCode ?? ""}`);
      }
    });
    wrap.querySelector("#btn-native-share")?.addEventListener("click", async () => {
      try {
        await navigator.share({
          title: "Join my ENE Villa!",
          text: `Come hang out in our ENE villa! Room code: ${snap?.roomCode ?? ""}`,
          url: inviteUrl,
        });
      } catch {
        /* User cancelled share sheet */
      }
    });
    wrap.querySelector("#btn-ready")?.addEventListener("click", () => {
      audioManager.playPop();
      this.network.sendReady(!me?.isReady);
    });
    wrap.querySelector("#btn-start-full")?.addEventListener("click", () => {
      this.errorMessage = "";
      this.network.sendStartGame(false);
    });
    wrap.querySelector("#btn-start-proto")?.addEventListener("click", () => {
      this.errorMessage = "";
      this.network.sendStartGame(true);
    });

    return wrap;
  }

  // ------------------------------------------------------------------
  // SCREEN 6: VILLA HUD (MINI-MAP + COLLAPSIBLE CHAT + CONTROLS)
  // ------------------------------------------------------------------
  private renderLivingRoomHud(): HTMLElement {
    const hud = document.createElement("div");
    hud.className = "ene-hud";
    const isOnline = this.playMode === "online";
    const count = isOnline ? (this.roomSnapshot?.players.filter((p) => p.isConnected).length ?? 1) : 1;
    const roomName = ROOM_LAYOUTS[this.currentRoomId].name;

    hud.innerHTML = `
      <div class="ene-hud-top">
        <div class="ene-hud-pill-group">
          <div class="ene-hud-pill">
            <span class="ene-dot" id="hud-conn-dot"></span>
            <span>${isOnline ? `Villa ${escapeHtml(this.roomSnapshot?.roomCode ?? "")}` : "Solo Preview (Offline)"}</span>
          </div>
          <div class="ene-hud-pill" id="hud-player-count">${icon("users", 14)} ${count}/${ENE_CONSTANTS.MAX_PLAYERS} · ${escapeHtml(roomName)}</div>
          <button class="ene-btn ene-btn-primary ene-btn-sm interactive" id="hud-mission-btn" style="display:none; min-height:32px; padding:4px 12px;"></button>
          <button class="ene-btn ene-btn-cream ene-btn-sm interactive" id="hud-clues-pill" style="min-height:32px; padding:4px 12px;">${icon("journal", 14)} Story (0/3)</button>
          ${isOnline ? `<span id="hud-voice-slot" style="display:inline-flex; gap:5px; align-items:center;"></span>` : ""}
        </div>
        <div style="display:flex; flex-direction:column; align-items:flex-end; gap:6px;">
          <div class="ene-hud-pill-group">
            <button class="ene-btn ene-btn-cream ene-btn-sm interactive" id="hud-map-toggle" title="Toggle Villa Map">${icon("map", 14)} Map</button>
            <button class="ene-btn ene-btn-cream ene-btn-sm interactive" id="hud-fullscreen" title="Fullscreen" aria-label="Fullscreen">${icon("fullscreen", 14)}</button>
            ${
              isOnline
                ? `<button class="ene-btn ene-btn-cream ene-btn-sm interactive" id="hud-players" title="Players, Mute & Report" aria-label="Players and Safety">${icon("shield", 14)}</button>`
                : ""
            }
            <button class="ene-btn ene-btn-cream ene-btn-sm interactive" id="hud-settings" title="Settings" aria-label="Settings">${icon("settings", 14)}</button>
            <button class="ene-btn ene-btn-cream ene-btn-sm interactive" id="hud-leave" aria-label="Exit">${icon("exit", 14)} Exit</button>
          </div>
          <div class="ene-minimap" id="hud-minimap" aria-label="Villa mini-map" style="display:${this.minimapExpanded ? "grid" : "none"};"></div>
        </div>
      </div>

      <div class="ene-rotate-banner ${this.rotateBannerDismissed ? "dismissed" : ""}" id="hud-rotate-banner">
        ${icon("rotate", 14)}<span>Rotate to landscape for the best view</span>
        <button id="hud-rotate-dismiss" aria-label="Dismiss rotate hint">${icon("close", 12)}</button>
      </div>

      <div id="hud-mission-overlay"></div>
      <div id="hud-story-overlay"></div>

      <button class="ene-prompt-banner interactive" id="hud-prompt" style="display:none;"></button>

      <div class="ene-joystick interactive" id="hud-joystick">
        <div class="ene-joystick-knob" id="hud-joystick-knob"></div>
      </div>

      <div class="ene-hud-bottom">
        <div id="hud-chat-slot" class="interactive"></div>

        <div class="ene-action-bar interactive">
          <div id="hud-tray-slot"></div>
          <div class="ene-action-buttons">
            <button class="ene-btn ene-use-btn ene-btn-sm" id="hud-btn-use" style="display:none;">${icon("interact", 15)} Use</button>
            <button class="ene-btn ene-btn-cream ene-btn-sm" id="hud-btn-quick">${icon("quickChat", 15)} Quick</button>
            <button class="ene-btn ene-btn-sage ene-btn-sm" id="hud-btn-emotes">${icon("emotes", 15)} Stickers</button>
          </div>
        </div>
      </div>
    `;

    hud.querySelector("#hud-map-toggle")?.addEventListener("click", () => {
      this.minimapExpanded = !this.minimapExpanded;
      const mapEl = hud.querySelector("#hud-minimap") as HTMLElement | null;
      if (mapEl) mapEl.style.display = this.minimapExpanded ? "grid" : "none";
      if (this.minimapExpanded) this.updateMiniMapDOM();
    });
    hud.querySelector("#hud-fullscreen")?.addEventListener("click", () => {
      this.toggleFullscreen();
    });
    hud.querySelector("#hud-btn-use")?.addEventListener("click", () => {
      this.getVillaScene()?.triggerNearby();
    });
    hud.querySelector("#hud-players")?.addEventListener("click", () => {
      this.reportTarget = null;
      this.reportStatusMessage = "";
      this.openModal = "players";
      this.render();
    });
    hud.querySelector("#hud-settings")?.addEventListener("click", () => {
      this.openModal = "settings";
      this.render();
    });
    hud.querySelector("#hud-leave")?.addEventListener("click", () => this.goToWelcome());
    hud.querySelector("#hud-prompt")?.addEventListener("click", () => {
      this.getVillaScene()?.triggerNearby();
    });
    hud.querySelector("#hud-mission-btn")?.addEventListener("click", () => {
      const mid = this.getRoomMissionId(this.currentRoomId);
      if (mid) this.openRoomMissionBriefing(mid);
    });
    hud.querySelector("#hud-clues-pill")?.addEventListener("click", () => {
      this.openModal = "journal";
      this.render();
    });
    hud.querySelector("#hud-rotate-dismiss")?.addEventListener("click", () => {
      this.rotateBannerDismissed = true;
      hud.querySelector("#hud-rotate-banner")?.classList.add("dismissed");
    });

    hud.querySelector("#hud-btn-emotes")?.addEventListener("click", () => {
      this.hudTray = this.hudTray === "emotes" ? "none" : "emotes";
      this.updateTrayDOM();
    });
    hud.querySelector("#hud-btn-quick")?.addEventListener("click", () => {
      this.hudTray = this.hudTray === "quick" ? "none" : "quick";
      this.updateTrayDOM();
    });

    this.attachJoystickHandlers(
      hud.querySelector("#hud-joystick") as HTMLElement,
      hud.querySelector("#hud-joystick-knob") as HTMLElement
    );

    setTimeout(() => {
      const overlayHost = this.uiRoot.querySelector("#hud-mission-overlay") as HTMLElement | null;
      if (overlayHost) {
        this.missionOverlay = new MissionOverlayController(overlayHost, {
          onStartMission: (missionId, mode) => {
            if (this.playMode === "online") {
              this.network.sendMissionStart(missionId, mode);
            } else {
              this.startSoloMission(missionId, mode);
            }
          },
          onAction: (msg) => {
            if (this.playMode === "online") {
              this.network.sendMissionAction(msg);
            } else {
              this.handleSoloMissionAction(msg);
            }
          },
          onDrawStroke: (missionId, stroke) => {
            if (this.playMode === "online") {
              this.network.sendMissionDrawStroke(missionId, stroke);
            }
          },
          onDismiss: (missionId) => {
            if (this.playMode === "online") {
              this.network.sendMissionDismissResults(missionId);
            } else {
              if (this.soloMissionTimer) window.clearInterval(this.soloMissionTimer);
              this.soloMission = null;
              this.refreshMissionOverlay();
            }
          },
        });
      }
      this.updateChatContainerDOM();
      this.updateStatusDotDOM();
      this.updatePromptDOM();
      this.updateMiniMapDOM();
      this.updateMissionBadgeDOM();
      this.updateVoiceControlsDOM();
      this.refreshMissionOverlay();
      this.refreshStoryOverlay();
    }, 0);

    return hud;
  }

  private updateChatContainerDOM(): void {
    const slot = this.uiRoot.querySelector("#hud-chat-slot");
    if (!slot) return;
    slot.innerHTML = "";

    if (this.chatCollapsed) {
      const btn = document.createElement("button");
      btn.className = "ene-btn ene-btn-cream ene-btn-sm ene-chat-pill-collapsed";
      btn.innerHTML = `${icon("chat", 15)} Chat${this.hasUnreadChat ? `<span class="ene-unread-dot"></span>` : ""}`;
      btn.addEventListener("click", () => {
        this.chatCollapsed = false;
        this.hasUnreadChat = false;
        this.updateChatContainerDOM();
      });
      slot.appendChild(btn);
      return;
    }

    const isOnline = this.playMode === "online";
    const panel = document.createElement("div");
    panel.className = "ene-chat-panel";
    panel.innerHTML = `
      <div class="ene-chat-header">
        <span class="ene-chat-title" style="display:inline-flex; align-items:center; gap:5px;">${icon("chat", 13)} Villa Chat</span>
        <button class="ene-chat-toggle-btn" id="hud-chat-collapse" title="Collapse chat">−</button>
      </div>
      <div class="ene-chat-log" id="hud-chat-log"></div>
      <form class="ene-chat-form" id="hud-chat-form">
        <input class="ene-chat-input" id="hud-chat-input" maxlength="${ENE_CONSTANTS.CHAT_MAX_LENGTH}" placeholder="${isOnline ? "Drop a message..." : "Try chat preview..."}" autocomplete="off" />
        <button class="ene-btn ene-btn-primary ene-btn-sm" type="submit" style="min-height:32px; padding:4px 10px;" aria-label="Send">${icon("send", 14)}</button>
      </form>
    `;

    panel.querySelector("#hud-chat-collapse")?.addEventListener("click", () => {
      this.chatCollapsed = true;
      this.updateChatContainerDOM();
    });

    const form = panel.querySelector("#hud-chat-form") as HTMLFormElement;
    const input = panel.querySelector("#hud-chat-input") as HTMLInputElement;
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const text = input.value.trim();
      if (!text) return;
      if (this.playMode === "online") {
        this.network.sendChat(text);
      } else {
        this.chatMessages.push({
          id: `${Date.now()}`,
          sessionId: "solo_local",
          senderName: this.profile.displayName,
          characterId: this.profile.characterId,
          text,
          kind: "chat",
          timestamp: Date.now(),
        });
        this.updateChatLogDOM();
      }
      input.value = "";
      input.blur();
    });

    slot.appendChild(panel);
    this.updateChatLogDOM();
  }

  private updateMiniMapDOM(): void {
    const map = this.uiRoot.querySelector("#hud-minimap");
    if (!map) return;

    const gridLayout: Array<{ col: number; row: number; roomId: VillaRoomId }> = [
      { col: 2, row: 1, roomId: "mystery_room" },
      { col: 1, row: 2, roomId: "kitchen" },
      { col: 2, row: 2, roomId: "living_room" },
      { col: 3, row: 2, roomId: "bedroom" },
      { col: 2, row: 3, roomId: "garden" },
    ];

    const players =
      this.playMode === "online"
        ? (this.roomSnapshot?.players.filter((p) => p.isConnected) ?? [])
        : [
            {
              sessionId: "solo_local",
              displayName: this.profile.displayName,
              characterId: this.profile.characterId,
              currentRoom: this.currentRoomId,
            },
          ];

    map.innerHTML = gridLayout
      .map((cell) => {
        const cfg = ROOM_LAYOUTS[cell.roomId];
        const isCurrent = cell.roomId === this.currentRoomId;
        const here = players.filter((p) => p.currentRoom === cell.roomId);
        const dots = here
          .map(
            (p) =>
              `<span class="ene-minimap-dot" style="background:${CHARACTER_BY_ID[p.characterId]?.primaryColor ?? "#DF6442"};" title="${escapeAttr(p.displayName)}"></span>`
          )
          .join("");
        return `
          <div class="ene-minimap-cell ${isCurrent ? "active" : ""}" style="grid-column:${cell.col}; grid-row:${cell.row};">
            <span>${escapeHtml(cfg.shortName)}</span>
            <div class="ene-minimap-dots">${dots}</div>
          </div>`;
      })
      .join("");
  }

  private updateTrayDOM(): void {
    const slot = this.uiRoot.querySelector("#hud-tray-slot");
    if (!slot) return;
    slot.innerHTML = "";
    if (this.hudTray === "none") return;

    const tray = document.createElement("div");
    if (this.hudTray === "emotes") {
      tray.className = "ene-popup-tray ene-sticker-drawer";

      const tabs = document.createElement("div");
      tabs.className = "ene-drawer-tabs";

      const stickersTab = document.createElement("button");
      stickersTab.className = `ene-drawer-tab ${this.reactionDrawerTab === "stickers" ? "active" : ""}`;
      stickersTab.innerHTML = `${icon("film", 13)} Stickers`;
      stickersTab.addEventListener("click", () => {
        this.reactionDrawerTab = "stickers";
        this.updateTrayDOM();
      });

      const emotesTab = document.createElement("button");
      emotesTab.className = `ene-drawer-tab ${this.reactionDrawerTab === "emotes" ? "active" : ""}`;
      emotesTab.innerHTML = `${icon("emotes", 13)} Emotes`;
      emotesTab.addEventListener("click", () => {
        this.reactionDrawerTab = "emotes";
        this.updateTrayDOM();
      });

      tabs.appendChild(stickersTab);
      tabs.appendChild(emotesTab);
      tray.appendChild(tabs);

      if (this.reactionDrawerTab === "stickers") {
        const grid = document.createElement("div");
        grid.className = "ene-sticker-grid";
        for (const s of STICKER_DEFINITIONS) {
          const btn = document.createElement("button");
          btn.className = "ene-sticker-item";
          btn.title = s.caption;
          const img = document.createElement("img");
          img.src = getStickerDataUrl(s.id);
          img.alt = s.caption;
          btn.appendChild(img);
          btn.addEventListener("click", () => {
            this.sendSticker(s.id);
            this.hudTray = "none";
            this.updateTrayDOM();
          });
          grid.appendChild(btn);
        }
        tray.appendChild(grid);
      } else {
        const grid = document.createElement("div");
        grid.className = "ene-emotes-grid";
        for (const e of EMOTES) {
          const btn = document.createElement("button");
          btn.className = "ene-tray-btn";
          btn.textContent = e.label;
          btn.addEventListener("click", () => {
            this.sendEmote(e.id);
            this.hudTray = "none";
            this.updateTrayDOM();
          });
          grid.appendChild(btn);
        }
        tray.appendChild(grid);
      }
    } else {
      tray.className = "ene-popup-tray ene-quick-tray";
      for (const q of QUICK_MESSAGES) {
        const btn = document.createElement("button");
        btn.className = "ene-tray-btn";
        btn.textContent = q.icon ? `${q.icon} ${q.text}` : q.text;
        btn.addEventListener("click", () => {
          this.sendQuick(q.id, q.text);
          this.hudTray = "none";
          this.updateTrayDOM();
        });
        tray.appendChild(btn);
      }
    }
    slot.appendChild(tray);
  }

  private sendEmote(emoteId: EmoteId): void {
    audioManager.playEmote();
    if (this.playMode === "online") {
      this.network.sendEmote(emoteId);
    } else {
      this.getVillaScene()?.triggerLocalEmoteSolo(emoteId);
    }
  }

  private sendSticker(stickerId: StickerId): void {
    audioManager.playEmote();
    if (this.playMode === "online") {
      this.network.sendSticker(stickerId);
    } else {
      const def = STICKER_BY_ID[stickerId];
      if (!def) return;
      this.getVillaScene()?.showSticker("solo_local", stickerId);
      this.chatMessages.push({
        id: `${Date.now()}`,
        sessionId: "solo_local",
        senderName: this.profile.displayName,
        characterId: this.profile.characterId,
        text: def.caption,
        kind: "chat",
        timestamp: Date.now(),
        stickerId,
      });
      this.updateChatLogDOM();
    }
  }

  private sendQuick(quickId: QuickMessageId, fallbackText: string): void {
    audioManager.playPop();
    if (this.playMode === "online") {
      this.network.sendQuickMessage(quickId);
    } else {
      this.chatMessages.push({
        id: `${Date.now()}`,
        sessionId: "solo_local",
        senderName: this.profile.displayName,
        characterId: this.profile.characterId,
        text: fallbackText,
        kind: "quick",
        timestamp: Date.now(),
      });
      this.updateChatLogDOM();
    }
  }

  private updateChatLogDOM(): void {
    const log = this.uiRoot.querySelector("#hud-chat-log") as HTMLElement | null;
    if (!log) return;
    log.innerHTML = this.chatMessages
      .filter((m) => m.kind === "system" || !this.mutedSessionIds.has(m.sessionId))
      .slice(-24)
      .map((m) => {
        if (m.kind === "system") {
          return `<div class="ene-chat-msg system">${escapeHtml(m.text)}</div>`;
        }
        if (m.stickerId) {
          const url = getStickerDataUrl(m.stickerId);
          return `<div class="ene-chat-msg ene-chat-sticker-row"><strong>${escapeHtml(m.senderName)}:</strong> <img class="ene-chat-sticker" src="${url}" alt="${escapeAttr(m.text)}" title="${escapeAttr(m.text)}" /></div>`;
        }
        return `<div class="ene-chat-msg"><strong>${escapeHtml(m.senderName)}:</strong> ${escapeHtml(m.text)}</div>`;
      })
      .join("");
    log.scrollTop = log.scrollHeight;
  }

  private updateVoiceControlsDOM(): void {
    const slot = this.uiRoot.querySelector("#hud-voice-slot");
    if (!slot || this.playMode !== "online") return;
    slot.innerHTML = "";

    if (!this.voice.isJoined()) {
      const joinBtn = document.createElement("button");
      joinBtn.className = "ene-btn ene-btn-sage ene-btn-sm interactive";
      joinBtn.style.minHeight = "30px";
      joinBtn.style.padding = "4px 11px";
      joinBtn.innerHTML = `${icon("headphones", 14)} Join Voice`;
      joinBtn.addEventListener("click", async () => {
        audioManager.unlock();
        const res = await this.voice.joinVoice();
        if (!res.ok) {
          this.showToast(res.error ?? "Voice chat unavailable.");
        } else {
          this.showToast("Voice connected — walk closer to hear friends in stereo!");
        }
        this.updateVoiceControlsDOM();
      });
      slot.appendChild(joinBtn);
      return;
    }

    const muted = this.voice.isMuted();
    const muteBtn = document.createElement("button");
    muteBtn.className = `ene-btn ene-btn-sm interactive ${muted ? "ene-btn-cream" : "ene-btn-sage"}`;
    muteBtn.style.minHeight = "30px";
    muteBtn.style.padding = "4px 10px";
    muteBtn.title = muted ? "Unmute microphone (M)" : "Mute microphone (M)";
    muteBtn.innerHTML = `${icon(muted ? "micOff" : "micOn", 14)} ${muted ? "Muted" : "Mic On"}`;
    muteBtn.addEventListener("click", () => {
      this.voice.toggleMute();
    });

    const intercomOn = this.voice.isIntercomOn();
    const modeBtn = document.createElement("button");
    modeBtn.className = `ene-btn ene-btn-sm interactive ${intercomOn ? "ene-btn-primary" : "ene-btn-cream"}`;
    modeBtn.style.minHeight = "30px";
    modeBtn.style.padding = "4px 10px";
    modeBtn.title = "Switch between room proximity audio and all-villa intercom";
    modeBtn.innerHTML = `${icon("radio", 14)} ${intercomOn ? "Intercom" : "Room"}`;
    modeBtn.addEventListener("click", () => {
      const on = this.voice.toggleIntercom();
      this.showToast(on ? "All-Villa Intercom ON — everyone hears you." : "Proximity Room Audio ON.");
    });

    const leaveBtn = document.createElement("button");
    leaveBtn.className = "ene-btn ene-btn-cream ene-btn-sm interactive";
    leaveBtn.style.minHeight = "30px";
    leaveBtn.style.padding = "4px 8px";
    leaveBtn.title = "Leave voice chat";
    leaveBtn.innerHTML = icon("close", 13);
    leaveBtn.addEventListener("click", () => {
      this.voice.leaveVoice();
      this.showToast("Left voice chat.");
    });

    slot.append(muteBtn, modeBtn, leaveBtn);
  }

  private updateHudCountDOM(): void {
    const el = this.uiRoot.querySelector("#hud-player-count");
    if (!el) return;
    const count =
      this.playMode === "online"
        ? (this.roomSnapshot?.players.filter((p) => p.isConnected).length ?? 1)
        : 1;
    el.innerHTML = `${icon("users", 14)} ${count}/${ENE_CONSTANTS.MAX_PLAYERS} · ${escapeHtml(ROOM_LAYOUTS[this.currentRoomId].name)}`;
    this.updateMissionBadgeDOM();
  }

  private updateMissionBadgeDOM(): void {
    const btn = this.uiRoot.querySelector("#hud-mission-btn") as HTMLElement | null;
    if (btn) {
      const mid = this.getRoomMissionId(this.currentRoomId);
      if (mid) {
        btn.style.display = "inline-flex";
        const active =
          this.playMode === "online"
            ? this.roomSnapshot?.missions[mid]
            : this.soloMission?.missionId === mid
              ? this.soloMission
              : null;
        btn.innerHTML =
          active && active.status === "active"
            ? `${icon("clock", 13)} ${escapeHtml(MISSION_DEFINITIONS[mid].title)} (${active.timerSeconds}s)`
            : `${icon("play", 13)} ${escapeHtml(MISSION_DEFINITIONS[mid].title)}`;
      } else {
        btn.style.display = "none";
      }
    }

    const cluesEl = this.uiRoot.querySelector("#hud-clues-pill");
    if (cluesEl) {
      const n =
        this.playMode === "online"
          ? (this.roomSnapshot?.unlockedClues.length ?? 0)
          : this.soloClues.size;
      cluesEl.innerHTML =
        n >= 3 ? `${icon("key", 14)} Finale Ready (3/3)` : `${icon("journal", 14)} Story (${n}/3)`;
    }
  }

  private getStoryCallbacks() {
    return {
      onSkipIntro: () => {
        this.introVisible = false;
        if (this.playMode === "online") this.network.sendIntroSkip();
        this.refreshStoryOverlay();
      },
      onStartSixKeys: () => {
        if (this.playMode === "online") this.network.sendStartSixKeys();
      },
      onSelectKey: (stationIndex: number, symbol: import("@ene/shared-types").KeySymbol) => {
        if (this.playMode === "online") this.network.sendSelectKey(stationIndex, symbol);
      },
      onVote: (choice: import("@ene/shared-types").EndingChoice) => {
        if (this.playMode === "online") this.network.sendFinalVote(choice);
      },
      onPlayAgain: () => {
        this.relayClues = [];
        if (this.playMode === "online") this.network.sendPlayAgain();
      },
      onReturnLobby: () => {
        if (this.playMode === "online") {
          const myId = this.network.getSessionId();
          const isOwner = this.roomSnapshot?.ownerSessionId === myId;
          if (isOwner) this.network.sendReturnLobby();
          else this.goToWelcome();
        } else {
          this.goToWelcome();
        }
      },
      onCloseJournal: () => {
        this.openModal = "none";
        this.render();
      },
      onReplayIntro: () => {
        this.introVisible = true;
        this.introSlideIndex = 0;
        this.refreshStoryOverlay();
      },
      onOpenFeedback: () => {
        this.feedbackMessage = "";
        this.openModal = "feedback";
        this.render();
      },
      onTriggerSurpriseTest:
        this.playMode === "online"
          ? () => this.network.sendTriggerSurprise()
          : undefined,
    };
  }

  private refreshStoryOverlay(): void {
    const host = this.uiRoot.querySelector("#hud-story-overlay") as HTMLElement | null;
    if (!host) return;
    host.innerHTML = "";

    const cb = this.getStoryCallbacks();
    if (this.introVisible) {
      host.appendChild(
        renderIntroOverlay(
          this.introSlideIndex,
          () => {
            if (this.introSlideIndex < EPISODE_INTRO_SLIDES.length - 1) {
              this.introSlideIndex += 1;
              this.refreshStoryOverlay();
            } else {
              cb.onSkipIntro();
            }
          },
          cb.onSkipIntro
        )
      );
      return;
    }

    if (this.playMode === "online" && this.roomSnapshot?.finale) {
      const myId = this.network.getSessionId();
      const isOwner = this.roomSnapshot.ownerSessionId === myId;
      const overlay = renderFinaleOverlay(
        this.roomSnapshot.finale,
        myId,
        this.relayClues,
        this.roomSnapshot.players,
        this.roomSnapshot.roomCode,
        this.roomSnapshot.unlockedClues.length,
        isOwner,
        cb
      );
      if (overlay) host.appendChild(overlay);
    }
  }

  private refreshMissionOverlay(): void {
    if (!this.missionOverlay) return;
    const mid = this.getRoomMissionId(this.currentRoomId);
    if (!mid) {
      this.missionOverlay.clear();
      return;
    }

    if (this.playMode === "online") {
      const m = this.roomSnapshot?.missions[mid] ?? null;
      this.missionOverlay.render(
        m,
        this.network.getSessionId(),
        this.roomSnapshot?.players ?? [],
        this.missionSecrets[mid] ?? ""
      );
    } else {
      const m = this.soloMission && this.soloMission.missionId === mid ? this.soloMission : null;
      this.missionOverlay.render(
        m,
        "solo_local",
        [
          {
            sessionId: "solo_local",
            playerId: "solo",
            displayName: this.profile.displayName,
            characterId: this.profile.characterId,
            outfitId: this.profile.outfitId,
            accessoryId: this.profile.accessoryId,
            x: 0,
            y: 0,
            vx: 0,
            vy: 0,
            facing: "right",
            anim: "idle",
            currentRoom: this.currentRoomId,
            isReady: true,
            isOwner: true,
            isConnected: true,
            activeEmote: "",
            emoteUntil: 0,
            seatedAtId: "",
          },
        ],
        this.soloSecretPrompt
      );
    }
  }

  private updateStatusDotDOM(): void {
    const dot = this.uiRoot.querySelector("#hud-conn-dot");
    if (!dot) return;
    dot.className = "ene-dot";
    if (this.playMode === "solo") return;
    if (this.connectionStatus === "reconnecting" || this.connectionStatus === "connecting") {
      dot.classList.add("warn");
    } else if (this.connectionStatus !== "connected") {
      dot.classList.add("off");
    }
  }

  private updatePromptDOM(): void {
    const btn = this.uiRoot.querySelector("#hud-prompt") as HTMLElement | null;
    const useBtn = this.uiRoot.querySelector("#hud-btn-use") as HTMLElement | null;
    if (this.nearbyTarget) {
      const promptLabel = this.formatPromptForDevice(this.nearbyTarget.promptText);
      const ico = icon(this.nearbyTarget.kind === "door" ? "door" : "interact", 15);
      if (btn) {
        btn.style.display = "inline-flex";
        btn.style.alignItems = "center";
        btn.style.gap = "7px";
        btn.innerHTML = `${ico} ${escapeHtml(this.nearbyTarget.label)} — ${escapeHtml(promptLabel)}`;
      }
      if (useBtn) {
        useBtn.style.display = "inline-flex";
        useBtn.innerHTML =
          this.nearbyTarget.kind === "door"
            ? `${icon("door", 15)} Enter`
            : `${icon("interact", 15)} Use`;
      }
    } else {
      if (btn) btn.style.display = "none";
      if (useBtn) useBtn.style.display = "none";
    }
  }

  private attachJoystickHandlers(zone: HTMLElement, knob: HTMLElement): void {
    let activeId: number | null = null;
    const maxR = 30;

    const update = (clientX: number, clientY: number) => {
      const rect = zone.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      let dx = clientX - cx;
      let dy = clientY - cy;
      const dist = Math.hypot(dx, dy);
      if (dist > maxR) {
        dx = (dx / dist) * maxR;
        dy = (dy / dist) * maxR;
      }
      knob.style.transform = `translate(${dx}px, ${dy}px)`;
      this.getVillaScene()?.setTouchVector(dx / maxR, dy / maxR);
    };

    const reset = () => {
      activeId = null;
      zone.classList.remove("active");
      knob.style.transform = "translate(0px, 0px)";
      this.getVillaScene()?.setTouchVector(0, 0);
    };

    zone.addEventListener("pointerdown", (e) => {
      activeId = e.pointerId;
      zone.classList.add("active");
      zone.setPointerCapture(e.pointerId);
      update(e.clientX, e.clientY);
    });
    zone.addEventListener("pointermove", (e) => {
      if (e.pointerId !== activeId) return;
      update(e.clientX, e.clientY);
    });
    zone.addEventListener("pointerup", reset);
    zone.addEventListener("pointercancel", reset);
  }

  // ------------------------------------------------------------------
  // MODALS
  // ------------------------------------------------------------------
  private renderHowToPlayModal(): HTMLElement {
    const bd = document.createElement("div");
    bd.className = "ene-modal-backdrop";
    bd.innerHTML = `
      <div class="ene-card interactive">
        <div class="ene-card-header">
          <h2 class="ene-card-title">How to Play ENE</h2>
          <button class="ene-btn ene-btn-cream ene-btn-sm" id="modal-close" aria-label="Close">${icon("close", 15)}</button>
        </div>
        <p style="line-height:1.55; margin:0 0 12px;">
          Welcome to <strong>ENE</strong> — a cozy multiplayer villa adventure made for six friends!
        </p>
        <ul style="line-height:1.65; padding-left:20px; margin:0 0 16px;">
          <li><strong>Create or Join:</strong> One friend clicks <em>Play Together</em> and shares the 6-letter code or invite link.</li>
          <li><strong>Explore All 5 Rooms:</strong> Walk through glowing doorways to visit the Kitchen, Bedroom, Garden & Mystery Room!</li>
          <li><strong>Move:</strong> Use <code>WASD</code> or Arrow keys on desktop, or the touch joystick on mobile.</li>
          <li><strong>Interact:</strong> Walk near furniture, lamps, stove pots, or photo walls and press <code>E</code> (or tap the prompt).</li>
          <li><strong>Hang Out:</strong> Chat (collapsible!), fire quick messages, check the mini-map, and trigger animated emotes together!</li>
        </ul>
        <p class="ene-subtitle" style="margin-bottom:14px;">
          <strong>Phase 2 live now:</strong> Full 5-room interactive villa with synchronized room transitions, mini-map, and cozy interactions. Mini-games & The Seventh Guest story follow next!
        </p>
        <button class="ene-btn ene-btn-primary" id="modal-ok" style="width:100%;">Got It!</button>
      </div>
    `;
    const close = () => {
      this.openModal = "none";
      this.render();
    };
    bd.querySelector("#modal-close")?.addEventListener("click", close);
    bd.querySelector("#modal-ok")?.addEventListener("click", close);
    return bd;
  }

  private renderSettingsModal(): HTMLElement {
    const bd = document.createElement("div");
    bd.className = "ene-modal-backdrop";
    bd.innerHTML = `
      <div class="ene-card interactive">
        <div class="ene-card-header">
          <h2 class="ene-card-title">Settings</h2>
          <button class="ene-btn ene-btn-cream ene-btn-sm" id="modal-close" aria-label="Close">${icon("close", 15)}</button>
        </div>
        <div class="ene-field">
          <label class="ene-label">Audio</label>
          <div style="display:flex; gap:10px;">
            <button class="ene-btn ene-btn-sm ${audioManager.isMusicEnabled() ? "ene-btn-sage" : "ene-btn-cream"}" id="set-music" style="flex:1;">
              Music: ${audioManager.isMusicEnabled() ? "On" : "Off"}
            </button>
            <button class="ene-btn ene-btn-sm ${audioManager.isSfxEnabled() ? "ene-btn-sage" : "ene-btn-cream"}" id="set-sfx" style="flex:1;">
              SFX: ${audioManager.isSfxEnabled() ? "On" : "Off"}
            </button>
          </div>
        </div>
        <div class="ene-field">
          <label class="ene-label" for="set-vol">Volume (${Math.round(audioManager.getVolume() * 100)}%)</label>
          <input id="set-vol" type="range" min="0" max="100" value="${Math.round(audioManager.getVolume() * 100)}" style="width:100%;" />
        </div>
        <div class="ene-field">
          <label class="ene-label">Multiplayer Server</label>
          <div class="ene-input" style="font-size:0.86rem; background:#f8f0e2;">${escapeHtml(this.network.getServerUrl())}</div>
        </div>
        <button class="ene-btn ene-btn-primary" id="modal-ok" style="width:100%;">Done</button>
      </div>
    `;
    const close = () => {
      this.openModal = "none";
      this.render();
    };
    bd.querySelector("#modal-close")?.addEventListener("click", close);
    bd.querySelector("#modal-ok")?.addEventListener("click", close);
    bd.querySelector("#set-music")?.addEventListener("click", () => {
      audioManager.unlock();
      audioManager.setMusicEnabled(!audioManager.isMusicEnabled());
      this.persistPreferences();
      this.render();
    });
    bd.querySelector("#set-sfx")?.addEventListener("click", () => {
      audioManager.setSfxEnabled(!audioManager.isSfxEnabled());
      this.persistPreferences();
      this.render();
    });
    const vol = bd.querySelector("#set-vol") as HTMLInputElement;
    vol.addEventListener("input", () => {
      audioManager.setVolume(Number(vol.value) / 100);
      this.persistPreferences();
    });
    return bd;
  }

  private persistPreferences(): void {
    this.savedProfile.preferences = {
      musicEnabled: audioManager.isMusicEnabled(),
      sfxEnabled: audioManager.isSfxEnabled(),
      volume: audioManager.getVolume(),
    };
    void this.auth.saveProfile(this.savedProfile);
  }

  private persistProfileToAuth(): void {
    this.savedProfile = {
      ...this.savedProfile,
      playerId: this.profile.playerId,
      displayName: this.profile.displayName,
      characterId: this.profile.characterId,
      outfitId: this.profile.outfitId,
      accessoryId: this.profile.accessoryId,
    };
    void this.auth.saveProfile(this.savedProfile);
  }

  private renderProfileModal(): HTMLElement {
    const bd = document.createElement("div");
    bd.className = "ene-modal-backdrop";
    const avatarUrl = renderCharacterAvatarDataUrl(
      this.profile.characterId,
      this.profile.outfitId,
      this.profile.accessoryId,
      72
    );
    const achList = this.playerHistory?.achievements ?? [];
    const sessList = this.playerHistory?.sessions ?? [];
    const modeLabel =
      this.auth.getAuthMode() === "supabase" ? "Supabase Auth Connected" : "Local Guest Mode";

    bd.innerHTML = `
      <div class="ene-card interactive" style="max-width:580px;">
        <div class="ene-card-header">
          <div style="display:flex; align-items:center; gap:12px;">
            <img src="${avatarUrl}" width="56" height="56" alt="Avatar" style="border-radius:14px; background:#f5e2c0; border:2px solid var(--ene-border);" />
            <div>
              <h2 class="ene-card-title">${escapeHtml(this.profile.displayName)}</h2>
              <span class="ene-meta-pill">${escapeHtml(modeLabel)}</span>
            </div>
          </div>
          <button class="ene-btn ene-btn-cream ene-btn-sm" id="prof-close" aria-label="Close">${icon("close", 15)}</button>
        </div>

        <div class="ene-field">
          <label class="ene-label">Career Achievements (${achList.length})</label>
          <div class="ene-role-list">
            ${
              achList.length > 0
                ? achList
                    .map((a) => {
                      const def = ACHIEVEMENT_DEFS[a.achievementType];
                      return `<span class="ene-role-chip">${def?.symbol ?? "🏅"} ${escapeHtml(def?.title ?? a.achievementType)}</span>`;
                    })
                    .join("")
                : `<span class="ene-subtitle">Complete an episode with friends to earn your first badge!</span>`
            }
          </div>
        </div>

        <div class="ene-field">
          <label class="ene-label">Recent Sessions (${sessList.length})</label>
          <div style="display:flex; flex-direction:column; gap:6px; max-height:130px; overflow-y:auto;">
            ${
              sessList.length > 0
                ? sessList
                    .map(
                      (s) => `
                  <div style="background:#fff; border:1.5px solid var(--ene-border); border-radius:12px; padding:7px 12px; display:flex; justify-content:space-between; font-size:0.82rem;">
                    <strong>Villa ${escapeHtml(s.roomCode)} · ${escapeHtml(s.status)}</strong>
                    <span>${s.endingChoice ? (s.endingChoice === "take_treasure" ? "💎 Treasure" : "🚪 Tomorrow") : `${s.cluesUnlocked}/3 clues`}</span>
                  </div>`
                    )
                    .join("")
                : `<span class="ene-subtitle">No recorded sessions yet.</span>`
            }
          </div>
        </div>

        <div class="ene-field" style="padding-top:10px; border-top:1.5px dashed var(--ene-border);">
          <label class="ene-label" for="prof-email">Link Email Account (Optional)</label>
          ${
            this.auth.getAuthMode() === "supabase"
              ? `<div style="display:flex; gap:8px;">
                   <input class="ene-input" id="prof-email" type="email" placeholder="you@example.com" />
                   <button class="ene-btn ene-btn-sage ene-btn-sm" id="prof-link">Link</button>
                 </div>`
              : `<p class="ene-subtitle" style="margin:0; font-size:0.82rem;">Running in local guest mode. Configure <code>VITE_SUPABASE_URL</code> and <code>VITE_SUPABASE_ANON_KEY</code> to enable cloud email account linking.</p>`
          }
          ${this.linkStatusMessage ? `<div class="ene-info" style="margin-top:8px;">${escapeHtml(this.linkStatusMessage)}</div>` : ""}
        </div>

        <button class="ene-btn ene-btn-primary" id="prof-ok" style="width:100%;">Done</button>
      </div>
    `;

    const close = () => {
      this.openModal = "none";
      this.render();
    };
    bd.querySelector("#prof-close")?.addEventListener("click", close);
    bd.querySelector("#prof-ok")?.addEventListener("click", close);
    bd.querySelector("#prof-link")?.addEventListener("click", async () => {
      const emailEl = bd.querySelector("#prof-email") as HTMLInputElement | null;
      const res = await this.auth.linkEmailAccount(emailEl?.value ?? "");
      this.linkStatusMessage = res.message;
      this.render();
    });
    return bd;
  }

  private renderFeedbackModal(): HTMLElement {
    const bd = document.createElement("div");
    bd.className = "ene-modal-backdrop";
    bd.innerHTML = `
      <div class="ene-card interactive" style="max-width:520px;">
        <div class="ene-card-header">
          <div>
            <h2 class="ene-card-title">How Was Tonight's Session?</h2>
            <p class="ene-subtitle">Anonymous product feedback — private chat messages are never recorded.</p>
          </div>
          <button class="ene-btn ene-btn-cream ene-btn-sm" id="fb-close" aria-label="Close">${icon("close", 15)}</button>
        </div>
        ${this.feedbackMessage ? `<div class="ene-info">${escapeHtml(this.feedbackMessage)}</div>` : ""}
        <form id="fb-form">
          <div class="ene-field">
            <label class="ene-label">1. Favourite activity?</label>
            <select class="ene-input" id="fb-fav">
              <option>The Impossible Dinner (Kitchen)</option>
              <option>The Photograph That Never Happened (Bedroom)</option>
              <option>The Garden of Living Drawings (Garden)</option>
              <option>The Six Keys of Time (Finale)</option>
              <option>Hanging out & Surprise Events</option>
            </select>
          </div>
          <div class="ene-field">
            <label class="ene-label">2. Least fun activity?</label>
            <input class="ene-input" id="fb-boring" placeholder="Optional..." />
          </div>
          <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px;">
            <div class="ene-field">
              <label class="ene-label">3. Was everyone involved?</label>
              <select class="ene-input" id="fb-involved"><option>Yes!</option><option>Mostly</option><option>Not really</option></select>
            </div>
            <div class="ene-field">
              <label class="ene-label">4. Easy to understand?</label>
              <select class="ene-input" id="fb-easy"><option>Yes!</option><option>Mostly</option><option>Confusing</option></select>
            </div>
          </div>
          <div class="ene-field">
            <label class="ene-label">5. Would you play another ENE night?</label>
            <select class="ene-input" id="fb-again"><option>Definitely!</option><option>Maybe</option><option>No</option></select>
          </div>
          <div class="ene-field">
            <label class="ene-label">6. Suggestions</label>
            <textarea class="ene-input" id="fb-sug" rows="2" maxlength="600" placeholder="Ideas for Episode 2..."></textarea>
          </div>
          <button class="ene-btn ene-btn-primary" type="submit" style="width:100%;">Send Feedback</button>
        </form>
      </div>
    `;

    const close = () => {
      this.openModal = "none";
      this.render();
    };
    bd.querySelector("#fb-close")?.addEventListener("click", close);
    bd.querySelector("#fb-form")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const res = await this.auth.submitFeedback({
        playerId: this.profile.playerId,
        favouriteActivity: (bd.querySelector("#fb-fav") as HTMLSelectElement).value,
        mostBoringActivity: (bd.querySelector("#fb-boring") as HTMLInputElement).value,
        everyoneInvolved: (bd.querySelector("#fb-involved") as HTMLSelectElement).value,
        easyToUnderstand: (bd.querySelector("#fb-easy") as HTMLSelectElement).value,
        wouldPlayAgain: (bd.querySelector("#fb-again") as HTMLSelectElement).value,
        suggestions: (bd.querySelector("#fb-sug") as HTMLTextAreaElement).value,
      });
      this.feedbackMessage = res.message;
      this.render();
    });
    return bd;
  }

  private renderPlayersSafetyModal(): HTMLElement {
    const bd = document.createElement("div");
    bd.className = "ene-modal-backdrop";
    const myId = this.network.getSessionId();
    const peers = (this.roomSnapshot?.players ?? []).filter((p) => p.sessionId !== myId);

    bd.innerHTML = `
      <div class="ene-card interactive" style="max-width:520px;">
        <div class="ene-card-header">
          <div>
            <h2 class="ene-card-title" style="display:inline-flex; align-items:center; gap:8px;">${icon("shield", 22)} Players & Safety</h2>
            <p class="ene-subtitle">Mute/block hides messages locally immediately. Reports go safely to moderators.</p>
          </div>
          <button class="ene-btn ene-btn-cream ene-btn-sm" id="pl-close" aria-label="Close">${icon("close", 15)}</button>
        </div>

        ${this.reportStatusMessage ? `<div class="ene-info">${escapeHtml(this.reportStatusMessage)}</div>` : ""}

        <div style="display:flex; flex-direction:column; gap:8px; margin-bottom:14px;">
          ${
            peers.length > 0
              ? peers
                  .map((p) => {
                    const muted = this.mutedSessionIds.has(p.sessionId);
                    return `
                  <div style="display:flex; align-items:center; justify-content:space-between; gap:8px; background:#fff; border:2px solid var(--ene-border); border-radius:14px; padding:8px 12px;">
                    <div>
                      <strong>${escapeHtml(p.displayName)}</strong>
                      <div style="font-size:0.75rem; color:var(--ene-walnut-soft);">${escapeHtml(ROOM_LAYOUTS[p.currentRoom].name)}${muted ? " · Muted" : ""}</div>
                    </div>
                    <div style="display:flex; gap:6px;">
                      <button class="ene-btn ene-btn-sm ${muted ? "ene-btn-sage" : "ene-btn-cream"}" data-mute="${escapeAttr(p.sessionId)}">
                        ${muted ? "Unmute" : "Mute"}
                      </button>
                      <button class="ene-btn ene-btn-sm ene-btn-cream" data-report-pid="${escapeAttr(p.playerId)}" data-report-name="${escapeAttr(p.displayName)}">
                        Report
                      </button>
                    </div>
                  </div>`;
                  })
                  .join("")
              : `<p class="ene-subtitle">You're currently the only friend in this villa.</p>`
          }
        </div>

        ${
          this.reportTarget
            ? `<form id="pl-report-form" style="border-top:1.5px dashed var(--ene-border); padding-top:10px;">
                 <div class="ene-field">
                   <label class="ene-label">Report ${escapeHtml(this.reportTarget.displayName)}</label>
                   <select class="ene-input" id="pl-reason">
                     <option>Harassment or unkind chat</option>
                     <option>Spamming messages</option>
                     <option>Inappropriate drawing</option>
                     <option>Disrupting gameplay</option>
                   </select>
                 </div>
                 <div class="ene-field">
                   <input class="ene-input" id="pl-details" maxlength="500" placeholder="Optional details..." />
                 </div>
                 <button class="ene-btn ene-btn-primary ene-btn-sm" type="submit" style="width:100%;">Submit Report</button>
               </form>`
            : ""
        }
      </div>
    `;

    bd.querySelector("#pl-close")?.addEventListener("click", () => {
      this.openModal = "none";
      this.reportTarget = null;
      this.render();
    });
    bd.querySelectorAll("[data-mute]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const sid = btn.getAttribute("data-mute")!;
        if (this.mutedSessionIds.has(sid)) {
          this.mutedSessionIds.delete(sid);
        } else {
          this.mutedSessionIds.add(sid);
        }
        this.updateChatLogDOM();
        this.render();
      });
    });
    bd.querySelectorAll("[data-report-pid]").forEach((btn) => {
      btn.addEventListener("click", () => {
        this.reportTarget = {
          playerId: btn.getAttribute("data-report-pid")!,
          displayName: btn.getAttribute("data-report-name")!,
        };
        this.reportStatusMessage = "";
        this.render();
      });
    });
    bd.querySelector("#pl-report-form")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      if (!this.reportTarget) return;
      const reason = (bd.querySelector("#pl-reason") as HTMLSelectElement).value;
      const details = (bd.querySelector("#pl-details") as HTMLInputElement).value;
      try {
        const res = await fetch(`${this.network.getHttpApiUrl()}/api/reports`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            reporterId: this.profile.playerId,
            reportedPlayerId: this.reportTarget.playerId,
            reportedName: this.reportTarget.displayName,
            roomCode: this.roomSnapshot?.roomCode,
            reason,
            details,
          }),
        });
        if (res.ok) {
          trackEvent("player_reported", this.profile.playerId, { reason });
          this.reportStatusMessage = "Report submitted. Thank you for helping keep ENE friendly.";
          this.reportTarget = null;
        } else {
          const err = (await res.json().catch(() => ({}))) as { error?: string };
          this.reportStatusMessage = err.error ?? "Unable to submit report right now.";
        }
      } catch {
        this.reportStatusMessage = "Could not reach server to submit report.";
      }
      this.render();
    });
    return bd;
  }
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function escapeAttr(text: string): string {
  return escapeHtml(text).replace(/'/g, "&#39;");
}
