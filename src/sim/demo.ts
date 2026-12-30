import { STEP_SECONDS } from "../config";
import { createSoldiers } from "./soldiers";
import { GROUND_Y, type SoldierKind, type Stage } from "./stage";
import { createWorld, STARTING_CREDITS, stepWorld, useCredit, type Input, type World } from "./world";
import type { Loadout } from "./upgrades";

const STAGE: Stage = {
  width: 1200,
  ground: [{ x: 0, y: GROUND_Y }],
  ledges: [],
  checkpoints: [0],
  soldiers: [],
};

/** Who turns up, in turn. */
const ENEMIES: SoldierKind[] = ["rifleman", "grenadier", "rifleman", "shield", "rifleman", "grenadier", "guard"];
/** Strong enough to keep enemies falling at a lively pace. */
const LOADOUT: Loadout = { gun: "rifle", upgrades: ["hollowPoints", "heavyPowder", "hairTrigger", "piercingRounds"] };
const MOST_ENEMIES = 4;
const PAUSE_SECONDS = 1.1;
/** The hero decides this often, so that he moves like a person and not a machine. */
const THINK_SECONDS = 0.13;
const SHOOTING_DISTANCE = 185;
const NO_KEYS: Input = { left: false, right: false, up: false, down: false, jump: false, shoot: false, bomb: false };

/** Home is where the hero holds his ground, and the entry is where enemies come from. */
export interface DemoPlace {
  home: number;
  entry: number;
}

/** A fight that plays itself on the real rules, as in an arcade's demo mode. It never ends. */
export class Demo {
  readonly world: World = createWorld(STAGE, undefined, LOADOUT);
  private keys = NO_KEYS;
  private untilThought = 0;
  private untilEnemy = 0;
  private enemies = 0;

  /** The place is asked for at every step, because it moves when the window changes shape. */
  constructor(
    start: number,
    private readonly place: () => DemoPlace,
  ) {
    this.world.hero.x = start;
  }

  step(): void {
    const { world } = this;
    this.untilEnemy -= STEP_SECONDS;
    if (this.untilEnemy <= 0 && world.soldiers.length < MOST_ENEMIES) this.sendEnemy();
    this.untilThought -= STEP_SECONDS;
    if (this.untilThought <= 0) {
      this.untilThought = THINK_SECONDS;
      this.keys = { ...NO_KEYS, ...this.think() };
    }
    world.progress = { ...world.progress, checkpoint: this.place().home };
    stepWorld(world, this.keys, STEP_SECONDS);
    if (world.status === "offeringCredit") {
      useCredit(world);
      world.credits = STARTING_CREDITS;
    }
  }

  private sendEnemy(): void {
    this.untilEnemy = PAUSE_SECONDS;
    const kind = ENEMIES[this.enemies % ENEMIES.length]!;
    this.enemies += 1;
    const [soldier] = createSoldiers({ ...STAGE, soldiers: [{ x: this.place().entry, kind }] }, () => true);
    if (soldier) this.world.soldiers.push({ ...soldier, id: this.enemies });
  }

  /** Dodges first, then fights whoever is nearest, then returns home. */
  private think(): Partial<Input> {
    const { hero, grenades, bullets, soldiers } = this.world;
    const { home } = this.place();

    const landing = grenades
      .map(({ x, vx, landed }) => (landed ? x : x + vx * 0.45))
      .find((x) => Math.abs(x - hero.x) < 40);
    if (landing !== undefined) return hero.x > landing ? { right: true, jump: true } : { left: true, jump: true };

    const isIncoming = bullets.some(({ from, x, vx }) => {
      const ahead = (hero.x - x) * Math.sign(vx);
      return from === "legion" && ahead > 0 && ahead < 62;
    });
    if (isIncoming) return { down: true, shoot: true };

    const ahead = soldiers.filter(({ state }) => state !== "dying").map(({ x, kind }) => ({ kind, distance: x - hero.x }));
    const nearest = ahead.sort((a, b) => Math.abs(a.distance) - Math.abs(b.distance))[0];
    const distance = nearest?.distance ?? Infinity;
    if (nearest?.kind === "guard" && Math.abs(distance) < 70) {
      // Backs away while there is room, then jumps past him.
      return hero.x > home - 80 ? { left: true, jump: true } : { right: true, jump: true };
    }
    if (distance < 0) return { left: true, shoot: true };
    if (hero.x < home - 12) return { right: true, shoot: distance < SHOOTING_DISTANCE };
    if (distance < SHOOTING_DISTANCE) return hero.facing > 0 ? { shoot: true } : { right: true };
    if (hero.x > home + 14) return { left: true };
    return hero.facing < 0 ? { right: true } : {};
  }
}
