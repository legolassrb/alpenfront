import type * as Phaser from "phaser";

/** A color as 0xRRGGBB. */
export type Color = number;

/** Three shades of one color, for lit, normal and shadowed pixels. */
export interface Ramp {
  light: Color;
  base: Color;
  dark: Color;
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
  return { light: mix(base, 0xfff2cc, 0.35), base, dark: mix(base, 0x1d1440, 0.42) };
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

/** An image drawn one pixel at a time, then turned into a texture. */
export class Pixels {
  private readonly data: Uint8ClampedArray<ArrayBuffer>;

  constructor(
    readonly width: number,
    readonly height: number,
  ) {
    this.data = new Uint8ClampedArray(width * height * 4);
  }

  set(x: number, y: number, color: Color): void {
    const column = Math.round(x);
    const row = Math.round(y);
    if (column < 0 || row < 0 || column >= this.width || row >= this.height) return;
    this.data.set([color >> 16, (color >> 8) & 255, color & 255, 255], (row * this.width + column) * 4);
  }

  rect(x: number, y: number, width: number, height: number, color: Color): void {
    for (let row = 0; row < height; row++) {
      for (let column = 0; column < width; column++) this.set(x + column, y + row, color);
    }
  }

  /** A shaded rounded bar between two points, lit from above, with a one-pixel edge. */
  capsule(
    from: readonly [number, number],
    to: readonly [number, number],
    fromRadius: number,
    toRadius: number,
    colors: Ramp,
    edge: Color = INK,
  ): void {
    const [ax, ay] = from;
    const dx = to[0] - ax;
    const dy = to[1] - ay;
    const lengthSquared = dx * dx + dy * dy || 1;
    const reach = Math.max(fromRadius, toRadius) + 2;
    const paint = (isEdge: boolean) => {
      for (let y = Math.floor(Math.min(ay, to[1]) - reach); y <= Math.max(ay, to[1]) + reach; y++) {
        for (let x = Math.floor(Math.min(ax, to[0]) - reach); x <= Math.max(ax, to[0]) + reach; x++) {
          const t = Math.min(Math.max(((x - ax) * dx + (y - ay) * dy) / lengthSquared, 0), 1);
          const radius = fromRadius + (toRadius - fromRadius) * t;
          const offX = x - ax - dx * t;
          const offY = y - ay - dy * t;
          const distance = Math.hypot(offX, offY);
          if (isEdge) {
            if (distance > radius && distance <= radius + 1) this.set(x, y, edge);
          } else if (distance <= radius) {
            const light = (-offY * 0.8 + offX * 0.35) / Math.max(radius, 1);
            this.set(x, y, light > 0.4 ? colors.light : light < -0.35 ? colors.dark : colors.base);
          }
        }
      }
    };
    paint(true);
    paint(false);
  }

  addTo(textures: Phaser.Textures.TextureManager, key: string): void {
    const texture = textures.createCanvas(key, this.width, this.height);
    if (!texture) return;
    texture.context.putImageData(new ImageData(this.data, this.width, this.height), 0, 0);
    texture.refresh();
  }
}
