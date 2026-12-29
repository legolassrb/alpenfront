import { ATTACKS, canBeHurt, HEAD_HEIGHT, hurtHero, lobGrenade, shootAtHero, STANDING_HEIGHT } from "./combat";
import { canBeHit, newTarget, stepConditions, type Target } from "./damage";
import { groundAt, type SoldierKind, type SoldierSpawn, type Stage } from "./stage";
import type { Facing, World } from "./world";

export interface Soldier extends Target {
  id: number;
  kind: SoldierKind;
  x: number;
  y: number;
  walks: boolean;
  facing: Facing;
  /** Aiming is the warning before every attack. A gunner's burst is the only attack that takes time. */
  state: "hidden" | "waiting" | "walking" | "aiming" | "attacking" | "reloading" | "dying";
  timer: number;
  shotsLeft: number;
  ambush?: number;
}

interface SoldierType {
  health: number;
  sight: number;
  range: number;
  walkSpeed: number;
  aimSeconds: number;
  reloadSeconds: number;
  points: number;
}

export const SOLDIERS: Record<SoldierKind, SoldierType> = {
  rifleman: { health: 30, sight: 220, range: 145, walkSpeed: 38, aimSeconds: 0.6, reloadSeconds: 1.3, points: 100 },
  grenadier: { health: 40, sight: 230, range: 170, walkSpeed: 34, aimSeconds: 0.7, reloadSeconds: 2, points: 150 },
  gunner: { health: 110, sight: 230, range: 200, walkSpeed: 0, aimSeconds: 0.8, reloadSeconds: 1.8, points: 300 },
  shield: { health: 55, sight: 220, range: 105, walkSpeed: 44, aimSeconds: 0.7, reloadSeconds: 1.5, points: 200 },
  guard: { health: 180, sight: 220, range: 34, walkSpeed: 46, aimSeconds: 0.65, reloadSeconds: 1.1, points: 400 },
};

export const DYING_SECONDS = 0.45;
const BURST_SHOTS = 5;
const BURST_GAP_SECONDS = 0.14;
/** How long a shield stays down after a shot. */
export const SHIELD_DOWN_SECONDS = 0.6;
/** How far a guard's halberd reaches. */
const HALBERD_REACH = 44;

export function createSoldiers(stage: Stage, isPresent: (spawn: SoldierSpawn) => boolean): Soldier[] {
  return stage.soldiers.filter(isPresent).map(({ x, kind = "rifleman", ledge, ambush }, id) => {
    const platform = ledge === undefined ? undefined : stage.ledges[ledge];
    return {
      id,
      kind,
      x,
      y: platform?.y ?? groundAt(stage, x),
      walks: !platform && kind !== "gunner",
      facing: -1,
      state: ambush === undefined ? "waiting" : "hidden",
      timer: 0,
      ...newTarget(Math.round(SOLDIERS[kind].health * (stage.toughness ?? 1))),
      shotsLeft: 0,
      ambush,
    };
  });
}

/** Whether a shield soldier holds his shield up. He lowers it to shoot. */
export function shieldIsUp({ kind, state, timer }: Soldier): boolean {
  if (kind !== "shield") return false;
  if (state === "reloading") return timer < SOLDIERS.shield.reloadSeconds - SHIELD_DOWN_SECONDS;
  return state === "waiting" || state === "walking";
}

export function stepSoldier(world: World, soldier: Soldier, dt: number): void {
  const { hero, stage } = world;
  const type = SOLDIERS[soldier.kind];
  if (soldier.state === "dying") {
    soldier.timer = Math.max(0, soldier.timer - dt);
    return;
  }
  dt *= stepConditions(world, soldier, dt);
  if (!canBeHit(soldier) && soldier.state !== "hidden") return;
  soldier.timer = Math.max(0, soldier.timer - dt);
  if (soldier.state === "hidden") {
    if (hero.dead || hero.x < (soldier.ambush ?? 0)) return;
    soldier.state = "waiting";
  }

  const distance = Math.abs(hero.x - soldier.x);
  if (hero.dead || distance > type.sight || isGateBetween(world, soldier.x, hero.x)) {
    soldier.state = "waiting";
    return;
  }
  if (soldier.state === "aiming") {
    if (soldier.timer === 0) startAttack(world, soldier);
    return;
  }
  if (soldier.state === "attacking") {
    if (soldier.timer === 0) continueBurst(world, soldier);
    return;
  }

  soldier.facing = hero.x > soldier.x ? 1 : -1;
  if (soldier.state === "reloading" && soldier.timer > 0) return;
  if (distance <= type.range) {
    soldier.state = "aiming";
    soldier.timer = type.aimSeconds;
  } else if (soldier.walks) {
    soldier.state = "walking";
    soldier.x += soldier.facing * type.walkSpeed * dt;
    soldier.y = groundAt(stage, soldier.x);
  } else {
    soldier.state = "waiting";
  }
}

function isGateBetween({ gates }: World, from: number, to: number): boolean {
  return gates.some(({ x }) => x > Math.min(from, to) && x < Math.max(from, to));
}

function startAttack(world: World, soldier: Soldier): void {
  const { x, y, facing, kind } = soldier;
  soldier.state = "reloading";
  soldier.timer = SOLDIERS[kind].reloadSeconds;
  if (kind === "gunner") {
    soldier.state = "attacking";
    soldier.shotsLeft = BURST_SHOTS;
    continueBurst(world, soldier);
  } else if (kind === "grenadier") {
    lobGrenade(world, kind, { x: x + facing * 8, y: y - 36 }, world.hero.x);
  } else if (kind === "guard") {
    swingHalberd(world, soldier);
  } else {
    shootAtHero(world, kind, soldier, { x: x + facing * 18, y: y - HEAD_HEIGHT });
  }
}

function continueBurst(world: World, soldier: Soldier): void {
  shootAtHero(world, "gunner", soldier, { x: soldier.x + soldier.facing * 26, y: soldier.y - HEAD_HEIGHT });
  soldier.shotsLeft -= 1;
  soldier.timer = BURST_GAP_SECONDS;
  if (soldier.shotsLeft > 0) return;
  soldier.state = "reloading";
  soldier.timer = SOLDIERS.gunner.reloadSeconds;
}

function swingHalberd(world: World, { x, y, facing }: Soldier): void {
  const { hero } = world;
  world.attacks.push({ by: "guard", x: x + facing * 26, y: y - 14 });
  const ahead = (hero.x - x) * facing;
  const level = hero.y > y - 30 && hero.y < y + STANDING_HEIGHT;
  if (canBeHurt(hero) && level && ahead > -10 && ahead < HALBERD_REACH) hurtHero(world, hero.x, hero.y - 18, ATTACKS.guard.damage);
}
