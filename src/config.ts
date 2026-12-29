/** The picture is always this high. Its width follows the shape of the browser window. */
export const SCREEN_HEIGHT = 224;
const MIN_SCREEN_WIDTH = 300;
export const MAX_SCREEN_WIDTH = 524;

/** The simulation always advances in fixed steps, so it plays the same on any display. */
export const STEP_SECONDS = 1 / 60;

export function screenWidthFor(windowWidth: number, windowHeight: number): number {
  const width = Math.round((SCREEN_HEIGHT * windowWidth) / Math.max(windowHeight, 1));
  return Math.min(Math.max(width, MIN_SCREEN_WIDTH), MAX_SCREEN_WIDTH);
}
