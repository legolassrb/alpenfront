import type * as Phaser from "phaser";
import { MAX_SCREEN_WIDTH, SCENERY_DETAIL, SCREEN_HEIGHT, viewWidth } from "../config";
import { GROUND_Y, groundAt, type Stage } from "../sim/stage";
import { drawHay, drawWagon } from "./furnishings";
import type { Lamp } from "./Lights";
import { addImage, FINE, INK, mix, noise, Pixels, ramp, scatter, snap, type Color } from "./pixels";

/** Background layers, back to front. A smaller scroll factor looks farther away. */
const LAYERS: { key: string; scroll: number; draw: (pixels: Pixels) => void }[] = [
  { key: "sky", scroll: 0, draw: drawSky },
  { key: "far-peaks", scroll: 0.06, draw: (p) => drawMountains(p, FAR_PEAKS) },
  { key: "peaks", scroll: 0.14, draw: (p) => drawMountains(p, NEAR_PEAKS) },
  { key: "castle-hills", scroll: 0.24, draw: drawCastleHills },
  { key: "far-pines", scroll: 0.4, draw: (p) => drawForest(p, FAR_PINES) },
  { key: "near-pines", scroll: 0.6, draw: (p) => drawForest(p, NEAR_PINES) },
];

const PINE_SPACING = 74;
const PINE_SCROLL = 0.8;
const FOREGROUND_SCROLL = 1.35;
const FOREGROUND_DEPTH = 20;

const PINE_FRAMES = 5;
const PINE_VARIANTS = 3;

/** One kind of object to place along a stage, and how much room it takes. */
export type Placing = readonly [width: number, place: (x: number) => void];

/** Sets objects out along a stage in turn, with uneven gaps, on level ground and clear of the gates. */
export function spread(stage: Stage, gap: number, start: number, placings: Placing[]): void {
  let x = start;
  for (let i = 0; ; i++) {
    const [width, place] = placings[i % placings.length]!;
    const isClear = () =>
      Math.abs(groundAt(stage, x) - groundAt(stage, x + width)) < 3 &&
      !(stage.gates ?? []).some((gate) => x + width > gate.x - 54 && x < gate.x + 54);
    while (!isClear() && x < stage.width) x += 4;
    if (x + width > stage.width - 6) return;
    place(Math.round(x));
    x += width + gap * (0.5 + scatter(i * 3 + start));
  }
}

/** How far the hero usually is from the left edge of the picture. */
const HERO_AT = 160;

/**
 * How far to raise or lower something in a background layer, given its position there,
 * so that it stays in view as the ground rises and falls.
 */
export function layerLevel(stage: Stage, scroll: number, x: number): number {
  const at = Math.min(stage.width, Math.max(0, (x - HERO_AT * (1 - scroll)) / scroll));
  return Math.min(0, groundAt(stage, at) - GROUND_Y) * scroll;
}

/** The parts of a stage's scenery that move or give light. */
export interface StageScenery {
  /** Whether snow falls and the hero leaves footprints. */
  outdoors: boolean;
  /** Whether the snow drives past on a strong wind. */
  storm?: boolean;
  sway: (time: number) => void;
  lamps: Lamp[];
  chimneys: { x: number; y: number }[];
  perches: { x: number; y: number }[];
}

export function createPathScenery(scene: Phaser.Scene, stage: Stage): StageScenery {
  addLayers(scene, stage, { climbs: true });
  const sway = addSwayingPines(scene, stage, true);

  const crags = stage.ledges.map((ledge, index) => ({ ledge, index })).sort((a, b) => a.ledge.y - b.ledge.y);
  for (const { ledge, index } of crags) {
    const bottom = Math.round(groundAt(stage, ledge.x + ledge.width / 2)) + 10;
    const width = ledge.width + CRAG_SPREAD * 2;
    const top = ledge.y - 3;
    addPicture(scene, `crag-${index}`, ledge.x - CRAG_SPREAD, top, width, bottom - top, (p) => drawCrag(p, index));
  }

  /** Stands a picture on the ground, sunk by a few pixels so that it meets the snow. */
  const stand = (key: string, x: number, width: number, height: number, draw: (pixels: Pixels) => void) => {
    const top = Math.round(groundAt(stage, x + width / 2)) - height + 3;
    addPicture(scene, key, x, top, width, height, draw);
    return top;
  };
  const cabins: { x: number; top: number }[] = [];
  const fences: { x: number; y: number }[] = [];
  const shrines: { x: number; top: number }[] = [];
  const lanterns: { x: number; top: number }[] = [];
  const cabin = (x: number) => cabins.push({ x, top: stand("cabin", x, 84, 68, drawCabin) });
  const fence = (x: number) => fences.push({ x: x + 6, y: stand("fence", x, 62, 20, drawFence) });
  const shrine = (x: number) => shrines.push({ x, top: stand("shrine", x, 22, 46, drawShrine) });
  const lantern = (x: number) => lanterns.push({ x, top: stand("lantern", x, 16, 48, drawLantern) });
  // Trees by the wayside stand among the hills. The rows behind them pass more slowly.
  for (let i = 0, x = 60; x < stage.width - 60; i++, x += 120 + scatter(i + 23) * 150) {
    const variant = i % PINE_VARIANTS;
    addImage(scene, x, groundAt(stage, x) + 5, `pine-${variant}-2`, 0.8).setOrigin(0.5, 1);
  }
  spread(stage, 34, 20, [
    [62, fence],
    [34, (x) => stand("barrels", x, 34, 32, drawBarrels)],
    [84, cabin],
    [16, lantern],
    [26, (x) => stand("signpost", x, 26, 34, drawSignpost)],
    [40, (x) => stand("woodpile", x, 40, 24, drawWoodpile)],
    [22, shrine],
    [24, (x) => stand("stump", x, 24, 18, drawStump)],
    [66, (x) => stand("wagon", x, 66, 46, drawWagon)],
    [16, lantern],
    [42, (x) => stand("sled", x, 42, 20, drawSled)],
    [48, (x) => stand("hay", x, 48, 30, drawHay)],
  ]);
  for (let i = 0, x = 120; x < stage.width - 40; i++, x += 90 + scatter(i + 5) * 130) {
    stand(`rock-${i % 3}`, x, 34, 20, (p) => drawRock(p, i % 3));
  }
  addPicture(scene, "ground", 0, 0, stage.width, SCREEN_HEIGHT + 6, (p) => drawGround(p, (x) => groundAt(stage, x)));
  for (let i = 0, x = 20; x < stage.width - 20; i++, x += 28 + scatter(i + 61) * 26) {
    stand(`grass-${i % 3}`, x, 12, 12, (p) => drawGrass(p, i % 3));
  }

  addForeground(scene, stage);

  return {
    outdoors: true,
    sway,
    lamps: [
      ...cabins.map(({ x, top }): Lamp => ({ x: x + 54, y: top + 48, color: 0xffa040, size: "large" })),
      ...lanterns.map(({ x, top }): Lamp => ({ x: x + 11, y: top + 13, color: 0xffb050, size: "large" })),
      ...shrines.map(({ x, top }): Lamp => ({ x: x + 11, y: top + 20, color: 0xff7a40, size: "small" })),
    ],
    chimneys: cabins.map(({ x, top }) => ({ x: x + 63, y: top + 3 })),
    perches: [
      ...fences.map(({ x, y }, i) => ({ x: x + (i % 3) * 17, y: y + 1 })),
      ...cabins.map(({ x, top }) => ({ x: x + 40, y: top + 11 })),
    ],
  };
}

