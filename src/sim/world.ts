import { GROUND_Y, type Stage } from "./stage";

/** The keys held during one step. */
export interface Input {
  left: boolean;
  right: boolean;
  up: boolean;
  down: boolean;
  jump: boolean;
  shoot: boolean;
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
  safeTimer: number;
  shotTimer: number;
  coyoteTimer: number;
  jumpBuffer: number;
  jumpHeld: boolean;
}

export interface Rifleman {
  id: number;
  x: number;
  y: number;
  walks: boolean;
  facing: Facing;
  state: "waiting" | "walking" | "aiming" | "reloading" | "dying";
  timer: number;
}

export interface Bullet {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  from: "hero" | "legion";
}

/** What a saved run needs: where the hero returns, and the lives and score held on getting there. */
export interface RunProgress {
  checkpoint: number;
  lives: number;
  score: number;
}

export interface World {
  stage: Stage;
  status: "playing" | "gameOver" | "cleared";
  hero: Hero;
  riflemen: Rifleman[];
  bullets: Bullet[];
  lives: number;
  score: number;
  /** Replaced by a new object each time the hero reaches a checkpoint. */
  progress: RunProgress;
}

export const STANDING_HEIGHT = 38;
export const CROUCHING_HEIGHT = 26;
const HALF_WIDTH = 7;

const RUN_SPEED = 110;
const JUMP_SPEED = 325;
const GRAVITY = 800;
/** Letting go of jump early caps the remaining upward speed, which gives a short hop. */
const HOP_SPEED = 110;
/** Grace periods that make jumps forgiving: just after leaving an edge, and just before landing. */
const COYOTE_SECONDS = 0.08;
const JUMP_BUFFER_SECONDS = 0.1;

export const SHOT_SECONDS = 0.2;
const HERO_BULLET_SPEED = 330;
const HERO_BULLET_LIFE = 0.6;

const RIFLEMAN_SIGHT = 220;
const RIFLEMAN_RANGE = 145;
const RIFLEMAN_WALK_SPEED = 38;
const RIFLEMAN_AIM_SECONDS = 0.6;
const RIFLEMAN_RELOAD_SECONDS = 1.3;
const LEGION_BULLET_SPEED = 135;
const LEGION_BULLET_LIFE = 2;
const RIFLEMAN_POINTS = 100;

export const DYING_SECONDS = 0.45;
export const RESPAWN_SECONDS = 1.2;
const SAFE_SECONDS = 2;
const STARTING_LIVES = 3;

function createHero(x: number, safeTimer: number): Hero {
  return {
    x,
    y: GROUND_Y,
    vx: 0,
    vy: 0,
    facing: 1,
    aim: "forward",
    grounded: true,
    crouching: false,
    dead: false,
    respawnTimer: 0,
    safeTimer,
    shotTimer: 0,
    coyoteTimer: 0,
    jumpBuffer: 0,
    jumpHeld: false,
  };
}

/** Starts a stage from the beginning, or from saved progress with the enemies behind it gone. */
export function createWorld(stage: Stage, saved?: RunProgress): World {
  const progress = saved ?? { checkpoint: stage.checkpoints[0] ?? 40, lives: STARTING_LIVES, score: 0 };
  return {
    stage,
    status: "playing",
    hero: createHero(progress.checkpoint, saved ? SAFE_SECONDS : 0),
    riflemen: stage.riflemen
      .filter((spawn) => !saved || spawn.x > saved.checkpoint)
      .map((spawn, id) => ({ ...spawn, id, facing: -1, state: "waiting", timer: 0 })),
    bullets: [],
    lives: progress.lives,
    score: progress.score,
    progress,
  };
}

/** Advances the world in place by one step. */
export function stepWorld(world: World, input: Input, dt: number): void {
  if (world.status !== "playing") return;

  if (world.hero.dead) {
    stepDeath(world, dt);
  } else {
    stepHero(world, input, dt);
  }
  for (const rifleman of world.riflemen) stepRifleman(world, rifleman, dt);
  stepBullets(world, dt);

  world.riflemen = world.riflemen.filter((r) => r.state !== "dying" || r.timer > 0);
  world.bullets = world.bullets.filter((b) => b.life > 0);
}

function stepDeath(world: World, dt: number): void {
  world.hero.respawnTimer -= dt;
  if (world.hero.respawnTimer > 0) return;
  if (world.lives === 0) {
    world.status = "gameOver";
    return;
  }
  world.hero = createHero(world.progress.checkpoint, SAFE_SECONDS);
  world.bullets = [];
}

function stepHero(world: World, input: Input, dt: number): void {
  const { hero, stage } = world;
  hero.safeTimer = Math.max(0, hero.safeTimer - dt);
  hero.shotTimer = Math.max(0, hero.shotTimer - dt);

  const direction = Number(input.right) - Number(input.left);
  if (direction !== 0) hero.facing = direction > 0 ? 1 : -1;
  hero.crouching = hero.grounded && input.down;
  hero.vx = hero.crouching ? 0 : direction * RUN_SPEED;
  hero.x = Math.min(Math.max(hero.x + hero.vx * dt, 8), stage.width - 8);

  hero.coyoteTimer = hero.grounded ? COYOTE_SECONDS : Math.max(0, hero.coyoteTimer - dt);
  const jumpPressed = input.jump && !hero.jumpHeld;
  hero.jumpBuffer = jumpPressed ? JUMP_BUFFER_SECONDS : Math.max(0, hero.jumpBuffer - dt);
  hero.jumpHeld = input.jump;
  if (hero.jumpBuffer > 0 && hero.coyoteTimer > 0) {
    hero.vy = -JUMP_SPEED;
    hero.jumpBuffer = 0;
    hero.coyoteTimer = 0;
  }
  if (!input.jump && hero.vy < -HOP_SPEED) hero.vy = -HOP_SPEED;

  const previousY = hero.y;
  hero.vy += GRAVITY * dt;
  hero.y += hero.vy * dt;
  const floor = floorBelow(stage, hero.x, previousY);
  hero.grounded = hero.vy >= 0 && hero.y >= floor;
  if (hero.grounded) {
    hero.y = floor;
    hero.vy = 0;
  } else {
    hero.crouching = false;
  }

  hero.aim = input.up ? "up" : input.down && !hero.grounded ? "down" : "forward";
  if (input.shoot && hero.shotTimer === 0) {
    hero.shotTimer = SHOT_SECONDS;
    world.bullets.push(heroBullet(hero));
  }

  for (const checkpoint of stage.checkpoints) {
    if (hero.x >= checkpoint && checkpoint > world.progress.checkpoint) {
      world.progress = { checkpoint, lives: world.lives, score: world.score };
    }
  }
  if (hero.x >= stage.width - 40) world.status = "cleared";
}

