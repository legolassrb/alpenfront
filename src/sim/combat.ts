import { floorBelow, groundAt, HALF_WIDTH, type Stage } from "./stage";
import { COMMANDER_HALF_WIDTH, COMMANDER_HEIGHT } from "./commander";
import { canBeHit, explode } from "./damage";
import type { Attacker, Grenade, Hero, World } from "./world";

export const STANDING_HEIGHT = 38;
export const CROUCHING_HEIGHT = 26;
export const RESPAWN_SECONDS = 1.2;
export const HERO_HURT_SECONDS = 0.18;

/** How hard each attack hits, and how fast its bullets fly. Slow attacks hurt most, and fast ones least. */
export const ATTACKS: Record<Attacker, { damage: number; speed: number }> = {
  gunner: { damage: 10, speed: 200 },
  rifleman: { damage: 22, speed: 150 },
  shield: { damage: 28, speed: 125 },
  commander: { damage: 32, speed: 110 },
  grenadier: { damage: 45, speed: 0 },
  mortar: { damage: 45, speed: 0 },
  guard: { damage: 55, speed: 0 },
};
const LEGION_BULLET_RANGE = 280;
/** Damage varies by up to this share, up or down. */
const LUCK = 0.15;
/** Shots at this height pass over a crouching hero. */
export const HEAD_HEIGHT = 29;

const GRENADE_GRAVITY = 420;
const GRENADE_FLIGHT_SECONDS = 0.95;
/** How long a grenade lies on the ground before it goes off. */
const FUSE_SECONDS = 0.45;
export const BLAST_RADIUS = 27;

interface Point {
  x: number;
  y: number;
}

export function heroHeight(hero: Hero): number {
  return hero.crouching ? CROUCHING_HEIGHT : STANDING_HEIGHT;
}

export function touches(point: Point, x: number, feet: number, height: number, halfWidth = HALF_WIDTH + 2): boolean {
  return Math.abs(point.x - x) <= halfWidth && point.y <= feet && point.y >= feet - height;
}

export function canBeHurt(hero: Hero): boolean {
  return !hero.dead && hero.safeTimer === 0;
}

/** Varies damage a little, so that no two hits are quite the same. */
export function withLuck(world: World, damage: number): number {
  return Math.max(1, Math.round(damage * (1 - LUCK + world.random() * LUCK * 2)));
}

/** Takes health from the hero, and a life once none is left. */
export function hurtHero(world: World, x: number, y: number, damage: number): void {
  const { hero } = world;
  if (!canBeHurt(hero)) return;
  const { fierceness = 1 } = world.stage;
  const taken = Math.max(1, Math.round(withLuck(world, damage) * fierceness * world.stats.damageTaken));
  world.tally.damageTaken += Math.min(taken, hero.health);
  hero.health = Math.max(0, hero.health - taken);
  hero.hurtTimer = HERO_HURT_SECONDS;
  if (hero.health > 0) {
    world.impacts.push({ x, y, on: "heroHurt", damage: taken, target: hero });
    return;
  }
  hero.dead = true;
  hero.respawnTimer = RESPAWN_SECONDS;
  world.lives -= 1;
  world.tally.livesLost += 1;
  world.impacts.push({ x, y, on: "hero", damage: taken, target: hero });
}

const aboveGround = (stage: Stage, { x, y }: Point) => groundAt(stage, x) - y;

/**
 * Fires at the hero. Shots pass at head height, so crouching dodges them,
 * unless the hero stands clearly higher or lower than the shooter does.
 */
export function shootAtHero(world: World, by: Attacker, feet: Point, muzzle: Point): void {
  const { hero, stage } = world;
  const level = Math.abs(aboveGround(stage, hero) - aboveGround(stage, feet)) < 28;
  const dx = hero.x - muzzle.x;
  // On stairs a sloping shot must still clear a crouching hero's back.
  const slope = Math.abs((hero.y - feet.y) / (dx || 1));
  const targetHeight = level ? HEAD_HEIGHT + Math.min(slope, 0.6) * (HALF_WIDTH + 2) : 19;
  const dy = hero.y - targetHeight - muzzle.y;
  const length = Math.hypot(dx, dy) || 1;
  const { damage, speed } = ATTACKS[by];
  world.bullets.push({
    ...muzzle,
    vx: (dx / length) * speed,
    vy: (dy / length) * speed,
    life: LEGION_BULLET_RANGE / speed,
    from: "legion",
    damage,
  });
  world.attacks.push({ by, ...muzzle });
}

