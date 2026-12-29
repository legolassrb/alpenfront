/** Everything counted while playing a stage, and the bonuses it earned. All of it adds up over a run. */
const TALLY_KEYS = [
  "enemies",
  "kills",
  "shots",
  /** How many shots the enemies beaten would have taken if every one had hit. */
  "shotsNeeded",
  "damageTaken",
  "livesLost",
  "seconds",
  "aimBonus",
  "healthBonus",
  "livesBonus",
  "speedBonus",
] as const;
export type Tally = Record<(typeof TALLY_KEYS)[number], number>;

/** The most points that each of the four bonuses can bring per stage. */
export const MOST_BONUS = 1000;
/** Damage in one stage that uses up the health bonus. */
const MOST_DAMAGE = 200;
/** Lives lost in one stage that use up the lives bonus. */
const MOST_LIVES = 2;
/** A stage finished within the first time earns the whole speed bonus, and after the second none. */
const FAST_SECONDS = 40;
const SLOW_SECONDS = 120;

export function newTally(enemies = 0): Tally {
  return { ...(Object.fromEntries(TALLY_KEYS.map((key) => [key, 0])) as Tally), enemies };
}

export function addTallies(a: Tally, b: Tally): Tally {
  return Object.fromEntries(TALLY_KEYS.map((key) => [key, a[key] + b[key]])) as Tally;
}

export function isTally(value: unknown): value is Tally {
  if (typeof value !== "object" || value === null) return false;
  return TALLY_KEYS.every((key) => {
    const count = (value as Record<string, unknown>)[key];
    return Number.isFinite(count) && (count as number) >= 0;
  });
}

/**
 * Fills in the bonuses of a finished stage. Each one shrinks with the share of enemies left behind,
 * so that running past them doesn't pay.
 */
export function awardBonuses(tally: Tally): void {
  const { enemies, kills, shots, shotsNeeded, damageTaken, livesLost, seconds } = tally;
  const beaten = enemies > 0 ? Math.min(1, kills / enemies) : 0;
  const points = (share: number) => Math.round(MOST_BONUS * beaten * Math.min(1, Math.max(0, share)));
  tally.aimBonus = points(shots > 0 ? shotsNeeded / shots : 1);
  tally.healthBonus = points(1 - damageTaken / MOST_DAMAGE);
  tally.livesBonus = points(1 - livesLost / MOST_LIVES);
  tally.speedBonus = points((SLOW_SECONDS - seconds) / (SLOW_SECONDS - FAST_SECONDS));
}

export function bonusOf({ aimBonus, healthBonus, livesBonus, speedBonus }: Tally): number {
  return aimBonus + healthBonus + livesBonus + speedBonus;
}
