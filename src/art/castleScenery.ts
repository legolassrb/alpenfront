import type * as Phaser from "phaser";
import { MAX_SCREEN_WIDTH, SCREEN_HEIGHT } from "../config";
import type { StageId } from "../sim/castle";
import { GROUND_Y, groundAt, type Stage } from "../sim/stage";
import type { Lamp } from "./Lights";
import { FINE, INK, mix, noise, Pixels, ramp, scatter, snap, type Color } from "./pixels";
import { addPicture, dither, drawBarrels, drawMountains, type MountainStyle, type StageScenery } from "./scenery";

type CastleStageId = Exclude<StageId, "path">;
type Surface = (x: number) => number;

/** Colors of a stone wall or floor. */
interface Stone {
  light: Color;
  base: Color;
  dark: Color;
  joint: Color;
}

const stone = (base: Color): Stone => ({
  light: mix(base, 0xffe2b0, 0.22),
  base,
  dark: mix(base, 0x1a1238, 0.24),
  joint: mix(base, 0x120d2a, 0.52),
});

/** What sets one stage's look apart from the next. */
interface Setting {
  outdoors: boolean;
  floor: Stone;
  /** Lies on top of the floor: snow or a carpet. */
  cover?: "snow" | "carpet";
  ledge: "scaffold" | "block" | "balcony";
  backdrop: (scene: Phaser.Scene, stage: Stage) => void;
  props: (props: Props) => void;
}

const SETTINGS: Record<CastleStageId, Setting> = {
  courtyard: {
    outdoors: true,
    floor: stone(0x59618e),
    cover: "snow",
    ledge: "scaffold",
    backdrop: addCourtyard,
    props: ({ add, torch, brazier }) => {
      for (const x of [110, 455, 1000, 1400, 1880]) torch(x);
      for (const x of [230, 760, 1540]) brazier(x);
      for (const x of [60, 480, 730, 1370, 1590, 1980]) add("barrels", x, 34, 32, drawBarrels);
      for (const x of [170, 1060, 1820]) add("dummy", x, 26, 40, drawDummy);
      add("well", 640, 54, 56, drawWell);
      add("well", 1480, 54, 56, drawWell);
    },
  },
  gates: {
    outdoors: true,
    floor: stone(0x5a5368),
    cover: "snow",
    ledge: "block",
    backdrop: addGateWalls,
    props: ({ add, brazier }) => {
      for (const x of [90, 440, 780, 1160, 1360, 1600, 1840]) brazier(x);
      for (const x of [170, 690, 1290, 1770]) add("spikes", x, 48, 30, drawSpikes);
      for (const x of [30, 640, 1500]) add("barrels", x, 34, 32, drawBarrels);
    },
  },
  hallway: {
    outdoors: false,
    floor: stone(0x6f6488),
    cover: "carpet",
    ledge: "balcony",
    backdrop: addHallway,
    props: ({ add, chandelier, candles }) => {
      for (let x = 170; x < 2000; x += 300) chandelier(x);
      for (const x of [80, 480, 700, 1040, 1350, 1580, 1860]) add("armor", x, 26, 54, drawArmor);
      for (const x of [230, 640, 1150, 1390, 1760]) candles(x);
    },
  },
  stairs: {
    outdoors: false,
    floor: stone(0x8a7f9c),
    ledge: "balcony",
    backdrop: addTower,
    props: ({ add, torch, stage }) => {
      // A door on every landing, which soldiers come out of, with a torch beside it.
      for (const landing of landings(stage)) {
        add("door", landing - 18, 36, 56, drawDoor);
        torch(landing + 30);
      }
    },
  },
  throne: {
    outdoors: false,
    floor: stone(0x57486c),
    cover: "carpet",
    ledge: "balcony",
    backdrop: addThroneRoom,
    props: ({ brazier, chandelier }) => {
      for (const x of [60, 310, 610]) brazier(x);
      for (const x of [175, 445]) chandelier(x);
    },
  },
};

