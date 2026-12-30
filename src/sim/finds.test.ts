import { describe, expect, it } from "vitest";
import { STEP_SECONDS } from "../config";
import { CASTLE } from "./castle";
import { hurtHero } from "./combat";
import { MEDAL_POINTS, PRISONER_POINTS } from "./finds";
import { MOST_BONUS, newTally, rankOf } from "./score";
import { GROUND_Y, groundAt, type Stage } from "./stage";
import { DEFAULT_LOADOUT, type Loadout } from "./upgrades";
import { createWorld, declineCredit, progressInto, stepWorld, useCredit, type Input, type World } from "./world";

const idle: Input = { left: false, right: false, up: false, down: false, jump: false, shoot: false, bomb: false };
const withBombs: Loadout = { gun: "rifle", upgrades: ["bombBelt"] };

function stageWith(parts: Partial<Stage> = {}): Stage {
  return { width: 1000, ground: [{ x: 0, y: GROUND_Y }], ledges: [], checkpoints: [100], soldiers: [], ...parts };
}

function play(world: World, seconds: number, keys: Partial<Input> = {}): void {
  for (let i = 0; i < Math.round(seconds / STEP_SECONDS); i++) stepWorld(world, { ...idle, ...keys }, STEP_SECONDS);
}

describe("knife", () => {
  it("replaces the shot when an enemy is next to the hero", () => {
    const world = createWorld(stageWith({ soldiers: [{ x: 124 }] }));
    play(world, STEP_SECONDS, { shoot: true });
    expect(world.bullets).toHaveLength(0);
    expect(world.attacks).toMatchObject([{ by: "knife" }]);
    expect(world.tally).toMatchObject({ kills: 1, shots: 0 });
  });

  it("leaves enemies farther off, behind or overhead to the gun", () => {
    for (const [x, keys] of [[150, {}], [80, {}], [124, { up: true }]] as const) {
      const world = createWorld(stageWith({ soldiers: [{ x }] }));
      play(world, STEP_SECONDS, { shoot: true, ...keys });
      expect(world.attacks).toEqual([]);
      expect(world.bullets).toHaveLength(1);
    }
  });

  it("reaches past a shield that stops bullets", () => {
    const near = createWorld(stageWith({ soldiers: [{ x: 124, kind: "shield" }] }));
    play(near, STEP_SECONDS, { shoot: true });
    expect(near.soldiers[0]!.health).toBeLessThan(near.soldiers[0]!.maxHealth);
  });

  it("can't reach through a gate", () => {
    const world = createWorld(stageWith({ gates: [{ x: 124, health: 500 }], soldiers: [{ x: 126 }] }));
    play(world, STEP_SECONDS, { shoot: true });
    expect(world.attacks).toEqual([]);
  });

  it("gets stronger along with the gun", () => {
    const stab = (loadout: Loadout) => {
      const world = createWorld(stageWith({ toughness: 9, soldiers: [{ x: 124, kind: "guard" }] }), undefined, loadout, () => 0.5);
      play(world, STEP_SECONDS, { shoot: true });
      return world.soldiers[0]!.maxHealth - world.soldiers[0]!.health;
    };
    expect(stab(DEFAULT_LOADOUT)).toBe(60);
    expect(stab({ gun: "rifle", upgrades: ["hollowPoints", "heavyPowder"] })).toBeGreaterThan(75);
  });
});

describe("crates", () => {
  const crate = { x: 200, hasBombs: true };

  it("break under fire and drop a medal worth points", () => {
    const world = createWorld(stageWith({ crates: [crate] }));
    play(world, 1, { shoot: true });
    expect(world.crates).toEqual([]);
    expect(world.pickups.map(({ kind, y }) => [kind, y])).toEqual([["medal", GROUND_Y]]);
    play(world, 1, { right: true });
    expect(world.pickups).toEqual([]);
    expect(world).toMatchObject({ score: MEDAL_POINTS, tally: { medals: 1, medalsHidden: 1 } });
  });

  it("break under the knife", () => {
    const world = createWorld(stageWith({ crates: [{ x: 120 }] }));
    play(world, STEP_SECONDS, { shoot: true });
    expect(world.crates).toEqual([]);
    expect(world.tally.shots).toBe(0);
  });

  it("break in the blast of a bomb", () => {
    const world = createWorld(stageWith({ crates: [{ x: 230 }] }), undefined, withBombs);
    play(world, 2, { bomb: true });
    expect(world.crates).toEqual([]);
  });

  it("drop bombs only for a hero who can throw them, and a checkpoint doesn't take them away", () => {
    const world = createWorld(stageWith({ crates: [crate], checkpoints: [100, 300] }), undefined, withBombs);
    play(world, 1, { shoot: true });
    play(world, 2.5, { right: true });
    expect(world.progress.checkpoint).toBe(300);
    expect(world.bombs).toBe(7);
  });

  it("don't stop the hero", () => {
    const world = createWorld(stageWith({ crates: [crate] }));
    play(world, 2, { right: true });
    expect(world.hero.x).toBeGreaterThan(300);
  });

  it("don't spoil the bonus for aim", () => {
    const world = createWorld(stageWith({ width: 300, crates: [{ x: 170 }], soldiers: [{ x: 250 }] }));
    play(world, 1.5, { shoot: true });
    expect(world.tally).toMatchObject({ kills: 1, shotsNeeded: 4 });
  });
});

