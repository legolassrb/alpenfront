import { drawText, textWidth } from "../art/lettering";
import { ACTIONS, DEFAULT_CONTROLS, DOWN, ENTER, ESCAPE, keyName, LEFT, rebind, RIGHT, UP, type Action } from "../profile/controls";
import { profile } from "../profile/current";
import type { Panel } from "./PanelStack";

export const GOLD = "#ffe27a";
export const WHITE = "#ffffff";
export const DIM = "#a9a3cf";

const ROW_HEIGHT = 16;

export interface MenuItem {
  label: () => string;
  select: () => void;
}

export function drawCentered(
  ctx: CanvasRenderingContext2D,
  text: string,
  width: number,
  y: number,
  color: string,
  scale: number,
): void {
  drawText(ctx, text, Math.floor((width - textWidth(text, scale)) / 2), y, color, scale);
}

export function drawBox(ctx: CanvasRenderingContext2D, x: number, y: number, width: number, height: number): void {
  ctx.fillStyle = "rgba(20, 18, 43, 0.86)";
  ctx.fillRect(x, y, width, height);
  ctx.strokeStyle = "#8c80b8";
  ctx.strokeRect(x + 1.5, y + 1.5, width - 3, height - 3);
}

/** A vertical list of choices, moved through with the arrows and chosen with Enter. */
export class MenuPanel implements Panel {
  private selected = 0;

  constructor(
    private readonly options: { title?: string; items: MenuItem[]; top?: number; onEscape: () => void },
  ) {}

  onKey(code: number): void {
    const { items, onEscape } = this.options;
    if (code === UP) this.selected = (this.selected + items.length - 1) % items.length;
    else if (code === DOWN) this.selected = (this.selected + 1) % items.length;
    else if (code === ENTER) items[this.selected]?.select();
    else if (code === ESCAPE) onEscape();
  }

  draw(ctx: CanvasRenderingContext2D, width: number): void {
    const { title, items, top = 76 } = this.options;
    const boxWidth = 200;
    const titleHeight = title ? 24 : 0;
    const left = Math.floor((width - boxWidth) / 2);
    drawBox(ctx, left, top, boxWidth, titleHeight + items.length * ROW_HEIGHT + 14);
    if (title) drawCentered(ctx, title, width, top + 11, GOLD, 2);
    items.forEach((item, index) => {
      const active = index === this.selected;
      const text = active ? `> ${item.label()} <` : item.label();
      drawCentered(ctx, text, width, top + titleHeight + 10 + index * ROW_HEIGHT, active ? WHITE : DIM, 2);
    });
  }
}

const ACTION_NAMES: Record<Action, string> = {
  left: "MOVE LEFT",
  right: "MOVE RIGHT",
  up: "AIM UP",
  down: "CROUCH",
  shoot: "SHOOT",
  jump: "JUMP",
};

/** Shows each action's key and lets the player change it. */
export class ControlsPanel implements Panel {
  private selected = 0;
  private waiting = false;

  constructor(private readonly close: () => void) {}

  onKey(code: number): void {
    const rows = ACTIONS.length + 2;
    const action = ACTIONS[this.selected];
    if (this.waiting && action) {
      if (code !== ESCAPE && keyName(code) === undefined) return;
      if (code !== ESCAPE) profile.controls = rebind(profile.controls, action, code);
      this.waiting = false;
    } else if (code === UP) this.selected = (this.selected + rows - 1) % rows;
    else if (code === DOWN) this.selected = (this.selected + 1) % rows;
    else if (code === ESCAPE) this.close();
    else if (code === ENTER) {
      if (action) this.waiting = true;
      else if (this.selected === ACTIONS.length) profile.controls = DEFAULT_CONTROLS;
      else this.close();
    }
  }

  draw(ctx: CanvasRenderingContext2D, width: number): void {
    const boxWidth = 236;
    const left = Math.floor((width - boxWidth) / 2);
    const top = 14;
    const { controls } = profile;
    drawBox(ctx, left, top, boxWidth, 196);
    drawCentered(ctx, "CONTROLS", width, top + 11, GOLD, 2);
    ACTIONS.forEach((action, index) => {
      const active = index === this.selected;
      const y = top + 34 + index * ROW_HEIGHT;
      const key = active && this.waiting ? "PRESS KEY" : (keyName(controls[action]) ?? "");
      drawText(ctx, (active ? "> " : "  ") + ACTION_NAMES[action], left + 10, y, active ? WHITE : DIM, 2);
      drawText(ctx, key, left + boxWidth - 12 - textWidth(key, 2), y, active ? GOLD : WHITE, 2);
    });
    ["RESET TO DEFAULT", "BACK"].forEach((label, index) => {
      const active = this.selected === ACTIONS.length + index;
      const y = top + 38 + (ACTIONS.length + index) * ROW_HEIGHT;
      drawCentered(ctx, active ? `> ${label} <` : label, width, y, active ? WHITE : DIM, 2);
    });
    const hint = this.waiting ? "ESC: KEEP THE CURRENT KEY" : "ENTER: CHANGE KEY    ESC: BACK";
    drawCentered(ctx, hint, width, top + 178, DIM, 1);
  }
}

/** Moves a choice left or right, wrapping around at the ends. */
export function cycle(index: number, count: number, code: number): number {
  if (code === LEFT) return (index + count - 1) % count;
  if (code === RIGHT) return (index + 1) % count;
  return index;
}
