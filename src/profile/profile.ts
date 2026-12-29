import { CASTLE } from "../sim/castle";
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

/** Volumes go from 0, which is off, to this. */
export const MAX_VOLUME = 10;
const DEFAULT_MUSIC_VOLUME = 7;
const DEFAULT_SOUND_VOLUME = 8;

/** Everything remembered between visits. Missing or damaged entries fall back to defaults. */
export class Profile {
  constructor(private readonly store: KeyValueStore) {}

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
    // Sorting keeps the order of equal scores, so the earlier run stays ahead.
    this.write("scores", [...scores, entry].sort((a, b) => b.score - a.score).slice(0, MOST_SCORES));
    return isHighest;
  }

  get run(): SavedRun | undefined {
    const run = this.read("run", isSavedRun);
    // Older runs were saved without stages, which put them on the opening, or without guns and upgrades.
    return run && { ...run, stage: run.stage ?? 0, gun: run.gun ?? "rifle", upgrades: run.upgrades ?? [] };
  }
  set run(run: SavedRun | undefined) {
    if (run) this.write("run", run);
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

function isVolume(value: unknown): value is number {
  return Number.isInteger(value) && (value as number) >= 0 && (value as number) <= MAX_VOLUME;
}

function isScoreEntry(value: unknown): value is ScoreEntry {
  if (typeof value !== "object" || value === null) return false;
  const { score, name, gun, story } = value as Record<string, unknown>;
  if ((gun !== undefined && !isGunId(gun)) || (story !== undefined && !Number.isFinite(story))) return false;
  return Number.isFinite(score) && (score as number) > 0 && typeof name === "string";
}

function isScoreList(value: unknown): value is ScoreEntry[] {
  return Array.isArray(value) && value.every(isScoreEntry);
}

type Later = "stage" | "gun" | "upgrades";
type StoredRun = Omit<SavedRun, Later> & Partial<Pick<SavedRun, Later>>;

const isUpgradeList = (value: unknown) =>
  value === undefined || (Array.isArray(value) && value.every(isUpgradeId) && new Set(value).size === value.length);

function isSavedRun(value: unknown): value is StoredRun {
  if (typeof value !== "object" || value === null) return false;
  const { look, stage, progress, gun, upgrades, offer } = value as Record<string, unknown>;
  if (stage !== undefined && !CASTLE[stage as number]) return false;
  if ((gun !== undefined && !isGunId(gun)) || !isUpgradeList(upgrades) || !isUpgradeList(offer)) return false;
  if (!isLook(look) || typeof progress !== "object" || progress === null) return false;
  const { checkpoint, lives, score, tally, total } = progress as Record<string, unknown>;
  if ([tally, total].some((counts) => counts !== undefined && !isTally(counts))) return false;
  return [checkpoint, lives, score].every((n) => Number.isFinite(n) && (n as number) >= 0) && lives !== 0;
}
