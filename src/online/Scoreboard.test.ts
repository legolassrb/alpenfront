import { describe, expect, it } from "vitest";
import { Profile } from "../profile/profile";
import { Scoreboard, type Fetch } from "./Scoreboard";

function memoryStore(entries: Record<string, string> = {}) {
  const map = new Map(Object.entries(entries));
  return {
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, value: string) => void map.set(key, value),
    removeItem: (key: string) => void map.delete(key),
  };
}

/** A scoreboard that notes what it is sent and answers as told. */
function server(answer: () => Response) {
  const sent: { name: string; score: number; player: string }[] = [];
  const fetch: Fetch = async (_, options) => {
    if (options?.body) sent.push(JSON.parse(options.body as string));
    return answer();
  };
  return { sent, fetch };
}

const offline = () => {
  throw new TypeError("Failed to fetch");
};
const URL = "https://scores.test";

describe("scoreboard", () => {
  it("sends a finished run once and tells its place", async () => {
    const profile = new Profile(memoryStore());
    const { sent, fetch } = server(() => Response.json({ place: 4 }));
    const scoreboard = new Scoreboard(URL, profile, fetch);
    profile.recordScore({ score: 900, name: "EVA", gun: "rifle", story: 0.5 });
    void scoreboard.send();
    await scoreboard.send();
    expect(sent).toEqual([{ score: 900, name: "EVA", gun: "rifle", story: 0.5, player: profile.player }]);
    expect(await scoreboard.placeOf("EVA")).toBe(4);
  });

  it("sends the runs listed before there was a shared scoreboard", async () => {
    const profile = new Profile(memoryStore({ "alpenfront.scores": '[{"score":700,"name":"EVA"},{"score":300,"name":"MAX"}]' }));
    const { sent, fetch } = server(() => Response.json({ place: 1 }));
    await new Scoreboard(URL, profile, fetch).send();
    expect(sent.map(({ score }) => score)).toEqual([700, 300]);
    expect(profile.unsent).toEqual([]);
    expect(profile.scores).toHaveLength(2);
  });

  it("keeps runs finished without a connection, and sends them on the next visit", async () => {
    const store = memoryStore();
    const profile = new Profile(store);
    profile.recordScore({ score: 900, name: "EVA" });
    const away = new Scoreboard(URL, profile, server(offline).fetch);
    await away.send();
    expect(await away.placeOf("EVA")).toBeUndefined();
    expect(await away.load()).toBe(false);

    const next = new Profile(store);
    const { sent, fetch } = server(() => Response.json({ place: 2 }));
    await new Scoreboard(URL, next, fetch).send();
    expect(sent).toMatchObject([{ score: 900, player: profile.player }]);
  });

  it("tries again when the scoreboard is busy, but not when it refuses a run", async () => {
    const profile = new Profile(memoryStore());
    profile.recordScore({ score: 900, name: "EVA" });
    await new Scoreboard(URL, profile, server(() => Response.json({}, { status: 429 })).fetch).send();
    expect(profile.unsent).toHaveLength(1);
    await new Scoreboard(URL, profile, server(() => Response.json({}, { status: 400 })).fetch).send();
    expect(profile.unsent).toHaveLength(0);
  });

  it("shows everyone's best, and ignores a damaged answer", async () => {
    const scores = [{ score: 900, name: "EVA", gun: "rifle", story: 1 }];
    const good = new Scoreboard(URL, new Profile(memoryStore()), server(() => Response.json({ scores })).fetch);
    expect(await good.load()).toBe(true);
    expect(good.best).toEqual(scores);
    const bad = new Scoreboard(URL, new Profile(memoryStore()), server(() => Response.json({ scores: "lots" })).fetch);
    expect(await bad.load()).toBe(false);
    expect(bad.best).toEqual([]);
  });

  it("sends nothing while there is no scoreboard, and keeps the best unsent runs for later", async () => {
    const profile = new Profile(memoryStore());
    for (let i = 1; i <= 12; i++) profile.recordScore({ score: i * 100, name: "EVA" });
    const { sent, fetch } = server(() => Response.json({}));
    await new Scoreboard("", profile, fetch).send();
    expect(sent).toEqual([]);
    expect(profile.unsent.map(({ score }) => score)).toEqual([300, 400, 500, 600, 700, 800, 900, 1000, 1100, 1200]);
  });
});
