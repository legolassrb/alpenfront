import type * as Phaser from "phaser";
import { MAX_SCREEN_WIDTH, SCREEN_HEIGHT } from "../config";
import { GROUND_Y, groundAt, type Stage } from "../sim/stage";
import { addMountains, addSky, NIGHT_PEAKS } from "./castleNight";
import { addImage, FINE, INK, mix, noise, Pixels, ramp, scatter, type Color, type Ramp } from "./pixels";
import { addPicture, layerLevel } from "./scenery";
import { brick, darker, drawBanner, drawInnerWall, drawNightWindow, drawPaneling, stone, type Stone } from "./stonework";

/** Moves the parts of a backdrop. Time is in milliseconds. */
export type Animate = (time: number) => void;

const layerWidth = (stage: Stage, scroll: number) => Math.ceil(MAX_SCREEN_WIDTH + stage.width * scroll);

/**
 * Adds an indoor wall. Where the way climbs, the same wall is stacked storey upon storey,
 * so that there is always some behind the fight.
 */
function addWall(scene: Phaser.Scene, key: string, stage: Stage, scroll: number, draw: (pixels: Pixels) => void): void {
  for (let storey = 0; storey < storeys(stage, scroll); storey++) {
    addPicture(scene, key, 0, -storey * SCREEN_HEIGHT, layerWidth(stage, scroll), SCREEN_HEIGHT, draw, scroll, 0, scroll);
  }
}

function storeys(stage: Stage, scroll: number): number {
  const climb = GROUND_Y - Math.min(...stage.ground.map(({ y }) => y));
  return 1 + Math.ceil(Math.max(0, climb - 20) * scroll / SCREEN_HEIGHT);
}

/** Colors the drawn pixels of a disc, where there is a color, given its offset from the middle and its distance as a share of the radius. */
function disc(pixels: Pixels, x: number, y: number, radius: number, colorAt: (dx: number, dy: number, out: number) => Color | undefined): void {
  for (let dy = -radius; dy <= radius; dy += FINE) {
    for (let dx = -radius; dx <= radius; dx += FINE) {
      const out = Math.hypot(dx, dy) / radius;
      const color = out <= 1 ? colorAt(dx, dy, out) : undefined;
      if (color !== undefined) pixels.dot(x + dx, y + dy, color);
    }
  }
}

// The cellars

const CASK_WOOD = ramp(0x744a3a);

/** The round front of a cask: boards, iron hoops and a tap. */
function drawCaskFront(pixels: Pixels, x: number, y: number, radius: number, gloom: number): void {
  const dim = (color: Color) => mix(color, 0x150f26, gloom);
  disc(pixels, x, y, radius, (dx, dy, out) => {
    if (out > 0.96) return INK;
    if (out > 0.84) return dim(dy < -radius * 0.3 ? 0x8a8aa4 : 0x565873);
    if (Math.abs(dy - radius * 0.1) < radius * 0.09) return dim(CASK_WOOD.deep);
    const board = Math.floor((dx + radius) / (radius / 3.4));
    const seam = (dx + radius) % (radius / 3.4) < 0.8;
    const grain = noise(dy / 5 + board * 21) > 0.62;
    return dim(seam ? CASK_WOOD.deep : dy < -radius * 0.45 ? CASK_WOOD.light : grain ? CASK_WOOD.dark : CASK_WOOD.base);
  });
  pixels.capsule([x, y + radius * 0.52], [x, y + radius * 0.68], 1.6, 1.2, ramp(dim(0xc9923e)));
}

