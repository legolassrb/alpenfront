import * as Phaser from "phaser";
import { addLogoLetter, drawText, LOGO_ADVANCE, LOGO_TEXT, LOGO_WIDTH, textWidth } from "../art/lettering";
import { centerTitleScenery, createTitleScenery, TITLE_SKY_ABOVE, type TitleScenery } from "../art/scenery";
import { Weather } from "../art/Weather";
import { Jukebox } from "../audio/Jukebox";
import { MAX_SCREEN_WIDTH, snapToCanvas, viewWidth } from "../config";
import { scoreboard } from "../online/current";
import { profile } from "../profile/current";
import type { DemoPlace } from "../sim/demo";
import { openOptions } from "../ui/options";
import { ControlsPanel, DIM, drawCentered, GOLD, MenuPanel, WHITE, type MenuItem } from "../ui/panels";
import { PanelStack, type Panel } from "../ui/PanelStack";
import { formatScore, ScoresPanel } from "../ui/score";
import { useUnits } from "../ui/ScreenLayer";
import { Skirmish } from "./Skirmish";

/** When each part of the intro starts and ends, in seconds. */
const INTRO = {
  descent: [0.3, 2.7],
  letters: [1.7, 2.95],
  menu: [3.1, 3.6],
} as const;
const LETTER_FALL_SECONDS = 0.34;
const LOGO_Y = 37;
const LOGO_DEPTH = 40;
const MENU = { left: 14, top: 116, boxWidth: 128 };
const MAX_FRAME_SECONDS = 0.1;

/** The landing screen. It opens by sinking from the night sky to the castle, where a fight breaks out. */
export class TitleScene extends Phaser.Scene {
  private panels!: PanelStack;
  private weather!: Weather;
  private scenery!: TitleScenery;
  private skirmish!: Skirmish;
  private letters: Phaser.GameObjects.Image[] = [];
  private sparkle!: Phaser.GameObjects.Graphics;
  private introTime = 0;
  /** The intro plays once per visit, not on every return to the menu. */
  private hasPlayedIntro = false;

  constructor() {
    super("title");
  }

  create(): void {
    useUnits(this);
    this.introTime = this.hasPlayedIntro ? Infinity : 0;
    this.scenery = createTitleScenery(this);
    // The hero runs in during the intro, and is already in place on later visits.
    const start = this.hasPlayedIntro ? this.fightPlace().home : this.viewLeft - 20;
    this.skirmish = new Skirmish(this, profile.look, start, () => this.fightPlace());
    this.weather = new Weather(this);
    this.letters = [...LOGO_TEXT].map((letter) => addLogoLetter(this, letter).setScrollFactor(0).setDepth(LOGO_DEPTH));
    this.sparkle = this.add.graphics().setScrollFactor(0).setDepth(LOGO_DEPTH + 1);
    this.panels = new PanelStack(this);
    this.panels.open(this.mainMenu());
    Jukebox.of(this).playMusic("menu");
    void scoreboard.send();
    void scoreboard.load().then(() => this.redrawIfShown());
    if (!this.hasPlayedIntro) this.cameras.main.fadeIn(700);

    this.input.keyboard!.on("keydown", (event: KeyboardEvent) => this.onKey(event.keyCode));
    const redraw = () => this.panels.redraw();
    this.scale.on("resize", redraw);
    this.events.once("shutdown", () => this.scale.off("resize", redraw));
  }

  /** The scoreboard may answer after the player has gone on to another screen. */
  private redrawIfShown(): void {
    if (this.scene.isActive()) this.panels.redraw();
  }

  override update(time: number, delta: number): void {
    const seconds = Math.min(delta / 1000, MAX_FRAME_SECONDS);
    const wasPlaying = this.isIntroPlaying;
    this.introTime += seconds;
    if (wasPlaying && !this.isIntroPlaying) this.hasPlayedIntro = true;

    centerTitleScenery(this);
    const descent = Phaser.Math.Easing.Cubic.InOut(this.introProgress("descent"));
    this.cameras.main.scrollY = snapToCanvas(-TITLE_SKY_ABOVE * (1 - descent));
    this.scenery.animate(time);
    if (descent > 0.55) this.skirmish.update(seconds, time);
    this.drawLogo(time);
    this.weather.draw(time, 0, viewWidth(this));
    if (wasPlaying && this.introTime > INTRO.menu[0]) this.panels.redraw();
  }

  /** The left edge of the picture, which shows the middle of a view drawn at full width. */
  private get viewLeft(): number {
    return (MAX_SCREEN_WIDTH - viewWidth(this)) / 2;
  }

  /** The hero stands clear of the menu, but near enough to the edge for enemies to reach him quickly. */
  private fightPlace(): DemoPlace {
    const right = this.viewLeft + viewWidth(this);
    return { home: Math.max(this.viewLeft + 165, right - 190), entry: right + 14 };
  }

  private get isIntroPlaying(): boolean {
    return this.introTime < INTRO.menu[1];
  }

