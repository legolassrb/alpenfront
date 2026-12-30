import { describe, expect, it } from "vitest";
import { STEP_SECONDS } from "../config";
import { GROUND_Y, type Stage } from "./stage";
import { createWorld, declineCredit, stepWorld, useCredit, type Input, type World } from "./world";

const idle: Input = { left: false, right: false, up: false, down: false, jump: false, shoot: false, bomb: false };
const rifleman = (x: number) => ({ x });

function stageWith(parts: Partial<Stage> = {}): Stage {
  return { width: 1000, ground: [{ x: 0, y: GROUND_Y }], ledges: [], checkpoints: [100], soldiers: [], ...parts };
}

function play(world: World, seconds: number, keys: Partial<Input> = {}, each?: () => void): void {
  for (let i = 0; i < Math.round(seconds / STEP_SECONDS); i++) {
    stepWorld(world, { ...idle, ...keys }, STEP_SECONDS);
    each?.();
  }
}

function jumpHeight(holdSeconds: number): number {
  const world = createWorld(stageWith());
  let top = GROUND_Y;
  const track = () => (top = Math.min(top, world.hero.y));
  play(world, holdSeconds, { jump: true }, track);
  play(world, 1, {}, track);
  return GROUND_Y - top;
}

describe("hero", () => {
  it("runs both ways and stops at the edge of the stage", () => {
    const world = createWorld(stageWith());
    play(world, 0.5, { right: true });
    expect(world.hero.x).toBeGreaterThan(140);
    play(world, 5, { left: true });
    expect(world.hero.x).toBe(8);
  });

  it("jumps higher when the key is held", () => {
    expect(jumpHeight(0.5)).toBeGreaterThan(56);
    expect(jumpHeight(0.05)).toBeLessThan(25);
  });

  it("jumps once per key press", () => {
    const world = createWorld(stageWith());
    play(world, 2, { jump: true });
    expect(world.hero.grounded).toBe(true);
  });

  it("jumps up through a ledge and lands on it", () => {
    const world = createWorld(stageWith({ ledges: [{ x: 80, y: 134, width: 60 }] }));
    play(world, 0.5, { jump: true });
    play(world, 1);
    expect(world.hero.y).toBe(134);
  });

  it("aims down only in the air", () => {
    const world = createWorld(stageWith());
    play(world, 0.1, { down: true });
    expect(world.hero).toMatchObject({ aim: "forward", crouching: true });
    play(world, 0.1, { jump: true, down: true });
    expect(world.hero).toMatchObject({ aim: "down", crouching: false });
  });
});

describe("combat", () => {
  it("scores when a shot hits a rifleman", () => {
    const world = createWorld(stageWith({ soldiers: [rifleman(200)] }));
    play(world, 0.7, { shoot: true });
    expect(world.score).toBe(100);
    play(world, 1);
    expect(world.soldiers).toHaveLength(0);
  });

  it("hits a rifleman overhead when aiming up", () => {
    const world = createWorld(
      stageWith({ ledges: [{ x: 80, y: 80, width: 60 }], soldiers: [{ x: 105, ledge: 0 }] }),
    );
    play(world, 0.5, { shoot: true, up: true });
    expect(world.score).toBe(100);
  });

  it("gives a warning before a rifleman fires", () => {
    const world = createWorld(stageWith({ soldiers: [rifleman(200)] }));
    play(world, 0.5);
    expect(world.soldiers[0]?.state).toBe("aiming");
    expect(world.bullets).toHaveLength(0);
    play(world, 0.2);
    expect(world.bullets).toHaveLength(1);
  });

  it("hurts a standing hero but misses a crouching one", () => {
    const standing = createWorld(stageWith({ soldiers: [rifleman(200)] }));
    play(standing, 2);
    expect(standing.hero.health).toBeLessThan(100);

    const crouching = createWorld(stageWith({ soldiers: [rifleman(200)] }));
    play(crouching, 6, { down: true });
    expect(crouching.hero.health).toBe(100);
  });
});