/** Adds the nearest row of pines, and returns how to move them in the wind. */
function addSwayingPines(scene: Phaser.Scene, stage: Stage, climbs = false): (time: number) => void {
  const width = 70;
  for (let variant = 0; variant < PINE_VARIANTS; variant++) {
    for (let frame = 0; frame < PINE_FRAMES; frame++) {
      const key = `pine-${variant}-${frame}`;
      if (scene.textures.exists(key)) continue;
      const height = 92 + variant * 13;
      const pixels = new Pixels(width, height + 4);
      drawPine(pixels, width / 2, height + 2, height, variant * 17 + 5, BIG_PINES, frame - 2);
      pixels.addTo(scene.textures, key);
    }
  }
  const count = Math.ceil((MAX_SCREEN_WIDTH + stage.width * PINE_SCROLL) / PINE_SPACING);
  const pines = Array.from({ length: count }, (_, i) => {
    const variant = Math.floor(scatter(i + 12) * PINE_VARIANTS);
    const x = Math.round(i * PINE_SPACING + scatter(i + 40) * 44);
    const image = addImage(scene, x, GROUND_Y + 8 + (climbs ? layerLevel(stage, PINE_SCROLL, x) : 0), `pine-${variant}-2`)
      .setOrigin(0.5, 1)
      .setScrollFactor(PINE_SCROLL, climbs ? PINE_SCROLL : 1);
    return { image, variant };
  });
  return (time) =>
    pines.forEach(({ image, variant }, i) => {
      const wind = Math.sin(time / 850 + i * 0.9) + 0.4 * Math.sin(time / 310 + i);
      const frame = Math.min(PINE_FRAMES - 1, Math.max(0, Math.round(wind * 1.5) + 2));
      image.setTexture(`pine-${variant}-${frame}`);
    });
}

export interface ValleyParts {
  /** The castle stands on the far hills, or near behind the trees. */
  castle?: "far" | "near";
  cabins?: number[];
  lanterns?: number[];
}

/** The valley on level ground, for the story. The far layers are the mountain path's own pictures. */
export function addValley(
  scene: Phaser.Scene,
  stage: Stage,
  { castle = "far", cabins = [], lanterns = [] }: ValleyParts,
): Pick<StageScenery, "sway" | "lamps" | "chimneys"> {
  addLayers(scene, stage, { castle: castle === "far" });
  if (castle === "near") {
    addPicture(scene, "story-near-castle", 300, 20, 190, 190, (p) => drawCastle(p, 14, 160, 1.6), 0.3);
  }
  const sway = addSwayingPines(scene, stage);
  for (const x of cabins) addPicture(scene, "cabin", x, GROUND_Y - 65, 84, 68, drawCabin);
  for (const x of lanterns) addPicture(scene, "lantern", x, GROUND_Y - 45, 16, 48, drawLantern);
  addPicture(scene, "story-ground", 0, 0, 1300, SCREEN_HEIGHT + 20, (p) => drawGround(p, () => GROUND_Y));
  return {
    sway,
    lamps: [
      ...cabins.map((x): Lamp => ({ x: x + 54, y: GROUND_Y - 17, color: 0xffa040, size: "large" })),
      ...lanterns.map((x): Lamp => ({ x: x + 11, y: GROUND_Y - 32, color: 0xffb050, size: "large" })),
    ],
    chimneys: cabins.map((x) => ({ x: x + 63, y: GROUND_Y - 62 })),
  };
}

/** On a path that climbs, far layers sink more slowly than the ground as the camera rises. */
function addLayers(scene: Phaser.Scene, stage: Stage, { castle = true, climbs = false } = {}): void {
  for (const { key, scroll, draw } of LAYERS) {
    if (!castle && key === "castle-hills") continue;
    addPicture(scene, key, 0, 0, Math.ceil(MAX_SCREEN_WIDTH + stage.width * scroll), SCREEN_HEIGHT, draw, scroll, 0, climbs ? scroll : 1);
  }
}

