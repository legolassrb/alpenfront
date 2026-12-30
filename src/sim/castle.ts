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

/** Rolling hills: up to a ridge, down into a valley, and over a higher ridge beyond. */
const MOUNTAIN_PATH: Stage = {
  width: 3000,
  checkpoints: [40, 640, 1280, 1760, 2250],
  ground: [
    { x: 0, y: 188 },
    { x: 260, y: 188 },
    { x: 500, y: 118 },
    { x: 780, y: 118 },
    { x: 900, y: 134 },
    { x: 1060, y: 134 },
    { x: 1260, y: 188 },
    { x: 1560, y: 188 },
    { x: 1670, y: 174 },
    { x: 1860, y: 174 },
    { x: 2120, y: 90 },
    { x: 2380, y: 90 },
    { x: 2640, y: 182 },
    { x: 3000, y: 182 },
  ],
  ledges: [
    { x: 120, y: 132, width: 90 },
    { x: 690, y: 62, width: 85 },
    { x: 935, y: 78, width: 90 },
    { x: 1025, y: 28, width: 85 },
    { x: 1370, y: 132, width: 110 },
    { x: 1470, y: 80, width: 85 },
    { x: 1690, y: 118, width: 90 },
    { x: 2130, y: 34, width: 90 },
    { x: 2320, y: 34, width: 60 },
    { x: 2720, y: 126, width: 110 },
    { x: 2820, y: 74, width: 90 },
  ],
  soldiers: [
    { x: 300 },
    { x: 460 },
    { x: 732, ledge: 1 },
    { x: 800 },
    { x: 1067, ledge: 3 },
    { x: 1120 },
    { x: 1400 },
    { x: 1512, ledge: 5 },
    { x: 1620 },
    { x: 1860 },
    { x: 1980 },
    { x: 2090 },
    { x: 2175, ledge: 7 },
    { x: 2420 },
    { x: 2560 },
    { x: 2680 },
    { x: 2865, ledge: 10 },
    { x: 2900 },
  ],
  crates: [
    { x: 165, ledge: 0 },
    { x: 960, ledge: 2, hasBombs: true },
    { x: 1010 },
    { x: 1735, ledge: 6 },
    { x: 2740, ledge: 9 },
  ],
  prisoners: [{ x: 1042, ledge: 3, name: "GRETA" }],
};

/** Mostly level, with low terraces and one broad mound. */
const COURTYARD: Stage = {
  toughness: 1.15,
  width: 3200,
  checkpoints: [40, 740, 1350, 1900, 2500],
  ground: [
    { x: 0, y: 188 },
    { x: 560, y: 188 },
    { x: 620, y: 172 },
    { x: 1040, y: 172 },
    { x: 1100, y: 188 },
    { x: 1620, y: 188 },
    { x: 1710, y: 158 },
    { x: 2190, y: 158 },
    { x: 2280, y: 188 },
    { x: 2720, y: 188 },
    { x: 2780, y: 174 },
    { x: 3200, y: 174 },
  ],
  ledges: [
    { x: 300, y: 130, width: 100 },
    { x: 850, y: 114, width: 90 },
    { x: 955, y: 64, width: 90 },
    { x: 1160, y: 130, width: 90 },
    { x: 1480, y: 130, width: 100 },
    { x: 1760, y: 100, width: 90 },
    { x: 2020, y: 102, width: 100 },
    { x: 2110, y: 52, width: 80 },
    { x: 2340, y: 130, width: 90 },
    { x: 2620, y: 132, width: 90 },
    { x: 2860, y: 116, width: 110 },
    { x: 2985, y: 66, width: 90 },
  ],
  soldiers: [
    { x: 280 },
    { x: 365, ledge: 0 },
    { x: 520, kind: "grenadier" },
    { x: 655 },
    { x: 895, ledge: 1 },
    { x: 900, kind: "grenadier" },
    { x: 1010, ledge: 2, kind: "grenadier" },
    { x: 1110 },
    { x: 1205, ledge: 3 },
    { x: 1240, kind: "grenadier" },
    { x: 1455 },
    { x: 1530, ledge: 4, kind: "grenadier" },
    { x: 1660 },
    { x: 2010, kind: "grenadier" },
    { x: 2070, ledge: 6 },
    { x: 2150, ledge: 7, kind: "grenadier" },
    { x: 2385, ledge: 8 },
    { x: 2400 },
    { x: 2600 },
    { x: 2665, ledge: 9, kind: "grenadier" },
    { x: 2915, ledge: 10 },
    { x: 3045, ledge: 11, kind: "grenadier" },
    { x: 3060 },
  ],
  crates: [
    { x: 320, ledge: 0 },
    { x: 1177, ledge: 3 },
    { x: 1805, ledge: 5, hasBombs: true },
    { x: 2450 },
    { x: 3125 },
  ],
  prisoners: [{ x: 3008, ledge: 11, name: "OLD SEPP" }],
};

