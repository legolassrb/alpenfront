import type * as Phaser from "phaser";
import { CHARACTER_DETAIL } from "../config";
import type { Look } from "../profile/look";
import type { GunId } from "../sim/guns";
import { GROUND_Y } from "../sim/stage";
import { drawBanner, drawThroneRoom } from "./castleScenery";
import { createHeroTextures, createSoldierTextures, FRAME_FEET, hipOffset, type UpperName } from "./characters";
import { createCommanderTextures } from "./CommanderView";
import { createGunTexture } from "./gunArt";
import { drawText, textWidth } from "./lettering";
import { Pixels } from "./pixels";
import { drawCabin, drawCastle, drawLantern, drawValley, drawWilderness } from "./scenery";

export type StoryId = "intro" | "victory" | "defeat";

/** Who the comic is about. */
export interface Lead {
  look: Look;
  name: string;
  gun: GunId;
}

export interface ComicPanel {
  /** Told in a box in the corner. {name} becomes the hero's name. */
  caption?: string;
  /** Said in a bubble, whose tail points to a place given as shares of the panel's size. */
  speech?: { text: string; from: readonly [number, number] };
  paint: (shot: Shot, lead: Lead) => void;
}

/** Three panels: a wide one across the page, and two that share the other row. */
export interface ComicPage {
  wide: "top" | "bottom";
  panels: readonly [ComicPanel, ComicPanel, ComicPanel];
}

const INK = "#14122b";
const PAPER = "#f8efd6";
const LETTER_SIZE = 1.25;
const LINE_HEIGHT = 8.5;
const COMMANDER_FEET = 90 / 96;

/** One panel seen through a camera. Everything is placed in the same units as in the game. */
export class Shot {
  /** The left edge is always 0, and this is the right edge. */
  readonly right: number;
  private top = 0;

  constructor(
    private readonly ctx: CanvasRenderingContext2D,
    private readonly textures: Phaser.Textures.TextureManager,
    readonly panelWidth: number,
    readonly panelHeight: number,
    tall: number,
    bottom: number,
  ) {
    this.right = (tall * panelWidth) / panelHeight;
    this.top = bottom - tall;
    ctx.scale(panelHeight / tall, panelHeight / tall);
    ctx.translate(0, -this.top);
  }

  /** Paints a background as wide as the view, or wider to choose which part of it shows. */
  backdrop(draw: (pixels: Pixels) => void, left = 0, width = this.right + 2): void {
    this.picture(draw, left, 0, width, 230);
  }

  picture(draw: (pixels: Pixels) => void, x: number, y: number, width: number, height: number): void {
    const pixels = new Pixels(width, height);
    draw(pixels);
    this.ctx.drawImage(pixels.toCanvas(), x, y, Math.ceil(width), Math.ceil(height));
  }

  /** Colors everything painted so far, for dusk, night or danger. */
  light(color: string, how: GlobalCompositeOperation = "multiply"): void {
    this.ctx.save();
    this.ctx.globalCompositeOperation = how;
    this.ctx.fillStyle = color;
    this.ctx.fillRect(0, this.top, this.right, 400);
    this.ctx.restore();
  }

  glow(x: number, y: number, radius: number, color: string): void {
    const shine = this.ctx.createRadialGradient(x, y, 0, x, y, radius);
    shine.addColorStop(0, color);
    shine.addColorStop(1, "rgba(255, 160, 60, 0)");
    this.ctx.fillStyle = shine;
    this.ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  }

  /** The jagged star of a comic explosion. */
  bang(x: number, y: number, radius: number): void {
    for (const [size, color] of [[1.12, INK], [1, "#e2543f"], [0.74, "#ffb84f"], [0.42, "#fff6d2"]] as const) {
      this.ctx.beginPath();
      for (let i = 0; i < 22; i++) {
        const reach = radius * size * (i % 2 ? 0.62 : 1 + ((i * 7) % 5) * 0.07);
        const angle = (i / 22) * Math.PI * 2 + x;
        this.ctx.lineTo(x + Math.cos(angle) * reach, y + Math.sin(angle) * reach);
      }
      this.ctx.closePath();
      this.ctx.fillStyle = color;
      this.ctx.fill();
    }
  }

