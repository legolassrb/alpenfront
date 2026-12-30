import * as Phaser from "phaser";
import { Birds } from "../art/Birds";
import { createCastleScenery } from "../art/castleScenery";
import { drawText, textWidth } from "../art/lettering";
import { createPathScenery, type StageScenery } from "../art/scenery";
import { Weather } from "../art/Weather";
import { WorldView } from "../art/WorldView";
import { Jukebox, type Music } from "../audio/Jukebox";
import { snapToCanvas, STEP_SECONDS, viewWidth } from "../config";
import { ACTIONS, ENTER, ESCAPE, keyName, type Action } from "../profile/controls";
import { scoreboard } from "../online/current";
import { profile } from "../profile/current";
import { DEFAULT_NAME } from "../profile/look";
import type { SavedRun } from "../profile/profile";
import { CASTLE, storyProgress, type CastleStage, type StageId } from "../sim/castle";
import { COMMANDER_HEALTH } from "../sim/commander";
import { addTallies, rankOf } from "../sim/score";
import { groundAt } from "../sim/stage";
import { offerUpgrades } from "../sim/upgrades";
import {
  createWorld,
  declineCredit,
  progressInto,
  STARTING_CREDITS,
  stepWorld,
  useCredit,
  type RunProgress,
  type World,
} from "../sim/world";
import { CreditPanel } from "../ui/credits";
import { drawHealth, LoadoutPanel } from "../ui/loadout";
import { openOptions } from "../ui/options";
import { ControlsPanel, DIM, drawBox, drawCentered, GOLD, MenuPanel, WHITE } from "../ui/panels";
import { PanelStack } from "../ui/PanelStack";
import { drawStory, formatScore } from "../ui/score";
import { ScreenLayer, useUnits } from "../ui/ScreenLayer";
import type { StoryData } from "./StoryScene";
import type { RunResult } from "./ResultsScene";

/** A long pause between frames, such as a hidden tab, must not fast-forward the game. */
const MAX_FRAME_SECONDS = 0.1;
const FADE_MS = 420;
const TITLE_CARD_SECONDS = 2.6;
/** Where the ground stays on screen while the hero climbs. */
const CLIMB_GROUND_Y = 168;
/** The least distance kept between the hero and the edge of the screen during the boss fight. */
const HERO_MARGIN = 50;
const HUD_DEPTH = 50;

const MUSIC: Record<StageId, Music> = {
  path: "path",
  courtyard: "castle",
  gates: "castle",
  cellars: "keep",
  hallway: "keep",
  armory: "castle",
  library: "keep",
  stairs: "keep",
  ramparts: "castle",
  clockTower: "keep",
  throne: "boss",
};

/** A new run has no progress yet. */
type StageData = Omit<SavedRun, "progress" | "offer"> & { progress?: RunProgress };

/** How much of the shake is left after a second. */
const SHAKE_FADE = 0.0004;

/** Plays one stage: reads the keyboard, steps the simulation and draws the result. */
export class StageScene extends Phaser.Scene {
  private run!: StageData;
  private position = 0;
  /** The farthest point reached in the story, from 0 to 1. */
  private story = 0;
  private result: RunResult | undefined;
  private world!: World;
  private savedProgress: RunProgress | undefined;
  private unspentSeconds = 0;

  private readonly heldKeys = new Set<number>();
  /** Keys pressed since the last step, so that a quick tap between frames still counts. */
  private readonly tappedKeys = new Set<number>();

  /** Milliseconds of play, which stand still while the game is paused. */
  private playTime = 0;

  private view!: WorldView;
  private commanderFell = false;
  private scenery!: StageScenery;
  private birds!: Birds;
  private jukebox!: Jukebox;
  private freeze = 0;
  private shake = 0;
  private weather!: Weather;
  private panels!: PanelStack;
  /** The question asked when the hero falls, while it is open. */
  private creditPanel: CreditPanel | undefined;
  private hud!: ScreenLayer;
  private hudContents = "";

  constructor() {
    super("stage");
  }

