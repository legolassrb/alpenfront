import { DatabaseSync } from "node:sqlite";
import { beforeEach, describe, expect, it } from "vitest";
import { CASTLE } from "../../src/sim/castle";
import { MEDAL_POINTS, PRISONER_POINTS } from "../../src/sim/finds";
import { GUN_IDS } from "../../src/sim/guns";
import { MOST_BONUS } from "../../src/sim/score";
import { SOLDIERS } from "../../src/sim/soldiers";
import scoreboard, { type Env } from "../src/index";
import { MOST_KEPT, saveScore, type Database, type Statement } from "../src/scores";
import { GUNS, MOST_POINTS } from "../src/submission";

/** The same SQL engine as Cloudflare's database, in memory. */
function memoryDatabase(): Database {
  const db = new DatabaseSync(":memory:");
  const statement = (sql: string, values: (string | number | null)[] = []): Statement => ({
    bind: (...bound) => statement(sql, bound),
    run: async () => db.prepare(sql).run(...values),
    first: async <T>() => (db.prepare(sql).get(...values) as T | undefined) ?? null,
    all: async <T>() => ({ results: db.prepare(sql).all(...values) as T[] }),
  });
  return { prepare: (sql) => statement(sql) };
}

const GAME = "https://legolassrb.github.io";
const ANNA = "a".repeat(32);
const BEN = "b".repeat(32);
const run = { player: ANNA, name: "ANNA", score: 5000, gun: "rifle", story: 0.5 };

let env: Env;
beforeEach(() => {
  env = { SCORES: memoryDatabase(), LIMITER: { limit: async () => ({ success: true }) } };
});

const post = (body: unknown, origin = GAME) =>
  scoreboard.fetch(new Request("https://scores.test", { method: "POST", headers: { Origin: origin }, body: JSON.stringify(body) }), env);
const place = async (body: unknown) => ((await (await post(body)).json()) as { place: number }).place;
const list = async () => {
  const response = await scoreboard.fetch(new Request("https://scores.test", { headers: { Origin: GAME } }), env);
  return ((await response.json()) as { scores: { name: string; score: number }[] }).scores;
};

describe("the shared scoreboard", () => {
  it("starts empty", async () => {
    expect(await list()).toEqual([]);
  });

  it("lists runs from different players together, without their ids", async () => {
    expect(await place(run)).toBe(1);
    expect(await place({ player: BEN, name: "BEN", score: 7000 })).toBe(1);
    expect(await list()).toEqual([
      { name: "BEN", score: 7000 },
      { name: "ANNA", score: 5000, gun: "rifle", story: 0.5 },
    ]);
  });

  it("keeps a player's best run only, and gives its place", async () => {
    await post({ player: BEN, name: "BEN", score: 6000 });
    expect(await place(run)).toBe(2);
    expect(await place({ ...run, score: 9000 })).toBe(1);
    expect(await place({ ...run, score: 100 })).toBe(1);
    expect(await place({ ...run, score: 9000 })).toBe(1);
    expect((await list()).map(({ score }) => score)).toEqual([9000, 6000]);
  });

  it("keeps players with the same name apart, with the earlier of equal scores ahead", async () => {
    await saveScore(env.SCORES, { ...run, player: BEN }, 1);
    expect(await saveScore(env.SCORES, run, 2)).toBe(2);
    expect(await list()).toHaveLength(2);
  });

  it("shows ten players and forgets those far behind", async () => {
    for (let i = 0; i < MOST_KEPT; i++) await saveScore(env.SCORES, { ...run, player: String(i).padStart(32, "0"), score: 10_000 + i }, i);
    expect(await list()).toHaveLength(10);
    expect(await place({ ...run, score: 1 })).toBe(MOST_KEPT + 1);
    const count = await env.SCORES.prepare("SELECT COUNT(*) AS n FROM scores").first<{ n: number }>();
    expect(count?.n).toBe(MOST_KEPT);
  });

  it.each([
    ["no player", { player: undefined }],
    ["a name with other characters", { name: "<B>" }],
    ["a long name", { name: "ABCDEFGHI" }],
    ["a score out of reach", { score: MOST_POINTS + 1 }],
    ["a broken score", { score: 1.5 }],
    ["an unknown gun", { gun: "laser" }],
    ["too much story", { story: 2 }],
  ])("refuses %s", async (_, change) => {
    expect((await post({ ...run, ...change })).status).toBe(400);
    expect(await list()).toEqual([]);
  });

  it("refuses other pages, and too many scores at once", async () => {
    expect((await post(run, "https://elsewhere.test")).status).toBe(403);
    expect((await post(run, "http://localhost:5173")).status).toBe(403);
    env.ALLOW_LOCAL = "yes";
    expect((await post(run, "http://localhost:5173")).status).toBe(200);
    env.LIMITER = { limit: async () => ({ success: false }) };
    expect((await post(run)).status).toBe(429);
  });
});

describe("the limits copied from the game", () => {
  it("know every gun", () => {
    expect([...GUNS].sort()).toEqual([...GUN_IDS].sort());
  });

  it("leave room for the best possible run", () => {
    const most = CASTLE.reduce((sum, { stage }) => {
      const soldiers = stage.soldiers.reduce((points, { kind }) => points + SOLDIERS[kind ?? "rifleman"].points, 0);
      return sum + soldiers + (stage.crates?.length ?? 0) * MEDAL_POINTS + (stage.prisoners?.length ?? 0) * PRISONER_POINTS + 4 * MOST_BONUS;
    }, 5000);
    // Several times over, because stages may grow and the scoreboard is published on its own.
    expect(MOST_POINTS).toBeGreaterThan(most * 2);
  });
});
