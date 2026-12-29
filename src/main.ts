import * as Phaser from "phaser";
import { SCREEN_HEIGHT, screenWidthFor, ZOOM } from "./config";
import { Jukebox } from "./audio/Jukebox";
import { profile } from "./profile/current";
import { StoryScene } from "./scenes/StoryScene";
import { GunScene } from "./scenes/GunScene";
import { HeroScene } from "./scenes/HeroScene";
import { ResultsScene } from "./scenes/ResultsScene";
import { StageScene } from "./scenes/StageScene";
import { TitleScene } from "./scenes/TitleScene";
import { UpgradeScene } from "./scenes/UpgradeScene";
import { showScanlines } from "./ui/scanlines";

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: "game",
  width: screenWidthFor(window.innerWidth, window.innerHeight) * ZOOM,
  height: SCREEN_HEIGHT * ZOOM,
  pixelArt: true,
  backgroundColor: "#0b0b1e",
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  scene: [Jukebox, TitleScene, HeroScene, GunScene, StoryScene, StageScene, UpgradeScene, ResultsScene],
});

game.events.once(Phaser.Core.Events.READY, () => {
  const { SPACE, UP, DOWN, LEFT, RIGHT, BACKSPACE } = Phaser.Input.Keyboard.KeyCodes;
  game.input.keyboard?.addCapture([SPACE, UP, DOWN, LEFT, RIGHT, BACKSPACE]);
  showScanlines(game, profile.scanlines);
  game.scene.start("title");
});
game.scale.on(Phaser.Scale.Events.RESIZE, () => showScanlines(game, profile.scanlines));

window.addEventListener("resize", () => {
  game.scale.setGameSize(screenWidthFor(window.innerWidth, window.innerHeight) * ZOOM, SCREEN_HEIGHT * ZOOM);
});
