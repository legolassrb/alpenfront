import type * as Phaser from "phaser";
import { SCENERY_DETAIL } from "../config";

/** A color as 0xRRGGBB. */
export type Color = number;

/** Five shades of one color, from the brightest highlight to the deepest shadow. */
export interface Ramp {
  shine: Color;
  light: Color;
  base: Color;
  dark: Color;
  deep: Color;
}

export const INK: Color = 0x14122b;

export function mix(from: Color, to: Color, amount: number): Color {
  const channel = (shift: number) => {
    const a = (from >> shift) & 255;
    const b = (to >> shift) & 255;
    return Math.round(a + (b - a) * amount) << shift;
  };
  return channel(16) | channel(8) | channel(0);
}

export function ramp(base: Color): Ramp {
  return {
    shine: mix(base, 0xfff2cc, 0.55),
    light: mix(base, 0xffe2b0, 0.26),
    base,
    dark: mix(base, 0x2a1a52, 0.36),
    deep: mix(base, 0x1a1238, 0.62),
  };
}

export function css(color: Color): string {
  return `#${color.toString(16).padStart(6, "0")}`;
}

/** Repeatable scatter: the same input always gives the same number from 0 to 1. */
export function scatter(n: number): number {
  const value = Math.sin(n * 127.1 + 11.7) * 43758.5453;
  return value - Math.floor(value);
}

/** Smooth, repeatable noise from 0 to 1, with larger shapes plus finer detail. */
export function noise(x: number): number {
  const smooth = (at: number) => {
    const cell = Math.floor(at);
    const t = at - cell;
    const ease = t * t * (3 - 2 * t);
    return scatter(cell) * (1 - ease) + scatter(cell + 1) * ease;
  };
  return smooth(x) * 0.6 + smooth(x * 2.3 + 50) * 0.28 + smooth(x * 5.1 + 90) * 0.12;
}

/** The step between neighboring drawn pixels in scenery, in units. */
export const FINE = 1 / SCENERY_DETAIL;

/** Rounds down to a drawn scenery pixel, so that outlines follow curves closely. */
export function snap(value: number): number {
  return Math.floor(value * SCENERY_DETAIL) / SCENERY_DETAIL;
}

/** Shades between the five of a ramp, from the darkest up, so that round shapes look smooth. */
const SHADES = 13;
const shadesOf = new WeakMap<Ramp, Color[]>();
function shades(colors: Ramp): Color[] {
  let list = shadesOf.get(colors);
  if (!list) {
    const stops = [colors.deep, colors.dark, colors.base, colors.light, colors.shine];
    list = Array.from({ length: SHADES }, (_, i) => {
      const at = (i / (SHADES - 1)) * (stops.length - 1);
      const from = Math.min(Math.floor(at), stops.length - 2);
      return mix(stops[from]!, stops[from + 1]!, at - from);
    });
    shadesOf.set(colors, list);
  }
  return list;
}

type Point = readonly [number, number];

/** How many drawn pixels each picture has per unit, by texture name. */
const details = new Map<string, number>();

/** Adds a picture to a scene at its proper size, whatever detail it was drawn in. */
export function addImage(scene: Phaser.Scene, x: number, y: number, key: string, scale = 1): Phaser.GameObjects.Image {
  return scene.add.image(x, y, key).setScale(scale / (details.get(key) ?? 1));
}

/** An image drawn in code, then turned into a texture. Sizes and positions are in units, not drawn pixels. */
export class Pixels {
  private readonly data: Uint32Array<ArrayBuffer>;
  private readonly columns: number;
  private readonly rows: number;

  constructor(
    readonly width: number,
    readonly height: number,
    private readonly detail = SCENERY_DETAIL,
  ) {
    this.columns = Math.ceil(width * detail);
    this.rows = Math.ceil(height * detail);
    this.data = new Uint32Array(this.columns * this.rows);
  }

  /** Colors a square of one unit. */
  set(x: number, y: number, color: Color): void {
    this.rect(x, y, 1, 1, color);
  }

  /** Colors a single drawn pixel. */
  dot(x: number, y: number, color: Color): void {
    this.paint(Math.round(x * this.detail), Math.round(y * this.detail), color);
  }

