import * as Phaser from "phaser";
import { drawText, textWidth, wrap } from "../art/lettering";
import { centerTitleScenery, createTitleScenery } from "../art/scenery";
import { Weather } from "../art/Weather";
import { SCREEN_HEIGHT, viewWidth } from "../config";
import { scoreboard } from "../online/current";
import { ENTER, ESCAPE } from "../profile/controls";
import { MEDAL_POINTS, PRISONER_POINTS } from "../sim/finds";
import { bonusOf, type Rank, type Tally } from "../sim/score";
import { DIM, drawBox, drawCentered, GOLD, WHITE } from "../ui/panels";
import { PanelStack } from "../ui/PanelStack";
import { formatScore } from "../ui/score";
import { useUnits } from "../ui/ScreenLayer";

export interface RunResult {
  won: boolean;
  name: string;
  score: number;
  isHighest: boolean;
  /** The best score, including this one. */
  highest: number;
  tally: Tally;
  /** From 0 to 1. */
  story: number;
  /** Names of the prisoners freed. */
  freed: string[];
  creditsUsed: number;
  /** Only for a finished castle. */
  rank?: Rank;
}

const BOX = { width: 284, height: 121, top: 66, rowHeight: 13 };

/** What a finished run was worth, and why. */
export class ResultsScene extends Phaser.Scene {
  private weather!: Weather;
  /** Among all players, once the shared scoreboard has answered. */
  private place: number | undefined;

  constructor() {
    super("results");
  }

  create(result: RunResult): void {
    useUnits(this);
    this.place = undefined;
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
    let isShown = true;
    this.events.once("shutdown", () => {
      isShown = false;
      this.scale.off("resize", redraw);
    });
    void scoreboard.placeOf(result.name).then((place) => {
      if (!isShown) return;
      this.place = place;
      redraw();
    });
  }

  override update(time: number): void {
    centerTitleScenery(this);
    this.weather.draw(time, 0, viewWidth(this));
  }

  private draw(ctx: CanvasRenderingContext2D, width: number, result: RunResult): void {
    const { won, score, isHighest, highest, tally, story, freed, creditsUsed, rank } = result;
    drawCentered(ctx, won ? "CASTLE TAKEN!" : "GAME OVER", width, 8, GOLD, 3);
    drawCentered(ctx, formatScore(score), width, 28, WHITE, 4);
    const record = isHighest ? "YOUR NEW HIGH SCORE!" : `YOUR HIGH SCORE ${formatScore(highest)}`;
    const place = this.place === undefined ? "" : `    NUMBER ${this.place} OF ALL PLAYERS`;
    drawCentered(ctx, record + place, width, 54, isHighest ? GOLD : DIM, 1);

    const left = Math.floor((width - BOX.width) / 2);
    drawBox(ctx, left, BOX.top, BOX.width, BOX.height);
    const minutes = Math.floor(tally.seconds / 60);
    const seconds = String(Math.floor(tally.seconds % 60)).padStart(2, "0");
    const shotsPerKill = tally.kills > 0 ? (tally.shots / tally.kills).toFixed(1) : "-";
    const forMedals = tally.medals * MEDAL_POINTS;
    const forPrisoners = freed.length * PRISONER_POINTS;
    const rows: [label: string, value: string, points: number | undefined][] = [
      ["STORY FINISHED", `${Math.floor(story * 100)}%`, undefined],
      ["ENEMIES BEATEN", `${tally.kills}/${tally.enemies}`, score - bonusOf(tally) - forMedals - forPrisoners],
      ["SHOTS PER ENEMY", shotsPerKill, tally.aimBonus],
      ["HEALTH LOST", String(Math.round(tally.damageTaken)), tally.healthBonus],
      ["CREDITS USED", String(creditsUsed), tally.livesBonus],
      ["TIME", `${minutes}:${seconds}`, tally.speedBonus],
      ["MEDALS", `${tally.medals}/${tally.medalsHidden}`, forMedals],
      ["PRISONERS", `${freed.length}/${tally.prisoners}`, forPrisoners],
    ];
    const right = (text: string, x: number, y: number, color: string) =>
      drawText(ctx, text, x - textWidth(text, 1.5), y, color, 1.5);
    drawText(ctx, "POINTS", left + BOX.width - 14 - textWidth("POINTS", 1), BOX.top + 6, DIM, 1);
    rows.forEach(([label, value, points], i) => {
      const y = BOX.top + 14 + i * BOX.rowHeight;
      drawText(ctx, label, left + 14, y, DIM, 1.5);
      right(value, left + 188, y, WHITE);
      if (points !== undefined) right(`+${points}`, left + BOX.width - 14, y, GOLD);
    });
    if (rank) {
      drawText(ctx, "RANK", left + BOX.width - 40, 10, DIM, 1.5);
      drawText(ctx, rank, left + BOX.width - 39, 22, GOLD, 7);
    }
    if (freed.length > 0) {
      wrap(`FREED: ${freed.join(", ")}`, BOX.width, 1).forEach((line, i) => drawCentered(ctx, line, width, 192 + i * 8, GOLD, 1));
    }
    drawCentered(ctx, "BONUSES COME FROM FINISHED STAGES    ENTER: MAIN MENU", width, 213, WHITE, 1);
  }
}
