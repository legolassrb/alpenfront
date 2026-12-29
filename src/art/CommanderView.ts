import type * as Phaser from "phaser";
import { CHARACTER_DETAIL, snapToCanvas } from "../config";
import { COMMANDER_WARNING_SECONDS, type Commander } from "../sim/commander";
import { addImage, INK, mix, Pixels, ramp, type Ramp } from "./pixels";
import { tintOf, type Flash } from "./SoldierView";

const WIDTH = 120;
const HEIGHT = 96;
const FEET = 90;
const WALK_FRAMES = 12;
/** How far the armor travels in one full cycle of steps. */
const STRIDE = 40;

const IRON = ramp(0x6d7791);
const DARK_IRON = ramp(0x4a5068);
const BRASS = ramp(0xc9923e);
const CLOTH = ramp(0x7a2444);
const SKIN = ramp(0xe0a183);

type Point = readonly [number, number];
type ArmPose = "rest" | "aim" | "brace";

/** The commander in his steam-powered armor. */
export class CommanderView {
  private readonly image: Phaser.GameObjects.Image;
  private readonly steam: Phaser.GameObjects.Graphics;

  constructor(
    scene: Phaser.Scene,
    private readonly commander: Commander,
    private readonly flash: Flash,
  ) {
    createCommanderTextures(scene.textures);
    this.steam = scene.add.graphics();
    this.image = addImage(scene, 0, 0, "commander-walk0").setOrigin(0.5, FEET / HEIGHT);
  }

  show(time: number): void {
    const { x, y, facing, state, attack, timer } = this.commander;

    const beaten = state === "dying" || state === "beaten";
    const shaking = state === "dying" || (state === "warning" && attack === "charge");
    const tremble = shaking ? Math.sin(time / 18) * 0.7 : 0;
    this.image
      .setTexture(this.texture())
      .setPosition(snapToCanvas(x) + tremble, snapToCanvas(y))
      .setFlipX(facing < 0)
      .setTint(beaten ? 0x9a8f9c : tintOf(this.commander));
    this.drawSteam(time, beaten);

    if (state === "warning" && Math.floor(time / 70) % 2 === 0) {
      const strength = timer < COMMANDER_WARNING_SECONDS / 2 ? 2 : 1;
      if (attack === "salvo") this.flash(x + facing * 36, y - 29, 0xff6a4a, strength);
      else if (attack === "mortar") this.flash(x - facing * 12, y - 64, 0xff6a4a, strength);
      else this.flash(x + facing * 10, y - 52, 0xff6a4a, 3);
    }
    if (state === "attacking" && attack === "salvo" && timer > 0.14) this.flash(x + facing * 38, y - 29, 0xffb84f, 4);
    if (state === "attacking" && attack === "mortar" && timer > 0.12) this.flash(x - facing * 12, y - 66, 0xffb84f, 4);
  }

  private texture(): string {
    const { x, facing, state, attack } = this.commander;
    if (state === "dying" || state === "beaten") return "commander-kneel";
    const preparing = state === "warning" || state === "attacking";
    if (preparing && attack === "salvo") return "commander-aim";
    const charging = preparing && attack === "charge";
    if (charging && state === "warning") return "commander-charge0";
    if (state !== "walking" && !charging) return "commander-idle";
    const frame = Math.floor((((x * facing + STRIDE * 1000) % STRIDE) / STRIDE) * WALK_FRAMES);
    return `commander-${charging ? "charge" : "walk"}${frame}`;
  }

  /** Steam from the chimneys on his back, thicker as the armor takes damage. */
  private drawSteam(time: number, beaten: boolean): void {
    const { x, y, facing, phase, state, attack } = this.commander;
    const pressure = beaten || (attack === "charge" && state !== "walking") ? 12 : 3 + phase * 2;
    this.steam.clear();
    for (let i = 0; i < pressure; i++) {
      const age = (time / 900 + i / pressure) % 1;
      const size = 2 + age * 7;
      const left = snapToCanvas(x - facing * (17 + age * 14) + Math.sin(i * 4 + age * 5) * 3 - size / 2);
      const top = snapToCanvas(y - 62 - age * 30 - size);
      this.steam.fillStyle(beaten ? 0x4a4058 : 0xd9d4ea, 0.6 * (1 - age)).fillCircle(left + size / 2, top + size / 2, size / 2 + 0.6);
    }
  }
}

export function createCommanderTextures(textures: Phaser.Textures.TextureManager): void {
  if (textures.exists("commander-idle")) return;
  const add = (name: string, step: number | undefined, arms: ArmPose, lean: number, drop = 0) => {
    const pixels = new Pixels(WIDTH, HEIGHT, CHARACTER_DETAIL);
    drawCommander(pixels, step, arms, lean, drop);
    pixels.addTo(textures, `commander-${name}`);
  };
  add("idle", undefined, "rest", 0);
  add("aim", undefined, "aim", 2);
  add("kneel", undefined, "rest", 8, 9);
  for (let i = 0; i < WALK_FRAMES; i++) {
    const step = (i / WALK_FRAMES) * Math.PI * 2;
    add(`walk${i}`, step, "rest", 2);
    add(`charge${i}`, step, "brace", 9);
  }
}

