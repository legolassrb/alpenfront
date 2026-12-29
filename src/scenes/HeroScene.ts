import * as Phaser from "phaser";
import { createHeroTextures, runLegs } from "../art/characters";
import { Figure, type Pose } from "../art/Figure";
import { drawText, textWidth } from "../art/lettering";
import { centerTitleScenery, createTitleScenery } from "../art/scenery";
import { Weather } from "../art/Weather";
import { SCREEN_HEIGHT, viewWidth } from "../config";
import { BACKSPACE, DOWN, ENTER, ESCAPE, RIGHT, UP } from "../profile/controls";
import { profile } from "../profile/current";
import { DEFAULT_NAME, HEADGEAR, NAME_LENGTH, randomLook, SKINS, UNIFORMS, type Look } from "../profile/look";
import { cycle, DIM, drawBox, drawCentered, GOLD, WHITE } from "../ui/panels";
import { PANEL_DEPTH, PanelStack } from "../ui/PanelStack";
import { useUnits } from "../ui/ScreenLayer";

const ROWS = ["headgear", "uniform", "skin", "name", "random", "start"] as const;
const CHOICES = { headgear: HEADGEAR, uniform: UNIFORMS, skin: SKINS };
const PREVIEW_SCALE = 3;
const PREVIEW_FEET = 187;
/** Moves the hero back, so that the rifle fits in the box too. */
const PREVIEW_SHIFT = 5;
/** The preview alternates between standing and running, spending this long on each. */
const PREVIEW_MS = 2200;
/** Matches the hero's running speed, in pixels per millisecond. */
const PREVIEW_SPEED = 0.11;

/** Hero creation: looks and a name, with a live preview. */
export class HeroScene extends Phaser.Scene {
  private look!: Look;
  private selected = 0;
  private preview!: Figure;
  private weather!: Weather;
  private panels!: PanelStack;

  constructor() {
    super("hero");
  }

  create(): void {
    this.look = profile.look;
    this.selected = ROWS.indexOf("start");
    useUnits(this);
    createTitleScenery(this);
    this.add.rectangle(0, 0, 2000, SCREEN_HEIGHT, 0x14122b, 0.45).setOrigin(0);
    this.weather = new Weather(this);
    this.preview = new Figure(this, createHeroTextures(this.textures, this.look), PREVIEW_SCALE, PANEL_DEPTH + 1);
    this.panels = new PanelStack(this);
    this.panels.open({ onKey: (code) => this.onKey(code), draw: (ctx, width) => this.draw(ctx, width) });

    this.input.keyboard!.on("keydown", (event: KeyboardEvent) => this.panels.onKey(event.keyCode));
    const redraw = () => this.panels.redraw();
    this.scale.on("resize", redraw);
    this.events.once("shutdown", () => this.scale.off("resize", redraw));
  }

  override update(time: number): void {
    const width = viewWidth(this);
    centerTitleScenery(this);
    this.weather.draw(time, 0, width);
    const running = Math.floor(time / PREVIEW_MS) % 2 === 1;
    const pose: Pose = running
      ? { legs: runLegs(time * PREVIEW_SPEED), upper: "run", tail: "run" }
      : { legs: "stand", upper: "forward", tail: "idle" };
    this.preview.show(pose, this.cameras.main.scrollX + this.previewX(width) - PREVIEW_SHIFT, PREVIEW_FEET, 1, time);
  }

  private previewX(width: number): number {
    return Math.floor(width / 2 - 82);
  }

  private onKey(code: number): void {
    const row = ROWS[this.selected] ?? "start";
    const { name } = this.look;
    if (code === UP) this.selected = (this.selected + ROWS.length - 1) % ROWS.length;
    else if (code === DOWN) this.selected = (this.selected + 1) % ROWS.length;
    else if (code === ESCAPE) this.scene.start("title");
    else if (row === "name") {
      const isLetter = code >= 65 && code <= 90;
      if (code === ENTER) this.selected += 1;
      else if (code === BACKSPACE) this.look = { ...this.look, name: name.slice(0, -1) };
      else if (isLetter && name.length < NAME_LENGTH) {
        this.look = { ...this.look, name: name + String.fromCharCode(code) };
      }
    } else if (row === "random") {
      if (code === ENTER) this.look = randomLook(name);
    } else if (row === "start") {
      if (code === ENTER) this.chooseGun();
    } else {
      const direction = code === ENTER ? RIGHT : code;
      this.look = { ...this.look, [row]: cycle(this.look[row], CHOICES[row].length, direction) };
    }
    this.preview.costume = createHeroTextures(this.textures, this.look);
  }

  private chooseGun(): void {
    profile.look = this.look;
    this.scene.start("gun");
  }

  private draw(ctx: CanvasRenderingContext2D, width: number): void {
    const middle = Math.floor(width / 2);
    drawCentered(ctx, "CREATE YOUR HERO", width, 10, GOLD, 3);
    drawBox(ctx, middle - 142, 36, 120, 156);
    drawBox(ctx, middle - 16, 36, 158, 156);

    const name = this.look.name || DEFAULT_NAME;
    drawText(ctx, name, this.previewX(width) - Math.floor(textWidth(name, 2) / 2), 41, WHITE, 2);

    ROWS.forEach((row, index) => {
      const active = index === this.selected;
      const color = active ? WHITE : DIM;
      if (row === "random" || row === "start") {
        const label = row === "random" ? "RANDOM" : "CHOOSE GUN";
        const y = row === "random" ? 152 : 171;
        drawText(ctx, (active ? "> " : "  ") + label, middle - 6, y, active ? GOLD : DIM, 2);
        return;
      }
      const y = 45 + index * 26;
      drawText(ctx, row === "skin" ? "SKIN TONE" : row, middle - 6, y, active ? GOLD : DIM, 1);
      if (row === "name") {
        drawText(ctx, active ? `${this.look.name}_` : name, middle - 6, y + 9, color, 2);
      } else {
        const value = CHOICES[row][this.look[row]] ?? "";
        drawText(ctx, active ? `< ${value} >` : value, middle - 6, y + 9, color, 2);
      }
    });

    const hint = ROWS[this.selected] === "name" ? "TYPE A NAME    ENTER: DONE" : "ARROWS: CHANGE    ENTER: SELECT";
    drawCentered(ctx, `${hint}    ESC: BACK`, width, 206, WHITE, 1);
  }
}
