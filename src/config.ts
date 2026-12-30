/**
 * The picture is always this high. Its width follows the shape of the browser window.
 * Positions and sizes everywhere are in these units, and the camera enlarges them to the canvas.
 */
export const SCREEN_HEIGHT = 224;
const MIN_SCREEN_WIDTH = 300;
export const MAX_SCREEN_WIDTH = 524;

/** Canvas pixels per unit, which is the finest detail that can be shown. */
export const ZOOM = 4;
/** Drawn pixels per unit. Characters are finer than the scenery, so that they stand out. */
export const SCENERY_DETAIL = 2;
export const CHARACTER_DETAIL = 4;

/** The simulation always advances in fixed steps, so it plays the same on any display. */
export const STEP_SECONDS = 1 / 60;

/** Where the published game keeps the scoreboard shared by all players. While empty, scores stay in the browser. */
const PUBLISHED_SCOREBOARD = "";
/** A game run with `npm run dev` stays off the players' scoreboard, unless it is given one of its own. */
export const SCOREBOARD_URL: string =
  import.meta.env.VITE_SCOREBOARD_URL ?? (import.meta.env.PROD ? PUBLISHED_SCOREBOARD : "");

export function screenWidthFor(windowWidth: number, windowHeight: number): number {
  const width = Math.round((SCREEN_HEIGHT * windowWidth) / Math.max(windowHeight, 1));
  return Math.min(Math.max(width, MIN_SCREEN_WIDTH), MAX_SCREEN_WIDTH);
}

/** The width of the visible picture, in units. */
export function viewWidth(scene: { scale: { width: number } }): number {
  return Math.round(scene.scale.width / ZOOM);
}

/** Rounds a position to a whole canvas pixel, which keeps movement smooth but the picture sharp. */
export function snapToCanvas(position: number): number {
  return Math.round(position * ZOOM) / ZOOM;
}
