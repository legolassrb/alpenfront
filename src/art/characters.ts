import type * as Phaser from "phaser";
import type { Look } from "../profile/look";
import { INK, mix, Pixels, ramp, type Color, type Ramp } from "./pixels";

/**
 * Characters are posed from joints and drawn as shaded shapes, facing right.
 * Legs and upper bodies are separate textures, so a hero can run and aim up at the same time.
 */
const FRAME = 64;
const CENTER = FRAME / 2;
const FEET = 58;
/** The hip height that upper-body textures are drawn for. */
const UPPER_HIP = 43;

export const FRAME_FEET = FEET / FRAME;
export const RUN_FRAMES = 6;
export const DEATH_FRAMES = 4;

type Headgear = "beret" | "helmet" | "cap" | "legion";

interface Costume {
  headgear: Headgear;
  hat: Ramp;
  uniform: Ramp;
  trousers: Ramp;
  skin: Ramp;
  scarf: Ramp;
  hair: Color;
}

const BOOTS = ramp(0x5a3b2c);
const LEATHER = ramp(0x7a5233);
const WOOD = ramp(0x95603a);
const STEEL = ramp(0x93a0b5);

/** Angles in degrees from straight down, with forward positive: front thigh, front shin, back thigh, back shin. */
type Legs = readonly [number, number, number, number];

const STILL_LEGS: Record<string, Legs> = {
  stand: [13, 3, -12, -18],
  rise: [62, -18, -8, -62],
  fall: [42, 6, -24, -48],
  crouch: [114, -6, 72, -88],
};

interface UpperPose {
  lean: number;
  /** Where the trigger hand is, as forward and up from the hip. */
  grip: readonly [number, number];
  gunAngle: number;
  fire: boolean;
}

const AIMS = {
  forward: { lean: 4, grip: [5, 8], gunAngle: 4 },
  up: { lean: -4, grip: [5, 11], gunAngle: 86 },
  down: { lean: 14, grip: [5, 5], gunAngle: -76 },
  kneel: { lean: 28, grip: [2, 11], gunAngle: 28 },
  rest: { lean: 2, grip: [3, 5], gunAngle: -34 },
  shoulder: { lean: 5, grip: [4, 14], gunAngle: 5 },
} as const;

export type UpperName = keyof typeof AIMS;

/** Lean, hip height above the ground, legs, and where the free hand flies. */
const DEATH: readonly { lean: number; hip: number; legs: Legs; hand: readonly [number, number] }[] = [
  { lean: -14, hip: 15, legs: [34, 8, -6, -22], hand: [9, 14] },
  { lean: -42, hip: 11, legs: [62, 24, 26, -4], hand: [9, 18] },
  { lean: -72, hip: 7, legs: [84, 58, 64, 34], hand: [6, 20] },
  { lean: -88, hip: 5, legs: [90, 88, 82, 94], hand: [3, 21] },
];

const HATS: { headgear: Headgear; color: Color }[] = [
  { headgear: "beret", color: 0xc73540 },
  { headgear: "helmet", color: 0x6f7d58 },
  { headgear: "cap", color: 0xd9a441 },
];
const UNIFORM_COLORS: Color[] = [0x3f79bd, 0x4f8a4c, 0xb5463c, 0xc49a5e];
const SKIN_COLORS: { skin: Color; hair: Color }[] = [
  { skin: 0xf2b58f, hair: 0x7a4526 },
  { skin: 0xc98556, hair: 0x33211f },
  { skin: 0x8a5638, hair: 0x1f1820 },
];

export const LEGION = "legion";

/** Draws the hero's textures for a look, unless they exist already, and returns their name. */
export function createHeroTextures(textures: Phaser.Textures.TextureManager, look: Look): string {
  const name = `hero-${look.headgear}-${look.uniform}-${look.skin}`;
  const hat = HATS[look.headgear] ?? HATS[0]!;
  const uniform = UNIFORM_COLORS[look.uniform] ?? UNIFORM_COLORS[0]!;
  const { skin, hair } = SKIN_COLORS[look.skin] ?? SKIN_COLORS[0]!;
  createTextures(textures, name, {
    headgear: hat.headgear,
    hat: ramp(hat.color),
    uniform: ramp(uniform),
    trousers: ramp(mix(uniform, 0x2a2440, 0.35)),
    skin: ramp(skin),
    scarf: ramp(0xf0cf52),
    hair,
  });
  return name;
}

export function createLegionTextures(textures: Phaser.Textures.TextureManager): void {
  createTextures(textures, LEGION, {
    headgear: "legion",
    hat: ramp(0x5b6474),
    uniform: ramp(0x83836a),
    trousers: ramp(0x5d5c55),
    skin: ramp(0xe0a183),
    scarf: ramp(0x9c2f3c),
    hair: 0x3a2a2a,
  });
}

/** How far an upper body must move down to sit on these legs. */
const hipOffsets = new Map<string, number>();
export function hipOffset(legs: string): number {
  return hipOffsets.get(legs) ?? 0;
}

