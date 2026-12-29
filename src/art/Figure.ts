import type * as Phaser from "phaser";
import type { Facing } from "../sim/world";
import { DEATH_FRAMES, FRAME_FEET, hipOffset, RUN_FRAMES, type UpperName } from "./characters";

const RUN_FRAME_MS = 75;
const BREATH_MS = 520;

/** One character on screen: a pair of legs and an upper body that move together. */
export class Figure {
  private readonly legs: Phaser.GameObjects.Image;
  private readonly upper: Phaser.GameObjects.Image;

  constructor(
    scene: Phaser.Scene,
    public costume: string,
    private readonly scale = 1,
    depth = 0,
  ) {
    const add = () => scene.add.image(0, 0, `${costume}-stand`).setOrigin(0.5, FRAME_FEET).setScale(scale).setDepth(depth);
    this.legs = add();
    this.upper = add();
  }

  static runLegs(time: number): string {
    return `run${Math.floor(time / RUN_FRAME_MS) % RUN_FRAMES}`;
  }

  pose(legs: string, upper: UpperName, firing: boolean, x: number, feet: number, facing: Facing, time: number): this {
    const breath = legs === "stand" && Math.floor(time / BREATH_MS) % 2 ? 1 : 0;
    this.place(this.legs, legs, x, feet, facing);
    this.place(this.upper, upper + (firing ? "-fire" : ""), x, feet + (hipOffset(legs) + breath) * this.scale, facing);
    return this;
  }

  /** Shows the fall. Progress runs from 0 to 1. */
  die(progress: number, x: number, feet: number, facing: Facing): this {
    const frame = Math.min(Math.floor(progress * DEATH_FRAMES), DEATH_FRAMES - 1);
    this.place(this.legs, `death${frame}`, x, feet, facing);
    this.upper.setVisible(false);
    return this;
  }

  hide(): void {
    this.legs.setVisible(false);
    this.upper.setVisible(false);
  }

  private place(image: Phaser.GameObjects.Image, texture: string, x: number, feet: number, facing: Facing): void {
    image
      .setTexture(`${this.costume}-${texture}`)
      .setPosition(Math.round(x), Math.round(feet))
      .setFlipX(facing < 0)
      .setVisible(true);
  }
}
