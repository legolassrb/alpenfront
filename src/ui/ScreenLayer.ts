import type * as Phaser from "phaser";
import { MAX_SCREEN_WIDTH, SCREEN_HEIGHT, viewWidth, ZOOM } from "../config";

/** A transparent layer over the whole screen for text and boxes, drawn in units at full detail. */
export class ScreenLayer {
  private readonly texture: Phaser.Textures.CanvasTexture;

  constructor(
    private readonly scene: Phaser.Scene,
    key: string,
    depth: number,
  ) {
    const { textures } = scene;
    this.texture = (
      textures.exists(key)
        ? textures.get(key)
        : textures.createCanvas(key, MAX_SCREEN_WIDTH * ZOOM, SCREEN_HEIGHT * ZOOM)
    ) as Phaser.Textures.CanvasTexture;
    scene.add.image(0, 0, key).setOrigin(0).setScale(1 / ZOOM).setScrollFactor(0).setDepth(depth);
  }

  /** Clears the layer and draws it again. */
  draw(paint: (ctx: CanvasRenderingContext2D, width: number) => void): void {
    const ctx = this.texture.context;
    ctx.setTransform(ZOOM, 0, 0, ZOOM, 0, 0);
    ctx.clearRect(0, 0, MAX_SCREEN_WIDTH, SCREEN_HEIGHT);
    paint(ctx, viewWidth(this.scene));
    this.texture.refresh();
  }
}

/** Points a scene's camera so that everything can be placed in units. Call this first when a scene starts. */
export function useUnits(scene: Phaser.Scene): void {
  scene.cameras.main.setOrigin(0).setZoom(ZOOM);
}
