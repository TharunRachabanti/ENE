import Phaser from "phaser";
import { EMOTE_BY_ID, LIVING_ROOM_LAYOUT } from "@ene/mission-configs";
import {
  ENE_CONSTANTS,
  type AccessoryId,
  type CharacterAnimationState,
  type CharacterId,
  type EmoteId,
  type InteractableObject,
  type OutfitId,
  type PlayerSnapshot,
} from "@ene/shared-types";
import { distance, resolvePosition } from "@ene/utilities";
import { drawCharacterOnCanvas } from "../characters/CharacterArt";
import { createLivingRoomCanvas } from "../rooms/LivingRoomArt";

interface PlayerEntity {
  sessionId: string;
  isLocal: boolean;
  displayName: string;
  characterId: CharacterId;
  outfitId: OutfitId;
  accessoryId: AccessoryId;
  isOwner: boolean;
  isConnected: boolean;
  x: number;
  y: number;
  targetX: number;
  targetY: number;
  facing: "left" | "right";
  anim: CharacterAnimationState;
  activeEmote: EmoteId | "";
  emoteUntil: number;
  seatedAtId: string;
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  textureKey: string;
  container: Phaser.GameObjects.Container;
  sprite: Phaser.GameObjects.Image;
  nameTag: Phaser.GameObjects.Text;
  emoteBubble: Phaser.GameObjects.Container;
  emoteText: Phaser.GameObjects.Text;
  lastRenderKey: string;
}

export interface LivingRoomSceneCallbacks {
  onMoveInput: (dx: number, dy: number) => void;
  onInteractRequest: (objectId: string) => void;
  onNearbyChange: (interactable: InteractableObject | null) => void;
  onLocalPositionFeedback?: (x: number, y: number) => void;
}

export interface LivingRoomInitData {
  mode: "online" | "solo";
  localSessionId: string;
  localProfile: {
    displayName: string;
    characterId: CharacterId;
    outfitId: OutfitId;
    accessoryId: AccessoryId;
  };
  initialPlayers: PlayerSnapshot[];
  tvChannel: number;
  callbacks: LivingRoomSceneCallbacks;
}

const TV_CHANNEL_COLORS = [0xff8c42, 0x87a3b5, 0x67b99a, 0x6c63b5];

/**
 * Playable cozy 2D Living Room scene supporting up to 6 synchronized players
 * (with smooth remote interpolation) as well as clearly labeled Offline Solo Preview.
 */
export class LivingRoomScene extends Phaser.Scene {
  private initData!: LivingRoomInitData;
  private entities = new Map<string, PlayerEntity>();
  private cursors!: Phaser.Types.Input.Keyboard.CursorKeys;
  private keys!: {
    w: Phaser.Input.Keyboard.Key;
    a: Phaser.Input.Keyboard.Key;
    s: Phaser.Input.Keyboard.Key;
    d: Phaser.Input.Keyboard.Key;
    e: Phaser.Input.Keyboard.Key;
  };
  private tvGlow!: Phaser.GameObjects.Rectangle;
  private tvAmbient!: Phaser.GameObjects.Ellipse;
  private highlightRing!: Phaser.GameObjects.Graphics;
  private touchVector = { dx: 0, dy: 0 };
  private elapsed = 0;
  private lastInputSentAt = 0;
  private lastSentDx = 0;
  private lastSentDy = 0;
  private nearbyObject: InteractableObject | null = null;
  private soloLocalEmoteUntil = 0;
  private soloLocalEmote: EmoteId | "" = "";
  private soloSeatedId = "";

  constructor() {
    super({ key: "LivingRoomScene" });
  }

  init(data: LivingRoomInitData): void {
    this.initData = data;
  }

