import type * as Phaser from "phaser";
import { CHARACTER_DETAIL } from "../config";
import type { Look } from "../profile/look";
import type { GunId } from "../sim/guns";
import type { SoldierKind } from "../sim/stage";
import { drawGun, GRIPS } from "./gunArt";
import { createPen, edgeOf, GOLD, LEATHER, softBlack, STEEL, type Pen, type Spot } from "./pen";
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
const RUN_FRAMES = 20;
const WALK_FRAMES = 16;
/** How far a character travels in one full cycle of steps, so that feet don't slide on the snow. */
const RUN_CYCLE_LENGTH = 46;
const WALK_CYCLE_LENGTH = 26;
export const TAIL_FRAMES = 8;
export const DEATH_FRAMES = 12;

type Headgear = "beret" | "helmet" | "cap" | "legion" | "knight" | "none";
/** What a Legion soldier wears over the face. */
type Mask = "goggles" | "gasmask" | "scarf" | "visor";

interface Costume {
  headgear: Headgear;
  hat: Ramp;
  uniform: Ramp;
  trousers: Ramp;
  skin: Ramp;
  scarf: Ramp;
  /** Whether a loose end of the scarf blows behind. */
  hasTail: boolean;
  /** Legion soldiers wear a long coat, an armband and a mask. */
  mask?: Mask;
  hair: Color;
  /** The Legion only has rifles. */
  gun?: GunId;
  /** Prisoners have neither a pack nor cartridges. */
  isPrisoner?: boolean;
}

const BOOTS = ramp(0x5a3b2c);
const WOOL = ramp(0xe6dcc4);

/** Angles in degrees from straight down, with forward positive: front thigh, front shin, back thigh, back shin. */
type Legs = readonly [number, number, number, number];

const STILL_LEGS: Record<string, Legs> = {
  stand: [13, 3, -12, -18],
  rise: [62, -18, -8, -62],
  apex: [72, -34, 28, -66],
  fall: [42, 6, -24, -48],
  bend: [68, -20, 34, -62],
  skid: [44, 34, 22, -52],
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
  run: { lean: 12, grip: [4, 9], gunAngle: 12 },
  up: { lean: -4, grip: [5, 11], gunAngle: 86 },
  raisedHalf: { lean: 0, grip: [5.2, 9.6], gunAngle: 46 },
  loweredHalf: { lean: 9, grip: [5.2, 6.6], gunAngle: -38 },
  down: { lean: 14, grip: [5, 5], gunAngle: -76 },
  kneel: { lean: 28, grip: [2, 11], gunAngle: 28 },
  rest: { lean: 2, grip: [3, 5], gunAngle: -34 },
  raise: { lean: 3, grip: [4, 9.5], gunAngle: -14 },
  shoulder: { lean: 5, grip: [4, 14], gunAngle: 5 },
} as const;

/** Poses with an empty front hand, for soldiers who hold something other than a rifle. */
const HANDS = {
  ready: { lean: 2, hand: [6, 7] },
  windup: { lean: -12, hand: [-6, 17] },
  release: { lean: 16, hand: [11, 13] },
  /** The hero's knife attack, and a freed prisoner's joy. */
  stab: { lean: 18, hand: [12, 9] },
  cheer: { lean: -3, hand: [2, 24] },
} as const;

export type UpperName = keyof typeof AIMS | keyof typeof HANDS;

/** Which way the loose end of the scarf blows, as backward and down, and how long it stretches. */
const TAILS = {
  idle: { back: 0.4, down: 0.92, length: 2.1 },
  run: { back: 0.98, down: 0.12, length: 3.1 },
  rise: { back: 0.55, down: 0.83, length: 2.8 },
  fall: { back: 0.6, down: -0.8, length: 2.8 },
} as const;
export type TailName = keyof typeof TAILS;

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

/** Draws the hero's textures for a look and a gun, unless they exist already, and returns their name. */
export function createHeroTextures(
  textures: Phaser.Textures.TextureManager,
  look: Look,
  gun: GunId = "rifle",
): string {
  const name = `hero-${look.headgear}-${look.uniform}-${look.skin}-${gun}`;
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
    hasTail: true,
    hair,
    gun,
  });
  return name;
}

const PRISONERS: { shirt: Color; scarf: Color; skin: number }[] = [
  { shirt: 0xc9a26a, scarf: 0x4f8a8c, skin: 0 },
  { shirt: 0x7f9a78, scarf: 0xc7683a, skin: 2 },
  { shirt: 0xb08a9c, scarf: 0x5a6fae, skin: 1 },
];

