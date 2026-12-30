import { COMMANDER_HEALTH } from "./commander";
import type { GroundPoint, SoldierSpawn, Stage } from "./stage";
import type { World } from "./world";

export type StageId =
  | "path"
  | "courtyard"
  | "gates"
  | "cellars"
  | "hallway"
  | "armory"
  | "library"
  | "stairs"
  | "ramparts"
  | "clockTower"
  | "throne";

export interface CastleStage {
  id: StageId;
  /** Shown as the hero arrives. */
  label: string;
  title: string;
  stage: Stage;
}

const MOUNTAIN_PATH: Stage = {
  width: 1900,
  checkpoints: [40, 680, 1290],
  ground: [
    { x: 0, y: 188 },
    { x: 220, y: 188 },
    { x: 300, y: 176 },
    { x: 380, y: 176 },
    { x: 470, y: 190 },
    { x: 560, y: 190 },
    { x: 640, y: 172 },
    { x: 740, y: 172 },
    { x: 820, y: 186 },
    { x: 1000, y: 186 },
    { x: 1090, y: 168 },
    { x: 1200, y: 168 },
    { x: 1280, y: 188 },
    { x: 1360, y: 188 },
    { x: 1480, y: 178 },
    { x: 1560, y: 178 },
    { x: 1640, y: 190 },
    { x: 1740, y: 190 },
    { x: 1820, y: 180 },
    { x: 1900, y: 180 },
  ],
  ledges: [
    { x: 400, y: 128, width: 90 },
    { x: 765, y: 124, width: 85 },
    { x: 870, y: 74, width: 90 },
    { x: 1360, y: 130, width: 110 },
    { x: 1535, y: 126, width: 85 },
    { x: 1640, y: 76, width: 85 },
  ],
  soldiers: [
    { x: 330 },
    { x: 460, ledge: 0 },
    { x: 600 },
    { x: 925, ledge: 2 },
    { x: 980 },
    { x: 1140 },
    { x: 1430, ledge: 3 },
    { x: 1500 },
    { x: 1685, ledge: 5 },
    { x: 1720 },
    { x: 1790 },
  ],
  crates: [{ x: 800, ledge: 1, hasBombs: true }, { x: 1180 }, { x: 1580, ledge: 4 }],
  prisoners: [{ x: 895, ledge: 2, name: "GRETA" }],
};

const COURTYARD: Stage = {
  toughness: 1.15,
  width: 2100,
  checkpoints: [40, 760, 1440],
  ground: [
    { x: 0, y: 188 },
    { x: 560, y: 188 },
    { x: 620, y: 172 },
    { x: 980, y: 172 },
    { x: 1040, y: 188 },
    { x: 1560, y: 188 },
    { x: 1620, y: 174 },
    { x: 2100, y: 174 },
  ],
  ledges: [
    { x: 300, y: 130, width: 100 },
    { x: 840, y: 114, width: 90 },
    { x: 1120, y: 130, width: 90 },
    { x: 1230, y: 78, width: 100 },
    { x: 1690, y: 116, width: 110 },
  ],
  soldiers: [
    { x: 280 },
    { x: 365, ledge: 0 },
    { x: 520, kind: "grenadier" },
    { x: 660 },
    { x: 900, ledge: 1 },
    { x: 960, kind: "grenadier" },
    { x: 1090 },
    { x: 1285, ledge: 3, kind: "grenadier" },
    { x: 1210 },
    { x: 1350 },
    { x: 1640, kind: "grenadier" },
    { x: 1760, ledge: 4 },
    { x: 1850 },
    { x: 1960, kind: "grenadier" },
  ],
  crates: [{ x: 325, ledge: 0 }, { x: 1160, ledge: 2, hasBombs: true }, { x: 2000 }],
  prisoners: [{ x: 1255, ledge: 3, name: "OLD SEPP" }],
};