/** The same mountains without the castle, for looking the other way. */
export function drawWilderness(pixels: Pixels): void {
  drawSky(pixels);
  drawMountains(pixels, { ...FAR_PEAKS, seed: 57 });
  drawMountains(pixels, { ...NEAR_PEAKS, seed: 91, top: 78 });
}

/** Dark boughs and bushes that pass close to the camera, in front of everything. */
function addForeground(scene: Phaser.Scene, stage: Stage): void {
  const length = stage.width * FOREGROUND_SCROLL;
  for (let i = 0; i * 430 < length; i++) {
    const x = 150 + i * 430 + scatter(i + 70) * 120;
    addPicture(scene, `bough-${i % 2}`, x, -9, 104, 48, (p) => drawBough(p, i % 2), FOREGROUND_SCROLL, FOREGROUND_DEPTH, 0);
  }
  for (let i = 0; i * 260 < length; i++) {
    const x = i * 260 + scatter(i + 90) * 130;
    const top = SCREEN_HEIGHT - 20;
    addPicture(scene, `bush-${i % 3}`, x, top, 86, 26, (p) => drawBush(p, i % 3), FOREGROUND_SCROLL, FOREGROUND_DEPTH, 0);
  }
}

/** How much sky there is above the landing screen's picture, for the camera to sink through. */
export const TITLE_SKY_ABOVE = 170;

export interface TitleScenery {
  /** Moves the searchlights, the shooting stars and the gunfire behind the hills. */
  animate: (time: number) => void;
}

/** The landing screen's view: the castle up close, above the forest. Nearer layers move more as the camera sinks. */
export function createTitleScenery(scene: Phaser.Scene): TitleScenery {
  const width = MAX_SCREEN_WIDTH;
  const height = SCREEN_HEIGHT;
  const middle = width / 2;
  const layer = (key: string, scrollY: number, draw: (pixels: Pixels) => void) =>
    addPicture(scene, key, 0, 0, width, height, draw, 1, 0, scrollY);

  addPicture(scene, "title-night", 0, -TITLE_SKY_ABOVE, width, TITLE_SKY_ABOVE, drawNight, 1, 0, 0.3);
  layer("title-sky", 0.3, drawSky);
  const sky = scene.add.graphics().setScrollFactor(1, 0.3);
  layer("title-far", 0.5, (p) => drawMountains(p, FAR_PEAKS));
  const beams = scene.add.graphics().setScrollFactor(1, 0.7);
  layer("title-hills", 0.7, (pixels) => {
    drawHills(pixels, (x) => 166 - 26 * Math.exp(-(((x - middle) / 95) ** 2)) + noise(x / 16) * 7);
    drawCastle(pixels, middle - 50, 150, 1.05);
  });
  layer("title-pines", 0.85, (pixels) => {
    drawForest(pixels, { ...FAR_PINES, spacing: 15 });
    drawForest(pixels, NEAR_PINES);
  });
  layer("title-ground", 1, (p) => drawGround(p, () => GROUND_Y));

  return {
    animate: (time) => {
      beams.clear();
      for (const [x, y, phase] of [[middle - 21, 82, 0], [middle + 26, 94, 2.4]] as const) {
        const angle = -Math.PI / 2 + Math.sin(time / 2600 + phase) * 0.75;
        for (const [spread, strength] of [[0.09, 0.1], [0.05, 0.12]] as const) {
          const end = (side: number) => [x + Math.cos(angle + side) * 440, y + Math.sin(angle + side) * 440] as const;
          beams.fillStyle(0xfff0c0, strength).fillTriangle(x, y, ...end(-spread), ...end(spread));
        }
      }
      sky.clear();
      // Gunfire flickers behind the mountains.
      const burst = Math.floor(time / 900);
      const age = (time % 900) / 900;
      if (scatter(burst) > 0.45 && age < 0.35) {
        const x = scatter(burst + 9) * width;
        for (const [radius, strength] of [[46, 0.1], [30, 0.14], [16, 0.2]] as const) {
          sky.fillStyle(0xffd9a0, strength * (1 - age / 0.35)).fillCircle(x, 118, radius);
        }
      }
      const star = Math.floor(time / 1700);
      const flight = (time % 1700) / 600;
      if (flight < 1) {
        const x = middle - 200 + scatter(star + 3) * 330 + flight * 90;
        const y = -130 + scatter(star + 5) * 130 + flight * 34;
        sky.lineStyle(0.8, 0xffffff, 1 - flight).lineBetween(x, y, x - 26 * (1 - flight), y - 10 * (1 - flight));
      }
    },
  };
}

/** Deep night above the sunset, thick with stars. */
function drawNight(pixels: Pixels): void {
  for (let y = 0; y < pixels.height; y += FINE) {
    for (let x = 0; x < pixels.width; x += FINE) {
      const level = y / pixels.height + (noise(x / 40 + y / 25) - 0.5) * 0.5;
      pixels.dot(x, y, level > dither(x, y) * 0.8 + 0.1 ? 0x1a1840 : 0x100f2c);
    }
  }
  for (let i = 0; i < 260; i++) {
    const x = scatter(i + 21) * pixels.width;
    const y = scatter(i + 407) * pixels.height;
    pixels.dot(x, y, i % 3 ? 0x8f8fd0 : 0xffffff);
    if (i % 14 === 0) pixels.line([x - 1, y], [x + 1, y], 0.6, 0xffffff);
  }
}

/** The landing view is drawn at full width. This keeps its middle, with the castle, in the middle of the screen. */
export function centerTitleScenery(scene: Phaser.Scene): void {
  scene.cameras.main.scrollX = Math.floor((MAX_SCREEN_WIDTH - viewWidth(scene)) / 2);
}

