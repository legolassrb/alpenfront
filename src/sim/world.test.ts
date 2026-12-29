import { describe, expect, it } from "vitest";
import { STEP_SECONDS } from "../config";
import { GROUND_Y, type Stage } from "./stage";
import { createWorld, stepWorld, type Input, type World } from "./world";

const idle: Input = { left: false, right: false, up: false, down: false, jump: false, shoot: false };
const rifleman = (x: number, y = GROUND_Y) => ({ x, y, walks: true });

function stageWith(parts: Partial<Stage> = {}): Stage {
  return { width: 1000, ledges: [], checkpoints: [100], riflemen: [], ...parts };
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
    const world = createWorld(stageWith({ riflemen: [rifleman(200)] }));
    play(world, 0.5, { shoot: true });
    expect(world.score).toBe(100);
    play(world, 1);
    expect(world.riflemen).toHaveLength(0);
  });

  it("hits a rifleman overhead when aiming up", () => {
    const world = createWorld(stageWith({ riflemen: [{ ...rifleman(105, 80), walks: false }] }));
    play(world, 0.5, { shoot: true, up: true });
    expect(world.score).toBe(100);
  });

  it("gives a warning before a rifleman fires", () => {
    const world = createWorld(stageWith({ riflemen: [rifleman(200)] }));
    play(world, 0.5);
    expect(world.riflemen[0]?.state).toBe("aiming");
    expect(world.bullets).toHaveLength(0);
    play(world, 0.2);
    expect(world.bullets).toHaveLength(1);
  });

  it("kills a standing hero but misses a crouching one", () => {
    const standing = createWorld(stageWith({ riflemen: [rifleman(200)] }));
    play(standing, 2);
    expect(standing.lives).toBe(2);

    const crouching = createWorld(stageWith({ riflemen: [rifleman(200)] }));
    play(crouching, 6, { down: true });
    expect(crouching.lives).toBe(3);
  });
});

describe("lives", () => {
  it("returns the hero to the latest checkpoint, safe for a moment", () => {
    const world = createWorld(stageWith({ checkpoints: [100, 300], riflemen: [rifleman(620)] }));
    play(world, 3, { right: true });
    play(world, 5, {}, () => {
      if (world.lives === 2 && !world.hero.dead) world.riflemen = [];
    });
    expect(world.lives).toBe(2);
    expect(world.hero.x).toBe(300);
  });

  it("ends the game when the last life is lost", () => {
    const world = createWorld(stageWith({ riflemen: [rifleman(200)] }));
    play(world, 30);
    expect(world.lives).toBe(0);
    expect(world.status).toBe("gameOver");
  });

  it("clears the stage at its far end", () => {
    const world = createWorld(stageWith());
    play(world, 10, { right: true });
    expect(world.status).toBe("cleared");
  });
});

describe("saved progress", () => {
  it("records lives and score when the hero reaches a checkpoint", () => {
    const world = createWorld(stageWith({ checkpoints: [100, 300], riflemen: [rifleman(200)] }));
    play(world, 0.5, { shoot: true });
    expect(world.progress).toEqual({ checkpoint: 100, lives: 3, score: 0 });
    play(world, 2, { right: true });
    expect(world.progress).toEqual({ checkpoint: 300, lives: 3, score: 100 });
  });

  it("continues from the checkpoint, facing only the enemies past it", () => {
    const stage = stageWith({ checkpoints: [100, 300], riflemen: [rifleman(200), rifleman(700)] });
    const world = createWorld(stage, { checkpoint: 300, lives: 2, score: 500 });
    expect(world).toMatchObject({ lives: 2, score: 500, hero: { x: 300 } });
    expect(world.riflemen.map((r) => r.x)).toEqual([700]);
  });
});