/** A long climb to the castle, held at two gates. */
const BEFORE_THE_GATES: Stage = {
  toughness: 1.3,
  width: 3200,
  checkpoints: [40, 680, 1250, 1760, 2400],
  ground: [
    { x: 0, y: 188 },
    { x: 420, y: 188 },
    { x: 600, y: 138 },
    { x: 980, y: 138 },
    { x: 1160, y: 88 },
    { x: 1580, y: 88 },
    { x: 1680, y: 102 },
    { x: 1940, y: 102 },
    { x: 2140, y: 44 },
    { x: 2600, y: 44 },
    { x: 2720, y: 20 },
    { x: 3200, y: 20 },
  ],
  ledges: [
    { x: 235, y: 130, width: 90 },
    { x: 780, y: 80, width: 90 },
    { x: 880, y: 30, width: 85 },
    { x: 1330, y: 30, width: 100 },
    { x: 1830, y: 44, width: 90 },
    { x: 2160, y: -14, width: 90 },
    { x: 2260, y: -64, width: 90 },
    { x: 2480, y: -14, width: 100 },
    { x: 2780, y: -38, width: 100 },
    { x: 2890, y: -86, width: 90 },
  ],
  soldiers: [
    { x: 330, kind: "gunner" },
    { x: 480 },
    { x: 825, ledge: 1 },
    { x: 880, kind: "gunner" },
    { x: 932, ledge: 2, kind: "grenadier" },
    { x: 1110 },
    { x: 1340 },
    { x: 1395, ledge: 3, kind: "grenadier" },
    { x: 1410, kind: "gunner" },
    { x: 1610 },
    { x: 1875, ledge: 4 },
    { x: 1880, kind: "gunner" },
    { x: 2020 },
    { x: 2205, ledge: 5 },
    { x: 2305, ledge: 6, kind: "grenadier" },
    { x: 2300, kind: "gunner" },
    { x: 2530, ledge: 7 },
    { x: 2560, kind: "gunner" },
    { x: 2845, ledge: 8, kind: "grenadier" },
    { x: 2830 },
    { x: 2945, ledge: 9 },
    { x: 2930, kind: "gunner" },
  ],
  gates: [
    { x: 1480, health: 240 },
    { x: 3040, health: 500 },
  ],
  crates: [
    { x: 265, ledge: 0 },
    { x: 1352, ledge: 3, hasBombs: true },
    { x: 1555 },
    { x: 2498, ledge: 7 },
    { x: 2800, ledge: 8 },
  ],
  prisoners: [{ x: 2277, ledge: 6, name: "LENI" }],
};