/** Draws one of the five castle stages. */
export function createCastleScenery(scene: Phaser.Scene, id: CastleStageId, stage: Stage): StageScenery {
  const setting = SETTINGS[id];
  const surface: Surface = (x) => groundAt(stage, x);
  setting.backdrop(scene, stage);

  const props = new Props(scene, stage);
  for (const { x } of stage.gates ?? []) {
    const top = -10;
    addPicture(scene, `gatehouse-${x}`, x - 52, top, 104, Math.round(surface(x)) - top + 3, drawGatehouse);
  }
  const ledges = stage.ledges.map((ledge, index) => ({ ledge, index })).sort((a, b) => a.ledge.y - b.ledge.y);
  for (const { ledge, index } of ledges) {
    const top = ledge.y - 3;
    const lowest = Math.max(surface(ledge.x), surface(ledge.x + ledge.width));
    const height = Math.round(lowest) - top + 3;
    addPicture(scene, `${id}-ledge-${index}`, ledge.x - 4, top, ledge.width + 8, height, (p) =>
      drawLedge(p, setting.ledge, setting.floor, setting.outdoors),
    );
  }
  setting.props(props);
  addFloor(scene, id, stage, setting);

  return { outdoors: setting.outdoors, sway: () => {}, lamps: props.lamps, chimneys: [], perches: [] };
}

/** Places objects on the ground and collects the light they give. */
class Props {
  readonly lamps: Lamp[] = [];

  constructor(
    private readonly scene: Phaser.Scene,
    readonly stage: Stage,
  ) {}

  readonly add = (key: string, x: number, width: number, height: number, draw: (pixels: Pixels) => void): number => {
    const top = Math.round(groundAt(this.stage, x + width / 2)) - height + 2;
    addPicture(this.scene, key, x, top, width, height, draw);
    return top;
  };

  readonly torch = (x: number) => {
    const top = this.add("torch", x, 12, 62, drawTorch);
    this.lamps.push({ x: x + 6, y: top + 8, color: 0xffa040, size: "large" });
  };

  readonly brazier = (x: number) => {
    const top = this.add("brazier", x, 26, 34, drawBrazier);
    this.lamps.push({ x: x + 13, y: top + 8, color: 0xff8a3c, size: "large" });
  };

  readonly candles = (x: number) => {
    const top = this.add("candles", x, 24, 48, drawCandles);
    this.lamps.push({ x: x + 12, y: top + 6, color: 0xffc060, size: "small" });
  };

  readonly chandelier = (x: number) => {
    addPicture(this.scene, "chandelier", x - 34, 0, 68, 52, drawChandelier);
    this.lamps.push({ x, y: 34, color: 0xffc060, size: "large" });
  };
}

/** The middle of each flat stretch between flights of stairs. */
function landings({ ground, width }: Stage): number[] {
  return ground.flatMap((point, i) => {
    const next = ground[i + 1];
    const end = next?.x ?? width;
    return i > 1 && (!next || next.y === point.y) ? [(point.x + Math.min(end, point.x + 110)) / 2] : [];
  });
}

// Backdrops

const NIGHT_PEAKS: MountainStyle = {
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

function addSky(scene: Phaser.Scene, key: string, colors: Color[], moon: Color): void {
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
  }, 0);
}

/** A distant wall with towers, lit windows and snow on the battlements. */
function addRampart(scene: Phaser.Scene, key: string, stage: Stage, scroll: number, top: number, wall: Stone): void {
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
  }, scroll);
}

function drawWindow(pixels: Pixels, x: number, y: number): void {
  pixels.rect(x - 1, y - 1, 8, 13, INK);
  pixels.rect(x, y, 6, 11, 0xf0a040);
  pixels.rect(x + 1, y + 2, 4, 8, 0xffd980);
  pixels.rect(x + 3, y, 1, 11, 0x6a3f3a);
  pixels.rect(x, y + 5, 6, 1, 0x6a3f3a);
}

function addCourtyard(scene: Phaser.Scene, stage: Stage): void {
  addSky(scene, "courtyard-sky", [0x0b0d2b, 0x11163e, 0x192255, 0x25326e, 0x354688, 0x4a5f9f], 0xe9efff);
  addMountains(scene, "courtyard-peaks", stage, 0.1, NIGHT_PEAKS);
  addRampart(scene, "courtyard-rampart", stage, 0.42, 116, stone(0x414a80));
}

