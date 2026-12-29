import { Profile, type KeyValueStore } from "./profile";

export { MAX_VOLUME } from "./profile";

/** Uses the browser's storage, or plain memory when the browser blocks it. */
function browserStore(): KeyValueStore {
  try {
    return window.localStorage;
  } catch {
    const memory = new Map<string, string>();
    return {
      getItem: (key) => memory.get(key) ?? null,
      setItem: (key, value) => void memory.set(key, value),
      removeItem: (key) => void memory.delete(key),
    };
  }
}

export const profile = new Profile(browserStore());
