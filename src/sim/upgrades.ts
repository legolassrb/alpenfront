import { GUNS, type Gun, type GunId } from "./guns";

export const HERO_HEALTH = 100;
export const RUN_SPEED = 110;

/** Everything that upgrades can change. */
export interface Stats extends Omit<Gun, "name" | "text"> {
  /** How many times the normal damage a critical hit does. */
  criticalMultiplier: number;
  /** Every shot of this number is a critical hit, or 0 for none. */
  luckyShot: number;
  /** Damage of an extra bullet, as a share of the whole shot. */
  extraBullet: number;
  /** Extra damage shares that depend on the moment. */
  closeBonus: number;
  toughBonus: number;
  lastStandBonus: number;
  /** Extra shots per second for a moment after each kill, as a share. */
  rhythmBonus: number;
  /** Health that a burning enemy loses per second. */
  burn: number;
  /** How much slower a chilled enemy is, from 0 to 1. */
  chill: number;
  /** Damage of the small explosion that a hit causes about once a second. */
  burst: number;
  maxHealth: number;
  /** The share of enemy damage that gets through. */
  damageTaken: number;
  healPerKill: number;
  runSpeed: number;
  jumps: number;
  /** Bombs carried. They come back at each checkpoint. */
  bombs: number;
  bombDamage: number;
  bombRadius: number;
  /** Small bombs that fly out of each bomb. */
  bombPieces: number;
}

export type UpgradeKind = "damage" | "speed" | "critical" | "bullets" | "bombs" | "health" | "movement";

interface Upgrade {
  name: string;
  text: string;
  kind: UpgradeKind;
  /** Only offered to a hero who holds this one. */
  needs?: string;
  apply: (stats: Stats) => void;
}

const define = <Id extends string>(upgrades: Record<Id, Upgrade>) => upgrades;

export const UPGRADES = define({
  hollowPoints: {
    name: "HOLLOW POINTS",
    text: "+25% DAMAGE",
    kind: "damage",
    apply: (s) => (s.damage *= 1.25),
  },
  heavyPowder: {
    name: "HEAVY POWDER",
    text: "+50% DAMAGE, BUT 15% SLOWER FIRE",
    kind: "damage",
    apply: (s) => {
      s.damage *= 1.5;
      s.shotsPerSecond *= 0.85;
    },
  },
  closeQuarters: {
    name: "CLOSE QUARTERS",
    text: "+60% DAMAGE TO ENEMIES NEAR YOU",
    kind: "damage",
    apply: (s) => (s.closeBonus += 0.6),
  },
  giantSlayer: {
    name: "GIANT SLAYER",
    text: "+40% DAMAGE TO GUNNERS, GUARDS AND THE COMMANDER",
    kind: "damage",
    apply: (s) => (s.toughBonus += 0.4),
  },
  lastStand: {
    name: "LAST STAND",
    text: "+60% DAMAGE WHILE BELOW 40 HEALTH",
    kind: "damage",
    apply: (s) => (s.lastStandBonus += 0.6),
  },
  oiledBolt: {
    name: "OILED BOLT",
    text: "+25% FASTER FIRE",
    kind: "speed",
    apply: (s) => (s.shotsPerSecond *= 1.25),
  },
  hairTrigger: {
    name: "HAIR TRIGGER",
    text: "+45% FASTER FIRE, BUT 12% LESS DAMAGE",
    kind: "speed",
    apply: (s) => {
      s.shotsPerSecond *= 1.45;
      s.damage *= 0.88;
    },
  },
  battleRhythm: {
    name: "BATTLE RHYTHM",
    text: "+50% FASTER FIRE FOR 3 SECONDS AFTER A KILL",
    kind: "speed",
    apply: (s) => (s.rhythmBonus += 0.5),
  },
  sharpEye: {
    name: "SHARP EYE",
    text: "+20% CHANCE OF A CRITICAL HIT",
    kind: "critical",
    apply: (s) => (s.criticalChance += 0.2),
  },
  deadlyAim: {
    name: "DEADLY AIM",
    text: "CRITICAL HITS DO 3.5 TIMES THE DAMAGE, NOT 2",
    kind: "critical",
    apply: (s) => {
      s.criticalMultiplier += 1.5;
      s.criticalChance += 0.05;
    },
  },
  luckyCoin: {
    name: "LUCKY COIN",
    text: "EVERY 5TH SHOT IS A CRITICAL HIT",
    kind: "critical",
    apply: (s) => (s.luckyShot = 5),
  },
  twinBarrel: {
    name: "TWIN BARREL",
    text: "AN EXTRA BULLET WITH 35% OF THE DAMAGE",
    kind: "bullets",
    apply: (s) => (s.extraBullet += 0.35),
  },
  piercingRounds: {
    name: "PIERCING ROUNDS",
    text: "BULLETS PASS THROUGH 2 MORE ENEMIES, +10% DAMAGE",
    kind: "bullets",
    apply: (s) => {
      s.pierce += 2;
      s.damage *= 1.1;
    },
  },
  longBarrel: {
    name: "LONG BARREL",
    text: "+35% RANGE AND +12% DAMAGE",
    kind: "bullets",
    apply: (s) => {
      s.range *= 1.35;
      s.damage *= 1.12;
    },
  },
  fireRounds: {
    name: "FIRE ROUNDS",
    text: "HITS SET ENEMIES ON FIRE FOR 3 SECONDS",
    kind: "bullets",
    apply: (s) => (s.burn += 15),
  },
  frostRounds: {
    name: "FROST ROUNDS",
    text: "HITS SLOW ENEMIES AND THEIR ATTACKS BY 40%",
    kind: "bullets",
    apply: (s) => (s.chill = 0.4),
  },
  explosiveRounds: {
    name: "EXPLOSIVE ROUNDS",
    text: "ONCE A SECOND, A HIT EXPLODES",
    kind: "bullets",
    apply: (s) => (s.burst += 28),
  },
  bombBelt: {
    name: "BOMB BELT",
    text: "THROW BOMBS! 5 AT EACH CHECKPOINT",
    kind: "bombs",
    apply: (s) => (s.bombs += 5),
  },
  bigBombs: {
    name: "BIG BOMBS",
    text: "BOMBS REACH 40% FARTHER AND DO 50% MORE",
    kind: "bombs",
    needs: "bombBelt",
    apply: (s) => {
      s.bombRadius *= 1.4;
      s.bombDamage *= 1.5;
    },
  },
  deepPockets: {
    name: "DEEP POCKETS",
    text: "CARRY 5 MORE BOMBS",
    kind: "bombs",
    needs: "bombBelt",
    apply: (s) => (s.bombs += 5),
  },
  clusterBombs: {
    name: "CLUSTER BOMBS",
    text: "EACH BOMB BREAKS INTO 3 SMALLER ONES",
    kind: "bombs",
    needs: "bombBelt",
    apply: (s) => (s.bombPieces += 3),
  },
  thickCoat: {
    name: "THICK COAT",
    text: "+40 HEALTH",
    kind: "health",
    apply: (s) => (s.maxHealth += 40),
  },
  steelVest: {
    name: "STEEL VEST",
    text: "ENEMIES DO 25% LESS DAMAGE",
    kind: "health",
    apply: (s) => (s.damageTaken *= 0.75),
  },
  fieldMedic: {
    name: "FIELD MEDIC",
    text: "EACH KILL HEALS 6 HEALTH",
    kind: "health",
    apply: (s) => (s.healPerKill += 6),
  },
  mountainBoots: {
    name: "MOUNTAIN BOOTS",
    text: "RUN 15% FASTER AND JUMP AGAIN IN THE AIR",
    kind: "movement",
    apply: (s) => {
      s.runSpeed *= 1.15;
      s.jumps += 1;
    },
  },
});
export type UpgradeId = keyof typeof UPGRADES;
export const UPGRADE_IDS = Object.keys(UPGRADES) as UpgradeId[];

