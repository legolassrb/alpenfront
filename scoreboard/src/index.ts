import { isSubmission } from "./submission";
import { bestScores, saveScore, type Database } from "./scores";

export interface Env {
  SCORES: Database;
  LIMITER: { limit(options: { key: string }): Promise<{ success: boolean }> };
  /** Set by `npm run dev`, so that a game running on the same computer can use a local scoreboard. */
  ALLOW_LOCAL?: string;
}

const GAME_ORIGIN = "https://legolassrb.github.io";
const LOCAL_ORIGIN = /^http:\/\/(localhost|127\.0\.0\.1):\d+$/;
const MOST_LETTERS = 1000;

/** The shared scoreboard: GET returns the best players, and POST saves a finished run and returns the player's place. */
export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const origin = request.headers.get("Origin");
    const isKnown = origin === GAME_ORIGIN || (env.ALLOW_LOCAL !== undefined && LOCAL_ORIGIN.test(origin ?? ""));
    const headers: Record<string, string> = {
      "Access-Control-Allow-Origin": isKnown ? origin! : GAME_ORIGIN,
      "Cache-Control": "no-store",
      Vary: "Origin",
    };
    const reply = (status: number, body: unknown) => Response.json(body, { status, headers });

    if (request.method === "OPTIONS") {
      const allowed = { "Access-Control-Allow-Methods": "GET, POST", "Access-Control-Allow-Headers": "Content-Type" };
      return new Response(null, { status: 204, headers: { ...headers, ...allowed, "Access-Control-Max-Age": "86400" } });
    }
    if (request.method === "GET") return reply(200, { scores: await bestScores(env.SCORES) });
    if (request.method !== "POST") return reply(405, { error: "Use GET or POST" });
    if (!isKnown) return reply(403, { error: "Scores are only accepted from the game" });

    const { success } = await env.LIMITER.limit({ key: request.headers.get("CF-Connecting-IP") ?? "unknown" });
    if (!success) return reply(429, { error: "Too many scores at once" });

    const submission = parse(await request.text());
    if (!isSubmission(submission)) return reply(400, { error: "Not a valid score" });
    return reply(200, { place: await saveScore(env.SCORES, submission, Date.now()) });
  },
};

function parse(text: string): unknown {
  if (text.length > MOST_LETTERS) return undefined;
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}
