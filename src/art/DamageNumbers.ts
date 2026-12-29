import type * as Phaser from "phaser";
import { snapToCanvas, ZOOM } from "../config";
import { drawText, textWidth } from "./lettering";

const RISE_SECONDS = 0.65;
const RISE_HEIGHT = 17;
/** Quick hits on one enemy are added up for this long, so that numbers stay readable. */
const GATHER_SECONDS = 0.12;
const DEPTH = 7;

const STYLES = {
  normal: { color: "#ffffff", scale: 1.5 },
  critical: { color: "#ffd34a", scale: 2 },
  burn: { color: "#ff9a4a", scale: 1.5 },
  hero: { color: "#ff6a5a", scale: 2 },
};
type Style = keyof typeof STYLES;

interface Gathering {
  x: number;
  y: number;
  damage: number;
  style: Style;
  age: number;
}

/** The health lost with each hit, floating up from where it struck. */
export class DamageNumbers {
  private readonly gathering = new Map<object, Gathering>();
  private readonly rising: { image: Phaser.GameObjects.Image; x: number; y: number; age: number }[] = [];

  constructor(private readonly scene: Phaser.Scene) {}

  add(target: object, x: number, y: number, damage: number, style: Style): void {
    const current = this.gathering.get(target);
    if (!current) {
      this.gathering.set(target, { x, y, damage, style, age: 0 });
      return;
    }
    current.damage += damage;
    if (style === "critical") current.style = style;
  }

  advance(seconds: number): void {
    for (const [target, number] of this.gathering) {
      number.age += seconds;
      if (number.age < GATHER_SECONDS) continue;
      this.gathering.delete(target);
      this.release(number);
    }
    for (const number of [...this.rising]) {
      number.age += seconds;
      if (number.age < RISE_SECONDS) continue;
      number.image.destroy();
      this.rising.splice(this.rising.indexOf(number), 1);
    }
  }

  draw(): void {
    for (const { image, x, y, age } of this.rising) {
      const progress = age / RISE_SECONDS;
      const height = RISE_HEIGHT * (1 - (1 - progress) ** 2);
      image.setPosition(snapToCanvas(x), snapToCanvas(y - height)).setAlpha(Math.min(1, (1 - progress) * 2.5));
    }
  }

  private release({ x, y, damage, style }: Gathering): void {
    const image = this.scene.add.image(x, y, this.texture(Math.max(1, Math.round(damage)), style));
    image.setScale(1 / ZOOM).setDepth(DEPTH);
    this.rising.push({ image, x: x + (Math.random() - 0.5) * 10, y: y - 8, age: 0 });
  }

  private texture(damage: number, style: Style): string {
    const { color, scale } = STYLES[style];
    const text = style === "critical" ? `${damage}!` : style === "hero" ? `-${damage}` : String(damage);
    const key = `number-${style}-${damage}`;
    if (!this.scene.textures.exists(key)) {
      const texture = this.scene.textures.createCanvas(key, (textWidth(text, scale) + 2) * ZOOM, (5 * scale + 2) * ZOOM)!;
      texture.context.scale(ZOOM, ZOOM);
      drawText(texture.context, text, 0, 0, color, scale);
      texture.refresh();
    }
    return key;
  }
}
