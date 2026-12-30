import { describe, expect, it } from "vitest";
import { STEP_SECONDS } from "../config";
import { ATTACKS } from "./combat";
import { GUN_IDS, GUNS, type GunId } from "./guns";
import { GROUND_Y, type SoldierSpawn, type Stage } from "./stage";
import { offerUpgrades, statsFor, UPGRADE_IDS, type UpgradeId } from "./upgrades";
import { createWorld, stepWorld, type Input, type World } from "./world";

const idle: Input = { left: false, right: false, up: false, down: false, jump: false, shoot: false, bomb: false };

function worldWith(soldiers: SoldierSpawn[], upgrades: UpgradeId[] = [], gun: GunId = "rifle", parts: Partial<Stage> = {}): World {
  const ground = [{ x: 0, y: GROUND_Y }];
  const stage = { width: 1000, ground, ledges: [], checkpoints: [100], soldiers, ...parts };
  // The middle of every range, so that nothing is critical or strays.
  return createWorld(stage, undefined, { gun, upgrades }, () => 0.5);
}

function play(world: World, seconds: number, keys: Partial<Input> = {}, each?: () => void): void {
  for (let i = 0; i < Math.round(seconds / STEP_SECONDS); i++) {
    stepWorld(world, { ...idle, ...keys }, STEP_SECONDS);
    each?.();
  }
}

/** Health an enemy too tough to fall loses while the hero shoots. */
function damageDealt(upgrades: UpgradeId[], { seconds = 3, x = 200, gun = "rifle" as GunId, health = 100_000 } = {}): number {
  const world = worldWith([{ x, kind: "gunner" }], upgrades, gun);
  Object.assign(world.soldiers[0]!, { health, maxHealth: health });
  world.hero.safeTimer = 99;
  play(world, seconds, { shoot: true });
  return health - world.soldiers[0]!.health;
}

describe("guns", () => {
  it.each(GUN_IDS)("fires at its own rate and does its own damage: %s", (gun) => {
    const { damage, shotsPerSecond, bullets } = GUNS[gun];
    const world = worldWith([], [], gun);
    play(world, 4, { shoot: true });
    expect(world.hero.shotsFired / 4).toBeCloseTo(shotsPerSecond, -0.5);
    const dealt = damageDealt([], { gun, x: 150, seconds: 4 });
    expect(dealt / (4 * damage * shotsPerSecond * bullets)).toBeGreaterThan(0.75);
    expect(dealt / (4 * damage * shotsPerSecond * bullets)).toBeLessThan(1.25);
  });

  it("are about equally strong, so that none is the only right choice", () => {
    const strengths = GUN_IDS.map((gun) => {
      const { damage, shotsPerSecond, bullets, criticalChance } = GUNS[gun];
      return damage * shotsPerSecond * bullets * (1 + criticalChance);
    });
    expect(Math.max(...strengths) / Math.min(...strengths)).toBeLessThan(1.75);
  });

  it("let the long rifle and the flamethrower hit enemies in a row", () => {
    const row = [{ x: 150 }, { x: 165 }];
    const long = worldWith(row, [], "marksman");
    play(long, 0.2, { shoot: true });
    expect(long.score).toBe(200);
    const rifle = worldWith(row);
    play(rifle, 0.45, { shoot: true });
    expect(rifle.score).toBe(100);
  });
});

describe("health", () => {
  it("lets the hero survive several hits, then costs a life", () => {
    const world = worldWith([{ x: 200 }]);
    let hits = 0;
    let last = 100;
    play(world, 60, {}, () => {
      if (world.status === "playing" && !world.hero.dead && world.hero.health < last) hits += 1;
      last = world.hero.health;
    });
    expect(hits).toBeGreaterThanOrEqual(4);
    expect(world.status).toBe("offeringCredit");
  });

  it("makes slow attacks hurt more than fast ones", () => {
    const bullets = Object.values(ATTACKS).filter(({ speed }) => speed > 0).sort((a, b) => a.speed - b.speed);
    const damage = bullets.map((attack) => attack.damage);
    expect(damage).toEqual([...damage].sort((a, b) => b - a));
    expect(new Set(damage).size).toBe(damage.length);
  });

  it("gives some back at each checkpoint", () => {
    const world = worldWith([], [], "rifle", { checkpoints: [100, 200] });
    world.hero.health = 20;
    play(world, 1.5, { right: true });
    expect(world.hero.health).toBe(70);
  });

  it("makes soldiers tougher deeper in the castle", () => {
    const world = worldWith([{ x: 300 }], [], "rifle", { toughness: 2 });
    expect(world.soldiers[0]!.health).toBe(60);
  });
});

