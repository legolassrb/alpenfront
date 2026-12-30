import { describe, expect, it } from "vitest";
import { CASTLE } from "../sim/castle";
import { addTallies, newTally } from "../sim/score";
import { createWorld } from "../sim/world";
import { DEFAULT_CONTROLS, ENTER, isControls, rebind } from "./controls";
import { DEFAULT_LOOK, isLook, randomLook } from "./look";
import { Profile, type SavedRun } from "./profile";

function memoryStore(entries: Record<string, string> = {}) {
  const map = new Map(Object.entries(entries));
  return {
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, value: string) => void map.set(key, value),
    removeItem: (key: string) => void map.delete(key),
  };
}

const run: SavedRun = {
  look: { headgear: 2, uniform: 1, skin: 1, name: "ANNA" },
  stage: 2,
  gun: "shotgun",
  upgrades: ["bombBelt", "sharpEye"],
  progress: { checkpoint: 680, lives: 2, score: 400 },
};

describe("profile", () => {
  it("remembers everything on the next visit", () => {
    const store = memoryStore();
    const first = new Profile(store);
    first.look = run.look;
    first.scanlines = false;
    first.screenShake = false;
    first.musicVolume = 0;
    first.soundVolume = 10;
    first.controls = rebind(DEFAULT_CONTROLS, "jump", 32);
    first.gun = "revolver";
    first.run = run;

    const next = new Profile(store);
    expect(next.look).toEqual(run.look);
    expect(next.scanlines).toBe(false);
    expect(next.screenShake).toBe(false);
    expect(next.musicVolume).toBe(0);
    expect(next.soundVolume).toBe(10);
    expect(next.controls.jump).toBe(32);
    expect(next.gun).toBe("revolver");
    expect(next.run).toEqual(run);
  });

  it("forgets a finished run", () => {
    const profile = new Profile(memoryStore());
    profile.run = run;
    profile.run = undefined;
    expect(profile.run).toBeUndefined();
  });

  it("continues a run saved before there were stages on the opening", () => {
    const { stage, ...older } = run;
    const profile = new Profile(memoryStore({ "alpenfront.run": JSON.stringify(older) }));
    expect(profile.run).toEqual({ ...run, stage: 0 });
  });

  it("continues a run saved before there were guns, with a rifle", () => {
    const { gun, upgrades, ...older } = run;
    const profile = new Profile(memoryStore({ "alpenfront.run": JSON.stringify(older) }));
    expect(profile.run).toEqual({ ...run, gun: "rifle", upgrades: [] });
  });

  it("continues a run from 0.3.0, which counted no medals, prisoners or credits", () => {
    const { medals, medalsHidden, prisoners, ...older } = newTally({ enemies: 11, kills: 9, shots: 40 });
    const progress = { ...run.progress, tally: older, total: older };
    const profile = new Profile(memoryStore({ "alpenfront.run": JSON.stringify({ ...run, stage: "gates", progress }) }));
    const world = createWorld(CASTLE[2]!.stage, profile.run!.progress);
    expect(world).toMatchObject({ credits: 3, freed: [], lives: 2, tally: { kills: 9, medals: 0, medalsHidden: 2 } });
    expect(Object.values(addTallies(world.total, world.tally)).every(Number.isFinite)).toBe(true);
  });

  it("keeps credits and freed prisoners, and ignores damaged ones", () => {
    const store = memoryStore();
    const profile = new Profile(store);
    profile.run = { ...run, progress: { ...run.progress, credits: 1, freed: ["GRETA"] } };
    expect(new Profile(store).run?.progress).toMatchObject({ credits: 1, freed: ["GRETA"] });
    profile.run = { ...run, progress: { ...run.progress, credits: -1 } };
    expect(new Profile(store).run).toBeUndefined();
  });

  it("keeps an upgrade offer that hasn't been answered", () => {
    const profile = new Profile(memoryStore());
    profile.run = { ...run, offer: ["thickCoat", "oiledBolt", "bigBombs"] };
    expect(profile.run?.offer).toEqual(["thickCoat", "oiledBolt", "bigBombs"]);
  });

  it("ignores a run with an unknown gun or upgrade", () => {
    for (const damaged of [{ gun: "laser" }, { upgrades: ["wings"] }, { offer: "all" }]) {
      const profile = new Profile(memoryStore({ "alpenfront.run": JSON.stringify({ ...run, ...damaged }) }));
      expect(profile.run).toBeUndefined();
    }
  });

  it("keeps older controls and adds a free key for bombs", () => {
    const older = { left: 65, right: 68, up: 87, down: 83, shoot: 67, jump: 32 };
    const { controls } = new Profile(memoryStore({ "alpenfront.controls": JSON.stringify(older) }));
    expect(controls).toMatchObject(older);
    expect(isControls(controls)).toBe(true);
  });

  it("lists finished runs from the highest score down, and says which one leads", () => {
    const store = memoryStore();
    const profile = new Profile(store);
    expect(profile.scores).toEqual([]);
    expect(profile.recordScore({ score: 0, name: "EVA" })).toBe(false);
    expect(profile.recordScore({ score: 900, name: "EVA", gun: "rifle", story: 0.5 })).toBe(true);
    expect(profile.recordScore({ score: 900, name: "MAX" })).toBe(false);
    expect(profile.recordScore({ score: 400, name: "IDA" })).toBe(false);
    expect(profile.recordScore({ score: 950, name: "LEO" })).toBe(true);
    const { scores } = new Profile(store);
    expect(scores.map(({ name }) => name)).toEqual(["LEO", "EVA", "MAX", "IDA"]);
    expect(scores[1]).toEqual({ score: 900, name: "EVA", gun: "rifle", story: 0.5 });
  });

  it("keeps the ten best scores", () => {
    const profile = new Profile(memoryStore());
    for (let i = 1; i <= 12; i++) profile.recordScore({ score: i * 100, name: "EVA" });
    expect(profile.scores).toHaveLength(10);
    expect(profile.scores.at(-1)?.score).toBe(300);
  });

  it("starts the list with a high score from before there was one", () => {
    const profile = new Profile(memoryStore({ "alpenfront.highScore": '{"score":700,"name":"EVA"}' }));
    expect(profile.scores).toEqual([{ score: 700, name: "EVA" }]);
    profile.recordScore({ score: 800, name: "MAX" });
    expect(profile.scores.map(({ score }) => score)).toEqual([800, 700]);
  });

  it("ignores damaged scores", () => {
    expect(new Profile(memoryStore({ "alpenfront.scores": '[{"score":"lots"}]' })).scores).toEqual([]);
  });

  it.each([[1, "courtyard"], [3, "hallway"], [4, "stairs"], [5, "throne"]])(
    "continues a run saved by number, before the castle had ten stages: %i",
    (stage, id) => {
      const profile = new Profile(memoryStore({ "alpenfront.run": JSON.stringify({ ...run, stage }) }));
      expect(CASTLE[profile.run!.stage]!.id).toBe(id);
    },
  );

  it("ignores a run on a stage that doesn't exist", () => {
    const profile = new Profile(memoryStore({ "alpenfront.run": JSON.stringify({ ...run, stage: 9 }) }));
    expect(profile.run).toBeUndefined();
  });

  it("falls back to defaults when the saved data is damaged", () => {
    const profile = new Profile(
      memoryStore({
        "alpenfront.look": "{oops",
        "alpenfront.controls": '{"left":1}',
        "alpenfront.musicVolume": "99",
        "alpenfront.run": '{"look":{},"progress":{}}',
      }),
    );
    expect(profile.look).toEqual(DEFAULT_LOOK);
    expect(profile.controls).toEqual(DEFAULT_CONTROLS);
    expect(profile.musicVolume).toBe(7);
    expect(profile.run).toBeUndefined();
  });

  it("keeps working when the browser refuses to save", () => {
    const refuse = () => {
      throw new Error("blocked");
    };
    const profile = new Profile({ getItem: refuse, setItem: refuse, removeItem: refuse });
    profile.scanlines = false;
    expect(profile.scanlines).toBe(true);
  });
});

describe("controls", () => {
  it("swaps keys when the new key is already in use", () => {
    const changed = rebind(DEFAULT_CONTROLS, "shoot", DEFAULT_CONTROLS.jump);
    expect(changed).toMatchObject({ shoot: DEFAULT_CONTROLS.jump, jump: DEFAULT_CONTROLS.shoot });
    expect(isControls(changed)).toBe(true);
  });

  it("refuses keys reserved for menus", () => {
    expect(rebind(DEFAULT_CONTROLS, "shoot", ENTER)).toEqual(DEFAULT_CONTROLS);
  });
});

describe("look", () => {
  it("picks valid random looks and keeps the name", () => {
    for (const roll of [0, 0.5, 0.999]) {
      const look = randomLook("ANNA", () => roll);
      expect(isLook(look)).toBe(true);
      expect(look.name).toBe("ANNA");
    }
  });
});