  figure(costume: string, legs: string, upper: UpperName, x: number, facing: 1 | -1, tail?: string): void {
    const feet = GROUND_Y;
    this.sprite(`${costume}-${legs}`, x, feet, facing, FRAME_FEET);
    this.sprite(`${costume}-${upper}`, x, feet + hipOffset(legs), facing, FRAME_FEET);
    if (tail) this.sprite(`${costume}-tail-${tail}`, x, feet + hipOffset(legs), facing, FRAME_FEET);
  }

  hero({ look, gun }: Lead, legs: string, upper: UpperName, x: number, tail = "idle2"): void {
    this.figure(createHeroTextures(this.textures, look, gun), legs, upper, x, 1, tail);
  }

  fallenHero({ look, gun }: Lead, frame: number, x: number): void {
    this.sprite(`${createHeroTextures(this.textures, look, gun)}-death${frame}`, x, GROUND_Y, 1, FRAME_FEET);
  }

  soldier(id: number, legs: string, x: number, facing: 1 | -1): void {
    this.figure(createSoldierTextures(this.textures, "rifleman", id), legs, "rest", x, facing);
  }

  commander(pose: "idle" | "aim" | "kneel", x: number, facing: 1 | -1): void {
    createCommanderTextures(this.textures);
    this.sprite(`commander-${pose}`, x, GROUND_Y, facing, COMMANDER_FEET);
  }

  /** The hero's gun, left standing in the snow. */
  plantedGun({ gun }: Lead, x: number): void {
    this.ctx.save();
    this.ctx.translate(x, GROUND_Y - 10);
    this.ctx.rotate(Math.PI / 2 - 0.16);
    this.sprite(createGunTexture(this.textures, gun), 0, 0, 1, 0.5);
    this.ctx.restore();
  }

  /** Draws straight onto the panel, for pictures that aren't made of pixels. */
  sketch(draw: (ctx: CanvasRenderingContext2D) => void): void {
    draw(this.ctx);
  }

  private sprite(key: string, x: number, feet: number, facing: 1 | -1, feetShare: number): void {
    const image = this.textures.get(key).getSourceImage() as HTMLCanvasElement;
    const width = image.width / CHARACTER_DETAIL;
    const height = image.height / CHARACTER_DETAIL;
    this.ctx.save();
    this.ctx.translate(x, feet - height * feetShare);
    this.ctx.scale(facing, 1);
    this.ctx.drawImage(image, -width / 2, 0, width, height);
    this.ctx.restore();
  }
}

const VILLAGE: ComicPanel = {
  caption: "Winter. A quiet valley in the Bavarian Alps.",
  paint: (shot) => {
    shot.backdrop(drawValley);
    for (const x of [0.03, 0.2, 0.74]) shot.picture(drawCabin, shot.right * x, GROUND_Y - 65, 84, 68);
    shot.picture(drawLantern, shot.right * 0.44, GROUND_Y - 45, 16, 48);
  },
};

const INVASION: ComicPanel = {
  caption: "Then the Iron Legion came.",
  paint: (shot) => {
    shot.backdrop(drawValley, -40, shot.right + 50);
    shot.light("#c98a94");
    shot.picture(
      (pixels) => {
        pixels.rect(14, 0, 2, 80, 0x4a3a40);
        drawBanner(pixels, 6, 3, 44);
      },
      shot.right * 0.62,
      GROUND_Y - 78,
      34,
      80,
    );
    for (let i = 0; i < 5; i++) shot.soldier(i, `walk${(i * 5) % 16}`, shot.right * (0.96 - i * 0.215), -1);
  },
};

