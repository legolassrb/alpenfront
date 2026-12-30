/** Counted since 0.4.0, and so missing from older saved runs. */
const LATER_KEYS = ["medals", "medalsHidden", "prisoners"] as const;
/** Everything counted while playing a stage, and the bonuses it earned. All of it adds up over a run. */
const TALLY_KEYS = [
  "enemies",
  "kills",
  "shots",
  /** How many shots the enemies beaten would have taken if every one had hit. */
  "shotsNeeded",
  "damageTaken",
  /** How often the hero fell. The name dates from when there were several lives, and saved runs still use it. */
  "livesLost",
  "seconds",
  "aimBonus",
  "healthBonus",
  "livesBonus",
  "speedBonus",
  ...LATER_KEYS,
] as const;
export type Tally = Record<(typeof TALLY_KEYS)[number], number>;

/** The most points that each of the four bonuses can bring per stage. */
export const MOST_BONUS = 1000;
/** Damage in one stage that uses up the health bonus. */
const MOST_DAMAGE = 200;
/** Falls in one stage that use up the bonus for not needing a credit. */
const MOST_FALLS = 2;
/** An ordinary stage finished within the first time earns the whole speed bonus, and after the second none. */
const FAST_SECONDS = 40;
const SLOW_SECONDS = 120;
/** The width those limits were set for. Wider stages allow more time and damage in proportion. */
const ORDINARY_WIDTH = 2000;

export function newTally(counts: Partial<Tally> = {}): Tally {
  return { ...(Object.fromEntries(TALLY_KEYS.map((key) => [key, 0])) as Tally), ...counts };
}

export function addTallies(a: Tally, b: Tally): Tally {
  return Object.fromEntries(TALLY_KEYS.map((key) => [key, a[key] + b[key]])) as Tally;
}

/** Accepts the counts of older versions, which lack some. */
export function isTally(value: unknown): value is Tally {
  if (typeof value !== "object" || value === null) return false;
  return TALLY_KEYS.every((key) => {
    const count = (value as Record<string, unknown>)[key];
    if (count === undefined) return (LATER_KEYS as readonly string[]).includes(key);
    return Number.isFinite(count) && (count as number) >= 0;
  });
}

/**
 * Fills in the bonuses of a finished stage. Each one shrinks with the share of enemies left behind,
 * so that running past them doesn't pay.
 */
export function awardBonuses(tally: Tally, stageWidth = ORDINARY_WIDTH): void {
  const { enemies, kills, shots, shotsNeeded, damageTaken, livesLost, seconds } = tally;
  const beaten = enemies > 0 ? Math.min(1, kills / enemies) : 0;
  const allowance = Math.max(1, stageWidth / ORDINARY_WIDTH);
  const points = (share: number) => Math.round(MOST_BONUS * beaten * Math.min(1, Math.max(0, share)));
  tally.aimBonus = points(shots > 0 ? shotsNeeded / shots : 1);
  tally.healthBonus = points(1 - damageTaken / (MOST_DAMAGE * allowance));
  tally.livesBonus = points(1 - livesLost / MOST_FALLS);
  tally.speedBonus = points((SLOW_SECONDS - seconds / allowance) / (SLOW_SECONDS - FAST_SECONDS));
}

export function bonusOf({ aimBonus, healthBonus, livesBonus, speedBonus }: Tally): number {
  return aimBonus + healthBonus + livesBonus + speedBonus;
}

export type Rank = "S" | "A" | "B" | "C";
/** The share of everything there was to earn that each rank takes. */
const RANKS: [Rank, number][] = [["S", 0.8], ["A", 0.65], ["B", 0.45]];
const BONUS_WEIGHT = 0.7;
const MEDAL_WEIGHT = 0.15;
const PRISONER_WEIGHT = 0.15;
/** What each credit used takes off. */
const CREDIT_COST = 0.1;

/** Grades a finished castle by its bonuses, medals and prisoners. Only a run without credits can get an S. */
export function rankOf(tally: Tally, freed: number, creditsUsed: number, stages: number): Rank {
  const share = (found: number, all: number) => (all > 0 ? Math.min(1, found / all) : 1);
  const earned =
    BONUS_WEIGHT * share(bonusOf(tally), stages * 4 * MOST_BONUS) +
    MEDAL_WEIGHT * share(tally.medals, tally.medalsHidden) +
    PRISONER_WEIGHT * share(freed, tally.prisoners) -
    CREDIT_COST * creditsUsed;
  const rank = RANKS.find(([, least]) => earned >= least)?.[0] ?? "C";
  return rank === "S" && creditsUsed > 0 ? "A" : rank;
}