  /** Starts a new run, continues a saved one, or moves on to the next stage. */
  create(run: StageData): void {
    useUnits(this);
    this.run = run;
    this.position = run.stage;
    this.story = 0;
    this.result = undefined;
    const { id, stage } = this.current;
    this.world = createWorld(stage, run.progress, run, Math.random);
    this.savedProgress = undefined;
    this.unspentSeconds = 0;
    this.playTime = 0;
    this.heldKeys.clear();
    this.tappedKeys.clear();

    this.freeze = 0;
    this.shake = 0;
    this.commanderFell = false;
    this.jukebox = Jukebox.of(this);
    this.jukebox.playMusic(MUSIC[id]);

    this.scenery = id === "path" ? createPathScenery(this, stage) : createCastleScenery(this, id, stage);
    this.birds = new Birds(this, this.scenery.perches);
    this.weather = new Weather(this, this.scenery.chimneys, this.scenery.storm);
    this.view = new WorldView(this, this.world, {
      look: run.look,
      outdoors: this.scenery.outdoors,
      lamps: this.scenery.lamps,
      onSound: (sound) => this.jukebox.play(sound),
    });
    this.hud = new ScreenLayer(this, "hud", HUD_DEPTH);
    this.hudContents = "";
    this.panels = new PanelStack(this);
    this.creditPanel = undefined;
    this.listen();
    this.cameras.main.fadeIn(FADE_MS);
  }

  private get current(): CastleStage {
    return CASTLE[this.position]!;
  }

  private get next(): CastleStage | undefined {
    return CASTLE[this.position + 1];
  }

  override update(time: number, delta: number): void {
    if (this.creditPanel?.advance(Math.min(delta / 1000, MAX_FRAME_SECONDS))) this.panels.redraw();
    if (!this.panels.isOpen) this.play(Math.min(delta / 1000, MAX_FRAME_SECONDS));
    this.scenery.sway(time);
    this.moveCamera(this.playTime);
    this.view.show(this.playTime, time, this.world.status === "cleared" && !this.next);
    if (this.scenery.outdoors) {
      this.birds.draw(time, viewWidth(this));
      this.weather.draw(time, this.cameras.main.scrollX, viewWidth(this));
    }
    this.drawHud();
  }

  /** Moves the action on, unless a hit has frozen it for a moment. */
  private play(seconds: number): void {
    this.shake *= SHAKE_FADE ** seconds;
    this.view.advanceEffects(seconds);
    if (this.freeze > 0) {
      this.freeze -= seconds;
      return;
    }
    const { status } = this.world;
    this.advance(seconds);
    this.playTime += seconds * 1000;
    this.view.advance(seconds);
    this.birds.advance(seconds, this.world.hero.x);
    this.showImpacts();
    this.story = Math.max(this.story, storyProgress(this.position, this.world));
    if (this.world.commander?.state === "dying" && !this.commanderFell) {
      this.commanderFell = true;
      this.jukebox.stopMusic();
      this.jukebox.play("commander-down");
    }
    this.saveRun();
    if (status === "playing" && this.world.status !== "playing") this.finish();
  }

  /** Counts the score as soon as the run ends, in case the player closes the game on the last screen. */
  private endRun(): void {
    const { score, status, gun, freed, credits } = this.world;
    const tally = addTallies(this.world.total, this.world.tally);
    const won = status === "cleared";
    const creditsUsed = STARTING_CREDITS - credits;
    const name = this.run.look.name || DEFAULT_NAME;
    const isHighest = profile.recordScore({ score, name, gun, story: this.story });
    void scoreboard.send();
    const highest = profile.scores[0]?.score ?? score;
    const rank = won ? rankOf(tally, freed.length, creditsUsed, CASTLE.length) : undefined;
    this.result = { won, name, score, isHighest, highest, tally, story: this.story, freed, creditsUsed, rank };
  }

  /** Tells how the run ended, then shows what it was worth. */
  private showEnding(result: RunResult): void {
    const { look, gun } = this.run;
    const story = result.won ? "victory" : "defeat";
    const ending: StoryData = { story, look, gun, next: { scene: "results", data: result } };
    this.scene.start("story", ending);
  }

  private showImpacts(): void {
    const { freeze, shake } = this.view.showImpacts();
    this.freeze = Math.max(this.freeze, freeze);
    if (profile.screenShake) this.shake = Math.max(this.shake, shake);
  }

  private finish(): void {
    if (this.world.status === "offeringCredit") return this.offerCredit();
    if (this.isOver) this.endRun();
    if (this.world.status === "gameOver") {
      this.jukebox.stopMusic();
      this.jukebox.play("game-over");
    } else if (this.next) {
      this.enterNextStage(this.next);
    } else {
      this.jukebox.playMusic("victory");
    }
  }

  private offerCredit(): void {
    this.jukebox.setQuiet(true);
    this.jukebox.play("pause");
    this.creditPanel = new CreditPanel(this.world.credits, (usesCredit) => {
      this.creditPanel = undefined;
      this.panels.close();
      this.tappedKeys.clear();
      this.jukebox.setQuiet(false);
      if (usesCredit) {
        useCredit(this.world);
      } else {
        declineCredit(this.world);
        this.saveRun();
        this.finish();
      }
    });
    this.panels.open(this.creditPanel);
  }

