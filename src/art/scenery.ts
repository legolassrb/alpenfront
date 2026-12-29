import type * as Phaser from "phaser";
import { MAX_SCREEN_WIDTH, SCREEN_HEIGHT } from "../config";
import { GROUND_Y, type Stage } from "../sim/stage";
import { INK, mix, noise, Pixels, ramp, scatter, type Color } from "./pixels";

/** Background layers, back to front. A smaller scroll factor looks farther away. */
const LAYERS: { key: string; scroll: number; draw: (pixels: Pixels) => void }[] = [
  { key: "sky", scroll: 0, draw: drawSky },
  { key: "far-peaks", scroll: 0.06, draw: (p) => drawMountains(p, FAR_PEAKS) },
  { key: "peaks", scroll: 0.14, draw: (p) => drawMountains(p, NEAR_PEAKS) },
  { key: "castle-hills", scroll: 0.24, draw: drawCastleHills },
  { key: "far-pines", scroll: 0.4, draw: (p) => drawForest(p, FAR_PINES) },
  { key: "near-pines", scroll: 0.6, draw: (p) => drawForest(p, NEAR_PINES) },
];

/** Decoration along the mountain path. None of it blocks the hero. */
const CABINS = [170, 1040];
const FENCES = [20, 265, 560, 960, 1145, 1800];
const ROCKS = [130, 375, 520, 715, 880, 1290, 1495, 1625, 1760];
const SIGNPOSTS = [96, 1235];

/** Chimney tops, where smoke rises. */
export const CHIMNEYS = CABINS.map((x) => ({ x: x + 63, y: GROUND_Y - 63 }));

export function createScenery(scene: Phaser.Scene, stage: Stage): void {
  for (const { key, scroll, draw } of LAYERS) {
    addPicture(scene, key, 0, 0, Math.ceil(MAX_SCREEN_WIDTH + stage.width * scroll), SCREEN_HEIGHT, draw, scroll);
  }
  CABINS.forEach((x) => addPicture(scene, "cabin", x, GROUND_Y - 66, 84, 68, drawCabin));
  FENCES.forEach((x) => addPicture(scene, "fence", x, GROUND_Y - 17, 62, 20, drawFence));
  SIGNPOSTS.forEach((x) => addPicture(scene, "signpost", x, GROUND_Y - 32, 26, 34, drawSignpost));
  ROCKS.forEach((x, i) => {
    addPicture(scene, `rock-${i % 3}`, x, GROUND_Y - 13 - (i % 3) * 3, 34, 20, (p) => drawRock(p, i % 3));
  });
  addPicture(scene, "ground", 0, GROUND_Y - 3, stage.width, SCREEN_HEIGHT - GROUND_Y + 3, drawGround);
  stage.ledges.forEach((ledge, i) => {
    addPicture(scene, `ledge-${i}`, ledge.x, ledge.y - 3, ledge.width, 26, (p) => drawLedge(p, i));
  });
}

/** The landing screen's view: the castle up close, above the forest. */
export function createTitleScenery(scene: Phaser.Scene): void {
  const width = MAX_SCREEN_WIDTH;
  addPicture(scene, "title-sky", 0, 0, width, SCREEN_HEIGHT, drawSky);
  addPicture(scene, "title-far", 0, 0, width, SCREEN_HEIGHT, (p) => drawMountains(p, FAR_PEAKS));
  addPicture(scene, "title-hills", 0, 0, width, SCREEN_HEIGHT, (pixels) => {
    const middle = width / 2;
    drawHills(pixels, (x) => 166 - 26 * Math.exp(-(((x - middle) / 95) ** 2)) + noise(x / 16) * 7);
    drawCastle(pixels, middle - 50, 150, 1.05);
  });
  addPicture(scene, "title-pines", 0, 0, width, SCREEN_HEIGHT, (pixels) => {
    drawForest(pixels, { ...FAR_PINES, spacing: 15 });
    drawForest(pixels, NEAR_PINES);
  });
  addPicture(scene, "title-ground", 0, GROUND_Y - 3, width, SCREEN_HEIGHT - GROUND_Y + 3, drawGround);
}

