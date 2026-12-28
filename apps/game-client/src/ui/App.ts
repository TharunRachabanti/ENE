import type Phaser from "phaser";
import {
  ACCESSORY_LABELS,
  CHARACTER_BY_ID,
  CHARACTERS,
  EMOTES,
  OUTFIT_LABELS,
  QUICK_MESSAGES,
  ROOM_LAYOUTS,
} from "@ene/mission-configs";
import {
  ENE_CONSTANTS,
  type AccessoryId,
  type CharacterAnimationState,
  type CharacterId,
  type ChatMessagePayload,
  type DoorPortal,
  type EmoteId,
  type OutfitId,
  type QuickMessageId,
  type VillaRoomId,
} from "@ene/shared-types";
import { isValidRoomCode, normalizeRoomCode, sanitizeDisplayName } from "@ene/utilities";
import { audioManager } from "../audio/AudioManager";
import {
  drawCharacterOnCanvas,
  renderCharacterAvatarDataUrl,
} from "../characters/CharacterArt";
import {
  VillaNetworkClient,
  type ConnectionStatus,
  type LocalProfile,
  type RoomStateSnapshot,
} from "../network/VillaNetworkClient";
import type { RoomPromptTarget, VillaRoomScene } from "../scenes/VillaRoomScene";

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
          characterId: (parsed.characterId as CharacterId) ?? "fox",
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
    characterId: "fox",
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
  private screen: ScreenName = "welcome";
  private roomSetupMode: RoomSetupMode = "create";
  private playMode: "online" | "solo" = "online";
  private profile: LocalProfile = loadOrCreateProfile();
  private roomSnapshot: RoomStateSnapshot | null = null;
  private chatMessages: ChatMessagePayload[] = [];
  private connectionStatus: ConnectionStatus = "disconnected";
  private statusDetail = "";
  private errorMessage = "";
  private infoMessage = "";
  private joinCodeInput = "";
  private isBusy = false;
  private previewAnim: CharacterAnimationState = "wave";
  private previewRaf: number | null = null;
  private openModal: "none" | "how_to_play" | "settings" = "none";
  private hudTray: "none" | "emotes" | "quick" = "none";
  private chatCollapsed = false;
  private hasUnreadChat = false;
  private nearbyTarget: RoomPromptTarget | null = null;
  private currentRoomId: VillaRoomId = "living_room";
  private toastText = "";
  private toastTimer: number | null = null;
  private avatarCache = new Map<string, string>();
  private soloTvChannel = 0;
  private soloBedroomLampOn = true;
  private soloStoveBubbling = true;

  constructor(
    private readonly uiRoot: HTMLElement,
    private readonly game: Phaser.Game
  ) {
    // Auto-fill join code when opened via invitation link `?room=ABCDEF`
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
      onInteractionEvent: (evt) => {
        this.showToast(evt.feedback);
        if (evt.objectId === "living_phone") audioManager.playPhoneRing();
        else if (evt.objectId === "bedroom_lamp") audioManager.playSwitch();
        else audioManager.playPop();
      },
      onServerError: (message) => {
        this.errorMessage = message;
        this.showToast(message);
        if (this.screen === "lobby") this.render();
      },
      onStatusChange: (status, detail) => {
        this.connectionStatus = status;
        this.statusDetail = detail ?? "";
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

    if (snapshot.phase === "exploring" && this.screen === "lobby") {
      this.enterLivingRoom("online");
      return;
    }

    if (snapshot.phase === "lobby" && this.screen === "living_room" && this.playMode === "online") {
      this.leaveToScene("WelcomeScene");
      this.screen = "lobby";
      this.render();
      return;
    }

    if (this.screen === "lobby") {
      this.render();
    } else if (this.screen === "living_room") {
      const scene = this.getVillaScene();
      scene?.syncPlayers(snapshot.players);
      scene?.setRoomProps({
        tvChannel: snapshot.tvChannel,
        bedroomLampOn: snapshot.bedroomLampOn,
        stoveBubbling: snapshot.stoveBubbling,
      });
      this.updateHudCountDOM();
      this.updateMiniMapDOM();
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
          characterId: "cat",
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
    this.updateHudCountDOM();
    this.updateMiniMapDOM();
    this.showToast(`Entered the ${ROOM_LAYOUTS[door.targetRoom].name}`);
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
      this.soloStoveBubbling = !this.soloStoveBubbling;
      scene.setRoomProps({ stoveBubbling: this.soloStoveBubbling });
      this.showToast(
        this.soloStoveBubbling
          ? "The soup pot bubbles happily with golden steam!"
          : "You turned the burner down to simmer."
      );
      audioManager.playPop();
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
    }

    if (this.toastText) {
      const toast = document.createElement("div");
      toast.className = "ene-toast";
      toast.textContent = this.toastText;
      this.uiRoot.appendChild(toast);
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
        <div class="ene-badge-pill">🏡 Episode 1 · The Seventh Guest</div>
        <div style="display:flex; gap:8px;">
          <button class="ene-btn ene-btn-ghost ene-btn-sm interactive" id="btn-sound">
            ${audioManager.isMusicEnabled() ? "🔊 Music On" : "🔇 Muted"}
          </button>
          <button class="ene-btn ene-btn-ghost ene-btn-sm interactive" id="btn-settings">⚙️ Settings</button>
        </div>
      </div>

      <div class="ene-welcome-hero">
        <div class="ene-logo-crest">
          <h1 class="ene-logo-wordmark">ENE</h1>
          <p class="ene-logo-tagline">Six friends. One cozy villa. One unforgettable evening.</p>
        </div>
      </div>

      <div class="ene-welcome-actions">
        <div class="ene-welcome-primary-row">
          <button class="ene-btn ene-btn-primary interactive" id="btn-create">✨ Play Together</button>
          <button class="ene-btn ene-btn-sage interactive" id="btn-join">🔑 Join Friends</button>
        </div>
        <div class="ene-welcome-secondary-row">
          <button class="ene-btn ene-btn-ghost ene-btn-sm interactive" id="btn-solo">🚶 Explore Living Room (Solo)</button>
          <button class="ene-btn ene-btn-ghost ene-btn-sm interactive" id="btn-howto">❓ How to Play</button>
        </div>
      </div>
    `;

    el.querySelector("#btn-sound")?.addEventListener("click", () => {
      audioManager.unlock();
      audioManager.setMusicEnabled(!audioManager.isMusicEnabled());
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
            ${this.isBusy ? "Creating Villa..." : "🏡 Create Private Room"}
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
            ${this.isBusy ? "Connecting..." : "🚪 Join Villa"}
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
              <label class="ene-label">Character</label>
              <div class="ene-char-grid">
                ${CHARACTERS.map(
                  (c) => `
                  <button class="ene-char-tile ${c.id === this.profile.characterId ? "selected" : ""}" data-char="${c.id}">
                    <div class="ene-char-dot" style="background:${c.primaryColor};"></div>
                    <span>${escapeHtml(c.name)}</span>
                  </button>`
                ).join("")}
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
              <div style="font-size:1.6rem; opacity:0.55;">🪑</div>
              <strong style="font-size:0.86rem;">Friend Slot ${i + 1}</strong>
              <span style="font-size:0.75rem;">Waiting to join...</span>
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
            ${p.isOwner ? `<span class="ene-slot-crown" title="Room Owner">👑</span>` : ""}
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
            <button class="ene-btn ene-btn-cream ene-btn-sm" id="btn-change-char">🎨 Avatar</button>
            <button class="ene-btn ene-btn-cream ene-btn-sm" id="btn-leave">Leave</button>
          </div>
        </div>

        <div class="ene-room-code-box">
          <div>
            <div class="ene-label">Invitation Code</div>
            <div class="ene-room-code-value">${escapeHtml(snap?.roomCode ?? "------")}</div>
          </div>
          <div style="display:flex; gap:8px; flex-wrap:wrap;">
            <button class="ene-btn ene-btn-cream ene-btn-sm" id="btn-copy-link">📋 Copy Invite Link</button>
            ${
              typeof navigator.share === "function"
                ? `<button class="ene-btn ene-btn-sage ene-btn-sm" id="btn-native-share">📤 Share</button>`
                : ""
            }
          </div>
        </div>

        ${this.errorMessage ? `<div class="ene-error">${escapeHtml(this.errorMessage)}</div>` : ""}

        <div class="ene-slots-grid">${slotsHtml}</div>

        <div style="display:flex; gap:10px; flex-wrap:wrap; justify-content:space-between; align-items:center;">
          <button class="ene-btn ${me?.isReady ? "ene-btn-cream" : "ene-btn-sage"}" id="btn-ready">
            ${me?.isReady ? "Not Ready" : "✓ I'm Ready!"}
          </button>

          ${
            isOwner
              ? `
            <div style="display:flex; gap:10px; flex-wrap:wrap;">
              <button class="ene-btn ene-btn-primary" id="btn-start-full" ${canStartFull ? "" : "disabled"}
                title="Requires 4–6 ready players">
                🎬 Start Full Adventure (${readyCount}/${Math.max(4, connectedCount)})
              </button>
              <button class="ene-btn ene-btn-cream" id="btn-start-proto"
                title="Enter the Living Room right now to test multiplayer movement & chat">
                🚀 Enter Living Room Now
              </button>
            </div>`
              : `<span class="ene-subtitle">Waiting for room host to open the villa doors...</span>`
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
          <div class="ene-hud-pill" id="hud-player-count">👥 ${count}/${ENE_CONSTANTS.MAX_PLAYERS} · ${escapeHtml(roomName)}</div>
        </div>
        <div style="display:flex; flex-direction:column; align-items:flex-end; gap:8px;">
          <div class="ene-hud-pill-group">
            <button class="ene-btn ene-btn-cream ene-btn-sm interactive" id="hud-settings">⚙️</button>
            <button class="ene-btn ene-btn-cream ene-btn-sm interactive" id="hud-leave">Exit</button>
          </div>
          <div class="ene-minimap" id="hud-minimap" aria-label="Villa mini-map"></div>
        </div>
      </div>

      <button class="ene-prompt-banner interactive" id="hud-prompt" style="display:none;"></button>

      <div class="ene-joystick interactive" id="hud-joystick">
        <div class="ene-joystick-knob" id="hud-joystick-knob"></div>
      </div>

      <div class="ene-hud-bottom">
        <div id="hud-chat-slot" class="interactive"></div>

        <div class="ene-action-bar interactive">
          <div id="hud-tray-slot"></div>
          <div class="ene-action-buttons">
            <button class="ene-btn ene-btn-cream ene-btn-sm" id="hud-btn-quick">💬 Quick</button>
            <button class="ene-btn ene-btn-sage ene-btn-sm" id="hud-btn-emotes">😄 Emotes</button>
          </div>
        </div>
      </div>
    `;

    hud.querySelector("#hud-settings")?.addEventListener("click", () => {
      this.openModal = "settings";
      this.render();
    });
    hud.querySelector("#hud-leave")?.addEventListener("click", () => this.goToWelcome());
    hud.querySelector("#hud-prompt")?.addEventListener("click", () => {
      this.getVillaScene()?.triggerNearby();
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
      this.updateChatContainerDOM();
      this.updateStatusDotDOM();
      this.updatePromptDOM();
      this.updateMiniMapDOM();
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
      btn.innerHTML = `💬 Chat${this.hasUnreadChat ? `<span class="ene-unread-dot"></span>` : ""}`;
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
        <span class="ene-chat-title">💬 Villa Chat</span>
        <button class="ene-chat-toggle-btn" id="hud-chat-collapse" title="Collapse chat">−</button>
      </div>
      <div class="ene-chat-log" id="hud-chat-log"></div>
      <form class="ene-chat-form" id="hud-chat-form">
        <input class="ene-chat-input" id="hud-chat-input" maxlength="${ENE_CONSTANTS.CHAT_MAX_LENGTH}" placeholder="${isOnline ? "Say hi to friends..." : "Try chat preview..."}" autocomplete="off" />
        <button class="ene-btn ene-btn-primary ene-btn-sm" type="submit" style="min-height:32px; padding:4px 12px;">Send</button>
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
      tray.className = "ene-popup-tray";
      for (const e of EMOTES) {
        const btn = document.createElement("button");
        btn.className = "ene-tray-btn";
        btn.textContent = `${e.symbol} ${e.label}`;
        btn.addEventListener("click", () => {
          this.sendEmote(e.id);
          this.hudTray = "none";
          this.updateTrayDOM();
        });
        tray.appendChild(btn);
      }
    } else {
      tray.className = "ene-popup-tray ene-quick-tray";
      for (const q of QUICK_MESSAGES) {
        const btn = document.createElement("button");
        btn.className = "ene-tray-btn";
        btn.textContent = `${q.icon} ${q.text}`;
        btn.addEventListener("click", () => {
          this.sendQuick(q.id, `${q.icon} ${q.text}`);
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
      .slice(-24)
      .map((m) =>
        m.kind === "system"
          ? `<div class="ene-chat-msg system">${escapeHtml(m.text)}</div>`
          : `<div class="ene-chat-msg"><strong>${escapeHtml(m.senderName)}:</strong> ${escapeHtml(m.text)}</div>`
      )
      .join("");
    log.scrollTop = log.scrollHeight;
  }

  private updateHudCountDOM(): void {
    const el = this.uiRoot.querySelector("#hud-player-count");
    if (!el) return;
    const count =
      this.playMode === "online"
        ? (this.roomSnapshot?.players.filter((p) => p.isConnected).length ?? 1)
        : 1;
    el.textContent = `👥 ${count}/${ENE_CONSTANTS.MAX_PLAYERS} · ${ROOM_LAYOUTS[this.currentRoomId].name}`;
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
    if (!btn) return;
    if (this.nearbyTarget) {
      btn.style.display = "block";
      btn.textContent = `${this.nearbyTarget.kind === "door" ? "🚪" : "✨"} ${this.nearbyTarget.label} — ${this.nearbyTarget.promptText}`;
    } else {
      btn.style.display = "none";
    }
  }

  private attachJoystickHandlers(zone: HTMLElement, knob: HTMLElement): void {
    let activeId: number | null = null;
    const maxR = 32;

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
      knob.style.transform = "translate(0px, 0px)";
      this.getVillaScene()?.setTouchVector(0, 0);
    };

    zone.addEventListener("pointerdown", (e) => {
      activeId = e.pointerId;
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
          <button class="ene-btn ene-btn-cream ene-btn-sm" id="modal-close">✕</button>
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
          <button class="ene-btn ene-btn-cream ene-btn-sm" id="modal-close">✕</button>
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
      this.render();
    });
    bd.querySelector("#set-sfx")?.addEventListener("click", () => {
      audioManager.setSfxEnabled(!audioManager.isSfxEnabled());
      this.render();
    });
    const vol = bd.querySelector("#set-vol") as HTMLInputElement;
    vol.addEventListener("input", () => {
      audioManager.setVolume(Number(vol.value) / 100);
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
