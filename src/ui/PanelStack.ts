import type * as Phaser from "phaser";
import { Jukebox } from "../audio/Jukebox";
import { DOWN, ENTER, LEFT, RIGHT, UP } from "../profile/controls";
import { ScreenLayer } from "./ScreenLayer";

/** One menu or dialog. */
export interface Panel {
  draw(ctx: CanvasRenderingContext2D, width: number): void;
  onKey(code: number): void;
}

export const PANEL_DEPTH = 100;

/** Open panels, newest on top. Only the top one is drawn and receives keys. */
export class PanelStack {
  private panels: Panel[] = [];
  private readonly layer: ScreenLayer;

  constructor(private readonly scene: Phaser.Scene) {
    this.layer = new ScreenLayer(scene, "panels", PANEL_DEPTH);
    this.redraw();
  }

  get isOpen(): boolean {
    return this.panels.length > 0;
  }

  /** How many panels are open. */
  get depth(): number {
    return this.panels.length;
  }

  open(panel: Panel): void {
    this.panels.push(panel);
    this.redraw();
  }

  /** Closes the top panel, which returns to the one beneath it. */
  close(): void {
    this.panels.pop();
    this.redraw();
  }

  onKey(code: number): void {
    this.panels.at(-1)?.onKey(code);
    if (code === ENTER) Jukebox.of(this.scene).play("menu-select");
    else if ([UP, DOWN, LEFT, RIGHT].includes(code)) Jukebox.of(this.scene).play("menu-move");
    this.redraw();
  }

  redraw(): void {
    this.layer.draw((ctx, width) => this.panels.at(-1)?.draw(ctx, width));
  }
}
