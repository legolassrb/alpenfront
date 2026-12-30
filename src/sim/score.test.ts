import { describe, expect, it } from "vitest";
import { STEP_SECONDS } from "../config";
import { CASTLE, storyProgress } from "./castle";
import { COMMANDER_HEALTH } from "./commander";
import { hurtHero } from "./combat";
import { addTallies, awardBonuses, bonusOf, MOST_BONUS, newTally, type Tally } from "./score";
import type { Stage } from "./stage";
import { createWorld, progressInto, stepWorld, type Input, type World } from "./world";

const idle: Input = { left: false, right: false, up: false, down: false, jump: false, shoot: false, bomb: false };
const stage: Stage = {
  width: 400,
  checkpoints: [40, 300],
  ground: [{ x: 0, y: 188 }, { x: 400, y: 188 }],
  ledges: [],
  soldiers: [{ x: 160 }],
};

function step(world: World, input: Partial<Input>, seconds: number): void {
  for (let time = 0; time < seconds; time += STEP_SECONDS) stepWorld(world, { ...idle, ...input }, STEP_SECONDS);
}

function bonus(played: Partial<Tally>): Tally {
  const tally = { ...newTally({ enemies: 10 }), kills: 10, shots: 20, shotsNeeded: 20, seconds: 30, ...played };
  awardBonuses(tally);
  return tally;
}

describe("score", () => {
  it("gives every bonus in full for a perfect stage", () => {
    expect(bonusOf(bonus({}))).toBe(4 * MOST_BONUS);
  });

  it("lowers each bonus for its own reason", () => {
    expect(bonus({ shots: 40 })).toMatchObject({ aimBonus: 500, healthBonus: 1000, livesBonus: 1000, speedBonus: 1000 });
    expect(bonus({ damageTaken: 50 })).toMatchObject({ aimBonus: 1000, healthBonus: 750 });
    expect(bonus({ livesLost: 1 })).toMatchObject({ livesBonus: 500 });
    expect(bonus({ seconds: 80 })).toMatchObject({ speedBonus: 500 });
    // A stage half as long again allows half as much again.
    const wide = newTally({ enemies: 1, kills: 1, seconds: 120, damageTaken: 150 });
    awardBonuses(wide, 3000);
    expect(wide).toMatchObject({ speedBonus: 500, healthBonus: 500 });
  });

  it("never goes below zero", () => {
    expect(bonusOf(bonus({ shots: 1e6, damageTaken: 900, livesLost: 9, seconds: 999 }))).toBe(0);
  });

  it("pays nothing for running past everyone", () => {
    expect(bonusOf(bonus({ kills: 0, shots: 0, shotsNeeded: 0 }))).toBe(0);
  });

  it("counts shots, kills, damage, falls and time", () => {
    const world = createWorld(stage);
    step(world, { shoot: true }, 1);
    expect(world.tally).toMatchObject({ enemies: 1, kills: 1, shotsNeeded: 2 });
    expect(world.tally.shots).toBeGreaterThanOrEqual(2);
    expect(world.tally.seconds).toBeCloseTo(1, 1);
    hurtHero(world, 0, 0, 30);
    const { damageTaken } = world.tally;
    expect(damageTaken).toBe(100 - world.hero.health);
    hurtHero(world, 0, 0, 5000);
    // Damage beyond the health that was left doesn't count.
    expect(world.tally).toMatchObject({ damageTaken: 100, livesLost: 1 });
  });

  it("adds the bonuses once when the stage is cleared, and carries the counts on", () => {
    const world = createWorld(stage);
    step(world, { shoot: true }, 1);
    step(world, { right: true }, 5);
    expect(world.status).toBe("cleared");
    expect(world.score).toBe(100 + bonusOf(world.tally));
    expect(bonusOf(world.tally)).toBeGreaterThan(3000);

    const next = createWorld(stage, progressInto(stage, world));
    expect(next.total).toEqual(world.tally);
    expect(next.tally).toEqual(newTally({ enemies: 1 }));
    expect(addTallies(next.total, next.tally).enemies).toBe(2);
  });

  it("continues from a checkpoint with the counts held on reaching it", () => {
    const world = createWorld(stage);
    step(world, { shoot: true }, 1);
    step(world, { right: true }, 2.5);
    const { kills, shots } = world.tally;
    hurtHero(world, 0, 0, 30);
    expect(createWorld(stage, world.progress).tally).toMatchObject({ enemies: 1, kills, shots, damageTaken: 0 });
  });
});

describe("story progress", () => {
  it("runs from nothing at the first step to everything when the commander falls", () => {
    expect(storyProgress(0, createWorld(CASTLE[0]!.stage))).toBe(0);
    const throne = createWorld(CASTLE.at(-1)!.stage);
    expect(storyProgress(10, throne)).toBeCloseTo(10 / 11);
    throne.commander!.health = COMMANDER_HEALTH / 2;
    expect(storyProgress(10, throne)).toBeCloseTo(10.5 / 11);
    throne.commander!.health = 0;
    expect(storyProgress(10, throne)).toBe(1);
  });

  it("meets the next stage where the last one ends", () => {
    const world = createWorld(CASTLE[1]!.stage);
    world.hero.x = world.stage.width - 40;
    expect(storyProgress(1, world)).toBeCloseTo(2 / 11);
  });
});
