import { canBeHurt, HEAD_HEIGHT, hurtHero, lobGrenade, shootAtHero } from "./combat";
import { canBeHit, newTarget, stepConditions, type Target } from "./damage";
import { groundAt, type Stage } from "./stage";
import type { Facing, World } from "./world";

type Attack = "salvo" | "mortar" | "charge";

/** The boss, in steam-powered armor. */
export interface Commander extends Target {
  x: number;
  y: number;
  facing: Facing;
  phase: 1 | 2 | 3;
  /** Warning comes before every attack, and resting after it. */
  state: "waiting" | "walking" | "warning" | "attacking" | "resting" | "dying" | "beaten";
  attack: Attack;
  timer: number;
  shotsLeft: number;
  attacksMade: number;
  /** Whether this charge has struck the hero already. */
  hasStruck: boolean;
}

export const COMMANDER_HEALTH = 3600;
export const COMMANDER_HEIGHT = 62;
export const COMMANDER_HALF_WIDTH = 18;
export const COMMANDER_WARNING_SECONDS = 0.8;
export const COMMANDER_DYING_SECONDS = 2.6;
const POINTS = 5000;

/** Each phase opens with its own attack and then mixes in the earlier ones. */
const PHASES: Record<Commander["phase"], Attack[]> = {
  1: ["salvo"],
  2: ["mortar", "salvo"],
  3: ["charge", "mortar", "charge", "salvo"],
};

const SIGHT = 290;
const WALK_SPEED = 44;
const WALK_SECONDS = 1.1;
const REST_SECONDS = 0.9;
const SALVO = { shots: 4, gap: 0.24 };
const MORTAR = { shots: 3, gap: 0.22, spread: 52 };
const CHARGE_SPEED = 235;
const CHARGE_DAMAGE = 55;
/** After running into the wall he needs a moment, which is the best time to shoot. */
const CHARGE_REST_SECONDS = 1.6;
const WALL_DISTANCE = 40;
/** A hero higher than this is out of a charge's reach. */
const CHARGE_REACH = 46;
const BLAST_GAP_SECONDS = 0.22;

export function createCommander(stage: Stage): Commander | undefined {
  if (stage.commander === undefined) return undefined;
  return {
    x: stage.commander,
    y: groundAt(stage, stage.commander),
    facing: -1,
    ...newTarget(COMMANDER_HEALTH),
    phase: 1,
    state: "waiting",
    attack: "salvo",
    timer: 0,
    shotsLeft: 0,
    attacksMade: 0,
    hasStruck: false,
  };
}

export function stepCommander(world: World, commander: Commander, dt: number): void {
  const { hero } = world;
  if (commander.state === "beaten") return;
  if (commander.state !== "dying") {
    dt *= stepConditions(world, commander, dt);
    // The fire may just have finished him.
    if (!canBeHit(commander)) return;
  }
  const before = commander.timer;
  commander.timer = Math.max(0, commander.timer - dt);
  switch (commander.state) {
    case "waiting":
      if (!hero.dead && Math.abs(hero.x - commander.x) < SIGHT) startWalking(commander);
      return;
    case "walking":
      if (hero.dead) return;
      commander.facing = hero.x > commander.x ? 1 : -1;
      if (Math.abs(hero.x - commander.x) > 70) commander.x += commander.facing * WALK_SPEED * dt;
      if (commander.timer === 0) startWarning(commander);
      return;
    case "warning":
      if (commander.timer === 0) startAttack(commander);
      return;
    case "attacking":
      if (commander.attack === "charge") charge(world, commander, dt);
      else if (commander.timer === 0) fireNext(world, commander);
      return;
    case "resting":
      if (commander.timer === 0) startWalking(commander);
      return;
    case "dying":
      if (Math.floor(before / BLAST_GAP_SECONDS) !== Math.floor(commander.timer / BLAST_GAP_SECONDS)) {
        const step = Math.floor(commander.timer / BLAST_GAP_SECONDS);
        world.impacts.push({
          x: commander.x + ((step * 17) % 40) - 20,
          y: commander.y - 8 - ((step * 23) % 50),
          on: "explosion",
          radius: 27,
        });
      }
      if (commander.timer === 0) commander.state = "beaten";
  }
}

/** Moves the commander to his next phase, or ends the fight, after he has lost health. */
export function updateCommander(world: World, commander: Commander): void {
  const phase = commander.health > (COMMANDER_HEALTH * 2) / 3 ? 1 : commander.health > COMMANDER_HEALTH / 3 ? 2 : 3;
  if (phase !== commander.phase) {
    commander.phase = phase;
    commander.attacksMade = 0;
  }
  if (commander.health > 0) return;
  commander.state = "dying";
  commander.timer = COMMANDER_DYING_SECONDS;
  world.score += POINTS;
  world.bullets = world.bullets.filter((bullet) => bullet.from === "hero");
  world.grenades = [];
}

function startWalking(commander: Commander): void {
  commander.state = "walking";
  commander.timer = WALK_SECONDS;
}

function startWarning(commander: Commander): void {
  const attacks = PHASES[commander.phase];
  commander.attack = attacks[commander.attacksMade % attacks.length] ?? "salvo";
  commander.attacksMade += 1;
  commander.state = "warning";
  commander.timer = COMMANDER_WARNING_SECONDS;
}

function startAttack(commander: Commander): void {
  commander.state = "attacking";
  commander.timer = 0;
  commander.hasStruck = false;
  commander.shotsLeft = commander.attack === "mortar" ? MORTAR.shots : SALVO.shots;
}

function rest(commander: Commander, seconds: number): void {
  commander.state = "resting";
  commander.timer = seconds;
}

function fireNext(world: World, commander: Commander): void {
  const { x, y, facing, attack } = commander;
  commander.shotsLeft -= 1;
  if (attack === "mortar") {
    const offset = (commander.shotsLeft - 1) * MORTAR.spread;
    const targetX = Math.min(Math.max(world.hero.x + offset, 12), world.stage.width - 12);
    lobGrenade(world, "mortar", { x: x - facing * 10, y: y - COMMANDER_HEIGHT }, targetX);
    commander.timer = MORTAR.gap;
  } else {
    shootAtHero(world, "commander", commander, { x: x + facing * 34, y: y - HEAD_HEIGHT });
    commander.timer = SALVO.gap;
  }
  if (commander.shotsLeft === 0) rest(commander, REST_SECONDS);
}

function charge(world: World, commander: Commander, dt: number): void {
  const { hero, stage } = world;
  commander.x += commander.facing * CHARGE_SPEED * dt;
  const reached = Math.abs(hero.x - commander.x) < COMMANDER_HALF_WIDTH + 6 && hero.y > commander.y - CHARGE_REACH;
  if (reached && !commander.hasStruck && canBeHurt(hero)) {
    commander.hasStruck = true;
    hurtHero(world, hero.x, hero.y - 18, CHARGE_DAMAGE);
  }
  const wall = commander.facing > 0 ? stage.width - WALL_DISTANCE : WALL_DISTANCE;
  if ((commander.x - wall) * commander.facing < 0) return;
  commander.x = wall;
  world.impacts.push({ x: wall + commander.facing * COMMANDER_HALF_WIDTH, y: commander.y - 30, on: "wall" });
  rest(commander, CHARGE_REST_SECONDS);
}
