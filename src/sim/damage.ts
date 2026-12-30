import { COMMANDER_HALF_WIDTH, COMMANDER_HEIGHT, updateCommander, type Commander } from "./commander";
import { STANDING_HEIGHT } from "./combat";
import { CRATE_HALF_WIDTH, hurtCrate } from "./finds";
import { DYING_SECONDS, SOLDIERS, type Soldier } from "./soldiers";
import { HALF_WIDTH } from "./stage";
import type { Impact, World } from "./world";

/** What every enemy has that can be hurt. */
export interface Target {
  health: number;
  maxHealth: number;
  burnTimer: number;
  chillTimer: number;
  /** Counts down after a hit, for drawing. */
  hurtTimer: number;
}

export const HURT_SECONDS = 0.08;
const BURN_SECONDS = 3;
const BURN_TICK_SECONDS = 0.5;
const CHILL_SECONDS = 2;
const RHYTHM_SECONDS = 3;
const CLOSE_DISTANCE = 70;
const TOUGH_HEALTH = 100;
const LAST_STAND_HEALTH = 40;
const BURST_RADIUS = 30;
const BURST_GAP_SECONDS = 1;

export function newTarget(health: number): Target {
  return { health, maxHealth: health, burnTimer: 0, chillTimer: 0, hurtTimer: 0 };
}

interface Hit {
  x: number;
  y: number;
  damage: number;
  critical?: boolean;
}

const isCommander = (enemy: Soldier | Commander): enemy is Commander => "phase" in enemy;

export function canBeHit({ state }: Soldier | Commander): boolean {
  return state !== "dying" && state !== "hidden" && state !== "beaten";
}

/** Applies the hit of a bullet or the knife, with the bonuses and side effects that upgrades add. */
export function hitWithWeapon(world: World, enemy: Soldier | Commander, hit: Hit): void {
  const { hero, stats } = world;
  let share = 1;
  if (Math.abs(enemy.x - hero.x) < CLOSE_DISTANCE) share += stats.closeBonus;
  if (enemy.maxHealth >= TOUGH_HEALTH) share += stats.toughBonus;
  if (hero.health < LAST_STAND_HEALTH) share += stats.lastStandBonus;
  if (stats.burn > 0) {
    // A new fire waits for its first tick. One that is burning already just lasts longer.
    enemy.burnTimer = enemy.burnTimer > 0 ? BURN_SECONDS + (enemy.burnTimer % BURN_TICK_SECONDS) : BURN_SECONDS;
  }
  if (stats.chill > 0) enemy.chillTimer = CHILL_SECONDS;
  hurtEnemy(world, enemy, { ...hit, damage: hit.damage * share }, isCommander(enemy) ? "commander" : "armor");
  if (stats.burst > 0 && hero.burstTimer === 0) {
    hero.burstTimer = BURST_GAP_SECONDS;
    explode(world, hit.x, hit.y, BURST_RADIUS, stats.burst, "burst");
  }
}

export function hurtEnemy(world: World, enemy: Soldier | Commander, hit: Hit, on: Impact["on"]): void {
  if (!canBeHit(enemy)) return;
  const { x, y, damage, critical = false } = hit;
  enemy.health = Math.max(0, enemy.health - damage);
  enemy.hurtTimer = HURT_SECONDS;
  const killed = enemy.health === 0;
  if (killed) {
    world.tally.kills += 1;
    world.tally.shotsNeeded += Math.ceil(enemy.maxHealth / (world.stats.damage * world.stats.bullets));
  }
  world.impacts.push({ x, y, on: killed && !isCommander(enemy) ? "soldier" : on, damage, critical, target: enemy });
  if (isCommander(enemy)) {
    updateCommander(world, enemy);
  } else if (killed) {
    enemy.state = "dying";
    enemy.timer = DYING_SECONDS;
    world.score += SOLDIERS[enemy.kind].points;
  }
  if (!killed) return;
  const { hero, stats } = world;
  if (!hero.dead) hero.health = Math.min(stats.maxHealth, hero.health + stats.healPerKill);
  if (stats.rhythmBonus > 0) hero.rhythmTimer = RHYTHM_SECONDS;
}

/** Hurts every enemy, gate and crate in reach. Shields don't help. */
export function explode(
  world: World,
  x: number,
  y: number,
  radius: number,
  damage: number,
  on: "explosion" | "burst" = "explosion",
): void {
  world.impacts.push({ x, y, on, radius });
  const enemies = [
    ...world.soldiers.map((enemy) => ({ enemy, height: STANDING_HEIGHT, halfWidth: HALF_WIDTH })),
    ...(world.commander
      ? [{ enemy: world.commander, height: COMMANDER_HEIGHT, halfWidth: COMMANDER_HALF_WIDTH }]
      : []),
  ];
  for (const { enemy, height, halfWidth } of enemies) {
    const dx = Math.max(0, Math.abs(enemy.x - x) - halfWidth);
    const dy = Math.max(0, y - enemy.y, enemy.y - height - y);
    if (Math.hypot(dx, dy) < radius) hurtEnemy(world, enemy, { x: enemy.x, y: enemy.y - height * 0.6, damage }, "burn");
  }
  for (const gate of world.gates) if (Math.abs(gate.x - x) < radius + HALF_WIDTH) hurtGate(world, gate, damage, y);
  for (const crate of world.crates) {
    if (Math.hypot(Math.max(0, Math.abs(crate.x - x) - CRATE_HALF_WIDTH), crate.y - y) < radius) hurtCrate(world, crate, damage, y);
  }
}

/** Returns whether the gate broke. */
export function hurtGate(world: World, gate: World["gates"][number], damage: number, y: number): boolean {
  gate.health -= damage;
  if (gate.health > 0) return false;
  world.gates = world.gates.filter((other) => other !== gate);
  world.impacts.push({ x: gate.x, y, on: "gateBroken" });
  return true;
}

/** Runs an enemy's fire and chill. Returns how fast time passes for that enemy, from 0 to 1. */
export function stepConditions(world: World, enemy: Soldier | Commander, dt: number): number {
  enemy.hurtTimer = Math.max(0, enemy.hurtTimer - dt);
  enemy.chillTimer = Math.max(0, enemy.chillTimer - dt);
  if (enemy.burnTimer > 0) {
    const before = Math.ceil(enemy.burnTimer / BURN_TICK_SECONDS);
    enemy.burnTimer = Math.max(0, enemy.burnTimer - dt);
    if (Math.ceil(enemy.burnTimer / BURN_TICK_SECONDS) < before) {
      const height = isCommander(enemy) ? COMMANDER_HEIGHT : STANDING_HEIGHT;
      const damage = world.stats.burn * BURN_TICK_SECONDS;
      hurtEnemy(world, enemy, { x: enemy.x, y: enemy.y - height * 0.6, damage }, "burn");
    }
  }
  if (enemy.chillTimer === 0) return 1;
  // The commander's boilers keep him warmer than his soldiers.
  return 1 - world.stats.chill * (isCommander(enemy) ? 0.5 : 1);
}
