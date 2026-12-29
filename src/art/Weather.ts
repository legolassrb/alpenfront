import type * as Phaser from "phaser";
import { SCREEN_HEIGHT, snapToCanvas } from "../config";
import { scatter } from "./pixels";

const FLAKES = 130;
const PUFFS = 7;
/** Snow falls in front of characters but behind menus. */
const SNOW_DEPTH = 10;

/** Falling snow, plus smoke rising from chimneys. */
export class Weather {
  private readonly smoke: Phaser.GameObjects.Graphics;
  private readonly snow: Phaser.GameObjects.Graphics;

  constructor(
    scene: Phaser.Scene,
    private readonly chimneys: { x: number; y: number }[] = [],
    private readonly storm = false,
  ) {
    this.smoke = scene.add.graphics();
    this.snow = scene.add.graphics().setScrollFactor(0).setDepth(SNOW_DEPTH);
  }

  draw(time: number, scrollX: number, width: number): void {
    const seconds = time / 1000;
    const wind = this.storm ? 120 : 9;
    this.snow.clear();
    for (let i = 0; i < FLAKES * (this.storm ? 1.6 : 1); i++) {
      const near = i % 4 === 0;
      const fall = (near ? 34 : 18) + scatter(i) * 12;
      const y = (scatter(i + 200) * SCREEN_HEIGHT + seconds * fall) % SCREEN_HEIGHT;
      const drift = Math.sin(seconds * 0.8 + i) * 5 - seconds * wind * (near ? 1.3 : 1) - scrollX * (near ? 1 : 0.5);
      const x = (((scatter(i + 400) * width + drift) % width) + width) % width;
      const size = near ? 0.85 : 0.5;
      if (this.storm && near) this.snow.lineStyle(0.6, 0xffffff, 0.4).lineBetween(x, y, x + 7, y - 2);
      this.snow.fillStyle(0xffffff, near ? 0.85 : 0.6).fillCircle(snapToCanvas(x), snapToCanvas(y), size);
    }
    this.smoke.clear();
    for (const { x, y } of this.chimneys) {
      for (let i = 0; i < PUFFS; i++) {
        const age = (seconds * 0.28 + i / PUFFS) % 1;
        const size = 3 + age * 6;
        const left = snapToCanvas(x + age * 16 + Math.sin(age * 7 + i) * 2);
        this.smoke.fillStyle(0xcfc6e4, 0.5 * (1 - age)).fillCircle(left, snapToCanvas(y - age * 34 - size / 2), size / 2);
      }
    }
  }
}