/** The landing view is drawn at full width. This keeps its middle, with the castle, in the middle of the screen. */
export function centerTitleScenery(scene: Phaser.Scene): void {
  scene.cameras.main.scrollX = Math.floor((MAX_SCREEN_WIDTH - scene.scale.width) / 2);
}

function addPicture(
  scene: Phaser.Scene,
  key: string,
  x: number,
  y: number,
  width: number,
  height: number,
  draw: (pixels: Pixels) => void,
  scroll = 1,
): void {
  if (!scene.textures.exists(key)) {
    const pixels = new Pixels(width, height);
    draw(pixels);
    pixels.addTo(scene.textures, key);
  }
  scene.add.image(x, y, key).setOrigin(0).setScrollFactor(scroll, 1);
}

/** Order in which neighboring pixels change color, which gives gradients their woven, retro look. */
const DITHER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((n) => (n + 0.5) / 16);
function dither(x: number, y: number): number {
  return DITHER[(y % 4) * 4 + (x % 4)] ?? 0.5;
}

function drawSky(pixels: Pixels): void {
  const colors = [0x1a1840, 0x2b2258, 0x46307a, 0x6f3f8c, 0xa04f8f, 0xd16a83, 0xf0937a, 0xfbc489, 0xfde3a8];
  const sunX = 205;
  const sunY = 128;
  for (let y = 0; y < pixels.height; y++) {
    for (let x = 0; x < pixels.width; x++) {
      const glow = Math.max(0, 1 - Math.hypot((x - sunX) * 0.7, y - sunY) / 95) * 1.7;
      const level = Math.min((y / 178) * (colors.length - 1) + glow, colors.length - 1.01);
      const step = Math.floor(level) + (level % 1 > dither(x, y) ? 1 : 0);
      pixels.set(x, y, colors[step] ?? 0xfde3a8);
    }
  }
  for (let i = 0; i < 70; i++) {
    const x = Math.floor(scatter(i) * pixels.width);
    pixels.set(x, Math.floor(scatter(i + 99) * 62), i % 5 ? 0xb9aee6 : 0xffffff);
  }
  for (let y = -14; y <= 14; y++) {
    const half = Math.sqrt(14.5 ** 2 - y * y);
    for (let x = Math.ceil(-half); x <= half; x++) pixels.set(sunX + x, sunY + y, y < -3 ? 0xfff6d2 : 0xffe9a6);
  }
  for (let i = 0; i < 15; i++) {
    const centerX = scatter(i + 300) * pixels.width;
    const centerY = 46 + scatter(i + 340) * 74;
    const half = 24 + scatter(i + 380) * 46;
    for (let x = -half; x < half; x++) {
      const thickness = (1 - (x / half) ** 2) * (1.5 + noise((x + i * 90) / 9) * 5);
      for (let y = 0; y < thickness; y++) {
        const lit = y > thickness - 2;
        pixels.set(centerX + x, centerY + y, lit ? 0xffc79a : mix(0xb45f92, 0xe88a85, centerY / 120));
      }
    }
  }
}

interface MountainStyle {
  spacing: number;
  top: number;
  variation: number;
  seed: number;
  rock: [lit: Color, shade: Color, crevice: Color];
  snow: [lit: Color, shade: Color];
  haze: Color;
}

const FAR_PEAKS: MountainStyle = {
  spacing: 66,
  top: 62,
  variation: 34,
  seed: 5,
  rock: [0xb07ba6, 0x8a6299, 0x7d5892],
  snow: [0xffe3d6, 0xd0a9c6],
  haze: 0xcb83a0,
};
const NEAR_PEAKS: MountainStyle = {
  spacing: 104,
  top: 44,
  variation: 50,
  seed: 23,
  rock: [0x7d6fae, 0x4f4684, 0x413a75],
  snow: [0xfff4ec, 0xaaa3dc],
  haze: 0x5a4f8e,
};

