import {
  COMMANDER_HALF_WIDTH,
  COMMANDER_HEIGHT,
  createCommander,
  stepCommander,
  type Commander,
} from "./commander";
import {
  canBeHurt,
  heroHeight,
  hurtHero,
  STANDING_HEIGHT,
  stepGrenades,
  throwBomb,
  touches,
  withLuck,
} from "./combat";
import { canBeHit, hitWithWeapon, hurtGate } from "./damage";
import { createCrates, createPrisoners, hurtCrate, stepFinds, touchesCrate, type Crate, type Pickup, type Prisoner } from "./finds";
import type { GunId } from "./guns";
import { KNIFE_SECONDS, useKnife } from "./knife";
import { addTallies, awardBonuses, bonusOf, newTally, type Tally } from "./score";
import { createSoldiers, shieldIsUp, stepSoldier, type Soldier } from "./soldiers";
import { floorBelow, groundAt, HALF_WIDTH, type GateSpawn, type SoldierKind, type Stage } from "./stage";
import { DEFAULT_LOADOUT, statsFor, type Loadout, type Stats } from "./upgrades";

/** The keys held during one step. */
export interface Input {
  left: boolean;
  right: boolean;
  up: boolean;
  down: boolean;
  jump: boolean;
  shoot: boolean;
  bomb: boolean;
}

export type Facing = 1 | -1;
export type Aim = "forward" | "up" | "down";

/** Positions are in pixels, with y at the feet. Speeds are per second, and timers count down in seconds. */
export interface Hero {
  x: number;
  y: number;
  vx: number;
  vy: number;
  facing: Facing;
  aim: Aim;
  grounded: boolean;
  crouching: boolean;
  dead: boolean;
  respawnTimer: number;
  health: number;
  /** Counts down after a hit, for drawing. */
  hurtTimer: number;
  safeTimer: number;
  /** Time until the next shot. Just below zero, it makes up for steps that don't divide evenly. */
  shotTimer: number;
  /** Counts down from each shot, for drawing. */
  firingTimer: number;
  /** Counts down from each stab, for drawing. */
  knifeTimer: number;
  shotsFired: number;
  /** Faster fire after a kill, and the wait between explosive hits. Both need an upgrade. */
  rhythmTimer: number;
  burstTimer: number;
  /** Jumps left before the hero has to land. */
  jumpsLeft: number;
  coyoteTimer: number;
  jumpBuffer: number;
  jumpHeld: boolean;
  bombHeld: boolean;
}

export interface Bullet {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  from: "hero" | "legion";
  damage: number;
  /** The rest is only for the hero's bullets. */
  critical?: boolean;
  gun?: GunId;
  /** How many more enemies and crates it can pass through, and those it has struck. */
  pierce?: number;
  struck?: object[];
}

export interface Grenade {
  x: number;
  y: number;
  vx: number;
  vy: number;
  landed: boolean;
  /** Seconds until it goes off, once it has landed. */
  fuse: number;
  from: "hero" | "legion";
  damage: number;
  radius: number;
  /** Small bombs that fly out when it goes off. */
  pieces: number;
}

export type Attacker = SoldierKind | "commander" | "mortar";

/** An attack that has just begun, for sound. Added and cleared in the same way as impacts. */
export interface AttackStart {
  by: Attacker | "bomb" | "knife";
  x: number;
  y: number;
}

/** Where something struck, for drawing. The simulation adds these, and the drawing code clears them. */
export interface Impact {
  x: number;
  y: number;
  on:
    | "soldier"
    | "armor"
    | "burn"
    | "shield"
    | "gate"
    | "gateBroken"
    | "commander"
    | "hero"
    | "heroHurt"
    | "ground"
    | "wall"
    | "explosion"
    | "burst"
    | "crate"
    | "crateBroken"
    | "medal"
    | "bombs"
    | "freed";
  /** Health lost, and by whom. */
  damage?: number;
  critical?: boolean;
  target?: object;
  /** The size of an explosion. */
  radius?: number;
  /** What a find brought: points, or a number of bombs. */
  points?: number;
  /** The prisoner who was freed. */
  name?: string;
}

/** What a saved run needs: where the hero returns, and the score held on getting there. */
export interface RunProgress {
  checkpoint: number;
  score: number;
  /** What was counted in this stage so far, and in the stages before it. Older saved runs have neither. */
  tally?: Tally;
  total?: Tally;
  /** Credits left, and the prisoners freed during the run. Older saved runs have neither. */
  credits?: number;
  freed?: string[];
}