export const isUpgradeId = (value: unknown): value is UpgradeId => UPGRADE_IDS.includes(value as UpgradeId);

/** What the hero fights with during a run. */
export interface Loadout {
  gun: GunId;
  upgrades: UpgradeId[];
}
export const DEFAULT_LOADOUT: Loadout = { gun: "rifle", upgrades: [] };

export function statsFor({ gun, upgrades }: Loadout): Stats {
  const { name, text, ...attributes } = GUNS[gun];
  const stats: Stats = {
    ...attributes,
    criticalMultiplier: 2,
    luckyShot: 0,
    extraBullet: 0,
    closeBonus: 0,
    toughBonus: 0,
    lastStandBonus: 0,
    rhythmBonus: 0,
    burn: 0,
    chill: 0,
    burst: 0,
    maxHealth: HERO_HEALTH,
    damageTaken: 1,
    healPerKill: 0,
    runSpeed: RUN_SPEED,
    jumps: 1,
    bombs: 0,
    bombDamage: 80,
    bombRadius: 42,
    bombPieces: 0,
  };
  for (const id of upgrades) UPGRADES[id].apply(stats);
  return stats;
}

const OFFERS = 3;

/** Picks three different upgrades that the hero doesn't hold. Bombs are always among the first offers. */
export function offerUpgrades(held: UpgradeId[], random: () => number = Math.random): UpgradeId[] {
  const pool = UPGRADE_IDS.filter((id) => {
    const { needs } = UPGRADES[id] as Upgrade;
    return !held.includes(id) && (!needs || held.includes(needs as UpgradeId));
  });
  const offers: UpgradeId[] = held.length === 0 ? ["bombBelt"] : [];
  while (offers.length < OFFERS) {
    const left = pool.filter((id) => !offers.includes(id));
    offers.push(left[Math.floor(random() * left.length)]!);
  }
  // The bombs shouldn't always come first.
  return offers.map((id) => ({ id, order: random() })).sort((a, b) => a.order - b.order).map(({ id }) => id);
}
