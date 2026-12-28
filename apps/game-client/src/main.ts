import Phaser from "phaser";
import { ENE_CONSTANTS } from "@ene/shared-types";
import { audioManager } from "./audio/AudioManager";
import { initClientTelemetry } from "./utilities/telemetry";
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

initClientTelemetry();

// Unlock Web Audio cleanly on the first user gesture (required on iOS Safari & Android Chrome)
const unlockAudioOnce = () => {
  audioManager.unlock();
  window.removeEventListener("pointerdown", unlockAudioOnce);
  window.removeEventListener("keydown", unlockAudioOnce);
};
window.addEventListener("pointerdown", unlockAudioOnce, { passive: true });
window.addEventListener("keydown", unlockAudioOnce, { passive: true });

// Register lightweight offline-shell Service Worker in production builds (never interferes with WS/API)
if (import.meta.env.PROD && "serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/sw.js").catch(() => {
      /* Service worker registration is progressive enhancement only */
    });
  });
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