/** Draws a picture, unless an earlier visit already did, and places it in the scene. */
export function addPicture(
  scene: Phaser.Scene,
  key: string,
  x: number,
  y: number,
  width: number,
  height: number,
  draw: (pixels: Pixels) => void,
  scroll = 1,
  depth = 0,
  scrollY = 1,
): Phaser.GameObjects.Image {
  if (!scene.textures.exists(key)) {
    const pixels = new Pixels(width, height);
    draw(pixels);
    pixels.addTo(scene.textures, key);
  }
  return addImage(scene, Math.round(x), Math.round(y), key).setOrigin(0).setScrollFactor(scroll, scrollY).setDepth(depth);
}

/** Order in which neighboring pixels change color, which gives gradients their woven, retro look. */
const DITHER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((n) => (n + 0.5) / 16);
export function dither(x: number, y: number): number {
  const column = Math.floor(x * SCENERY_DETAIL) % 4;
  const row = Math.floor(y * SCENERY_DETAIL) % 4;
  return DITHER[row * 4 + column] ?? 0.5;
}

function drawSky(pixels: Pixels): void {
  const colors = [0x1a1840, 0x2b2258, 0x46307a, 0x6f3f8c, 0xa04f8f, 0xd16a83, 0xf0937a, 0xfbc489, 0xfde3a8];
  const sunX = 205;
  const sunY = 128;
  for (let y = 0; y < pixels.height; y += FINE) {
    for (let x = 0; x < pixels.width; x += FINE) {
      const glow = Math.max(0, 1 - Math.hypot((x - sunX) * 0.7, y - sunY) / 95) * 1.7;
      const level = Math.min((y / 178) * (colors.length - 1) + glow, colors.length - 1.01);
      const step = Math.floor(level) + (level % 1 > dither(x, y) ? 1 : 0);
      pixels.dot(x, y, colors[step] ?? 0xfde3a8);
    }
  }
  for (let i = 0; i < 70; i++) {
    const x = Math.floor(scatter(i) * pixels.width);
    pixels.dot(x, Math.floor(scatter(i + 99) * 62), i % 5 ? 0xb9aee6 : 0xffffff);
  }
  for (let y = -14; y <= 14; y += FINE) {
    const half = Math.sqrt(14.5 ** 2 - y * y);
    for (let x = Math.ceil(-half); x <= half; x += FINE) pixels.dot(sunX + x, sunY + y, y < -3 ? 0xfff6d2 : 0xffe9a6);
  }
  for (let i = 0; i < 15; i++) {
    const centerX = scatter(i + 300) * pixels.width;
    const centerY = 46 + scatter(i + 340) * 74;
    const half = 24 + scatter(i + 380) * 46;
    for (let x = -half; x < half; x += FINE) {
      const thickness = (1 - (x / half) ** 2) * (1.5 + noise((x + i * 90) / 9) * 5);
      for (let y = 0; y < thickness; y += FINE) {
        const lit = y > thickness - 2;
        pixels.dot(centerX + x, centerY + y, lit ? 0xffc79a : mix(0xb45f92, 0xe88a85, centerY / 120));
      }
    }
  }
}