  private introProgress(part: keyof typeof INTRO): number {
    const [start, end] = INTRO[part];
    return Phaser.Math.Clamp((this.introTime - start) / (end - start), 0, 1);
  }

  /** Any key skips the intro. After that, keys go to the menu. */
  private onKey(code: number): void {
    if (this.isIntroPlaying) {
      this.introTime = Infinity;
      this.hasPlayedIntro = true;
      this.cameras.main.resetFX();
      this.panels.redraw();
    } else {
      this.panels.onKey(code);
    }
  }

  /** Letters drop in one after another and bounce. Later, a glint runs across them now and then. */
  private drawLogo(time: number): void {
    const left = (viewWidth(this) - LOGO_WIDTH) / 2;
    const [start, end] = INTRO.letters;
    const gap = (end - start - LETTER_FALL_SECONDS) / (LOGO_TEXT.length - 1);
    this.sparkle.clear();
    this.letters.forEach((letter, i) => {
      const age = this.introTime - start - i * gap;
      const landed = Phaser.Math.Clamp(age / LETTER_FALL_SECONDS, 0, 1);
      const x = left + i * LOGO_ADVANCE + LOGO_ADVANCE / 2 - 1.5;
      const y = LOGO_Y - (1 - Phaser.Math.Easing.Bounce.Out(landed)) * 90;
      letter.setPosition(snapToCanvas(x), snapToCanvas(y)).setVisible(age > 0 && this.panels.depth === 1);
      const flash = Math.max(1 - (age - LETTER_FALL_SECONDS * 0.36) / 0.3, 0);
      const sweep = Math.max(1 - Math.abs(((time / 1000) % 6) * 9 - i - 2), 0);
      const glint = letter.visible ? (landed < 0.36 ? 0 : Math.min(1, Math.max(flash, sweep))) : 0;
      if (glint > 0) this.drawGlint(x - 5 + (i % 3) * 5, y - 10, glint * 7);
    });
  }

  private drawGlint(x: number, y: number, size: number): void {
    this.sparkle.fillStyle(0xffffff, 0.95);
    this.sparkle.fillTriangle(x - size, y, x, y - size * 0.13, x + size, y).fillTriangle(x - size, y, x, y + size * 0.13, x + size, y);
    this.sparkle.fillTriangle(x, y - size, x - size * 0.13, y, x, y + size).fillTriangle(x, y - size, x + size * 0.13, y, x, y + size);
  }

  private mainMenu(): Panel {
    const { run } = profile;
    const items: MenuItem[] = [
      { label: () => "NEW RUN", select: () => (run ? this.panels.open(this.replaceMenu()) : this.newRun()) },
      { label: () => "SCORES", select: () => this.panels.open(new ScoresPanel(profile.scores, scoreboard, () => this.redrawIfShown(), () => this.panels.close())) },
      { label: () => "CONTROLS", select: () => this.panels.open(new ControlsPanel(() => this.panels.close())) },
      { label: () => "OPTIONS", select: () => openOptions(this, this.panels) },
    ];
    if (run) items.unshift({ label: () => "CONTINUE", select: () => this.scene.start(run.offer ? "upgrade" : "stage", run) });

    const menu = new MenuPanel({ items, ...MENU, onEscape: () => {} });
    return {
      onKey: (code) => menu.onKey(code),
      draw: (ctx, width) => {
        // The menu slides in from the left at the end of the intro.
        const arrived = Phaser.Math.Easing.Back.Out(this.introProgress("menu"));
        if (arrived === 0) return;
        ctx.save();
        ctx.translate((arrived - 1) * (MENU.left + MENU.boxWidth), 0);
        menu.draw(ctx, width);
        ctx.restore();
        // Whichever is higher: the best of everyone, or a run of this browser that isn't there yet.
        const [best] = [...scoreboard.best.slice(0, 1), ...profile.scores.slice(0, 1)].sort((a, b) => b.score - a.score);
        ctx.globalAlpha = Math.min(1, arrived);
        const parts = [["HIGH SCORE ", GOLD], [formatScore(best?.score ?? 0), WHITE], [best ? ` ${best.name}` : "", GOLD]] as const;
        let x = (width - textWidth(parts.map(([text]) => text).join(""), 2)) / 2;
        for (const [text, color] of parts) {
          drawText(ctx, text, x, 5, color, 2);
          x += text.length * 8;
        }
        ctx.globalAlpha = 1;
        if (this.isIntroPlaying) return;
        drawCentered(ctx, "ARROWS: MOVE    ENTER: SELECT", width, 214, WHITE, 1);
        const version = `V${__VERSION__}`;
        drawText(ctx, version, width - textWidth(version, 1) - 6, 214, DIM, 1);
      },
    };
  }

  private replaceMenu(): Panel {
    const back = () => this.panels.close();
    return new MenuPanel({
      title: "REPLACE SAVED RUN?",
      items: [
        { label: () => "NO", select: back },
        { label: () => "YES", select: () => this.newRun() },
      ],
      onEscape: back,
    });
  }

  private newRun(): void {
    this.scene.start("hero");
  }
}
