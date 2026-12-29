import type * as Phaser from "phaser";
import { MAX_SCREEN_WIDTH, SCREEN_HEIGHT } from "../config";
import { GROUND_Y, type Stage } from "../sim/stage";

type Draw = (ctx: CanvasRenderingContext2D, width: number, height: number) => void;

/** Background layers, back to front. A smaller scroll factor looks farther away. */
const LAYERS: { key: string; scroll: number; draw: Draw }[] = [
  { key: "sky", scroll: 0, draw: drawSky },
  { key: "peaks", scroll: 0.12, draw: drawPeaks },
  { key: "castle-hills", scroll: 0.25, draw: drawCastleHills },
  { key: "pines", scroll: 0.5, draw: drawPines },
];

export function createScenery(scene: Phaser.Scene, stage: Stage): void {
  for (const { key, scroll, draw } of LAYERS) {
    paint(scene, key, Math.ceil(MAX_SCREEN_WIDTH + stage.width * scroll), SCREEN_HEIGHT, draw);
    scene.add.image(0, 0, key).setOrigin(0).setScrollFactor(scroll, 1);
  }
  paint(scene, "ground", stage.width, SCREEN_HEIGHT - GROUND_Y + 4, drawGround);
  scene.add.image(0, GROUND_Y - 4, "ground").setOrigin(0);
  stage.ledges.forEach((ledge, index) => {
    paint(scene, `ledge-${index}`, ledge.width, 20, drawLedge);
    scene.add.image(ledge.x, ledge.y - 4, `ledge-${index}`).setOrigin(0);
  });
}

function paint(scene: Phaser.Scene, key: string, width: number, height: number, draw: Draw): void {
  if (scene.textures.exists(key)) return;
  const texture = scene.textures.createCanvas(key, width, height);
  if (!texture) return;
  draw(texture.context, width, height);
  texture.refresh();
}

/** Repeatable scatter: the same input always gives the same number from 0 to 1. */
function scatter(n: number): number {
  const value = Math.sin(n * 127.1) * 43758.5453;
  return value - Math.floor(value);
}

function drawSky(ctx: CanvasRenderingContext2D, width: number): void {
  const bands = ["#1b1b45", "#2a2560", "#443078", "#6b3f8a", "#9c5291", "#cf6f8c", "#f09a7f", "#f9c58a"];
  bands.forEach((color, i) => {
    ctx.fillStyle = color;
    ctx.fillRect(0, i * 20, width, SCREEN_HEIGHT);
  });
  ctx.fillStyle = "#e8e4ff";
  for (let i = 0; i < 60; i++) {
    ctx.fillRect(Math.floor(scatter(i) * width), Math.floor(scatter(i + 99) * 55), 1, 1);
  }
}

function drawPeaks(ctx: CanvasRenderingContext2D, width: number, height: number): void {
  for (let i = -1; i * 74 < width + 80; i++) {
    const center = i * 74 + Math.floor(scatter(i + 7) * 26);
    const top = 48 + Math.floor(scatter(i + 31) * 40);
    for (let y = top; y < height; y++) {
      const half = Math.floor((y - top) * 0.75);
      const jagged = Math.floor(scatter(y + i * 13) * 3);
      const snow = y - top < 26;
      ctx.fillStyle = snow ? "#e9ecff" : "#6a6aa8";
      ctx.fillRect(center - half - jagged, y, half + jagged, 1);
      ctx.fillStyle = snow ? "#a9aede" : "#4c4c88";
      ctx.fillRect(center, y, half + jagged, 1);
    }
    for (let x = -18; x < 18; x += 3) {
      ctx.fillStyle = x < 0 ? "#e9ecff" : "#a9aede";
      ctx.fillRect(center + x, top + 26, 3, Math.floor(scatter(x + i * 41) * 9));
    }
  }
}

function drawCastleHills(ctx: CanvasRenderingContext2D, width: number, height: number): void {
  const surface = (x: number) => Math.floor(146 - 12 * Math.sin(x / 47) - 7 * Math.sin(x / 19));
  drawCastle(ctx, width - 330, surface(width - 283) + 6);
  for (let x = 0; x < width; x++) {
    ctx.fillStyle = "#c3c8ee";
    ctx.fillRect(x, surface(x), 1, 4);
    ctx.fillStyle = "#3b3b74";
    ctx.fillRect(x, surface(x) + 4, 1, height);
  }
}

/** The castle the stage leads to. It slides into view as the hero travels. */
function drawCastle(ctx: CanvasRenderingContext2D, x: number, base: number): void {
  const towers = [[0, 46, 14], [22, 62, 16], [50, 40, 24], [80, 54, 14]] as const;
  ctx.fillStyle = "#2c2a5c";
  ctx.fillRect(x, base - 28, 94, 50);
  for (const [offset, tall, wide] of towers) {
    const left = x + offset;
    ctx.fillStyle = "#2c2a5c";
    ctx.fillRect(left, base - tall, wide, tall + 20);
    ctx.fillStyle = "#7c3050";
    const roof = wide / 2 + 2;
    for (let row = 0; row < roof; row++) {
      ctx.fillRect(left + wide / 2 - row - 1, base - tall - roof + row, row * 2 + 2, 1);
    }
    ctx.fillStyle = "#ffd978";
    ctx.fillRect(left + wide / 2 - 1, base - tall + 9, 2, 4);
  }
}

function drawPines(ctx: CanvasRenderingContext2D, width: number, height: number): void {
  for (let i = 0; i * 19 < width; i++) {
    const center = i * 19 + Math.floor(scatter(i + 3) * 12);
    const tall = 34 + Math.floor(scatter(i + 57) * 32);
    for (let y = 0; y < tall; y++) {
      const half = Math.floor(((y % 11) + 2) * 0.5 + (y / tall) * 7);
      ctx.fillStyle = y % 11 < 3 ? "#a7b8dd" : "#1f3352";
      ctx.fillRect(center - half, GROUND_Y - tall + y, half * 2 + 1, 1);
    }
  }
  ctx.fillStyle = "#1f3352";
  ctx.fillRect(0, GROUND_Y - 6, width, height);
}

function drawGround(ctx: CanvasRenderingContext2D, width: number, height: number): void {
  ctx.fillStyle = "#57476b";
  ctx.fillRect(0, 6, width, height);
  for (let i = 0; i < width / 9; i++) {
    ctx.fillStyle = i % 2 ? "#43365a" : "#705c82";
    ctx.fillRect(Math.floor(scatter(i) * width), 14 + Math.floor(scatter(i + 500) * 26), 7, 3);
  }
  drawSnow(ctx, width);
}

function drawLedge(ctx: CanvasRenderingContext2D, width: number): void {
  for (let y = 4; y < 20; y++) {
    const inset = Math.floor((y - 4) * 0.7 + scatter(y) * 2);
    ctx.fillStyle = y % 6 === 0 ? "#43365a" : "#705c82";
    ctx.fillRect(inset, y, width - inset * 2, 1);
  }
  drawSnow(ctx, width);
}

/** Snow covers the top edge. Feet rest four pixels below the top of the texture. */
function drawSnow(ctx: CanvasRenderingContext2D, width: number): void {
  for (let x = 0; x < width; x++) {
    const depth = 7 + Math.floor(2 * Math.sin(x / 5) + scatter(Math.floor(x / 3)) * 2);
    ctx.fillStyle = "#b4bfe6";
    ctx.fillRect(x, 3, 1, depth);
    ctx.fillStyle = "#f4f6ff";
    ctx.fillRect(x, 3, 1, depth - 3);
  }
}
