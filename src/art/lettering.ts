import type * as Phaser from "phaser";
import { ZOOM } from "../config";

/** A 3x5 pixel font. Each digit is one row of a letter, read as three bits. */
const GLYPHS: Record<string, string> = {
  A: "25755", B: "65656", C: "34443", D: "65556", E: "74647", F: "74644", G: "34553", H: "55755",
  I: "72227", J: "11152", K: "55655", L: "44447", M: "55555", N: "55555", O: "25552", P: "65644",
  Q: "25563", R: "65655", S: "34216", T: "72222", U: "55557", V: "55552", W: "55555", X: "55255",
  Y: "55222", Z: "71247",
  0: "75557", 1: "26227", 2: "71747", 3: "71317", 4: "55711", 5: "74717", 6: "74757", 7: "71122",
  8: "75757", 9: "75717", "-": "00700", ":": "02020", ".": "00002", "!": "22202", "?": "71302", "%": "51245",
  ">": "42124", "<": "12421", "/": "11244", "_": "00007", "'": "22000", "+": "02720", ",": "00024",
};

/** Whether every letter can be drawn. */
export function canDraw(text: string): boolean {
  return [...text.toUpperCase()].every((letter) => letter === " " || letter in GLYPHS);
}

export function textWidth(text: string, scale = 1): number {
  return (text.length * 4 - 1) * scale;
}

/** Slanted strokes between the uprights of letters that three cells cannot show, as column and row corners. */
const DIAGONALS: Record<string, (readonly [number, number])[]> = {
  M: [[1, 0.2], [1.5, 1.3], [2, 0.2], [2, 2], [1.5, 3.2], [1, 2]],
  W: [[1, 4.8], [1.5, 3.7], [2, 4.8], [2, 3], [1.5, 1.8], [1, 3]],
  N: [[1, 0.2], [2, 2.6], [2, 4.6], [1, 2.2]],
};

/** Adds a shape made of cells to the current path, with steps along diagonals smoothed into slopes of up to a cell. */
function traceCells(
  ctx: CanvasRenderingContext2D,
  isFilled: (column: number, row: number) => boolean,
  columns: number,
  rows: number,
  x: number,
  y: number,
  size: number,
  slope = 1,
): void {
  const at = (column: number, row: number) => [x + column * size, y + row * size] as const;
  const triangle = (...corners: (readonly [number, number])[]) => {
    corners.forEach(([left, top], i) => (i ? ctx.lineTo(left, top) : ctx.moveTo(left, top)));
    ctx.closePath();
  };
  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) {
      if (isFilled(column, row)) {
        const [left, top] = at(column, row);
        ctx.rect(left, top, size, size);
        continue;
      }
      // An empty cell between two diagonal neighbors is half filled, unless its outer corner is taken.
      for (const [side, below] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) {
        const joins = isFilled(column + side, row) && isFilled(column, row + below);
        if (!joins || isFilled(column + side, row + below)) continue;
        const cornerX = column + (side > 0 ? 1 : 0);
        const cornerY = row + (below > 0 ? 1 : 0);
        triangle(at(cornerX, cornerY), at(cornerX - side * slope, cornerY), at(cornerX, cornerY - below * slope));
      }
    }
  }
}

/** Draws capital letters, digits and basic punctuation with a small shadow. */
export function drawText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  color: string,
  scale = 1,
  shadow = "#0b0b1e",
): void {
  for (const [offset, fill] of [[scale * 0.75, shadow], [0, color]] as const) {
    ctx.fillStyle = fill;
    ctx.beginPath();
    [...text.toUpperCase()].forEach((letter, index) => {
      const rows = [...(GLYPHS[letter] ?? "")].map(Number);
      const isFilled = (column: number, row: number) =>
        column >= 0 && column < 3 && ((rows[row] ?? 0) & (4 >> column)) !== 0;
      const left = x + index * 4 * scale + offset;
      const top = y + offset;
      traceCells(ctx, isFilled, 3, rows.length, left, top, scale, 0.5);
      (DIAGONALS[letter] ?? []).forEach(([column, row], i) => {
        if (i === 0) ctx.moveTo(left + column * scale, top + row * scale);
        else ctx.lineTo(left + column * scale, top + row * scale);
      });
    });
    ctx.fill();
  }
}