const BEFORE_THE_GATES: Stage = {
  toughness: 1.3,
  width: 2000,
  checkpoints: [40, 700, 1310],
  ground: [
    { x: 0, y: 188 },
    { x: 380, y: 188 },
    { x: 460, y: 174 },
    { x: 760, y: 174 },
    { x: 840, y: 190 },
    { x: 1140, y: 190 },
    { x: 1220, y: 176 },
    { x: 2000, y: 176 },
  ],
  ledges: [
    { x: 260, y: 130, width: 90 },
    { x: 500, y: 116, width: 90 },
    { x: 860, y: 132, width: 90 },
    { x: 970, y: 80, width: 90 },
    { x: 1400, y: 118, width: 100 },
    { x: 1640, y: 118, width: 90 },
  ],
  soldiers: [
    { x: 320, kind: "gunner" },
    { x: 545, ledge: 1 },
    { x: 610, kind: "gunner" },
    { x: 820 },
    { x: 910, ledge: 2, kind: "grenadier" },
    { x: 1015, ledge: 3 },
    { x: 1090, kind: "gunner" },
    { x: 1400 },
    { x: 1450, ledge: 4, kind: "grenadier" },
    { x: 1540, kind: "gunner" },
    { x: 1685, ledge: 5 },
    { x: 1740, kind: "gunner" },
  ],
  gates: [
    { x: 1240, health: 240 },
    { x: 1900, health: 500 },
  ],
  crates: [{ x: 300, ledge: 0 }, { x: 885, ledge: 2 }, { x: 1420, ledge: 4, hasBombs: true }],
  prisoners: [{ x: 1035, ledge: 3, name: "LENI" }],
};

const CELLARS: Stage = {
  toughness: 1.4,
  width: 2000,
  checkpoints: [40, 700, 1340],
  ground: [
    { x: 0, y: 182 },
    { x: 240, y: 182 },
    { x: 330, y: 194 },
    { x: 560, y: 194 },
    { x: 640, y: 180 },
    { x: 900, y: 180 },
    { x: 990, y: 196 },
    { x: 1240, y: 196 },
    { x: 1320, y: 182 },
    { x: 1560, y: 182 },
    { x: 1640, y: 194 },
    { x: 2000, y: 194 },
  ],
  ledges: [
    { x: 390, y: 136, width: 110 },
    { x: 830, y: 122, width: 90 },
    { x: 1040, y: 138, width: 90 },
    { x: 1150, y: 84, width: 100 },
    { x: 1450, y: 124, width: 90 },
    { x: 1690, y: 136, width: 110 },
  ],
  // Many hide among the casks until the hero has gone by.
  soldiers: [
    { x: 300 },
    { x: 250, ambush: 420 },
    { x: 450, ledge: 0, kind: "grenadier" },
    { x: 590, kind: "shield" },
    { x: 820 },
    { x: 875, ledge: 1 },
    { x: 780, ambush: 960 },
    { x: 1060, kind: "shield" },
    { x: 1200, ledge: 3, kind: "grenadier" },
    { x: 1230 },
    { x: 1495, ledge: 4 },
    { x: 1540, kind: "shield" },
    { x: 1420, ambush: 1600 },
    { x: 1745, ledge: 5, kind: "grenadier" },
    { x: 1780 },
    { x: 1880, kind: "shield" },
  ],
  crates: [{ x: 410, ledge: 0 }, { x: 1080, ledge: 2, hasBombs: true }, { x: 1930 }],
  prisoners: [{ x: 1175, ledge: 3, name: "FATHER TONI" }],
};

const HALLWAY: Stage = {
  toughness: 1.5,
  width: 2000,
  checkpoints: [40, 720, 1360],
  ground: [{ x: 0, y: 188 }],
  ledges: [
    { x: 330, y: 130, width: 100 },
    { x: 800, y: 130, width: 90 },
    { x: 910, y: 78, width: 100 },
    { x: 1430, y: 130, width: 100 },
    { x: 1640, y: 130, width: 90 },
  ],
  soldiers: [
    { x: 290, kind: "shield" },
    { x: 380, ledge: 0 },
    { x: 540, kind: "shield" },
    { x: 620 },
    { x: 840, kind: "shield" },
    { x: 960, ledge: 2, kind: "grenadier" },
    { x: 1080, kind: "guard" },
    { x: 1220, kind: "shield" },
    { x: 1270 },
    { x: 1480, ledge: 3 },
    { x: 1560, kind: "guard" },
    { x: 1690, ledge: 4, kind: "grenadier" },
    { x: 1800, kind: "shield" },
    { x: 1880, kind: "guard" },
  ],
  crates: [{ x: 180 }, { x: 845, ledge: 1, hasBombs: true }, { x: 1450, ledge: 3 }],
  prisoners: [{ x: 930, ledge: 2, name: "KASPAR" }],
};