const THREAT: ComicPanel = {
  speech: { text: "This castle is mine. So is your valley!", from: [0.73, 0.44] },
  paint: (shot) => {
    shot.backdrop(drawThroneRoom, -200, 420);
    shot.commander("aim", shot.right * 0.8, -1);
  },
};

/** The way from the village to the castle, drawn on old paper. */
const MAP: ComicPanel = {
  caption: "The village has one plan...",
  paint: (shot) =>
    shot.sketch((ctx) => {
      const { panelWidth: width, panelHeight: height } = shot;
      ctx.fillStyle = "#e3c890";
      ctx.fillRect(0, 0, width, height);
      ctx.fillStyle = "rgba(120, 80, 40, 0.16)";
      for (let i = 0; i < 14; i++) ctx.fillRect((i * 53) % width, (i * 37) % height, 14 + (i % 4) * 9, 3 + (i % 3) * 3);
      ctx.lineJoin = ctx.lineCap = "round";
      ctx.strokeStyle = "#5a3b2c";
      ctx.lineWidth = 1.2;
      for (const [x, y, size] of [[0.3, 0.5, 13], [0.42, 0.44, 17], [0.55, 0.52, 12], [0.9, 0.86, 12], [0.12, 0.62, 10]] as const) {
        const [left, base] = [x * width, y * height + size / 2];
        ctx.fillStyle = "#f3e2b8";
        ctx.beginPath();
        ctx.moveTo(left - size, base);
        ctx.lineTo(left, base - size * 1.3);
        ctx.lineTo(left + size, base);
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(left, base - size * 1.3);
        ctx.lineTo(left + size * 0.15, base - size * 0.6);
        ctx.lineTo(left + size * 0.4, base - size * 0.2);
        ctx.stroke();
      }
      // The village, the path and the castle.
      ctx.fillStyle = "#8a4a3a";
      for (const x of [0.08, 0.15]) {
        const [left, top] = [x * width, 0.84 * height];
        ctx.fillRect(left, top, 7, 6);
        ctx.beginPath();
        ctx.moveTo(left - 2, top);
        ctx.lineTo(left + 3.5, top - 5);
        ctx.lineTo(left + 9, top);
        ctx.fill();
      }
      ctx.strokeStyle = "#b32f2f";
      ctx.lineWidth = 1.8;
      ctx.setLineDash([3.5, 4]);
      ctx.beginPath();
      ctx.moveTo(0.23 * width, 0.86 * height);
      ctx.bezierCurveTo(0.5 * width, 1.02 * height, 0.5 * width, 0.62 * height, 0.77 * width, 0.62 * height);
      ctx.stroke();
      ctx.setLineDash([]);
      const [left, base] = [0.76 * width, 0.52 * height];
      ctx.fillStyle = "#6a5a78";
      ctx.fillRect(left, base - 12, 24, 12);
      for (const [x, tall] of [[-2, 19], [9, 26], [20, 19]] as const) ctx.fillRect(left + x, base - tall, 7, tall);
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(left + 5, base + 5);
      ctx.lineTo(left + 15, base + 14);
      ctx.moveTo(left + 15, base + 5);
      ctx.lineTo(left + 5, base + 14);
      ctx.stroke();
    }),
};

const VOLUNTEER: ComicPanel = {
  speech: { text: "I'll take the mountain path.", from: [0.73, 0.43] },
  paint: (shot, lead) => {
    shot.backdrop(drawValley);
    shot.hero(lead, "stand", "forward", shot.right * 0.74);
  },
};

const DEPARTURE: ComicPanel = {
  caption: "Six battles. One commander. No way back.",
  paint: (shot, lead) => {
    shot.backdrop((pixels) => drawValley(pixels, false));
    shot.picture((pixels) => drawCastle(pixels, 12, 118, 1.35), shot.right * 0.6, 56, 150, 132);
    shot.light("#7078c4");
    shot.glow(shot.right * 0.6 + 72, 150, 50, "rgba(255, 170, 80, 0.45)");
    shot.hero(lead, "run4", "run", shot.right * 0.2, "run3");
  },
};