/** Draws a prisoner's textures, if needed, and returns their name. Stages take turns through the variants. */
export function createPrisonerTextures(textures: Phaser.Textures.TextureManager, index: number): string {
  const variant = index % PRISONERS.length;
  const { shirt, scarf, skin } = PRISONERS[variant]!;
  const name = `prisoner-${variant}`;
  createTextures(textures, name, {
    headgear: "none",
    hat: WOOL,
    uniform: ramp(shirt),
    trousers: ramp(mix(shirt, 0x33304a, 0.6)),
    skin: ramp(SKIN_COLORS[skin]!.skin),
    scarf: ramp(scarf),
    hasTail: false,
    hair: SKIN_COLORS[skin]!.hair,
    isPrisoner: true,
  });
  return name;
}

const LEGION_VARIANTS: { mask: Mask; coat: Color; hat: Color; skin: Color }[] = [
  { mask: "goggles", coat: 0x83836a, hat: 0x5b6474, skin: 0xe0a183 },
  { mask: "gasmask", coat: 0x6f7a80, hat: 0x4d5560, skin: 0xd9a07f },
  { mask: "scarf", coat: 0x8f7658, hat: 0x655c58, skin: 0xe6b08c },
];

/** Draws a Legion soldier's textures, if needed, and returns their name. Ids take turns through the variants. */
function createLegionTextures(textures: Phaser.Textures.TextureManager, id: number): string {
  const index = id % LEGION_VARIANTS.length;
  const name = `legion-${index}`;
  const { mask, coat, hat, skin } = LEGION_VARIANTS[index]!;
  createTextures(textures, name, {
    headgear: "legion",
    hat: ramp(hat),
    uniform: ramp(coat),
    trousers: ramp(mix(coat, 0x33304a, 0.5)),
    skin: ramp(skin),
    scarf: ramp(0xa8303e),
    hasTail: false,
    mask,
    hair: 0x3a2a2a,
  });
  return name;
}

/** The special troops, who are told apart by their coats and headgear. */
const SPECIALISTS: Record<Exclude<SoldierKind, "rifleman">, Partial<Costume>> = {
  grenadier: { mask: "gasmask", uniform: ramp(0x9a5a3c), hat: ramp(0x6b4a3e), scarf: ramp(0xd9a441) },
  gunner: { mask: "goggles", uniform: ramp(0x5c7a62), hat: ramp(0x44584c) },
  shield: { mask: "scarf", uniform: ramp(0x5a6a92), hat: ramp(0x3f4a6c), scarf: ramp(0x2f7f86) },
  guard: {
    mask: "visor",
    headgear: "knight",
    uniform: ramp(0x9aa3bb),
    trousers: ramp(0x6e7690),
    hat: ramp(0xa9b2c8),
    scarf: ramp(0x7a2f52),
  },
};

/** Draws the textures for a kind of soldier, if needed, and returns their name. */
export function createSoldierTextures(textures: Phaser.Textures.TextureManager, kind: SoldierKind, id: number): string {
  if (kind === "rifleman") return createLegionTextures(textures, id);
  const uniform = SPECIALISTS[kind].uniform!;
  createTextures(textures, kind, {
    headgear: "legion",
    hat: uniform,
    uniform,
    trousers: ramp(mix(uniform.base, 0x33304a, 0.5)),
    skin: ramp(0xe0a183),
    scarf: ramp(0xa8303e),
    hasTail: false,
    hair: 0x3a2a2a,
    ...SPECIALISTS[kind],
  });
  return kind;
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
    allLegs.push([`run${i}`, [...runAngles(phase), ...runAngles(phase + Math.PI)]]);
  }
  for (let i = 0; i < WALK_FRAMES; i++) {
    const phase = (i / WALK_FRAMES) * Math.PI * 2;
    allLegs.push([`walk${i}`, [...walkAngles(phase), ...walkAngles(phase + Math.PI)]]);
  }
  for (const [key, legs] of allLegs) {
    const pixels = new Pixels(FRAME, FRAME, CHARACTER_DETAIL);
    const hip = FEET - standingHeight(legs);
    hipOffsets.set(key, hip - UPPER_HIP);
    drawLegs(pixels, hip, legs, costume);
    pixels.addTo(textures, `${name}-${key}`);
  }

  for (const [aim, pose] of Object.entries(AIMS)) {
    for (const fire of [false, true]) {
      const pixels = new Pixels(FRAME, FRAME, CHARACTER_DETAIL);
      drawUpper(pixels, UPPER_HIP, costume, { ...pose, fire });
      pixels.addTo(textures, `${name}-${aim}${fire ? "-fire" : ""}`);
    }
  }

  for (const [hand, pose] of Object.entries(HANDS)) {
    if ((hand === "stab" && !costume.gun) || (hand === "cheer" && !costume.isPrisoner)) continue;
    const pixels = new Pixels(FRAME, FRAME, CHARACTER_DETAIL);
    drawUpper(pixels, UPPER_HIP, costume, { ...pose, holdsKnife: hand === "stab" });
    pixels.addTo(textures, `${name}-${hand}`);
  }

  if (costume.hasTail) {
    for (const tail of Object.keys(TAILS) as TailName[]) {
      for (let i = 0; i < TAIL_FRAMES; i++) {
        const pixels = new Pixels(FRAME, FRAME, CHARACTER_DETAIL);
        drawTail(pixels, TAILS[tail], (i / TAIL_FRAMES) * Math.PI * 2, costume.scarf);
        pixels.addTo(textures, `${name}-tail-${tail}${i}`);
      }
    }
  }

  for (let index = 0; index < DEATH_FRAMES; index++) {
    const { lean, hip, legs, hand } = deathPose(index / (DEATH_FRAMES - 1));
    const pixels = new Pixels(FRAME, FRAME, CHARACTER_DETAIL);
    drawLegs(pixels, FEET - hip, legs, costume);
    drawUpper(pixels, FEET - hip, costume, { lean, hand });
    pixels.addTo(textures, `${name}-death${index}`);
  }
}