/** Low vaults with a great cask in every bay. */
export function addCellars(scene: Phaser.Scene, stage: Stage): void {
  const wall = stone(0x57424e);
  const scroll = 0.7;
  const width = layerWidth(stage, scroll);
  const bay = 132;
  addWall(scene, "cellars-wall", stage, scroll, (pixels) => {
    drawInnerWall(pixels, wall);
    const shadow = darker(darker(wall));
    for (let i = 0; i * bay < width; i++) {
      const middle = 66 + i * bay;
      for (let y = 34; y < 196; y += FINE) {
        const half = y < 84 ? Math.sqrt(Math.max(0, 50 ** 2 - (84 - y) ** 2)) : 50;
        const rim = y < 84 ? Math.sqrt(Math.max(0, 57 ** 2 - (84 - y) ** 2)) : 57;
        for (let x = -rim; x <= rim; x += FINE) {
          const inside = Math.abs(x) < half;
          const stoneRow = Math.floor((y < 84 ? (Math.atan2(84 - y, x) * 57) / 9 : y / 9) + 40) % 2;
          pixels.dot(middle + x, y, inside ? brick(x + 90, y, shadow, i) : stoneRow ? wall.light : wall.base);
        }
      }
      drawCaskFront(pixels, middle, 140, 40, 0.3);
      if (i % 2) drawCaskFront(pixels, middle, 74, 24, 0.42);
      else drawCobweb(pixels, middle - 44, 58);
    }
  });
  const columns = 0.88;
  for (let x = 30; x < MAX_SCREEN_WIDTH + stage.width * columns; x += 260) {
    for (let storey = 0; storey < storeys(stage, columns); storey++) {
      const top = -storey * SCREEN_HEIGHT;
      addPicture(scene, "cellars-column", x, top, 120, SCREEN_HEIGHT, (p) => drawVaultColumn(p, stone(0x6c5462)), columns, 0, columns);
    }
  }
}

/** A brick column that spreads into the vault above it. */
function drawVaultColumn(pixels: Pixels, wall: Stone): void {
  const shaded = darker(wall);
  for (let y = 0; y < pixels.height; y += FINE) {
    const half = 12 + Math.max(0, 1 - y / 62) ** 2 * 48;
    for (let x = -half; x <= half; x += FINE) {
      const edge = Math.abs(x) > half - 0.9;
      pixels.dot(60 + x, y, edge ? INK : brick(x + 200, y, x > half * 0.3 || y < 20 ? shaded : wall, 7));
    }
  }
}

function drawCobweb(pixels: Pixels, x: number, y: number): void {
  for (const [dx, dy] of [[26, 2], [22, 13], [13, 21], [2, 25]] as const) pixels.line([x, y], [x + dx, y + dy], 0.5, 0x8a7a94);
  for (const share of [0.35, 0.62, 0.88]) {
    const at = ([dx, dy]: readonly [number, number]) => [x + dx * share, y + dy * share] as const;
    const spokes = [[26, 2], [22, 13], [13, 21], [2, 25]] as const;
    for (let i = 0; i < 3; i++) pixels.line(at(spokes[i]!), at(spokes[i + 1]!), 0.5, 0x7a6a86);
  }
}

/** Three small casks in a pile. */
export function drawCasks(pixels: Pixels): void {
  drawCaskFront(pixels, 14, 31, 13, 0);
  drawCaskFront(pixels, 40, 31, 13, 0.1);
  drawCaskFront(pixels, 27, 11, 11, 0.05);
}

// The armory

/** A wall of racked weapons, with a forge glowing between the racks. */
export function addArmory(scene: Phaser.Scene, stage: Stage): Animate {
  const wall = stone(0x474a62);
  const scroll = 0.7;
  const width = layerWidth(stage, scroll);
  const bay = 240;
  const forges: number[] = [];
  for (let x = 176; x < width; x += bay) forges.push(x);
  addWall(scene, "armory-wall", stage, scroll, (pixels) => {
    drawInnerWall(pixels, wall);
    for (let y = 0; y < 3; y++) pixels.rect(0, 20 + y * 2, width, 2, [0x6a4a44, 0x553838, 0x2a1c2e][y]!);
    for (let i = 0; i * bay < width; i++) {
      const left = 14 + i * bay;
      drawWallRack(pixels, left, 44, i);
      drawBanner(pixels, left + 112, 34, 54);
      drawForge(pixels, left + 162, 64);
    }
  });
  const glows = scene.add.graphics().setScrollFactor(scroll);
  return (time) => {
    glows.clear();
    forges.forEach((x, i) => {
      const heat = 0.5 + 0.5 * Math.sin(time / 170 + i * 3) * Math.sin(time / 71 + i);
      for (const [radius, strength] of [[34, 0.07], [23, 0.1], [12, 0.18]] as const) {
        glows.fillStyle(0xff8a3c, strength * (0.7 + heat * 0.5)).fillCircle(x + 26, 148, radius);
      }
      // Sparks climb the chimney.
      for (let spark = 0; spark < 4; spark++) {
        const age = (time / 1100 + spark / 4 + i * 0.3) % 1;
        glows.fillStyle(0xffd36a, 1 - age).fillRect(x + 26 + Math.sin(age * 9 + spark * 2) * 6, 146 - age * 54, 1, 1);
      }
    });
  };
}