export interface MountainStyle {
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

export function drawMountains(pixels: Pixels, style: MountainStyle): void {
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
  for (let x = 0; x < pixels.width; x += FINE) {
    let top = Infinity;
    let peak = peaks[0]!;
    for (const candidate of peaks) {
      const away = x - candidate.x;
      const y = candidate.y + Math.abs(away) * (away < 0 ? candidate.left : candidate.right);
      if (y < top) [top, peak] = [y, candidate];
    }
    top += (noise(x / 9 + seed) - 0.5) * 15 + (scatter(x + seed) - 0.5) * 1.6;
    const snowDepth = 10 + noise(x / 5 + seed * 3) * 34 - (top - peak.y) * 0.22;
    for (let y = snap(top); y < pixels.height; y += FINE) {
      const depth = y - top;
      const spine = peak.x + (noise(y / 11 + peak.x) - 0.5) * 26 + depth * 0.18;
      const lit = x < spine;
      const fold = noise((x + depth * (lit ? 0.7 : -0.7)) / 8 + peak.x);
      let color: Color;
      if (depth < snowDepth && fold > 0.28) color = lit !== fold > 0.68 ? snow[0] : snow[1];
      else color = fold > 0.62 ? rock[lit ? 1 : 2] : rock[lit ? 0 : 1];
      const haze = (y - 118) / 70;
      pixels.dot(x, y, haze > dither(x, y) ? style.haze : color);
    }
  }
}

function drawHills(pixels: Pixels, surface: (x: number) => number): void {
  for (let x = 0; x < pixels.width; x += FINE) {
    const top = snap(surface(x));
    const snow = 3 + noise(x / 7) * 9;
    for (let y = top; y < pixels.height; y += FINE) {
      const depth = y - top;
      const patch = noise((x + depth * 1.4) / 12 + 40);
      if (depth < snow) pixels.dot(x, y, depth < snow * 0.5 ? 0xe9dcf3 : 0xb4a6dc);
      else pixels.dot(x, y, patch > 0.6 ? 0x4b437f : patch > 0.42 ? 0x3d3670 : 0x332d62);
    }
  }
}

function drawCastleHills(pixels: Pixels): void {
  const castleX = pixels.width - 330;
  const surface = (x: number) =>
    152 - 9 * Math.sin(x / 47) - noise(x / 14) * 9 - 22 * Math.exp(-(((x - castleX - 48) / 62) ** 2));
  drawHills(pixels, surface);
  for (let i = 0; i < 9; i++) {
    const x = Math.floor(60 + scatter(i + 640) * (castleX - 120));
    const y = Math.floor(surface(x)) + 4;
    pixels.rect(x - 4, y - 3, 9, 6, 0x2b2550);
    pixels.rect(x - 5, y - 6, 11, 3, 0xe9dcf3);
    pixels.rect(x - 3, y - 7, 7, 1, 0xe9dcf3);
    pixels.rect(x - 2, y - 1, 2, 2, 0xffd36a);
    pixels.rect(x + 2, y - 1, 1, 2, 0xffd36a);
  }
  drawCastle(pixels, castleX, surface(castleX + 48) + 8, 1);
}

/** Draws a castle about 96 pixels wide at size 1, with its walls standing on the base line. */
export function drawCastle(pixels: Pixels, x: number, base: number, size: number): void {
  const stone = { lit: 0x8c80b8, base: 0x625891, dark: 0x443c70, joint: 0x544a81 };
  const block = (left: number, height: number, width: number, seed: number) => {
    const x0 = Math.round(x + left * size);
    const w = Math.round(width * size);
    const top = Math.round(base - height * size);
    for (let row = top; row < base + 8 * size; row += FINE) {
      for (let column = 0; column < w; column += FINE) {
        const across = column / w;
        let color = across < 0.22 ? stone.lit : across > 0.68 ? stone.dark : stone.base;
        const brick = Math.floor((column + (Math.floor(row / 3) % 2) * 3) / 6) * 31 + Math.floor(row / 3) * 7;
        if (scatter(brick + seed) > 0.82 && row % 3) color = stone.joint;
        pixels.dot(x0 + column, row, color);
      }
    }
    for (let column = -1; column < w + 1; column += FINE) {
      const gap = Math.floor((column + 1) / 3) % 2 === 1;
      if (!gap) pixels.rect(x0 + column, top - 4, 1, 4, column < w * 0.3 ? stone.lit : stone.base);
      pixels.dot(x0 + column, top, stone.dark);
      if (!gap) pixels.dot(x0 + column, top - 5, 0xf3e8f5);
    }
    return { x0, w, top };
  };
  const roof = ({ x0, w, top }: { x0: number; w: number; top: number }, height: number) => {
    const tall = Math.round(height * size);
    const middle = x0 + w / 2;
    for (let row = 0; row < tall; row += FINE) {
      const half = (row / tall) * (w / 2 + 2);
      for (let column = -half; column < half; column += FINE) {
        const snowy = column < -half * 0.2 && noise(row / 3 + x0) > 0.52;
        const color = snowy ? 0xf3e8f5 : column < 0 ? 0xc04a5c : column > half * 0.5 ? 0x6d2747 : 0x943653;
        pixels.dot(middle + column, top - 3 - tall + row, color);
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
  for (let row = 0; row < 17 * size; row += FINE) {
    const half = Math.min(5 * size, Math.sqrt(Math.max(0, row * 10 * size)));
    for (let column = -half; column < half; column += FINE) {
      const bars = Math.round(column + half) % 3 === 0 || row % 4 === 0;
      pixels.dot(gateX + column, base - 14 * size + row, bars ? 0x3a2b45 : 0xe89a5a);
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

/** Tall pines just behind the path, which sway in the wind. */
const BIG_PINES: ForestStyle = {
  spacing: 0,
  minHeight: 0,
  extraHeight: 0,
  seed: 0,
  needles: [0x3c6470, 0x27475a, 0x1a3048],
  snow: [0xf6f8ff, 0xb0bce6],
  floor: 0x1a3048,
};

function drawForest(pixels: Pixels, style: ForestStyle): void {
  for (let i = -1; i * style.spacing < pixels.width + 20; i++) {
    const roll = (n: number) => scatter(i * 5 + n + style.seed);
    if (roll(3) < 0.14) continue;
    const x = (i + roll(0) * 0.8) * style.spacing;
    drawPine(pixels, x, GROUND_Y + 2, style.minHeight + roll(1) * style.extraHeight, i + style.seed, style);
  }
  for (let x = 0; x < pixels.width; x += FINE) {
    const top = GROUND_Y - 5 - noise(x / 13 + style.seed) * 9;
    pixels.rect(x, snap(top), 1, 2, style.snow[1]);
    pixels.rect(x, snap(top) + 2, 1, pixels.height, style.floor);
  }
}

function drawPine(
  pixels: Pixels,
  x: number,
  base: number,
  height: number,
  seed: number,
  style: ForestStyle,
  lean = 0,
): void {
  pixels.rect(x - 1, base - 9, 4, 9, 0x3a2838);
  pixels.rect(x - 1, base - 9, 1, 9, 0x6a4a48);
  const [lit, needle, dark] = style.needles;
  let y = 0;
  let tier = 0;
  while (y < height) {
    const tierHeight = 7 + tier * 1.3;
    const spread = 3 + (y / height) * height * 0.2 + tier * 0.4;
    for (let row = 0; row < tierHeight && y < height; row += FINE, y += FINE) {
      const half = 0.6 + (row / tierHeight) * spread + scatter(seed * 50 + y) * 1.6;
      const droop = (scatter(seed * 90 + y) - 0.5) * 1.5 + lean * (1 - y / height) ** 1.6;
      for (let column = -half; column <= half; column += FINE) {
        const side = column / half;
        const snowy = row < tierHeight * 0.55 && side < 0.45 && scatter(seed * 13 + tier * 7 + Math.round(column)) > 0.32;
        let color = side < -0.45 ? lit : side > 0.3 ? dark : needle;
        if (snowy) color = side < 0 ? style.snow[0] : style.snow[1];
        pixels.dot(x + column + droop, base - height + y, color);
      }
    }
    y -= 2;
    tier += 1;
    if (tierHeight <= 2) break;
    if (y >= height - 2) break;
  }
}

/** Snow over frozen earth, following the ground line. Feet rest three pixels below the top of the snow. */
function drawGround(pixels: Pixels, surface: (x: number) => number): void {
  for (let x = 0; x < pixels.width; x += FINE) {
    const top = snap(surface(x)) - 3;
    const slope = surface(x + 3) - surface(x - 3);
    const snow = 11 + noise(x / 15) * 8;
    for (let y = snap(noise(x / 9 + 7) * 3); top + y < pixels.height; y += FINE) {
      const row = top + y;
      let color: Color;
      if (y < snow) {
        const drift = noise(x / 20 + y / 5);
        const shaded = slope < -0.8;
        color = drift > 0.58 ? 0xcdd6f5 : shaded ? 0xdbe2fa : 0xebeffe;
        if (y < 5) color = shaded ? 0xeef1ff : 0xffffff;
        if (y > 5 && y < 9 && noise(x / 4 + 300) > 0.66) color = 0xb9c4ec;
        if (y > snow - 4) color = 0xa3aedd;
        if (y > snow - 2) color = 0x7f86bd;
        if (y < 8 && scatter(x * 3 + y * 71) > 0.985) color = 0xffffff;
      } else {
        const depth = y - snow;
        const layer = noise(x / 24 + row / 7 + 60);
        color = layer > 0.62 ? 0x6b567a : layer > 0.5 ? 0x5a4868 : layer > 0.36 ? 0x4c3c5b : 0x40324e;
        if (depth < 2) color = 0x2c2140;
        else if (scatter(x * 13 + row * 57) > 0.965) color = 0x7f6a8c;
      }
      pixels.dot(x, row, color);
    }
  }
  for (let i = 0; i < pixels.width / 11; i++) {
    const x = scatter(i + 800) * pixels.width;
    const size = 1.2 + scatter(i + 950) * 2.4;
    const y = surface(x) + 24 + scatter(i + 900) * 22;
    pixels.capsule([x, y], [x + size * 2, y], size, size * 0.8, ramp(0x7c688c), 0x2c2140);
  }
  // Roots hanging from the edge of the earth.
  for (let i = 0; i < pixels.width / 40; i++) {
    let x = scatter(i + 1200) * pixels.width;
    const start = surface(x) + 16;
    for (let y = 0; y < 4 + scatter(i + 1300) * 9; y += FINE) {
      x += scatter(i * 40 + y) - 0.5;
      pixels.dot(x, start + y, 0x8a6a5e);
    }
  }
}

/** How much wider a crag is at its foot than its ledge, on each side. */
const CRAG_SPREAD = 16;

/** A rock outcrop that carries a ledge. It is darker than the path, to show that the hero can walk past it. */
function drawCrag(pixels: Pixels, seed: number): void {
  const { width, height } = pixels;
  const center = width / 2;
  const ledgeHalf = center - CRAG_SPREAD;
  const edge = (y: number, side: number) => {
    const depth = y / height;
    const neck = y < 14 ? 1 - (y / 14) * 0.2 : 0.8 + (depth - 14 / height) * 0.55;
    const rough = (noise(y / 6 + seed * 30 + side * 11) - 0.5) * 11 * Math.min(1, y / 10);
    return Math.min(center, ledgeHalf * neck + rough);
  };
  for (let y = 2; y < height; y += FINE) {
    const left = center - edge(y, 0);
    const right = center + edge(y, 1);
    for (let x = snap(left); x < right; x += FINE) {
      const across = (x - left) / (right - left);
      const facet = noise((x + y * 0.55) / 11 + seed * 9) + (noise((x - y * 0.8) / 7 + seed * 5) - 0.5) * 0.5;
      let color = facet > 0.66 ? 0x7d6d98 : facet > 0.5 ? 0x62547e : facet > 0.36 ? 0x4c4068 : 0x3a3054;
      if (across < 0.12 && facet > 0.4) color = 0xa48fae;
      if (across > 0.82) color = facet > 0.5 ? 0x463a62 : 0x2f2648;
      if (Math.abs(noise((x * 0.7 + y) / 13 + seed * 3) - 0.5) < 0.018) color = 0x241c3a;
      // Snow lies on small shelves, each at its own height and tilt.
      const tilted = y + noise(x / 16 + seed * 6) * 26 + x * 0.12;
      const shelf = Math.floor(tilted / 23);
      const onShelf = tilted - shelf * 23;
      const cover = (noise(x / 7 + shelf * 37 + seed) - 0.52) * 22;
      if (y > 20 && onShelf < cover) color = onShelf < cover * 0.6 ? 0xe9edff : 0xa3aedd;
      if (x - left < 1 || right - x < 1.5) color = INK;
      pixels.dot(x, y, color);
    }
  }
  for (let x = Math.ceil(center - ledgeHalf) - 1; x < center + ledgeHalf + 1; x += FINE) {
    const fromEdge = Math.min(x - (center - ledgeHalf), center + ledgeHalf - x) + 1;
    const snow = Math.min(6 + noise(x / 6 + seed) * 7, 4 + fromEdge * 1.6);
    for (let y = 0; y < snow; y += FINE) {
      pixels.dot(x, y, y < 3 ? 0xffffff : y > snow - 2 ? 0x8f9ad0 : y > snow - 4 ? 0xb9c4ec : 0xe3e8ff);
    }
    if (x % 6 === 2 && scatter(x + seed * 31) > 0.35) {
      const icicle = Math.floor(2 + scatter(x + seed * 47) * 8);
      pixels.rect(x, Math.floor(snow), 1, icicle, 0xd9f0ff);
      pixels.rect(x + 1, Math.floor(snow), 1, Math.floor(icicle / 2), 0x93b4e0);
    }
  }
}

export function drawCabin(pixels: Pixels): void {
  const logs = ramp(0x7b4f3c);
  pixels.rect(9, 30, 66, 38, INK);
  for (let y = 31; y < 68; y += FINE) {
    const row = Math.floor((y - 31) % 6);
    const color = row === 0 ? logs.light : row === 5 ? mix(logs.dark, INK, 0.4) : row > 2 ? logs.dark : logs.base;
    for (let x = 10; x < 74; x += FINE) pixels.dot(x, y, scatter(x + Math.floor(y / 6) * 77) > 0.93 ? logs.dark : color);
  }
  pixels.rect(17, 42, 15, 26, INK);
  pixels.rect(18, 43, 13, 25, 0x4a2c30);
  pixels.rect(22, 43, 1, 25, 0x36202a);
  pixels.rect(27, 43, 1, 25, 0x36202a);
  pixels.dot(29, 56, 0xf7dc7a);
  pixels.rect(43, 40, 22, 16, INK);
  pixels.rect(44, 41, 20, 14, 0xffc964);
  pixels.rect(45, 42, 8, 5, 0xfff0b8);
  pixels.rect(53, 41, 2, 14, logs.dark);
  pixels.rect(44, 47, 20, 2, logs.dark);
  pixels.rect(42, 56, 24, 2, 0xf3f5ff);
  // Curtains, a flower box, a door wreath and a step.
  pixels.rect(44, 41, 3, 9, 0xc04a5c);
  pixels.rect(61, 41, 3, 9, 0xc04a5c);
  for (let x = 43; x < 65; x += 3) pixels.rect(x, 54, 2, 2, x % 2 ? 0xc04a5c : 0x4f8a4c);
  pixels.capsule([24.5, 50], [24.5, 50], 2.6, 2.6, ramp(0x4f8a4c), 0x2a1c2e);
  pixels.rect(24, 49, 2, 2, 0x4a2c30);
  pixels.rect(24, 52, 2, 1, 0xd8434f);
  pixels.rect(15, 65, 19, 3, 0x9a8aa6);
  // Snow piled against the wall.
  for (let x = 34; x < 43; x += FINE) pixels.rect(x, 62 + Math.abs(x - 38) * 0.6, 1, 6, 0xe3e8ff);
  pixels.rect(58, 5, 10, 22, INK);
  pixels.rect(59, 6, 8, 20, 0x75657f);
  pixels.rect(59, 6, 3, 20, 0x978aa2);
  pixels.rect(57, 3, 12, 3, 0xf3f5ff);
  for (let y = 10; y < 33; y += FINE) {
    const half = 8 + (y - 10) * 1.48;
    for (let x = 42 - half; x < 42 + half; x += FINE) {
      const depth = y - 10;
      const ripple = noise(x / 8) * 5;
      if (depth === 21 && Math.round(x) % 7 === 2) pixels.rect(x, y + 2, 1, 2 + (Math.round(x) % 3), 0xd9f0ff);
      pixels.dot(x, y, depth > 20 ? INK : depth > 15 + ripple * 0.6 ? 0xa3aedd : depth < 4 ? 0xffffff : 0xe3e8ff);
    }
  }
}

export function drawLantern(pixels: Pixels): void {
  const iron = ramp(0x4a4660);
  pixels.rect(3, 4, 4, 44, INK);
  pixels.rect(4, 5, 2, 43, iron.base);
  pixels.rect(4, 5, 1, 43, iron.light);
  pixels.rect(3, 3, 10, 3, INK);
  pixels.rect(4, 4, 8, 1, iron.light);
  pixels.rect(3, 1, 10, 2, 0xffffff);
  pixels.rect(7, 7, 8, 12, INK);
  pixels.rect(8, 9, 6, 8, 0xffc04a);
  pixels.rect(9, 10, 4, 6, 0xffe79a);
  pixels.rect(10, 11, 2, 4, 0xffffff);
  pixels.rect(8, 8, 6, 1, iron.light);
  pixels.rect(2, 44, 6, 4, INK);
  pixels.rect(3, 45, 4, 3, iron.dark);
}

/** A wayside shrine with a candle, as found on Alpine paths. */
function drawShrine(pixels: Pixels): void {
  const wood = ramp(0x7a5646);
  pixels.rect(8, 28, 6, 18, INK);
  pixels.rect(9, 28, 4, 18, wood.base);
  pixels.rect(9, 28, 1, 18, wood.light);
  pixels.rect(3, 11, 16, 19, INK);
  pixels.rect(4, 12, 14, 17, wood.base);
  pixels.rect(4, 12, 1, 17, wood.light);
  pixels.rect(6, 14, 10, 13, 0x2a1c2e);
  pixels.rect(10, 20, 2, 6, 0xf3e8d0);
  pixels.rect(10, 17, 2, 3, 0xffb040);
  pixels.dot(10, 18, 0xfff6d2);
  pixels.rect(7, 25, 2, 2, 0xc04a5c);
  pixels.rect(13, 25, 2, 2, 0x5b86c8);
  for (let y = 0; y < 11; y += FINE) {
    pixels.rect(10 - y, y + 1, 2 + y * 2, 1, y > 8 ? INK : y > 6 ? 0xa3aedd : 0xffffff);
  }
}

export function drawBarrels(pixels: Pixels): void {
  const wood = ramp(0x8a5a3c);
  const crate = ramp(0x9a7148);
  pixels.rect(16, 13, 18, 19, INK);
  pixels.rect(17, 14, 16, 18, crate.base);
  for (let i = 0; i < 16; i++) {
    pixels.set(17 + i, 15 + i, crate.dark);
    pixels.set(17 + i, 16 + i, crate.light);
  }
  for (const [x, y, w, h] of [[17, 14, 16, 2], [17, 29, 16, 3], [17, 14, 2, 18], [31, 14, 2, 18]] as const) {
    pixels.rect(x, y, w, h, crate.light);
  }
  pixels.rect(16, 11, 18, 3, 0xffffff);
  for (let y = 9; y < 32; y += FINE) {
    const half = 7 + Math.sin(((y - 9) / 23) * Math.PI) * 2;
    for (let x = -half; x <= half; x += FINE) {
      const side = x / half;
      const hoop = (y >= 13 && y < 15) || (y >= 27 && y < 29);
      const colors = hoop ? ramp(0x6b6880) : wood;
      const stave = Math.round(x) % 4 === 0;
      const lit = side < -0.5 ? colors.light : side > 0.45 ? colors.deep : stave ? colors.dark : colors.base;
      pixels.dot(9 + x, y, Math.abs(side) > 0.92 || y === 9 ? INK : lit);
    }
  }
  pixels.rect(3, 6, 13, 3, 0xffffff);
  pixels.rect(2, 8, 15, 1, 0xa3aedd);
}

function drawWoodpile(pixels: Pixels): void {
  const bark = ramp(0x9a6c4a);
  for (let row = 0; row < 3; row += FINE) {
    for (let i = 0; i < 5 - row; i++) {
      const x = 5 + i * 7.4 + row * 3.7;
      const y = 20 - row * 6;
      pixels.capsule([x, y], [x, y], 3, 3, bark);
      pixels.capsule([x, y], [x, y], 1.4, 1.4, ramp(0xd9a56e), bark.dark);
    }
  }
  for (let x = 8; x < 31; x += FINE) pixels.rect(x, 2 + noise(x / 4) * 3, 1, 3, x % 5 ? 0xffffff : 0xb9c4ec);
}

function drawSled(pixels: Pixels): void {
  const wood = ramp(0xa8543f);
  pixels.capsule([4, 17], [34, 17], 0.8, 0.8, ramp(0x8c90a8));
  pixels.capsule([34, 17], [39, 11], 0.8, 0.8, ramp(0x8c90a8));
  for (const x of [9, 20, 30]) pixels.capsule([x, 10], [x, 16], 0.8, 0.8, wood);
  pixels.capsule([4, 9], [35, 9], 1.3, 1.3, wood);
  pixels.capsule([10, 5], [16, 5], 2.8, 2.8, ramp(0xc9b48a));
  pixels.capsule([22, 5], [27, 5], 2.6, 2.6, ramp(0x6f8a6a));
  pixels.rect(12, 2, 1, 6, 0x7a5a40);
}

function drawStump(pixels: Pixels): void {
  const bark = ramp(0x6d4a42);
  for (let y = 5; y < 18; y += FINE) {
    const half = 7 + Math.max(0, y - 11) * 0.7;
    for (let x = -half; x <= half; x += FINE) {
      const groove = noise(x / 1.7 + 80) > 0.56;
      const color = x < -half * 0.4 ? bark.light : x > half * 0.4 ? bark.deep : bark.base;
      pixels.dot(12 + x, y, Math.abs(x) > half - 1 ? INK : groove ? bark.dark : color);
    }
  }
  pixels.capsule([7, 4.5], [17, 4.5], 2, 2, ramp(0xd2a274));
  pixels.rect(9, 4, 6, 1, 0x9a6c4a);
  pixels.rect(5, 2, 8, 2, 0xffffff);
}

function drawGrass(pixels: Pixels, seed: number): void {
  for (let i = 0; i < 6; i++) {
    const height = 4 + scatter(i + seed * 9) * 6;
    const bend = (scatter(i + seed * 9 + 40) - 0.4) * 5;
    for (let y = 0; y < height; y += FINE) {
      const tip = y > height * 0.6;
      pixels.set(2 + i * 1.5 + bend * (y / height) ** 2, 11 - y, tip ? 0xd8b57c : i % 2 ? 0x8f7358 : 0x6d5648);
    }
  }
}

/** A snowy pine bough that hangs in from above the screen. */
function drawBough(pixels: Pixels, seed: number): void {
  const { width } = pixels;
  for (const [start, length, slope] of [[10, 86, 0.2], [0, 70, 0.42], [34, 60, 0.05]] as const) {
    for (let i = 0; i < length; i++) {
      const x = start + i;
      const y = 2 + i * slope + Math.sin(i / 13 + seed * 2) * 2;
      const needles = 5 + Math.sin(Math.min(1, i / 16) * (Math.PI / 2)) * (1 - i / length) * 12;
      for (let n = 0; n < needles; n++) {
        const gap = scatter(i * 3 + Math.floor(n / 3) * 11 + seed * 90) > 0.86 && n > needles * 0.5;
        if (!gap && x + n * 0.45 < width) pixels.set(x + n * 0.45, y + n, n < 3 ? 0x35586a : n < 7 ? 0x223c50 : 0x152638);
      }
      const snow = noise(i / 9 + seed * 20 + start) * 5 - 1;
      for (let n = 0; n < snow; n++) pixels.set(x, y - n, n > snow - 2 ? 0xe3e8ff : 0x9fabdc);
    }
  }
}

function drawBush(pixels: Pixels, seed: number): void {
  for (let x = 0; x < pixels.width; x += FINE) {
    const dome = Math.sin((x / pixels.width) * Math.PI);
    const top = 24 - dome * 13 - noise(x / 5 + seed * 25) * 8 * dome;
    for (let y = snap(top); y < 26; y += FINE) {
      const snowy = y - top < 2 + noise(x / 4 + seed) * 4;
      pixels.dot(x, y, snowy ? (y - top < 1.5 ? 0x7f8cc4 : 0x5a659c) : scatter(x * 7 + y) > 0.8 ? 0x1f2f49 : 0x101a30);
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
  for (let x = 1; x < 33; x += FINE) {
    const top = 19 - height * Math.sqrt(Math.max(0, 1 - ((x - 17) / 16) ** 2)) - noise(x / 5 + seed * 40) * 4 + 2;
    for (let y = Math.max(0, snap(top)); y < 20; y += FINE) {
      const depth = y - top;
      const facet = noise((x - y * 0.6) / 6 + seed * 11);
      const stone = facet > 0.58 ? 0x4f4263 : x < 14 ? 0x8f7ea2 : 0x6e5d83;
      pixels.dot(x, y, depth < 1 ? INK : depth < 4 && facet < 0.62 ? 0xf3f5ff : stone);
    }
  }
}
