import { expect, it } from "vitest";
import { GUNS } from "../sim/guns";
import { UPGRADES } from "../sim/upgrades";
import { canDraw, textWidth } from "./lettering";

it.each([...Object.values(GUNS), ...Object.values(UPGRADES)])("has every letter, and room, for $name", ({ name, text }) => {
  expect(canDraw(name + text)).toBe(true);
  // The narrowest place for a name and its effect is a row on the upgrade screen.
  expect(textWidth(name, 2)).toBeLessThanOrEqual(235);
  expect(textWidth(text, 1)).toBeLessThanOrEqual(235);
});