function addGateWalls(scene: Phaser.Scene, stage: Stage): void {
  addSky(scene, "gates-sky", [0x160d2b, 0x25123d, 0x3c1b4e, 0x5c2a57, 0x82405a, 0xa85c58], 0xffd9c0);
  const embers = { ...NIGHT_PEAKS, seed: 41, haze: 0x54305c };
  addMountains(scene, "gates-peaks", stage, 0.1, {
    ...embers,
    rock: [0x5a3a68, 0x3a2550, 0x2e1d44],
    snow: [0xe0b2bc, 0x95709c],
  });
  addRampart(scene, "gates-keep", stage, 0.3, 84, stone(0x4a3a62));
  // The keep's own wall looms close behind the fight.
  const wall = stone(0x5c4a6c);
  const scroll = 0.75;
  const width = Math.ceil(MAX_SCREEN_WIDTH + stage.width * scroll);
  addPicture(scene, "gates-wall", 0, 0, width, SCREEN_HEIGHT, (pixels) => {
    for (let x = 0; x < width; x += FINE) {
      const isMerlon = Math.floor(x / 14) % 2 === 0;
      const top = isMerlon ? 118 : 130;
      for (let y = top; y < pixels.height; y += FINE) {
        pixels.dot(x, y, y < top + 3 ? 0xe7ddf0 : brick(x, y, wall, 5));
      }
    }
    for (let x = 90; x < width; x += 210) {
      drawBanner(pixels, x, 134, 40);
      pixels.rect(x + 96, 144, 4, 18, INK);
      pixels.rect(x + 92, 151, 12, 3, INK);
    }
  }, scroll);
}

function addMountains(scene: Phaser.Scene, key: string, stage: Stage, scroll: number, style: MountainStyle): void {
  const width = Math.ceil(MAX_SCREEN_WIDTH + stage.width * scroll);
  addPicture(scene, key, 0, 0, width, SCREEN_HEIGHT, (pixels) => drawMountains(pixels, style), scroll);
}

function addHallway(scene: Phaser.Scene, stage: Stage): void {
  const wall = stone(0x574c74);
  const scroll = 0.7;
  const width = Math.ceil(MAX_SCREEN_WIDTH + stage.width * scroll);
  addPicture(scene, "hallway-wall", 0, 0, width, SCREEN_HEIGHT, (pixels) => {
    drawInnerWall(pixels, wall);
    for (let i = 0; i * 150 < width; i++) {
      const x = 30 + i * 150;
      drawStainedGlass(pixels, x, 30, 44, 92, i);
      drawBanner(pixels, x + 84, 34, 62);
    }
    drawPaneling(pixels, 146);
  }, scroll);
  // Pillars pass in front of the wall and carry the vault.
  const pillars = 0.88;
  for (let x = 10; x < MAX_SCREEN_WIDTH + stage.width * pillars; x += 230) {
    addPicture(scene, "pillar", x, 0, 60, GROUND_Y, drawPillar, pillars);
  }
}

/** Looking into the tower. The wall is taller than the screen, since the camera climbs past it. */
function addTower(scene: Phaser.Scene, stage: Stage): void {
  const scroll = 0.5;
  const climb = GROUND_Y - Math.min(...stage.ground.map(({ y }) => y));
  const width = Math.ceil(MAX_SCREEN_WIDTH + stage.width * scroll);
  const above = Math.ceil(climb * scroll) + 20;
  const wall = stone(0x39365e);
  addPicture(scene, "tower-wall", 0, -above, width, SCREEN_HEIGHT + above, (pixels) => {
    drawInnerWall(pixels, wall);
    const rise = climb / stage.width;
    for (let i = 0; i * 120 < width; i++) {
      const x = 50 + i * 120;
      // Windows follow the climb, so that some are always in view.
      const y = Math.round(above + 74 - Math.max(0, x - 160) * rise);
      drawNightWindow(pixels, x, y);
      drawBanner(pixels, x + 58, y - 12, 56);
      drawNightWindow(pixels, x + 20, y + 130);
      drawBanner(pixels, x + 78, y - 150, 56);
    }
  }, scroll, 0, scroll);
}

function addThroneRoom(scene: Phaser.Scene, stage: Stage): void {
  addPicture(scene, "throne-wall", 0, 0, stage.width, SCREEN_HEIGHT, drawThroneRoom);
  for (const x of [-20, 604]) addPicture(scene, "pillar", x, 0, 60, GROUND_Y, drawPillar);
}

