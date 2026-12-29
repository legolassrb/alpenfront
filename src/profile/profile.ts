import type { RunProgress } from "../sim/world";
import { DEFAULT_CONTROLS, isControls, type Controls } from "./controls";
import { DEFAULT_LOOK, isLook, type Look } from "./look";

export interface SavedRun {
  look: Look;
  progress: RunProgress;
}

export type KeyValueStore = Pick<Storage, "getItem" | "setItem" | "removeItem">;

const PREFIX = "alpenfront.";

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
    return this.read("controls", isControls) ?? DEFAULT_CONTROLS;
  }
  set controls(controls: Controls) {
    this.write("controls", controls);
  }

  get scanlines(): boolean {
    return this.read("scanlines", (value) => typeof value === "boolean") ?? true;
  }
  set scanlines(on: boolean) {
    this.write("scanlines", on);
  }

  get run(): SavedRun | undefined {
    return this.read("run", isSavedRun);
  }
  set run(run: SavedRun | undefined) {
    if (run) this.write("run", run);
    else this.attempt(() => this.store.removeItem(PREFIX + "run"));
  }

  private read<T>(key: string, isValid: (value: unknown) => value is T): T | undefined {
    return this.attempt(() => {
      const value: unknown = JSON.parse(this.store.getItem(PREFIX + key) ?? "null");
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

function isSavedRun(value: unknown): value is SavedRun {
  if (typeof value !== "object" || value === null) return false;
  const { look, progress } = value as Record<string, unknown>;
  if (!isLook(look) || typeof progress !== "object" || progress === null) return false;
  const { checkpoint, lives, score } = progress as Record<string, unknown>;
  return [checkpoint, lives, score].every((n) => Number.isFinite(n) && (n as number) >= 0) && lives !== 0;
}
