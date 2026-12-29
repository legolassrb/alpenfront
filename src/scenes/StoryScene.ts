import * as Phaser from "phaser";
import { BARS, Film, type Lead } from "../art/Film";
import { drawText, textWidth, wrap } from "../art/lettering";
import { STORIES, type StoryId, type StoryScene as Scene } from "../art/story";
import { Jukebox } from "../audio/Jukebox";
import { SCREEN_HEIGHT, ZOOM } from "../config";
import { ENTER, ESCAPE } from "../profile/controls";
import { DEFAULT_NAME, type Look } from "../profile/look";
import type { GunId } from "../sim/guns";
import { DIM, drawCentered, GOLD, WHITE } from "../ui/panels";
import { ScreenLayer, useUnits } from "../ui/ScreenLayer";

export interface StoryData {
  story: StoryId;
  look: Look;
  gun: GunId;
  /** Where the game goes on after the last scene. */
  next: { scene: string; data: object };
  /** Which scene of the story to play, starting from 0. */
  part?: number;
}

const FADE_MS = 260;
const LETTERS_PER_SECOND = 34;
const LINE_HEIGHT = 13;
const TEXT_SCALE = 2;
const WORDS_DEPTH = 100;
const MAX_FRAME_SECONDS = 0.05;
/** Keys are ignored for a moment, because the player may still be holding them from the fight. */
const WAIT_SECONDS = 0.35;

/** Plays the story as a short film, scene by scene. Each scene starts this Phaser scene afresh. */
export class StoryScene extends Phaser.Scene {
  private story!: StoryData;
  private part = 0;
  private film!: Film;
  private act!: () => void;
  private words!: ScreenLayer;
  private lettersShown = -1;
  private isLeaving = false;

  constructor() {
    super("story");
  }

  create(story: StoryData): void {
    useUnits(this);
    this.story = story;
    this.part = story.part ?? 0;
    this.lettersShown = -1;
    this.isLeaving = false;
    this.cameras.main.setBackgroundColor(0x14122b);

    const jukebox = Jukebox.of(this);
    this.film = new Film(this, this.lead, (sound) => jukebox.play(sound));
    if (this.scenario.music) jukebox.playMusic(this.scenario.music);
    this.act = this.scenario.play(this.film);
    this.addWords();
    this.cameras.main.fadeIn(FADE_MS, 20, 18, 43);

    this.input.keyboard!.on("keydown", (event: KeyboardEvent) => {
      if (event.repeat || (this.part === 0 && this.film.time < WAIT_SECONDS)) return;
      if (event.keyCode === ESCAPE) this.leave();
      else if (event.keyCode === ENTER) this.goOn();
    });
    const redraw = () => (this.lettersShown = -1);
    this.scale.on("resize", redraw);
    this.events.once("shutdown", () => this.scale.off("resize", redraw));
  }

  override update(_: number, delta: number): void {
    this.film.advance(Math.min(delta / 1000, MAX_FRAME_SECONDS));
    this.act();
    this.typeWords();
    if (this.film.time >= this.scenario.seconds) this.goOn();
  }

  private get scenario(): Scene {
    return STORIES[this.story.story][this.part]!;
  }

  private get lead(): Lead {
    const { look, gun } = this.story;
    return { look, gun, name: look.name || DEFAULT_NAME };
  }

  /** A second camera shows the words, so that they stay put while the first one moves and zooms. */
  private addWords(): void {
    const scenery = [...this.children.list];
    this.words = new ScreenLayer(this, "story-words", WORDS_DEPTH);
    const layer = this.children.list.filter((child) => !scenery.includes(child));
    this.cameras.main.ignore(layer);
    this.cameras.add(0, 0, this.scale.width, this.scale.height).setOrigin(0).setZoom(ZOOM).ignore(scenery);
  }

  /** Letters appear one after another. */
  private typeWords(): void {
    const { text, speaker } = this.scenario;
    const { name } = this.lead;
    const line = text.replace("{name}", name).toUpperCase();
    const shown = Math.min(line.length, Math.floor(Math.max(0, this.film.time - 0.3) * LETTERS_PER_SECOND));
    if (shown === this.lettersShown) return;
    this.lettersShown = shown;
    this.words.draw((ctx, width) => {
      ctx.fillStyle = "#0c0a1c";
      ctx.fillRect(0, 0, width, BARS.top);
      ctx.fillRect(0, SCREEN_HEIGHT - BARS.bottom, width, BARS.bottom);
      const lines = wrap(line, width - 24, TEXT_SCALE);
      const saying = speaker?.replace("{name}", name).toUpperCase();
      const top = SCREEN_HEIGHT - BARS.bottom + (saying ? 13 : lines.length > 1 ? 7 : 13);
      if (saying) drawCentered(ctx, saying, width, SCREEN_HEIGHT - BARS.bottom + 5, GOLD, 1);
      let left = shown;
      lines.forEach((words, i) => {
        // Placed as if complete, so that the line doesn't move while it is typed.
        const x = Math.floor((width - textWidth(words, TEXT_SCALE)) / 2);
        drawText(ctx, words.slice(0, Math.max(0, left)), x, top + i * LINE_HEIGHT, WHITE, TEXT_SCALE);
        left -= words.length + 1;
      });
      const hint = "ENTER: NEXT    ESC: SKIP";
      drawText(ctx, hint, width - textWidth(hint, 1) - 8, 8, DIM, 1);
    });
  }

  private goOn(): void {
    if (this.isLeaving) return;
    const part = this.part + 1;
    if (part >= STORIES[this.story.story].length) return this.leave();
    this.isLeaving = true;
    this.scene.restart({ ...this.story, part });
  }

  private leave(): void {
    this.isLeaving = true;
    const { scene, data } = this.story.next;
    this.scene.start(scene, data);
  }
}