/** Draws the armor facing right. Lean moves the upper body forward, and drop lowers it. */
function drawCommander(pixels: Pixels, step: number | undefined, arms: ArmPose, lean: number, drop: number): void {
  const middle = WIDTH / 2;
  const hip = FEET - 25 + drop + (step === undefined ? 0 : Math.abs(Math.sin(step)) * 1.5);
  const at = (forward: number, up: number) => [middle + forward + (lean * up) / 40, hip - up] as const;

  const leg = (phase: number, side: number, iron: Ramp) => {
    const swing = step === undefined ? side * 6 : Math.sin(step + phase) * 11;
    const lift = step === undefined ? 0 : Math.max(0, Math.cos(step + phase)) * 5;
    const foot = [middle + swing, FEET - 4 - lift] as const;
    const knee = [middle + swing * 0.55 + 4, (hip + foot[1]) / 2] as const;
    pixels.capsule([middle + side * 3, hip], knee, 5, 4.6, iron);
    pixels.capsule(knee, foot, 4.6, 5.4, iron);
    pixels.capsule(knee, knee, 2.6, 2.6, BRASS);
    pixels.capsule([foot[0] - 4, foot[1] + 1], [foot[0] + 6, foot[1] + 1], 3, 2.6, DARK_IRON);
    pixels.rect(foot[0] - 3, foot[1] - 3, 7, 1, iron.shine);
  };
  leg(Math.PI, -1, DARK_IRON);

  // The boiler on his back, with two chimneys, a furnace door and the mortar.
  pixels.capsule(at(-15, 10), at(-15, 27), 8, 8, DARK_IRON);
  for (const up of [9, 18, 27]) pixels.rect(at(-22, up)[0], at(-22, up)[1], 14, 1, BRASS.base);
  pixels.capsule(at(-19, 34), at(-20, 40), 2, 2.4, IRON);
  pixels.capsule(at(-13, 35), at(-13, 42), 3, 3.4, IRON);
  pixels.rect(at(-19, 17)[0], at(-19, 17)[1], 6, 5, INK);
  pixels.rect(at(-18, 16)[0], at(-18, 16)[1], 4, 3, 0xff9a3f);
  pixels.rect(at(-17, 15)[0], at(-17, 15)[1], 2, 1, 0xffe79a);

  leg(0, 1, IRON);

  // The far arm, then the body.
  if (arms === "brace") pixels.capsule(at(6, 24), at(20, 16), 4, 5, DARK_IRON);
  else pixels.capsule(at(6, 24), at(12, 8), 4, 4.6, DARK_IRON);
  pixels.capsule(at(0, 2), at(0, 4), 9, 9, DARK_IRON);
  pixels.capsule(at(0, 12), at(1, 24), 12, 13.5, IRON);
  pixels.capsule(at(5, 16), at(5, 16), 5.4, 5.4, BRASS);
  pixels.capsule(at(5, 16), at(5, 16), 3.4, 3.4, ramp(0xff8a3c), BRASS.deep);
  pixels.rect(at(4, 19)[0], at(4, 19)[1], 1, 6, BRASS.deep);
  pixels.rect(at(7, 19)[0], at(7, 19)[1], 1, 6, BRASS.deep);
  for (const [forward, up] of [[-8, 28], [-8, 10], [11, 27], [11, 9], [-3, 32]] as const) {
    pixels.set(...at(forward, up), BRASS.shine);
  }
  // A gauge and pipes.
  pixels.capsule(at(-6, 20), at(-6, 20), 2.4, 2.4, ramp(0xf2ead2), BRASS.dark);
  pixels.set(...at(-6, 21), 0xc73540);
  pixels.capsule(at(-9, 28), at(2, 31), 0.8, 0.8, BRASS);

  // His head behind a raised collar, under a peaked cap.
  pixels.capsule(at(-4, 35), at(-3, 38), 3, 2, CLOTH);
  pixels.capsule(at(2, 42), at(3, 40), 4.6, 4.2, SKIN);
  pixels.rect(at(4, 38)[0], at(4, 38)[1], 5, 2, 0xe9e2ee);
  pixels.set(...at(6, 43), INK);
  pixels.capsule(at(5, 43), at(5, 43), 1.4, 1.4, ramp(0x7fd0d8), BRASS.dark);
  pixels.capsule(at(-2, 48), at(6, 48.6), 3.4, 2.8, CLOTH);
  pixels.capsule(at(0, 45.6), at(9, 45), 0.7, 0.7, DARK_IRON);
  pixels.capsule(at(4, 48), at(4, 48), 1, 1, BRASS);
  pixels.capsule(at(-8, 34), at(9, 33.4), 2.4, 2.2, IRON);

  // The near arm carries the cannon.
  const shoulder = at(-1, 27);
  const joints: Record<ArmPose, [Point, Point, Point]> = {
    rest: [at(1, 15), at(9, 7), at(22, 1)],
    aim: [at(4, 15), at(14, 4), at(33, 4)],
    brace: [at(6, 17), at(16, 14), at(24, 20)],
  };
  const [elbow, wrist, muzzle] = joints[arms];
  pixels.capsule(shoulder, elbow, 5.6, 4.4, IRON);
  pixels.capsule(elbow, wrist, 4.4, 5, IRON);
  pixels.capsule(wrist, muzzle, 5, 4, DARK_IRON);
  pixels.capsule(muzzle, muzzle, 4.4, 4.4, BRASS);
  pixels.capsule(muzzle, muzzle, 2, 2, ramp(0x2a2440));
  pixels.capsule(shoulder, shoulder, 6.6, 6.6, ramp(mix(IRON.base, 0x9aa6c4, 0.4)));
  pixels.capsule(shoulder, shoulder, 2, 2, BRASS);
}
