import type * as Phaser from "phaser";
import { CHARACTER_DETAIL } from "../config";
import type { GunId } from "../sim/guns";
import { createPen, GOLD, LEATHER, softBlack, STEEL, WOOD, type Pen, type Spot } from "./pen";
import { Pixels, ramp } from "./pixels";

/** A point along the gun, measured from the trigger hand. */
type Along = (distance: number, lift?: number) => Spot;

const DARK_STEEL = ramp(0x5f6a80);
const BRASS = ramp(0xc9923e);
const TANK = ramp(0xb5463c);

/** Where the front hand holds each gun, and how far its muzzle flash is from the hero's middle. */
export const GRIPS: Record<GunId, { hand: number; muzzle: number }> = {
  rifle: { hand: 5.8, muzzle: 21 },
  machineGun: { hand: 6.4, muzzle: 22 },
  shotgun: { hand: 6.2, muzzle: 20 },
  marksman: { hand: 6.4, muzzle: 26 },
  revolver: { hand: 1.6, muzzle: 16 },
  flamethrower: { hand: 5.4, muzzle: 20 },
};

const GUN_DRAWINGS: Record<GunId, (pen: Pen, along: Along) => void> = {
  rifle({ bar, line, mark }, along) {
    // Barrel with a jacket, muzzle and front sight.
    bar(along(7), along(13), 0.62, 0.55, STEEL);
    bar(along(12.4), along(13.4), 0.85, 0.85, STEEL);
    line(along(11.4, 0.5), along(11.4, 1.7), 0.5, STEEL.dark);
    // Stock, fore-end with grooves, and the receiver.
    drawStock({ bar, line, mark }, along);
    bar(along(3), along(8.4), 1.05, 0.9, WOOD);
    for (const step of [4.4, 5.6, 6.8]) line(along(step, -0.5), along(step + 0.6, -0.5), 0.35, WOOD.deep);
    bar(along(-1.6, 0.2), along(3.2, 0.2), 1.05, 1.05, STEEL);
    line(along(-1, 0.7), along(2.8, 0.7), 0.35, STEEL.shine);
    // Bolt, rear sight, magazine, trigger guard and sling.
    bar(along(0.4, 0.8), along(-0.4, 1.8), 0.4, 0.55, STEEL);
    line(along(3.2, 1.1), along(4, 1.9), 0.55, STEEL.dark);
    bar(along(2.4, -1.2), along(3, -3.4), 0.85, 0.75, STEEL);
    drawTriggerGuard({ bar, line, mark }, along);
    line(along(-5.4, -2.6), along(1, -3.2), 0.4, LEATHER.dark);
    line(along(1, -3.2), along(7.6, -0.8), 0.4, LEATHER.dark);
    mark(along(8.2, 0), 0.8, GOLD);
  },

  machineGun(pen, along) {
    const { bar, line, mark } = pen;
    // A thick jacket with cooling holes around the barrel, and a flared muzzle.
    bar(along(12), along(14.4), 0.7, 1, DARK_STEEL);
    bar(along(4, 0.2), along(12, 0.2), 1.35, 1.25, DARK_STEEL);
    for (const step of [5.4, 7.2, 9, 10.8]) mark(along(step, 0.3), 0.8, softBlack);
    drawStock(pen, along);
    bar(along(-1.8, 0.3), along(4, 0.3), 1.4, 1.35, DARK_STEEL);
    line(along(-1.2, 1), along(3.6, 1), 0.4, STEEL.shine);
    // The drum, with a wound spring drawn on its face.
    bar(along(3, -2.6), along(3, -2.6), 2.5, 2.5, DARK_STEEL);
    mark(along(3, -2.6), 2.4, STEEL.dark);
    mark(along(3, -2.6), 1.2, GOLD);
    drawTriggerGuard(pen, along);
    line(along(10.6, 1.3), along(10.6, 2.4), 0.5, STEEL.dark);
  },

  shotgun(pen, along) {
    const { bar, line, mark } = pen;
    // Two barrels, one above the other, with brass bands.
    bar(along(2, -0.4), along(12.6, -0.4), 0.95, 0.9, STEEL);
    bar(along(2, 0.9), along(12.6, 0.9), 0.95, 0.9, STEEL);
    mark(along(13.2, 0.9), 0.9, softBlack);
    mark(along(13.2, -0.4), 0.9, softBlack);
    line(along(11, 1.7), along(11, -1.2), 0.6, GOLD);
    drawStock(pen, along);
    // The wooden pump with grooves.
    bar(along(4.2, -1.1), along(8.2, -1.1), 1.3, 1.2, WOOD);
    for (const step of [4.6, 5.6, 6.6, 7.6]) line(along(step, -0.4), along(step, -1.9), 0.35, WOOD.deep);
    bar(along(-1.6, 0.2), along(2.4, 0.2), 1.35, 1.35, BRASS);
    bar(along(-1, 1.4), along(-1.8, 2.2), 0.4, 0.5, STEEL);
    drawTriggerGuard(pen, along);
  },

  marksman(pen, along) {
    const { bar, line, mark } = pen;
    // A very long barrel with a brake at the end, and a scope.
    bar(along(7), along(17.4), 0.6, 0.5, DARK_STEEL);
    bar(along(16.6), along(18), 0.95, 0.95, DARK_STEEL);
    drawStock(pen, along);
    bar(along(3), along(9.6), 1.05, 0.85, WOOD);
    line(along(3.6, -0.5), along(9.2, -0.5), 0.4, WOOD.deep);
    bar(along(-1.6, 0.2), along(3.2, 0.2), 1.05, 1.05, DARK_STEEL);
    bar(along(-1.2, 2.5), along(4.6, 2.5), 0.75, 0.75, DARK_STEEL);
    bar(along(4.4, 2.5), along(5.2, 2.5), 1.1, 1.1, DARK_STEEL);
    bar(along(-1.6, 2.5), along(-1.2, 2.5), 0.95, 0.95, DARK_STEEL);
    mark(along(5.8, 2.5), 1.2, 0x8fe0ff);
    for (const step of [0, 3]) line(along(step, 1), along(step, 2), 0.6, STEEL.dark);
    bar(along(-0.6, 0.6), along(-1.4, 1.4), 0.4, 0.5, STEEL);
    drawTriggerGuard(pen, along);
  },

  revolver({ bar, line, mark }, along) {
    bar(along(0.4, 0.8), along(8, 1.2), 0.95, 0.8, STEEL);
    line(along(2.6, -0.2), along(7.4, 0.2), 0.7, STEEL.dark);
    mark(along(8.6, 1.2), 0.9, softBlack);
    line(along(7.6, 1.8), along(7.6, 2.7), 0.5, STEEL.dark);
    // The cylinder with its flutes, the hammer and a wooden grip.
    bar(along(1.4, 0.5), along(3.2, 0.6), 1.5, 1.5, STEEL);
    for (const lift of [-0.2, 0.7, 1.5]) line(along(1.4, lift), along(3.2, lift + 0.1), 0.35, STEEL.deep);
    bar(along(-0.8, 1.2), along(-1.5, 2.2), 0.45, 0.45, STEEL);
    bar(along(-0.6, 0), along(-1.8, -2.6), 1, 1.15, WOOD);
    mark(along(-1.4, -1.6), 0.6, GOLD);
  },

  flamethrower({ bar, line, mark }, along) {
    // A hose from the pack, the fuel bottle, a wide pipe and a burning pilot light.
    bar(along(-7, -3), along(-3, -3.4), 0.7, 0.7, LEATHER);
    bar(along(-3, -3.4), along(-0.4, -0.6), 0.7, 0.7, LEATHER);
    bar(along(1.2, -2.5), along(6, -2.5), 1.5, 1.5, TANK);
    line(along(1.4, -1.8), along(5.8, -1.8), 0.45, TANK.shine);
    line(along(3.6, -1.2), along(3.6, -3.8), 0.5, GOLD);
    bar(along(-2, 0.2), along(10.4, 0.2), 1, 0.9, BRASS);
    bar(along(10, 0.2), along(12.6, 0.2), 1, 1.6, DARK_STEEL);
    for (const step of [2, 5, 8]) line(along(step, 1.2), along(step, -0.8), 0.5, BRASS.deep);
    mark(along(13, -1.5), 1.6, 0xf0692e);
    mark(along(13, -1.4), 0.8, 0xfff0a0);
  },
};

