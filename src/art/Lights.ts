import * as Phaser from "phaser";
import { addImage, FINE, Pixels, type Color } from "./pixels";

const SIZES = { small: 22, large: 46 };
type Size = keyof typeof SIZES;

export interface Lamp {
  x: number;
  y: number;
  color: Color;
  size: Size;
}

const LIGHT_DEPTH = 8;
const FLASHES = 8;

/** Light that brightens whatever is beneath it: lamps that flicker, and flashes that last one frame. */
export class Lights {
  private readonly lamps: Phaser.GameObjects.Image[];
  private readonly flashes: Phaser.GameObjects.Image[];
  private used = 0;

  constructor(scene: Phaser.Scene, lamps: Lamp[]) {
    for (const size of Object.keys(SIZES) as Size[]) createGlow(scene.textures, size);
    const add = (size: Size) =>
      addImage(scene, 0, 0, `glow-${size}`).setBlendMode(Phaser.BlendModes.ADD).setDepth(LIGHT_DEPTH);
    this.lamps = lamps.map(({ x, y, color, size }) => add(size).setPosition(x, y).setTint(color));
    this.flashes = Array.from({ length: FLASHES }, () => add("large").setVisible(false));
  }

  /** Call once per frame, before any flashes. */
  update(time: number): void {
    this.lamps.forEach((lamp, i) => {
      lamp.setAlpha(0.34 + 0.05 * Math.sin(time / 90 + i * 9) + 0.05 * Math.sin(time / 37 + i * 4));
    });
    this.flashes.forEach((flash) => flash.setVisible(false));
    this.used = 0;
  }

  flash(x: number, y: number, color: Color, size: Size = "large", strength = 0.75): void {
    const flash = this.flashes[this.used];
    if (!flash) return;
    this.used += 1;
    flash
      .setTexture(`glow-${size}`)
      .setPosition(Math.round(x), Math.round(y))
      .setTint(color)
      .setAlpha(strength)
      .setVisible(true);
  }
}

/** A round glow in a few woven steps, to match the sky. Black adds no light. */
function createGlow(textures: Phaser.Textures.TextureManager, size: Size): void {
  if (textures.exists(`glow-${size}`)) return;
  const radius = SIZES[size];
  const pixels = new Pixels(radius * 2, radius * 2);
  for (let y = 0; y < radius * 2; y += FINE) {
    for (let x = 0; x < radius * 2; x += FINE) {
      const strength = Math.max(0, 1 - Math.hypot(x - radius, y - radius) / radius) ** 1.4 * 9;
      const step = Math.floor(strength) + (strength % 1 > ((x + y) / FINE % 2 ? 0.7 : 0.3) ? 1 : 0);
      const shade = Math.min(255, step * 26);
      if (shade > 0) pixels.dot(x, y, (shade << 16) | (shade << 8) | shade);
    }
  }
  pixels.addTo(textures, `glow-${size}`);
}