function drawMountains(pixels: Pixels, style: MountainStyle): void {
  const { spacing, seed, rock, snow } = style;
  const peaks: { x: number; y: number; left: number; right: number }[] = [];
  for (let i = -1; i * spacing < pixels.width + spacing; i++) {
    const roll = (n: number) => scatter(i * 7 + n + seed);
    peaks.push({
      x: (i + roll(0) * 0.6) * spacing,
      y: style.top + roll(1) * style.variation,
      left: 0.75 + roll(2) * 0.55,
      right: 0.7 + roll(3) * 0.55,
    });
  }
  for (let x = 0; x < pixels.width; x++) {
    let top = Infinity;
    let peak = peaks[0]!;
    for (const candidate of peaks) {
      const away = x - candidate.x;
      const y = candidate.y + Math.abs(away) * (away < 0 ? candidate.left : candidate.right);
      if (y < top) [top, peak] = [y, candidate];
    }
    top += (noise(x / 9 + seed) - 0.5) * 15 + (scatter(x + seed) - 0.5) * 1.6;
    const snowDepth = 10 + noise(x / 5 + seed * 3) * 34 - (top - peak.y) * 0.22;
    for (let y = Math.floor(top); y < pixels.height; y++) {
      const depth = y - top;
      const spine = peak.x + (noise(y / 11 + peak.x) - 0.5) * 26 + depth * 0.18;
      const lit = x < spine;
      const fold = noise((x + depth * (lit ? 0.7 : -0.7)) / 8 + peak.x);
      let color: Color;
      if (depth < snowDepth && fold > 0.28) color = lit !== fold > 0.68 ? snow[0] : snow[1];
      else color = fold > 0.62 ? rock[lit ? 1 : 2] : rock[lit ? 0 : 1];
      const haze = (y - 118) / 70;
      pixels.set(x, y, haze > dither(x, y) ? style.haze : color);
    }
  }
}

function drawHills(pixels: Pixels, surface: (x: number) => number): void {
  for (let x = 0; x < pixels.width; x++) {
    const top = Math.floor(surface(x));
    const snow = 3 + noise(x / 7) * 9;
    for (let y = top; y < pixels.height; y++) {
      const depth = y - top;
      const patch = noise((x + depth * 1.4) / 12 + 40);
      if (depth < snow) pixels.set(x, y, depth < snow * 0.5 ? 0xe9dcf3 : 0xb4a6dc);
      else pixels.set(x, y, patch > 0.6 ? 0x4b437f : patch > 0.42 ? 0x3d3670 : 0x332d62);
    }
  }
}

function drawCastleHills(pixels: Pixels): void {
  const castleX = pixels.width - 330;
  const surface = (x: number) =>
    152 - 9 * Math.sin(x / 47) - noise(x / 14) * 9 - 22 * Math.exp(-(((x - castleX - 48) / 62) ** 2));
  drawHills(pixels, surface);
  drawCastle(pixels, castleX, surface(castleX + 48) + 8, 1);
}

