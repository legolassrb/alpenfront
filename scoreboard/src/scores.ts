import type { Submission } from "./submission";

/** The parts of Cloudflare's D1 database used here. */
export interface Database {
  prepare(sql: string): Statement;
}
export interface Statement {
  bind(...values: (string | number | null)[]): Statement;
  run(): Promise<unknown>;
  first<T>(): Promise<T | null>;
  all<T>(): Promise<{ results: T[] }>;
}

export const SHOWN = 10;
/** Players beyond this place are forgotten, so that the database stays small. */
export const MOST_KEPT = 1000;

/** Best first. Of equal scores, the earlier one stays ahead. */
const ORDER = "score DESC, achieved_at, player, name";

const ready = new WeakMap<Database, Promise<void>>();

/** Creates the table on first use, so that publishing takes a single step. */
function prepareTable(db: Database): Promise<void> {
  let table = ready.get(db);
  if (!table) {
    table = createTable(db);
    ready.set(db, table);
    // A failed attempt is tried again with the next request.
    table.catch(() => ready.delete(db));
  }
  return table;
}

async function createTable(db: Database): Promise<void> {
  await db
    .prepare(
      `CREATE TABLE IF NOT EXISTS scores (
        player TEXT NOT NULL, name TEXT NOT NULL, score INTEGER NOT NULL, gun TEXT, story REAL,
        achieved_at INTEGER NOT NULL, PRIMARY KEY (player, name))`,
    )
    .run();
  await db.prepare(`CREATE INDEX IF NOT EXISTS best_first ON scores (${ORDER})`).run();
}

interface Row {
  name: string;
  score: number;
  gun: string | null;
  story: number | null;
}

export async function bestScores(db: Database): Promise<Omit<Submission, "player">[]> {
  await prepareTable(db);
  const { results } = await db.prepare(`SELECT name, score, gun, story FROM scores ORDER BY ${ORDER} LIMIT ?`).bind(SHOWN).all<Row>();
  return results.map(({ name, score, gun, story }) => ({ name, score, gun: gun ?? undefined, story: story ?? undefined }));
}

/** Keeps each player's best run under each name, and returns its place. Sending the same run twice changes nothing. */
export async function saveScore(db: Database, { player, name, score, gun, story }: Submission, now: number): Promise<number> {
  await prepareTable(db);
  await db
    .prepare(
      `INSERT INTO scores (player, name, score, gun, story, achieved_at) VALUES (?, ?, ?, ?, ?, ?)
       ON CONFLICT (player, name) DO UPDATE SET
         score = excluded.score, gun = excluded.gun, story = excluded.story, achieved_at = excluded.achieved_at
       WHERE excluded.score > scores.score`,
    )
    .bind(player, name, score, gun ?? null, story ?? null, now)
    .run();
  const ahead = await db
    .prepare(
      `SELECT COUNT(*) AS players FROM scores, (SELECT score AS mine, achieved_at AS since FROM scores WHERE player = ? AND name = ?)
       WHERE score > mine OR (score = mine AND (achieved_at, player, name) < (since, ?, ?))`,
    )
    .bind(player, name, player, name)
    .first<{ players: number }>();
  const place = (ahead?.players ?? 0) + 1;
  if (place >= MOST_KEPT) {
    await db.prepare(`DELETE FROM scores WHERE rowid IN (SELECT rowid FROM scores ORDER BY ${ORDER} LIMIT -1 OFFSET ?)`).bind(MOST_KEPT).run();
  }
  return place;
}