  rect(x: number, y: number, width: number, height: number, color: Color): void {
    const left = Math.round(x * this.detail);
    const top = Math.round(y * this.detail);
    const right = Math.round((x + width) * this.detail);
    const bottom = Math.round((y + height) * this.detail);
    for (let row = top; row < bottom; row++) {
      for (let column = left; column < right; column++) this.paint(column, row, color);
    }
  }

  /** A shaded rounded bar between two points, lit from above, with a thin edge. */
  capsule(from: Point, to: Point, fromRadius: number, toRadius: number, colors: Ramp, edge: Color = INK): void {
    const outline = this.detail > SCENERY_DETAIL ? 0.62 : 0.8;
    const list = shades(colors);
    this.scan(from, to, Math.max(fromRadius, toRadius) + outline, (t, offX, offY) => {
      const radius = fromRadius + (toRadius - fromRadius) * t;
      const distance = Math.hypot(offX, offY);
      if (distance > radius + outline) return undefined;
      if (distance > radius) return edge;
      const light = (-offY * 0.8 + offX * 0.35) / Math.max(radius, 1);
      return list[Math.min(SHADES - 1, Math.max(0, Math.round((light * 0.62 + 0.5) * (SHADES - 1))))];
    });
  }

  /** A flat line without an edge, for seams, straps and other small marks. */
  line(from: Point, to: Point, width: number, color: Color): void {
    this.scan(from, to, width / 2, (_, offX, offY) => (Math.hypot(offX, offY) <= width / 2 ? color : undefined));
  }

  /** The picture by itself, for pictures that are put together from several others. */
  toCanvas(): HTMLCanvasElement {
    const canvas = document.createElement("canvas");
    canvas.width = this.columns;
    canvas.height = this.rows;
    canvas.getContext("2d")!.putImageData(this.toImage(), 0, 0);
    return canvas;
  }

  addTo(textures: Phaser.Textures.TextureManager, key: string): void {
    const texture = textures.createCanvas(key, this.columns, this.rows);
    if (!texture) return;
    texture.context.putImageData(this.toImage(), 0, 0);
    texture.refresh();
    details.set(key, this.detail);
  }

  private toImage(): ImageData {
    return new ImageData(new Uint8ClampedArray(this.data.buffer), this.columns, this.rows);
  }

  /** Colors every drawn pixel near a line, given how far along it is and its offset from the line. */
  private scan(
    [ax, ay]: Point,
    [bx, by]: Point,
    reach: number,
    colorAt: (t: number, offX: number, offY: number) => Color | undefined,
  ): void {
    const { detail } = this;
    const dx = bx - ax;
    const dy = by - ay;
    const lengthSquared = dx * dx + dy * dy || 1;
    // A unit's square is centered on its position, so drawn pixels sit around that center.
    const toPixel = (unit: number) => (unit + 0.5) * detail - 0.5;
    const right = Math.ceil(toPixel(Math.max(ax, bx) + reach));
    const bottom = Math.ceil(toPixel(Math.max(ay, by) + reach));
    for (let row = Math.floor(toPixel(Math.min(ay, by) - reach)); row <= bottom; row++) {
      for (let column = Math.floor(toPixel(Math.min(ax, bx) - reach)); column <= right; column++) {
        const x = (column + 0.5) / detail - 0.5;
        const y = (row + 0.5) / detail - 0.5;
        const t = Math.min(Math.max(((x - ax) * dx + (y - ay) * dy) / lengthSquared, 0), 1);
        const color = colorAt(t, x - ax - dx * t, y - ay - dy * t);
        if (color !== undefined) this.paint(column, row, color);
      }
    }
  }

  private paint(column: number, row: number, color: Color): void {
    if (column < 0 || row < 0 || column >= this.columns || row >= this.rows) return;
    // Browsers store pixels as red, green, blue and opacity bytes, which reads backward as one number.
    this.data[row * this.columns + column] =
      0xff000000 | ((color & 255) << 16) | (color & 0xff00) | ((color >> 16) & 255);
  }
}
