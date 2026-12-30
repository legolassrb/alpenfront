/** A platform the hero can jump up through and land on. */
export interface Ledge {
  x: number;
  y: number;
  width: number;
}

/** A corner of the ground line. The ground runs straight from each point to the next. */
export interface GroundPoint {
  x: number;
  y: number;
}

export type SoldierKind = "rifleman" | "grenadier" | "gunner" | "shield" | "guard";

export interface SoldierSpawn {
  x: number;
  /** A rifleman unless stated otherwise. */
  kind?: SoldierKind;
  /** The ledge he stands guard on. Without one, he stands on the ground and walks toward the hero. */
  ledge?: number;
  /** He stays out of sight until the hero gets this far, then steps out. */
  ambush?: number;
}

/** A barred door across the way. Shots break it down. */
export interface GateSpawn {
  x: number;
  health: number;
}

/** A place for something to find. */
export interface FindSpawn {
  x: number;
  /** The ledge it stands on, or the ground without one. */
  ledge?: number;
}

export interface CrateSpawn extends FindSpawn {
  /** Every crate holds a medal. Some hold bombs as well. */
  hasBombs?: boolean;
}

export interface PrisonerSpawn extends FindSpawn {
  /** Listed in the results. No two prisoners share one. */
  name: string;
}

export interface Stage {
  width: number;
  /** Ordered from left to right. */
  ground: GroundPoint[];
  ledges: Ledge[];
  checkpoints: number[];
  soldiers: SoldierSpawn[];
  gates?: GateSpawn[];
  crates?: CrateSpawn[];
  prisoners?: PrisonerSpawn[];
  /** Where the commander waits. Beating him clears the stage, instead of reaching its far end. */
  commander?: number;
  /** Multiplies the health of soldiers, who get tougher deeper in the castle. */
  toughness?: number;
  /** Multiplies the damage of everything that hits the hero. */
  fierceness?: number;
}

/** The usual height of the ground. Hills and dips move a little away from it. */
export const GROUND_Y = 188;

export function groundAt(stage: Stage, x: number): number {
  const { ground } = stage;
  const next = ground.findIndex((point) => point.x >= x);
  const to = ground[next === -1 ? ground.length - 1 : next];
  const from = ground[next - 1] ?? to;
  if (!from || !to) return GROUND_Y;
  if (from === to || x >= to.x) return to.y;
  return from.y + ((to.y - from.y) * (x - from.x)) / (to.x - from.x);
}

/** Half the width of a character. */
export const HALF_WIDTH = 7;

/** The highest surface at or below the given height. The ground counts even when it rises above it. */
export function floorBelow(stage: Stage, x: number, y: number): number {
  let floor = groundAt(stage, x);
  for (const ledge of stage.ledges) {
    const above = x > ledge.x - HALF_WIDTH && x < ledge.x + ledge.width + HALF_WIDTH;
    if (above && y <= ledge.y && ledge.y < floor) floor = ledge.y;
  }
  return floor;
}
