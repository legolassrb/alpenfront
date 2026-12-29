import { expect, it, vi } from "vitest";
import { canDraw, textWidth, wrap } from "./lettering";

// Phaser needs a browser, and only its helpers are used while the stories load.
vi.mock("phaser", () => ({ Math: { Easing: { Sine: {} } }, Scene: class {} }));
const { STORIES } = await import("./story");

const scenes = Object.values(STORIES).flat();

it("plays before a run, after winning and after losing", () => {
  for (const story of Object.values(STORIES)) expect(story.length).toBeGreaterThan(2);
});

it.each(scenes)("can letter every word, and leaves time to read them: $text", ({ text, speaker = "", seconds }) => {
  const words = (text + speaker).replaceAll("{name}", "WWWWWWWW").toUpperCase();
  expect(canDraw(words)).toBe(true);
  // Letters appear 34 to the second, and stay for a moment.
  expect(seconds).toBeGreaterThan(text.length / 34 + 1.5);
});

it.each(scenes)("fits its words into two lines on the narrowest screen: $text", ({ text }) => {
  const lines = wrap(text.replace("{name}", "WWWWWWWW").toUpperCase(), 300 - 24, 2);
  expect(lines.length).toBeLessThanOrEqual(2);
  for (const line of lines) expect(textWidth(line, 2)).toBeLessThanOrEqual(276);
});
