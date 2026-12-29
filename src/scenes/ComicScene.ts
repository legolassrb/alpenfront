import * as Phaser from "phaser";
import { COMICS, paintPanel, type StoryId } from "../art/comics";
import { Jukebox } from "../audio/Jukebox";
import { SCREEN_HEIGHT, viewWidth, ZOOM } from "../config";
import { ENTER, ESCAPE } from "../profile/controls";
import { DEFAULT_NAME, type Look } from "../profile/look";
import type { GunId } from "../sim/guns";
import { drawCentered, WHITE } from "../ui/panels";
import { ScreenLayer, useUnits } from "../ui/ScreenLayer";

export interface ComicData {
  story: StoryId;
  look: Look;
  gun: GunId;
  /** Where the story goes on after the last page. */
  next: { scene: string; data: object };
}

const PAGE = { top: 6, height: 196, margin: 5, gutter: 4, narrowest: 284, widest: 384 };
const PANEL_MS = 1900;
/** Keys are ignored for a moment, because the player may still be holding them from the fight. */
const WAIT_MS = 350;
const PANELS = 3;

/** A comic, one page at a time. Panels appear by themselves, or sooner with Enter. */
export class ComicScene extends Phaser.Scene {
  private story!: ComicData;
  private page = 0;
  private shown = 0;
  private nextPanelAt = 0;
  private paper!: Phaser.GameObjects.Rectangle;
  private images: Phaser.GameObjects.Image[] = [];
  private hint!: ScreenLayer;

  constructor() {
    super("comic");
  }

  create(story: ComicData): void {
    useUnits(this);
    this.story = story;
    this.page = 0;
    this.shown = 0;
    this.images = [];
    this.cameras.main.setBackgroundColor(0x14122b);
    this.paper = this.add.rectangle(0, PAGE.top, 10, PAGE.height, 0xf8efd6).setOrigin(0);
    this.hint = new ScreenLayer(this, "comic-hint", 10);
    this.layOut();
    this.cameras.main.fadeIn(300);

    const readyAt = this.time.now + WAIT_MS;
    this.nextPanelAt = this.time.now + WAIT_MS;
    this.input.keyboard!.on("keydown", (event: KeyboardEvent) => {
      if (this.time.now < readyAt || event.repeat) return;
      if (event.keyCode === ESCAPE) this.leave();
      else if (event.keyCode === ENTER) this.advance();
    });
    const layOut = () => this.layOut();
    this.scale.on("resize", layOut);
    this.events.once("shutdown", () => {
      this.scale.off("resize", layOut);
      this.clearPage();
    });
  }

  override update(time: number): void {
    if (this.shown < PANELS && time >= this.nextPanelAt) this.showPanel();
  }

  private advance(): void {
    if (this.shown < PANELS) {
      this.showPanel();
    } else if (this.page + 1 < COMICS[this.story.story].length) {
      this.page += 1;
      this.shown = 0;
      this.nextPanelAt = this.time.now + 150;
      this.layOut();
      Jukebox.of(this).play("menu-select");
    } else {
      this.leave();
    }
  }

  private leave(): void {
    const { scene, data } = this.story.next;
    this.scene.start(scene, data);
  }

  private showPanel(): void {
    const image = this.images[this.shown];
    this.shown += 1;
    this.nextPanelAt = this.time.now + PANEL_MS;
    if (!image) return;
    image.setVisible(true).setAlpha(0).setScale(1.08 / ZOOM);
    this.tweens.add({ targets: image, alpha: 1, scale: 1 / ZOOM, duration: 220, ease: "Back.Out" });
    Jukebox.of(this).play("menu-move");
    this.drawHint();
  }

  /** Paints the whole page for the window's width, keeping the panels already shown. */
  private layOut(): void {
    this.clearPage();
    const page = COMICS[this.story.story][this.page]!;
    const view = viewWidth(this);
    const width = Math.floor(Phaser.Math.Clamp(view - 16, PAGE.narrowest, PAGE.widest));
    const left = Math.floor((view - width) / 2);
    this.paper.setPosition(left, PAGE.top).setSize(width, PAGE.height);

    const inner = width - PAGE.margin * 2;
    const half = (inner - PAGE.gutter) / 2;
    const height = (PAGE.height - PAGE.margin * 2 - PAGE.gutter) / 2;
    const x = left + PAGE.margin;
    const rows = [PAGE.top + PAGE.margin, PAGE.top + PAGE.margin + height + PAGE.gutter] as const;
    const [wideRow, pairRow] = page.wide === "top" ? rows : [rows[1], rows[0]];
    const wide = { x, y: wideRow, width: inner };
    const pair = [
      { x, y: pairRow, width: half },
      { x: x + half + PAGE.gutter, y: pairRow, width: half },
    ];
    const places = page.wide === "top" ? [wide, ...pair] : [...pair, wide];
    const { look, gun } = this.story;
    const lead = { look, gun, name: look.name || DEFAULT_NAME };
    this.images = places.map((place, i) => {
      const key = `comic-${i}`;
      const texture = this.textures.createCanvas(key, Math.round(place.width * ZOOM), Math.round(height * ZOOM))!;
      texture.context.scale(ZOOM, ZOOM);
      paintPanel(texture.context, this.textures, page.panels[i]!, lead, place.width, height);
      texture.refresh();
      return this.add
        .image(place.x + place.width / 2, place.y + height / 2, key)
        .setScale(1 / ZOOM)
        .setVisible(i < this.shown);
    });
    this.drawHint();
  }

  private clearPage(): void {
    this.images.forEach((image, i) => {
      this.tweens.killTweensOf(image);
      image.destroy();
      this.textures.remove(`comic-${i}`);
    });
    this.images = [];
  }

  private drawHint(): void {
    const isLast = this.shown === PANELS && this.page + 1 === COMICS[this.story.story].length;
    const enter = isLast && this.story.story === "intro" ? "ENTER: START" : "ENTER: NEXT";
    this.hint.draw((ctx, width) => drawCentered(ctx, `${enter}    ESC: SKIP`, width, SCREEN_HEIGHT - 14, WHITE, 1));
  }
}
