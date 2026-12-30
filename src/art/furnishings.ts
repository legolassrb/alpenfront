import { FINE, INK, noise, ramp, scatter, type Pixels } from "./pixels";
import { brick, stone } from "./stonework";

/** Objects that fill the longer stages. None of them blocks the way. */

const WOOD = ramp(0x7a5646);
const IRON = ramp(0x5a6078);
const BRASS = ramp(0xc9923e);

function wheel(pixels: Pixels, x: number, y: number, radius: number): void {
  for (let dy = -radius; dy <= radius; dy += FINE) {
    for (let dx = -radius; dx <= radius; dx += FINE) {
      const out = Math.hypot(dx, dy) / radius;
      if (out > 1) continue;
      const spoke = Math.abs((((Math.atan2(dy, dx) / Math.PI) * 4 + 8) % 1) - 0.5) > 0.34;
      if (out > 0.9 || out < 0.12) pixels.dot(x + dx, y + dy, INK);
      else if (out > 0.7) pixels.dot(x + dx, y + dy, dy < 0 ? WOOD.light : WOOD.dark);
      else if (spoke || out < 0.28) pixels.dot(x + dx, y + dy, WOOD.base);
    }
  }
}

/** A supply wagon with sacks and a cask. 66 by 46. */
export function drawWagon(pixels: Pixels): void {
  const sack = ramp(0xb39a72);
  pixels.capsule([16, 18], [22, 18], 7, 7, sack);
  pixels.capsule([32, 15], [36, 17], 8, 8, sack);
  pixels.capsule([49, 14], [49, 22], 6, 6, ramp(0x8a5a3c));
  pixels.rect(44, 14, 11, 1.5, IRON.base);
  pixels.rect(6, 21, 54, 13, INK);
  for (const [i, y] of [22, 26, 30].entries()) {
    pixels.rect(7, y, 52, 3.5, i === 0 ? WOOD.light : WOOD.base);
    pixels.rect(7, y + 3, 52, 0.5, WOOD.deep);
  }
  for (const x of [12, 32, 52]) pixels.rect(x, 20, 2.5, 14, WOOD.dark);
  pixels.capsule([1, 38], [10, 32], 1.2, 1.4, WOOD);
  for (const x of [17, 48]) wheel(pixels, x, 36, 9);
}

/** The garrison's canvas tent, with light inside. 76 by 52. */
export function drawTent(pixels: Pixels): void {
  const canvas = ramp(0x7d8268);
  for (let y = 3; y < 52; y += FINE) {
    const half = 4 + (y - 3) * 0.68;
    for (let x = -half; x <= half; x += FINE) {
      const door = Math.abs(x) < (y - 20) * 0.3;
      const fold = noise(x / 6 + y / 30 + 20) > 0.6;
      const color = door ? (y > 34 ? 0xf0a040 : 0x8a4a2c) : x < -half * 0.3 ? canvas.light : fold ? canvas.dark : canvas.base;
      pixels.dot(38 + x, y, Math.abs(x) > half - 0.9 ? INK : color);
    }
  }
  pixels.capsule([38, 0], [38, 4], 1, 1, WOOD);
  for (let x = -16; x < 17; x += FINE) pixels.rect(38 + x, 4 + Math.abs(x) * 1.45, 1, 1.6 + noise(x / 3) * 2, 0xf0f4ff);
}

/** A stone knight leaning on a sword. 32 by 70. */
export function drawStatue(pixels: Pixels): void {
  const marble = ramp(0x8f88ac);
  for (let y = 54; y < 70; y += FINE) {
    const inset = y < 57 || y > 66 ? 2 : 4;
    for (let x = inset; x < 32 - inset; x += FINE) {
      pixels.dot(x, y, x === inset || x > 31 - inset || y === 54 ? INK : brick(x, y, stone(0x6f6488), 8));
    }
  }
  for (const x of [12, 19]) pixels.capsule([x, 38], [x, 52], 2.8, 2.6, marble);
  pixels.capsule([16, 22], [16, 36], 6.6, 5.4, marble);
  pixels.capsule([8, 21], [13, 32], 2.4, 2, marble);
  pixels.capsule([24, 21], [18, 32], 2.4, 2, marble);
  pixels.capsule([16, 10], [16, 12], 4.4, 4, marble);
  pixels.rect(13, 10.5, 6, 1, INK);
  pixels.capsule([16, 32], [16, 52], 1, 0.6, marble);
  pixels.rect(12, 32, 8, 1.5, marble.shine);
}