/** Halberds, swords and shields hanging on a board. */
function drawWallRack(pixels: Pixels, x: number, y: number, seed: number): void {
  const wood = ramp(0x4e3638);
  const steel = ramp(0x737d96);
  pixels.rect(x, y, 96, 108, INK);
  pixels.rect(x + 1, y + 1, 94, 106, wood.dark);
  for (const row of [16, 86]) pixels.rect(x + 1, y + row, 94, 5, wood.base);
  for (let i = 0; i < 8; i++) {
    const left = x + 8 + i * 11.4;
    if ((i + seed) % 4 === 3) continue;
    pixels.capsule([left, y + 14], [left, y + 98], 0.8, 0.8, wood);
    if ((i + seed) % 2) {
      pixels.capsule([left, y + 4], [left, y + 14], 0.4, 1.6, steel);
      pixels.capsule([left + 1, y + 16], [left + 5, y + 18], 3, 1.6, steel);
    } else {
      pixels.capsule([left, y + 6], [left, y + 62], 0.8, 1.7, steel);
      pixels.capsule([left - 4, y + 64], [left + 4, y + 64], 1, 1, ramp(0xa07838));
    }
  }
  for (const [dx, color] of [[26, 0x2f6a72], [68, 0x7a3246]] as const) {
    pixels.capsule([x + dx, y + 48], [x + dx, y + 48], 12, 12, ramp(color));
    pixels.capsule([x + dx, y + 48], [x + dx, y + 48], 3, 3, ramp(0xa07838));
  }
}

function drawForge(pixels: Pixels, x: number, y: number): void {
  const wall = stone(0x5d5260);
  for (let row = 0; row < 130; row += FINE) {
    const half = row < 50 ? 14 + row * 0.24 : 30;
    for (let column = -half; column <= half; column += FINE) {
      const up = 96 - row;
      const mouth = up > -8 && up < 26 && Math.abs(column) < 19 - Math.max(0, up - 14) * 0.9;
      const ember = noise(column / 3 + 40) * 8 - 6;
      const fire = up < ember + 4 ? 0xffd36a : up < ember + 9 ? 0xe8662e : 0x2a1420;
      pixels.dot(x + 26 + column, y + row, mouth ? fire : Math.abs(column) > half - 1 ? INK : brick(column + 60, row, wall, 3));
    }
  }
}

/** A field gun on wooden wheels, pointing left toward intruders. */
export function drawCannon(pixels: Pixels): void {
  const iron = ramp(0x5a6078);
  const wood = ramp(0x7a5646);
  pixels.capsule([28, 22], [54, 30], 2.4, 1.6, wood);
  pixels.capsule([38, 14], [8, 11], 5, 3.4, iron);
  pixels.capsule([7, 11], [7, 11], 4, 4, iron);
  pixels.capsule([4.5, 11], [4.5, 11], 1.6, 1.6, ramp(0x1a1430));
  for (const x of [16, 28]) pixels.rect(x, 7, 2, 10, 0xc9923e);
  disc(pixels, 32, 22, 11, (dx, dy, out) => {
    if (out > 0.92) return INK;
    if (out > 0.72) return dy < 0 ? wood.light : wood.dark;
    const spoke = Math.abs(((Math.atan2(dy, dx) / Math.PI) * 4 + 8) % 1 - 0.5) > 0.32;
    return out < 0.24 ? 0xc9923e : spoke ? wood.base : INK;
  });
  disc(pixels, 51, 29, 4, (dx, dy) => (dx + dy < -2 ? iron.light : iron.dark));
}

