import Phaser from "phaser";
import { ENE_CONSTANTS } from "@ene/shared-types";
import { WelcomeScene } from "./scenes/WelcomeScene";
import { VillaRoomScene } from "./scenes/VillaRoomScene";
import { EneUIApp } from "./ui/App";
import "./ui/tokens.css";
import "./ui/styles.css";

const container = document.getElementById("phaser-container");
const uiRoot = document.getElementById("ui-root");

if (!container || !uiRoot) {
  throw new Error("ENE bootstrap failed: missing #phaser-container or #ui-root.");
}

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: container,
  width: ENE_CONSTANTS.WORLD_WIDTH,
  height: ENE_CONSTANTS.WORLD_HEIGHT,
  backgroundColor: "#2C2135",
  antialias: true,
  roundPixels: false,
  scale: {
    mode: Phaser.Scale.ENVELOP,
    autoCenter: Phaser.Scale.CENTER_BOTH,
  },
  scene: [WelcomeScene, VillaRoomScene],
});

new EneUIApp(uiRoot, game);