/** The way leads down, floor by floor. Many hide among the casks until the hero has gone by. */
const CELLARS: Stage = {
  toughness: 1.4,
  width: 3200,
  checkpoints: [40, 640, 1220, 1740, 2400],
  ground: [
    { x: 0, y: -60 },
    { x: 360, y: -60 },
    { x: 560, y: 2 },
    { x: 940, y: 2 },
    { x: 1120, y: 58 },
    { x: 1540, y: 58 },
    { x: 1640, y: 42 },
    { x: 1920, y: 42 },
    { x: 2140, y: 118 },
    { x: 2540, y: 118 },
    { x: 2740, y: 188 },
    { x: 3200, y: 188 },
  ],
  ledges: [
    { x: 210, y: -116, width: 110 },
    { x: 740, y: -54, width: 90 },
    { x: 840, y: -106, width: 85 },
    { x: 1290, y: 2, width: 90 },
    { x: 1390, y: -50, width: 100 },
    { x: 1810, y: -14, width: 90 },
    { x: 2170, y: 62, width: 100 },
    { x: 2470, y: 62, width: 70 },
    { x: 2820, y: 132, width: 110 },
    { x: 2940, y: 80, width: 90 },
  ],
  soldiers: [
    { x: 300 },
    { x: 200, ambush: 400 },
    { x: 285, ledge: 0, kind: "grenadier" },
    { x: 470, kind: "shield" },
    { x: 785, ledge: 1 },
    { x: 892, ledge: 2 },
    { x: 900, kind: "shield" },
    { x: 725, ambush: 880 },
    { x: 1010 },
    { x: 1130, kind: "shield" },
    { x: 1455, ledge: 4, kind: "grenadier" },
    { x: 1490, kind: "shield" },
    { x: 1340, ambush: 1530 },
    { x: 1590 },
    { x: 1855, ledge: 5 },
    { x: 1890, kind: "shield" },
    { x: 2010 },
    { x: 2220, ledge: 6, kind: "grenadier" },
    { x: 2300, kind: "shield" },
    { x: 2505, ledge: 7 },
    { x: 2660, kind: "shield" },
    { x: 2490, ambush: 2700 },
    { x: 2895, ledge: 8, kind: "grenadier" },
    { x: 3000, ledge: 9 },
    { x: 3000, kind: "shield" },
  ],
  crates: [
    { x: 230, ledge: 0 },
    { x: 1325, ledge: 3, hasBombs: true },
    { x: 1660 },
    { x: 2188, ledge: 6 },
    { x: 2840, ledge: 8 },
  ],
  prisoners: [{ x: 2960, ledge: 9, name: "FATHER TONI" }],
};

/** Straight and level from end to end. */
const HALLWAY: Stage = {
  toughness: 1.5,
  width: 3200,
  checkpoints: [40, 700, 1330, 1960, 2580],
  ground: [{ x: 0, y: 188 }],
  ledges: [
    { x: 330, y: 130, width: 100 },
    { x: 820, y: 130, width: 90 },
    { x: 930, y: 78, width: 100 },
    { x: 1440, y: 130, width: 100 },
    { x: 1640, y: 130, width: 90 },
    { x: 1750, y: 78, width: 100 },
    { x: 2080, y: 130, width: 90 },
    { x: 2280, y: 130, width: 100 },
    { x: 2700, y: 130, width: 100 },
    { x: 2810, y: 78, width: 110 },
    { x: 2940, y: 130, width: 90 },
  ],
  soldiers: [
    { x: 290, kind: "shield" },
    { x: 380, ledge: 0 },
    { x: 520, kind: "shield" },
    { x: 600 },
    { x: 840, kind: "shield" },
    { x: 995, ledge: 2, kind: "grenadier" },
    { x: 1080, kind: "guard" },
    { x: 1230, kind: "shield" },
    { x: 1505, ledge: 3 },
    { x: 1510, kind: "guard" },
    { x: 1610, kind: "shield" },
    { x: 1815, ledge: 5, kind: "grenadier" },
    { x: 1830 },
    { x: 2125, ledge: 6 },
    { x: 2110, kind: "shield" },
    { x: 2230, kind: "guard" },
    { x: 2345, ledge: 7, kind: "grenadier" },
    { x: 2410, kind: "shield" },
    { x: 2765, ledge: 8 },
    { x: 2790, kind: "guard" },
    { x: 2885, ledge: 9, kind: "grenadier" },
    { x: 2985, ledge: 10 },
    { x: 3060, kind: "guard" },
  ],
  crates: [
    { x: 180 },
    { x: 865, ledge: 1, hasBombs: true },
    { x: 1458, ledge: 3 },
    { x: 2298, ledge: 7 },
    { x: 2718, ledge: 8 },
  ],
  prisoners: [{ x: 1768, ledge: 5, name: "KASPAR" }],
};