const ARMORY: Stage = {
  toughness: 1.6,
  width: 2050,
  checkpoints: [40, 740, 1400],
  ground: [
    { x: 0, y: 188 },
    { x: 840, y: 188 },
    { x: 900, y: 172 },
    { x: 1260, y: 172 },
    { x: 1320, y: 188 },
    { x: 2050, y: 188 },
  ],
  ledges: [
    { x: 250, y: 130, width: 90 },
    { x: 500, y: 130, width: 90 },
    { x: 610, y: 78, width: 90 },
    { x: 960, y: 114, width: 100 },
    { x: 1170, y: 114, width: 80 },
    { x: 1590, y: 130, width: 100 },
  ],
  soldiers: [
    { x: 295, ledge: 0 },
    { x: 380, kind: "gunner" },
    { x: 545, ledge: 1, kind: "grenadier" },
    { x: 630, kind: "shield" },
    { x: 655, ledge: 2 },
    { x: 890, kind: "shield" },
    { x: 1010, ledge: 3, kind: "grenadier" },
    { x: 1080, kind: "gunner" },
    { x: 1210, ledge: 4 },
    { x: 1240, kind: "guard" },
    { x: 1560, kind: "gunner" },
    { x: 1640, ledge: 5, kind: "grenadier" },
    { x: 1680, kind: "shield" },
    { x: 1780, kind: "gunner" },
    { x: 1980, kind: "guard" },
  ],
  gates: [
    { x: 700, health: 420 },
    { x: 1860, health: 620 },
  ],
  crates: [{ x: 270, ledge: 0 }, { x: 1190, ledge: 4, hasBombs: true }, { x: 1610, ledge: 5 }],
  prisoners: [{ x: 630, ledge: 2, name: "ROSA" }],
};

/** Bookcases to climb, with riflemen on the upper shelves. */
const LIBRARY: Stage = {
  toughness: 1.8,
  fierceness: 1.1,
  width: 2000,
  checkpoints: [40, 680, 1330],
  ground: [{ x: 0, y: 188 }],
  ledges: [
    { x: 220, y: 134, width: 90 },
    { x: 330, y: 82, width: 100 },
    { x: 520, y: 134, width: 90 },
    { x: 800, y: 134, width: 90 },
    { x: 910, y: 82, width: 110 },
    { x: 1040, y: 134, width: 90 },
    { x: 1420, y: 134, width: 90 },
    { x: 1530, y: 82, width: 100 },
    { x: 1650, y: 134, width: 90 },
  ],
  soldiers: [
    { x: 290, kind: "shield" },
    { x: 380, ledge: 1, kind: "grenadier" },
    { x: 420 },
    { x: 565, ledge: 2 },
    { x: 500, ambush: 640, kind: "guard" },
    { x: 845, ledge: 3 },
    { x: 965, ledge: 4, kind: "grenadier" },
    { x: 990, kind: "guard" },
    { x: 1085, ledge: 5 },
    { x: 1190, kind: "shield" },
    { x: 1465, ledge: 6 },
    { x: 1500, kind: "guard" },
    { x: 1580, ledge: 7, kind: "grenadier" },
    { x: 1540, ambush: 1700, kind: "shield" },
    { x: 1695, ledge: 8 },
    { x: 1820, kind: "guard" },
  ],
  crates: [{ x: 240, ledge: 0 }, { x: 930, ledge: 4, hasBombs: true }, { x: 1670, ledge: 8 }],
  prisoners: [{ x: 1550, ledge: 7, name: "THE LIBRARIAN" }],
};

/** Flights of stairs with a landing after each, climbing to the right. */
const FLIGHT = { count: 8, landing: 110, run: 130, rise: 78 };
const stairs = Array.from({ length: FLIGHT.count }, (_, flight): GroundPoint[] => {
  const x = 150 + flight * (FLIGHT.run + FLIGHT.landing);
  const y = 188 - flight * FLIGHT.rise;
  return [
    { x, y },
    { x: x + FLIGHT.run, y: y - FLIGHT.rise },
  ];
}).flat();
/** The middle of the landing above a flight, counted from 0. */
const landing = (flight: number) => 150 + flight * (FLIGHT.run + FLIGHT.landing) + FLIGHT.run + FLIGHT.landing / 2;
const landingY = (flight: number) => 188 - (flight + 1) * FLIGHT.rise;
const balcony = (flight: number) => ({ x: landing(flight) - 40, y: landingY(flight) - 58, width: 80 });
/** A soldier who comes out of the door on a landing once the hero is a little above it. */
const fromBelow = (flight: number): SoldierSpawn => ({ x: landing(flight), ambush: landing(flight) + 150 });

