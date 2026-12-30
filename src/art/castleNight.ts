import type * as Phaser from "phaser";
import { MAX_SCREEN_WIDTH, SCREEN_HEIGHT } from "../config";
import type { Stage } from "../sim/stage";
import { FINE, INK, mix, scatter, type Color, type Pixels } from "./pixels";
import { addPicture, dither, drawMountains, type MountainStyle } from "./scenery";
import { brick, darker, type Stone } from "./stonework";

export const NIGHT_PEAKS: MountainStyle = {
  spacing: 96,
  top: 58,
  variation: 44,
  seed: 11,
  rock: [0x3c4680, 0x272c5e, 0x1f2450],
  snow: [0xa9bbec, 0x6473b4],
  haze: 0x2c3269,
};

/** Craters as offsets from the middle of the moon, and their size. */
const MOON_CRATERS = [[-5, -5, 3.6], [5, -8, 1.8], [6, 2, 2.8], [-3, 6, 2.2], [-10, 2, 1.6], [1, -1, 1.2], [4, 10, 1.6]] as const;

export function addSky(scene: Phaser.Scene, key: string, colors: Color[], moon: Color): void {
  addPicture(scene, key, 0, 0, MAX_SCREEN_WIDTH, SCREEN_HEIGHT, (pixels) => {
    const moonX = 236;
    const moonY = 44;
    for (let y = 0; y < pixels.height; y += FINE) {
      for (let x = 0; x < pixels.width; x += FINE) {
        const glow = Math.max(0, 1 - Math.hypot(x - moonX, y - moonY) / 74) * 1.6;
        const level = Math.min((y / 190) * (colors.length - 1) + glow, colors.length - 1.01);
        const step = Math.floor(level) + (level % 1 > dither(x, y) ? 1 : 0);
        pixels.dot(x, y, colors[step] ?? INK);
      }
    }
    for (let i = 0; i < 110; i++) {
      pixels.dot(scatter(i + 7) * pixels.width, scatter(i + 170) * 110, i % 4 ? 0x7f8fd0 : 0xffffff);
    }
    for (let y = -15; y <= 15; y += FINE) {
      const half = Math.sqrt(15.5 ** 2 - y * y);
      for (let x = Math.ceil(-half); x <= half; x += FINE) {
        const crater = MOON_CRATERS.some(([cx, cy, radius]) => Math.hypot(x - cx, y - cy) < radius);
        pixels.dot(moonX + x, moonY + y, crater ? mix(moon, 0x6a78b8, 0.35) : moon);
      }
    }
  }, 0, 0, 0);
}

/** A distant wall with towers, lit windows and snow on the battlements. */
export function addRampart(scene: Phaser.Scene, key: string, stage: Stage, scroll: number, top: number, wall: Stone): void {
  const width = Math.ceil(MAX_SCREEN_WIDTH + stage.width * scroll);
  addPicture(scene, key, 0, 0, width, SCREEN_HEIGHT, (pixels) => {
    const block = (left: number, wide: number, from: number, seed: number) => {
      for (let y = from; y < pixels.height; y += FINE) {
        for (let x = 0; x < wide; x += FINE) {
          const shade = wide < 90 && x > wide * 0.7;
          pixels.dot(left + x, y, brick(x + seed, y - from, shade ? darker(wall) : wall, seed));
        }
      }
      for (let x = -2; x < wide + 2; x += FINE) {
        const isMerlon = Math.floor((x + 2) / 8) % 2 === 0;
        if (isMerlon) pixels.rect(left + x, from - 8, 1, 8, wall.base);
        pixels.rect(left + x, from - (isMerlon ? 10 : 2), 1, 3, 0xc3cff5);
      }
    };
    block(0, width, top, 3);
    for (let i = 0; i * 230 < width; i++) {
      const left = 60 + i * 230 + scatter(i + 31) * 60;
      const from = top - 34 - scatter(i + 51) * 22;
      block(Math.round(left), 56, Math.round(from), i * 7);
      for (let row = 0; row < 28; row += FINE) {
        const half = 2 + row * 1.15;
        for (let x = -half; x < half; x += FINE) {
          const color = x < -half * 0.3 && row % 9 < 5 ? 0xc3cff5 : x < 0 ? 0x5e3a68 : 0x432a56;
          pixels.dot(left + 28 + x, from - 36 + row, color);
        }
      }
      for (const drop of [18, 52]) drawWindow(pixels, Math.round(left) + 24, Math.round(from) + drop);
    }
    for (let i = 0; i * 74 < width; i++) {
      if (scatter(i + 77) > 0.45) drawWindow(pixels, 30 + i * 74, top + 26);
    }
  }, scroll, 0, scroll);
}

function drawWindow(pixels: Pixels, x: number, y: number): void {
  pixels.rect(x - 1, y - 1, 8, 13, INK);
  pixels.rect(x, y, 6, 11, 0xf0a040);
  pixels.rect(x + 1, y + 2, 4, 8, 0xffd980);
  pixels.rect(x + 3, y, 1, 11, 0x6a3f3a);
  pixels.rect(x, y + 5, 6, 1, 0x6a3f3a);
}

export function addMountains(scene: Phaser.Scene, key: string, stage: Stage, scroll: number, style: MountainStyle): void {
  const width = Math.ceil(MAX_SCREEN_WIDTH + stage.width * scroll);
  addPicture(scene, key, 0, 0, width, SCREEN_HEIGHT, (pixels) => drawMountains(pixels, style), scroll, 0, scroll);
}