/** Up to the forges on the high floor, and down again. */
const ARMORY: Stage = {
  toughness: 1.6,
  width: 3300,
  checkpoints: [40, 740, 1330, 2020, 2620],
  ground: [
    { x: 0, y: 188 },
    { x: 500, y: 188 },
    { x: 660, y: 144 },
    { x: 1060, y: 144 },
    { x: 1240, y: 84 },
    { x: 1760, y: 84 },
    { x: 1940, y: 140 },
    { x: 2360, y: 140 },
    { x: 2520, y: 188 },
    { x: 3300, y: 188 },
  ],
  ledges: [
    { x: 230, y: 130, width: 90 },
    { x: 820, y: 86, width: 90 },
    { x: 1430, y: 26, width: 100 },
    { x: 1540, y: -26, width: 90 },
    { x: 1650, y: 26, width: 80 },
    { x: 2130, y: 82, width: 90 },
    { x: 2230, y: 32, width: 90 },
    { x: 2730, y: 130, width: 100 },
    { x: 2850, y: 78, width: 90 },
  ],
  soldiers: [
    { x: 290, ledge: 0 },
    { x: 390, kind: "gunner" },
    { x: 570, kind: "shield" },
    { x: 850, kind: "shield" },
    { x: 880, ledge: 1, kind: "grenadier" },
    { x: 925, kind: "gunner" },
    { x: 1110, kind: "shield" },
    { x: 1235, kind: "guard" },
    { x: 1500, kind: "gunner" },
    { x: 1495, ledge: 2, kind: "grenadier" },
    { x: 1600, ledge: 3 },
    { x: 1610, kind: "shield" },
    { x: 1720, kind: "guard" },
    { x: 1850 },
    { x: 2120, kind: "shield" },
    { x: 2175, ledge: 5 },
    { x: 2290, ledge: 6, kind: "grenadier" },
    { x: 2250, kind: "gunner" },
    { x: 2390, kind: "guard" },
    { x: 2490, kind: "shield" },
    { x: 2740, kind: "gunner" },
    { x: 2795, ledge: 7 },
    { x: 2830, kind: "shield" },
    { x: 2910, ledge: 8, kind: "grenadier" },
    { x: 2990, kind: "gunner" },
    { x: 3200, kind: "guard" },
  ],
  gates: [
    { x: 980, health: 420 },
    { x: 3090, health: 620 },
  ],
  crates: [
    { x: 247, ledge: 0 },
    { x: 837, ledge: 1 },
    { x: 1690, ledge: 4, hasBombs: true },
    { x: 2145, ledge: 5 },
    { x: 2748, ledge: 7 },
  ],
  prisoners: [{ x: 1557, ledge: 3, name: "ROSA" }],
};