const STAIRS: Stage = {
  toughness: 2.2,
  fierceness: 1.25,
  width: 2150,
  checkpoints: [40, landing(2), landing(5)],
  ground: [{ x: 0, y: 188 }, ...stairs],
  ledges: [balcony(1), balcony(3), balcony(4), balcony(6)],
  soldiers: [
    { x: landing(0) },
    fromBelow(0),
    { x: landing(1), ledge: 0 },
    { x: landing(2) + 150, kind: "shield" },
    { x: landing(3), ledge: 1, kind: "grenadier" },
    { x: landing(3) + 30 },
    fromBelow(3),
    { x: landing(4), kind: "guard" },
    { x: landing(4) + 20, ledge: 2 },
    { x: landing(5) + 150, kind: "shield" },
    { x: landing(6), ledge: 3, kind: "grenadier" },
    fromBelow(6),
    { x: landing(6) + 30, kind: "guard" },
    { x: landing(7) + 30, kind: "guard" },
  ],
  crates: [{ x: landing(0) + 35 }, { x: landing(3) - 25, ledge: 1, hasBombs: true }, { x: landing(6) - 25, ledge: 3 }],
  prisoners: [{ x: landing(4) - 20, ledge: 2, name: "MARTHA" }],
};

const RAMPARTS: Stage = {
  toughness: 3.1,
  fierceness: 1.45,
  width: 2100,
  checkpoints: [40, 740, 1420],
  ground: [
    { x: 0, y: 190 },
    { x: 300, y: 190 },
    { x: 350, y: 174 },
    { x: 620, y: 174 },
    { x: 670, y: 190 },
    { x: 960, y: 190 },
    { x: 1010, y: 172 },
    { x: 1300, y: 172 },
    { x: 1350, y: 188 },
    { x: 1620, y: 188 },
    { x: 1670, y: 172 },
    { x: 2100, y: 172 },
  ],
  ledges: [
    { x: 420, y: 116, width: 100 },
    { x: 860, y: 132, width: 90 },
    { x: 1080, y: 114, width: 90 },
    { x: 1190, y: 62, width: 90 },
    { x: 1500, y: 130, width: 90 },
    { x: 1760, y: 114, width: 100 },
  ],
  soldiers: [
    { x: 290, kind: "grenadier" },
    { x: 400, kind: "shield" },
    { x: 470, ledge: 0, kind: "grenadier" },
    { x: 580, kind: "gunner" },
    { x: 830, kind: "guard" },
    { x: 905, ledge: 1, kind: "grenadier" },
    { x: 940, kind: "shield" },
    { x: 1125, ledge: 2 },
    { x: 1235, ledge: 3, kind: "grenadier" },
    { x: 1250, kind: "gunner" },
    { x: 1545, ledge: 4 },
    { x: 1590, kind: "guard" },
    { x: 1700, kind: "grenadier" },
    { x: 1810, ledge: 5, kind: "grenadier" },
    { x: 1840, kind: "gunner" },
    { x: 1960, kind: "guard" },
  ],
  crates: [{ x: 440, ledge: 0 }, { x: 1100, ledge: 2, hasBombs: true }, { x: 1840, ledge: 5 }],
  prisoners: [{ x: 1210, ledge: 3, name: "XAVER" }],
};

/** Long ramps between broad floors, climbing past the machinery. */
const RAMP = { count: 5, floor: 230, run: 170, rise: 62 };
const ramps = Array.from({ length: RAMP.count }, (_, ramp): GroundPoint[] => {
  const x = 240 + ramp * (RAMP.run + RAMP.floor);
  const y = 188 - ramp * RAMP.rise;
  return [
    { x, y },
    { x: x + RAMP.run, y: y - RAMP.rise },
  ];
}).flat();
/** Where the floor above a ramp begins, counted from 0. */
const floorX = (ramp: number) => 240 + ramp * (RAMP.run + RAMP.floor) + RAMP.run;
const platform = (ramp: number, from: number, width: number) => ({
  x: floorX(ramp) + from,
  y: 188 - (ramp + 1) * RAMP.rise - 56,
  width,
});

