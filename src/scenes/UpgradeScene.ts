import * as Phaser from "phaser";
import { centerTitleScenery, createTitleScenery } from "../art/scenery";
import { Weather } from "../art/Weather";
import { Jukebox } from "../audio/Jukebox";
import { SCREEN_HEIGHT, viewWidth } from "../config";
import { DOWN, ENTER, ESCAPE, UP } from "../profile/controls";
import { profile } from "../profile/current";
import type { SavedRun } from "../profile/profile";
import { CASTLE } from "../sim/castle";
import { bonusOf, type Tally } from "../sim/score";
import { drawUpgrade } from "../ui/loadout";
import { drawBox, drawCentered, GOLD, WHITE } from "../ui/panels";
import { PanelStack } from "../ui/PanelStack";
import { useUnits } from "../ui/ScreenLayer";

const BOX = { width: 284, height: 42, gap: 8, top: 50 };
/** Keys are ignored for a moment, because the player may still be holding them from the fight. */
const WAIT_MS = 450;

/** The choice of one upgrade out of three, between two stages. The saved run already holds the offer. */
export class UpgradeScene extends Phaser.Scene {
  private run!: SavedRun;
  private bonus: Tally | undefined;
  private selected = 0;
  private weather!: Weather;
  private panels!: PanelStack;

  constructor() {
    super("upgrade");
  }

  /** The bonuses of the stage just finished are shown once, and aren't there after a reload. */
  create({ bonus, ...run }: SavedRun & { bonus?: Tally }): void {
    this.bonus = bonus;
    useUnits(this);
    this.run = run;
    this.selected = 0;
    createTitleScenery(this);
    this.add.rectangle(0, 0, 2000, SCREEN_HEIGHT, 0x14122b, 0.5).setOrigin(0);
    this.weather = new Weather(this);
    this.panels = new PanelStack(this);
    this.panels.open({ onKey: (code) => this.onKey(code), draw: (ctx, width) => this.draw(ctx, width) });
    this.cameras.main.fadeIn(300);

    const readyAt = this.time.now + WAIT_MS;
    this.input.keyboard!.on("keydown", (event: KeyboardEvent) => {
      if (this.time.now > readyAt && !event.repeat) this.panels.onKey(event.keyCode);
    });
    const redraw = () => this.panels.redraw();
    this.scale.on("resize", redraw);
    this.events.once("shutdown", () => this.scale.off("resize", redraw));
  }

  override update(time: number): void {
    centerTitleScenery(this);
    this.weather.draw(time, 0, viewWidth(this));
  }

  private onKey(code: number): void {
    const offer = this.run.offer ?? [];
    if (code === UP) this.selected = (this.selected + offer.length - 1) % offer.length;
    else if (code === DOWN) this.selected = (this.selected + 1) % offer.length;
    else if (code === ESCAPE) this.scene.start("title");
    else if (code === ENTER) {
      const { offer: _, ...run } = this.run;
      const chosen = offer[this.selected];
      const next: SavedRun = { ...run, upgrades: chosen ? [...run.upgrades, chosen] : run.upgrades };
      profile.run = next;
      Jukebox.of(this).play("upgrade");
      this.scene.start("stage", next);
    }
  }

  private draw(ctx: CanvasRenderingContext2D, width: number): void {
    drawCentered(ctx, "CHOOSE AN UPGRADE", width, 12, GOLD, 3);
    drawCentered(ctx, `NEXT: ${CASTLE[this.run.stage]?.title ?? ""}`, width, 31, WHITE, 1);
    if (this.bonus) {
      const { aimBonus, healthBonus, livesBonus, speedBonus } = this.bonus;
      const parts = `AIM ${aimBonus}  HEALTH ${healthBonus}  CREDITS ${livesBonus}  SPEED ${speedBonus}`;
      drawCentered(ctx, `BONUS +${bonusOf(this.bonus)}:  ${parts}`, width, 40, GOLD, 1);
    }
    const left = Math.floor((width - BOX.width) / 2);
    (this.run.offer ?? []).forEach((id, i) => {
      const isActive = i === this.selected;
      const top = BOX.top + i * (BOX.height + BOX.gap);
      drawBox(ctx, left, top, BOX.width, BOX.height);
      if (isActive) {
        ctx.beginPath();
        ctx.roundRect(left + 0.5, top + 0.5, BOX.width - 1, BOX.height - 1, 4);
        ctx.lineWidth = 1.75;
        ctx.strokeStyle = GOLD;
        ctx.stroke();
      }
      drawUpgrade(ctx, id, left + 14, top + 12, isActive);
    });
    drawCentered(ctx, "ARROWS: CHOOSE    ENTER: TAKE IT    ESC: MAIN MENU", width, 206, WHITE, 1);
  }
}
