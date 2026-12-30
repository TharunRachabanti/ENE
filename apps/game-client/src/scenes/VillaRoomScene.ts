import Phaser from "phaser";
import { EMOTE_BY_ID, ROOM_LAYOUTS } from "@ene/mission-configs";
import {
  ENE_CONSTANTS,
  STICKER_BY_ID,
  type AccessoryId,
  type CharacterAnimationState,
  type CharacterId,
  type DoorPortal,
  type EmoteId,
  type GardenLivingProp,
  type InteractableObject,
  type OutfitId,
  type PlayerSnapshot,
  type StickerId,
  type SurpriseEventSnapshot,
  type VillaRoomId,
} from "@ene/shared-types";
import { distance, resolvePosition } from "@ene/utilities";
import { audioManager, type FootstepSurface } from "../audio/AudioManager";
import { drawCharacterOnCanvas } from "../characters/CharacterArt";
import { drawStickerCanvas } from "../ui/StickerArt";
import { createBedroomCanvas } from "../rooms/BedroomArt";
import { createGardenCanvas } from "../rooms/GardenArt";
import { createKitchenCanvas } from "../rooms/KitchenArt";
import { createLivingRoomCanvas } from "../rooms/LivingRoomArt";
import { createMysteryRoomCanvas } from "../rooms/MysteryRoomArt";

interface PlayerEntity {
  sessionId: string;
  isLocal: boolean;
  displayName: string;
  characterId: CharacterId;
  outfitId: OutfitId;
  accessoryId: AccessoryId;
  isOwner: boolean;
  isConnected: boolean;
  currentRoom: VillaRoomId;
  x: number;
  y: number;
  targetX: number;
  targetY: number;
  facing: "left" | "right";
  anim: CharacterAnimationState;
  activeEmote: EmoteId | "";
  emoteUntil: number;
  seatedAtId: string;
  voiceSpeaking: boolean;
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  textureKey: string;
  container: Phaser.GameObjects.Container;
  sprite: Phaser.GameObjects.Image;
  castShadow: Phaser.GameObjects.Ellipse;
  speakingRing: Phaser.GameObjects.Ellipse;
  nameTag: Phaser.GameObjects.Text;
  hostCrown: Phaser.GameObjects.Graphics;
  emoteBubble: Phaser.GameObjects.Container;
  emoteText: Phaser.GameObjects.Text;
}

export interface RoomPromptTarget {
  id: string;
  label: string;
  promptText: string;
  kind: "interactable" | "door";
  targetRoom?: VillaRoomId;
}

export interface VillaRoomSceneCallbacks {
  onMoveInput: (dx: number, dy: number) => void;
  onInteractRequest: (objectId: string) => void;
  onDoorRequest: (door: DoorPortal) => void;
  onNearbyChange: (target: RoomPromptTarget | null) => void;
  getLatestPlayers?: () => PlayerSnapshot[];
}

export interface VillaRoomInitData {
  mode: "online" | "solo";
  roomId: VillaRoomId;
  localSessionId: string;
  localProfile: {
    displayName: string;
    characterId: CharacterId;
    outfitId: OutfitId;
    accessoryId: AccessoryId;
  };
  initialPlayers: PlayerSnapshot[];
  tvChannel: number;
  bedroomLampOn: boolean;
  stoveBubbling: boolean;
  callbacks: VillaRoomSceneCallbacks;
}

const TV_CHANNEL_COLORS = [0xff8c42, 0x87a3b5, 0x67b99a, 0x6c63b5];

function buildRoomCanvas(roomId: VillaRoomId): HTMLCanvasElement {
  switch (roomId) {
    case "kitchen":
      return createKitchenCanvas();
    case "bedroom":
      return createBedroomCanvas();
    case "garden":
      return createGardenCanvas();
    case "mystery_room":
      return createMysteryRoomCanvas();
    case "living_room":
    default:
      return createLivingRoomCanvas();
  }
}

/**
 * Reusable playable Phaser 3 scene for all 5 ENE villa rooms.
 * Fixes the Phaser `CREATING` state bug where `scene.isActive()` returned false inside `create()`.
 */
export class VillaRoomScene extends Phaser.Scene {
  private initData!: VillaRoomInitData;
  private isSceneReady = false;
  private currentRoomId: VillaRoomId = "living_room";
  private roomBgImage!: Phaser.GameObjects.Image;
  private entities = new Map<string, PlayerEntity>();
  private cursors!: Phaser.Types.Input.Keyboard.CursorKeys;
  private keys!: {
    w: Phaser.Input.Keyboard.Key;
    a: Phaser.Input.Keyboard.Key;
    s: Phaser.Input.Keyboard.Key;
    d: Phaser.Input.Keyboard.Key;
  };
  private highlightRing!: Phaser.GameObjects.Graphics;
  private ambientLayer!: Phaser.GameObjects.Container;
  private tvGlow: Phaser.GameObjects.Rectangle | null = null;
  private tvAmbient: Phaser.GameObjects.Ellipse | null = null;
  private lampGlow: Phaser.GameObjects.Ellipse | null = null;
  private stoveSteamDots: Phaser.GameObjects.Arc[] = [];
  private gardenRipples: Phaser.GameObjects.Ellipse[] = [];
  private mysteryMotes: Array<{ dot: Phaser.GameObjects.Arc; bx: number; by: number; phase: number }> = [];
  private gardenProps: GardenLivingProp[] = [];
  private gardenPropSprites: Phaser.GameObjects.Container[] = [];
  private activeSurprise: SurpriseEventSnapshot | null = null;
  private outageOverlay!: Phaser.GameObjects.Graphics;
  private robotNpc: Phaser.GameObjects.Container | null = null;
  private robotProgress = 0;

