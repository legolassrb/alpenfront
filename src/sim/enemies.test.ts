import { describe, expect, it } from "vitest";
import { STEP_SECONDS } from "../config";
import { hurtHero } from "./combat";
import { GROUND_Y, type SoldierSpawn, type Stage } from "./stage";
import { createWorld, stepWorld, type Impact, type Input, type World } from "./world";

const idle: Input = { left: false, right: false, up: false, down: false, jump: false, shoot: false, bomb: false };

function worldWith(parts: Partial<Stage>): World {
  const ground = [{ x: 0, y: GROUND_Y }];
  return createWorld({ width: 1000, ground, ledges: [], checkpoints: [100], soldiers: [], ...parts });
}

function play(world: World, seconds: number, keys: Partial<Input> = {}, each?: () => void): void {
  for (let i = 0; i < Math.round(seconds / STEP_SECONDS); i++) {
    stepWorld(world, { ...idle, ...keys }, STEP_SECONDS);
    each?.();
  }
}

const facing = (soldier: SoldierSpawn) => worldWith({ soldiers: [soldier] });
const struck = (world: World, on: Impact["on"]) => world.impacts.filter((impact) => impact.on === on).length;

describe("grenade thrower", () => {
  it("hits a hero who stays put, even crouching", () => {
    const world = facing({ x: 240, kind: "grenadier" });
    play(world, 3, { down: true });
    expect(struck(world, "explosion")).toBe(1);
    expect(world.hero.health).toBeLessThan(80);
  });

  it("misses a hero who moves away", () => {
    const world = facing({ x: 240, kind: "grenadier" });
    play(world, 0.8);
    expect(world.grenades).toHaveLength(1);
    play(world, 0.7, { left: true });
    play(world, 0.9);
    expect(struck(world, "explosion")).toBe(1);
    expect(world.hero.health).toBe(100);
  });
});

describe("machine-gun nest", () => {
  it("fires a burst over a crouching hero, then pauses", () => {
    const world = facing({ x: 280, kind: "gunner" });
    play(world, 0.7, { down: true });
    expect(world.attacks).toHaveLength(0);
    play(world, 1.7, { down: true });
    expect(world.attacks).toHaveLength(5);
    expect(world.hero.health).toBe(100);
  });

  it("takes several hits", () => {
    const world = facing({ x: 200, kind: "gunner" });
    play(world, 0.5, { shoot: true, down: true });
    expect(world.score).toBe(0);
    play(world, 1.2, { shoot: true, down: true });
    expect(world.score).toBe(300);
  });
});

describe("shield soldier", () => {
  it("stops shots until he lowers the shield to fire", () => {
    const world = facing({ x: 290, kind: "shield" });
    play(world, 1.5, { shoot: true, down: true });
    expect(struck(world, "shield")).toBeGreaterThan(1);
    expect(world.score).toBe(0);
    play(world, 3, { shoot: true, down: true });
    expect(world.score).toBe(200);
  });
});

describe("armored guard", () => {
  it("strikes only up close, after a warning", () => {
    const world = facing({ x: 125, kind: "guard" });
    play(world, 0.5);
    expect(world.soldiers[0]?.state).toBe("aiming");
    expect(world.hero.health).toBe(100);
    play(world, 0.4);
    expect(world.hero.health).toBeLessThan(70);
  });

  it("misses a hero who steps back in time", () => {
    const world = facing({ x: 125, kind: "guard" });
    play(world, 0.8, { left: true });
    expect(world.attacks).toHaveLength(1);
    expect(world.hero.health).toBe(100);
  });
});

describe("ambush", () => {
  it("keeps a soldier out of sight until the hero has passed", () => {
    const world = facing({ x: 150, ambush: 300 });
    play(world, 1.5, { right: true, shoot: true });
    expect(world.soldiers[0]?.state).toBe("hidden");
    play(world, 0.8, { right: true });
    expect(world.soldiers[0]?.state).not.toBe("hidden");
  });
});

describe("gate", () => {
  it("blocks the way and incoming shots until it is shot down", () => {
    const world = worldWith({ gates: [{ x: 200, health: 80 }], soldiers: [{ x: 260 }] });
    play(world, 3, { right: true });
    expect(world.hero.x).toBeLessThan(200);
    expect(world.hero.health).toBe(100);
    play(world, 1.2, { shoot: true });
    expect(struck(world, "gateBroken")).toBe(1);
    world.soldiers = [];
    play(world, 1, { right: true });
    expect(world.hero.x).toBeGreaterThan(200);
  });
});

describe("stairs", () => {
  const slope = [
    { x: 0, y: 600 },
    { x: 1000, y: 0 },
  ];

  it("lets shots follow the slope to an enemy above", () => {
    const world = worldWith({ ground: slope, soldiers: [{ x: 220 }] });
    play(world, 0.8, { shoot: true });
    expect(world.score).toBe(100);
  });

  it("lets the hero duck a shot from farther up", () => {
    const crouching = worldWith({ ground: slope, soldiers: [{ x: 220 }] });
    play(crouching, 5, { down: true });
    expect(crouching.hero.health).toBe(100);
    const standing = worldWith({ ground: slope, soldiers: [{ x: 220 }] });
    play(standing, 2);
    expect(standing.hero.health).toBeLessThan(100);
  });
});

describe("deeper in the castle", () => {
  it("makes the same shot cost more health", () => {
    const lost = (fierceness?: number) => {
      const stage: Stage = { width: 1000, checkpoints: [40], ground: [{ x: 0, y: 188 }], ledges: [], soldiers: [], fierceness };
      const world = createWorld(stage);
      hurtHero(world, 0, 0, 20);
      return 100 - world.hero.health;
    };
    expect(lost(2)).toBeGreaterThan(lost() * 1.6);
  });
});
