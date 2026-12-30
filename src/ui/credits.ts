import { ENTER, ESCAPE } from "../profile/controls";
import { DIM, drawBox, drawCentered, GOLD, WHITE } from "./panels";
import type { Panel } from "./PanelStack";

const COUNTDOWN_SECONDS = 10;
/** Keys are ignored for a moment, because the player may still be pressing them from the fight. */
const WAIT_SECONDS = 0.5;

/** Counts down when the hero falls, as arcades do, while the player decides whether to use a credit. */
export class CreditPanel implements Panel {
  private seconds = 0;

  constructor(
    private readonly credits: number,
    private readonly answer: (usesCredit: boolean) => void,
  ) {}

  /** Returns whether the number on screen has changed. */
  advance(seconds: number): boolean {
    const before = this.left;
    this.seconds += seconds;
    if (this.seconds >= COUNTDOWN_SECONDS) this.answer(false);
    return this.left !== before;
  }

  onKey(code: number): void {
    if (this.seconds < WAIT_SECONDS) return;
    if (code === ENTER) this.answer(true);
    else if (code === ESCAPE) this.answer(false);
  }

  draw(ctx: CanvasRenderingContext2D, width: number): void {
    const boxWidth = 236;
    drawBox(ctx, Math.floor((width - boxWidth) / 2), 58, boxWidth, 100);
    drawCentered(ctx, "USE A CREDIT?", width, 70, GOLD, 3);
    drawCentered(ctx, String(this.left), width, 93, WHITE, 5);
    drawCentered(ctx, `CREDITS LEFT: ${this.credits}`, width, 126, WHITE, 1.5);
    drawCentered(ctx, "ENTER: CARRY ON WITH FULL HEALTH    ESC: GIVE UP", width, 142, DIM, 1);
  }

  private get left(): number {
    return Math.max(0, Math.ceil(COUNTDOWN_SECONDS - this.seconds) - 1);
  }
}
