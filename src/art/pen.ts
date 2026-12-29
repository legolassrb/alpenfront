import { INK, mix, ramp, type Color, type Pixels, type Ramp } from "./pixels";

export const LEATHER = ramp(0x7a5233);
export const WOOD = ramp(0x95603a);
export const STEEL = ramp(0x93a0b5);
export const GOLD: Color = 0xf7dc7a;
export const softBlack: Color = 0x2a1c2e;

export type Spot = readonly [forward: number, up: number];

/** Draws in a character's own directions, forward and up, wherever the body leans. */
export interface Pen {
  bar: (from: Spot, to: Spot, fromRadius: number, toRadius: number, colors: Ramp, edge?: Color) => void;
  line: (from: Spot, to: Spot, width: number, color: Color) => void;
  /** A small round mark. */
  mark: (at: Spot, size: number, color: Color) => void;
}

/** A thin edge in a darker shade of the same color, which looks softer than black between body parts. */
export const edgeOf = ({ deep }: Ramp): Color => mix(deep, INK, 0.45);

export function createPen(pixels: Pixels, at: (spot: Spot) => readonly [number, number]): Pen {
  return {
    bar: (from, to, fromRadius, toRadius, colors, edge = edgeOf(colors)) =>
      pixels.capsule(at(from), at(to), fromRadius, toRadius, colors, edge),
    line: (from, to, width, color) => pixels.line(at(from), at(to), width, color),
    mark: (spot, size, color) => pixels.line(at(spot), at(spot), size, color),
  };
}
