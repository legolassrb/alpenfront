import type * as Phaser from "phaser";
import { SCREEN_HEIGHT } from "../config";

/** Below this size there is no room for a visible line inside each game pixel. */
const MIN_PIXEL_SIZE = 2;

/** Lays faint arcade-monitor lines over the picture, one per game pixel row. */
export function showScanlines(game: Phaser.Game, on: boolean): void {
  const overlay = document.getElementById("scanlines");
  if (!overlay) return;
  const picture = game.canvas.getBoundingClientRect();
  const pixel = picture.height / SCREEN_HEIGHT;
  overlay.hidden = !on || pixel < MIN_PIXEL_SIZE;
  Object.assign(overlay.style, {
    left: `${picture.left}px`,
    top: `${picture.top}px`,
    width: `${picture.width}px`,
    height: `${picture.height}px`,
    background: [
      "radial-gradient(ellipse at center, transparent 62%, rgba(8, 6, 24, 0.32) 100%)",
      `repeating-linear-gradient(transparent 0 ${pixel * 0.62}px, rgba(8, 6, 24, 0.2) ${pixel * 0.72}px ${pixel}px)`,
    ].join(", "),
  });
}