/** Draws a castle about 96 pixels wide at size 1, with its walls standing on the base line. */
function drawCastle(pixels: Pixels, x: number, base: number, size: number): void {
  const stone = { lit: 0x8c80b8, base: 0x625891, dark: 0x443c70, joint: 0x544a81 };
  const block = (left: number, height: number, width: number, seed: number) => {
    const x0 = Math.round(x + left * size);
    const w = Math.round(width * size);
    const top = Math.round(base - height * size);
    for (let row = top; row < base + 8 * size; row++) {
      for (let column = 0; column < w; column++) {
        const across = column / w;
        let color = across < 0.22 ? stone.lit : across > 0.68 ? stone.dark : stone.base;
        const brick = Math.floor((column + (Math.floor(row / 3) % 2) * 3) / 6) * 31 + Math.floor(row / 3) * 7;
        if (scatter(brick + seed) > 0.82 && row % 3) color = stone.joint;
        pixels.set(x0 + column, row, color);
      }
    }
    for (let column = -1; column < w + 1; column++) {
      const gap = Math.floor((column + 1) / 3) % 2 === 1;
      if (!gap) pixels.rect(x0 + column, top - 4, 1, 4, column < w * 0.3 ? stone.lit : stone.base);
      pixels.set(x0 + column, top, stone.dark);
      if (!gap) pixels.set(x0 + column, top - 5, 0xf3e8f5);
    }
    return { x0, w, top };
  };
  const roof = ({ x0, w, top }: { x0: number; w: number; top: number }, height: number) => {
    const tall = Math.round(height * size);
    const middle = x0 + w / 2;
    for (let row = 0; row < tall; row++) {
      const half = (row / tall) * (w / 2 + 2);
      for (let column = -half; column < half; column++) {
        const snowy = column < -half * 0.2 && noise(row / 3 + x0) > 0.52;
        const color = snowy ? 0xf3e8f5 : column < 0 ? 0xc04a5c : column > half * 0.5 ? 0x6d2747 : 0x943653;
        pixels.set(middle + column, top - 3 - tall + row, color);
      }
    }
    pixels.rect(middle, top - 9 - tall, 1, 7, INK);
    pixels.rect(middle + 1, top - 9 - tall, 5, 3, 0xd8434f);
  };
  const windows = ({ x0, w, top }: { x0: number; w: number; top: number }, ...drops: number[]) => {
    for (const drop of drops) {
      pixels.rect(x0 + w / 2 - 2, top + drop * size - 1, 4, 6, stone.dark);
      pixels.rect(x0 + w / 2 - 1, top + drop * size, 2, 4, 0xffdf86);
    }
  };

  const keep = block(36, 52, 26, 3);
  roof(keep, 20);
  windows(keep, 9, 22);
  const tall = block(20, 66, 13, 9);
  roof(tall, 17);
  windows(tall, 8, 24);
  const right = block(66, 56, 13, 14);
  roof(right, 16);
  windows(right, 9, 23);
  block(4, 27, 88, 21);
  const left = block(0, 38, 14, 33);
  roof(left, 14);
  windows(left, 9);
  const far = block(82, 40, 14, 41);
  roof(far, 14);
  windows(far, 9);
  const gateX = Math.round(x + 44 * size);
  for (let row = 0; row < 17 * size; row++) {
    const half = Math.min(5 * size, Math.sqrt(Math.max(0, row * 10 * size)));
    for (let column = -half; column < half; column++) {
      const bars = Math.round(column + half) % 3 === 0 || row % 4 === 0;
      pixels.set(gateX + column, base - 14 * size + row, bars ? 0x3a2b45 : 0xe89a5a);
    }
  }
}

interface ForestStyle {
  spacing: number;
  minHeight: number;
  extraHeight: number;
  seed: number;
  needles: [lit: Color, base: Color, dark: Color];
  snow: [lit: Color, shade: Color];
  floor: Color;
}

const FAR_PINES: ForestStyle = {
  spacing: 12,
  minHeight: 24,
  extraHeight: 26,
  seed: 3,
  needles: [0x4d5590, 0x3d437c, 0x32376b],
  snow: [0xb6b4e4, 0x8684c0],
  floor: 0x32376b,
};
const NEAR_PINES: ForestStyle = {
  spacing: 27,
  minHeight: 38,
  extraHeight: 44,
  seed: 71,
  needles: [0x2f5066, 0x213a55, 0x182a45],
  snow: [0xe6ebff, 0x9fabdc],
  floor: 0x182a45,
};

function drawForest(pixels: Pixels, style: ForestStyle): void {
  for (let i = -1; i * style.spacing < pixels.width + 20; i++) {
    const roll = (n: number) => scatter(i * 5 + n + style.seed);
    if (roll(3) < 0.14) continue;
    const x = (i + roll(0) * 0.8) * style.spacing;
    drawPine(pixels, x, GROUND_Y + 2, style.minHeight + roll(1) * style.extraHeight, i + style.seed, style);
  }
  for (let x = 0; x < pixels.width; x++) {
    const top = GROUND_Y - 5 - noise(x / 13 + style.seed) * 9;
    pixels.rect(x, Math.floor(top), 1, 2, style.snow[1]);
    pixels.rect(x, Math.floor(top) + 2, 1, pixels.height, style.floor);
  }
}