/** Bookcases to climb on a level floor, with riflemen on the upper shelves. */
const LIBRARY: Stage = {
  toughness: 1.8,
  fierceness: 1.1,
  width: 3200,
  checkpoints: [40, 680, 1320, 1960, 2560],
  ground: [{ x: 0, y: 188 }],
  ledges: [
    { x: 220, y: 134, width: 90 },
    { x: 330, y: 82, width: 100 },
    { x: 520, y: 134, width: 90 },
    { x: 800, y: 134, width: 90 },
    { x: 910, y: 82, width: 110 },
    { x: 1040, y: 134, width: 90 },
    { x: 1430, y: 134, width: 90 },
    { x: 1540, y: 82, width: 100 },
    { x: 1660, y: 134, width: 90 },
    { x: 1770, y: 82, width: 90 },
    { x: 2080, y: 134, width: 90 },
    { x: 2190, y: 82, width: 110 },
    { x: 2320, y: 134, width: 90 },
    { x: 2680, y: 134, width: 100 },
    { x: 2800, y: 82, width: 110 },
    { x: 2930, y: 134, width: 90 },
  ],
  soldiers: [
    { x: 290, kind: "shield" },
    { x: 380, ledge: 1, kind: "grenadier" },
    { x: 420 },
    { x: 565, ledge: 2 },
    { x: 490, ambush: 640, kind: "guard" },
    { x: 845, ledge: 3 },
    { x: 980, ledge: 4, kind: "grenadier" },
    { x: 1000, kind: "guard" },
    { x: 1085, ledge: 5 },
    { x: 1190, kind: "shield" },
    { x: 1475, ledge: 6 },
    { x: 1480, kind: "guard" },
    { x: 1590, ledge: 7, kind: "grenadier" },
    { x: 1520, ambush: 1700, kind: "shield" },
    { x: 1705, ledge: 8 },
    { x: 1815, ledge: 9 },
    { x: 2125, ledge: 10 },
    { x: 2100, kind: "shield" },
    { x: 2260, ledge: 11, kind: "grenadier" },
    { x: 2190, ambush: 2350, kind: "guard" },
    { x: 2365, ledge: 12 },
    { x: 2745, ledge: 13 },
    { x: 2770, kind: "guard" },
    { x: 2875, ledge: 14, kind: "grenadier" },
    { x: 2790, ambush: 2960, kind: "shield" },
    { x: 2975, ledge: 15 },
    { x: 3060, kind: "guard" },
  ],
  crates: [
    { x: 240, ledge: 0 },
    { x: 930, ledge: 4, hasBombs: true },
    { x: 1675, ledge: 8 },
    { x: 2395, ledge: 12 },
    { x: 3125 },
  ],
  prisoners: [{ x: 2820, ledge: 14, name: "THE LIBRARIAN" }],
};

/** Flights of stairs with a landing after each: up, down two flights to a cross passage, and up to the top. */
const FLIGHT = { landing: 110, run: 130, rise: 78 };
const FLIGHTS = [1, 1, 1, 1, 1, 1, -1, -1, 1, 1, 1, 1];
/** How many flights up the landing after the given flight is, counted from 0. */
const flightsUp = (flight: number) => FLIGHTS.slice(0, flight + 1).reduce((sum, way) => sum + way, 0);
const flightX = (flight: number) => 150 + flight * (FLIGHT.run + FLIGHT.landing);
const landingY = (flight: number) => 188 - flightsUp(flight) * FLIGHT.rise;
const stairs = FLIGHTS.flatMap((_, flight): GroundPoint[] => [
  { x: flightX(flight), y: landingY(flight - 1) },
  { x: flightX(flight) + FLIGHT.run, y: landingY(flight) },
]);
/** The middle of the landing after a flight. */
const landing = (flight: number) => flightX(flight) + FLIGHT.run + FLIGHT.landing / 2;
const balcony = (flight: number) => ({ x: landing(flight) - 40, y: landingY(flight) - 58, width: 80 });
/** A soldier who comes out of the door on a landing once the hero has gone a little past it. */
const fromBehind = (flight: number): SoldierSpawn => ({ x: landing(flight), ambush: landing(flight) + 150 });

