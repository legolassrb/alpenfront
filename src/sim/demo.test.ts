import { describe, expect, test } from "vitest";
import { MAX_SCREEN_WIDTH, STEP_SECONDS } from "../config";
import { Demo } from "./demo";

/** Plays the demo for a minute beside a menu, on a screen of the given width. */
function watch(width: number) {
  const home = Math.max(165, width - 190);
  const demo = new Demo(home, () => ({ home, entry: width + 14 }));
  const seen = { kills: [0, 0, 0, 0, 0, 0], falls: 0, left: Infinity, right: 0, status: demo.world.status, mostSoldiers: 0 };
  let wasDead = false;
  for (let step = 0; step < 60 / STEP_SECONDS; step++) {
    demo.step();
    const { hero, impacts, attacks, soldiers, status } = demo.world;
    seen.kills[Math.floor((step * STEP_SECONDS) / 10)]! += impacts.splice(0).filter(({ on }) => on === "soldier").length;
    attacks.splice(0);
    if (hero.dead && !wasDead) seen.falls += 1;
    wasDead = hero.dead;
    seen.left = Math.min(seen.left, hero.x);
    seen.right = Math.max(seen.right, hero.x);
    seen.mostSoldiers = Math.max(seen.mostSoldiers, soldiers.length);
    seen.status = status;
  }
  return seen;
}

describe.each([300, 398, MAX_SCREEN_WIDTH])("the landing screen's fight at width %i", (width) => {
  const seen = watch(width);

  test("never goes quiet", () => {
    for (const kills of seen.kills) expect(kills).toBeGreaterThanOrEqual(3);
  });

  test("is one the hero mostly wins, and never ends", () => {
    expect(seen.falls).toBeLessThanOrEqual(4);
    expect(seen.status).toBe("playing");
  });

  test("stays on the screen, with only a few enemies at once", () => {
    expect(seen.left).toBeGreaterThan(40);
    expect(seen.right).toBeLessThan(width - 20);
    expect(seen.mostSoldiers).toBeLessThanOrEqual(4);
  });
});