export function drawThroneRoom(pixels: Pixels): void {
  drawInnerWall(pixels, stone(0x4d3a62));
  [24, 236, 334, 512].forEach((x, i) => drawStainedGlass(pixels, x, 22, 56, 112, i + 3));
  for (const x of [100, 206, 300, 410]) drawBanner(pixels, x, 26, 84);
  drawPaneling(pixels, 152);
  drawThrone(pixels, 540, GROUND_Y);
}

// Stonework

function darker({ light, base, dark, joint }: Stone): Stone {
  const shade = (color: Color) => mix(color, 0x120d2a, 0.3);
  return { light: shade(light), base: shade(base), dark: shade(dark), joint: shade(joint) };
}

/** The color of a wall at one spot: staggered blocks with a lit upper edge and a dark joint. */
function brick(x: number, y: number, { light, base, dark, joint }: Stone, seed = 0): Color {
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
function drawInnerWall(pixels: Pixels, wall: Stone): void {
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

function drawPaneling(pixels: Pixels, top: number): void {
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

function drawPillar(pixels: Pixels): void {
  const marble = ramp(0x7d7198);
  for (let y = 0; y < pixels.height; y += FINE) {
    const capital = Math.max(0, 1 - y / 26) * 14 + Math.max(0, (y - pixels.height + 18) / 18) * 8;
    const half = 14 + capital;
    for (let x = -half; x <= half; x += FINE) {
      const across = x / half;
      const flute = Math.floor((x + 40) / 5) % 2 === 0;
      const color = across < -0.55 ? marble.light : across > 0.5 ? marble.deep : flute ? marble.dark : marble.base;
      pixels.dot(30 + x, y, Math.abs(across) > 0.95 ? INK : color);
    }
  }
  for (const y of [27, pixels.height - 20]) pixels.rect(15, y, 30, 2, 0xd2a557);
}

function drawStainedGlass(pixels: Pixels, x: number, y: number, width: number, height: number, seed: number): void {
  const glass = [0x3f79bd, 0xc04a5c, 0xe0a63f, 0x4f9a6c, 0x7a55a8, 0x59b7c4];
  const middle = width / 2;
  for (let row = -3; row < height + 3; row += FINE) {
    const arch = row < middle ? Math.sqrt(Math.max(0, middle ** 2 - (middle - row) ** 2)) : middle;
    for (let column = -arch - 3; column <= arch + 3; column += FINE) {
      const px = x + middle + column;
      if (Math.abs(column) > arch || row < 0 || row >= height) {
        if (row > -3 || Math.abs(column) < 6) pixels.dot(px, y + row, 0x2a2146);
        continue;
      }
      const ring = Math.hypot(column, row - middle);
      const petal = Math.floor(((Math.atan2(row - middle, column) + Math.PI) / (Math.PI * 2)) * 8);
      const inRose = ring < middle - 3;
      const pane = inRose ? petal + (ring > middle / 2 ? 9 : 0) : Math.floor((column + 60) / 9) * 5 + Math.floor(row / 13) * 3;
      const isLead = inRose
        ? Math.abs(ring - middle / 2) < 0.7 || ring > middle - 4.2
        : (column + 60) % 9 < 1 || row % 13 < 1;
      const color = glass[Math.floor(scatter(pane + seed * 17) * glass.length)] ?? 0x3f79bd;
      const shine = noise((column + row) / 9 + seed) > 0.6;
      // Kept dim, so that characters stand out in front of it.
      const dim = mix(color, 0x231a48, shine ? 0.3 : 0.48);
      pixels.dot(px, y + row, isLead ? 0x1a1430 : dim);
    }
  }
  pixels.rect(x - 4, y + height + 2, width + 8, 3, 0x8d80aa);
}

function drawNightWindow(pixels: Pixels, x: number, y: number): void {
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

function addFloor(scene: Phaser.Scene, id: string, stage: Stage, { floor, cover }: Setting): void {
  const lowest = Math.max(...stage.ground.map(({ y }) => y));
  const highest = Math.min(...stage.ground.map(({ y }) => y));
  const top = Math.floor(highest) - 6;
  const depth = lowest - highest > 60 ? 240 : SCREEN_HEIGHT;
  const height = Math.ceil(lowest) + 60 - top;
  addPicture(scene, `${id}-floor`, 0, top, stage.width, height, (pixels) => {
    drawFloor(pixels, (x) => groundAt(stage, x) - top, floor, cover, depth);
  });
}

/** Steep ground is drawn as steps. Gentle slopes stay smooth. */
function drawFloor(pixels: Pixels, ground: Surface, floor: Stone, cover: Setting["cover"], depth: number): void {
  const TREAD = 10;
  const shaded = darker(floor);
  for (let x = 0; x < pixels.width; x += FINE) {
    const middle = Math.floor(x / TREAD) * TREAD + TREAD / 2;
    const isStep = Math.abs(ground(middle + 4) - ground(middle - 4)) > 3.5;
    const top = snap(isStep ? ground(middle) : ground(x));
    const snow = cover === "snow" ? 2 + noise(x / 9) * 7 - (noise(x / 40 + 9) > 0.6 ? 4 : 0) : 0;
    for (let y = -1; y < depth && top + y < pixels.height; y += FINE) {
      const row = top + y;
      let color = brick(x, row, y > 16 ? shaded : floor, 9);
      if (y < 1) color = floor.light;
      else if (y === 1) color = mix(floor.light, 0xffffff, 0.18);
      else if (y < 5) color = isStep && x % TREAD === 0 ? floor.joint : floor.base;
      else if (y === 5) color = floor.joint;
      if (cover === "carpet") {
        if (y < 1) color = 0xe9b84c;
        else if (y < 5) color = noise(x / 3) > 0.55 ? 0xa8324a : 0x8c2640;
      }
      if (y < snow) color = y < snow - 2 ? 0xf0f4ff : 0x9fb0e2;
      pixels.dot(x, row, color);
    }
    if (isStep && x % TREAD === 0) pixels.rect(x, top, 1, 6, floor.joint);
  }
}

function drawLedge(pixels: Pixels, style: Setting["ledge"], floor: Stone, snowy: boolean): void {
  const { width, height } = pixels;
  if (style === "scaffold") {
    const wood = ramp(0x7a5646);
    for (const x of [8, width - 13]) {
      pixels.rect(x - 1, 8, 7, height, INK);
      pixels.rect(x, 8, 5, height, wood.dark);
      pixels.rect(x, 8, 1, height, wood.light);
    }
    for (let bottom = height; bottom > 30; bottom -= 52) {
      const reach = Math.min(48, bottom - 12);
      pixels.capsule([12, bottom - 4], [width - 13, bottom - reach], 1.4, 1.4, wood);
      pixels.capsule([width - 13, bottom - 4], [12, bottom - reach], 1.4, 1.4, wood);
    }
    pixels.rect(0, 3, width, 8, INK);
    for (let x = 1; x < width - 1; x += FINE) {
      const plank = x % 15 < 1;
      pixels.rect(x, 4, 1, 6, plank ? wood.deep : scatter(Math.floor(x)) > 0.8 ? wood.dark : wood.base);
      if (!plank) pixels.dot(x, 4, wood.light);
    }
  } else if (style === "block") {
    const wall = darker(floor);
    for (let y = 4; y < height; y += FINE) {
      const inset = y < 12 ? 0 : 6;
      for (let x = inset; x < width - inset; x += FINE) {
        const edge = x === inset || x === width - inset - 1;
        pixels.dot(x, y, edge ? INK : brick(x, y, y < 12 ? floor : wall, 21));
      }
    }
    for (let y = 26; y + 22 < height; y += 44) {
      pixels.rect(width / 2 - 2, y, 4, 16, INK);
      pixels.rect(width / 2 - 6, y + 6, 12, 3, INK);
    }
  } else {
    const slab = ramp(floor.base);
    for (const x of [14, width - 25]) {
      for (let y = 12; y < height; y += FINE) {
        const swell = Math.max(0, 8 - (y - 12)) * 0.7 + Math.max(0, y - height + 8) * 0.5;
        for (let column = -swell; column < 11 + swell; column += FINE) {
          const across = (column + swell) / (11 + swell * 2);
          pixels.dot(x + column, y, across < 0.08 || across > 0.92 ? INK : across < 0.35 ? slab.base : slab.deep);
        }
      }
    }
    pixels.rect(0, 2, width, 11, INK);
    pixels.rect(1, 3, width - 2, 3, slab.light);
    pixels.rect(1, 6, width - 2, 6, slab.base);
    for (let x = 6; x < width - 4; x += 9) pixels.rect(x, 7, 4, 4, slab.dark);
    pixels.rect(1, 11, width - 2, 1, 0xc9923e);
  }
  if (!snowy) return;
  for (let x = 0; x < width; x += FINE) {
    const snow = 4 + noise(x / 6) * 5;
    for (let y = 0; y < snow; y += FINE) pixels.dot(x, y, y < snow - 2 ? 0xf6f8ff : 0x9fb0e2);
    if (x % 7 === 3 && scatter(x) > 0.4) pixels.rect(x, Math.floor(snow), 1, 2 + scatter(x + 5) * 5, 0xc9dcff);
  }
}

/** A tower astride the way, with an arched passage that the gate closes. */
function drawGatehouse(pixels: Pixels): void {
  const wall = stone(0x6a5a7c);
  const { width, height } = pixels;
  for (let y = 0; y < height; y += FINE) {
    for (let x = 0; x < width; x += FINE) {
      const fromMiddle = Math.abs(x - width / 2);
      const up = height - y;
      const archHalf = up < 50 ? 32 : Math.sqrt(Math.max(0, 32 ** 2 - (up - 50) ** 2));
      const inPassage = up < 82 && fromMiddle < archHalf;
      if (inPassage) {
        pixels.dot(x, y, brick(x, y, darker(darker(wall)), 2));
      } else if (up < 88 && fromMiddle < archHalf + 5) {
        pixels.dot(x, y, (Math.floor(up / 7) + (x > width / 2 ? 1 : 0)) % 2 ? wall.light : wall.base);
      } else {
        pixels.dot(x, y, x === 0 || x === width - 1 ? INK : brick(x, y, x > width * 0.75 ? darker(wall) : wall, 2));
      }
    }
  }
  drawBanner(pixels, width / 2 - 10, 26, 56);
}

export const GATE_WIDTH = 22;
export const GATE_HEIGHT = 80;
export const GATE_FRAMES = 3;

/** A heavy oak gate seen edge on. Later frames show more damage. */
export function createGateTextures(textures: Phaser.Textures.TextureManager): void {
  if (textures.exists("gate-0")) return;
  for (let damage = 0; damage < GATE_FRAMES; damage++) {
    const wood = ramp(0x7d5138);
    const iron = ramp(0x5a6078);
    const pixels = new Pixels(GATE_WIDTH, GATE_HEIGHT);
    pixels.rect(0, 0, GATE_WIDTH, GATE_HEIGHT, INK);
    for (let y = 1; y < GATE_HEIGHT; y += FINE) {
      for (let x = 1; x < GATE_WIDTH - 1; x += FINE) {
        const plank = x % 5 === 0;
        const grain = noise(y / 5 + Math.floor(x / 5) * 30) > 0.6;
        const cracked = Math.abs(noise((y + x * 2) / 7 + damage * 9) - 0.5) < damage * 0.045;
        pixels.dot(x, y, cracked ? INK : plank ? wood.deep : grain ? wood.dark : x % 5 === 1 ? wood.light : wood.base);
      }
    }
    for (const y of [8, 30, 52, 70]) {
      pixels.rect(0, y, GATE_WIDTH, 5, INK);
      pixels.rect(0, y + 1, GATE_WIDTH, 3, iron.base);
      pixels.rect(0, y + 1, GATE_WIDTH, 1, iron.light);
      for (const x of [3, 10, 17]) pixels.rect(x, y + 1, 2, 2, iron.shine);
    }
    pixels.addTo(textures, `gate-${damage}`);
  }
}

// Objects

function drawFlame(pixels: Pixels, x: number, base: number, size: number): void {
  for (let y = 0; y < size * 2.4; y += FINE) {
    const half = size * Math.sin(Math.min(1, (y + 1) / (size * 2.4)) * Math.PI) ** 0.7;
    for (let column = -half; column <= half; column += FINE) {
      const heat = Math.abs(column) / size + (y / (size * 2.4)) * 0.7;
      pixels.dot(x + column + Math.sin(y / 2) * 0.6, base - y, heat < 0.35 ? 0xfff6d2 : heat < 0.75 ? 0xffc04a : 0xf0692e);
    }
  }
}

function drawTorch(pixels: Pixels): void {
  pixels.capsule([6, 18], [6, 60], 1.6, 1.6, ramp(0x7a5646));
  pixels.capsule([6, 15], [6, 18], 3, 2, ramp(0x5a6078));
  drawFlame(pixels, 6, 13, 3.6);
}

function drawBrazier(pixels: Pixels): void {
  const iron = ramp(0x4f556e);
  for (const x of [6, 13, 20]) pixels.capsule([13 + (x - 13) * 0.6, 20], [x, 32], 0.9, 0.9, iron);
  pixels.capsule([7, 17], [19, 17], 3.6, 3.6, iron);
  drawFlame(pixels, 9, 14, 3);
  drawFlame(pixels, 17, 14, 3);
  drawFlame(pixels, 13, 14, 4.6);
}

function drawCandles(pixels: Pixels): void {
  const gold = ramp(0xc9923e);
  pixels.capsule([12, 12], [12, 44], 1, 1.4, gold);
  pixels.capsule([6, 46], [18, 46], 1.2, 1.2, gold);
  pixels.capsule([3, 15], [21, 15], 0.8, 0.8, gold);
  for (const x of [3, 12, 21]) {
    const top = x === 12 ? 6 : 9;
    pixels.rect(x - 1, top, 3, 15 - top, 0xf3e8d0);
    pixels.rect(x, top - 4, 1, 4, 0xffc04a);
    pixels.dot(x, top - 2, 0xfff6d2);
  }
}

function drawChandelier(pixels: Pixels): void {
  const gold = ramp(0xc9923e);
  for (let y = 0; y < 26; y += 3) pixels.rect(33, y, 2, 2, 0x8d80aa);
  pixels.capsule([34, 26], [34, 44], 2, 3, gold);
  pixels.capsule([6, 40], [62, 40], 1.6, 1.6, gold);
  pixels.capsule([34, 28], [8, 38], 0.7, 0.7, gold);
  pixels.capsule([34, 28], [60, 38], 0.7, 0.7, gold);
  for (const x of [7, 20, 34, 48, 61]) {
    pixels.rect(x - 1, 31, 3, 7, 0xf3e8d0);
    pixels.rect(x - 1, 26, 3, 5, 0xffb040);
    pixels.rect(x, 27, 1, 4, 0xfff6d2);
    pixels.rect(x, 43, 1, 4, 0xbfe0f0);
  }
}

/** A practice figure for the garrison's rifle drill. */
function drawDummy(pixels: Pixels): void {
  const straw = ramp(0xc9a05a);
  pixels.capsule([13, 20], [13, 39], 1.4, 1.4, ramp(0x7a5646));
  pixels.capsule([3, 15], [23, 15], 1.6, 1.6, straw);
  pixels.capsule([13, 15], [13, 25], 5, 4.4, straw);
  pixels.capsule([13, 7], [13, 7], 4, 4, straw);
  pixels.rect(8, 11, 10, 2, 0x8a4a3c);
  pixels.rect(8, 22, 10, 2, 0x8a4a3c);
  pixels.capsule([13, 18], [13, 18], 2.4, 2.4, ramp(0xf0ece2), 0xc73540);
  pixels.dot(13, 18, 0xc73540);
  pixels.rect(9, 2, 8, 2, 0xf0f4ff);
}

function drawWell(pixels: Pixels): void {
  const wood = ramp(0x7a5646);
  const wall = stone(0x7a7ca4);
  for (const x of [9, 42]) {
    pixels.rect(x - 1, 14, 5, 30, INK);
    pixels.rect(x, 14, 3, 30, wood.base);
  }
  pixels.capsule([9, 22], [45, 22], 1.2, 1.2, wood);
  pixels.rect(27, 23, 1, 10, 0xd8c8a0);
  pixels.capsule([27, 34], [27, 36], 2.6, 2.2, wood);
  for (let y = 38; y < 56; y += FINE) {
    for (let x = 4; x < 50; x += FINE) pixels.dot(x, y, x === 4 || x === 49 ? INK : brick(x, y, wall, 4));
  }
  pixels.rect(2, 36, 50, 3, 0xf0f4ff);
  for (let y = 0; y < 15; y += FINE) {
    const half = 5 + y * 1.5;
    pixels.rect(27 - half, y, half * 2, 1, y > 13 ? INK : y > 10 ? 0x9fb0e2 : 0xf0f4ff);
  }
}

function drawSpikes(pixels: Pixels): void {
  const wood = ramp(0x7a5646);
  pixels.capsule([5, 19], [43, 19], 1.8, 1.8, wood);
  for (const x of [10, 21, 32]) {
    pixels.capsule([x - 6, 29], [x + 10, 5], 1.5, 0.6, wood);
    pixels.capsule([x + 9, 29], [x - 6, 6], 1.5, 0.6, wood);
  }
  for (let x = 8; x < 42; x += FINE) if (noise(x / 4) > 0.4) pixels.rect(x, 16, 1, 2, 0xf0f4ff);
}

/** An empty suit of armor on a plinth. */
function drawArmor(pixels: Pixels): void {
  const steel = ramp(0x8d99b0);
  pixels.rect(3, 47, 20, 7, INK);
  pixels.rect(4, 48, 18, 6, 0x6f6488);
  pixels.rect(4, 48, 18, 1, 0xa79cc0);
  for (const x of [10, 16]) pixels.capsule([x, 32], [x, 45], 2, 2, steel);
  pixels.capsule([13, 19], [13, 28], 5.4, 4.2, steel);
  pixels.capsule([6, 19], [6, 29], 2, 1.6, steel);
  pixels.capsule([20, 19], [20, 29], 2, 1.6, steel);
  pixels.capsule([13, 9], [13, 11], 3.8, 3.4, steel);
  pixels.rect(11, 10, 5, 1, INK);
  pixels.capsule([13, 4], [9, 2], 1.2, 0.8, ramp(0xb8323e));
  pixels.capsule([22, 6], [22, 46], 0.6, 0.6, ramp(0x7a5646));
  pixels.capsule([22, 2], [22, 6], 0.4, 1.4, steel);
}

function drawDoor(pixels: Pixels): void {
  const wood = ramp(0x5f4038);
  for (let y = 0; y < 56; y += FINE) {
    const half = y < 17 ? Math.sqrt(Math.max(0, 17 ** 2 - (17 - y) ** 2)) : 17;
    for (let x = -half; x <= half; x += FINE) {
      const isFrame = Math.abs(x) > half - 4 || y < 4;
      const plank = Math.round(x + 40) % 6 === 0;
      const color = isFrame ? ((Math.floor(y / 7) % 2 ? 0x8d80aa : 0x7a6d98) as Color) : plank ? wood.deep : wood.base;
      pixels.dot(18 + x, y, Math.abs(x) > half - 1 ? INK : color);
    }
  }
  for (const y of [18, 40]) pixels.rect(6, y, 24, 2, 0x4f556e);
  pixels.rect(25, 31, 2, 3, 0xe9b84c);
}

function drawThrone(pixels: Pixels, x: number, base: number): void {
  const gold = ramp(0xc9923e);
  const velvet = ramp(0x8c2640);
  for (const [i, wide] of [92, 74, 58].entries()) {
    const top = base - (i + 1) * 6;
    pixels.rect(x - wide / 2, top, wide, 6, 0x6f6488);
    pixels.rect(x - wide / 2, top, wide, 2, 0xe9b84c);
  }
  const seat = base - 18;
  pixels.capsule([x, seat - 60], [x, seat - 12], 15, 17, gold);
  pixels.capsule([x, seat - 54], [x, seat - 20], 10, 11, velvet);
  pixels.rect(x - 19, seat - 22, 38, 22, gold.dark);
  pixels.rect(x - 15, seat - 22, 30, 9, velvet.light);
  for (const side of [-1, 1]) {
    pixels.capsule([x + side * 19, seat - 30], [x + side * 19, seat - 2], 3, 3, gold);
    pixels.capsule([x + side * 14, seat - 78], [x + side * 11, seat - 62], 0.6, 3, gold);
  }
  pixels.capsule([x, seat - 84], [x, seat - 68], 0.6, 4, gold);
  pixels.capsule([x, seat - 66], [x, seat - 66], 2.4, 2.4, ramp(0x2f8f96));
}
