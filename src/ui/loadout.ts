import { drawText, textWidth } from "../art/lettering";
import { ENTER, ESCAPE } from "../profile/controls";
import { GUNS } from "../sim/guns";
import { UPGRADES, type Loadout, type UpgradeId, type UpgradeKind } from "../sim/upgrades";
import { DIM, drawBox, drawCentered, GOLD, WHITE } from "./panels";
import type { Panel } from "./PanelStack";

/** Small pictures for each kind of upgrade, where # is filled. */
const ICONS: Record<UpgradeKind, { color: string; rows: string[] }> = {
  damage: {
    color: "#ff7a5a",
    rows: ["...##....", "..####...", "..####...", ".######..", ".######..", ".######..", ".######..", "........", ".######.."],
  },
  speed: {
    color: "#ffe27a",
    rows: ["....###..", "...###...", "..###....", ".######..", "...###...", "..###....", ".###.....", ".##......", ".#......."],
  },
  critical: {
    color: "#ff9ad0",
    rows: ["....#....", "..#####..", ".#..#..#.", ".#.....#.", "###.#.###", ".#.....#.", ".#..#..#.", "..#####..", "....#...."],
  },
  bullets: {
    color: "#ffb84f",
    rows: [".........", "..#####..", "..######.", "..#####..", ".........", ".#####...", ".######..", ".#####...", "........."],
  },
  bombs: {
    color: "#9fd07a",
    rows: [".....##..", "....#..#.", "..###....", ".#####...", "#######..", "#######..", "#######..", ".#####...", "..###...."],
  },
  health: {
    color: "#ff6a7a",
    rows: [".........", ".##...##.", "####.####", "#########", "#########", ".#######.", "..#####..", "...###...", "....#...."],
  },
  movement: {
    color: "#8fd0ff",
    rows: ["..####...", "..####...", "..####...", "..####...", "..#####..", "..######.", ".#######.", ".########", ".########"],
  },
};

export function drawIcon(ctx: CanvasRenderingContext2D, kind: UpgradeKind, x: number, y: number, size: number): void {
  const { color, rows } = ICONS[kind];
  const cell = size / 9;
  for (const [offset, fill] of [[cell * 0.6, "#0b0b1e"], [0, color]] as const) {
    ctx.fillStyle = fill;
    rows.forEach((row, r) =>
      [...row].forEach((filled, c) => {
        if (filled === "#") ctx.fillRect(x + c * cell + offset, y + r * cell + offset, cell + 0.05, cell + 0.05);
      }),
    );
  }
}

/** One upgrade as a row with its picture, name and effect. */
export function drawUpgrade(ctx: CanvasRenderingContext2D, id: UpgradeId, x: number, y: number, isActive: boolean): void {
  const { name, text, kind } = UPGRADES[id];
  drawIcon(ctx, kind, x, y, 18);
  drawText(ctx, name, x + 27, y, isActive ? WHITE : DIM, 2);
  drawText(ctx, text, x + 27, y + 14, isActive ? GOLD : DIM, 1);
}

const ROW_HEIGHT = 25;

/** Lists what the hero carries, from the pause menu. */
export class LoadoutPanel implements Panel {
  constructor(
    private readonly loadout: Loadout,
    private readonly close: () => void,
  ) {}

  onKey(code: number): void {
    if (code === ENTER || code === ESCAPE) this.close();
  }

  draw(ctx: CanvasRenderingContext2D, width: number): void {
    const { gun, upgrades } = this.loadout;
    const boxWidth = 262;
    const height = 58 + Math.max(1, upgrades.length) * ROW_HEIGHT;
    const left = Math.floor((width - boxWidth) / 2);
    const top = Math.floor((224 - height) / 2);
    drawBox(ctx, left, top, boxWidth, height);
    drawCentered(ctx, "YOUR UPGRADES", width, top + 10, GOLD, 2);
    drawCentered(ctx, `GUN: ${GUNS[gun].name}`, width, top + 26, WHITE, 1);
    if (upgrades.length === 0) drawCentered(ctx, "NONE YET. PICK ONE AFTER EACH STAGE.", width, top + 46, DIM, 1);
    upgrades.forEach((id, i) => drawUpgrade(ctx, id, left + 12, top + 38 + i * ROW_HEIGHT, true));
    drawCentered(ctx, "ENTER: BACK", width, top + height - 12, DIM, 1);
  }
}

const HEALTH_BAR = { width: 92, height: 8 };

export function drawHealth(ctx: CanvasRenderingContext2D, x: number, y: number, health: number, most: number): void {
  const { width, height } = HEALTH_BAR;
  const share = health / most;
  ctx.fillStyle = "#14122b";
  ctx.fillRect(x - 1.5, y - 1.5, width + 3, height + 3);
  ctx.fillStyle = "#4a2440";
  ctx.fillRect(x, y, width, height);
  ctx.fillStyle = share > 0.5 ? "#4fa84a" : share > 0.25 ? "#d9962e" : "#d13f3a";
  ctx.fillRect(x, y, width * share, height);
  ctx.fillStyle = "rgba(255, 255, 255, 0.35)";
  ctx.fillRect(x, y, width * share, 1.5);
  const text = `${Math.ceil(health)}/${most}`;
  drawText(ctx, text, x + (width - textWidth(text, 1)) / 2, y + 1.5, WHITE, 1);
}