function createTextures(textures: Phaser.Textures.TextureManager, name: string, costume: Costume): void {
  if (textures.exists(`${name}-stand`)) return;

  const allLegs: [string, Legs][] = Object.entries(STILL_LEGS);
  for (let i = 0; i < RUN_FRAMES; i++) {
    const phase = (i / RUN_FRAMES) * Math.PI * 2;
    allLegs.push([`run${i}`, [...strideAngles(phase), ...strideAngles(phase + Math.PI)]]);
  }
  for (const [key, legs] of allLegs) {
    const pixels = new Pixels(FRAME, FRAME);
    const hip = FEET - standingHeight(legs);
    hipOffsets.set(key, Math.round(hip - UPPER_HIP));
    drawLegs(pixels, hip, legs, costume);
    pixels.addTo(textures, `${name}-${key}`);
  }

  for (const [aim, pose] of Object.entries(AIMS)) {
    for (const fire of [false, true]) {
      const pixels = new Pixels(FRAME, FRAME);
      drawUpper(pixels, UPPER_HIP, costume, { ...pose, fire });
      pixels.addTo(textures, `${name}-${aim}${fire ? "-fire" : ""}`);
    }
  }

  DEATH.forEach(({ lean, hip, legs, hand }, index) => {
    const pixels = new Pixels(FRAME, FRAME);
    drawLegs(pixels, FEET - hip, legs, costume);
    drawUpper(pixels, FEET - hip, costume, { lean, hand });
    pixels.addTo(textures, `${name}-death${index}`);
  });
}

function strideAngles(phase: number): [number, number] {
  const thigh = 8 + 44 * Math.sin(phase);
  const bend = 14 + 72 * Math.max(0, Math.cos(phase));
  return [thigh, thigh - bend];
}

const THIGH = 6.6;
const SHIN = 6.6;
const SOLE = 2;

function joints(hipY: number, thigh: number, shin: number) {
  const along = (x: number, y: number, degrees: number, length: number) => {
    const angle = (degrees * Math.PI) / 180;
    return [x + Math.sin(angle) * length, y + Math.cos(angle) * length] as const;
  };
  const knee = along(CENTER, hipY, thigh, THIGH);
  const ankle = along(knee[0], knee[1], shin, SHIN);
  const toe = along(ankle[0], ankle[1], Math.min(shin + 90, 100), 3);
  return { knee, ankle, toe };
}

/** The hip height that puts the lowest foot or knee on the ground. */
function standingHeight([frontThigh, frontShin, backThigh, backShin]: Legs): number {
  const front = joints(0, frontThigh, frontShin);
  const back = joints(0, backThigh, backShin);
  return Math.max(...[front.ankle, front.toe, front.knee, back.ankle, back.toe, back.knee].map(([, y]) => y)) + SOLE;
}

function drawLegs(pixels: Pixels, hipY: number, legs: Legs, costume: Costume): void {
  const [frontThigh, frontShin, backThigh, backShin] = legs;
  const shade = (colors: Ramp): Ramp => ({ light: colors.base, base: colors.dark, dark: mix(colors.dark, INK, 0.3) });
  const drawLeg = (thigh: number, shin: number, trousers: Ramp, boots: Ramp) => {
    const { knee, ankle, toe } = joints(hipY, thigh, shin);
    pixels.capsule(ankle, toe, 1.8, 1.5, boots);
    pixels.capsule(knee, ankle, 2.3, 1.9, boots);
    pixels.capsule([CENTER, hipY], knee, 3.1, 2.6, trousers);
  };
  drawLeg(backThigh, backShin, shade(costume.trousers), shade(BOOTS));
  drawLeg(frontThigh, frontShin, costume.trousers, BOOTS);
}

