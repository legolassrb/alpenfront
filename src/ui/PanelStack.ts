import type * as Phaser from "phaser";
import { MAX_SCREEN_WIDTH, SCREEN_HEIGHT } from "../config";

/** One menu or dialog. */
export interface Panel {
  draw(ctx: CanvasRenderingContext2D, width: number): void;
  onKey(code: number): void;
}

const TEXTURE = "panels";
export const PANEL_DEPTH = 100;

/** Open panels, newest on top. Only the top one is drawn and receives keys. */
export class PanelStack {
  private panels: Panel[] = [];
  private readonly texture: Phaser.Textures.CanvasTexture;

  constructor(private readonly scene: Phaser.Scene) {
    const { textures } = scene;
    this.texture = (
      textures.exists(TEXTURE) ? textures.get(TEXTURE) : textures.createCanvas(TEXTURE, MAX_SCREEN_WIDTH, SCREEN_HEIGHT)
    ) as Phaser.Textures.CanvasTexture;
    scene.add.image(0, 0, TEXTURE).setOrigin(0).setScrollFactor(0).setDepth(PANEL_DEPTH);
    this.redraw();
  }

  get isOpen(): boolean {
    return this.panels.length > 0;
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
    this.redraw();
  }

  redraw(): void {
    const ctx = this.texture.context;
    ctx.clearRect(0, 0, MAX_SCREEN_WIDTH, SCREEN_HEIGHT);
    this.panels.at(-1)?.draw(ctx, this.scene.scale.width);
    this.texture.refresh();
  }
}
