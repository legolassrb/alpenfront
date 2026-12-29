export const GUN_IDS = ["rifle", "machineGun", "shotgun", "marksman", "revolver", "flamethrower"] as const;
export type GunId = (typeof GUN_IDS)[number];

export interface Gun {
  name: string;
  text: string;
  /** Health taken by each bullet, before luck. */
  damage: number;
  shotsPerSecond: number;
  /** How far a bullet flies. */
  range: number;
  bulletSpeed: number;
  /** Bullets in each shot, spread over this angle in degrees. A single bullet strays within it at random. */
  bullets: number;
  spread: number;
  /** From 0 to 1. */
  criticalChance: number;
  /** How many enemies a bullet passes through before it stops. */
  pierce: number;
}

/** They do similar damage per second, and more at short range, where it is dangerous. The choice is about how to fight. */
export const GUNS: Record<GunId, Gun> = {
  rifle: {
    name: "RIFLE",
    text: "GOOD AT EVERYTHING",
    damage: 20,
    shotsPerSecond: 5,
    range: 200,
    bulletSpeed: 330,
    bullets: 1,
    spread: 0,
    criticalChance: 0.1,
    pierce: 0,
  },
  machineGun: {
    name: "MACHINE GUN",
    text: "LIGHT HITS, VERY FAST",
    damage: 9,
    shotsPerSecond: 11,
    range: 190,
    bulletSpeed: 360,
    bullets: 1,
    spread: 6,
    criticalChance: 0.05,
    pierce: 0,
  },
  shotgun: {
    name: "SHOTGUN",
    text: "SIX PELLETS, BEST UP CLOSE",
    damage: 16,
    shotsPerSecond: 1.6,
    range: 130,
    bulletSpeed: 340,
    bullets: 6,
    spread: 18,
    criticalChance: 0.05,
    pierce: 0,
  },
  marksman: {
    name: "LONG RIFLE",
    text: "SLOW AND HEAVY, HITS TWO IN A ROW",
    damage: 75,
    shotsPerSecond: 1.3,
    range: 340,
    bulletSpeed: 560,
    bullets: 1,
    spread: 0,
    criticalChance: 0.2,
    pierce: 1,
  },
  revolver: {
    name: "REVOLVER",
    text: "STRONG, WITH MANY CRITICAL HITS",
    damage: 27,
    shotsPerSecond: 3,
    range: 165,
    bulletSpeed: 330,
    bullets: 1,
    spread: 0,
    criticalChance: 0.3,
    pierce: 0,
  },
  flamethrower: {
    name: "FLAMETHROWER",
    text: "SHORT RANGE, BURNS THROUGH EVERYONE",
    damage: 8,
    shotsPerSecond: 20,
    range: 100,
    bulletSpeed: 190,
    bullets: 1,
    spread: 14,
    criticalChance: 0.03,
    pierce: 99,
  },
};

export const isGunId = (value: unknown): value is GunId => GUN_IDS.includes(value as GunId);