export interface World {
  stage: Stage;
  /** With no health left, the game waits for the player to use a credit or give up. */
  status: "playing" | "offeringCredit" | "gameOver" | "cleared";
  hero: Hero;
  soldiers: Soldier[];
  commander: Commander | undefined;
  /** The gates still standing. */
  gates: GateSpawn[];
  /** The crates still whole, and what has fallen out of the others. */
  crates: Crate[];
  pickups: Pickup[];
  prisoners: Prisoner[];
  /** Names of the prisoners freed during the whole run. */
  freed: string[];
  bullets: Bullet[];
  grenades: Grenade[];
  impacts: Impact[];
  attacks: AttackStart[];
  credits: number;
  score: number;
  tally: Tally;
  total: Tally;
  /** What the hero fights with, after upgrades. */
  stats: Stats;
  gun: GunId;
  bombs: number;
  random: () => number;
  /** Replaced by a new object each time the hero reaches a checkpoint. */
  progress: RunProgress;
}

/** How far feet may drop in one step and still follow the ground downhill. */
const SLOPE_REACH = 4;

/** How far down a slope the hero looks when aiming. */
const LOOK_DOWNHILL = [30, 60, 90, 110];

const JUMP_SPEED = 325;
const GRAVITY = 800;
/** Letting go of jump early caps the remaining upward speed, which gives a short hop. */
const HOP_SPEED = 110;
/** Grace periods that make jumps forgiving: just after leaving an edge, and just before landing. */
const COYOTE_SECONDS = 0.08;
const JUMP_BUFFER_SECONDS = 0.1;

export const FIRING_SECONDS = 0.07;
export const STAB_SECONDS = 0.16;
/** How far to the side an extra bullet flies, in degrees. */
const EXTRA_BULLET_ANGLE = 5;
/** Health given back at each checkpoint. */
const CHECKPOINT_HEALTH = 50;

const SAFE_SECONDS = 2;
export const STARTING_CREDITS = 3;
/** How far in front of a gate the hero has to stop, which leaves room for the rifle. */
const GATE_DISTANCE = 24;

function createHero(stage: Stage, x: number, safeTimer: number, stats: Stats): Hero {
  return {
    x,
    y: groundAt(stage, x),
    vx: 0,
    vy: 0,
    facing: 1,
    aim: "forward",
    grounded: true,
    crouching: false,
    dead: false,
    respawnTimer: 0,
    health: stats.maxHealth,
    hurtTimer: 0,
    safeTimer,
    shotTimer: 0,
    firingTimer: 0,
    knifeTimer: 0,
    shotsFired: 0,
    rhythmTimer: 0,
    burstTimer: 0,
    jumpsLeft: stats.jumps,
    coyoteTimer: 0,
    jumpBuffer: 0,
    jumpHeld: false,
    bombHeld: false,
  };
}

/** Luck that comes out the same every time, which keeps tests and the demo repeatable. */
function seededRandom(): () => number {
  let seed = 1;
  return () => {
    seed = (seed * 48271) % 2147483647;
    return seed / 2147483647;
  };
}

/** Starts a stage from the beginning, or from saved progress with the enemies behind it gone. */
export function createWorld(
  stage: Stage,
  saved?: RunProgress,
  loadout: Loadout = DEFAULT_LOADOUT,
  random: () => number = seededRandom(),
): World {
  const stats = statsFor(loadout);
  const start = stage.checkpoints[0] ?? 40;
  // Checkpoints move when a stage is laid out anew. A run saved before that returns to the last one it had passed.
  const checkpoint = stage.checkpoints.filter((x) => x <= (saved?.checkpoint ?? start)).at(-1) ?? start;
  const progress: RunProgress = saved ? { ...saved, checkpoint } : { checkpoint, score: 0 };
  const isAhead = ({ x }: { x: number }) => !saved || x > checkpoint;
  const soldiers = createSoldiers(stage, isAhead);
  const crates = createCrates(stage, isAhead);
  const freed = progress.freed ?? [];
  const prisoners = createPrisoners(stage, isAhead).filter(({ name }) => !freed.includes(name));
  const commander = createCommander(stage);
  return {
    stage,
    status: "playing",
    hero: createHero(stage, progress.checkpoint, saved ? SAFE_SECONDS : 0, stats),
    soldiers,
    commander,
    gates: (stage.gates ?? []).filter(({ x }) => x > progress.checkpoint).map((gate) => ({ ...gate })),
    crates,
    pickups: [],
    prisoners,
    freed,
    bullets: [],
    grenades: [],
    impacts: [],
    attacks: [],
    credits: progress.credits ?? STARTING_CREDITS,
    score: progress.score,
    // Runs saved by older versions didn't count everything, so the rest is filled in.
    tally: {
      ...newTally({ enemies: soldiers.length + (commander ? 1 : 0), medalsHidden: crates.length, prisoners: prisoners.length }),
      ...progress.tally,
    },
    total: { ...newTally(), ...progress.total },
    stats,
    gun: loadout.gun,
    bombs: stats.bombs,
    random,
    progress,
  };
}