/** Throws a grenade in an arc that comes down at the given place. */
export function lobGrenade(world: World, by: Attacker, from: Point, targetX: number): void {
  const targetY = floorBelow(world.stage, targetX, world.hero.y);
  const seconds = GRENADE_FLIGHT_SECONDS;
  world.grenades.push({
    ...from,
    vx: (targetX - from.x) / seconds,
    vy: (targetY - from.y) / seconds - (GRENADE_GRAVITY * seconds) / 2,
    fuse: FUSE_SECONDS,
    landed: false,
    from: "legion",
    damage: ATTACKS[by].damage,
    radius: BLAST_RADIUS,
    pieces: 0,
  });
  world.attacks.push({ by, ...from });
}

const BOMB_THROW = { vx: 150, vy: -140 };
const BOMB_FUSE_SECONDS = 0.2;
/** Small bombs out of a cluster, compared with the whole. */
const PIECE = { damage: 0.4, radius: 0.65 };

/** Throws one of the hero's bombs forward, or straight up or down when aiming that way. */
export function throwBomb(world: World): void {
  const { hero, stats } = world;
  if (world.bombs === 0) return;
  world.bombs -= 1;
  const reach = hero.aim === "up" ? 0.45 : hero.aim === "down" ? 0 : 1;
  world.grenades.push({
    x: hero.x + hero.facing * 6,
    y: hero.y - heroHeight(hero) + 6,
    vx: hero.facing * BOMB_THROW.vx * reach + hero.vx * 0.5,
    vy: hero.aim === "up" ? BOMB_THROW.vy * 1.6 : hero.aim === "down" ? 60 : BOMB_THROW.vy,
    fuse: BOMB_FUSE_SECONDS,
    landed: false,
    from: "hero",
    damage: stats.bombDamage,
    radius: stats.bombRadius,
    pieces: stats.bombPieces,
  });
  world.attacks.push({ by: "bomb", x: hero.x, y: hero.y - 20 });
}

export function stepGrenades(world: World, dt: number): void {
  const { stage } = world;
  for (const grenade of [...world.grenades]) {
    if (grenade.landed) {
      grenade.fuse -= dt;
      if (grenade.fuse <= 0) goOff(world, grenade);
      continue;
    }
    const floor = floorBelow(stage, grenade.x, grenade.y);
    grenade.vy += GRENADE_GRAVITY * dt;
    grenade.x = Math.min(Math.max(grenade.x + grenade.vx * dt, 6), stage.width - 6);
    grenade.y += grenade.vy * dt;
    if (grenade.from === "hero" && meetsEnemy(world, grenade)) {
      grenade.fuse = 0;
      goOff(world, grenade);
      continue;
    }
    if (grenade.vy > 0 && grenade.y >= Math.min(floor, groundAt(stage, grenade.x))) {
      grenade.y = floorBelow(stage, grenade.x, Math.min(floor, grenade.y));
      grenade.landed = true;
    }
  }
  world.grenades = world.grenades.filter((grenade) => grenade.fuse > 0);
}

/** Bombs go off as soon as they touch an enemy or a gate. */
function meetsEnemy({ soldiers, commander, gates }: World, bomb: Grenade): boolean {
  return (
    soldiers.some((soldier) => canBeHit(soldier) && touches(bomb, soldier.x, soldier.y, STANDING_HEIGHT)) ||
    (commander !== undefined &&
      canBeHit(commander) &&
      touches(bomb, commander.x, commander.y, COMMANDER_HEIGHT, COMMANDER_HALF_WIDTH)) ||
    gates.some(({ x }) => Math.abs(x - bomb.x) < HALF_WIDTH)
  );
}

function goOff(world: World, grenade: Grenade): void {
  const { x, y, damage, radius, pieces } = grenade;
  if (grenade.from === "hero") {
    explode(world, x, y, radius, damage);
    for (let i = 0; i < pieces; i++) {
      world.grenades.push({
        ...grenade,
        y: y - 4,
        vx: (i - (pieces - 1) / 2) * 75,
        vy: -120,
        fuse: BOMB_FUSE_SECONDS,
        landed: false,
        damage: damage * PIECE.damage,
        radius: radius * PIECE.radius,
        pieces: 0,
      });
    }
    return;
  }
  world.impacts.push({ x, y, on: "explosion", radius });
  const { hero } = world;
  const distance = Math.hypot(hero.x - x, hero.y - heroHeight(hero) / 2 - y);
  if (distance < radius + HALF_WIDTH) hurtHero(world, hero.x, hero.y - 18, damage);
}