/** Blends between the key poses of the fall. Progress runs from 0 to 1. */
function deathPose(progress: number): (typeof DEATH)[number] {
  const at = progress * (DEATH.length - 1);
  const index = Math.min(Math.floor(at), DEATH.length - 2);
  const from = DEATH[index]!;
  const to = DEATH[index + 1]!;
  const blend = (a: number, b: number) => a + (b - a) * (at - index);
  const legs = from.legs.map((angle, i) => blend(angle, to.legs[i]!)) as unknown as Legs;
  const hand = [blend(from.hand[0], to.hand[0]), blend(from.hand[1], to.hand[1])] as const;
  return { lean: blend(from.lean, to.lean), hip: blend(from.hip, to.hip), legs, hand };
}

export function runLegs(distance: number): string {
  return `run${Math.floor((distance / RUN_CYCLE_LENGTH) * RUN_FRAMES) % RUN_FRAMES}`;
}

export function walkLegs(distance: number): string {
  return `walk${Math.floor((distance / WALK_CYCLE_LENGTH) * WALK_FRAMES) % WALK_FRAMES}`;
}

function drawTail(
  pixels: Pixels,
  { back, down, length }: (typeof TAILS)[TailName],
  phase: number,
  colors: Ramp,
): void {
  const segments = 9;
  let from: readonly [number, number] = [CENTER - 3, UPPER_HIP - 12];
  for (let i = 1; i <= segments; i++) {
    const wave = Math.sin(phase - i * 0.55) * i * 0.075;
    const reach = (length * 4) / segments;
    const to = [from[0] - back * reach + down * wave, from[1] + down * reach + back * wave] as const;
    pixels.capsule(from, to, 1.25, 1.2, colors, colors.deep);
    from = to;
  }
  // Fringe and a woven stripe near the end.
  for (const side of [-0.9, 0, 0.9]) {
    const tip = [from[0] - back * 1.6 + down * side, from[1] + down * 1.6 + back * side] as const;
    pixels.line([from[0] + down * side, from[1] + back * side], tip, 0.45, colors.light);
  }
  pixels.line([from[0] + down, from[1] - back], [from[0] - down, from[1] + back], 0.6, colors.deep);
}

function walkAngles(phase: number): [number, number] {
  const thigh = 4 + 24 * Math.sin(phase);
  const bend = 6 + 34 * Math.max(0, Math.cos(phase));
  return [thigh, thigh - bend];
}

