import { describe, expect, it } from "vitest";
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
  progress: { checkpoint: 680, lives: 2, score: 400 },
};

describe("profile", () => {
  it("remembers everything on the next visit", () => {
    const store = memoryStore();
    const first = new Profile(store);
    first.look = run.look;
    first.scanlines = false;
    first.controls = rebind(DEFAULT_CONTROLS, "jump", 32);
    first.run = run;

    const next = new Profile(store);
    expect(next.look).toEqual(run.look);
    expect(next.scanlines).toBe(false);
    expect(next.controls.jump).toBe(32);
    expect(next.run).toEqual(run);
  });

  it("forgets a finished run", () => {
    const profile = new Profile(memoryStore());
    profile.run = run;
    profile.run = undefined;
    expect(profile.run).toBeUndefined();
  });

  it("falls back to defaults when the saved data is damaged", () => {
    const profile = new Profile(
      memoryStore({
        "alpenfront.look": "{oops",
        "alpenfront.controls": '{"left":1}',
        "alpenfront.run": '{"look":{},"progress":{}}',
      }),
    );
    expect(profile.look).toEqual(DEFAULT_LOOK);
    expect(profile.controls).toEqual(DEFAULT_CONTROLS);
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
