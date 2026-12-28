import Phaser from "phaser";
import { ENE_CONSTANTS, type CharacterId } from "@ene/shared-types";
import { drawCharacterOnCanvas } from "../characters/CharacterArt";
import { createWelcomeVillaCanvas } from "../rooms/WelcomeVillaArt";

interface PorchGuest {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  textureKey: string;
  image: Phaser.GameObjects.Image;
  characterId: CharacterId;
  offset: number;
  facing: "left" | "right";
  anim: "wave" | "idle" | "dance";
}

/**
 * Animated illustrated golden-hour villa courtyard backing the Welcome,
 * Create/Join Room, Character Select, and Lobby screens.
 */
export class WelcomeScene extends Phaser.Scene {
  private guests: PorchGuest[] = [];
  private fireflies: Array<{ shape: Phaser.GameObjects.Arc; baseX: number; baseY: number; phase: number }> = [];
  private elapsed = 0;

  constructor() {
    super({ key: "WelcomeScene" });
  }

  create(): void {
    const W = ENE_CONSTANTS.WORLD_WIDTH;
    const H = ENE_CONSTANTS.WORLD_HEIGHT;

    // Switch Phaser canvas to full-bleed ENVELOP on Welcome screen (eliminates sidebars!)
    this.scale.setGameSize(W, H);
    if (this.scale.scaleMode !== Phaser.Scale.ENVELOP) {
      this.scale.scaleMode = Phaser.Scale.ENVELOP;
      this.scale.refresh();
    }

    if (!this.textures.exists("welcome_villa_bg")) {
      const bgCanvas = createWelcomeVillaCanvas();
      this.textures.addCanvas("welcome_villa_bg", bgCanvas);
    }
    this.add.image(W / 2, H / 2, "welcome_villa_bg").setDepth(0);

    // Friendly cartoon characters waving on the villa porch lawn — kept clearly above the bottom UI dock!
    const lineup: Array<{
      id: CharacterId;
      x: number;
      y: number;
      facing: "left" | "right";
      anim: "wave" | "idle" | "dance";
      offset: number;
    }> = [
      { id: "fox", x: 430, y: 518, facing: "right", anim: "wave", offset: 0.2 },
      { id: "panda", x: 525, y: 528, facing: "right", anim: "idle", offset: 1.4 },
      { id: "rabbit", x: 755, y: 528, facing: "left", anim: "dance", offset: 2.1 },
      { id: "cat", x: 850, y: 518, facing: "left", anim: "wave", offset: 3.3 },
    ];

    this.guests = lineup.map((item, idx) => {
      const key = `welcome_guest_${idx}`;
      if (this.textures.exists(key)) {
        this.textures.remove(key);
      }
      const canvas = document.createElement("canvas");
      canvas.width = 128;
      canvas.height = 148;
      const ctx = canvas.getContext("2d")!;
      // Draw initial frame BEFORE registering CanvasTexture for WebGL safety
      ctx.save();
      ctx.translate(canvas.width / 2, canvas.height - 16);
      drawCharacterOnCanvas(ctx, {
        characterId: item.id,
        outfitId: item.id === "fox" ? "adventure_vest" : item.id === "cat" ? "cozy_sweater" : "classic",
        accessoryId: item.id === "rabbit" ? "bow" : item.id === "panda" ? "sunhat" : "none",
        anim: item.anim,
        timeSec: item.offset,
        facing: item.facing,
        scale: 1.08,
      });
      ctx.restore();
      this.textures.addCanvas(key, canvas);
      const image = this.add.image(item.x, item.y - 44, key).setDepth(5).setScale(1.0);
      return {
        canvas,
        ctx,
        textureKey: key,
        image,
        characterId: item.id,
        offset: item.offset,
        facing: item.facing,
        anim: item.anim,
      };
    });

    // Warm drifting garden fireflies
    this.fireflies = [];
    for (let i = 0; i < 18; i++) {
      const fx = Phaser.Math.Between(90, W - 90);
      const fy = Phaser.Math.Between(240, H - 80);
      const dot = this.add
        .circle(fx, fy, Phaser.Math.Between(2, 4), 0xffe99d, 0.7)
        .setDepth(6)
        .setBlendMode(Phaser.BlendModes.ADD);
      this.fireflies.push({
        shape: dot,
        baseX: fx,
        baseY: fy,
        phase: Math.random() * Math.PI * 2,
      });
    }

    // Slightly frame camera upward on portrait phones so house + characters stay cleanly above bottom dock
    const applyPortraitFraming = () => {
      const isPortrait = window.innerHeight > window.innerWidth;
      this.cameras.main.centerOn(W / 2, isPortrait ? H / 2 + 12 : H / 2);
      this.cameras.main.setZoom(isPortrait ? 0.9 : 1);
    };
    applyPortraitFraming();
    this.scale.on("resize", applyPortraitFraming);

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.scale.off("resize", applyPortraitFraming);
      this.guests.forEach((g) => {
        if (this.textures.exists(g.textureKey)) {
          this.textures.remove(g.textureKey);
        }
      });
      this.guests = [];
    });
  }

  update(_time: number, delta: number): void {
    this.elapsed += delta / 1000;

    for (const g of this.guests) {
      g.ctx.clearRect(0, 0, g.canvas.width, g.canvas.height);
      g.ctx.save();
      g.ctx.translate(g.canvas.width / 2, g.canvas.height - 16);
      drawCharacterOnCanvas(g.ctx, {
        characterId: g.characterId,
        outfitId: g.characterId === "fox" ? "adventure_vest" : g.characterId === "cat" ? "cozy_sweater" : "classic",
        accessoryId: g.characterId === "rabbit" ? "bow" : g.characterId === "panda" ? "sunhat" : "none",
        anim: g.anim,
        timeSec: this.elapsed + g.offset,
        facing: g.facing,
        scale: 1.15,
      });
      g.ctx.restore();
      const tex = this.textures.get(g.textureKey) as Phaser.Textures.CanvasTexture;
      tex.refresh();
    }

    for (const f of this.fireflies) {
      f.shape.x = f.baseX + Math.sin(this.elapsed * 0.7 + f.phase) * 26;
      f.shape.y = f.baseY + Math.cos(this.elapsed * 0.9 + f.phase * 1.3) * 18;
      f.shape.alpha = 0.25 + (Math.sin(this.elapsed * 2.1 + f.phase) * 0.5 + 0.5) * 0.65;
    }
  }
}