  create(): void {
    const W = ENE_CONSTANTS.WORLD_WIDTH;
    const H = ENE_CONSTANTS.WORLD_HEIGHT;

    if (!this.textures.exists("living_room_bg")) {
      const bgCanvas = createLivingRoomCanvas();
      this.textures.addCanvas("living_room_bg", bgCanvas);
    }
    this.add.image(W / 2, H / 2, "living_room_bg").setDepth(0);

    // Dynamic glowing TV screen overlay
    this.tvAmbient = this.add
      .ellipse(1042, 430, 120, 120, TV_CHANNEL_COLORS[0], 0.16)
      .setDepth(1)
      .setBlendMode(Phaser.BlendModes.ADD);
    this.tvGlow = this.add
      .rectangle(1063, 430, 38, 76, TV_CHANNEL_COLORS[0], 0.9)
      .setDepth(2);
    this.setTvChannel(this.initData.tvChannel ?? 0);

    // Interactive highlight ring drawn under characters
    this.highlightRing = this.add.graphics().setDepth(3);

    // Input setup (capture disabled when user types inside chat input)
    this.cursors = this.input.keyboard!.createCursorKeys();
    this.keys = {
      w: this.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.W),
      a: this.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.A),
      s: this.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.S),
      d: this.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.D),
      e: this.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.E),
    };

    // Keep typing inside DOM inputs from moving the character
    this.input.keyboard!.on("keydown-E", () => {
      if (this.isTypingInInput()) return;
      if (this.nearbyObject) {
        this.triggerInteraction(this.nearbyObject.id);
      }
    });

    // Camera configured for cozy framing of the full villa living room
    this.cameras.main.setBounds(0, 0, W, H);
    this.cameras.main.centerOn(W / 2, H / 2);

    // Spawn initial players
    this.entities.clear();
    if (this.initData.initialPlayers.length > 0) {
      this.syncPlayers(this.initData.initialPlayers);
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
          currentRoom: "living_room",
          isReady: true,
          isOwner: true,
          isConnected: true,
          activeEmote: "",
          emoteUntil: 0,
          seatedAtId: "",
        },
      ]);
    }

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      for (const entity of this.entities.values()) {
        if (this.textures.exists(entity.textureKey)) {
          this.textures.remove(entity.textureKey);
        }
      }
      this.entities.clear();
    });
  }

  setTouchVector(dx: number, dy: number): void {
    this.touchVector.dx = Math.max(-1, Math.min(1, dx));
    this.touchVector.dy = Math.max(-1, Math.min(1, dy));
  }

  setTvChannel(channel: number): void {
    const color = TV_CHANNEL_COLORS[Math.abs(channel) % TV_CHANNEL_COLORS.length];
    if (this.tvGlow) this.tvGlow.setFillStyle(color, 0.92);
    if (this.tvAmbient) this.tvAmbient.setFillStyle(color, 0.18);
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

  triggerInteraction(objectId: string): void {
    this.initData.callbacks.onInteractRequest(objectId);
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
    if (!this.scene.isActive()) return;

    const seen = new Set<string>();
    for (const p of players) {
      seen.add(p.sessionId);
      let entity = this.entities.get(p.sessionId);
      const isLocal = p.sessionId === this.initData.localSessionId;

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
        entity.targetX = p.x;
        entity.targetY = p.y;
        entity.seatedAtId = p.seatedAtId;
        entity.activeEmote = p.activeEmote;
        entity.emoteUntil = p.emoteUntil;

        if (!isLocal) {
          entity.facing = p.facing;
          entity.anim = p.anim;
        } else if (p.seatedAtId) {
          // Server snapped local player onto sofa cushion
          entity.x = p.x;
          entity.y = p.y;
          entity.anim = "sit";
        } else {
          // Soft reconciliation only if drift becomes noticeable
          const drift = distance(entity.x, entity.y, p.x, p.y);
          if (drift > 90) {
            entity.x = Phaser.Math.Linear(entity.x, p.x, 0.45);
            entity.y = Phaser.Math.Linear(entity.y, p.y, 0.45);
          }
          if (p.activeEmote && Date.now() < p.emoteUntil) {
            entity.anim = EMOTE_BY_ID[p.activeEmote].animation;
          }
        }

        const label = `${p.isOwner ? "👑 " : ""}${p.displayName}${p.isConnected ? "" : " (away)"}`;
        entity.nameTag.setText(label);
        entity.container.setAlpha(p.isConnected ? 1 : 0.48);
      }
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
    const dt = Math.min(0.05, delta / 1000);
    this.elapsed += dt;

    // Gentle TV flicker
    if (this.tvGlow) {
      this.tvGlow.alpha = 0.8 + Math.sin(this.elapsed * 9) * 0.1;
    }

    // Read movement input
    let dx = this.touchVector.dx;
    let dy = this.touchVector.dy;
    if (!this.isTypingInInput()) {
      if (this.cursors.left.isDown || this.keys.a.isDown) dx -= 1;
      if (this.cursors.right.isDown || this.keys.d.isDown) dx += 1;
      if (this.cursors.up.isDown || this.keys.w.isDown) dy -= 1;
      if (this.cursors.down.isDown || this.keys.s.isDown) dy += 1;
    }
    const mag = Math.hypot(dx, dy);
    if (mag > 1) {
      dx /= mag;
      dy /= mag;
    }

    // Local movement prediction for snappy 60 FPS feel
    const local = this.entities.get(this.initData.localSessionId);
    const now = Date.now();
    if (local) {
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
          LIVING_ROOM_LAYOUT.walkBounds,
          LIVING_ROOM_LAYOUT.colliders
        );
        local.x = next.x;
        local.y = next.y;
        local.facing = dx < -0.05 ? "left" : dx > 0.05 ? "right" : local.facing;
        local.anim = "walk";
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

      // Send throttled movement input to authoritative Colyseus server (20 Hz max + immediate stop)
      if (this.initData.mode === "online") {
        const changed = Math.abs(dx - this.lastSentDx) > 0.05 || Math.abs(dy - this.lastSentDy) > 0.05;
        if (changed || (moving && now - this.lastInputSentAt >= 50)) {
          this.lastInputSentAt = now;
          this.lastSentDx = dx;
          this.lastSentDy = dy;
          this.initData.callbacks.onMoveInput(dx, dy);
        }
      }

      this.updateNearbyInteractable(local.x, local.y);
    }

    // Update all player visuals + smooth remote interpolation + Y-depth sorting
    for (const entity of this.entities.values()) {
      if (!entity.isLocal) {
        entity.x = Phaser.Math.Linear(entity.x, entity.targetX, Math.min(1, dt * 11));
        entity.y = Phaser.Math.Linear(entity.y, entity.targetY, Math.min(1, dt * 11));
      }

      entity.container.setPosition(entity.x, entity.y);
      entity.container.setDepth(10 + entity.y * 0.01);

      // Show floating emote bubble if active
      const showEmote = Boolean(entity.activeEmote) && now < entity.emoteUntil;
      entity.emoteBubble.setVisible(showEmote);
      if (showEmote && entity.activeEmote) {
        entity.emoteText.setText(EMOTE_BY_ID[entity.activeEmote].symbol);
        entity.emoteBubble.y = -98 + Math.sin(this.elapsed * 8) * 3;
      }

      // Redraw character canvas texture cleanly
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

  private createPlayerEntity(p: PlayerSnapshot, isLocal: boolean): PlayerEntity {
    const textureKey = `player_${p.sessionId}_${Math.random().toString(36).slice(2, 6)}`;
    const canvas = document.createElement("canvas");
    canvas.width = 112;
    canvas.height = 126;
    const ctx = canvas.getContext("2d")!;
    this.textures.addCanvas(textureKey, canvas);

    const container = this.add.container(p.x, p.y).setDepth(10 + p.y * 0.01);

    // Subtle glowing ring under local player so friends spot themselves immediately
    if (isLocal) {
      const ring = this.add.ellipse(0, 2, 46, 16, 0xf6c15b, 0.35);
      ring.setStrokeStyle(2, 0xfff3c4, 0.8);
      container.add(ring);
    }

    const sprite = this.add.image(0, -47, textureKey);
    container.add(sprite);

    const label = `${p.isOwner ? "👑 " : ""}${p.displayName}`;
    const nameTag = this.add
      .text(0, -84, label, {
        fontFamily: "Fredoka, Trebuchet MS, sans-serif",
        fontSize: "13px",
        color: "#FFF8EC",
        backgroundColor: isLocal ? "rgba(223, 100, 66, 0.88)" : "rgba(58, 38, 26, 0.78)",
        padding: { x: 8, y: 3 },
      })
      .setOrigin(0.5, 1);
    container.add(nameTag);

    // Floating emote bubble
    const bubbleBg = this.add.circle(0, 0, 18, 0xfff8ec, 0.96);
    bubbleBg.setStrokeStyle(2.5, 0x3a261a, 0.9);
    const emoteText = this.add
      .text(0, 0, "👋", { fontSize: "20px" })
      .setOrigin(0.5, 0.5);
    const emoteBubble = this.add.container(28, -98, [bubbleBg, emoteText]).setVisible(false);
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
      x: p.x,
      y: p.y,
      targetX: p.x,
      targetY: p.y,
      facing: p.facing,
      anim: p.anim,
      activeEmote: p.activeEmote,
      emoteUntil: p.emoteUntil,
      seatedAtId: p.seatedAtId,
      canvas,
      ctx,
      textureKey,
      container,
      sprite,
      nameTag,
      emoteBubble,
      emoteText,
      lastRenderKey: "",
    };
  }

  private updateNearbyInteractable(px: number, py: number): void {
    let closest: InteractableObject | null = null;
    let bestDist = Infinity;

    for (const obj of LIVING_ROOM_LAYOUT.interactables) {
      const cx = obj.x + obj.width / 2;
      const cy = obj.y + obj.height / 2;
      const d = distance(px, py, cx, cy);
      const threshold = Math.max(obj.width, obj.height) * 0.5 + 58;
      if (d <= threshold && d < bestDist) {
        bestDist = d;
        closest = obj;
      }
    }

    this.highlightRing.clear();
    if (closest) {
      const pulse = 0.55 + Math.sin(this.elapsed * 5) * 0.2;
      this.highlightRing.lineStyle(3.5, 0xf6c15b, pulse);
      this.highlightRing.strokeRoundedRect(
        closest.x - 4,
        closest.y - 4,
        closest.width + 8,
        closest.height + 8,
        14
      );
    }

    if (closest?.id !== this.nearbyObject?.id) {
      this.nearbyObject = closest;
      this.initData.callbacks.onNearbyChange(closest);
    }
  }

  private isTypingInInput(): boolean {
    const active = document.activeElement;
    if (!active) return false;
    const tag = active.tagName.toLowerCase();
    return tag === "input" || tag === "textarea";
  }
}
