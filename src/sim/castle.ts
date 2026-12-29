import { COMMANDER_HEALTH } from "./commander";
import type { GroundPoint, SoldierSpawn, Stage } from "./stage";
import type { World } from "./world";

export type StageId = "path" | "courtyard" | "gates" | "hallway" | "stairs" | "throne";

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
  toughness: 1.7,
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

/** The whole castle in order: the opening, then the five stages. */
export const CASTLE: CastleStage[] = [
  { id: "path", label: "OPENING", title: "THE MOUNTAIN PATH", stage: MOUNTAIN_PATH },
  { id: "courtyard", label: "STAGE 1", title: "THE COURTYARD", stage: COURTYARD },
  { id: "gates", label: "STAGE 2", title: "BEFORE THE GATES", stage: BEFORE_THE_GATES },
  { id: "hallway", label: "STAGE 3", title: "THE HALLWAY", stage: HALLWAY },
  { id: "stairs", label: "STAGE 4", title: "THE STAIRS", stage: STAIRS },
  { id: "throne", label: "STAGE 5", title: "THE THRONE ROOM", stage: THRONE_ROOM },
];

/** How much of the castle is behind the hero, from 0 to 1. Every stage counts the same, and so does the commander. */
export function storyProgress(position: number, { stage, hero, commander }: World): number {
  const start = stage.checkpoints[0] ?? 40;
  const done = commander
    ? 1 - Math.max(0, commander.health) / COMMANDER_HEALTH
    : Math.min(1, Math.max(0, (hero.x - start) / (stage.width - 40 - start)));
  return (position + done) / CASTLE.length;
}
