import type * as Phaser from "phaser";
import { snapToCanvas } from "../config";
import type { Facing } from "../sim/world";
import { DEATH_FRAMES, FRAME_FEET, hipOffset, TAIL_FRAMES, type TailName, type UpperName } from "./characters";
import { addImage } from "./pixels";

const TAIL_FRAME_MS = { idle: 105, run: 33, rise: 33, fall: 33 };
const BREATH_MS = 330;

export interface Pose {
  legs: string;
  upper: UpperName;
  firing?: boolean;
  /** How the loose end of the scarf blows, for characters that have one. */
  tail?: TailName;
}

/** One character on screen: legs, an upper body and a scarf end that move together. */
export class Figure {
  private readonly legs: Phaser.GameObjects.Image;
  private readonly upper: Phaser.GameObjects.Image;
  private readonly tail: Phaser.GameObjects.Image;

  constructor(
    scene: Phaser.Scene,
    public costume: string,
    private readonly scale = 1,
    depth = 0,
  ) {
    const add = () => addImage(scene, 0, 0, `${costume}-stand`, scale).setOrigin(0.5, FRAME_FEET).setDepth(depth);
    this.legs = add();
    this.upper = add();
    this.tail = add().setVisible(false);
  }

  show(pose: Pose, x: number, feet: number, facing: Facing, time: number): this {
    const { legs, upper, firing, tail } = pose;
    const breath = legs === "stand" ? 0.45 + 0.45 * Math.sin(time / BREATH_MS) : 0;
    const upperFeet = feet + (hipOffset(legs) + breath) * this.scale;
    this.place(this.legs, legs, x, feet, facing);
    this.place(this.upper, upper + (firing ? "-fire" : ""), x, upperFeet, facing);
    if (tail) {
      const frame = Math.floor(time / TAIL_FRAME_MS[tail]) % TAIL_FRAMES;
      this.place(this.tail, `tail-${tail}${frame}`, x, upperFeet, facing);
    }
    return this;
  }

  /** Shows the fall. Progress runs from 0 to 1. */
  die(progress: number, x: number, feet: number, facing: Facing): this {
    const frame = Math.min(Math.floor(progress * DEATH_FRAMES), DEATH_FRAMES - 1);
    this.place(this.legs, `death${frame}`, x, feet, facing);
    this.upper.setVisible(false);
    this.tail.setVisible(false);
    return this;
  }

  tint(color: number): void {
    for (const image of [this.legs, this.upper, this.tail]) image.setTint(color);
  }

  hide(): void {
    this.legs.setVisible(false);
    this.upper.setVisible(false);
    this.tail.setVisible(false);
  }

  destroy(): void {
    this.legs.destroy();
    this.upper.destroy();
    this.tail.destroy();
  }

  private place(image: Phaser.GameObjects.Image, texture: string, x: number, feet: number, facing: Facing): void {
    image
      .setTexture(`${this.costume}-${texture}`)
      .setPosition(snapToCanvas(x), snapToCanvas(feet))
      .setFlipX(facing < 0)
      .setVisible(true);
  }
}