/** The highest surface at or below the given height. */
function floorBelow(stage: Stage, x: number, y: number): number {
  let floor = GROUND_Y;
  for (const ledge of stage.ledges) {
    const above = x > ledge.x - HALF_WIDTH && x < ledge.x + ledge.width + HALF_WIDTH;
    if (above && y <= ledge.y && ledge.y < floor) floor = ledge.y;
  }
  return floor;
}

function heroBullet(hero: Hero): Bullet {
  const common = { life: HERO_BULLET_LIFE, from: "hero" as const };
  if (hero.aim === "up") {
    const height = hero.crouching ? CROUCHING_HEIGHT : STANDING_HEIGHT;
    return { ...common, x: hero.x + hero.facing * 5, y: hero.y - height - 3, vx: 0, vy: -HERO_BULLET_SPEED };
  }
  if (hero.aim === "down") {
    return { ...common, x: hero.x + hero.facing * 5, y: hero.y - 8, vx: 0, vy: HERO_BULLET_SPEED };
  }
  const y = hero.y - (hero.crouching ? 14 : 23);
  return { ...common, x: hero.x + hero.facing * 18, y, vx: hero.facing * HERO_BULLET_SPEED, vy: 0 };
}

function stepRifleman(world: World, rifleman: Rifleman, dt: number): void {
  const { hero } = world;
  rifleman.timer = Math.max(0, rifleman.timer - dt);
  if (rifleman.state === "dying") return;

  const distance = Math.abs(hero.x - rifleman.x);
  if (hero.dead || distance > RIFLEMAN_SIGHT) {
    rifleman.state = "waiting";
    return;
  }
  if (rifleman.state === "aiming") {
    if (rifleman.timer === 0) {
      world.bullets.push(riflemanBullet(rifleman, hero));
      rifleman.state = "reloading";
      rifleman.timer = RIFLEMAN_RELOAD_SECONDS;
    }
    return;
  }

  rifleman.facing = hero.x > rifleman.x ? 1 : -1;
  if (rifleman.state === "reloading" && rifleman.timer > 0) return;
  if (distance <= RIFLEMAN_RANGE) {
    rifleman.state = "aiming";
    rifleman.timer = RIFLEMAN_AIM_SECONDS;
  } else if (rifleman.walks) {
    rifleman.state = "walking";
    rifleman.x += rifleman.facing * RIFLEMAN_WALK_SPEED * dt;
  } else {
    rifleman.state = "waiting";
  }
}

/** Shots are level, so crouching dodges them, unless the hero is clearly higher or lower. */
function riflemanBullet(rifleman: Rifleman, hero: Hero): Bullet {
  const x = rifleman.x + rifleman.facing * 18;
  const y = rifleman.y - 29;
  const common = { x, y, life: LEGION_BULLET_LIFE, from: "legion" as const };
  if (Math.abs(hero.y - rifleman.y) < 28) {
    return { ...common, vx: rifleman.facing * LEGION_BULLET_SPEED, vy: 0 };
  }
  const dx = hero.x - x;
  const dy = hero.y - 19 - y;
  const length = Math.hypot(dx, dy) || 1;
  return { ...common, vx: (dx / length) * LEGION_BULLET_SPEED, vy: (dy / length) * LEGION_BULLET_SPEED };
}

function stepBullets(world: World, dt: number): void {
  const { hero } = world;
  for (const bullet of world.bullets) {
    bullet.x += bullet.vx * dt;
    bullet.y += bullet.vy * dt;
    bullet.life -= dt;
    if (bullet.y > GROUND_Y) bullet.life = 0;
    if (bullet.life <= 0) continue;

    if (bullet.from === "hero") {
      const target = world.riflemen.find((r) => r.state !== "dying" && hits(bullet, r.x, r.y, STANDING_HEIGHT));
      if (target) {
        target.state = "dying";
        target.timer = DYING_SECONDS;
        world.score += RIFLEMAN_POINTS;
        bullet.life = 0;
      }
    } else if (!hero.dead && hero.safeTimer === 0) {
      if (hits(bullet, hero.x, hero.y, hero.crouching ? CROUCHING_HEIGHT : STANDING_HEIGHT)) {
        hero.dead = true;
        hero.respawnTimer = RESPAWN_SECONDS;
        world.lives -= 1;
        bullet.life = 0;
      }
    }
  }
}

function hits(bullet: Bullet, x: number, feet: number, height: number): boolean {
  return Math.abs(bullet.x - x) <= HALF_WIDTH + 2 && bullet.y <= feet && bullet.y >= feet - height;
}