export function drawWeaponRack(pixels: Pixels): void {
  const wood = ramp(0x7a5646);
  const steel = ramp(0x93a0b5);
  for (const x of [5, 41]) pixels.capsule([x, 14], [x, 44], 1.6, 1.8, wood);
  for (let x = 10; x < 40; x += 6) {
    pixels.capsule([x, 8], [x + 1, 40], 0.9, 1.4, x % 12 === 10 ? steel : wood);
    pixels.capsule([x, 1], [x, 8], 0.4, 1.5, steel);
  }
  for (const y of [18, 34]) pixels.capsule([4, y], [42, y], 1.6, 1.6, wood);
}

// The library

const COVERS: Color[] = [0x7a3246, 0x2f5a72, 0x4a6a48, 0x8a6a3c, 0x5a4478, 0x8a4a34, 0x3c4a6a];

/** Fills a shelf with books of different heights, some leaning and some missing. */
function drawBookRow(pixels: Pixels, left: number, base: number, width: number, tall: number, seed: number, gloom: number): void {
  let x = left;
  for (let i = 0; x < left + width - 2; i++) {
    const roll = scatter(seed * 53 + i * 7);
    const thick = 2 + Math.floor(roll * 3) * 0.75;
    if (roll > 0.93) {
      x += 5;
      continue;
    }
    const height = tall * (0.68 + scatter(seed * 31 + i) * 0.3);
    const cover = mix(COVERS[Math.floor(scatter(seed + i * 19) * COVERS.length)]!, 0x1c1434, gloom);
    const wide = Math.min(thick, left + width - x);
    pixels.rect(x, base - height, wide, height, cover);
    pixels.rect(x, base - height, 0.5, height, mix(cover, 0xffe2b0, 0.25));
    pixels.rect(x + wide - 0.5, base - height, 0.5, height, mix(cover, 0x120d2a, 0.5));
    if (roll > 0.4) pixels.rect(x + 0.5, base - height + 2, wide - 1, 1, mix(0xd2a557, 0x1c1434, gloom));
    x += thick;
  }
}

/** Shelves up to the ceiling, broken by tall windows, with ladders that roll along them. */
export function addLibrary(scene: Phaser.Scene, stage: Stage): Animate {
  const scroll = 0.7;
  const width = layerWidth(stage, scroll);
  const bay = 176;
  addPicture(scene, "library-wall", 0, 0, width, SCREEN_HEIGHT, (pixels) => {
    const wood = ramp(0x54393c);
    drawInnerWall(pixels, stone(0x4c4060));
    for (let i = 0; i * bay < width; i++) {
      const left = 6 + i * bay;
      pixels.rect(left, 10, 118, 164, INK);
      pixels.rect(left + 2, 12, 114, 160, mix(wood.deep, 0x120d2a, 0.35));
      for (let row = 0; row < 7; row++) {
        const base = 32 + row * 23;
        for (const side of [0, 58]) drawBookRow(pixels, left + 5 + side, base, 50, 18, i * 40 + row * 3 + side, 0.36);
        pixels.rect(left + 2, base, 114, 3, wood.base);
        pixels.rect(left + 2, base, 114, 1, wood.light);
      }
      for (const x of [0, 57, 114]) pixels.rect(left + x, 10, 4, 164, wood.base);
      pixels.rect(left - 3, 6, 124, 5, wood.light);
      drawNightWindow(pixels, left + 146, 40);
      drawNightWindow(pixels, left + 146, 88);
    }
    drawPaneling(pixels, 172);
  }, scroll);
  const ladders = Array.from({ length: Math.ceil(width / 420) }, (_, i) => {
    if (!scene.textures.exists("library-steps")) {
      const pixels = new Pixels(20, 160);
      const wood = ramp(0x8a6040);
      for (const x of [4, 15]) pixels.capsule([x, 2], [x, 157], 1.1, 1.1, wood);
      for (let y = 10; y < 154; y += 11) pixels.capsule([4, y], [15, y], 0.8, 0.8, wood);
      pixels.addTo(scene.textures, "library-steps");
    }
    return addImage(scene, 60 + i * 420, 14, "library-steps").setOrigin(0).setScrollFactor(scroll, 1);
  });
  // Dust hangs in the light from the windows.
  const dust = scene.add.graphics().setScrollFactor(scroll, 1);
  return (time) => {
    ladders.forEach((ladder, i) => ladder.setX(60 + i * 420 + Math.sin(time / 4200 + i * 2) * 34));
    dust.clear();
    for (let i = 0; i < width / 9; i++) {
      const x = scatter(i + 11) * width + Math.sin(time / 2300 + i) * 6;
      const y = 30 + ((scatter(i + 77) * 150 + time / 260) % 150);
      dust.fillStyle(0xffe2b0, 0.18 + 0.16 * Math.sin(time / 700 + i * 5)).fillRect(x, y, 0.75, 0.75);
    }
  };
}