export function drawGun(pen: Pen, gun: GunId, along: Along): void {
  GUN_DRAWINGS[gun](pen, along);
}

function drawStock({ bar, line }: Pen, along: Along): void {
  bar(along(-6.8, -1.6), along(-2, -0.2), 1.75, 1, WOOD);
  line(along(-8.2, -3), along(-8, -0.2), 0.7, softBlack);
}

function drawTriggerGuard({ line }: Pen, along: Along): void {
  line(along(-1.2, -1.2), along(0.8, -1.9), 0.4, STEEL.dark);
  line(along(0.8, -1.9), along(1.6, -1), 0.4, STEEL.dark);
}

/** Draws a gun by itself, if needed, and returns the picture's name. */
export function createGunTexture(textures: Phaser.Textures.TextureManager, gun: GunId): string {
  const key = `gun-${gun}`;
  if (!textures.exists(key)) {
    // Guns differ in length, so each one is placed by its middle.
    const back = gun === "revolver" ? 17 : gun === "flamethrower" ? 14 : 12;
    const pixels = new Pixels(36, 14, CHARACTER_DETAIL);
    const pen = createPen(pixels, ([forward, up]) => [back + forward, 7 - up]);
    drawGun(pen, gun, (distance, lift = 0) => [distance, lift]);
    pixels.addTo(textures, key);
  }
  return key;
}
