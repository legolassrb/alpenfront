import type * as Phaser from "phaser";

/** Every character is drawn from these parts, facing right. Each letter is a color from a palette. */
const BERET = ["....HHHHHH......", "..HHHHHHHHH.....", "..HHHHHHHH......"];
const HELMET = ["....HHHHHH......", "...HHHHHHHH.....", "...HHHHHHHHH...."];
const FACE = ["....SSSSSS......", "....SSSESE......", "....SSSSSSS.....", ".....SSSSS......", "....KKKKKK......"];
const TORSO = [
  "...UUUUUUUK.....",
  "..DUUUUUUUU.....",
  "..DUUUUUUUU.....",
  "..DUUUUUUUSS....",
  "..DUUUUUUU......",
  "...DUUUUUU......",
  "...BBBBBBB......",
  "...DUUUUUU......",
];
const CROUCHED_TORSO = TORSO.slice(0, 5);
const LEGS = {
  stand: [
    "...UUUDUUU......",
    "...UUUDUUU......",
    "...UUU.UUU......",
    "...DUU.DUU......",
    "...DUU.DUU......",
    "...DUU.DUU......",
    "...BBB.BBB......",
    "...BBB.BBB......",
    "...BBBBBBBB.....",
  ],
  run1: [
    "...UUUDUUU......",
    "...UUUDUUUU.....",
    "..UUU...UUUU....",
    ".DUU.....DUU....",
    "DUU......DUU....",
    "BBU.......DUU...",
    "BB........BBB...",
    "B.........BBB...",
    "..........BBBB..",
  ],
  run2: [
    "...UUUDUUU......",
    "...UUUDUUU......",
    "....UUUUUU......",
    "....DUUUUU......",
    "...DUUDUU.......",
    "..BBU.DUU.......",
    "..BB..DUU.......",
    "......BBB.......",
    "......BBBB......",
  ],
  jump: [
    "...UUUDUUUU.....",
    "...UUUDUUUUU....",
    "..DUUU..DUUU....",
    "..DUU...DUU.....",
    ".DUU....BBB.....",
    ".BBB....BBBB....",
    ".BB.............",
    "................",
    "................",
  ],
  crouch: ["..UUUUUUUUU.....", ".DUUUU..UUUU....", ".BBBB....BBBB..."],
};

export type Pose = keyof typeof LEGS;
type Palette = Record<string, string>;

const WIDTH = 16;
const OUTLINE = "#14142b";

const HERO: Palette = {
  H: "#c8323c", S: "#f0b48c", E: "#2a1a24", K: "#f2d24b", U: "#3f7fbf", D: "#28527f", B: "#5b3a29",
};
const RIFLEMAN: Palette = {
  H: "#59636b", S: "#e0a080", E: "#2a1a24", K: "#8c2f39", U: "#8a8f6a", D: "#5d6349", B: "#2f2b33",
};
const RIFLE: Palette = { M: "#aab4c4", W: "#8a5a35" };

export function createCharacterTextures(textures: Phaser.Textures.TextureManager): void {
  for (const pose of Object.keys(LEGS) as Pose[]) {
    const body = [...FACE, ...(pose === "crouch" ? CROUCHED_TORSO : TORSO), ...LEGS[pose]];
    drawGrid(textures, `hero-${pose}`, [...BERET, ...body], HERO);
    drawGrid(textures, `rifleman-${pose}`, [...HELMET, ...body], RIFLEMAN);
  }
  drawGrid(textures, "rifle", ["......MMM.......", "WWWMMMMMMMMMMMMM", "WW.WWMM........."], RIFLE);
}

/** Draws a grid with a one-pixel dark outline, so characters stand out from any background. */
function drawGrid(textures: Phaser.Textures.TextureManager, key: string, rows: string[], palette: Palette): void {
  const texture = textures.createCanvas(key, WIDTH + 2, rows.length + 2);
  if (!texture) return;
  const ctx = texture.context;
  const eachPixel = (draw: (x: number, y: number, color: string) => void) =>
    rows.forEach((row, y) =>
      [...row].forEach((letter, x) => {
        const color = palette[letter];
        if (color) draw(x + 1, y + 1, color);
      }),
    );
  ctx.fillStyle = OUTLINE;
  eachPixel((x, y) => {
    ctx.fillRect(x - 1, y, 3, 1);
    ctx.fillRect(x, y - 1, 1, 3);
  });
  eachPixel((x, y, color) => {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, 1, 1);
  });
  texture.refresh();
}