/** A free-standing bookcase, strong enough to fight on. */
export function drawBookcase(pixels: Pixels): void {
  const { width, height } = pixels;
  const wood = ramp(0x7d5240);
  pixels.rect(3, 4, width - 6, height - 4, INK);
  pixels.rect(5, 8, width - 10, height - 8, 0x241830);
  for (let base = 30, row = 0; base < height; base += 22, row++) {
    drawBookRow(pixels, 9, base, width - 18, 17, row + Math.round(width), 0.1);
    pixels.rect(5, base, width - 10, 3, wood.base);
    pixels.rect(5, base, width - 10, 1, wood.light);
  }
  for (const x of [4, width - 9]) {
    pixels.rect(x, 6, 5, height, wood.dark);
    pixels.rect(x, 6, 1, height, wood.light);
  }
  pixels.rect(0, 2, width, 9, INK);
  pixels.rect(1, 3, width - 2, 7, wood.base);
  pixels.rect(1, 3, width - 2, 2, wood.shine);
}

export function drawGlobe(pixels: Pixels): void {
  const gold = ramp(0xc9923e);
  pixels.capsule([16, 30], [16, 40], 1.2, 1.6, gold);
  pixels.capsule([8, 41], [24, 41], 1.6, 1.6, gold);
  disc(pixels, 16, 16, 12, (dx, dy, out) => {
    if (out > 0.95) return INK;
    const land = noise(dx / 5 + 20 + noise(dy / 4) * 3) > 0.54;
    const color: Color = land ? 0xb99a58 : 0x3f7894;
    return dx + dy < -7 ? mix(color, 0xffffff, 0.3) : dx + dy > 7 ? mix(color, 0x1a1238, 0.4) : color;
  });
  for (let angle = -1.9; angle < 1.7; angle += 0.04) {
    pixels.dot(16 + Math.cos(angle) * 14, 16 + Math.sin(angle) * 14, gold.light);
  }
}

export function drawDesk(pixels: Pixels): void {
  const wood = ramp(0x7a4a3c);
  pixels.rect(2, 14, 58, 5, INK);
  pixels.rect(3, 15, 56, 3, wood.light);
  for (const x of [5, 42]) {
    pixels.rect(x, 19, 15, 15, INK);
    pixels.rect(x + 1, 19, 13, 14, wood.base);
    pixels.rect(x + 2, 25, 11, 1, wood.deep);
    pixels.rect(x + 6, 22, 3, 1, 0xe9b84c);
  }
  // An open map, books, an inkwell and a quill.
  pixels.rect(10, 12, 22, 2, 0xe3c890);
  pixels.rect(38, 11, 12, 3, 0x7a3246);
  pixels.rect(39, 8, 10, 3, 0x2f5a72);
  pixels.rect(53, 10, 4, 4, INK);
  pixels.line([55, 10], [58, 1], 0.8, 0xf3e8d0);
}

export function drawBooks(pixels: Pixels): void {
  [0x7a3246, 0x2f5a72, 0x8a6a3c, 0x4a6a48].forEach((color, i) => {
    const left = 2 + scatter(i + 4) * 5;
    pixels.rect(left, 13 - i * 4, 18, 4, INK);
    pixels.rect(left + 0.5, 13.5 - i * 4, 17, 3, color);
    pixels.rect(left + 15, 14 - i * 4, 2, 2, 0xf3e8d0);
  });
}