/** What the hero carries into the next stage. Every stage starts with full health. */
export function progressInto(next: Stage, world: World): RunProgress {
  return {
    checkpoint: next.checkpoints[0] ?? 40,
    score: world.score,
    total: addTallies(world.total, world.tally),
    credits: world.credits,
    freed: world.freed,
  };
}

/** Advances the world in place by one step. */
export function stepWorld(world: World, input: Input, dt: number): void {
  if (world.status !== "playing") return;
  world.tally.seconds += dt;

  if (world.hero.dead) {
    stepDeath(world, dt);
  } else {
    stepHero(world, input, dt);
  }
  for (const soldier of world.soldiers) stepSoldier(world, soldier, dt);
  if (world.commander) stepCommander(world, world.commander, dt);
  stepBullets(world, dt);
  stepGrenades(world, dt);
  stepFinds(world, dt);
  if (hasCleared(world)) {
    world.status = "cleared";
    awardBonuses(world.tally, world.stage.width);
    world.score += bonusOf(world.tally);
  }

  world.soldiers = world.soldiers.filter((soldier) => soldier.state !== "dying" || soldier.timer > 0);
  world.bullets = world.bullets.filter((b) => b.life > 0);
}

function hasCleared({ hero, stage, commander }: World): boolean {
  if (hero.dead) return false;
  return commander ? commander.state === "beaten" : hero.x >= stage.width - 40;
}

function stepDeath(world: World, dt: number): void {
  world.hero.respawnTimer -= dt;
  fall(world.stage, world.hero, dt);
  if (world.hero.respawnTimer > 0) return;
  world.status = world.credits > 0 ? "offeringCredit" : "gameOver";
}

/** Uses a credit to carry on from the latest checkpoint, with full health and all upgrades. */
export function useCredit(world: World): void {
  if (world.status !== "offeringCredit") return;
  world.credits -= 1;
  world.status = "playing";
  // Saved at once, so that closing the game doesn't bring the credit back.
  world.progress = { ...world.progress, credits: world.credits };
  returnToCheckpoint(world);
}

export function declineCredit(world: World): void {
  if (world.status === "offeringCredit") world.status = "gameOver";
}

function returnToCheckpoint(world: World): void {
  world.hero = createHero(world.stage, world.progress.checkpoint, SAFE_SECONDS, world.stats);
  world.bombs = world.stats.bombs;
  world.bullets = [];
  world.grenades = [];
}