/** Up, down and up again, on stairs too steep to see far ahead. */
const STAIRS: Stage = {
  toughness: 2.2,
  fierceness: 1.25,
  width: 3130,
  checkpoints: [40, landing(2), landing(5), landing(8), landing(10)],
  ground: [{ x: 0, y: 188 }, ...stairs],
  ledges: [balcony(1), balcony(3), balcony(4), balcony(6), balcony(7), balcony(9), balcony(11)],
  soldiers: [
    { x: landing(0) },
    fromBehind(0),
    { x: landing(1), ledge: 0 },
    { x: landing(2) + 150, kind: "shield" },
    { x: landing(3), ledge: 1, kind: "grenadier" },
    { x: landing(3) + 30 },
    fromBehind(3),
    { x: landing(4), kind: "guard" },
    { x: landing(4) + 20, ledge: 2 },
    { x: landing(6) - 30, kind: "shield" },
    { x: landing(6), ledge: 3, kind: "grenadier" },
    { x: landing(6) + 40 },
    { x: landing(7), kind: "guard" },
    { x: landing(7) + 20, ledge: 4 },
    { x: landing(8) + 150, kind: "shield" },
    { x: landing(9), ledge: 5, kind: "grenadier" },
    { x: landing(9) + 30 },
    fromBehind(9),
    { x: landing(10) + 130, kind: "shield" },
    { x: landing(11) + 20, ledge: 6, kind: "grenadier" },
    { x: landing(11) + 10, kind: "guard" },
  ],
  crates: [
    { x: landing(0) + 35 },
    { x: landing(3) - 25, ledge: 1, hasBombs: true },
    { x: landing(5) + 35 },
    { x: landing(7) - 25, ledge: 4 },
    { x: landing(9) - 25, ledge: 5 },
  ],
  prisoners: [{ x: landing(4) - 20, ledge: 2, name: "MARTHA" }],
};

/** Up and down over the bastions of the outer wall. */
const RAMPARTS: Stage = {
  toughness: 3.1,
  fierceness: 1.45,
  width: 3300,
  checkpoints: [40, 700, 1250, 1880, 2620],
  ground: [
    { x: 0, y: 190 },
    { x: 320, y: 190 },
    { x: 460, y: 150 },
    { x: 840, y: 150 },
    { x: 980, y: 190 },
    { x: 1320, y: 190 },
    { x: 1520, y: 120 },
    { x: 1920, y: 120 },
    { x: 2040, y: 96 },
    { x: 2340, y: 96 },
    { x: 2580, y: 180 },
    { x: 2960, y: 180 },
    { x: 3020, y: 168 },
    { x: 3300, y: 168 },
  ],
  ledges: [
    { x: 500, y: 92, width: 100 },
    { x: 1050, y: 132, width: 90 },
    { x: 1140, y: 80, width: 90 },
    { x: 1560, y: 62, width: 90 },
    { x: 1680, y: 62, width: 100 },
    { x: 2080, y: 38, width: 90 },
    { x: 2190, y: -14, width: 90 },
    { x: 2710, y: 122, width: 100 },
    { x: 2820, y: 70, width: 80 },
    { x: 3080, y: 110, width: 100 },
  ],
  soldiers: [
    { x: 290, kind: "grenadier" },
    { x: 410, kind: "shield" },
    { x: 565, ledge: 0, kind: "grenadier" },
    { x: 830, kind: "gunner" },
    { x: 930, kind: "guard" },
    { x: 1095, ledge: 1 },
    { x: 1200, ledge: 2, kind: "grenadier" },
    { x: 1360, kind: "shield" },
    { x: 1460, kind: "guard" },
    { x: 1605, ledge: 3 },
    { x: 1700, kind: "gunner" },
    { x: 1745, ledge: 4, kind: "grenadier" },
    { x: 1780, kind: "guard" },
    { x: 1980 },
    { x: 2125, ledge: 5 },
    { x: 2250, ledge: 6, kind: "grenadier" },
    { x: 2260, kind: "gunner" },
    { x: 2320, kind: "guard" },
    { x: 2460, kind: "shield" },
    { x: 2775, ledge: 7, kind: "grenadier" },
    { x: 2740, kind: "shield" },
    { x: 2860, ledge: 8 },
    { x: 2890, kind: "gunner" },
    { x: 3040, kind: "guard" },
    { x: 3150, ledge: 9, kind: "grenadier" },
  ],
  crates: [
    { x: 200 },
    { x: 520, ledge: 0 },
    { x: 1698, ledge: 4, hasBombs: true },
    { x: 2920 },
    { x: 3098, ledge: 9 },
  ],
  prisoners: [{ x: 2207, ledge: 6, name: "XAVER" }],
};

