import { touches } from "./combat";
import type { Impact, World } from "./world";
import { floorBelow, groundAt, type FindSpawn, type Stage } from "./stage";

/** A box that breaks when hit. It never blocks the way, and always holds a medal. */
export interface Crate {
  x: number;
  y: number;
  health: number;
  /** Whether it also holds bombs, for a hero who can throw them. */
  hasBombs: boolean;
  /** Counts down after a hit, for drawing. */
  hurtTimer: number;
}

/** Something that fell out of a crate and waits to be picked up. */
export interface Pickup {
  kind: "medal" | "bombs";
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
}

export interface Prisoner {
  name: string;
  x: number;
  y: number;
  isFree: boolean;
}

export const MEDAL_POINTS = 250;
export const PRISONER_POINTS = 500;
export const CRATE_HEIGHT = 26;
export const CRATE_HALF_WIDTH = 10;
const CRATE_HEALTH = 30;
const CRATE_HURT_SECONDS = 0.08;
const BOMBS_PER_CRATE = 2;

const PICKUP_GRAVITY = 420;
const PICKUP_JUMP = 130;
/** How far medals and bombs fly apart. */
const PICKUP_DRIFT = 14;
/** What falls out can be seen for a moment before it is taken. */
const PICKUP_WAIT_SECONDS = 0.3;
/** How close the hero must come to pick something up or cut a prisoner loose. */
const REACH = 14;
const REACH_HEIGHT = 30;

const heightOf = (stage: Stage, { x, ledge }: FindSpawn) =>
  (ledge === undefined ? undefined : stage.ledges[ledge]?.y) ?? groundAt(stage, x);

export function createCrates(stage: Stage, isPresent: (spawn: FindSpawn) => boolean): Crate[] {
  return (stage.crates ?? []).filter(isPresent).map((spawn) => ({
    x: spawn.x,
    y: heightOf(stage, spawn),
    health: CRATE_HEALTH,
    hasBombs: spawn.hasBombs ?? false,
    hurtTimer: 0,
  }));
}

export function createPrisoners(stage: Stage, isPresent: (spawn: FindSpawn) => boolean): Prisoner[] {
  return (stage.prisoners ?? [])
    .filter(isPresent)
    .map((spawn) => ({ name: spawn.name, x: spawn.x, y: heightOf(stage, spawn), isFree: false }));
}

export function hurtCrate(world: World, crate: Crate, damage: number, y: number): void {
  if (crate.health <= 0) return;
  crate.health -= damage;
  crate.hurtTimer = CRATE_HURT_SECONDS;
  if (crate.health > 0) {
    world.impacts.push({ x: crate.x, y, on: "crate" });
    return;
  }
  world.crates = world.crates.filter((other) => other !== crate);
  // Shots spent on crates shouldn't spoil the bonus for aim.
  world.tally.shotsNeeded += Math.ceil(CRATE_HEALTH / (world.stats.damage * world.stats.bullets));
  world.impacts.push({ x: crate.x, y: crate.y - CRATE_HEIGHT / 2, on: "crateBroken" });
  drop(world, "medal", crate, -1);
  if (crate.hasBombs && world.stats.bombs > 0) drop(world, "bombs", crate, 1);
}

function drop(world: World, kind: Pickup["kind"], { x, y }: Crate, side: number): void {
  world.pickups.push({ kind, x, y: y - 8, vx: side * PICKUP_DRIFT, vy: -PICKUP_JUMP, age: 0 });
}

/** Lets fallen things drop to the floor, and the hero collect them and free prisoners. */
export function stepFinds(world: World, dt: number): void {
  const { hero, stage, tally } = world;
  const isInReach = (at: { x: number; y: number }) =>
    !hero.dead && Math.abs(at.x - hero.x) < REACH && Math.abs(at.y - hero.y) < REACH_HEIGHT;

  for (const crate of world.crates) crate.hurtTimer = Math.max(0, crate.hurtTimer - dt);
  world.pickups = world.pickups.filter((pickup) => {
    pickup.age += dt;
    const floor = floorBelow(stage, pickup.x, pickup.y);
    pickup.vy += PICKUP_GRAVITY * dt;
    pickup.x += pickup.vx * dt;
    pickup.y += pickup.vy * dt;
    if (pickup.vy > 0 && pickup.y >= floor) Object.assign(pickup, { y: floor, vx: 0, vy: 0 });
    if (pickup.age < PICKUP_WAIT_SECONDS || !isInReach(pickup)) return true;
    const found: Impact = { x: pickup.x, y: pickup.y - 10, on: pickup.kind };
    if (pickup.kind === "medal") {
      tally.medals += 1;
      world.score += MEDAL_POINTS;
      world.impacts.push({ ...found, points: MEDAL_POINTS });
    } else {
      world.bombs += BOMBS_PER_CRATE;
      world.impacts.push({ ...found, points: BOMBS_PER_CRATE });
    }
    return false;
  });

  for (const prisoner of world.prisoners) {
    if (prisoner.isFree || !isInReach(prisoner)) continue;
    prisoner.isFree = true;
    world.freed = [...world.freed, prisoner.name];
    world.score += PRISONER_POINTS;
    world.impacts.push({ x: prisoner.x, y: prisoner.y - 30, on: "freed", points: PRISONER_POINTS, name: prisoner.name });
  }
}

export const touchesCrate = (point: { x: number; y: number }, { x, y }: Crate) =>
  touches(point, x, y, CRATE_HEIGHT, CRATE_HALF_WIDTH);