function stepHero(world: World, input: Input, dt: number): void {
  const { hero, stage, stats } = world;
  for (const timer of ["safeTimer", "hurtTimer", "firingTimer", "knifeTimer", "rhythmTimer", "burstTimer"] as const) {
    hero[timer] = Math.max(0, hero[timer] - dt);
  }
  hero.shotTimer = Math.max(-dt, hero.shotTimer - dt);

  const direction = Number(input.right) - Number(input.left);
  if (direction !== 0) hero.facing = direction > 0 ? 1 : -1;
  hero.crouching = hero.grounded && input.down;
  hero.vx = hero.crouching ? 0 : direction * stats.runSpeed;
  hero.x = Math.min(Math.max(hero.x + hero.vx * dt, 8), stage.width - 8);
  for (const { x } of world.gates) {
    if (Math.abs(hero.x - x) < GATE_DISTANCE) hero.x = hero.x < x ? x - GATE_DISTANCE : x + GATE_DISTANCE;
  }

  hero.coyoteTimer = hero.grounded ? COYOTE_SECONDS : Math.max(0, hero.coyoteTimer - dt);
  const jumpPressed = input.jump && !hero.jumpHeld;
  hero.jumpBuffer = jumpPressed ? JUMP_BUFFER_SECONDS : Math.max(0, hero.jumpBuffer - dt);
  hero.jumpHeld = input.jump;
  if (hero.coyoteTimer > 0) hero.jumpsLeft = stats.jumps;
  // Without the ground beneath, only a jump in the air is left.
  else hero.jumpsLeft = Math.min(hero.jumpsLeft, stats.jumps - 1);
  const canJump = hero.coyoteTimer > 0 || (jumpPressed && hero.jumpsLeft > 0);
  if (hero.jumpBuffer > 0 && canJump) {
    hero.vy = -JUMP_SPEED;
    hero.jumpsLeft -= 1;
    hero.jumpBuffer = 0;
    hero.coyoteTimer = 0;
  }
  if (!input.jump && hero.vy < -HOP_SPEED) hero.vy = -HOP_SPEED;

  fall(stage, hero, dt);
  if (!hero.grounded) hero.crouching = false;

  hero.aim = input.up ? "up" : input.down && !hero.grounded ? "down" : "forward";
  // Rounding can leave a trace of time on the timer.
  if (input.shoot && hero.shotTimer < 1e-6) {
    const rhythm = hero.rhythmTimer > 0 ? 1 + stats.rhythmBonus : 1;
    // Point-blank shooting becomes a knife attack.
    if (useKnife(world, () => drawCritical(world))) {
      hero.knifeTimer = STAB_SECONDS;
      hero.shotTimer += KNIFE_SECONDS / rhythm;
    } else {
      hero.shotTimer += 1 / (stats.shotsPerSecond * rhythm);
      fireGun(world);
    }
  }
  if (input.bomb && !hero.bombHeld) throwBomb(world);
  hero.bombHeld = input.bomb;

  for (const checkpoint of stage.checkpoints) {
    if (hero.x >= checkpoint && checkpoint > world.progress.checkpoint) {
      const { score, tally, total, credits, freed } = world;
      world.progress = { checkpoint, score, tally: { ...tally }, total, credits, freed };
      hero.health = Math.min(stats.maxHealth, hero.health + CHECKPOINT_HEALTH);
      // Bombs out of crates can exceed what the hero usually carries.
      world.bombs = Math.max(world.bombs, stats.bombs);
    }
  }
}

/** Moves the hero vertically, landing on or following the surface beneath. */
function fall(stage: Stage, hero: Hero, dt: number): void {
  const previousY = hero.y;
  const wasGrounded = hero.grounded && hero.vy >= 0;
  hero.vy += GRAVITY * dt;
  hero.y += hero.vy * dt;
  const floor = floorBelow(stage, hero.x, previousY);
  hero.grounded = hero.vy >= 0 && hero.y >= floor - (wasGrounded ? SLOPE_REACH : 0);
  if (hero.grounded) {
    hero.y = floor;
    hero.vy = 0;
  }
}

/** Counts a shot or stab, and draws its luck. */
function drawCritical({ hero, stats, random }: World): boolean {
  hero.shotsFired += 1;
  const isLucky = stats.luckyShot > 0 && hero.shotsFired % stats.luckyShot === 0;
  return random() < stats.criticalChance || isLucky;
}

/** Fires every bullet of one shot. Luck is drawn once per shot, so a shotgun's pellets are critical together. */
function fireGun(world: World): void {
  const { hero, stats, gun, random } = world;
  hero.firingTimer = FIRING_SECONDS;
  world.tally.shots += 1;
  const critical = drawCritical(world);
  const multiplier = critical ? stats.criticalMultiplier : 1;

  const fire = (degrees: number, damage: number) => {
    const { x, y, vx, vy } = aimedShot(world);
    const angle = (degrees * Math.PI) / 180;
    world.bullets.push({
      x,
      y,
      vx: vx * Math.cos(angle) - vy * Math.sin(angle),
      vy: vx * Math.sin(angle) + vy * Math.cos(angle),
      life: stats.range / stats.bulletSpeed,
      from: "hero",
      damage: withLuck(world, damage * multiplier),
      critical,
      gun,
      pierce: stats.pierce,
      struck: [],
    });
  };
  for (let i = 0; i < stats.bullets; i++) {
    const across = stats.bullets > 1 ? i / (stats.bullets - 1) : stats.spread > 0 ? random() : 0.5;
    fire((across - 0.5) * stats.spread, stats.damage);
  }
  if (stats.extraBullet > 0) {
    const side = hero.shotsFired % 2 ? 1 : -1;
    fire(side * EXTRA_BULLET_ANGLE, stats.damage * stats.bullets * stats.extraBullet);
  }
}