// The ramparts

/** The top of the outer wall, high above the clouds. */
export function addRamparts(scene: Phaser.Scene, stage: Stage): Animate {
  addSky(scene, "ramparts-sky", [0x0a1230, 0x10204a, 0x1a3468, 0x2c5284, 0x4f7ba0, 0x86a8bc], 0xf4f8ff);
  addMountains(scene, "ramparts-peaks", stage, 0.08, {
    ...NIGHT_PEAKS,
    seed: 73,
    top: 92,
    rock: [0x46608e, 0x2c4270, 0x243862],
    snow: [0xcfe0f6, 0x86a2cc],
    haze: 0x5a7ea6,
  });
  addClouds(scene, "ramparts-clouds", stage, 0.16, 150, [0xb4cbdc, 0x86a4c0, 0x6584a8]);
  addRoofs(scene, stage, 0.4);
  addClouds(scene, "ramparts-mist", stage, 0.55, 186, [0x9ab4cc, 0x7694b6, 0x5a789e]);

  // The parapet follows the walkway.
  const lowest = Math.max(...stage.ground.map(({ y }) => y));
  addPicture(scene, "ramparts-parapet", 0, 0, stage.width, Math.ceil(lowest) + 4, (pixels) => {
    const wall = darker(stone(0x545b84));
    for (let x = 0; x < pixels.width; x += FINE) {
      const isMerlon = Math.floor(x / 17) % 2 === 0;
      const base = groundAt(stage, x);
      const top = Math.round(base - (isMerlon ? 38 : 22));
      for (let y = top; y < base + 2; y += FINE) {
        pixels.dot(x, y, y < top + 3 ? 0xe3ecfb : isMerlon && x % 17 < 1 ? INK : brick(x, y, wall, 12));
      }
    }
  });
  const flags = scene.add.graphics();
  const poles = Array.from({ length: 7 }, (_, i) => 190 + i * 300).filter((x) => x < stage.width);
  return (time) => {
    flags.clear();
    for (const x of poles) {
      const base = groundAt(stage, x) - 36;
      flags.fillStyle(INK).fillRect(x - 1, base - 58, 2.5, 60).fillStyle(0xc9923e).fillCircle(x + 0.25, base - 59, 2);
      for (let i = 0; i < 34; i++) {
        const lift = Math.sin(i / 5 - time / 95 + x) * i * 0.11;
        const shade = Math.cos(i / 5 - time / 95 + x) > 0 ? 0x2b8088 : 0x1b5a62;
        flags.fillStyle(shade).fillRect(x - 2 - i, base - 55 + lift + i * 0.12, 1.2, 17 - i * 0.14);
        flags.fillStyle(0xe9b84c).fillRect(x - 2 - i, base - 55 + lift + i * 0.12, 1.2, 1);
      }
    }
  };
}

function addClouds(scene: Phaser.Scene, key: string, stage: Stage, scroll: number, top: number, colors: [Color, Color, Color]): void {
  addPicture(scene, key, 0, 0, layerWidth(stage, scroll), SCREEN_HEIGHT, (pixels) => {
    for (let x = 0; x < pixels.width; x += FINE) {
      const puffs = Math.abs(Math.sin(x / 26 + noise(x / 50) * 5)) * 13 + noise(x / 90 + 4) * 26;
      const crest = top + 14 - puffs;
      for (let y = Math.floor(crest); y < pixels.height; y += FINE) {
        const depth = y - crest;
        pixels.dot(x, y, depth < 3 ? colors[0] : depth < 11 + noise(x / 12) * 8 ? colors[1] : colors[2]);
      }
    }
  }, scroll, 0, scroll);
}

