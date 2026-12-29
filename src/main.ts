import * as Phaser from "phaser";
import { SCREEN_HEIGHT, screenWidthFor } from "./config";
import { StageScene } from "./scenes/StageScene";

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: "game",
  width: screenWidthFor(window.innerWidth, window.innerHeight),
  height: SCREEN_HEIGHT,
  pixelArt: true,
  backgroundColor: "#0b0b1e",
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  scene: [StageScene],
});

window.addEventListener("resize", () => {
  game.scale.setGameSize(screenWidthFor(window.innerWidth, window.innerHeight), SCREEN_HEIGHT);
});