/** Where a shot straight along the gun starts, and how it moves. */
function aimedShot({ stage, hero, stats }: World): { x: number; y: number; vx: number; vy: number } {
  const speed = stats.bulletSpeed;
  if (hero.aim === "up") {
    return { x: hero.x + hero.facing * 5, y: hero.y - heroHeight(hero) - 3, vx: 0, vy: -speed };
  }
  if (hero.aim === "down") return { x: hero.x + hero.facing * 5, y: hero.y - 8, vx: 0, vy: speed };
  // On a slope the shot follows the ground, so that it doesn't strike the stairs ahead.
  const slope = isOnGround(stage, hero) ? slopeOfShot(stage, hero) : 0;
  const muzzle = hero.facing * 18;
  return {
    x: hero.x + muzzle,
    y: hero.y - (hero.crouching ? 14 : 23) + slope * muzzle,
    vx: hero.facing * speed,
    vy: hero.facing * slope * speed,
  };
}

/** How far down a shot goes for each unit to the right. */
function slopeOfShot(stage: Stage, { x, facing }: Hero): number {
  const slope = (groundAt(stage, x + 4) - groundAt(stage, x - 4)) / 8;
  if (slope * facing <= 0) return slope;
  // Downhill it levels out toward the foot of the slope, so that it reaches enemies beyond.
  const y = groundAt(stage, x);
  const drops = LOOK_DOWNHILL.map((ahead) => (groundAt(stage, x + facing * ahead) - y) / ahead);
  return facing * Math.max(0, Math.min(slope * facing, ...drops));
}

function isOnGround(stage: Stage, hero: Hero): boolean {
  return hero.grounded && hero.y >= groundAt(stage, hero.x) - 1;
}

function stepBullets(world: World, dt: number): void {
  for (const bullet of world.bullets) {
    bullet.x += bullet.vx * dt;
    bullet.y += bullet.vy * dt;
    bullet.life -= dt;
    if (bullet.life <= 0) continue;
    if (bullet.y > groundAt(world.stage, bullet.x)) strike(world, bullet, "ground");
    else if (hitGate(world, bullet)) continue;
    else if (bullet.from === "hero") {
      hitCrate(world, bullet);
      if (bullet.life > 0) hitEnemy(world, bullet);
    }
    else hitHero(world, bullet);
  }
}

function hitGate(world: World, bullet: Bullet): boolean {
  const gate = world.gates.find(({ x }) => Math.abs(bullet.x - x) < HALF_WIDTH);
  if (!gate) return false;
  if (bullet.from === "hero" && hurtGate(world, gate, bullet.damage, bullet.y)) bullet.life = 0;
  else strike(world, bullet, "gate");
  return true;
}

function hitHero(world: World, bullet: Bullet): void {
  const { hero } = world;
  if (!canBeHurt(hero) || !touches(bullet, hero.x, hero.y, heroHeight(hero))) return;
  bullet.life = 0;
  hurtHero(world, bullet.x, bullet.y, bullet.damage);
}

function hitCrate(world: World, bullet: Bullet): void {
  const struck = (bullet.struck ??= []);
  const crate = world.crates.find((candidate) => touchesCrate(bullet, candidate) && !struck.includes(candidate));
  if (!crate) return;
  pass(bullet, crate);
  hurtCrate(world, crate, bullet.damage, bullet.y);
}

/** Uses up some of what a bullet can still pierce, and stops it if nothing is left. */
function pass(bullet: Bullet, struck: object): void {
  (bullet.struck ??= []).push(struck);
  bullet.pierce = (bullet.pierce ?? 0) - 1;
  if (bullet.pierce < 0) bullet.life = 0;
}

/** A bullet strikes the first enemy in its way, then flies on if it can still pierce. */
function hitEnemy(world: World, bullet: Bullet): void {
  const { commander } = world;
  const struck = (bullet.struck ??= []);
  const enemies = [
    ...(commander && touches(bullet, commander.x, commander.y, COMMANDER_HEIGHT, COMMANDER_HALF_WIDTH) ? [commander] : []),
    ...world.soldiers.filter(({ x, y }) => touches(bullet, x, y, STANDING_HEIGHT)),
  ];
  const enemy = enemies.find((candidate) => canBeHit(candidate) && !struck.includes(candidate));
  if (!enemy) return;
  if ("kind" in enemy && shieldIsUp(enemy) && bullet.vx * enemy.facing < 0) {
    strike(world, bullet, "shield");
    return;
  }
  pass(bullet, enemy);
  hitWithWeapon(world, enemy, bullet);
}

function strike(world: World, bullet: Bullet, on: Impact["on"]): void {
  bullet.life = 0;
  world.impacts.push({ x: bullet.x, y: bullet.y, on });
}