const CLOCK_TOWER: Stage = {
  toughness: 3.9,
  fierceness: 1.6,
  width: 2280,
  checkpoints: [40, floorX(1) + 40, floorX(3) + 40],
  ground: [{ x: 0, y: 188 }, ...ramps],
  ledges: [platform(0, 90, 90), platform(1, 130, 90), platform(2, 40, 100), platform(3, 130, 90), platform(4, 60, 100)],
  soldiers: [
    { x: 300, kind: "shield" },
    { x: floorX(0) + 60, kind: "guard" },
    { x: floorX(0) + 135, ledge: 0, kind: "grenadier" },
    { x: floorX(0) + 200, kind: "gunner" },
    { x: floorX(1) + 150, kind: "guard" },
    { x: floorX(1) + 175, ledge: 1 },
    { x: floorX(2) + 30, kind: "shield" },
    { x: floorX(2) + 90, ledge: 2, kind: "grenadier" },
    { x: floorX(2) + 170, kind: "guard" },
    { x: floorX(2) + 60, ambush: floorX(2) + 220 },
    { x: floorX(2) + 215, kind: "gunner" },
    { x: floorX(3) + 175, ledge: 3, kind: "grenadier" },
    { x: floorX(3) + 200, kind: "guard" },
    { x: floorX(4) + 60, kind: "shield" },
    { x: floorX(4) + 110, ledge: 4, kind: "grenadier" },
    { x: floorX(4) + 170, kind: "guard" },
  ],
  crates: [{ x: floorX(0) + 105, ledge: 0 }, { x: floorX(2) + 55, ledge: 2, hasBombs: true }, { x: floorX(4) + 75, ledge: 4 }],
  prisoners: [{ x: floorX(3) + 145, ledge: 3, name: "THE CLOCKMAKER" }],
};

const THRONE_ROOM: Stage = {
  width: 640,
  checkpoints: [40],
  ground: [{ x: 0, y: 188 }],
  ledges: [
    { x: 130, y: 130, width: 90 },
    { x: 400, y: 130, width: 90 },
  ],
  soldiers: [],
  commander: 520,
};

/** The whole castle in order: the opening, then the ten stages. */
export const CASTLE: CastleStage[] = [
  { id: "path", label: "OPENING", title: "THE MOUNTAIN PATH", stage: MOUNTAIN_PATH },
  { id: "courtyard", label: "STAGE 1", title: "THE COURTYARD", stage: COURTYARD },
  { id: "gates", label: "STAGE 2", title: "BEFORE THE GATES", stage: BEFORE_THE_GATES },
  { id: "cellars", label: "STAGE 3", title: "THE CELLARS", stage: CELLARS },
  { id: "hallway", label: "STAGE 4", title: "THE HALLWAY", stage: HALLWAY },
  { id: "armory", label: "STAGE 5", title: "THE ARMORY", stage: ARMORY },
  { id: "library", label: "STAGE 6", title: "THE LIBRARY", stage: LIBRARY },
  { id: "stairs", label: "STAGE 7", title: "THE STAIRS", stage: STAIRS },
  { id: "ramparts", label: "STAGE 8", title: "THE RAMPARTS", stage: RAMPARTS },
  { id: "clockTower", label: "STAGE 9", title: "THE CLOCK TOWER", stage: CLOCK_TOWER },
  { id: "throne", label: "STAGE 10", title: "THE THRONE ROOM", stage: THRONE_ROOM },
];

/** How much of the castle is behind the hero, from 0 to 1. Every stage counts the same, and so does the commander. */
export function storyProgress(position: number, { stage, hero, commander }: World): number {
  const start = stage.checkpoints[0] ?? 40;
  const done = commander
    ? 1 - Math.max(0, commander.health) / COMMANDER_HEALTH
    : Math.min(1, Math.max(0, (hero.x - start) / (stage.width - 40 - start)));
  return (position + done) / CASTLE.length;
}
