import { CASTLE, type StageId } from "../sim/castle";
import { isGunId, type GunId } from "../sim/guns";
import { isTally } from "../sim/score";
import { isUpgradeId, type Loadout, type UpgradeId } from "../sim/upgrades";
import type { RunProgress } from "../sim/world";
import { completeControls, DEFAULT_CONTROLS, isControls, type Controls } from "./controls";
import { DEFAULT_LOOK, isLook, type Look } from "./look";

export interface SavedRun extends Loadout {
  look: Look;
  /** Position in the castle, where 0 is the opening. */
  stage: number;
  progress: RunProgress;
  /** Upgrades to choose from before the stage begins. Saving them means that a reload can't change the offer. */
  offer?: UpgradeId[];
}

export interface ScoreEntry {
  score: number;
  name: string;
  /** Missing from scores set before there was a list. */
  gun?: GunId;
  /** How much of the story was finished, from 0 to 1. */
  story?: number;
}
export const MOST_SCORES = 10;

export type KeyValueStore = Pick<Storage, "getItem" | "setItem" | "removeItem">;

const PREFIX = "alpenfront.";

/** The castle's stages back when runs were saved with a stage's number instead of its name. */
const FORMER_STAGES: StageId[] = ["path", "courtyard", "gates", "hallway", "stairs", "throne"];

/** Volumes go from 0, which is off, to this. */
export const MAX_VOLUME = 10;
const DEFAULT_MUSIC_VOLUME = 7;
const DEFAULT_SOUND_VOLUME = 8;

/** Everything remembered between visits. Missing or damaged entries fall back to defaults. */
export class Profile {
  /** Kept here too, so that it stays the same when the browser refuses to save. */
  private playerId: string | undefined;

  constructor(private readonly store: KeyValueStore) {}

  /** A random id that tells this browser's runs from others' on the shared scoreboard. */
  get player(): string {
    this.playerId ??= this.read("player", isPlayerId);
    if (!this.playerId) {
      this.playerId = newPlayerId();
      this.write("player", this.playerId);
    }
    return this.playerId;
  }

  get look(): Look {
    return this.read("look", isLook) ?? DEFAULT_LOOK;
  }
  set look(look: Look) {
    this.write("look", look);
  }

  get controls(): Controls {
    return this.read("controls", isControls, completeControls) ?? DEFAULT_CONTROLS;
  }
  set controls(controls: Controls) {
    this.write("controls", controls);
  }

  /** The gun chosen last, which is offered first next time. */
  get gun(): GunId {
    return this.read("gun", isGunId) ?? "rifle";
  }
  set gun(gun: GunId) {
    this.write("gun", gun);
  }

  get scanlines(): boolean {
    return this.read("scanlines", (value) => typeof value === "boolean") ?? true;
  }
  set scanlines(on: boolean) {
    this.write("scanlines", on);
  }

  get musicVolume(): number {
    return this.read("musicVolume", isVolume) ?? DEFAULT_MUSIC_VOLUME;
  }
  set musicVolume(volume: number) {
    this.write("musicVolume", volume);
  }

  get soundVolume(): number {
    return this.read("soundVolume", isVolume) ?? DEFAULT_SOUND_VOLUME;
  }
  set soundVolume(volume: number) {
    this.write("soundVolume", volume);
  }

  get screenShake(): boolean {
    return this.read("screenShake", (value) => typeof value === "boolean") ?? true;
  }
  set screenShake(on: boolean) {
    this.write("screenShake", on);
  }

  /** The best finished runs, won or lost, highest first. */
  get scores(): ScoreEntry[] {
    const scores = this.read("scores", isScoreList);
    if (scores) return scores;
    // Before there was a list, only the single best score was kept.
    const best = this.read("highScore", isScoreEntry);
    return best ? [best] : [];
  }

  /** Adds a finished run if it is among the best, and says whether it is now the very best. */
  recordScore(entry: ScoreEntry): boolean {
    const { scores } = this;
    if (entry.score <= 0) return false;
    const isHighest = entry.score > (scores[0]?.score ?? 0);
    this.write("unsent", withoutLowest([...this.unsent, entry]));
    // Sorting keeps the order of equal scores, so the earlier run stays ahead.
    this.write("scores", [...scores, entry].sort((a, b) => b.score - a.score).slice(0, MOST_SCORES));
    return isHighest;
  }