  private touchVector = { dx: 0, dy: 0 };
  private tapTarget: { x: number; y: number } | null = null;
  private tapMarker!: Phaser.GameObjects.Arc;
  private elapsed = 0;
  private lastInputSentAt = 0;
  private lastFootstepAt = 0;
  private lastSentDx = 0;
  private lastSentDy = 0;
  private nearbyTarget: RoomPromptTarget | null = null;
  private doorCooldownUntil = 0;
  private isTransitioning = false;
  private latestPlayersCache: PlayerSnapshot[] = [];

  private tvChannel = 0;
  private bedroomLampOn = true;
  private stoveBubbling = true;

  private soloLocalEmoteUntil = 0;
  private soloLocalEmote: EmoteId | "" = "";
  private soloSeatedId = "";

  constructor() {
    super({ key: "VillaRoomScene" });
  }

  init(data: VillaRoomInitData): void {
    this.initData = data;
    this.currentRoomId = data.roomId ?? "living_room";
    this.tvChannel = data.tvChannel ?? 0;
    this.bedroomLampOn = data.bedroomLampOn ?? true;
    this.stoveBubbling = data.stoveBubbling ?? true;
    this.latestPlayersCache = data.initialPlayers ?? [];
  }

  create(): void {
    const W = ENE_CONSTANTS.WORLD_WIDTH;
    const H = ENE_CONSTANTS.WORLD_HEIGHT;

    // Switch back to FIT so all 4 walls and doorways remain fully visible on every screen!
    if (this.scale.scaleMode !== Phaser.Scale.FIT) {
      this.scale.scaleMode = Phaser.Scale.FIT;
      this.scale.refresh();
    }

    // Ensure all 5 room textures exist lazily as needed
    this.roomBgImage = this.add.image(W / 2, H / 2, this.ensureRoomTexture(this.currentRoomId)).setDepth(0);
    this.ambientLayer = this.add.container(0, 0).setDepth(2);
    this.highlightRing = this.add.graphics().setDepth(4);
    this.tapMarker = this.add
      .circle(0, 0, 14, 0xffe69c, 0.45)
      .setDepth(4)
      .setVisible(false);
    this.tapMarker.setStrokeStyle(2.5, 0xdf6442, 0.85);
    this.outageOverlay = this.add.graphics().setDepth(500);
    this.rebuildAmbientProps();

    // Tap-to-walk on floor for effortless one-handed mobile play
    this.input.on("pointerdown", (pointer: Phaser.Input.Pointer) => {
      if (this.isTypingInInput() || this.isTransitioning) return;
      const worldX = pointer.worldX;
      const worldY = pointer.worldY;
      const bounds = ROOM_LAYOUTS[this.currentRoomId].walkBounds;
      if (
        worldX >= bounds.x &&
        worldX <= bounds.x + bounds.width &&
        worldY >= bounds.y &&
        worldY <= bounds.y + bounds.height
      ) {
        this.tapTarget = { x: worldX, y: worldY };
        this.tapMarker.setPosition(worldX, worldY).setVisible(true).setScale(1);
      }
    });

    this.cursors = this.input.keyboard!.createCursorKeys();
    this.keys = {
      w: this.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.W),
      a: this.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.A),
      s: this.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.S),
      d: this.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.D),
    };

    this.input.keyboard!.on("keydown-E", () => {
      if (this.isTypingInInput() || this.isTransitioning) return;
      this.triggerNearby();
    });

    this.cameras.main.setBounds(0, 0, W, H);
    this.cameras.main.centerOn(W / 2, H / 2);

    // Mark scene ready BEFORE spawning initial players (fixes Phaser CREATING status bug!)
    this.isSceneReady = true;
    this.doorCooldownUntil = Date.now() + 900;
    this.entities.clear();

    const pulledPlayers =
      this.initData.callbacks.getLatestPlayers?.() ?? this.latestPlayersCache;
    if (pulledPlayers.length > 0) {
      this.syncPlayers(pulledPlayers);
    } else if (this.initData.mode === "solo") {
      this.syncPlayers([
        {
          sessionId: this.initData.localSessionId,
          playerId: "solo",
          displayName: this.initData.localProfile.displayName,
          characterId: this.initData.localProfile.characterId,
          outfitId: this.initData.localProfile.outfitId,
          accessoryId: this.initData.localProfile.accessoryId,
          x: 640,
          y: 475,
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
      ]);
    }

    this.cameras.main.fadeIn(240, 28, 18, 14);
    audioManager.setRoomAmbience(this.currentRoomId);

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.isSceneReady = false;
      this.destroyAllEntities();
    });
  }

  getCurrentRoomId(): VillaRoomId {
    return this.currentRoomId;
  }

  setTouchVector(dx: number, dy: number): void {
    this.touchVector.dx = Math.max(-1, Math.min(1, dx));
    this.touchVector.dy = Math.max(-1, Math.min(1, dy));
    if (Math.hypot(dx, dy) > 0.1) {
      this.tapTarget = null;
      if (this.tapMarker) this.tapMarker.setVisible(false);
    }
  }

  setSurpriseEvent(event: SurpriseEventSnapshot | null): void {
    const prevId = this.activeSurprise?.id;
    this.activeSurprise = event;

    if (event?.id === "robot_visitor" && prevId !== "robot_visitor") {
      this.spawnRobotVisitor();
    } else if ((!event || event.id !== "robot_visitor") && this.robotNpc) {
      this.robotNpc.destroy();
      this.robotNpc = null;
    }

    if (!event && this.outageOverlay) {
      this.outageOverlay.clear();
    }
  }

  private spawnRobotVisitor(): void {
    if (this.robotNpc) this.robotNpc.destroy();
    const container = this.add.container(140, 490).setDepth(25);
    const body = this.add.rectangle(0, -18, 34, 30, 0xd8c29d, 1);
    body.setStrokeStyle(3, 0x3a261a);
    const head = this.add.rectangle(0, -40, 26, 18, 0xf2e4c8, 1);
    head.setStrokeStyle(2.5, 0x3a261a);
    const visor = this.add.rectangle(0, -40, 18, 7, 0x5bd1c8, 1);
    const ant = this.add.line(0, 0, 0, -49, 0, -60, 0x3a261a, 1).setLineWidth(2.5);
    const tip = this.add.circle(0, -61, 4, 0xf6c15b, 1);
    const wheelL = this.add.circle(-10, 0, 6, 0x3a261a, 1);
    const wheelR = this.add.circle(10, 0, 6, 0x3a261a, 1);
    const tag = this.add
      .text(0, -76, "🤖 Beep Boop!", {
        fontFamily: "Fredoka, Trebuchet MS, sans-serif",
        fontSize: "11px",
        color: "#FFF8EC",
        backgroundColor: "rgba(58, 38, 26, 0.85)",
        padding: { x: 6, y: 2 },
      })
      .setOrigin(0.5);
    container.add([wheelL, wheelR, body, head, visor, ant, tip, tag]);
    this.robotProgress = 0;
    this.robotNpc = container;
  }

  setGardenProps(props: GardenLivingProp[]): void {
    const changed =
      props.length !== this.gardenProps.length ||
      props.some((p, i) => p.id !== this.gardenProps[i]?.id);
    if (!changed) return;
    this.gardenProps = props;
    if (this.isSceneReady && this.currentRoomId === "garden") {
      this.rebuildGardenPropSprites();
    }
  }

  setRoomProps(props: { tvChannel?: number; bedroomLampOn?: boolean; stoveBubbling?: boolean }): void {
    if (typeof props.tvChannel === "number") {
      this.tvChannel = props.tvChannel;
      if (this.tvGlow) {
        const c = TV_CHANNEL_COLORS[Math.abs(this.tvChannel) % TV_CHANNEL_COLORS.length];
        this.tvGlow.setFillStyle(c, 0.92);
        this.tvAmbient?.setFillStyle(c, 0.18);
      }
    }
    if (typeof props.bedroomLampOn === "boolean") {
      this.bedroomLampOn = props.bedroomLampOn;
      if (this.lampGlow) {
        this.lampGlow.setVisible(this.bedroomLampOn);
      }
    }
    if (typeof props.stoveBubbling === "boolean") {
      this.stoveBubbling = props.stoveBubbling;
      for (const dot of this.stoveSteamDots) {
        dot.setVisible(this.stoveBubbling);
      }
    }
  }

  transitionToRoom(roomId: VillaRoomId, spawnX: number, spawnY: number): void {
    if (!this.isSceneReady || this.isTransitioning) return;
    if (roomId === this.currentRoomId) return;

    this.isTransitioning = true;
    this.doorCooldownUntil = Date.now() + 1250;
    this.soloSeatedId = "";
    this.tapTarget = null;
    if (this.tapMarker) this.tapMarker.setVisible(false);
    this.nearbyTarget = null;
    this.initData.callbacks.onNearbyChange(null);

    this.cameras.main.fadeOut(170, 28, 18, 14);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
      this.currentRoomId = roomId;
      this.roomBgImage.setTexture(this.ensureRoomTexture(roomId));
      this.rebuildAmbientProps();
      audioManager.setRoomAmbience(roomId);

      // Snap local player to safe arrival coordinates
      const local = this.entities.get(this.initData.localSessionId);
      if (local) {
        local.currentRoom = roomId;
        local.x = spawnX;
        local.y = spawnY;
        local.targetX = spawnX;
        local.targetY = spawnY;
        local.seatedAtId = "";
        local.anim = "idle";
      }

      if (this.initData.mode === "online") {
        this.syncPlayers(this.latestPlayersCache);
      } else if (local) {
        local.container.setVisible(true);
      }

      this.cameras.main.fadeIn(220, 28, 18, 14);
      this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_IN_COMPLETE, () => {
        this.isTransitioning = false;
      });
    });
  }

  triggerNearby(): void {
    if (!this.nearbyTarget) return;
    if (this.nearbyTarget.kind === "door") {
      const door = ROOM_LAYOUTS[this.currentRoomId].doors.find((d) => d.id === this.nearbyTarget!.id);
      if (door && Date.now() >= this.doorCooldownUntil) {
        this.doorCooldownUntil = Date.now() + 1200;
        this.initData.callbacks.onDoorRequest(door);
      }
    } else {
      this.initData.callbacks.onInteractRequest(this.nearbyTarget.id);
    }
  }

  triggerLocalEmoteSolo(emoteId: EmoteId): void {
    if (this.initData.mode !== "solo") return;
    const def = EMOTE_BY_ID[emoteId];
    this.soloLocalEmote = emoteId;
    this.soloLocalEmoteUntil = Date.now() + def.durationMs;
    const entity = this.entities.get(this.initData.localSessionId);
    if (entity) {
      entity.activeEmote = emoteId;
      entity.emoteUntil = this.soloLocalEmoteUntil;
      entity.anim = this.soloSeatedId ? "sit" : def.animation;
    }
  }

  showSticker(sessionId: string, stickerId: StickerId): void {
    if (!this.isSceneReady) return;
    const entity = this.entities.get(sessionId);
    if (!entity || !entity.container.visible) return;
    const def = STICKER_BY_ID[stickerId];
    if (!def) return;

    const texKey = `ene-sticker-${stickerId}`;
    const stickerCanvas = drawStickerCanvas(stickerId, 148);
    if (this.textures.exists(texKey)) {
      const existing = this.textures.get(texKey) as Phaser.Textures.CanvasTexture;
      const ectx = existing.getContext();
      ectx.clearRect(0, 0, stickerCanvas.width, stickerCanvas.height);
      ectx.drawImage(stickerCanvas, 0, 0);
      existing.refresh();
    } else {
      this.textures.addCanvas(texKey, stickerCanvas);
    }

    // Remove previous floating sticker on this character so rapid taps feel snappy
    const prev = entity.container.getByName("floating_sticker");
    if (prev) prev.destroy();

    const img = this.add.image(0, -120, texKey);
    img.setName("floating_sticker");
    img.setScale(0.15);
    img.setAlpha(0);
    const tiltRad = (def.tiltDeg * Math.PI) / 180;
    img.setRotation(tiltRad - 0.14);
    entity.container.add(img);

    // Juicy spring-bounce pop-in, hold, and smooth fade-out after ~3.2s
    this.tweens.add({
      targets: img,
      scale: 0.72,
      alpha: 1,
      y: -144,
      rotation: tiltRad,
      duration: 280,
      ease: "Back.Out",
      onComplete: () => {
        if (!img.active) return;
        this.tweens.add({
          targets: img,
          y: -152,
          duration: 2350,
          ease: "Sine.InOut",
          onComplete: () => {
            if (!img.active) return;
            this.tweens.add({
              targets: img,
              alpha: 0,
              y: -170,
              scale: 0.56,
              duration: 540,
              ease: "Quad.In",
              onComplete: () => {
                if (img.active) img.destroy();
              },
            });
          },
        });
      },
    });
  }

  setSoloSeated(objectId: string, seatX: number, seatY: number): boolean {
    const local = this.entities.get(this.initData.localSessionId);
    if (!local) return false;
    if (this.soloSeatedId === objectId) {
      this.soloSeatedId = "";
      local.seatedAtId = "";
      local.anim = "idle";
      return false;
    }
    this.soloSeatedId = objectId;
    local.seatedAtId = objectId;
    local.x = seatX;
    local.y = seatY;
    local.targetX = seatX;
    local.targetY = seatY;
    local.anim = "sit";
    return true;
  }

  syncPlayers(players: PlayerSnapshot[]): void {
    this.latestPlayersCache = players;
    if (!this.isSceneReady) return;

    const seen = new Set<string>();
    for (const p of players) {
      seen.add(p.sessionId);
      const isLocal = p.sessionId === this.initData.localSessionId;

      // In online mode, automatically trigger smooth scene fade when server moves local player to another room
      if (isLocal && this.initData.mode === "online" && p.currentRoom !== this.currentRoomId && !this.isTransitioning) {
        this.transitionToRoom(p.currentRoom, p.x, p.y);
      }

      let entity = this.entities.get(p.sessionId);
      if (!entity) {
        entity = this.createPlayerEntity(p, isLocal);
        this.entities.set(p.sessionId, entity);
      } else {
        entity.displayName = p.displayName;
        entity.characterId = p.characterId;
        entity.outfitId = p.outfitId;
        entity.accessoryId = p.accessoryId;
        entity.isOwner = p.isOwner;
        entity.isConnected = p.isConnected;
        entity.currentRoom = p.currentRoom;
        entity.targetX = p.x;
        entity.targetY = p.y;
        entity.seatedAtId = p.seatedAtId;
        entity.activeEmote = p.activeEmote;
        entity.emoteUntil = p.emoteUntil;
        entity.voiceSpeaking = Boolean(p.voiceSpeaking);

        if (!isLocal) {
          entity.facing = p.facing;
          entity.anim = p.anim;
        } else if (p.seatedAtId) {
          entity.x = p.x;
          entity.y = p.y;
          entity.anim = "sit";
        } else if (p.currentRoom === this.currentRoomId && !this.isTransitioning) {
          const drift = distance(entity.x, entity.y, p.x, p.y);
          if (drift > 95) {
            entity.x = Phaser.Math.Linear(entity.x, p.x, 0.5);
            entity.y = Phaser.Math.Linear(entity.y, p.y, 0.5);
          }
          if (p.activeEmote && Date.now() < p.emoteUntil) {
            entity.anim = EMOTE_BY_ID[p.activeEmote].animation;
          }
        }

        const label = `${p.displayName}${p.isConnected ? "" : " (away)"}`;
        entity.nameTag.setText(label);
        entity.hostCrown.setVisible(Boolean(p.isOwner));
        entity.container.setAlpha(p.isConnected ? 1 : 0.48);
      }

      // Only show characters currently in the same room!
      entity.container.setVisible(isLocal || p.currentRoom === this.currentRoomId);
    }

    for (const [id, entity] of this.entities.entries()) {
      if (!seen.has(id)) {
        entity.container.destroy();
        if (this.textures.exists(entity.textureKey)) {
          this.textures.remove(entity.textureKey);
        }
        this.entities.delete(id);
      }
    }
  }

  update(_time: number, delta: number): void {
    if (!this.isSceneReady) return;
    const dt = Math.min(0.05, delta / 1000);
    this.elapsed += dt;

    this.updateAmbientProps(dt);

    // Read movement input (keyboard / virtual joystick cancel tap-to-walk)
    let dx = this.touchVector.dx;
    let dy = this.touchVector.dy;
    let manualInput = Math.hypot(dx, dy) > 0.08;
    if (!this.isTypingInInput() && !this.isTransitioning) {
      if (this.cursors.left.isDown || this.keys.a.isDown) { dx -= 1; manualInput = true; }
      if (this.cursors.right.isDown || this.keys.d.isDown) { dx += 1; manualInput = true; }
      if (this.cursors.up.isDown || this.keys.w.isDown) { dy -= 1; manualInput = true; }
      if (this.cursors.down.isDown || this.keys.s.isDown) { dy += 1; manualInput = true; }
    }

    const layout = ROOM_LAYOUTS[this.currentRoomId];
    const local = this.entities.get(this.initData.localSessionId);

    if (manualInput) {
      this.tapTarget = null;
      if (this.tapMarker) this.tapMarker.setVisible(false);
    } else if (this.tapTarget && local && !this.isTransitioning) {
      const tx = this.tapTarget.x - local.x;
      const ty = this.tapTarget.y - local.y;
      const dist = Math.hypot(tx, ty);
      if (dist <= 16) {
        this.tapTarget = null;
        if (this.tapMarker) this.tapMarker.setVisible(false);
      } else {
        dx = tx / dist;
        dy = ty / dist;
        if (this.tapMarker) {
          this.tapMarker.setScale(0.8 + Math.sin(this.elapsed * 9) * 0.18);
        }
      }
    }

    const mag = Math.hypot(dx, dy);
    if (mag > 1) {
      dx /= mag;
      dy /= mag;
    }

    const now = Date.now();

    if (local && !this.isTransitioning) {
      const moving = Math.abs(dx) > 0.04 || Math.abs(dy) > 0.04;
      if (moving) {
        if (this.initData.mode === "solo") this.soloSeatedId = "";
        local.seatedAtId = "";
        const next = resolvePosition(
          local.x,
          local.y,
          local.x + dx * ENE_CONSTANTS.PLAYER_SPEED * dt,
          local.y + dy * ENE_CONSTANTS.PLAYER_SPEED * dt,
          ENE_CONSTANTS.PLAYER_RADIUS,
          layout.walkBounds,
          layout.colliders
        );
        local.x = next.x;
        local.y = next.y;
        local.facing = dx < -0.05 ? "left" : dx > 0.05 ? "right" : local.facing;
        local.anim = "walk";

        // Surface-aware realistic footstep foley synced to walk stride
        if (now - this.lastFootstepAt >= 295) {
          this.lastFootstepAt = now;
          audioManager.playFootstep(this.getSurfaceAt(local.x, local.y));
        }

        // Smooth walk-into-door portal check with cooldown so players never bounce back
        if (now >= this.doorCooldownUntil) {
          for (const door of layout.doors) {
            if (
              local.x >= door.x - 10 &&
              local.x <= door.x + door.width + 10 &&
              local.y >= door.y - 10 &&
              local.y <= door.y + door.height + 10
            ) {
              this.doorCooldownUntil = now + 1250;
              this.initData.callbacks.onDoorRequest(door);
              break;
            }
          }
        }
      } else {
        const activeEmote =
          this.initData.mode === "solo"
            ? now < this.soloLocalEmoteUntil
              ? this.soloLocalEmote
              : ""
            : now < local.emoteUntil
              ? local.activeEmote
              : "";
        if (this.initData.mode === "solo") {
          local.activeEmote = activeEmote;
          local.emoteUntil = this.soloLocalEmoteUntil;
        }
        if (local.seatedAtId) {
          local.anim = "sit";
        } else if (activeEmote) {
          local.anim = EMOTE_BY_ID[activeEmote].animation;
        } else {
          local.anim = "idle";
        }
      }

      if (this.initData.mode === "online") {
        const changed = Math.abs(dx - this.lastSentDx) > 0.05 || Math.abs(dy - this.lastSentDy) > 0.05;
        if (changed || (moving && now - this.lastInputSentAt >= 50)) {
          this.lastInputSentAt = now;
          this.lastSentDx = dx;
          this.lastSentDy = dy;
          this.initData.callbacks.onMoveInput(dx, dy);
        }
      }

      this.updateNearbyTarget(local.x, local.y);
    }

    // Update character visuals & depth sorting above all room layers
    for (const entity of this.entities.values()) {
      if (!entity.isLocal && entity.currentRoom === this.currentRoomId) {
        entity.x = Phaser.Math.Linear(entity.x, entity.targetX, Math.min(1, dt * 11));
        entity.y = Phaser.Math.Linear(entity.y, entity.targetY, Math.min(1, dt * 11));
      }

      entity.container.setPosition(entity.x, entity.y);
      entity.container.setDepth(20 + entity.y * 0.02);

      // Subtle animated speaking ring / soundwave under speaking avatars
      if (entity.voiceSpeaking) {
        const pulse = 1 + Math.sin(this.elapsed * 14) * 0.14;
        entity.speakingRing.setVisible(true).setScale(pulse).setAlpha(0.75 + Math.sin(this.elapsed * 14) * 0.2);
      } else {
        entity.speakingRing.setVisible(false);
      }

      // Silly sparkle transformation scale bounce during surprise event
      if (this.activeSurprise?.id === "silly_transform" && Date.now() < this.activeSurprise.endsAt) {
        const s = 1 + Math.sin(this.elapsed * 10) * 0.14;
        entity.sprite.setScale(s, 1 / Math.max(0.85, s * 0.92));
      } else {
        entity.sprite.setScale(1, 1);
      }

      const showEmote = Boolean(entity.activeEmote) && now < entity.emoteUntil;
      entity.emoteBubble.setVisible(showEmote);
      if (showEmote && entity.activeEmote) {
        entity.emoteText.setText(EMOTE_BY_ID[entity.activeEmote].symbol);
        entity.emoteBubble.y = -114 + Math.sin(this.elapsed * 8) * 3;
      }

      // Update dynamic directional drop shadow skewed away from room light source
      const light = this.getPrimaryRoomLight();
      const sdx = entity.x - light.x;
      const sdy = entity.y - light.y;
      const len = Math.max(40, Math.hypot(sdx, sdy));
      const stretch = Math.min(1.55, 0.72 + len / 620);
      entity.castShadow.setPosition((sdx / len) * 14, (sdy / len) * 6 + 3);
      entity.castShadow.setScale(stretch, 1);
      entity.castShadow.setRotation(Math.atan2(sdy, sdx) * 0.16);

      entity.ctx.clearRect(0, 0, entity.canvas.width, entity.canvas.height);
      entity.ctx.save();
      entity.ctx.translate(entity.canvas.width / 2, entity.canvas.height - 16);
      drawCharacterOnCanvas(entity.ctx, {
        characterId: entity.characterId,
        outfitId: entity.outfitId,
        accessoryId: entity.accessoryId,
        anim: entity.anim,
        timeSec: this.elapsed,
        facing: entity.facing,
        scale: 1.0,
      });
      entity.ctx.restore();
      const tex = this.textures.get(entity.textureKey) as Phaser.Textures.CanvasTexture;
      tex.refresh();
    }
  }

  private ensureRoomTexture(roomId: VillaRoomId): string {
    const key = `villa_room_bg_${roomId}`;
    if (!this.textures.exists(key)) {
      this.textures.addCanvas(key, buildRoomCanvas(roomId));
    }
    return key;
  }

  private rebuildAmbientProps(): void {
    this.ambientLayer.removeAll(true);
    this.tvGlow = null;
    this.tvAmbient = null;
    this.lampGlow = null;
    this.stoveSteamDots = [];
    this.gardenRipples = [];
    this.mysteryMotes = [];
    this.gardenPropSprites = [];

    if (this.currentRoomId === "living_room") {
      const c = TV_CHANNEL_COLORS[Math.abs(this.tvChannel) % TV_CHANNEL_COLORS.length];
      this.tvAmbient = this.add
        .ellipse(1042, 430, 170, 145, c, 0.22)
        .setBlendMode(Phaser.BlendModes.ADD);
      this.tvGlow = this.add.rectangle(1063, 430, 38, 76, c, 0.92);
      // Warm golden-hour volumetric sunlight beam & floor lamp cone
      const sunBeam1 = this.add
        .ellipse(540, 330, 220, 320, 0xffe29e, 0.10)
        .setRotation(-0.22)
        .setBlendMode(Phaser.BlendModes.ADD);
      const lampCone = this.add
        .ellipse(844, 212, 230, 175, 0xffcf78, 0.16)
        .setBlendMode(Phaser.BlendModes.ADD);
      this.ambientLayer.add([sunBeam1, lampCone, this.tvAmbient, this.tvGlow]);
      // Subtle sunlit dust motes floating lazily in golden window light
      for (let i = 0; i < 16; i++) {
        const bx = Phaser.Math.Between(360, 880);
        const by = Phaser.Math.Between(210, 520);
        const dot = this.add
          .circle(bx, by, Phaser.Math.Between(1.4, 2.6), 0xfff1c4, 0.36)
          .setBlendMode(Phaser.BlendModes.ADD);
        this.mysteryMotes.push({ dot, bx, by, phase: Math.random() * Math.PI * 2 });
        this.ambientLayer.add(dot);
      }
    } else if (this.currentRoomId === "kitchen") {
      const sunKitchen = this.add
        .ellipse(720, 310, 280, 230, 0xffe7aa, 0.12)
        .setBlendMode(Phaser.BlendModes.ADD);
      this.ambientLayer.add(sunKitchen);
      for (let i = 0; i < 6; i++) {
        const dot = this.add.circle(500 + (i - 2.5) * 8, 198, 5 + (i % 3) * 2.5, 0xfff8ec, 0.38);
        dot.setVisible(this.stoveBubbling);
        this.stoveSteamDots.push(dot);
        this.ambientLayer.add(dot);
      }
    } else if (this.currentRoomId === "bedroom") {
      this.lampGlow = this.add
        .ellipse(425, 232, 290, 230, 0xffd888, 0.28)
        .setBlendMode(Phaser.BlendModes.ADD);
      this.lampGlow.setVisible(this.bedroomLampOn);
      const moonCone = this.add
        .ellipse(840, 260, 210, 260, 0x9ab4eb, 0.11)
        .setRotation(0.18)
        .setBlendMode(Phaser.BlendModes.ADD);
      this.ambientLayer.add([this.lampGlow, moonCone]);
      for (let i = 0; i < 10; i++) {
        const bx = Phaser.Math.Between(360, 920);
        const by = Phaser.Math.Between(220, 490);
        const dot = this.add
          .circle(bx, by, 1.8, 0xffe8b5, 0.28)
          .setBlendMode(Phaser.BlendModes.ADD);
        this.mysteryMotes.push({ dot, bx, by, phase: Math.random() * Math.PI * 2 });
        this.ambientLayer.add(dot);
      }
    } else if (this.currentRoomId === "garden") {
      for (let i = 0; i < 2; i++) {
        const ripple = this.add.ellipse(640, 438, 48 + i * 34, 24 + i * 18);
        ripple.setStrokeStyle(2, 0xffffff, 0.55);
        this.gardenRipples.push(ripple);
        this.ambientLayer.add(ripple);
      }
      // Drifting evening golden fireflies across the courtyard
      for (let i = 0; i < 18; i++) {
        const bx = Phaser.Math.Between(140, 1140);
        const by = Phaser.Math.Between(240, 610);
        const dot = this.add
          .circle(bx, by, Phaser.Math.Between(2, 3.2), 0xffe68a, 0.52)
          .setBlendMode(Phaser.BlendModes.ADD);
        this.mysteryMotes.push({ dot, bx, by, phase: Math.random() * Math.PI * 2 });
        this.ambientLayer.add(dot);
      }
      this.rebuildGardenPropSprites();
    } else if (this.currentRoomId === "mystery_room") {
      for (let i = 0; i < 14; i++) {
        const bx = Phaser.Math.Between(160, 1120);
        const by = Phaser.Math.Between(220, 600);
        const dot = this.add
          .circle(bx, by, Phaser.Math.Between(2, 3), 0xffe69c, 0.45)
          .setBlendMode(Phaser.BlendModes.ADD);
        this.mysteryMotes.push({ dot, bx, by, phase: Math.random() * Math.PI * 2 });
        this.ambientLayer.add(dot);
      }
    }
  }

  private rebuildGardenPropSprites(): void {
    for (const c of this.gardenPropSprites) c.destroy();
    this.gardenPropSprites = [];
    const emojiByType: Record<GardenLivingProp["propType"], string> = {
      cat_chef: "🐱🍳",
      elephant_umbrella: "🐘☂️",
      monkey_bike: "🐒🚲",
      dancing_uncle: "🕺✨",
      dino_tea: "🦕🍵",
      penguin_skate: "🐧🛹",
    };
    for (const prop of this.gardenProps) {
      const container = this.add.container(prop.x, prop.y);
      const glow = this.add.circle(0, 0, 26, 0xffe99d, 0.35);
      const badge = this.add.circle(0, 0, 22, 0xfff8ec, 0.94);
      badge.setStrokeStyle(2.5, 0x3a261a, 0.9);
      const icon = this.add
        .text(0, -1, emojiByType[prop.propType] ?? "✨", { fontSize: "18px" })
        .setOrigin(0.5);
      const tag = this.add
        .text(0, 28, prop.label, {
          fontFamily: "Fredoka, Trebuchet MS, sans-serif",
          fontSize: "11px",
          color: "#FFF8EC",
          backgroundColor: "rgba(58, 38, 26, 0.78)",
          padding: { x: 6, y: 2 },
        })
        .setOrigin(0.5);
      container.add([glow, badge, icon, tag]);
      this.ambientLayer.add(container);
      this.gardenPropSprites.push(container);
    }
  }

  private updateAmbientProps(dt: number): void {
    if (this.tvGlow) {
      this.tvGlow.alpha = 0.8 + Math.sin(this.elapsed * 9) * 0.1;
    }
    if (this.lampGlow && this.bedroomLampOn) {
      this.lampGlow.alpha = 0.24 + Math.sin(this.elapsed * 2.5) * 0.04;
    }
    for (let i = 0; i < this.stoveSteamDots.length; i++) {
      const d = this.stoveSteamDots[i];
      const t = (this.elapsed * 0.9 + i * 0.25) % 1;
      d.y = 200 - t * 38;
      d.alpha = this.stoveBubbling ? (1 - t) * 0.5 : 0;
    }
    for (let i = 0; i < this.gardenRipples.length; i++) {
      const r = this.gardenRipples[i];
      const t = (this.elapsed * 0.45 + i * 0.5) % 1;
      r.setScale(0.6 + t * 1.15);
      r.setAlpha((1 - t) * 0.55);
    }
    // Robot visitor rolls across the room peacefully
    if (this.robotNpc && this.activeSurprise?.id === "robot_visitor") {
      this.robotProgress += dt * 0.14;
      const t = this.robotProgress % 2;
      const ratio = t <= 1 ? t : 2 - t;
      this.robotNpc.x = 180 + ratio * 920;
      this.robotNpc.y = 490 + Math.sin(this.elapsed * 7) * 6;
    }

    // Power outage dim veil with warm glowing lantern rings around every player
    if (this.outageOverlay) {
      this.outageOverlay.clear();
      if (this.activeSurprise?.id === "power_outage" && Date.now() < this.activeSurprise.endsAt) {
        this.outageOverlay.fillStyle(0x160f22, 0.56);
        this.outageOverlay.fillRect(0, 0, ENE_CONSTANTS.WORLD_WIDTH, ENE_CONSTANTS.WORLD_HEIGHT);
        for (const entity of this.entities.values()) {
          if (!entity.container.visible) continue;
          this.outageOverlay.fillStyle(0xffd98a, 0.24);
          this.outageOverlay.fillCircle(entity.x, entity.y - 32, 92);
          this.outageOverlay.fillStyle(0xffeab0, 0.18);
          this.outageOverlay.fillCircle(entity.x, entity.y - 32, 54);
        }
      }
    }

    for (let i = 0; i < this.gardenPropSprites.length; i++) {
      const p = this.gardenPropSprites[i];
      p.y = (this.gardenProps[i]?.y ?? p.y) + Math.sin(this.elapsed * 3.2 + i) * 4;
    }
    for (const m of this.mysteryMotes) {
      m.dot.x = m.bx + Math.sin(this.elapsed * 0.6 + m.phase) * 20;
      m.dot.y = m.by + Math.cos(this.elapsed * 0.8 + m.phase) * 14;
      m.dot.alpha = 0.18 + (Math.sin(this.elapsed * 2 + m.phase) * 0.5 + 0.5) * 0.45;
    }
  }

  private createPlayerEntity(p: PlayerSnapshot, isLocal: boolean): PlayerEntity {
    const textureKey = `player_${p.sessionId}_${Math.random().toString(36).slice(2, 6)}`;
    const canvas = document.createElement("canvas");
    canvas.width = 112;
    canvas.height = 126;
    const ctx = canvas.getContext("2d")!;

    // Draw initial character frame IMMEDIATELY before adding to Phaser TextureManager (WebGL safe!)
    ctx.save();
    ctx.translate(canvas.width / 2, canvas.height - 16);
    drawCharacterOnCanvas(ctx, {
      characterId: p.characterId,
      outfitId: p.outfitId,
      accessoryId: p.accessoryId,
      anim: p.anim,
      timeSec: 0,
      facing: p.facing,
      scale: 1.0,
    });
    ctx.restore();

    this.textures.addCanvas(textureKey, canvas);

    const container = this.add.container(p.x, p.y).setDepth(20 + p.y * 0.02);

    const speakingRing = this.add
      .ellipse(0, 2, 58, 22, 0x4f9b78, 0.22)
      .setVisible(false);
    speakingRing.setStrokeStyle(3, 0x62d49a, 0.95);
    container.add(speakingRing);

    // Directional soft-blurred human drop shadow reacting to room light direction
    const castShadow = this.add.ellipse(6, 4, 42, 14, 0x1e120a, 0.28);
    container.add(castShadow);

    if (isLocal) {
      const ring = this.add.ellipse(0, 2, 48, 17, 0xf6c15b, 0.36);
      ring.setStrokeStyle(2.5, 0xfff3c4, 0.9);
      container.add(ring);
    }

    const sprite = this.add.image(0, -47, textureKey);
    container.add(sprite);

    const label = `${p.displayName}`;
    const nameTag = this.add
      .text(0, -108, label, {
        fontFamily: "Fredoka, Trebuchet MS, sans-serif",
        fontSize: "12.5px",
        color: "#FFF8EC",
        backgroundColor: isLocal ? "rgba(184, 78, 48, 0.92)" : "rgba(38, 25, 18, 0.86)",
        padding: { x: 9, y: 3 },
      })
      .setOrigin(0.5, 1);
    container.add(nameTag);

    // Crisp illustrated golden host crown icon floating cleanly above the host's name tag
    const hostCrown = this.add.graphics();
    hostCrown.fillStyle(0xf0bc52, 1);
    hostCrown.lineStyle(1.8, 0x2a1c14, 1);
    hostCrown.beginPath();
    hostCrown.moveTo(-8, -135);
    hostCrown.lineTo(-9.5, -145);
    hostCrown.lineTo(-3.5, -139.5);
    hostCrown.lineTo(0, -148);
    hostCrown.lineTo(3.5, -139.5);
    hostCrown.lineTo(9.5, -145);
    hostCrown.lineTo(8, -135);
    hostCrown.closePath();
    hostCrown.fillPath();
    hostCrown.strokePath();
    hostCrown.setVisible(Boolean(p.isOwner));
    container.add(hostCrown);

    const bubbleBg = this.add.circle(0, 0, 18, 0xfff8ec, 0.96);
    bubbleBg.setStrokeStyle(2.5, 0x3a261a, 0.9);
    const emoteText = this.add.text(0, 0, "", { fontSize: "20px" }).setOrigin(0.5, 0.5);
    const emoteBubble = this.add.container(30, -118, [bubbleBg, emoteText]).setVisible(false);
    container.add(emoteBubble);

    return {
      sessionId: p.sessionId,
      isLocal,
      displayName: p.displayName,
      characterId: p.characterId,
      outfitId: p.outfitId,
      accessoryId: p.accessoryId,
      isOwner: p.isOwner,
      isConnected: p.isConnected,
      currentRoom: p.currentRoom,
      x: p.x,
      y: p.y,
      targetX: p.x,
      targetY: p.y,
      facing: p.facing,
      anim: p.anim,
      activeEmote: p.activeEmote,
      emoteUntil: p.emoteUntil,
      seatedAtId: p.seatedAtId,
      voiceSpeaking: Boolean(p.voiceSpeaking),
      canvas,
      ctx,
      textureKey,
      container,
      sprite,
      castShadow,
      speakingRing,
      nameTag,
      hostCrown,
      emoteBubble,
      emoteText,
    };
  }

  private destroyAllEntities(): void {
    for (const entity of this.entities.values()) {
      entity.container.destroy();
      if (this.textures.exists(entity.textureKey)) {
        this.textures.remove(entity.textureKey);
      }
    }
    this.entities.clear();
  }

  private updateNearbyTarget(px: number, py: number): void {
    const layout = ROOM_LAYOUTS[this.currentRoomId];
    let closest: { target: RoomPromptTarget; rect: { x: number; y: number; width: number; height: number } } | null =
      null;
    let bestDist = Infinity;

    for (const door of layout.doors) {
      const cx = door.x + door.width / 2;
      const cy = door.y + door.height / 2;
      const d = distance(px, py, cx, cy);
      if (d <= Math.max(door.width, door.height) * 0.5 + 62 && d < bestDist) {
        bestDist = d;
        closest = {
          rect: door,
          target: {
            id: door.id,
            label: `Door to ${door.label}`,
            promptText: door.promptText,
            kind: "door",
            targetRoom: door.targetRoom,
          },
        };
      }
    }

    for (const obj of layout.interactables as InteractableObject[]) {
      const cx = obj.x + obj.width / 2;
      const cy = obj.y + obj.height / 2;
      const d = distance(px, py, cx, cy);
      if (d <= Math.max(obj.width, obj.height) * 0.5 + 58 && d < bestDist) {
        bestDist = d;
        closest = {
          rect: obj,
          target: {
            id: obj.id,
            label: obj.label,
            promptText: obj.promptText,
            kind: "interactable",
          },
        };
      }
    }

    this.highlightRing.clear();
    if (closest) {
      const pulse = 0.55 + Math.sin(this.elapsed * 5) * 0.2;
      this.highlightRing.lineStyle(3.5, closest.target.kind === "door" ? 0x7fd1c8 : 0xf6c15b, pulse);
      this.highlightRing.strokeRoundedRect(
        closest.rect.x - 4,
        closest.rect.y - 4,
        closest.rect.width + 8,
        closest.rect.height + 8,
        14
      );
    }

    if (closest?.target.id !== this.nearbyTarget?.id) {
      this.nearbyTarget = closest?.target ?? null;
      this.initData.callbacks.onNearbyChange(this.nearbyTarget);
    }
  }

  private getSurfaceAt(x: number, y: number): FootstepSurface {
    if (this.currentRoomId === "kitchen") return "tile";
    if (this.currentRoomId === "garden") return "gravel";
    if (this.currentRoomId === "living_room" && x >= 416 && x <= 864 && y >= 360 && y <= 574) {
      return "rug";
    }
    if (this.currentRoomId === "bedroom" && x >= 378 && x <= 834 && y >= 378 && y <= 578) {
      return "rug";
    }
    return "wood";
  }

  private getPrimaryRoomLight(): { x: number; y: number } {
    switch (this.currentRoomId) {
      case "kitchen":
        return { x: 735, y: 120 };
      case "bedroom":
        return this.bedroomLampOn ? { x: 425, y: 232 } : { x: 840, y: 100 };
      case "garden":
        return { x: 640, y: 210 };
      case "mystery_room":
        return { x: 640, y: 160 };
      case "living_room":
      default:
        return { x: 640, y: 120 };
    }
  }

  private isTypingInInput(): boolean {
    const active = document.activeElement;
    if (!active) return false;
    const tag = active.tagName.toLowerCase();
    return tag === "input" || tag === "textarea";
  }
}