/** Tower roofs that rise out of the clouds. */
function addRoofs(scene: Phaser.Scene, stage: Stage, scroll: number): void {
  addPicture(scene, "ramparts-roofs", 0, 0, layerWidth(stage, scroll), SCREEN_HEIGHT, (pixels) => {
    const wall = stone(0x46568a);
    for (let i = 0; i * 118 < pixels.width; i++) {
      const middle = 40 + i * 118 + scatter(i + 5) * 40;
      const wide = 17 + scatter(i + 9) * 11;
      const eaves = 104 + scatter(i + 15) * 40;
      for (let y = eaves; y < pixels.height; y += FINE) {
        for (let x = -wide; x < wide; x += FINE) pixels.dot(middle + x, y, brick(x + 60, y, x > wide * 0.35 ? darker(wall) : wall, i));
      }
      const tall = wide * 2;
      for (let row = 0; row < tall; row += FINE) {
        const half = (row / tall) * (wide + 4);
        for (let x = -half; x < half; x += FINE) {
          const snowy = x < half * 0.1 && noise(row / 5 + i * 9) > 0.4;
          pixels.dot(middle + x, eaves - tall + row, snowy ? 0xdce8fa : x < 0 ? 0x5a4a80 : 0x3c3364);
        }
      }
      pixels.rect(middle - 3, eaves + 12, 6, 10, INK);
      pixels.rect(middle - 2, eaves + 13, 4, 8, 0xffcf78);
    }
  }, scroll, 0, scroll);
}

// The clock tower

const BRASS = ramp(0xa8803c);
const IRON = ramp(0x565c78);

function createGear(scene: Phaser.Scene, radius: number, colors: Ramp): string {
  const key = `clockTower-gear-${radius}-${colors.base}`;
  if (scene.textures.exists(key)) return key;
  const size = radius * 2 + 2;
  const pixels = new Pixels(size, size);
  const teeth = Math.round(radius / 2.6);
  const dim = (color: Color) => mix(color, 0x1c1838, 0.42);
  disc(pixels, radius + 1, radius + 1, radius, (dx, dy, out) => {
    const turn = Math.atan2(dy, dx) / (Math.PI * 2);
    const tooth = (turn * teeth + teeth) % 1;
    const rim = 1 - 5 / radius;
    if (out > rim) return tooth < 0.52 ? (out > 0.97 || tooth < 0.06 || tooth > 0.46 ? INK : dim(colors.base)) : undefined;
    if (out > rim - 0.2) return out > rim - 0.03 ? dim(colors.light) : dim(colors.base);
    if (out < 0.2) return out < 0.08 ? INK : dim(colors.light);
    const spoke = Math.abs(((turn * 6 + 6) % 1) - 0.5) * out;
    return spoke < 0.09 ? dim(colors.dark) : undefined;
  });
  pixels.addTo(scene.textures, key);
  return key;
}