  /** Finished runs that the shared scoreboard doesn't have yet, oldest first. At first, that is every run listed here. */
  get unsent(): ScoreEntry[] {
    return this.read("unsent", isScoreList) ?? this.scores;
  }

  markSent(entry: ScoreEntry): void {
    const sent = JSON.stringify(entry);
    this.write("unsent", this.unsent.filter((other) => JSON.stringify(other) !== sent));
  }

  get run(): SavedRun | undefined {
    const run = this.read("run", isStoredRun);
    // Older runs were saved without stages, which put them on the opening, or without guns and upgrades.
    return run && { ...run, stage: positionOf(run.stage), gun: run.gun ?? "rifle", upgrades: run.upgrades ?? [] };
  }
  /** Saved with the stage's name, so that the run stays in the right place when stages are added. */
  set run(run: SavedRun | undefined) {
    if (run) this.write("run", { ...run, stage: CASTLE[run.stage]?.id });
    else this.attempt(() => this.store.removeItem(PREFIX + "run"));
  }

  private read<T>(
    key: string,
    isValid: (value: unknown) => value is T,
    complete = (value: unknown) => value,
  ): T | undefined {
    return this.attempt(() => {
      const value = complete(JSON.parse(this.store.getItem(PREFIX + key) ?? "null"));
      return isValid(value) ? value : undefined;
    });
  }

  private write(key: string, value: unknown): void {
    this.attempt(() => this.store.setItem(PREFIX + key, JSON.stringify(value)));
  }

  /** Storage can be full or damaged. The game should still play, just without remembering. */
  private attempt<T>(action: () => T): T | undefined {
    try {
      return action();
    } catch {
      return undefined;
    }
  }
}

/** Keeps the list short during a long time without a connection. */
function withoutLowest(entries: ScoreEntry[]): ScoreEntry[] {
  if (entries.length <= MOST_SCORES) return entries;
  const lowest = entries.reduce((low, entry) => (entry.score < low.score ? entry : low));
  return entries.filter((entry) => entry !== lowest);
}

function newPlayerId(): string {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

function isPlayerId(value: unknown): value is string {
  return typeof value === "string" && /^[0-9a-f]{32}$/.test(value);
}

function isVolume(value: unknown): value is number {
  return Number.isInteger(value) && (value as number) >= 0 && (value as number) <= MAX_VOLUME;
}

function isScoreEntry(value: unknown): value is ScoreEntry {
  if (typeof value !== "object" || value === null) return false;
  const { score, name, gun, story } = value as Record<string, unknown>;
  if ((gun !== undefined && !isGunId(gun)) || (story !== undefined && !Number.isFinite(story))) return false;
  return Number.isFinite(score) && (score as number) > 0 && typeof name === "string";
}

export function isScoreList(value: unknown): value is ScoreEntry[] {
  return Array.isArray(value) && value.every(isScoreEntry);
}

type Later = "stage" | "gun" | "upgrades";
type StoredRun = Omit<SavedRun, Later> & Partial<Omit<Pick<SavedRun, Later>, "stage">> & { stage?: StageId | number };

/** Where a stored stage is in the castle, or -1 if there is no such stage. */
function positionOf(stage: unknown = "path"): number {
  const id = typeof stage === "number" ? FORMER_STAGES[stage] : stage;
  return CASTLE.findIndex((place) => place.id === id);
}

const isUpgradeList = (value: unknown) =>
  value === undefined || (Array.isArray(value) && value.every(isUpgradeId) && new Set(value).size === value.length);

function isStoredRun(value: unknown): value is StoredRun {
  if (typeof value !== "object" || value === null) return false;
  const { look, stage, progress, gun, upgrades, offer } = value as Record<string, unknown>;
  if (positionOf(stage) === -1) return false;
  if ((gun !== undefined && !isGunId(gun)) || !isUpgradeList(upgrades) || !isUpgradeList(offer)) return false;
  if (!isLook(look) || typeof progress !== "object" || progress === null) return false;
  const { checkpoint, score, tally, total, credits, freed } = progress as Record<string, unknown>;
  if ([tally, total].some((counts) => counts !== undefined && !isTally(counts))) return false;
  if (credits !== undefined && !(Number.isInteger(credits) && (credits as number) >= 0)) return false;
  if (freed !== undefined && !(Array.isArray(freed) && freed.every((name) => typeof name === "string"))) return false;
  // Older runs also hold a number of lives, which no longer counts.
  return [checkpoint, score].every((n) => Number.isFinite(n) && (n as number) >= 0);
}