const BREAKDOWN: ComicPanel = {
  speech: { text: "Impossible! My armor...", from: [0.56, 0.44] },
  paint: (shot) => {
    shot.backdrop(drawThroneRoom, -200, 420);
    shot.bang(shot.right * 0.8, 142, 25);
    shot.commander("kneel", shot.right * 0.62, -1);
    shot.bang(shot.right * 0.5, 172, 11);
    shot.bang(shot.right * 0.84, 178, 13);
  },
};

const TRIUMPH: ComicPanel = {
  caption: "{name} has freed the valley!",
  paint: (shot, lead) => {
    shot.backdrop(drawValley, -30, shot.right + 40);
    shot.light("rgba(255, 170, 70, 0.4)", "soft-light");
    shot.hero(lead, "stand", "up", shot.right * 0.5, "run1");
  },
};

const NEXT_CASTLE: ComicPanel = {
  caption: "But beyond the pass, a bigger castle waits...",
  paint: (shot, lead) => {
    shot.backdrop(drawWilderness);
    shot.picture((pixels) => drawCastle(pixels, 14, 150, 1.8), shot.right * 0.56, 40, 200, 170);
    shot.light("#a05a86");
    shot.backdrop((pixels) => {
      for (let x = 0; x < pixels.width; x += 0.5) {
        const top = GROUND_Y - 2 + Math.max(0, x - shot.right * 0.34) * 0.7;
        pixels.rect(x, top, 0.5, 4, 0xe6ebff);
        pixels.rect(x, top + 4, 0.5, 60, 0x3a3564);
      }
    });
    shot.hero(lead, "stand", "rest", shot.right * 0.2, "run5");
  },
};

const LAST_STAND: ComicPanel = {
  caption: "{name} fought to the last...",
  paint: (shot, lead) => {
    shot.backdrop(drawValley, -30, shot.right + 40);
    shot.light("#b0606e");
    shot.bang(shot.right * 0.72, 164, 21);
    shot.fallenHero(lead, 4, shot.right * 0.42);
  },
};

const LAUGHTER: ComicPanel = {
  speech: { text: "Ha ha! Was that everything?", from: [0.73, 0.44] },
  paint: (shot) => {
    shot.backdrop(drawThroneRoom, -200, 420);
    shot.light("#d08a9a");
    shot.commander("idle", shot.right * 0.8, -1);
  },
};

const HOPE: ComicPanel = {
  caption: "But the valley has not given up. Try again!",
  paint: (shot, lead) => {
    shot.backdrop(drawValley);
    for (const x of [0.62, 0.8]) shot.picture(drawCabin, shot.right * x, GROUND_Y - 65, 84, 68);
    shot.picture(drawLantern, shot.right * 0.34, GROUND_Y - 45, 16, 48);
    shot.plantedGun(lead, shot.right * 0.26);
    shot.light("#7a80c8");
    shot.glow(shot.right * 0.34 + 11, GROUND_Y - 32, 44, "rgba(255, 190, 90, 0.75)");
    for (const x of [0.62, 0.8]) shot.glow(shot.right * x + 54, GROUND_Y - 17, 30, "rgba(255, 180, 80, 0.6)");
  },
};

/** How much of the world each panel shows: its height in units and its lower edge. */
const VIEWS = new Map<ComicPanel, readonly [tall: number, bottom: number]>([
  [VILLAGE, [165, 214]],
  [INVASION, [92, 199]],
  [THREAT, [84, 174]],
  [VOLUNTEER, [72, 194]],
  [DEPARTURE, [142, 206]],
  [BREAKDOWN, [108, 200]],
  [TRIUMPH, [92, 197]],
  [NEXT_CASTLE, [160, 214]],
  [LAST_STAND, [84, 200]],
  [LAUGHTER, [84, 174]],
  [HOPE, [104, 200]],
]);