describe("upgrades", () => {
  it("come in 25 kinds, and each one changes something", () => {
    expect(UPGRADE_IDS).toHaveLength(25);
    const plain = statsFor({ gun: "rifle", upgrades: [] });
    for (const id of UPGRADE_IDS) expect(statsFor({ gun: "rifle", upgrades: [id] })).not.toEqual(plain);
  });

  it("are offered in threes, without repeats or ones already held", () => {
    for (let run = 0; run < 200; run++) {
      const held: UpgradeId[] = [];
      for (let stage = 0; stage < 5; stage++) {
        const offers = offerUpgrades(held);
        expect(new Set(offers).size).toBe(3);
        for (const id of offers) {
          expect(held).not.toContain(id);
          if (["bigBombs", "deepPockets", "clusterBombs"].includes(id)) expect(held).toContain("bombBelt");
        }
        if (stage === 0) expect(offers).toContain("bombBelt");
        held.push(offers[run % 3]!);
      }
    }
  });

  it.each<[UpgradeId, number, object?]>([
    ["hollowPoints", 1.25],
    ["heavyPowder", 1.275],
    ["oiledBolt", 1.25],
    ["hairTrigger", 1.276],
    ["longBarrel", 1.12],
    ["piercingRounds", 1.1],
    ["twinBarrel", 1.35],
    ["luckyCoin", 1.2],
    ["giantSlayer", 1.4],
    ["closeQuarters", 1.6, { x: 150 }],
    ["fireRounds", 1.15],
    ["explosiveRounds", 1.28],
  ])("add damage as promised: %s", (id, expected, options = {}) => {
    const seconds = 8;
    const gain = damageDealt([id], { seconds, ...options }) / damageDealt([], { seconds, ...options });
    expect(gain).toBeGreaterThan(expected - 0.08);
    expect(gain).toBeLessThan(expected + 0.08);
  });

  it("make critical hits more likely and stronger", () => {
    expect(statsFor({ gun: "rifle", upgrades: ["sharpEye"] }).criticalChance).toBeCloseTo(0.3);
    const coin = damageDealt(["luckyCoin"], { seconds: 8 });
    expect(damageDealt(["luckyCoin", "deadlyAim"], { seconds: 8 }) / coin).toBeCloseTo(1.25, 1);
  });

  it("reward kills with health and faster fire", () => {
    const world = worldWith([{ x: 200 }], ["fieldMedic", "battleRhythm"]);
    world.hero.health = 50;
    world.hero.safeTimer = 99;
    play(world, 0.7, { shoot: true });
    expect(world.hero.health).toBe(56);
    const before = world.hero.shotsFired;
    play(world, 2, { shoot: true });
    expect(world.hero.shotsFired - before).toBeGreaterThanOrEqual(14);
  });

  it("fight harder when nearly beaten", () => {
    const shot = (health: number) => {
      const world = worldWith([{ x: 200, kind: "guard" }], ["lastStand"]);
      world.hero.health = health;
      play(world, 0.4, { shoot: true });
      return world.soldiers[0]!.maxHealth - world.soldiers[0]!.health;
    };
    expect(shot(30) / shot(80)).toBeCloseTo(1.6);
  });

  it("slow a chilled enemy", () => {
    const walked = (upgrades: UpgradeId[]) => {
      const world = worldWith([{ x: 290, kind: "guard" }], upgrades);
      play(world, 2, { shoot: true });
      return 290 - world.soldiers[0]!.x;
    };
    expect(walked(["frostRounds"])).toBeLessThan(walked([]) * 0.8);
  });

  it("protect the hero", () => {
    expect(worldWith([], ["thickCoat"]).hero.health).toBe(140);
    const lost = (upgrades: UpgradeId[]) => {
      const world = worldWith([{ x: 125, kind: "guard" }], upgrades);
      play(world, 1);
      return 100 - world.hero.health;
    };
    expect(lost(["steelVest"]) / lost([])).toBeCloseTo(0.75);
  });

  it("let the hero jump again in the air, once", () => {
    const highest = (upgrades: UpgradeId[], presses: number) => {
      const world = worldWith([], upgrades);
      let top = GROUND_Y;
      for (let i = 0; i < presses; i++) {
        play(world, 0.35, { jump: true }, () => (top = Math.min(top, world.hero.y)));
        play(world, 0.03);
      }
      return GROUND_Y - top;
    };
    expect(highest(["mountainBoots"], 2)).toBeGreaterThan(highest([], 2) + 35);
    expect(highest(["mountainBoots"], 3)).toBeLessThan(highest(["mountainBoots"], 2) + 5);
  });
});

describe("bombs", () => {
  const guards: SoldierSpawn[] = [{ x: 215, kind: "shield" }, { x: 235, kind: "shield" }];

  it("need an upgrade", () => {
    const world = worldWith(guards);
    play(world, 0.1, { bomb: true });
    expect(world.grenades).toHaveLength(0);
  });

  it("hurt everyone in reach, shields or not, and are thrown once per key press", () => {
    const world = worldWith(guards, ["bombBelt"]);
    play(world, 1.5, { bomb: true });
    expect(world.bombs).toBe(4);
    expect(world.score).toBe(400);
    expect(world.hero.health).toBe(100);
  });

  it("break into smaller ones with the cluster upgrade", () => {
    const world = worldWith([], ["bombBelt", "clusterBombs"]);
    play(world, 3, { bomb: true });
    expect(world.impacts.filter(({ on }) => on === "explosion")).toHaveLength(4);
  });

  it("come back at checkpoints", () => {
    const world = worldWith([], ["bombBelt", "deepPockets"], "rifle", { checkpoints: [100, 200] });
    expect(world.bombs).toBe(10);
    play(world, 0.1, { bomb: true });
    play(world, 1.5, { right: true });
    expect(world.bombs).toBe(10);
  });

  it("damage gates", () => {
    const world = worldWith([], ["bombBelt"], "rifle", { gates: [{ x: 170, health: 70 }] });
    play(world, 2, { bomb: true });
    expect(world.gates).toHaveLength(0);
  });
});
