import { expect, it } from "vitest";
import { COMICS, wrap } from "./comics";
import { canDraw, textWidth } from "./lettering";

const panels = Object.values(COMICS).flat().flatMap((page) => [...page.panels]);

it("tells two pages before a run, and one after winning or losing", () => {
  expect([COMICS.intro.length, COMICS.victory.length, COMICS.defeat.length]).toEqual([2, 1, 1]);
});

it.each(panels)("can letter every word", ({ caption = "", speech }) => {
  const words = caption.replace("{name}", "WWWWWWWW") + (speech?.text ?? "");
  expect(words).not.toBe("");
  expect(canDraw(words)).toBe(true);
});

it("wraps text into lines that fit", () => {
  const lines = wrap("one plan and one volunteer", 50, 1);
  expect(lines.join(" ")).toBe("one plan and one volunteer");
  for (const line of lines) expect(textWidth(line, 1)).toBeLessThanOrEqual(50);
});
