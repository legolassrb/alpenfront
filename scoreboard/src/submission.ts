/** A finished run, as the game sends it. */
export interface Submission {
  /** A random id kept in the player's browser. It is never sent back to anyone. */
  player: string;
  name: string;
  score: number;
  /** Missing from scores set by the oldest versions of the game. */
  gun?: string;
  /** How much of the story was finished, from 0 to 1. */
  story?: number;
}

/** Copied from the game, because the scoreboard is published on its own. A test compares them. */
export const GUNS = ["rifle", "machineGun", "shotgun", "marksman", "revolver", "flamethrower"];
/** More than any run can earn. */
export const MOST_POINTS = 400_000;

/** Turns away what the game could never send. It can't tell a made-up score that is within reach. */
export function isSubmission(value: unknown): value is Submission {
  if (typeof value !== "object" || value === null) return false;
  const { player, name, score, gun, story } = value as Record<string, unknown>;
  return (
    typeof player === "string" && /^[0-9a-f]{32}$/.test(player) &&
    typeof name === "string" && /^[A-Z]{1,8}$/.test(name) &&
    Number.isInteger(score) && (score as number) > 0 && (score as number) <= MOST_POINTS &&
    (gun === undefined || GUNS.includes(gun as string)) &&
    (story === undefined || (typeof story === "number" && story >= 0 && story <= 1))
  );
}
