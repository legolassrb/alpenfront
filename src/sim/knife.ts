import { COMMANDER_HALF_WIDTH, type Commander } from "./commander";
import { withLuck } from "./combat";
import { canBeHit, hitWithWeapon } from "./damage";
import { CRATE_HALF_WIDTH, hurtCrate } from "./finds";
import { HALF_WIDTH } from "./stage";
import type { Soldier } from "./soldiers";
import type { World } from "./world";

export const KNIFE_SECONDS = 0.4;
/** How far ahead of the hero the blade reaches, to the edge of a body. */
const KNIFE_REACH = 21;
/** An enemy the hero has all but walked past can still be stabbed. */
const BEHIND = 8;
const LEVEL = 30;
const KNIFE_DAMAGE = 60;
/** The knife always beats what the gun would do in the same time, so that upgrades never make it a bad choice. */
const KNIFE_EDGE = 1.25;

/** Stabs everything within reach, past any shield. Returns false if there is nothing to stab. */
export function useKnife(world: World, isCritical: () => boolean): boolean {
  const { hero, stats, soldiers, commander, crates, gates } = world;
  if (hero.aim !== "forward") return false;
  const isInReach = (x: number, y: number, halfWidth: number) => {
    const ahead = (x - hero.x) * hero.facing;
    const isBarred = gates.some((gate) => (gate.x - hero.x) * (gate.x - x) < 0);
    return ahead > -BEHIND && ahead - halfWidth <= KNIFE_REACH && Math.abs(y - hero.y) < LEVEL && !isBarred;
  };
  const enemies: (Soldier | Commander)[] = soldiers.filter((enemy) => canBeHit(enemy) && isInReach(enemy.x, enemy.y, HALF_WIDTH));
  if (commander && canBeHit(commander) && isInReach(commander.x, commander.y, COMMANDER_HALF_WIDTH)) enemies.push(commander);
  const boxes = crates.filter(({ x, y }) => isInReach(x, y, CRATE_HALF_WIDTH));
  if (enemies.length + boxes.length === 0) return false;

  const gunPerSecond = stats.damage * stats.bullets * (1 + stats.extraBullet) * stats.shotsPerSecond;
  const critical = isCritical();
  const damage = Math.max(KNIFE_DAMAGE, gunPerSecond * KNIFE_SECONDS * KNIFE_EDGE) * (critical ? stats.criticalMultiplier : 1);
  const y = hero.y - (hero.crouching ? 14 : 24);
  world.attacks.push({ by: "knife", x: hero.x + hero.facing * KNIFE_REACH, y });
  for (const enemy of enemies) hitWithWeapon(world, enemy, { x: enemy.x, y, damage: withLuck(world, damage), critical });
  for (const crate of boxes) hurtCrate(world, crate, damage, y);
  return true;
}
