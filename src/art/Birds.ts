import type * as Phaser from "phaser";
import { snapToCanvas } from "../config";
import { scatter } from "./pixels";

const STARTLE_DISTANCE = 62;
const FLOCKS = 3;

interface Crow {
  x: number;
  y: number;
  /** Seconds since taking off, or undefined while perched. */
  flying?: number;
  direction: number;
}

/** Crows that take off when the hero comes near, and flocks far away in the sky. */
export class Birds {
  private readonly crows: Crow[];
  private readonly near: Phaser.GameObjects.Graphics;
  private readonly far: Phaser.GameObjects.Graphics;

  constructor(scene: Phaser.Scene, perches: { x: number; y: number }[]) {
    this.crows = perches.map(({ x, y }) => ({ x, y, direction: 1 }));
    this.far = scene.add.graphics().setScrollFactor(0);
    this.near = scene.add.graphics();
  }

  advance(seconds: number, heroX: number): void {
    for (const crow of this.crows) {
      if (crow.flying !== undefined) {
        crow.flying += seconds;
        crow.x += crow.direction * 85 * seconds;
        crow.y -= (30 + crow.flying * 45) * seconds;
      } else if (Math.abs(crow.x - heroX) < STARTLE_DISTANCE) {
        crow.flying = 0;
        crow.direction = crow.x >= heroX ? 1 : -1;
      }
    }
  }

  draw(time: number, width: number): void {
    this.near.clear().fillStyle(0x17152c);
    this.crows.forEach((crow, i) => {
      const x = snapToCanvas(crow.x);
      const y = snapToCanvas(crow.y);
      if (y < -10) return;
      const face = crow.direction;
      if (crow.flying === undefined) {
        const peck = Math.sin(time / 400 + i * 5) > 0.8 ? 1 : 0;
        this.near.fillRect(x - 2, y - 4, 5, 3).fillRect(x - 4, y - 3, 2, 1).fillRect(x + 1, y - 6 + peck, 3, 3);
        this.near.fillRect(x, y - 1, 1, 1);
        this.near.fillStyle(0xe0a64a).fillRect(x + 4, y - 5 + peck, 1, 1).fillStyle(0x17152c);
      } else {
        const wing = Math.floor(time / 80 + i) % 2 ? -3 : 1;
        this.near.fillRect(x - 2, y, 5, 2).fillRect(x + face * 3, y - 1, 2, 2);
        this.near.fillRect(x - 5, y + wing, 4, 1).fillRect(x + 2, y + wing, 4, 1);
      }
    });

    this.far.clear().fillStyle(0x3b2a5c);
    for (let flock = 0; flock < FLOCKS; flock++) {
      const lead = ((scatter(flock + 5) * 700 + (time / 1000) * (7 + flock * 3)) % (width + 120)) - 60;
      for (let i = 0; i < 5; i++) {
        const x = snapToCanvas(lead - Math.abs(i - 2) * 7);
        const y = snapToCanvas(42 + flock * 17 + (i - 2) * 4 + Math.sin(time / 900 + i) * 1.5);
        const wing = Math.floor(time / 220 + i) % 2;
        this.far.fillRect(x - 2, y - wing, 2, 1).fillRect(x, y, 1, 1).fillRect(x + 1, y - wing, 2, 1);
      }
    }
  }
}
