import { drawText, textWidth } from "../art/lettering";
import type { Scoreboard } from "../online/Scoreboard";
import { ENTER, ESCAPE, LEFT, RIGHT } from "../profile/controls";
import { MOST_SCORES, type ScoreEntry } from "../profile/profile";
import { GUNS } from "../sim/guns";
import { DIM, drawBox, drawCentered, GOLD, WHITE } from "./panels";
import type { Panel } from "./PanelStack";

export function formatScore(score: number): string {
  return String(score).padStart(6, "0");
}

const STORY_BAR = { width: 84, height: 5 };

/** How far the hero has come in the castle, with a notch where each stage begins. */
export function drawStory(ctx: CanvasRenderingContext2D, width: number, percent: number, stages: number): void {
  const left = Math.floor((width - STORY_BAR.width) / 2);
  const top = 10;
  ctx.fillStyle = "#14122b";
  ctx.fillRect(left - 1.5, top - 1.5, STORY_BAR.width + 3, STORY_BAR.height + 3);
  ctx.fillStyle = "#3a3560";
  ctx.fillRect(left, top, STORY_BAR.width, STORY_BAR.height);
  ctx.fillStyle = GOLD;
  ctx.fillRect(left, top, (STORY_BAR.width * percent) / 100, STORY_BAR.height);
  ctx.fillStyle = "#14122b";
  for (let i = 1; i < stages; i++) ctx.fillRect(left + (STORY_BAR.width * i) / stages - 0.5, top, 1, STORY_BAR.height);
  const [label, value] = ["STORY ", `${percent}%`];
  const start = (width - textWidth(label + value)) / 2;
  drawText(ctx, label, start, top + 9, DIM);
  drawText(ctx, value, start + label.length * 4, top + 9, WHITE);
}

const TABLE = { width: 284, height: 204, top: 10, rowHeight: 15 };
/** Where each column starts, or ends for numbers. */
const COLUMNS = { place: 26, name: 36, gun: 100, story: 212, score: 270 };

/** The best players of all and the best runs in this browser, from the main menu. */
export class ScoresPanel implements Panel {
  private showsEveryone: boolean;
  private state: "asking" | "here" | "unreachable" = "asking";

  constructor(
    private readonly own: readonly ScoreEntry[],
    private readonly scoreboard: Scoreboard,
    redraw: () => void,
    private readonly close: () => void,
  ) {
    this.showsEveryone = scoreboard.isOn;
    if (!scoreboard.isOn) return;
    void scoreboard.load().then((worked) => {
      this.state = worked ? "here" : "unreachable";
      redraw();
    });
  }

  onKey(code: number): void {
    if (code === ENTER || code === ESCAPE) this.close();
    else if ((code === LEFT || code === RIGHT) && this.scoreboard.isOn) this.showsEveryone = !this.showsEveryone;
  }

  draw(ctx: CanvasRenderingContext2D, width: number): void {
    const { top, height, rowHeight } = TABLE;
    const left = Math.floor((width - TABLE.width) / 2);
    drawBox(ctx, left, top, TABLE.width, height);
    const { isOn } = this.scoreboard;
    const scores = this.showsEveryone ? this.scoreboard.best : this.own;
    drawCentered(ctx, !isOn ? "BEST SCORES" : this.showsEveryone ? "< EVERYONE'S BEST >" : "< YOUR BEST >", width, top + 9, GOLD, 2);
    const text = (value: string, x: number, y: number, color: string, scale = 1.5) =>
      drawText(ctx, value, left + x, y, color, scale);
    const endingAt = (value: string, x: number, y: number, color: string, scale = 1.5) =>
      text(value, x - textWidth(value, scale), y, color, scale);

    text("NAME", COLUMNS.name, top + 26, DIM, 1);
    text("GUN", COLUMNS.gun, top + 26, DIM, 1);
    endingAt("STORY", COLUMNS.story, top + 26, DIM, 1);
    endingAt("SCORE", COLUMNS.score, top + 26, DIM, 1);
    for (let i = 0; i < MOST_SCORES; i++) {
      const entry = scores[i];
      const y = top + 37 + i * rowHeight;
      const color = i === 0 && entry ? GOLD : entry ? WHITE : DIM;
      endingAt(String(i + 1), COLUMNS.place, y, color);
      text(entry?.name ?? "-", COLUMNS.name, y, color);
      if (!entry) continue;
      text(entry.gun ? GUNS[entry.gun].name : "-", COLUMNS.gun, y, color);
      endingAt(entry.story === undefined ? "-" : `${Math.floor(entry.story * 100 + 1e-6)}%`, COLUMNS.story, y, color);
      endingAt(formatScore(entry.score), COLUMNS.score, y, color);
    }
    drawCentered(ctx, this.hint(scores.length === 0), width, top + height - 12, DIM, 1);
  }

  private hint(isEmpty: boolean): string {
    const back = this.scoreboard.isOn ? "ARROWS: SWITCH LIST    ENTER: BACK" : "ENTER: BACK";
    if (this.showsEveryone && this.state === "asking" && isEmpty) return `LOADING...    ${back}`;
    if (this.showsEveryone && this.state === "unreachable") return `CAN'T REACH THE LIST    ${back}`;
    return isEmpty ? `FINISH A RUN TO GET ON THE LIST    ${back}` : back;
  }
}