function drawUpper(
  pixels: Pixels,
  hipY: number,
  costume: Costume,
  pose: UpperPose | { lean: number; hand: readonly [number, number] },
): void {
  const lean = (pose.lean * Math.PI) / 180;
  /** Turns "forward and up from the hip" into a position on the image, allowing for the lean. */
  const at = (forward: number, up: number) =>
    [
      CENTER + forward * Math.cos(lean) + up * Math.sin(lean),
      hipY - up * Math.cos(lean) + forward * Math.sin(lean),
    ] as const;
  type Spot = readonly [number, number];
  const bar = (from: Spot, to: Spot, fromRadius: number, toRadius: number, colors: Ramp, edge?: Color) =>
    pixels.capsule(at(...from), at(...to), fromRadius, toRadius, colors, edge);
  const dot = (forward: number, up: number, color: Color) => pixels.set(...at(forward, up), color);

  const { uniform, skin, scarf } = costume;
  const softEdge = mix(uniform.dark, INK, 0.5);
  const shoulder: Spot = [-0.5, 10.5];

  bar([-5, 9], [-5, 4.5], 2.4, 2.4, LEATHER);
  if ("hand" in pose) bar([1, 10], [pose.hand[0] - 5, pose.hand[1]], 1.9, 1.6, uniform, softEdge);
  bar([-0.5, 2.5], [0, 9], 4.2, 4.9, uniform);
  bar([-3.4, 1.2], [3.4, 1.2], 0.9, 0.9, LEATHER, softEdge);
  bar([-3, 11], [2.5, 5], 0.4, 0.4, LEATHER, uniform.dark);
  dot(3, 1.2, 0xf7dc7a);

  drawHead(bar, dot, costume);
  bar([-2.5, 12.6], [3, 12.4], 1.4, 1.5, scarf);

  if ("hand" in pose) {
    const elbow: Spot = [(shoulder[0] + pose.hand[0]) / 2 + 1, (shoulder[1] + pose.hand[1]) / 2 - 1];
    bar(shoulder, elbow, 2.3, 1.9, uniform, softEdge);
    bar(elbow, pose.hand, 1.8, 1.5, uniform, softEdge);
    bar(pose.hand, pose.hand, 1.5, 1.5, skin);
    return;
  }

  const angle = (pose.gunAngle * Math.PI) / 180;
  const recoil = pose.fire ? -2 : 0;
  /** A point along the gun, measured from the trigger hand. */
  const along = (distance: number, lift = 0): Spot => [
    pose.grip[0] + Math.cos(angle) * (distance + recoil) - Math.sin(angle) * lift,
    pose.grip[1] + Math.sin(angle) * (distance + recoil) + Math.cos(angle) * lift,
  ];
  bar(along(3), along(12), 0.6, 0.6, STEEL);
  bar(along(-6, -1), along(-2), 1.6, 1.1, WOOD);
  bar(along(-1), along(7), 1.2, 1, WOOD);
  bar(along(0, 1.2), along(4, 1.2), 0.5, 0.5, STEEL, STEEL.dark);

  const foreHand = along(5.5, -0.5);
  bar([2.5, 9.5], foreHand, 1.6, 1.3, uniform, softEdge);
  bar(foreHand, foreHand, 1.3, 1.3, skin);
  const hand = along(0, -0.8);
  const elbow: Spot = [(shoulder[0] + hand[0]) / 2 - 2.2, (shoulder[1] + hand[1]) / 2 - 2.2];
  bar(shoulder, elbow, 2.4, 2, uniform, softEdge);
  bar(elbow, hand, 1.9, 1.5, uniform, softEdge);
  bar(hand, hand, 1.4, 1.4, skin);
}

type Bar = (
  from: readonly [number, number],
  to: readonly [number, number],
  fromRadius: number,
  toRadius: number,
  colors: Ramp,
  edge?: Color,
) => void;

function drawHead(bar: Bar, dot: (forward: number, up: number, color: Color) => void, costume: Costume): void {
  const { headgear, hat, skin, hair } = costume;
  bar([0.8, 19], [1.8, 17.2], 5, 4.4, skin);
  for (let up = 15; up <= 21; up++) {
    for (let forward = -4; forward <= -2 + (up > 18 ? 1 : 0); forward++) dot(forward, up, hair);
  }
  dot(-1, 17, skin.dark);
  dot(-1, 18, skin.base);
  dot(6.8, 17, skin.base);
  dot(7, 16.4, skin.dark);
  for (const up of [17.6, 18.6]) dot(4.6, up, INK);
  dot(3.6, 18.6, 0xffffff);
  dot(4, 14.6, skin.dark);
  dot(5, 14.6, skin.dark);

  if (headgear === "beret") {
    bar([-4.4, 21.4], [3.6, 22.6], 2.6, 1.9, hat);
    bar([-3.6, 20], [5, 20.8], 0.5, 0.5, { light: hat.dark, base: hat.dark, dark: hat.dark }, INK);
    dot(3, 22.6, 0xf7dc7a);
    dot(3, 23.4, 0xf7dc7a);
  } else if (headgear === "helmet") {
    bar([-1.2, 22.2], [2.4, 22.2], 3.9, 3.9, hat);
    bar([-5, 20.2], [6.4, 20.4], 0.7, 0.7, hat);
    dot(-1, 24, hat.dark);
    dot(2, 22.6, hat.dark);
    dot(-3, 22, hat.dark);
  } else if (headgear === "cap") {
    bar([0, 26.8], [0, 26.8], 1.5, 1.5, ramp(0xf1ead8));
    bar([-1.4, 22.4], [2.4, 22.4], 3.3, 3.3, hat);
    bar([-4, 20.8], [5, 20.8], 1.1, 1.1, ramp(0xf1ead8));
  } else {
    bar([-3.6, 25.6], [2.6, 26.6], 1.2, 0.8, ramp(0xb8323e));
    bar([-1.2, 22.4], [2.4, 22.4], 3.7, 3.7, hat);
    bar([-4.8, 20.4], [5.4, 20.4], 0.8, 0.8, hat);
    bar([-3, 18.2], [6, 18.2], 0.5, 0.5, LEATHER);
    bar([4.2, 18.2], [5, 18.2], 1.5, 1.5, ramp(0xe2543f));
    dot(5, 18.9, 0xffe6b0);
  }
}