  /** Saves the arrival at the next stage with an offer of upgrades, then fades into that choice. */
  private enterNextStage({ stage }: CastleStage): void {
    const run: SavedRun = {
      ...this.run,
      stage: this.position + 1,
      progress: progressInto(stage, this.world),
      offer: offerUpgrades(this.run.upgrades),
    };
    profile.run = run;
    this.jukebox.play("checkpoint");
    const camera = this.cameras.main;
    camera.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => this.scene.start("upgrade", { ...run, bonus: this.world.tally }));
    camera.fadeOut(FADE_MS);
  }

  /** Whether the run is over, either way. */
  private get isOver(): boolean {
    return this.world.status === "gameOver" || (this.world.status === "cleared" && !this.next);
  }

  private listen(): void {
    const keyboard = this.input.keyboard!;
    keyboard.on("keydown", (event: KeyboardEvent) => this.onKeyDown(event));
    keyboard.on("keyup", (event: KeyboardEvent) => this.heldKeys.delete(event.keyCode));

    const redraw = () => this.panels.redraw();
    const releaseKeys = () => this.heldKeys.clear();
    this.scale.on("resize", redraw);
    this.game.events.on("blur", releaseKeys);
    this.events.once("shutdown", () => {
      this.forgetPictures();
      this.scale.off("resize", redraw);
      this.game.events.off("blur", releaseKeys);
    });
  }

  /** Drops the wide pictures that only this stage uses. All ten stages together would fill the graphics memory. */
  private forgetPictures(): void {
    for (const key of this.textures.getTextureKeys()) {
      if (key.startsWith(`${this.current.id}-`)) this.textures.remove(key);
    }
  }

  private onKeyDown(event: KeyboardEvent): void {
    const code = event.keyCode;
    this.heldKeys.add(code);
    if (this.panels.isOpen) {
      this.panels.onKey(code);
    } else if (code === ENTER || code === ESCAPE) {
      if (event.repeat) return;
      if (this.world.status === "playing") this.openPauseMenu();
      else if (this.result) this.showEnding(this.result);
    } else {
      this.tappedKeys.add(code);
    }
  }

  private openPauseMenu(): void {
    const resume = () => {
      this.panels.close();
      this.jukebox.setQuiet(false);
      this.jukebox.play("resume");
    };
    this.jukebox.setQuiet(true);
    this.jukebox.play("pause");
    this.tappedKeys.clear();
    this.panels.open(
      new MenuPanel({
        title: "PAUSED",
        items: [
          { label: () => "RESUME", select: resume },
          { label: () => "UPGRADES", select: () => this.panels.open(new LoadoutPanel(this.run, () => this.panels.close())) },
          { label: () => "CONTROLS", select: () => this.panels.open(new ControlsPanel(() => this.panels.close())) },
          { label: () => "OPTIONS", select: () => openOptions(this, this.panels) },
          { label: () => "EXIT TO MAIN MENU", select: () => this.exit() },
        ],
        onEscape: resume,
      }),
    );
  }

  private exit(): void {
    this.scene.start("title");
  }

  private advance(seconds: number): void {
    const { controls } = profile;
    const isActive = (action: Action) =>
      this.heldKeys.has(controls[action]) || this.tappedKeys.has(controls[action]);
    const input = Object.fromEntries(ACTIONS.map((action) => [action, isActive(action)])) as Record<Action, boolean>;

    this.unspentSeconds += seconds;
    while (this.unspentSeconds >= STEP_SECONDS) {
      stepWorld(this.world, input, STEP_SECONDS);
      this.unspentSeconds -= STEP_SECONDS;
      this.tappedKeys.clear();
    }
  }

  /** Saves at each new checkpoint, and removes the save once the run is over. */
  private saveRun(): void {
    if (this.world.status === "cleared" && this.next) return;
    const progress = this.isOver ? undefined : this.world.progress;
    if (progress === this.savedProgress) return;
    if (progress && this.savedProgress) this.jukebox.play("checkpoint");
    this.savedProgress = progress;
    profile.run = progress && { ...this.run, progress };
  }

  private moveCamera(time: number): void {
    const width = viewWidth(this);
    const farthest = Math.max(this.world.stage.width - width, 0);
    const strength = this.shake > 0.4 ? this.shake : 0;
    const left = Phaser.Math.Clamp(this.viewLeft(width), 0, farthest) + Math.sin(time * 0.9) * strength;
    const camera = this.cameras.main;
    camera.scrollX = snapToCanvas(Phaser.Math.Clamp(left, 0, farthest));
    camera.scrollY = snapToCanvas(this.climbY() + Math.abs(Math.sin(time * 0.7)) * strength);
  }

  /** Looks ahead of the hero, or keeps both the hero and the commander in view. */
  private viewLeft(width: number): number {
    const { hero, commander } = this.world;
    if (!commander) return hero.x - width * 0.4;
    const between = (hero.x + commander.x - width) / 2;
    return Phaser.Math.Clamp(between, hero.x - width + HERO_MARGIN, hero.x - HERO_MARGIN);
  }

  /** How far the camera has moved up to keep the ground around the hero in view. */
  private climbY(): number {
    const { hero, stage } = this.world;
    const around = [-60, -30, 0, 30, 60].map((offset) => groundAt(stage, hero.x + offset));
    return Math.min(0, around.reduce((sum, y) => sum + y, 0) / around.length - CLIMB_GROUND_Y);
  }

  private drawHud(): void {
    const { score, credits, status, commander, hero, stats, bombs, tally } = this.world;
    const width = viewWidth(this);
    const showsTitle = status === "playing" && this.playTime < TITLE_CARD_SECONDS * 1000;
    const bossHealth = commander && commander.state !== "waiting" ? Math.max(0, commander.health) : undefined;
    const percent = Math.floor(this.story * 100 + 1e-6);
    const contents = [width, percent, score, credits, status, showsTitle, bossHealth, hero.health, bombs, tally.medals].join("|");
    if (contents === this.hudContents) return;
    this.hudContents = contents;

    this.hud.draw((ctx) => {
      drawText(ctx, this.run.look.name || DEFAULT_NAME, 8, 8, GOLD, 2);
      drawHealth(ctx, 9.5, 22, hero.health, stats.maxHealth);
      drawText(ctx, formatScore(score), 8, 35, WHITE, 2);
      drawStory(ctx, width, percent, CASTLE.length);
      const creditsText = `CREDITS ${credits}`;
      drawText(ctx, creditsText, width - textWidth(creditsText, 2) - 8, 8, GOLD, 2);
      if (stats.bombs > 0) {
        const bombsText = `BOMBS ${bombs}`;
        drawText(ctx, bombsText, width - textWidth(bombsText, 2) - 8, 21, WHITE, 2);
      }
      if (tally.medalsHidden > 0) {
        const medalsText = `MEDALS ${tally.medals}/${tally.medalsHidden}`;
        drawText(ctx, medalsText, width - textWidth(medalsText, 1) - 8, stats.bombs > 0 ? 35 : 22, DIM, 1);
      }
      if (showsTitle) {
        drawCentered(ctx, this.current.label, width, 52, GOLD, 2);
        drawCentered(ctx, this.current.title, width, 68, WHITE, 3);
        if (this.run.upgrades.at(-1) === "bombBelt") {
          drawCentered(ctx, `PRESS ${keyName(profile.controls.bomb)} TO THROW A BOMB`, width, 92, GOLD, 2);
        }
      }
      if (bossHealth !== undefined && !this.isOver) this.drawBossHealth(ctx, width, bossHealth / COMMANDER_HEALTH);
      if (this.isOver) {
        drawBox(ctx, Math.floor(width / 2) - 125, 64, 250, 62);
        drawCentered(ctx, status === "gameOver" ? "GAME OVER" : "CASTLE TAKEN!", width, 78, GOLD, 4);
        drawCentered(ctx, "PRESS ENTER", width, 108, WHITE, 2);
      }
    });
  }

  /** A bar with a notch where each phase ends. */
  private drawBossHealth(ctx: CanvasRenderingContext2D, width: number, share: number): void {
    const length = 180;
    const left = Math.floor((width - length) / 2);
    drawCentered(ctx, "THE COMMANDER", width, 199, GOLD, 1);
    ctx.fillStyle = "#14122b";
    ctx.fillRect(left - 2, 207, length + 4, 9);
    ctx.fillStyle = "#4a2440";
    ctx.fillRect(left, 209, length, 5);
    ctx.fillStyle = "#e2543f";
    ctx.fillRect(left, 209, Math.ceil(length * share), 5);
    ctx.fillStyle = "#ffb08a";
    ctx.fillRect(left, 209, Math.ceil(length * share), 1);
    ctx.fillStyle = "#14122b";
    for (const notch of [1 / 3, 2 / 3]) ctx.fillRect(left + Math.round(length * notch), 209, 1, 5);
  }
}