/** The game's name in large letters, where # is a filled pixel. */
const LOGO: Record<string, string[]> = {
  A: ["..###..", ".#####.", "###.###", "##...##", "##...##", "#######", "#######", "##...##", "##...##"],
  L: ["##.....", "##.....", "##.....", "##.....", "##.....", "##.....", "##.....", "#######", "#######"],
  P: ["######.", "#######", "##...##", "##...##", "#######", "######.", "##.....", "##.....", "##....."],
  E: ["#######", "#######", "##.....", "#####..", "#####..", "##.....", "##.....", "#######", "#######"],
  N: ["##...##", "###..##", "####.##", "#######", "##.####", "##..###", "##...##", "##...##", "##...##"],
  F: ["#######", "#######", "##.....", "#####..", "#####..", "##.....", "##.....", "##.....", "##....."],
  R: ["######.", "#######", "##...##", "##...##", "#######", "######.", "##.##..", "##..##.", "##...##"],
  O: [".#####.", "#######", "##...##", "##...##", "##...##", "##...##", "##...##", "#######", ".#####."],
  T: ["#######", "#######", "..###..", "..###..", "..###..", "..###..", "..###..", "..###..", "..###.."],
};
export const LOGO_TEXT = "ALPENFRONT";
const LOGO_SCALE = 3;
const LOGO_COLORS = ["#fff6d2", "#ffe9a0", "#ffd36a", "#ffb84f", "#f9943f", "#ec6f3d", "#d84f42", "#b93a4c", "#962c50"];
/** From the start of one letter to the next. */
export const LOGO_ADVANCE = 8 * LOGO_SCALE;
export const LOGO_WIDTH = LOGO_TEXT.length * LOGO_ADVANCE - LOGO_SCALE;
/** Room around each letter for its edge, shadow and snow. */
const LOGO_MARGIN = 5;
const LETTER_SIZE = { width: 7 * LOGO_SCALE + LOGO_MARGIN * 2, height: 9 * LOGO_SCALE + LOGO_MARGIN * 2 };

/** Draws one letter of the logo: sunset colors, a dark edge, a drop shadow and snow on top. */
export function addLogoLetter(scene: Phaser.Scene, letter: string): Phaser.GameObjects.Image {
  const key = `logo-${letter}`;
  if (!scene.textures.exists(key)) {
    const { width, height } = LETTER_SIZE;
    const texture = scene.textures.createCanvas(key, width * ZOOM, height * ZOOM)!;
    const ctx = texture.context;
    ctx.scale(ZOOM, ZOOM);
    paintLogoLetter(ctx, LOGO[letter] ?? []);
    texture.refresh();
  }
  return scene.add.image(0, 0, key).setScale(1 / ZOOM);
}

function paintLogoLetter(ctx: CanvasRenderingContext2D, rows: string[]): void {
  const isFilled = (column: number, row: number) => rows[row]?.[column] === "#";
  const trace = (left: number, top: number) => {
    ctx.beginPath();
    traceCells(ctx, isFilled, 7, 9, LOGO_MARGIN + left, LOGO_MARGIN + top, LOGO_SCALE);
  };
  ctx.lineJoin = "round";
  for (const [color, drop, edge] of [["#3a1238", 2.5, 2.5], ["#14122b", 0, 2.5]] as const) {
    ctx.fillStyle = ctx.strokeStyle = color;
    ctx.lineWidth = edge;
    trace(drop * 0.4, drop);
    ctx.stroke();
    ctx.fill();
  }
  const sunset = ctx.createLinearGradient(0, LOGO_MARGIN, 0, LOGO_MARGIN + 9 * LOGO_SCALE);
  LOGO_COLORS.forEach((color, i) => sunset.addColorStop(i / (LOGO_COLORS.length - 1), color));
  ctx.fillStyle = sunset;
  trace(0, 0);
  ctx.fill();
  // Snow lies on the upper edges, in soft heaps.
  ctx.fillStyle = "#ffffff";
  for (let row = 0; row < 2; row++) {
    for (let column = 0; column < 7; column++) {
      if (!isFilled(column, row) || isFilled(column, row - 1)) continue;
      const x = LOGO_MARGIN + (column + 0.5) * LOGO_SCALE;
      const y = LOGO_MARGIN + row * LOGO_SCALE;
      ctx.beginPath();
      ctx.ellipse(x, y, LOGO_SCALE * 0.72, 1.2 + (column % 3) * 0.4, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

/** Splits text into lines that fit a width. */
export function wrap(text: string, width: number, scale: number): string[] {
  const lines: string[] = [];
  for (const word of text.split(" ")) {
    const longer = lines.length > 0 ? `${lines.at(-1)} ${word}` : word;
    if (lines.length > 0 && textWidth(longer, scale) <= width) lines[lines.length - 1] = longer;
    else lines.push(word);
  }
  return lines;
}