/** Looking into the works of the great clock, with its lit face, turning gears and swinging pendulums. */
export function addClockTower(scene: Phaser.Scene, stage: Stage): Animate {
  const scroll = 0.5;
  const climb = GROUND_Y - Math.min(...stage.ground.map(({ y }) => y));
  const width = layerWidth(stage, scroll);
  const above = Math.ceil(climb * scroll) + 20;
  /** Follows the ramps, so that something is always in view. */
  const level = (x: number) => layerLevel(stage, scroll, x);
  addPicture(scene, "clockTower-wall", 0, -above, width, SCREEN_HEIGHT + above, (pixels) => {
    drawInnerWall(pixels, stone(0x3f3a5a));
    const beam = ramp(0x4e3a3e);
    for (let x = 0; x < width; x += 150) {
      pixels.rect(x, 0, 9, pixels.height, INK);
      pixels.rect(x + 1, 0, 7, pixels.height, beam.dark);
      pixels.rect(x + 1, 0, 2, pixels.height, beam.base);
    }
    for (let y = 30; y < pixels.height; y += 96) {
      pixels.rect(0, y, width, 8, INK);
      pixels.rect(0, y + 1, width, 6, beam.dark);
      pixels.rect(0, y + 1, width, 2, beam.base);
    }
    for (let x = 262; x < width; x += 560) drawClockFace(pixels, x, above + 84 + level(x), 56);
  }, scroll, 0, scroll);

  const gears: { image: Phaser.GameObjects.Image; speed: number }[] = [];
  const addGear = (x: number, y: number, radius: number, colors: Ramp, speed: number) => {
    const image = addImage(scene, x, y, createGear(scene, radius, colors)).setScrollFactor(scroll, scroll);
    gears.push({ image, speed });
  };
  for (let i = 0; i * 280 < width; i++) {
    const x = 96 + i * 280;
    const y = 76 + level(x);
    const direction = i % 2 ? -1 : 1;
    // Neighboring gears turn against each other, and small ones turn faster.
    addGear(x, y, 46, BRASS, direction * 0.2);
    addGear(x + 57, y + 40, 24, IRON, -direction * 0.2 * (46 / 24));
    addGear(x - 50, y + 42, 22, IRON, -direction * 0.2 * (46 / 22));
    addGear(x + 10, y + 92, 32, BRASS, direction * 0.16);
  }
  const pendulums = scene.add.graphics().setScrollFactor(scroll, scroll);
  return (time) => {
    // Rather than gliding, the works tick on twice a second.
    const ticks = time / 500;
    const turned = Math.floor(ticks) + Math.min(1, (ticks % 1) * 4);
    for (const { image, speed } of gears) image.setRotation(turned * speed);
    pendulums.clear();
    for (let x = 232, i = 0; x < width; x += 280, i++) {
      const top = -40 + level(x);
      const angle = Math.sin((time / 1000) * Math.PI + i) * 0.24;
      const [endX, endY] = [x + Math.sin(angle) * 150, top + Math.cos(angle) * 150];
      pendulums.lineStyle(2.6, INK).lineBetween(x, top, endX, endY).lineStyle(1.2, 0x7a6238).lineBetween(x, top, endX, endY);
      pendulums.fillStyle(INK).fillCircle(endX, endY, 11).fillStyle(0x7a6238).fillCircle(endX, endY, 9.5);
      pendulums.fillStyle(0xa8864a).fillCircle(endX - 2, endY - 2, 5.5);
    }
  };
}

/** The clock's face from behind, lit by the moon outside. */
function drawClockFace(pixels: Pixels, x: number, y: number, radius: number): void {
  disc(pixels, x, y, radius, (dx, dy, out) => {
    if (out > 0.97) return INK;
    if (out > 0.88) return dy < 0 ? 0x8a7450 : 0x54463c;
    const hour = ((Math.atan2(dy, dx) / (Math.PI * 2)) * 12 + 12.5) % 1;
    if (out > 0.68 && out < 0.82 && Math.abs(hour - 0.5) < 0.12) return 0x2a2448;
    if (Math.abs(out - 0.64) < 0.012) return 0x3a3460;
    return noise((dx + dy) / 18) > 0.55 ? 0x7f94bc : 0x6f84b0;
  });
  pixels.capsule([x, y], [x - radius * 0.38, y - radius * 0.28], 2, 1, ramp(0x2a2448));
  pixels.capsule([x, y], [x + radius * 0.12, y - radius * 0.66], 1.5, 0.8, ramp(0x2a2448));
  pixels.capsule([x, y], [x, y], 3.4, 3.4, BRASS);
}

/** A cracked bell, taken down and left on the floor. */
export function drawBell(pixels: Pixels): void {
  const bronze = ramp(0xb07a3c);
  for (let y = 6; y < 44; y += FINE) {
    const share = (y - 6) / 38;
    const half = 7 + share * 7 + Math.max(0, share - 0.72) * 20;
    for (let x = -half; x <= half; x += FINE) {
      const across = x / half;
      const band = (y > 14 && y < 17) || (y > 34 && y < 36);
      const crack = Math.abs(x - 3 - Math.sin(y) * 1.2) < 0.7 && y > 24;
      const color = across < -0.4 ? bronze.light : across > 0.45 ? bronze.deep : band ? bronze.shine : bronze.base;
      pixels.dot(21 + x, y, Math.abs(across) > 0.94 || y < 7 || crack ? INK : color);
    }
  }
  pixels.capsule([21, 2], [21, 5], 3, 3, bronze);
  pixels.rect(4, 44, 34, 4, INK);
  pixels.rect(5, 45, 32, 2, 0x7a5646);
}