function drawPine(pixels: Pixels, x: number, base: number, height: number, seed: number, style: ForestStyle): void {
  const [lit, needle, dark] = style.needles;
  let y = 0;
  let tier = 0;
  while (y < height) {
    const tierHeight = 7 + tier * 1.3;
    const spread = 3 + (y / height) * height * 0.2 + tier * 0.4;
    for (let row = 0; row < tierHeight && y < height; row++, y++) {
      const half = 0.6 + (row / tierHeight) * spread + scatter(seed * 50 + y) * 1.6;
      const droop = (scatter(seed * 90 + y) - 0.5) * 1.5;
      for (let column = -half; column <= half; column++) {
        const side = column / half;
        const snowy = row < tierHeight * 0.55 && side < 0.45 && scatter(seed * 13 + tier * 7 + Math.round(column)) > 0.32;
        let color = side < -0.45 ? lit : side > 0.3 ? dark : needle;
        if (snowy) color = side < 0 ? style.snow[0] : style.snow[1];
        pixels.set(x + column + droop, base - height + y, color);
      }
    }
    y -= 2;
    tier += 1;
    if (tierHeight <= 2) break;
    if (y >= height - 2) break;
  }
}

function drawGround(pixels: Pixels): void {
  for (let x = 0; x < pixels.width; x++) {
    const snow = 9 + noise(x / 15) * 8;
    for (let y = Math.floor(noise(x / 9 + 7) * 3); y < pixels.height; y++) {
      let color: Color;
      if (y < snow) {
        const drift = noise(x / 22 + y / 5);
        color = y < 5 ? 0xffffff : drift > 0.55 ? 0xd3daf6 : 0xeaeeff;
        if (y > snow - 3) color = 0xa3aedd;
      } else {
        color = noise(x / 19 + y / 6 + 60) > 0.52 ? 0x5a4868 : 0x4c3c5b;
        if (y - snow < 2) color = 0x372b48;
      }
      pixels.set(x, y, color);
    }
  }
  for (let i = 0; i < pixels.width / 13; i++) {
    const x = scatter(i + 800) * pixels.width;
    const y = 23 + scatter(i + 900) * 14;
    const size = 1.2 + scatter(i + 950) * 2.2;
    pixels.capsule([x, y], [x + size * 2, y], size, size * 0.8, ramp(0x7c688c), 0x372b48);
  }
}

function drawLedge(pixels: Pixels, seed: number): void {
  const { width } = pixels;
  for (let x = 0; x < width; x++) {
    const fromEdge = Math.min(x, width - 1 - x);
    const bottom = Math.min(8 + fromEdge * 0.9, 14 + noise(x / 9 + seed * 20) * 9);
    for (let y = 2; y < bottom; y++) {
      const facet = noise((x + y * 0.8) / 7 + seed * 9);
      pixels.set(x, y, y > bottom - 2 ? 0x2e2440 : facet > 0.6 ? 0x8d7a9e : facet > 0.4 ? 0x6c5a80 : 0x514264);
    }
    const snow = Math.min(5 + noise(x / 6 + seed) * 6, 4 + fromEdge * 2);
    for (let y = 0; y < snow; y++) pixels.set(x, y, y < 3 ? 0xffffff : y > snow - 2 ? 0xa3aedd : 0xe3e8ff);
    if (x % 9 === 4) {
      const icicle = scatter(x + seed * 31) * 6;
      pixels.rect(x, Math.floor(snow), 1, Math.floor(icicle), 0xd9f0ff);
    }
  }
}

