import * as Phaser from "phaser";
import { drawText, textWidth } from "../art/lettering";
import { centerTitleScenery, createTitleScenery } from "../art/scenery";
import { Weather } from "../art/Weather";
import { SCREEN_HEIGHT, viewWidth } from "../config";
import { ENTER, ESCAPE } from "../profile/controls";
import type { Tally } from "../sim/score";
import { DIM, drawBox, drawCentered, GOLD, WHITE } from "../ui/panels";
import { PanelStack } from "../ui/PanelStack";
import { formatScore } from "../ui/score";
import { useUnits } from "../ui/ScreenLayer";

export interface RunResult {
  won: boolean;
  score: number;
  isHighest: boolean;
  /** The best score, including this one. */
  highest: number;
  tally: Tally;
  /** From 0 to 1. */
  story: number;
}

const BOX = { width: 284, height: 128, top: 72 };

/** What a finished run was worth, and why. */
export class ResultsScene extends Phaser.Scene {
  private weather!: Weather;

  constructor() {
    super("results");
  }

  create(result: RunResult): void {
    useUnits(this);
    createTitleScenery(this);
    this.add.rectangle(0, 0, 2000, SCREEN_HEIGHT, 0x14122b, 0.5).setOrigin(0);
    this.weather = new Weather(this);
    const panels = new PanelStack(this);
    panels.open({
      onKey: (code) => {
        if (code === ENTER || code === ESCAPE) this.scene.start("title");
      },
      draw: (ctx, width) => this.draw(ctx, width, result),
    });
    this.input.keyboard!.on("keydown", (event: KeyboardEvent) => {
      if (!event.repeat) panels.onKey(event.keyCode);
    });
    const redraw = () => panels.redraw();
    this.scale.on("resize", redraw);
    this.events.once("shutdown", () => this.scale.off("resize", redraw));
  }

  override update(time: number): void {
    centerTitleScenery(this);
    this.weather.draw(time, 0, viewWidth(this));
  }

  private draw(ctx: CanvasRenderingContext2D, width: number, result: RunResult): void {
    const { won, score, isHighest, highest, tally, story } = result;
    drawCentered(ctx, won ? "CASTLE TAKEN!" : "GAME OVER", width, 10, GOLD, 3);
    drawCentered(ctx, formatScore(score), width, 32, WHITE, 4);
    drawCentered(ctx, isHighest ? "NEW HIGH SCORE!" : `HIGH SCORE ${formatScore(highest)}`, width, 58, isHighest ? GOLD : DIM, 1);

    const left = Math.floor((width - BOX.width) / 2);
    drawBox(ctx, left, BOX.top, BOX.width, BOX.height);
    const minutes = Math.floor(tally.seconds / 60);
    const seconds = String(Math.floor(tally.seconds % 60)).padStart(2, "0");
    const shotsPerKill = tally.kills > 0 ? (tally.shots / tally.kills).toFixed(1) : "-";
    const bonuses = tally.aimBonus + tally.healthBonus + tally.livesBonus + tally.speedBonus;
    const rows: [label: string, value: string, points: number | undefined][] = [
      ["STORY FINISHED", `${Math.floor(story * 100)}%`, undefined],
      ["ENEMIES BEATEN", `${tally.kills}/${tally.enemies}`, score - bonuses],
      ["SHOTS PER ENEMY", shotsPerKill, tally.aimBonus],
      ["HEALTH LOST", String(Math.round(tally.damageTaken)), tally.healthBonus],
      ["LIVES LOST", String(tally.livesLost), tally.livesBonus],
      ["TIME", `${minutes}:${seconds}`, tally.speedBonus],
    ];
    const right = (text: string, x: number, y: number, color: string) =>
      drawText(ctx, text, x - textWidth(text, 1.5), y, color, 1.5);
    drawText(ctx, "POINTS", left + BOX.width - 14 - textWidth("POINTS", 1), BOX.top + 9, DIM, 1);
    rows.forEach(([label, value, points], i) => {
      const y = BOX.top + 20 + i * 17;
      drawText(ctx, label, left + 14, y, DIM, 1.5);
      right(value, left + 188, y, WHITE);
      if (points !== undefined) right(`+${points}`, left + BOX.width - 14, y, GOLD);
    });
    drawCentered(ctx, "BONUSES COME FROM FINISHED STAGES    ENTER: MAIN MENU", width, 208, WHITE, 1);
  }
}
