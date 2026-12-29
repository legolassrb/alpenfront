/** How the hero looks. It never affects play. */
export interface Look {
  headgear: number;
  uniform: number;
  skin: number;
  name: string;
}

export const HEADGEAR = ["BERET", "HELMET", "WOOL CAP"];
export const UNIFORMS = ["BLUE", "GREEN", "RED", "SAND"];
export const SKINS = ["LIGHT", "TAN", "DARK"];

export const NAME_LENGTH = 8;
export const DEFAULT_NAME = "HERO";
export const DEFAULT_LOOK: Look = { headgear: 0, uniform: 0, skin: 0, name: "" };

export function randomLook(name: string, random: () => number = Math.random): Look {
  const pick = (options: string[]) => Math.floor(random() * options.length);
  return { headgear: pick(HEADGEAR), uniform: pick(UNIFORMS), skin: pick(SKINS), name };
}

export function isLook(value: unknown): value is Look {
  if (typeof value !== "object" || value === null) return false;
  const look = value as Record<string, unknown>;
  const valid = (index: unknown, options: string[]) => typeof index === "number" && options[index] !== undefined;
  return (
    valid(look.headgear, HEADGEAR) &&
    valid(look.uniform, UNIFORMS) &&
    valid(look.skin, SKINS) &&
    typeof look.name === "string" &&
    new RegExp(`^[A-Z]{0,${NAME_LENGTH}}$`).test(look.name)
  );
}