export const COMICS: Record<StoryId, readonly ComicPage[]> = {
  intro: [
    { wide: "top", panels: [VILLAGE, INVASION, THREAT] },
    { wide: "bottom", panels: [MAP, VOLUNTEER, DEPARTURE] },
  ],
  victory: [{ wide: "bottom", panels: [BREAKDOWN, TRIUMPH, NEXT_CASTLE] }],
  defeat: [{ wide: "bottom", panels: [LAST_STAND, LAUGHTER, HOPE] }],
};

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

/** Paints a panel with its frame and words onto a canvas that is already scaled to units. */
export function paintPanel(
  ctx: CanvasRenderingContext2D,
  textures: Phaser.Textures.TextureManager,
  panel: ComicPanel,
  lead: Lead,
  width: number,
  height: number,
): void {
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, width, height);
  ctx.clip();
  ctx.imageSmoothingEnabled = false;
  ctx.save();
  const [tall, bottom] = VIEWS.get(panel) ?? [height, height];
  panel.paint(new Shot(ctx, textures, width, height, tall, bottom), lead);
  ctx.restore();
  if (panel.caption) drawCaption(ctx, panel.caption.replace("{name}", lead.name), width);
  if (panel.speech) drawSpeech(ctx, panel.speech.text, width, panel.speech.from[0] * width, panel.speech.from[1] * height);
  ctx.restore();
  ctx.lineWidth = 2;
  ctx.strokeStyle = INK;
  ctx.strokeRect(1, 1, width - 2, height - 2);
}

function drawCaption(ctx: CanvasRenderingContext2D, text: string, width: number): void {
  const lines = wrap(text, width - 22, LETTER_SIZE);
  const boxWidth = Math.max(...lines.map((line) => textWidth(line, LETTER_SIZE))) + 10;
  const boxHeight = lines.length * LINE_HEIGHT + 6;
  ctx.fillStyle = "#ffe08a";
  ctx.fillRect(1, 1, boxWidth, boxHeight);
  ctx.lineWidth = 1;
  ctx.strokeStyle = INK;
  ctx.strokeRect(1.5, 1.5, boxWidth, boxHeight);
  lines.forEach((line, i) => drawText(ctx, line, 6.5, 6 + i * LINE_HEIGHT, INK, LETTER_SIZE, "#ffe08a"));
}

function drawSpeech(ctx: CanvasRenderingContext2D, text: string, width: number, tipX: number, tipY: number): void {
  const lines = wrap(text, Math.min(width * 0.6 - 14, 112), LETTER_SIZE);
  const bubbleWidth = Math.max(...lines.map((line) => textWidth(line, LETTER_SIZE))) + 14;
  const bubbleHeight = lines.length * LINE_HEIGHT + 9;
  const [left, top] = [6, 6];
  const root = Math.min(Math.max(tipX - 10, left + 10), left + bubbleWidth - 18);
  const tail = () => {
    ctx.beginPath();
    ctx.moveTo(root, top + bubbleHeight - 1);
    ctx.lineTo(tipX, tipY);
    ctx.lineTo(root + 9, top + bubbleHeight - 1);
  };
  ctx.lineWidth = 2;
  ctx.lineJoin = "round";
  ctx.strokeStyle = INK;
  ctx.fillStyle = PAPER;
  // Edges first, then the fill, so that the tail opens into the bubble.
  tail();
  ctx.stroke();
  ctx.beginPath();
  ctx.roundRect(left, top, bubbleWidth, bubbleHeight, 7);
  ctx.stroke();
  ctx.fill();
  tail();
  ctx.fill();
  lines.forEach((line, i) => {
    const x = left + (bubbleWidth - textWidth(line, LETTER_SIZE)) / 2;
    drawText(ctx, line, x, top + 6 + i * LINE_HEIGHT, INK, LETTER_SIZE, PAPER);
  });
}
