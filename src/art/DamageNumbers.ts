import type * as Phaser from "phaser";
import { snapToCanvas, viewWidth, ZOOM } from "../config";
import { drawText, textWidth } from "./lettering";

const RISE_SECONDS = 0.65;
const WORDS_SECONDS = 1.6;
const HUD_HEIGHT = 50;
const BELOW_LEDGE = 76;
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

/** The health lost with each hit, and what finds are worth, floating up from where it happened. */
export class DamageNumbers {
  private readonly gathering = new Map<object, Gathering>();
  private readonly rising: { image: Phaser.GameObjects.Image; x: number; y: number; age: number; life: number }[] = [];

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

  /** Shows words at once. They stay longer than numbers, because they take longer to read. */
  say(text: string, x: number, y: number, color: string): void {
    const { scrollX, scrollY } = this.scene.cameras.main;
    const half = textWidth(text, 1.5) / 2 + 6;
    const left = Math.min(Math.max(x, scrollX + half), scrollX + viewWidth(this.scene) - half);
    // Near the top of the screen, the words go below the ledge instead of over the health and score.
    const top = y < scrollY + HUD_HEIGHT + RISE_HEIGHT ? y + BELOW_LEDGE : y;
    this.rise(this.write(`words-${text}`, text, color, 1.5), left, top, WORDS_SECONDS);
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
      if (number.age < number.life) continue;
      number.image.destroy();
      this.rising.splice(this.rising.indexOf(number), 1);
    }
  }

  draw(): void {
    for (const { image, x, y, age, life } of this.rising) {
      const progress = age / life;
      const height = RISE_HEIGHT * (1 - (1 - progress) ** 2);
      image.setPosition(snapToCanvas(x), snapToCanvas(y - height)).setAlpha(Math.min(1, (1 - progress) * 2.5));
    }
  }

  private release({ x, y, damage, style }: Gathering): void {
    this.rise(this.texture(Math.max(1, Math.round(damage)), style), x + (Math.random() - 0.5) * 10, y - 8, RISE_SECONDS);
  }

  private rise(texture: string, x: number, y: number, life: number): void {
    const image = this.scene.add.image(x, y, texture).setScale(1 / ZOOM).setDepth(DEPTH);
    this.rising.push({ image, x, y, age: 0, life });
  }

  private texture(damage: number, style: Style): string {
    const { color, scale } = STYLES[style];
    const text = style === "critical" ? `${damage}!` : style === "hero" ? `-${damage}` : String(damage);
    return this.write(`number-${style}-${damage}`, text, color, scale);
  }

  private write(key: string, text: string, color: string, scale: number): string {
    if (!this.scene.textures.exists(key)) {
      const texture = this.scene.textures.createCanvas(key, (textWidth(text, scale) + 2) * ZOOM, (5 * scale + 2) * ZOOM)!;
      texture.context.scale(ZOOM, ZOOM);
      drawText(texture.context, text, 0, 0, color, scale);
      texture.refresh();
    }
    return key;
  }
}
