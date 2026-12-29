export const ACTIONS = ["left", "right", "up", "down", "shoot", "jump", "bomb"] as const;
export type Action = (typeof ACTIONS)[number];

/** The browser key code assigned to each action. */
export type Controls = Record<Action, number>;

export const ENTER = 13;
export const ESCAPE = 27;
export const BACKSPACE = 8;
export const LEFT = 37;
export const UP = 38;
export const RIGHT = 39;
export const DOWN = 40;

export const DEFAULT_CONTROLS: Controls = { left: LEFT, right: RIGHT, up: UP, down: DOWN, shoot: 90, jump: 88, bomb: 67 };

const NAMED_KEYS: Record<number, string> = {
  16: "SHIFT",
  32: "SPACE",
  [LEFT]: "LEFT",
  [UP]: "UP",
  [RIGHT]: "RIGHT",
  [DOWN]: "DOWN",
};

/** The key's name, or undefined if it can't be assigned to an action. */
export function keyName(code: number): string | undefined {
  const isLetterOrDigit = (code >= 48 && code <= 57) || (code >= 65 && code <= 90);
  return isLetterOrDigit ? String.fromCharCode(code) : NAMED_KEYS[code];
}

/** Assigns a key. If another action already uses it, the two actions swap keys. */
export function rebind(controls: Controls, action: Action, code: number): Controls {
  if (keyName(code) === undefined) return controls;
  const changed = { ...controls, [action]: code };
  const other = ACTIONS.find((candidate) => candidate !== action && controls[candidate] === code);
  if (other) changed[other] = controls[action];
  return changed;
}

/** Gives an action that is newer than the saved controls its usual key, or another one if that is taken. */
export function completeControls(value: unknown): unknown {
  if (typeof value !== "object" || value === null) return value;
  const saved = value as Partial<Controls>;
  const isFree = (code: number) => !Object.values(saved).includes(code);
  const missing = saved.bomb === undefined && [DEFAULT_CONTROLS.bomb, 86, 66, 65, 83, 68, 70, 71].find(isFree);
  return missing ? { ...saved, bomb: missing } : saved;
}

export function isControls(value: unknown): value is Controls {
  if (typeof value !== "object" || value === null) return false;
  const codes = ACTIONS.map((action) => (value as Record<string, unknown>)[action]);
  return (
    codes.every((code) => typeof code === "number" && keyName(code) !== undefined) &&
    new Set(codes).size === ACTIONS.length
  );
}
