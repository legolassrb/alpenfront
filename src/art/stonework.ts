import { FINE, INK, mix, noise, ramp, scatter, type Color, type Pixels } from "./pixels";
import { dither } from "./scenery";

/** Colors of a stone wall or floor. */
export interface Stone {
  light: Color;
  base: Color;
  dark: Color;
  joint: Color;
}

export const stone = (base: Color): Stone => ({
  light: mix(base, 0xffe2b0, 0.22),
  base,
  dark: mix(base, 0x1a1238, 0.24),
  joint: mix(base, 0x120d2a, 0.52),
});

export function darker({ light, base, dark, joint }: Stone): Stone {
  const shade = (color: Color) => mix(color, 0x120d2a, 0.3);
  return { light: shade(light), base: shade(base), dark: shade(dark), joint: shade(joint) };
}

/** The color of a wall at one spot: staggered blocks with a lit upper edge and a dark joint. */
export function brick(x: number, y: number, { light, base, dark, joint }: Stone, seed = 0): Color {
  const row = Math.floor(y / 9);
  const shifted = x + (row % 2) * 9 + Math.floor(scatter(row + seed) * 4);
  const column = Math.floor(shifted / 18);
  const within = ((shifted % 18) + 18) % 18;
  const down = ((y % 9) + 9) % 9;
  if (within < 0.75 || down < 0.75) return joint;
  const tone = scatter(column * 31 + row * 57 + seed);
  if (down < 2) return tone > 0.3 ? light : base;
  if (scatter(x * 13 + y * 71) > 0.97) return dark;
  return tone > 0.72 ? dark : tone < 0.12 ? mix(base, light, 0.5) : base;
}

/** An indoor wall that grows darker toward the ceiling. */
export function drawInnerWall(pixels: Pixels, wall: Stone): void {
  const shaded = darker(wall);
  const depths = darker(shaded);
  for (let y = 0; y < pixels.height; y += FINE) {
    for (let x = 0; x < pixels.width; x += FINE) {
      const gloom = 1.7 - y / 70 + noise(x / 60) * 0.5;
      const level = gloom > 1 + dither(x, y) ? depths : gloom > dither(x, y) ? shaded : wall;
      pixels.dot(x, y, brick(x, y, level));
    }
  }
}

export function drawPaneling(pixels: Pixels, top: number): void {
  const wood = ramp(0x5d3b3a);
  pixels.rect(0, top, pixels.width, pixels.height - top, wood.dark);
  pixels.rect(0, top, pixels.width, 2, wood.shine);
  pixels.rect(0, top + 2, pixels.width, 2, wood.base);
  for (let x = 0; x < pixels.width; x += 26) {
    pixels.rect(x + 3, top + 8, 20, 30, wood.deep);
    pixels.rect(x + 4, top + 9, 18, 28, wood.base);
    pixels.rect(x + 5, top + 10, 17, 27, wood.dark);
  }
}

export function drawNightWindow(pixels: Pixels, x: number, y: number): void {
  for (let row = -2; row < 40; row += FINE) {
    const half = row < 10 ? Math.sqrt(Math.max(0, 100 - (10 - row) ** 2)) : 10;
    for (let column = -half - 2; column <= half + 2; column += FINE) {
      const inside = Math.abs(column) <= half && row >= 0 && row < 38;
      const color = !inside ? 0x8d80aa : scatter(row * 40 + column + x) > 0.96 ? 0xffffff : row > 28 ? 0x4a5f9f : 0x25326e;
      pixels.dot(x + column, y + row, inside && (Math.round(column) === 0 || row === 18) ? INK : color);
    }
  }
  pixels.rect(x - 13, y + 38, 26, 3, 0xc3cff5);
}

/** The Iron Legion's banner: a gold anvil beneath a mountain, on teal. */
export function drawBanner(pixels: Pixels, x: number, y: number, height: number): void {
  const cloth = ramp(0x1f6a70);
  const gold = 0xe9b84c;
  pixels.rect(x - 3, y - 2, 26, 2, 0xc9923e);
  for (let row = 0; row < height; row += FINE) {
    for (let column = 0; column < 20; column += FINE) {
      if (row > height - 9 && Math.abs(column - 9.5) < (row - height + 9) * 1.1) continue;
      const fold = noise(column / 3.4 + x) - 0.5 + Math.sin(row / 11) * 0.12;
      pixels.dot(x + column, y + row, fold > 0.14 ? cloth.light : fold < -0.12 ? cloth.dark : cloth.base);
    }
    if (row < height - 9) {
      pixels.dot(x + 1, y + row, gold);
      pixels.dot(x + 18, y + row, gold);
    }
  }
  const top = y + Math.floor(height * 0.24);
  for (let i = 0; i < 5; i++) pixels.rect(x + 9 - i, top + i, 2 + i * 2, 1, gold);
  pixels.rect(x + 4, top + 7, 13, 3, gold);
  pixels.rect(x + 8, top + 10, 5, 3, gold);
  pixels.rect(x + 6, top + 13, 9, 2, gold);
}
