import * as Phaser from "phaser";
import { createGunTexture } from "../art/gunArt";
import { drawText, textWidth } from "../art/lettering";
import { addImage } from "../art/pixels";
import { centerTitleScenery, createTitleScenery } from "../art/scenery";
import { Weather } from "../art/Weather";
import { SCREEN_HEIGHT, viewWidth } from "../config";
import { DOWN, ENTER, ESCAPE, UP } from "../profile/controls";
import { profile } from "../profile/current";
import { GUN_IDS, GUNS, type Gun } from "../sim/guns";
import { DIM, drawBox, drawCentered, GOLD, WHITE } from "../ui/panels";
import { PANEL_DEPTH, PanelStack } from "../ui/PanelStack";
import { useUnits } from "../ui/ScreenLayer";
import type { StoryData } from "./StoryScene";

const PICTURE_SCALE = 4;
const BOX_TOP = 36;

interface Attribute {
  label: string;
  value: (gun: Gun) => number;
  show: (gun: Gun) => string;
}

const ATTRIBUTES: Attribute[] = [
  {
    label: "DAMAGE",
    value: ({ damage, bullets }) => damage * bullets,
    show: ({ damage, bullets }) => (bullets > 1 ? `${bullets}X${damage}` : String(damage)),
  },
  { label: "FIRE SPEED", value: (gun) => gun.shotsPerSecond, show: (gun) => `${gun.shotsPerSecond}/S` },
  { label: "RANGE", value: (gun) => gun.range, show: (gun) => String(gun.range) },
  {
    label: "CRITICAL",
    value: (gun) => gun.criticalChance,
    show: (gun) => `${Math.round(gun.criticalChance * 100)}%`,
  },
];
const mostOf = ({ value }: Attribute) => Math.max(...GUN_IDS.map((id) => value(GUNS[id])));

/** The choice of a gun, just before a run begins. */
export class GunScene extends Phaser.Scene {
  private selected = 0;
  private picture!: Phaser.GameObjects.Image;
  private weather!: Weather;
  private panels!: PanelStack;

  constructor() {
    super("gun");
  }

  create(): void {
    useUnits(this);
    this.selected = GUN_IDS.indexOf(profile.gun);
    createTitleScenery(this);
    this.add.rectangle(0, 0, 2000, SCREEN_HEIGHT, 0x14122b, 0.45).setOrigin(0);
    this.weather = new Weather(this);
    for (const gun of GUN_IDS) createGunTexture(this.textures, gun);
    this.picture = addImage(this, 0, 0, createGunTexture(this.textures, "rifle"), PICTURE_SCALE);
    this.picture.setScrollFactor(0).setDepth(PANEL_DEPTH + 1);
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
    this.picture.setTexture(`gun-${this.gun}`).setPosition(width / 2 + 62, 72 + Math.sin(time / 420) * 1.5);
  }

  private get gun(): (typeof GUN_IDS)[number] {
    return GUN_IDS[this.selected] ?? "rifle";
  }

  private onKey(code: number): void {
    if (code === UP) this.selected = (this.selected + GUN_IDS.length - 1) % GUN_IDS.length;
    else if (code === DOWN) this.selected = (this.selected + 1) % GUN_IDS.length;
    else if (code === ESCAPE) this.scene.start("hero");
    else if (code === ENTER) {
      profile.gun = this.gun;
      const run = { look: profile.look, gun: this.gun, upgrades: [], stage: 0 };
      const intro: StoryData = { ...run, story: "intro", next: { scene: "stage", data: run } };
      this.scene.start("story", intro);
    }
  }

  private draw(ctx: CanvasRenderingContext2D, width: number): void {
    const middle = Math.floor(width / 2);
    drawCentered(ctx, "CHOOSE YOUR GUN", width, 10, GOLD, 3);
    drawBox(ctx, middle - 149, BOX_TOP, 124, 156);
    drawBox(ctx, middle - 21, BOX_TOP, 170, 156);

    GUN_IDS.forEach((id, i) => {
      const isActive = i === this.selected;
      const y = BOX_TOP + 16 + i * 23;
      if (isActive) drawText(ctx, ">", middle - 143, y, GOLD, 2);
      drawText(ctx, GUNS[id].name, middle - 133, y, isActive ? WHITE : DIM, 2);
    });

    const gun = GUNS[this.gun];
    const left = middle - 11;
    drawText(ctx, gun.text, middle + 64 - textWidth(gun.text, 1) / 2, 104, GOLD, 1);
    ATTRIBUTES.forEach((attribute, i) => {
      const y = 119 + i * 17;
      drawText(ctx, attribute.label, left, y, DIM, 1);
      const shown = attribute.show(gun);
      drawText(ctx, shown, middle + 139 - textWidth(shown, 1), y, WHITE, 1);
      ctx.fillStyle = "#3a3560";
      ctx.fillRect(left, y + 7, 150, 4);
      // The square root keeps small values visible beside much larger ones.
      ctx.fillStyle = "#ffb84f";
      ctx.fillRect(left, y + 7, 150 * Math.sqrt(attribute.value(gun) / mostOf(attribute)), 4);
    });
    drawCentered(ctx, "ARROWS: CHOOSE    ENTER: START RUN    ESC: BACK", width, 206, WHITE, 1);
  }
}