/** An anvil on its block, with a blade still glowing. 40 by 32. */
export function drawAnvil(pixels: Pixels): void {
  pixels.capsule([20, 22], [20, 29], 8, 8.5, WOOD);
  pixels.rect(12, 24, 17, 1.5, IRON.base);
  pixels.capsule([20, 13], [20, 17], 3.4, 5, IRON);
  pixels.capsule([13, 9], [29, 9], 3.4, 3.4, IRON);
  pixels.capsule([12, 9], [4, 7.5], 3, 0.8, IRON);
  pixels.rect(12, 5.5, 20, 1, IRON.shine);
  pixels.rect(16, 3.5, 21, 2, 0xf0692e);
  pixels.rect(18, 4, 12, 1, 0xffd36a);
}

/** Bottles lying in a rack. 48 by 50. */
export function drawWineRack(pixels: Pixels): void {
  pixels.rect(1, 1, 46, 48, INK);
  pixels.rect(3, 3, 42, 45, 0x241830);
  for (let row = 0; row < 4; row++) {
    for (let column = 0; column < 4; column++) {
      if (scatter(row * 7 + column + 3) < 0.18) continue;
      const glass = ramp(scatter(row + column * 5) > 0.5 ? 0x3f6a4c : 0x6a3448);
      pixels.capsule([8.5 + column * 10.2, 9.5 + row * 11], [8.5 + column * 10.2, 9.5 + row * 11], 3.4, 3.4, glass);
      pixels.dot(7.5 + column * 10.2, 8 + row * 11, 0xf3e8d0);
    }
    pixels.rect(3, 14 + row * 11, 42, 2, WOOD.base);
  }
  for (const x of [1, 44]) pixels.rect(x, 1, 3, 48, WOOD.dark);
  pixels.rect(0, 0, 48, 3, WOOD.light);
}

/** A brass telescope that watches the pass. 36 by 46. */
export function drawTelescope(pixels: Pixels): void {
  for (const x of [8, 18, 28]) pixels.capsule([18, 20], [x, 44], 1, 1, WOOD);
  pixels.capsule([6, 21], [19, 14], 1.8, 2.4, BRASS);
  pixels.capsule([19, 14], [31, 7], 2.6, 3.4, BRASS);
  pixels.capsule([31.5, 6.7], [31.5, 6.7], 2, 2, ramp(0x7fa8d8));
}

/** A heap of hay with a fork in it. 48 by 30. */
export function drawHay(pixels: Pixels): void {
  const hay = ramp(0xb8944a);
  pixels.capsule([33, 22], [42, 1], 0.8, 0.8, WOOD);
  for (let x = 1; x < 47; x += FINE) {
    const top = 28 - Math.sin((x / 48) * Math.PI) * 20 - noise(x / 3) * 3;
    for (let y = top; y < 30; y += FINE) {
      const straw = scatter(Math.floor(x * 2 + y * 3) * 7 + Math.floor(y)) > 0.6;
      pixels.dot(x, y, y < top + 0.6 ? INK : y < top + 4 ? hay.light : straw ? hay.dark : hay.base);
    }
  }
}

/** Spare wheels and rods for the great clock. 50 by 34. */
export function drawSpareGears(pixels: Pixels): void {
  const gear = (x: number, y: number, radius: number, colors: typeof IRON) => {
    for (let dy = -radius; dy <= radius; dy += FINE) {
      for (let dx = -radius; dx <= radius; dx += FINE) {
        const out = Math.hypot(dx, dy) / radius;
        const tooth = ((Math.atan2(dy, dx) / (Math.PI * 2)) * Math.round(radius) + radius * 2) % 1;
        if (out > 1 || (out > 0.82 && tooth > 0.55) || out < 0.16) continue;
        pixels.dot(x + dx, y + dy, out > 0.95 ? INK : out > 0.6 ? (dy < 0 ? colors.light : colors.base) : colors.dark);
      }
    }
  };
  pixels.capsule([4, 32], [46, 27], 1.4, 1.4, IRON);
  gear(17, 19, 14, BRASS);
  gear(37, 23, 10, IRON);
}
