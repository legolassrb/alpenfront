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
  select?: () => void;
  /** Handles the left and right arrows, for items that hold a value. */
  adjust?: (code: number) => void;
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
  ctx.beginPath();
  ctx.roundRect(x + 0.5, y + 0.5, width - 1, height - 1, 4);
  ctx.fillStyle = "rgba(20, 18, 43, 0.86)";
  ctx.fill();
  ctx.lineWidth = 0.75;
  ctx.strokeStyle = "#8c80b8";
  ctx.stroke();
  ctx.beginPath();
  ctx.roundRect(x + 2.5, y + 2.5, width - 5, height - 5, 2.5);
  ctx.lineWidth = 0.4;
  ctx.strokeStyle = "rgba(255, 226, 122, 0.45)";
  ctx.stroke();
}

/** A vertical list of choices, moved through with the arrows and chosen with Enter. */
export class MenuPanel implements Panel {
  private selected = 0;

  constructor(
    private readonly options: {
      title?: string;
      items: MenuItem[];
      top?: number;
      /** The middle of the screen, unless stated otherwise. */
      left?: number;
      boxWidth?: number;
      onEscape: () => void;
    },
  ) {}

  onKey(code: number): void {
    const { items, onEscape } = this.options;
    if (code === UP) this.selected = (this.selected + items.length - 1) % items.length;
    else if (code === DOWN) this.selected = (this.selected + 1) % items.length;
    else if (code === LEFT || code === RIGHT) items[this.selected]?.adjust?.(code);
    else if (code === ENTER) items[this.selected]?.select?.();
    else if (code === ESCAPE) onEscape();
  }

  draw(ctx: CanvasRenderingContext2D, width: number): void {
    const { title, items, top = 76, boxWidth = 200 } = this.options;
    const titleHeight = title ? 24 : 0;
    const left = this.options.left ?? Math.floor((width - boxWidth) / 2);
    const span = left * 2 + boxWidth;
    drawBox(ctx, left, top, boxWidth, titleHeight + items.length * ROW_HEIGHT + 14);
    if (title) drawCentered(ctx, title, span, top + 11, GOLD, 2);
    items.forEach((item, index) => {
      const active = index === this.selected;
      const [open, close] = item.adjust ? ["<", ">"] : [">", "<"];
      const text = active ? `${open} ${item.label()} ${close}` : item.label();
      drawCentered(ctx, text, span, top + titleHeight + 10 + index * ROW_HEIGHT, active ? WHITE : DIM, 2);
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
  bomb: "THROW BOMB",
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
    const top = 8;
    const { controls } = profile;
    drawBox(ctx, left, top, boxWidth, 208);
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
    drawCentered(ctx, hint, width, top + 194, DIM, 1);
  }
}

/** Moves a choice left or right, wrapping around at the ends. */
export function cycle(index: number, count: number, code: number): number {
  if (code === LEFT) return (index + count - 1) % count;
  if (code === RIGHT) return (index + 1) % count;
  return index;
}