function drawCabin(pixels: Pixels): void {
  const logs = ramp(0x7b4f3c);
  pixels.rect(9, 30, 66, 38, INK);
  for (let y = 31; y < 68; y++) {
    const row = (y - 31) % 6;
    const color = row === 0 ? logs.light : row === 5 ? mix(logs.dark, INK, 0.4) : row > 2 ? logs.dark : logs.base;
    for (let x = 10; x < 74; x++) pixels.set(x, y, scatter(x + Math.floor(y / 6) * 77) > 0.93 ? logs.dark : color);
  }
  pixels.rect(17, 42, 15, 26, INK);
  pixels.rect(18, 43, 13, 25, 0x4a2c30);
  pixels.rect(22, 43, 1, 25, 0x36202a);
  pixels.rect(27, 43, 1, 25, 0x36202a);
  pixels.set(29, 56, 0xf7dc7a);
  pixels.rect(43, 40, 22, 16, INK);
  pixels.rect(44, 41, 20, 14, 0xffc964);
  pixels.rect(45, 42, 8, 5, 0xfff0b8);
  pixels.rect(53, 41, 2, 14, logs.dark);
  pixels.rect(44, 47, 20, 2, logs.dark);
  pixels.rect(42, 56, 24, 2, 0xf3f5ff);
  pixels.rect(58, 5, 10, 22, INK);
  pixels.rect(59, 6, 8, 20, 0x75657f);
  pixels.rect(59, 6, 3, 20, 0x978aa2);
  pixels.rect(57, 3, 12, 3, 0xf3f5ff);
  for (let y = 10; y < 33; y++) {
    const half = 8 + (y - 10) * 1.48;
    for (let x = 42 - half; x < 42 + half; x++) {
      const depth = y - 10;
      const ripple = noise(x / 8) * 5;
      pixels.set(x, y, depth > 20 ? INK : depth > 15 + ripple * 0.6 ? 0xa3aedd : depth < 4 ? 0xffffff : 0xe3e8ff);
    }
  }
}

function drawFence(pixels: Pixels): void {
  const wood = ramp(0x7a5646);
  for (const y of [6, 12]) {
    pixels.rect(0, y - 1, 62, 4, INK);
    pixels.rect(0, y, 62, 2, wood.base);
    pixels.rect(0, y - 1, 62, 1, 0xf3f5ff);
  }
  for (let x = 4; x < 62; x += 17) {
    pixels.rect(x - 1, 2, 6, 18, INK);
    pixels.rect(x, 3, 4, 17, wood.base);
    pixels.rect(x, 3, 1, 17, wood.light);
    pixels.rect(x - 1, 0, 6, 3, 0xffffff);
  }
}

function drawSignpost(pixels: Pixels): void {
  const wood = ramp(0x8a6248);
  pixels.rect(10, 4, 5, 30, INK);
  pixels.rect(11, 5, 3, 29, wood.base);
  pixels.rect(1, 7, 20, 10, INK);
  for (let i = 0; i < 5; i++) pixels.rect(21 + i, 8 + i, 1, 9 - i * 2, INK);
  pixels.rect(2, 8, 19, 8, wood.base);
  pixels.rect(2, 8, 19, 1, wood.light);
  pixels.rect(5, 11, 11, 1, wood.dark);
  pixels.rect(5, 13, 8, 1, wood.dark);
  pixels.rect(1, 5, 21, 3, 0xffffff);
}

function drawRock(pixels: Pixels, seed: number): void {
  const height = 9 + seed * 3;
  for (let x = 1; x < 33; x++) {
    const top = 19 - height * Math.sqrt(Math.max(0, 1 - ((x - 17) / 16) ** 2)) - noise(x / 5 + seed * 40) * 4 + 2;
    for (let y = Math.max(0, Math.floor(top)); y < 20; y++) {
      const depth = y - top;
      const facet = noise((x - y * 0.6) / 6 + seed * 11);
      const stone = facet > 0.58 ? 0x4f4263 : x < 14 ? 0x8f7ea2 : 0x6e5d83;
      pixels.set(x, y, depth < 1 ? INK : depth < 4 && facet < 0.62 ? 0xf3f5ff : stone);
    }
  }
}