describe("the one life", () => {
  it("ends when the health runs out, and only a credit brings the hero back", () => {
    const world = createWorld(stageWith({ checkpoints: [100, 300], soldiers: [rifleman(620)] }));
    play(world, 3, { right: true });
    world.hero.health = 1;
    play(world, 5);
    expect(world).toMatchObject({ status: "offeringCredit", hero: { dead: true, health: 0 } });
    useCredit(world);
    expect(world).toMatchObject({ status: "playing", credits: 2, hero: { x: 300, dead: false, health: 100 } });
    expect(world.hero.safeTimer).toBeGreaterThan(0);
  });

  it("gets 50 health back at each checkpoint, up to the most there is", () => {
    for (const [before, after] of [[20, 70], [80, 100]] as const) {
      const world = createWorld(stageWith({ checkpoints: [100, 150] }));
      world.hero.health = before;
      play(world, 1, { right: true });
      expect(world.hero.health).toBe(after);
    }
  });

  it("ends the game when no credit is used", () => {
    const world = createWorld(stageWith({ soldiers: [rifleman(200)] }));
    play(world, 90);
    expect(world).toMatchObject({ credits: 3, status: "offeringCredit" });
    declineCredit(world);
    expect(world.status).toBe("gameOver");
  });

  it("clears the stage at its far end", () => {
    const world = createWorld(stageWith());
    play(world, 10, { right: true });
    expect(world.status).toBe("cleared");
  });
});

describe("saved progress", () => {
  it("records the score when the hero reaches a checkpoint", () => {
    const world = createWorld(stageWith({ checkpoints: [100, 300], soldiers: [rifleman(200)] }));
    play(world, 0.7, { shoot: true });
    expect(world.progress).toEqual({ checkpoint: 100, score: 0 });
    play(world, 2, { right: true });
    expect(world.progress).toMatchObject({ checkpoint: 300, score: 100 });
  });

  it("continues from the checkpoint, facing only the enemies past it", () => {
    const stage = stageWith({ checkpoints: [100, 300], soldiers: [rifleman(200), rifleman(700)] });
    const world = createWorld(stage, { checkpoint: 300, score: 500 });
    expect(world).toMatchObject({ score: 500, hero: { x: 300 } });
    expect(world.soldiers.map((r) => r.x)).toEqual([700]);
  });

  it("returns to the last checkpoint passed when the stage has been laid out anew since", () => {
    const stage = stageWith({ checkpoints: [100, 300, 600], soldiers: [rifleman(200), rifleman(400)], prisoners: [{ x: 500, name: "GRETA" }] });
    const world = createWorld(stage, { checkpoint: 590, score: 500, freed: ["GRETA"] });
    expect(world).toMatchObject({ hero: { x: 300 }, progress: { checkpoint: 300 }, prisoners: [] });
    expect(world.soldiers.map((r) => r.x)).toEqual([400]);
  });
});

describe("uneven ground", () => {
  const hill = [
    { x: 0, y: 188 },
    { x: 200, y: 188 },
    { x: 300, y: 148 },
    { x: 400, y: 188 },
  ];

  it("keeps the hero's feet on the ground uphill and downhill", () => {
    const world = createWorld(stageWith({ ground: hill }));
    let highest = GROUND_Y;
    play(world, 3.2, { right: true }, () => {
      expect(world.hero.grounded).toBe(true);
      highest = Math.min(highest, world.hero.y);
    });
    expect(highest).toBeLessThan(150);
    expect(world.hero.y).toBe(188);
  });

  it("lets the hero duck a shot from slightly higher ground", () => {
    const ground = [
      { x: 0, y: 188 },
      { x: 150, y: 188 },
      { x: 190, y: 172 },
    ];
    const crouching = createWorld(stageWith({ ground, soldiers: [rifleman(220)] }));
    play(crouching, 6, { down: true });
    expect(crouching.hero.health).toBe(100);

    const standing = createWorld(stageWith({ ground, soldiers: [rifleman(220)] }));
    play(standing, 2);
    expect(standing.hero.health).toBeLessThan(100);
  });

  it("lets the hero hit an enemy on level ground from the slope above", () => {
    const ground = [
      { x: 0, y: 128 },
      { x: 160, y: 188 },
    ];
    const world = createWorld(stageWith({ ground, soldiers: [rifleman(230)] }));
    play(world, 0.6, { shoot: true });
    expect(world.tally.kills).toBe(1);
  });

  it("stops bullets that hit a hillside", () => {
    const steep = [
      { x: 0, y: 188 },
      { x: 150, y: 188 },
      { x: 170, y: 130 },
    ];
    const world = createWorld(stageWith({ ground: steep }));
    play(world, 0.5, { shoot: true });
    expect(world.impacts[0]).toMatchObject({ on: "ground" });
  });

  it("brings a hero who is shot in the air back to the ground", () => {
    const world = createWorld(stageWith());
    play(world, 0.3, { jump: true });
    world.hero.dead = true;
    world.hero.respawnTimer = 1;
    play(world, 0.8);
    expect(world.hero.y).toBe(GROUND_Y);
  });
});
