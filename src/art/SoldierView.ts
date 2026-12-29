import type * as Phaser from "phaser";
import { CHARACTER_DETAIL, snapToCanvas } from "../config";
import type { Target } from "../sim/damage";
import { DYING_SECONDS, shieldIsUp, SOLDIERS, type Soldier } from "../sim/soldiers";
import { createSoldierTextures, walkLegs, type UpperName } from "./characters";
import { Figure } from "./Figure";
import { addImage, INK, Pixels, ramp } from "./pixels";

const RAISE_SECONDS = 0.12;
const RECOIL_SECONDS = 0.1;
/** Keeps the walked distance positive when a soldier walks left. */
const WALK_OFFSET = 26 * 1000;
const SWING_SECONDS = 0.28;

export type Flash = (x: number, y: number, color: number, size: number) => void;

/** One Legion soldier on screen, with whatever he carries. */
export class SoldierView {
  private readonly figure: Figure;
  private readonly gear: Phaser.GameObjects.Image | undefined;

  constructor(
    scene: Phaser.Scene,
    private readonly soldier: Soldier,
    private readonly flash: Flash,
  ) {
    const { kind, id } = soldier;
    this.figure = new Figure(scene, createSoldierTextures(scene.textures, kind, id));
    const gear = { rifleman: undefined, grenadier: "grenade", gunner: "nest", shield: "shield", guard: "halberd-rest" }[kind];
    if (!gear) return;
    createGear(scene.textures);
    this.gear = addImage(scene, 0, 0, gear).setVisible(false);
  }

  destroy(): void {
    this.figure.destroy();
    this.gear?.destroy();
  }

  show(time: number): void {
    const { state, timer, x, y, facing } = this.soldier;
    this.gear?.setVisible(false);
    this.figure.tint(tintOf(this.soldier));
    if (state === "hidden") return this.figure.hide();
    if (state === "dying") {
      this.figure.die(1.4 * (1 - timer / DYING_SECONDS), x, y, facing);
      if (this.soldier.kind === "gunner") this.placeGear("nest", 0, 0);
      return;
    }
    this[this.soldier.kind](time + this.soldier.id * 300);
  }

  private rifleman(time: number): void {
    const { x, y, facing, state } = this.soldier;
    const { firing, raising } = this.shotTiming();
    this.pose(this.rifleArms(), time, firing);
    if (state === "aiming" && !raising) this.glint(x + facing * 19, y - 29, time);
    if (firing) this.flash(x + facing * 20, y - 29, 0xffb84f, 3);
  }

  private shield(time: number): void {
    this.rifleman(time);
    if (shieldIsUp(this.soldier)) this.placeGear("shield", 11, -1);
    else this.placeGear("shield", -9, -1);
  }

  private grenadier(time: number): void {
    const { state, timer, x, y, facing } = this.soldier;
    const thrown = state === "reloading" && timer > SOLDIERS.grenadier.reloadSeconds - 0.3;
    this.pose(state === "aiming" ? "windup" : thrown ? "release" : "ready", time);
    if (state === "aiming") {
      this.placeGear("grenade", -9, -31);
      this.glint(x - facing * 9, y - 39, time);
    } else if (!thrown) {
      this.placeGear("grenade", 8, -20);
    }
  }

  private gunner(time: number): void {
    const { state, timer, x, y, facing } = this.soldier;
    this.pose("shoulder", time);
    const recoil = state === "attacking" && timer > 0.07;
    this.placeGear("nest", recoil ? -1 : 0, 0);
    if (state === "aiming") this.glint(x + facing * 27, y - 29, time);
    if (recoil) this.flash(x + facing * 28, y - 29, 0xffb84f, 3);
  }

  private guard(time: number): void {
    const { state, timer, x, y, facing } = this.soldier;
    const swinging = state === "reloading" && timer > SOLDIERS.guard.reloadSeconds - SWING_SECONDS;
    this.pose(state === "aiming" ? "windup" : swinging ? "release" : "ready", time);
    this.placeGear(`halberd-${state === "aiming" ? "raise" : swinging ? "swing" : "rest"}`, 0, 0);
    if (state === "aiming") this.glint(x - facing * 12, y - 50, time);
  }

  private pose(upper: UpperName, time: number, firing = false): void {
    const { x, y, facing, state } = this.soldier;
    const legs = state === "walking" ? walkLegs(x * facing + WALK_OFFSET) : "stand";
    this.figure.show({ legs, upper, firing }, x, y, facing, time);
  }

  private shotTiming(): { firing: boolean; raising: boolean; lowering: boolean } {
    const { state, timer, kind } = this.soldier;
    const { aimSeconds, reloadSeconds } = SOLDIERS[kind];
    return {
      raising: state === "aiming" && timer > aimSeconds - RAISE_SECONDS,
      firing: state === "reloading" && timer > reloadSeconds - RECOIL_SECONDS,
      lowering: state === "reloading" && timer > reloadSeconds - RECOIL_SECONDS - RAISE_SECONDS,
    };
  }