/** Long ramps between broad floors, past the machinery: mostly up, with two on the way down. */
const RAMP = { floor: 230, run: 170, rise: 62 };
const RAMPS = [1, 1, 1, -1, 1, 1, 1, -1];
const rampsUp = (ramp: number) => RAMPS.slice(0, ramp + 1).reduce((sum, way) => sum + way, 0);
const rampX = (ramp: number) => 240 + ramp * (RAMP.run + RAMP.floor);
const floorY = (ramp: number) => 188 - rampsUp(ramp) * RAMP.rise;
const ramps = RAMPS.flatMap((_, ramp): GroundPoint[] => [
  { x: rampX(ramp), y: floorY(ramp - 1) },
  { x: rampX(ramp) + RAMP.run, y: floorY(ramp) },
]);
/** Where the floor after a ramp begins, counted from 0. */
const floorX = (ramp: number) => rampX(ramp) + RAMP.run;
const platform = (ramp: number, from: number, width: number) => ({ x: floorX(ramp) + from, y: floorY(ramp) - 56, width });

/** Up through the works of the great clock. */
const CLOCK_TOWER: Stage = {
  toughness: 3.9,
  fierceness: 1.6,
  width: 3440,
  checkpoints: [40, floorX(0) + 190, floorX(2) + 40, floorX(3) + 190, floorX(5) + 40, floorX(6) + 190],
  ground: [{ x: 0, y: 188 }, ...ramps],
  ledges: [
    platform(0, 90, 90),
    platform(1, 130, 90),
    platform(2, 40, 100),
    platform(3, 80, 90),
    platform(4, 60, 100),
    platform(5, 130, 90),
    platform(6, 40, 100),
    platform(7, 80, 90),
  ],
  soldiers: [
    { x: 300, kind: "shield" },
    { x: floorX(0) + 60, kind: "guard" },
    { x: floorX(0) + 135, ledge: 0, kind: "grenadier" },
    { x: floorX(1) + 60, kind: "shield" },
    { x: floorX(1) + 175, ledge: 1 },
    { x: floorX(1) + 200, kind: "gunner" },
    { x: floorX(2) + 90, ledge: 2, kind: "grenadier" },
    { x: floorX(2) + 170, kind: "guard" },
    { x: floorX(2) + 125, ambush: floorX(2) + 300 },
    { x: floorX(3) + 60, kind: "shield" },
    { x: floorX(3) + 125, ledge: 3, kind: "grenadier" },
    { x: floorX(4) + 60, kind: "guard" },
    { x: floorX(4) + 110, ledge: 4 },
    { x: floorX(4) + 200, kind: "gunner" },
    { x: floorX(5) + 150, kind: "guard" },
    { x: floorX(5) + 175, ledge: 5, kind: "grenadier" },
    { x: floorX(6) + 30, kind: "shield" },
    { x: floorX(6) + 90, ledge: 6, kind: "grenadier" },
    { x: floorX(6) + 100, kind: "guard" },
    { x: floorX(7) + 40, kind: "shield" },
    { x: floorX(7) + 125, ledge: 7, kind: "grenadier" },
    { x: floorX(7) + 150, kind: "guard" },
  ],
  crates: [
    { x: floorX(0) + 105, ledge: 0 },
    { x: floorX(2) + 55, ledge: 2, hasBombs: true },
    { x: floorX(3) + 95, ledge: 3 },
    { x: floorX(5) + 145, ledge: 5 },
    { x: floorX(7) + 95, ledge: 7 },
  ],
  prisoners: [{ x: floorX(4) + 75, ledge: 4, name: "THE CLOCKMAKER" }],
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
