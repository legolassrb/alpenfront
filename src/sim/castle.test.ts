import { describe, expect, it } from "vitest";
import { STEP_SECONDS } from "../config";
import { CASTLE, type CastleStage, type StageId } from "./castle";
import { COMMANDER_HEALTH } from "./commander";
import { bonusOf } from "./score";
import { groundAt, type Stage } from "./stage";
import { createWorld, progressInto, stepWorld, type Input, type World } from "./world";

const idle: Input = { left: false, right: false, up: false, down: false, jump: false, shoot: false, bomb: false };

function play(world: World, seconds: number, choose: (world: World, time: number) => Partial<Input>): void {
  for (let time = 0; time < seconds && world.status === "playing"; time += STEP_SECONDS) {
    stepWorld(world, { ...idle, ...choose(world, time) }, STEP_SECONDS);
  }
}

const throne = CASTLE.at(-1)!.stage;

describe("castle", () => {
  it("leads from the path through ten stages to the commander", () => {
    expect(CASTLE.map(({ label }) => label)).toEqual(["OPENING", ...Array.from({ length: 10 }, (_, i) => `STAGE ${i + 1}`)]);
    expect(CASTLE.filter(({ stage }) => stage.commander !== undefined).map(({ id }) => id)).toEqual(["throne"]);
  });

  it.each(CASTLE.slice(0, -1))("can be walked and shot through from end to end: $id", ({ stage }) => {
    const world = createWorld(stage);
    // Enemies are covered elsewhere. This checks that nothing in the layout stops the hero.
    world.soldiers = [];
    play(world, 60, () => ({ right: true, shoot: true }));
    expect(world.status).toBe("cleared");
  });

  it("leads uphill, downhill and straight ahead", () => {
    const slopes = ({ ground }: Stage) => ground.slice(1).map(({ y }, i) => ground[i]!.y - y);
    const stageOf = (id: StageId) => CASTLE.find((place) => place.id === id)!.stage;
    const climb = (id: StageId) => slopes(stageOf(id)).reduce((sum, rise) => sum + rise, 0);
    expect(climb("gates")).toBeGreaterThan(150);
    expect(climb("cellars")).toBeLessThan(-150);
    for (const id of ["hallway", "library"] as const) expect(slopes(stageOf(id)).every((rise) => rise === 0)).toBe(true);
    for (const id of ["path", "armory", "stairs", "ramparts", "clockTower"] as const) {
      expect(Math.max(...slopes(stageOf(id)))).toBeGreaterThan(40);
      expect(Math.min(...slopes(stageOf(id)))).toBeLessThan(-40);
    }
  });

  it.each(CASTLE)("never leaves the hero far from a checkpoint: $id", ({ stage }) => {
    const places = [...stage.checkpoints, stage.width - 40];
    for (const [i, x] of places.slice(1).entries()) expect(x - places[i]!).toBeLessThanOrEqual(780);
  });

  it.each(CASTLE)("puts every ledge within a jump of the ground or another ledge: $id", ({ stage }: CastleStage) => {
    for (const ledge of stage.ledges) {
      const middle = ledge.x + ledge.width / 2;
      const steps = stage.ledges.filter((l) => l.y > ledge.y && l.x < ledge.x + ledge.width + 60 && l.x + l.width > ledge.x - 60);
      const lowest = Math.min(groundAt(stage, middle), ...steps.map(({ y }) => y));
      expect(lowest - ledge.y).toBeLessThanOrEqual(62);
    }
  });

  it.each(CASTLE)("keeps soldiers off the checkpoints, where the hero returns: $id", ({ stage }) => {
    for (const checkpoint of stage.checkpoints) {
      const close = stage.soldiers.filter(({ x, ledge }) => ledge === undefined && Math.abs(x - checkpoint) < 80);
      expect(close).toEqual([]);
    }
  });

  it.each(CASTLE)("lets the hero beat every machine-gun nest by ducking and shooting: $id", ({ stage }) => {
    for (const nest of stage.soldiers.filter(({ kind }) => kind === "gunner")) {
      const world = createWorld({ ...stage, soldiers: [nest], checkpoints: [nest.x - 130], gates: [] });
      play(world, 5, () => ({ down: true, shoot: true }));
      expect(world).toMatchObject({ hero: { health: 100 }, soldiers: [] });
    }
  });

  it("carries the score into the next stage, which starts with full health", () => {
    const world = createWorld(CASTLE[0]!.stage);
    world.hero.health = 10;
    world.score = 900;
    const progress = progressInto(CASTLE[1]!.stage, world);
    expect(createWorld(CASTLE[1]!.stage, progress)).toMatchObject({ score: 900, hero: { x: 40, health: 100 } });
  });
});

describe("commander", () => {
  it("warns before each attack", () => {
    const world = createWorld(throne);
    world.hero.x = 320;
    const states: string[] = [];
    play(world, 4, () => {
      const { state } = world.commander!;
      if (states.at(-1) !== state) states.push(state);
      return { down: true };
    });
    expect(states.slice(0, 5)).toEqual(["waiting", "walking", "warning", "attacking", "resting"]);
  });

  it("opens each phase with a new attack", () => {
    const openings = [1, 0.6, 0.3].map((share) => {
      const world = createWorld(throne);
      world.hero.x = 330;
      world.hero.safeTimer = 99;
      world.commander!.health = COMMANDER_HEALTH * share;
      play(world, 1.5, () => ({ shoot: true, down: true }));
      play(world, 1.5, () => ({}));
      return [world.commander!.phase, world.commander!.attack];
    });
    expect(openings).toEqual([[1, "salvo"], [2, "mortar"], [3, "charge"]]);
  });

  it("can't reach a hero on a balcony with a charge", () => {
    const charge = (y: number) => {
      const world = createWorld(throne);
      Object.assign(world.hero, { x: 445, y });
      Object.assign(world.commander!, { state: "attacking", attack: "charge", phase: 3 });
      play(world, 1, () => ({}));
      return world.hero.health;
    };
    expect(charge(130)).toBe(100);
    // The charge runs right through the hero, but hurts only once.
    expect(charge(188)).toBeGreaterThan(35);
    expect(charge(188)).toBeLessThan(55);
  });

  it("clears the castle when beaten, and only then", () => {
    const world = createWorld(throne);
    world.hero.x = 600;
    world.hero.safeTimer = 99;
    play(world, 1, () => ({ right: true }));
    expect(world.status).toBe("playing");
    world.commander!.health = 1;
    play(world, 6, ({ hero, commander }) => ({
      left: commander!.x < hero.x,
      right: commander!.x > hero.x,
      shoot: true,
    }));
    expect(world.status).toBe("cleared");
    expect(world.score).toBe(5000 + bonusOf(world.tally));
  });
});
