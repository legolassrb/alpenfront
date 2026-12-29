import * as Phaser from "phaser";
import { SCREEN_HEIGHT, screenWidthFor } from "./config";
import { profile } from "./profile/current";
import { HeroScene } from "./scenes/HeroScene";
import { StageScene } from "./scenes/StageScene";
import { TitleScene } from "./scenes/TitleScene";
import { showScanlines } from "./ui/scanlines";

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: "game",
  width: screenWidthFor(window.innerWidth, window.innerHeight),
  height: SCREEN_HEIGHT,
  pixelArt: true,
  backgroundColor: "#0b0b1e",
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  scene: [TitleScene, HeroScene, StageScene],
});

game.events.once(Phaser.Core.Events.READY, () => {
  const { SPACE, UP, DOWN, LEFT, RIGHT, BACKSPACE } = Phaser.Input.Keyboard.KeyCodes;
  game.input.keyboard?.addCapture([SPACE, UP, DOWN, LEFT, RIGHT, BACKSPACE]);
  showScanlines(game, profile.scanlines);
});
game.scale.on(Phaser.Scale.Events.RESIZE, () => showScanlines(game, profile.scanlines));

window.addEventListener("resize", () => {
  game.scale.setGameSize(screenWidthFor(window.innerWidth, window.innerHeight), SCREEN_HEIGHT);
});