function runAngles(phase: number): [number, number] {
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

function inShadow({ base, dark, deep }: Ramp): Ramp {
  return { shine: mix(base, dark, 0.3), light: mix(base, dark, 0.6), base: dark, dark: deep, deep: mix(deep, INK, 0.4) };
}

function drawLegs(pixels: Pixels, hipY: number, legs: Legs, costume: Costume): void {
  const [frontThigh, frontShin, backThigh, backShin] = legs;
  const drawLeg = (thigh: number, shin: number, shaded: boolean) => {
    const shade = shaded ? inShadow : (colors: Ramp) => colors;
    const trousers = shade(costume.trousers);
    const boots = shade(costume.mask === "visor" ? STEEL : BOOTS);
    const { knee, ankle, toe } = joints(hipY, thigh, shin);
    const hip = [CENTER, hipY] as const;
    const mixed = (from: Spot, to: Spot, t: number, side = 0): Spot => {
      const dx = to[0] - from[0];
      const dy = to[1] - from[1];
      const length = Math.hypot(dx, dy) || 1;
      return [from[0] + dx * t - (dy / length) * side, from[1] + dy * t + (dx / length) * side];
    };

    // Boot: sole, foot, shaft, laces and a turned-down sock.
    const footLength = Math.hypot(toe[0] - ankle[0], toe[1] - ankle[1]) || 1;
    const down: Spot = [-(toe[1] - ankle[1]) / footLength, (toe[0] - ankle[0]) / footLength];
    const under = ([x, y]: Spot, by: number): Spot => [x + down[0] * by, y + down[1] * by];
    pixels.capsule(ankle, toe, 1.75, 1.45, boots, edgeOf(boots));
    pixels.line(under(mixed(ankle, toe, -0.5), 1.5), under(mixed(ankle, toe, 1.35), 1.3), 0.9, softBlack);
    pixels.capsule(mixed(knee, ankle, 0.42), ankle, 2.15, 1.75, boots, edgeOf(boots));
    pixels.line(mixed(ankle, toe, 0.6, 0.9), mixed(ankle, toe, 1.1, 0.7), 0.5, boots.shine);
    for (const t of [0.6, 0.75, 0.9]) {
      pixels.line(mixed(knee, ankle, t, -1.5), mixed(knee, ankle, t + 0.05, -0.5), 0.4, shade(WOOL).base);
    }
    const cuff = shade(costume.mask ? LEATHER : WOOL);
    pixels.capsule(mixed(knee, ankle, 0.34, 1.2), mixed(knee, ankle, 0.34, -1.2), 1, 1, cuff, edgeOf(cuff));

    // Trouser leg, with a side seam, folds behind the knee, a pocket and a stitched patch.
    pixels.capsule(knee, mixed(knee, ankle, 0.3), 2.35, 2.1, trousers, edgeOf(trousers));
    pixels.capsule(hip, knee, 3.1, 2.45, trousers, edgeOf(trousers));
    pixels.line(mixed(hip, knee, 0.25, 0.4), mixed(hip, knee, 0.95, 0.4), 0.35, trousers.dark);
    pixels.line(mixed(hip, knee, 0.7, 2), mixed(hip, knee, 0.82, 0.8), 0.4, trousers.deep);
    pixels.line(mixed(hip, knee, 0.84, 2), mixed(hip, knee, 0.93, 0.6), 0.4, trousers.deep);
    pixels.line(mixed(hip, knee, 0.35, 1.9), mixed(hip, knee, 0.6, 1.8), 0.4, trousers.light);
    const patch = shade(costume.mask === "visor" ? STEEL : ramp(mix(costume.trousers.base, 0x8a6a4a, 0.45)));
    pixels.capsule(mixed(knee, hip, 0.05, 0.9), mixed(knee, ankle, 0.05, -0.9), 1.15, 1.15, patch, trousers.deep);

    if (costume.mask) {
      // The long coat hangs over the thigh, with a lighter hem and a slit.
      const coat = shade(costume.uniform);
      const hem: Spot = [CENTER + (knee[0] - CENTER) * 0.95, hipY + (knee[1] - hipY) * 0.8];
      pixels.capsule([CENTER, hipY - 1], hem, 3.6, 3.2, coat, edgeOf(coat));
      pixels.line(mixed(hip, hem, 0.95, 2.6), mixed(hip, hem, 1.25, -2.4), 0.5, coat.light);
      pixels.line(mixed(hip, hem, 0.35, -0.6), mixed(hip, hem, 1.3, -0.8), 0.4, coat.deep);
    }
  };
  drawLeg(backThigh, backShin, true);
  drawLeg(frontThigh, frontShin, false);
}

function drawUpper(
  pixels: Pixels,
  hipY: number,
  costume: Costume,
  pose: UpperPose | { lean: number; hand: Spot; holdsKnife?: boolean },
): void {
  const lean = (pose.lean * Math.PI) / 180;
  /** Turns "forward and up from the hip" into a position on the image, allowing for the lean. */
  const at = ([forward, up]: Spot) =>
    [
      CENTER + forward * Math.cos(lean) + up * Math.sin(lean),
      hipY - up * Math.cos(lean) + forward * Math.sin(lean),
    ] as const;
  const pen = createPen(pixels, at);

  const shoulder: Spot = [-0.6, 10.3];
  if (!costume.isPrisoner) drawPack(pen);
  if ("hand" in pose) {
    drawArm(pen, costume, [1, 10], [pose.hand[0] - 3, pose.hand[1] - 3], [pose.hand[0] - 5, pose.hand[1]], true);
  }
  drawTorso(pen, costume);
  drawHead(pen, costume);
  drawScarf(pen, costume.scarf);

  if ("hand" in pose) {
    const elbow: Spot = [(shoulder[0] + pose.hand[0]) / 2 + 1, (shoulder[1] + pose.hand[1]) / 2 - 1];
    if (pose.holdsKnife) drawKnife(pen, pose.hand);
    drawArm(pen, costume, shoulder, elbow, pose.hand, false);
    if (!costume.isPrisoner) drawBadge(pen, costume);
    return;
  }

  const angle = (pose.gunAngle * Math.PI) / 180;
  const recoil = pose.fire ? -1.8 : 0;
  /** A point along the gun, measured from the trigger hand. */
  const along = (distance: number, lift = 0): Spot => [
    pose.grip[0] + Math.cos(angle) * (distance + recoil) - Math.sin(angle) * lift,
    pose.grip[1] + Math.sin(angle) * (distance + recoil) + Math.cos(angle) * lift,
  ];
  const gun = costume.gun ?? "rifle";
  const reach = GRIPS[gun].hand;
  drawGun(pen, gun, along);

  const foreHand = along(reach, -0.7);
  const foreElbow: Spot = [(2.5 + foreHand[0]) / 2, (9.5 + foreHand[1]) / 2 - 1.4];
  drawArm(pen, costume, [2.5, 9.5], foreElbow, foreHand, true);
  // Fingers wrap up around the fore-end.
  for (const step of [-0.7, 0.1, 0.9]) pen.line(along(reach + step, -0.6), along(reach + step, 0.7), 0.6, handColors(costume).light);
  const hand = along(-0.2, -0.9);
  const elbow: Spot = [(shoulder[0] + hand[0]) / 2 - 2.2, (shoulder[1] + hand[1]) / 2 - 2.2];
  drawArm(pen, costume, shoulder, elbow, hand, false);
  pen.line(along(0.2, -0.5), along(1.7, -0.7), 0.6, handColors(costume).light);
  drawBadge(pen, costume);
}

function drawKnife({ bar, line }: Pen, [forward, up]: Spot): void {
  bar([forward + 1.6, up + 0.4], [forward + 9, up + 2.4], 1.15, 0.35, STEEL);
  line([forward + 2.4, up + 1.1], [forward + 8.4, up + 2.6], 0.4, 0xffffff);
  line([forward + 1.4, up - 1.2], [forward + 1, up + 2], 0.9, GOLD);
}

const handColors = ({ mask, skin }: Costume): Ramp => (mask === "visor" ? STEEL : mask ? LEATHER : skin);

/** The hero's sleeves are rolled up. Legion soldiers wear full sleeves and gloves. */
function drawArm({ bar, line }: Pen, costume: Costume, from: Spot, elbow: Spot, hand: Spot, isFar: boolean): void {
  const shade = isFar ? inShadow : (colors: Ramp) => colors;
  const width = isFar ? 0.85 : 1;
  const uniform = shade(costume.uniform);
  const skin = shade(costume.skin);
  const between = (a: Spot, b: Spot, t: number): Spot => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  bar(from, elbow, 2.25 * width, 1.75 * width, uniform);
  line(between(from, elbow, 0.55), between(from, elbow, 0.8), 0.4, uniform.dark);
  if (costume.mask) {
    bar(elbow, between(elbow, hand, 0.85), 1.75 * width, 1.45 * width, uniform);
    const glove = shade(handColors(costume));
    bar(between(elbow, hand, 0.7), between(elbow, hand, 0.8), 1.65 * width, 1.65 * width, glove);
    bar(hand, hand, 1.4 * width, 1.4 * width, glove);
  } else {
    bar(elbow, hand, 1.4 * width, 1.1 * width, skin);
    line(between(elbow, hand, 0.35), between(elbow, hand, 0.75), 0.4, skin.light);
    bar(elbow, between(elbow, hand, 0.14), 1.85 * width, 1.8 * width, uniform);
    // A wristwatch, then the hand.
    if (!isFar) bar(between(elbow, hand, 0.8), between(elbow, hand, 0.82), 1.2, 1.2, LEATHER);
    bar(hand, hand, 1.3 * width, 1.3 * width, skin);
  }
}

/** A stitched badge on the hero's shoulder, or the Legion's red armband. */
function drawBadge({ bar, line, mark }: Pen, { mask, uniform }: Costume): void {
  if (mask === "visor") {
    bar([-1.6, 10.6], [0, 10.4], 2.3, 2.3, STEEL);
    line([-2.6, 9.4], [1.2, 9.2], 0.4, STEEL.deep);
    mark([-0.6, 11], 0.7, GOLD);
  } else if (mask) {
    line([-2.4, 8], [0.9, 7.5], 1.7, 0xb8323e);
    line([-2.4, 8.7], [1, 8.2], 0.4, 0xe0584f);
    mark([-0.7, 7.8], 0.8, GOLD);
  } else {
    mark([-0.9, 9.8], 2.1, uniform.deep);
    mark([-0.9, 9.8], 1.6, GOLD);
    line([-1.3, 9.5], [-0.9, 10.2], 0.4, 0xb8323e);
    line([-0.9, 10.2], [-0.5, 9.5], 0.4, 0xb8323e);
  }
}

function drawScarf({ bar, line }: Pen, scarf: Ramp): void {
  bar([-2.8, 12.7], [3, 12.2], 1.4, 1.6, scarf);
  bar([-2.4, 13.6], [2.8, 13.3], 0.8, 0.9, scarf);
  line([-1.6, 12.6], [-0.4, 11.8], 0.4, scarf.deep);
  line([0.6, 12.8], [1.6, 11.6], 0.4, scarf.deep);
  line([-2.4, 13.2], [3, 12.9], 0.35, scarf.dark);
}

function drawPack({ bar, line, mark }: Pen): void {
  bar([-5.6, 9], [-5.4, 3.8], 2.5, 2.7, LEATHER);
  bar([-6.6, 4.4], [-5.8, 3.4], 1.5, 1.5, LEATHER);
  line([-7.6, 7.4], [-3.4, 7.8], 0.5, LEATHER.deep);
  line([-6.4, 8.8], [-6.2, 5.4], 0.55, LEATHER.deep);
  mark([-6.2, 6.4], 0.9, GOLD);
  // Bedroll with straps, and a water bottle below.
  bar([-7.4, 12], [-3.6, 12.4], 1.55, 1.55, WOOL);
  line([-6.6, 13.4], [-6.4, 10.6], 0.6, 0xb8323e);
  line([-4.6, 13.7], [-4.4, 10.8], 0.6, 0xb8323e);
  mark([-7.8, 12], 1, WOOL.dark);
  mark([-7.8, 12], 0.4, WOOL.deep);
  bar([-5.7, 1.4], [-5.4, -0.2], 1.35, 1.25, STEEL);
  line([-5.8, 2.6], [-5.6, 2.9], 0.9, LEATHER.dark);
}

function drawTorso({ bar, line, mark }: Pen, { uniform, mask, isPrisoner }: Costume): void {
  bar([-0.5, 2.4], [0, 9], 4.1, 4.8, uniform);
  if (mask === "visor") {
    // A breastplate with a ridge, rivets and overlapping plates.
    bar([0.6, 6.4], [0.6, 8.8], 4.2, 4.2, STEEL);
    line([2.4, 11.4], [2.8, 3.4], 0.45, STEEL.shine);
    for (const up of [2.2, 3.4, 4.6]) line([-3.8, up], [4, up - 0.2], 0.4, STEEL.deep);
    for (const spot of [[-1.6, 10], [-2.2, 6.6], [3.8, 6.4]] as const) mark(spot, 0.7, GOLD);
  } else {
    // Collar, front seam, buttons, a chest pocket and folds.
    line([1.4, 11.8], [3.4, 9.4], 0.9, uniform.light);
    line([3.4, 11], [2.7, 2.4], 0.4, uniform.deep);
    for (const up of [3.6, 5.6, 7.6, 9.4]) mark([3.6, up], 0.75, mask ? STEEL.shine : GOLD);
    line([-0.8, 8.4], [1.9, 8.2], 0.45, uniform.deep);
    line([-0.8, 8.4], [-0.6, 6.2], 0.35, uniform.dark);
    line([-0.6, 6.2], [1.8, 6], 0.35, uniform.dark);
    line([1.9, 8.2], [1.8, 6], 0.35, uniform.dark);
    line([-3.4, 5.6], [-1.6, 4.6], 0.4, uniform.dark);
    line([-3, 4], [-1.2, 3.4], 0.4, uniform.dark);
  }
  if (isPrisoner) return line([-3.8, 1.2], [3.8, 1.2], 1, LEATHER.deep);
  // Chest strap with cartridges.
  line([-3.6, 11.4], [3.4, 3.6], 1.6, LEATHER.deep);
  line([-3.5, 11.5], [3.4, 3.8], 1.1, LEATHER.base);
  for (const t of [0.14, 0.28, 0.42, 0.56, 0.7, 0.84]) {
    const spot: Spot = [-3.6 + 7 * t, 11.4 - 7.8 * t];
    line([spot[0] - 0.4, spot[1] - 0.5], [spot[0] + 0.4, spot[1] + 0.5], 0.7, GOLD);
    mark([spot[0] + 0.4, spot[1] + 0.5], 0.5, 0xb87a3a);
  }
  // Belt, buckle and pouches with flaps.
  bar([-3.8, 1.2], [3.8, 1.2], 0.95, 0.95, LEATHER);
  for (const forward of [-2.2, 0.8]) {
    bar([forward, 0.7], [forward + 0.5, 0], 1.3, 1.2, LEATHER);
    line([forward - 1, 0.6], [forward + 1.5, 0.6], 0.4, LEATHER.deep);
    mark([forward + 0.3, 0.1], 0.6, GOLD);
  }
  line([3.4, 0.5], [3.4, 2], 1.5, GOLD);
  line([3.4, 0.9], [3.4, 1.6], 0.6, LEATHER.deep);
}

function drawHead(pen: Pen, costume: Costume): void {
  const { bar, line, mark } = pen;
  const { headgear, skin, hair, mask } = costume;
  const hairColors = ramp(hair);
  bar([0, 12], [0.6, 14.6], 1.9, 1.9, inShadow(skin));
  if (headgear === "knight") return drawKnightHelmet(pen, costume);

  // Skull, jaw, nose and ear.
  bar([1.6, 15.8], [4, 15.1], 2.3, 1.75, skin);
  bar([0.6, 18.6], [1.7, 17.3], 4.5, 4.1, skin);
  line([2.6, 15.6], [4.2, 15.2], 2.6, skin.base);
  bar([5.3, 17.6], [5.8, 16.9], 0.5, 0.7, skin, skin.dark);
  line([5.1, 17.9], [5.4, 17.3], 0.9, skin.light);
  // Hair at the back and a sideburn.
  bar([-2.4, 19.2], [-2.5, 15.8], 2.3, 1.5, hairColors);
  bar([-0.9, 19.4], [-0.6, 17], 1.1, 0.6, hairColors);
  for (const [forward, up] of [[-3.6, 18.4], [-2.6, 17.8], [-3.2, 16.6], [-1.9, 16.4]] as const) {
    line([forward, up + 0.9], [forward - 0.3, up - 0.7], 0.35, hairColors.light);
  }
  bar([-0.1, 17.2], [0, 16.7], 1, 0.75, skin, skin.dark);
  line([0.1, 17.3], [0, 16.7], 0.45, skin.deep);
  // Eye: white, iris, pupil and a glint, under a lid and brow.
  line([3.5, 17.9], [4.7, 17.9], 1.7, 0xffffff);
  mark([4.4, 17.8], 1.35, 0x3f6f9a);
  mark([4.5, 17.8], 0.85, INK);
  mark([4.8, 18.2], 0.4, 0xffffff);
  line([2.9, 18.8], [5.2, 18.8], 0.45, skin.deep);
  line([2.7, 19.7], [5.3, 19.9], 0.75, hairColors.dark);
  // Cheek, mouth and chin.
  mark([2.6, 16.2], 1.5, mix(skin.base, 0xd8574a, 0.28));
  line([4.1, 14.6], [5.5, 14.8], 0.45, mix(skin.deep, 0x7a2030, 0.4));
  line([4.6, 14], [5.2, 14.1], 0.35, skin.dark);

  drawHat(pen, costume);
  if (mask) drawMask(pen, mask, costume.scarf);
}

function drawKnightHelmet({ bar, line, mark }: Pen, { hat, scarf }: Costume): void {
  // A plume, the helmet, and a visor with an eye slit and breathing holes.
  for (const [i, reach] of [[0, -7], [1, -6.2], [2, -5]] as const) {
    bar([-0.6, 23.4 + i * 0.5], [reach, 22 + i * 1.6], 1.2, 0.5, scarf);
  }
  bar([0.4, 19.2], [1.2, 16.4], 4.7, 4.2, hat);
  bar([2.6, 18.4], [4, 15.6], 3, 2, hat);
  line([1, 24], [0.6, 14], 0.5, hat.deep);
  line([1.6, 23.8], [1.2, 20], 0.4, hat.shine);
  line([2, 18.5], [6.3, 18.3], 1.1, INK);
  line([4, 18.4], [5, 18.4], 0.8, 0xff7a4a);
  mark([4.8, 18.5], 0.4, 0xfff0c0);
  for (const [forward, up] of [[3, 16.4], [4.2, 16.3], [3.2, 15.2], [4.4, 15.1]] as const) mark([forward, up], 0.6, INK);
  mark([0.7, 18.4], 1.2, GOLD);
  line([-3.6, 14.4], [4.6, 13.6], 0.9, hat.dark);
}

function drawHat({ bar, line, mark }: Pen, { headgear, hat, hair }: Costume): void {
  if (headgear === "none") {
    const tousled = ramp(hair);
    bar([-1.8, 21.2], [2.6, 21.4], 2, 1.6, tousled);
    for (const forward of [-2.4, -0.4, 1.6]) line([forward, 22.6], [forward + 1.2, 21], 0.4, tousled.light);
    return;
  }
  if (headgear === "beret") {
    bar([-4.2, 21.3], [3, 22.7], 2.7, 2, hat);
    line([-6, 21.4], [-4.6, 19.8], 0.5, hat.deep);
    line([-3.6, 23.6], [1.6, 24.2], 0.6, hat.light);
    line([-2.8, 21.6], [0.4, 22.2], 0.4, hat.dark);
    bar([-3.8, 20.3], [4.9, 20.9], 0.65, 0.65, LEATHER);
    mark([-1, 25], 0.8, hat.dark);
    mark([3.2, 22.6], 2, hat.deep);
    mark([3.2, 22.6], 1.5, GOLD);
    mark([3.2, 22.6], 0.6, 0xb8323e);
  } else if (headgear === "helmet") {
    bar([-1.1, 22], [2.2, 22], 4.2, 4, hat);
    bar([-5, 20.4], [6.4, 20.6], 0.75, 0.75, hat);
    // Netting with a few leaves, and a chin strap.
    for (let i = -4; i <= 4; i += 2) {
      line([i - 0.4, 21.4], [i * 0.7 + 1.2, 25.4 - Math.abs(i) * 0.35], 0.3, hat.deep);
    }
    for (const up of [22.6, 24.2]) line([-4.4, up], [5.4, up], 0.3, hat.deep);
    for (const [forward, up] of [[-2.6, 24.4], [3, 23.4], [0.4, 25.8]] as const) {
      bar([forward, up], [forward + 1.2, up + 0.7], 0.6, 0.3, ramp(0x7f9a52));
    }
    line([-1.8, 20], [0.8, 14.4], 0.6, LEATHER.dark);
    line([0.8, 14.4], [3.6, 13.6], 0.6, LEATHER.dark);
  } else if (headgear === "cap") {
    bar([-0.4, 26.6], [0.2, 26.8], 1.6, 1.6, WOOL);
    for (const [forward, up] of [[-1.2, 27], [0, 28], [0.8, 26.4], [-0.4, 26]] as const) mark([forward, up], 0.5, WOOL.dark);
    bar([-1.3, 22.4], [2.2, 22.4], 3.5, 3.4, hat);
    // Knitted zigzag.
    for (let i = -4; i < 5; i += 1.5) {
      line([i, 22.4], [i + 0.75, 23.5], 0.5, 0xb8323e);
      line([i + 0.75, 23.5], [i + 1.5, 22.4], 0.5, 0xb8323e);
    }
    bar([-4, 20.6], [5, 20.8], 1.15, 1.15, WOOL);
    for (let i = -4.4; i <= 5.6; i += 0.9) line([i, 19.9], [i, 21.5], 0.3, WOOL.dark);
  } else {
    // The Legion's crested helmet.
    bar([-4, 25.4], [2.4, 26.6], 1.25, 0.8, ramp(0xb8323e));
    for (let i = -4; i < 2; i += 1.3) line([i, 25.2], [i + 0.3, 27], 0.35, 0x7a1f34);
    bar([-1.1, 22.2], [2.2, 22.2], 4, 3.9, hat);
    bar([-4.6, 20.8], [-3.6, 18.4], 1.2, 0.9, hat);
    bar([-4.8, 20.4], [5.9, 20.4], 0.75, 0.75, hat);
    line([-4, 21.4], [5.4, 21.4], 0.5, hat.dark);
    for (const forward of [-3, -0.4, 2.2]) mark([forward, 21.5], 0.7, hat.shine);
    line([-2, 24.6], [1.4, 25.2], 0.5, hat.light);
    mark([3.9, 23], 1.9, hat.deep);
    mark([3.9, 23], 1.4, GOLD);
  }
}

function drawMask({ bar, line, mark }: Pen, mask: Mask, scarf: Ramp): void {
  if (mask === "scarf") {
    bar([-2, 15.2], [4.6, 14.9], 2.1, 1.9, scarf);
    for (const [forward, up] of [[-0.6, 16.4], [1.4, 16.2], [3.2, 16]] as const) {
      line([forward, up], [forward + 0.8, up - 2.4], 0.4, scarf.deep);
    }
    line([-2, 16.6], [5.2, 16.2], 0.5, scarf.light);
    return;
  }
  line([-3.6, 18.2], [4, 18.4], 1.2, LEATHER.deep);
  line([-3.6, 18.3], [4, 18.5], 0.7, LEATHER.base);
  if (mask === "gasmask") {
    const rubber = ramp(0x4b4a52);
    bar([3, 16.8], [4.6, 15.4], 2.8, 2.3, rubber);
    line([2, 17.4], [2.6, 14.4], 0.4, rubber.deep);
    bar([6.6, 14.6], [7.8, 13.8], 1.45, 1.45, STEEL);
    for (const step of [-0.7, 0, 0.7]) mark([8.2 + step * 0.4, 13.7 + step], 0.45, INK);
    line([5.4, 13], [2.4, 11.4], 0.9, rubber.dark);
  }
  // Goggles sit flat against the face, with a slim glowing lens.
  bar([3, 18.4], [4.6, 18.5], 1.45, 1.35, STEEL);
  line([3.2, 18.4], [4.8, 18.5], 1.5, INK);
  line([3.4, 18.3], [4.8, 18.4], 1, 0xe2543f);
  line([3.5, 18.7], [4.3, 18.8], 0.4, 0xffe6b0);
}