  private rifleArms(): UpperName {
    const { firing, raising, lowering } = this.shotTiming();
    if (raising || (lowering && !firing)) return "raise";
    return this.soldier.state === "aiming" || firing ? "shoulder" : "rest";
  }

  /** The blinking warning before an attack. */
  private glint(x: number, y: number, time: number): void {
    if (Math.floor(time / 70) % 2 === 0) this.flash(x, y, 0xff6a4a, 1);
  }

  /** Puts gear in front of the soldier by this many pixels, with its lower edge at the feet. */
  private placeGear(texture: string, forward: number, down: number): void {
    const { x, y, facing } = this.soldier;
    this.gear
      ?.setTexture(texture)
      .setOrigin(0.5, 1)
      .setPosition(snapToCanvas(x + facing * forward), snapToCanvas(y + down))
      .setFlipX(facing < 0)
      .setVisible(true);
  }
}

/** Red for a moment when hurt, and otherwise the color of fire or frost. */
export function tintOf({ hurtTimer, burnTimer, chillTimer, health }: Target): number {
  if (health <= 0) return 0xffffff;
  if (hurtTimer > 0) return 0xff8f80;
  if (burnTimer > 0) return 0xffc08a;
  return chillTimer > 0 ? 0x8fc4ff : 0xffffff;
}

const STEEL = ramp(0x8d99b0);
const WOOD = ramp(0x8a5a3c);
const SAND = ramp(0xb39a72);

function createGear(textures: Phaser.Textures.TextureManager): void {
  if (textures.exists("nest")) return;

  const grenade = new Pixels(9, 10, CHARACTER_DETAIL);
  drawGrenade(grenade, 4, 5);
  grenade.addTo(textures, "grenade");

  const shield = new Pixels(13, 38, CHARACTER_DETAIL);
  shield.capsule([6, 6], [6, 31], 4.6, 4.6, ramp(0x56698f));
  shield.rect(3, 9, 1, 20, 0xa9bbdc);
  shield.rect(4, 11, 5, 2, INK);
  for (const y of [6, 17, 30]) shield.rect(4, y, 5, 1, STEEL.light);
  shield.capsule([6, 22], [6, 22], 1.6, 1.6, ramp(0xf0c452));
  shield.addTo(textures, "shield");

  // Drawn around the gunner: sandbags to the front, with the machine gun resting on top.
  const nest = new Pixels(84, 40, CHARACTER_DETAIL);
  nest.capsule([42, 12], [56, 11], 2.2, 1.8, STEEL);
  nest.capsule([57, 11], [68, 11], 1.1, 1, STEEL);
  nest.rect(60, 10, 1, 4, INK);
  nest.rect(64, 10, 1, 4, INK);
  nest.capsule([48, 15], [48, 18], 2.4, 2.4, ramp(0x6f7d58));
  nest.capsule([54, 14], [51, 25], 0.7, 0.7, STEEL);
  nest.capsule([54, 14], [59, 25], 0.7, 0.7, STEEL);
  for (const [row, bags] of [[0, [36, 48, 60, 71]], [1, [42, 54, 66]], [2, [48, 60]]] as const) {
    for (const x of bags) {
      const y = 36 - row * 6;
      nest.capsule([x - 3.5, y], [x + 3.5, y], 3, 3, SAND);
      nest.set(x + 4, y, SAND.deep);
      nest.set(x + 5, y - 1, SAND.deep);
    }
  }
  nest.addTo(textures, "nest");

  const halberd = (name: string, hand: readonly [number, number], degrees: number) => {
    const pixels = new Pixels(112, 72, CHARACTER_DETAIL);
    const angle = (degrees * Math.PI) / 180;
    const along = (distance: number, side = 0) =>
      [
        hand[0] + Math.cos(angle) * distance + Math.sin(angle) * side,
        hand[1] - Math.sin(angle) * distance + Math.cos(angle) * side,
      ] as const;
    pixels.capsule(along(-16), along(26), 0.9, 0.9, WOOD);
    pixels.capsule(along(27), along(36), 1.4, 0.4, STEEL);
    pixels.capsule(along(24, 2), along(24, 6), 2, 4, STEEL);
    pixels.capsule(along(24, -2), along(23, -5), 1.4, 0.6, STEEL);
    pixels.addTo(textures, `halberd-${name}`);
  };
  halberd("rest", [62, 49], 88);
  halberd("raise", [50, 40], 125);
  halberd("swing", [66, 44], -12);
}

export function drawGrenade(pixels: Pixels, x: number, y: number): void {
  pixels.capsule([x, y + 1], [x, y + 1], 2.4, 2.4, ramp(0x6f7d58));
  pixels.rect(x - 1, y - 3, 3, 2, 0xc9ced9);
  pixels.set(x + 2, y - 2, 0xf0c452);
}