describe("prisoners", () => {
  const prisoners = [{ x: 200, name: "GRETA" }];

  it("are freed once by reaching them, for points", () => {
    const world = createWorld(stageWith({ prisoners }));
    play(world, 0.5, { right: true });
    expect(world.freed).toEqual([]);
    play(world, 1, { right: true });
    play(world, 1, { left: true });
    expect(world).toMatchObject({ freed: ["GRETA"], score: PRISONER_POINTS });
  });

  it("are remembered in the next stage and at checkpoints", () => {
    const stage = stageWith({ prisoners, checkpoints: [100, 300] });
    const world = createWorld(stage);
    play(world, 2, { right: true });
    const resumed = createWorld(stage, world.progress);
    expect(resumed).toMatchObject({ freed: ["GRETA"], prisoners: [], tally: { prisoners: 1 } });
    expect(createWorld(stage, progressInto(stage, world))).toMatchObject({ freed: ["GRETA"], total: { prisoners: 1 } });
  });
});

describe("credits", () => {
  function loseLastLife(world: World): void {
    world.lives = 1;
    hurtHero(world, 0, 0, 5000);
    play(world, 1.5);
  }

  it("carry on from the checkpoint with full lives and the same score, three times", () => {
    const world = createWorld(stageWith({ checkpoints: [100, 300] }), undefined, withBombs);
    play(world, 2, { right: true });
    world.score = 900;
    for (const left of [2, 1, 0]) {
      loseLastLife(world);
      expect(world.status).toBe("offeringCredit");
      useCredit(world);
      expect(world).toMatchObject({ status: "playing", lives: 3, credits: left, score: 900, bombs: 5, hero: { x: 300, health: 100 } });
      expect(world.progress).toMatchObject({ checkpoint: 300, lives: 3, credits: left });
      play(world, 2.5);
    }
    loseLastLife(world);
    expect(world.status).toBe("gameOver");
  });

  it("can be declined, and wait for the answer", () => {
    const world = createWorld(stageWith());
    loseLastLife(world);
    play(world, 5, { right: true });
    expect(world).toMatchObject({ status: "offeringCredit", credits: 3 });
    declineCredit(world);
    useCredit(world);
    expect(world).toMatchObject({ status: "gameOver", credits: 3 });
  });

  it("carry over to the next stage", () => {
    const world = createWorld(stageWith());
    loseLastLife(world);
    useCredit(world);
    expect(createWorld(stageWith(), progressInto(stageWith(), world)).credits).toBe(2);
  });
});

describe("rank", () => {
  const bonuses = (share: number) => {
    const each = MOST_BONUS * share * 2;
    return { aimBonus: each, healthBonus: each, livesBonus: each, speedBonus: each };
  };
  const tally = (share: number, medals = 10) => ({ ...newTally({ medals, medalsHidden: 10, prisoners: 4 }), ...bonuses(share) });

  it("runs from C to S with bonuses, medals and prisoners", () => {
    expect(rankOf(tally(1), 4, 0, 2)).toBe("S");
    expect(rankOf(tally(1, 0), 0, 0, 2)).toBe("A");
    expect(rankOf(tally(0.5), 2, 0, 2)).toBe("B");
    expect(rankOf(tally(0.2, 0), 0, 0, 2)).toBe("C");
  });

  it("suffers from credits, which rule out an S", () => {
    expect(rankOf(tally(1), 4, 1, 2)).toBe("A");
    expect(rankOf(tally(0.5), 2, 3, 2)).toBe("C");
  });
});

describe("what the castle hides", () => {
  it.each(CASTLE)("rests on its ledge, clear of the start and the end: $id", ({ stage }) => {
    const { crates = [], prisoners = [], ledges, width } = stage;
    for (const { x, ledge } of [...crates, ...prisoners]) {
      expect(x).toBeGreaterThan(80);
      expect(x).toBeLessThan(width - 50);
      if (ledge === undefined) {
        // Level ground, so that a crate doesn't hang over a slope.
        expect(Math.abs(groundAt(stage, x - 10) - groundAt(stage, x + 10))).toBeLessThan(1);
        continue;
      }
      const { x: left, width: length } = ledges[ledge]!;
      expect(x - 10).toBeGreaterThanOrEqual(left);
      expect(x + 10).toBeLessThanOrEqual(left + length);
    }
  });

  it("has a medal in every stage before the commander, and a prisoner with a name of their own", () => {
    const stages = CASTLE.slice(0, -1).map(({ stage }) => stage);
    for (const { crates = [], prisoners = [] } of stages) expect([crates.length, prisoners.length]).toEqual([3, 1]);
    expect(new Set(stages.flatMap(({ prisoners = [] }) => prisoners.map(({ name }) => name))).size).toBe(stages.length);
  });
});
