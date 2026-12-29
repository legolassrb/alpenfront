import * as Phaser from "phaser";
import { createHeroTextures, createLegionTextures, LEGION, type UpperName } from "../art/characters";
import { Figure } from "../art/Figure";
import { drawText, textWidth } from "../art/lettering";
import { CHIMNEYS, createScenery } from "../art/scenery";
import { Weather } from "../art/Weather";
import { MAX_SCREEN_WIDTH, SCREEN_HEIGHT, STEP_SECONDS } from "../config";
import { ACTIONS, ENTER, ESCAPE, type Action } from "../profile/controls";
import { profile } from "../profile/current";
import { DEFAULT_NAME, type Look } from "../profile/look";
import { MOUNTAIN_PATH } from "../sim/stage";
import {
  createWorld,
  DYING_SECONDS,
  RESPAWN_SECONDS,
  SHOT_SECONDS,
  stepWorld,
  type Hero,
  type RunProgress,
  type World,
} from "../sim/world";
import { ControlsPanel, drawBox, drawCentered, GOLD, MenuPanel, WHITE } from "../ui/panels";
import { PanelStack } from "../ui/PanelStack";

/** A long pause between frames, such as a hidden tab, must not fast-forward the game. */
const MAX_FRAME_SECONDS = 0.1;
const FALL_SECONDS = 0.45;
const FLASH_SECONDS = 0.07;
const HUD_DEPTH = 50;

/** Plays one stage: reads the keyboard, steps the simulation and draws the result. */
export class StageScene extends Phaser.Scene {
  private look!: Look;
  private world!: World;
  private savedProgress: RunProgress | undefined;
  private unspentSeconds = 0;

  private readonly heldKeys = new Set<number>();
  /** Keys pressed since the last step, so that a quick tap between frames still counts. */
  private readonly tappedKeys = new Set<number>();

  private hero!: Figure;
  private riflemen: Figure[] = [];
  private shots!: Phaser.GameObjects.Graphics;
  private weather!: Weather;
  private panels!: PanelStack;
  private hud!: Phaser.Textures.CanvasTexture;
  private hudContents = "";

  constructor() {
    super("stage");
  }

  /** Starts a new run with a look, or continues a saved one when there is progress. */
  create({ look, progress }: { look: Look; progress?: RunProgress }): void {
    this.look = look;
    this.world = createWorld(MOUNTAIN_PATH, progress);
    this.savedProgress = undefined;
    this.unspentSeconds = 0;
    this.heldKeys.clear();
    this.tappedKeys.clear();

    createLegionTextures(this.textures);
    createScenery(this, MOUNTAIN_PATH);
    this.weather = new Weather(this, CHIMNEYS);
    this.riflemen = this.world.riflemen.map(() => new Figure(this, LEGION));
    this.hero = new Figure(this, createHeroTextures(this.textures, look));
    this.shots = this.add.graphics();

    this.hud = (
      this.textures.exists("hud")
        ? this.textures.get("hud")
        : this.textures.createCanvas("hud", MAX_SCREEN_WIDTH, SCREEN_HEIGHT)
    ) as Phaser.Textures.CanvasTexture;
    this.hudContents = "";
    this.add.image(0, 0, "hud").setOrigin(0).setScrollFactor(0).setDepth(HUD_DEPTH);
    this.panels = new PanelStack(this);
    this.listen();
  }

  override update(time: number, delta: number): void {
    if (!this.panels.isOpen) {
      this.advance(delta / 1000);
      this.saveRun();
    }
    this.drawWorld(time);
    this.drawHud();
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
      this.scale.off("resize", redraw);
      this.game.events.off("blur", releaseKeys);
    });
  }

  private onKeyDown(event: KeyboardEvent): void {
    const code = event.keyCode;
    this.heldKeys.add(code);
    if (this.panels.isOpen) {
      this.panels.onKey(code);
    } else if (code === ENTER || code === ESCAPE) {
      if (event.repeat) return;
      if (this.world.status === "playing") this.openPauseMenu();
      else this.exit();
    } else {
      this.tappedKeys.add(code);
    }
  }

  private openPauseMenu(): void {
    const resume = () => this.panels.close();
    this.tappedKeys.clear();
    this.panels.open(
      new MenuPanel({
        title: "PAUSED",
        items: [
          { label: () => "RESUME", select: resume },
          { label: () => "CONTROLS", select: () => this.panels.open(new ControlsPanel(() => this.panels.close())) },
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

    this.unspentSeconds += Math.min(seconds, MAX_FRAME_SECONDS);
    while (this.unspentSeconds >= STEP_SECONDS) {
      stepWorld(this.world, input, STEP_SECONDS);
      this.unspentSeconds -= STEP_SECONDS;
      this.tappedKeys.clear();
    }
  }

  /** Saves at each new checkpoint, and removes the save once the run is over. */
  private saveRun(): void {
    const progress = this.world.status === "playing" ? this.world.progress : undefined;
    if (progress === this.savedProgress) return;
    this.savedProgress = progress;
    profile.run = progress && { look: this.look, progress };
  }

  private drawWorld(time: number): void {
    const { hero, riflemen, stage } = this.world;
    const width = this.scale.width;
    const farthest = Math.max(stage.width - width, 0);
    const scrollX = Math.round(Phaser.Math.Clamp(hero.x - width * 0.4, 0, farthest));
    this.cameras.main.scrollX = scrollX;
    this.weather.draw(time, scrollX, width);
    this.shots.clear();

    const blink = Math.floor(time / 70) % 2 === 0;
    if (hero.dead) {
      this.hero.die((RESPAWN_SECONDS - hero.respawnTimer) / FALL_SECONDS, hero.x, hero.y, hero.facing);
    } else if (hero.safeTimer > 0 && blink) {
      this.hero.hide();
    } else {
      this.drawHero(hero, time);
    }

    this.riflemen.forEach((figure, id) => {
      const rifleman = riflemen.find((candidate) => candidate.id === id);
      if (!rifleman) return figure.hide();
      const { x, y, facing, state, timer } = rifleman;
      if (state === "dying") {
        figure.die(1.4 * (1 - timer / DYING_SECONDS), x, y, facing);
        return;
      }
      const legs = state === "walking" ? Figure.runLegs(time * 0.6) : "stand";
      figure.pose(legs, state === "aiming" ? "shoulder" : "rest", false, x, y, facing, time + id * 300);
      if (state === "aiming" && blink) this.drawFlash(x + facing * 19, y - 29, 0xff6a4a, 1);
    });

    this.drawBullets();
  }

  private drawHero(hero: Hero, time: number): void {
    const legs = !hero.grounded
      ? hero.vy < 0
        ? "rise"
        : "fall"
      : hero.crouching
        ? "crouch"
        : hero.vx !== 0
          ? Figure.runLegs(time)
          : "stand";
    const upper: UpperName = hero.aim === "forward" && hero.crouching ? "kneel" : hero.aim;
    const sinceShot = SHOT_SECONDS - hero.shotTimer;
    const firing = hero.shotTimer > 0 && sinceShot < FLASH_SECONDS;
    this.hero.pose(legs, upper, firing, hero.x, hero.y, hero.facing, time);
    if (!firing) return;
    const height = hero.aim === "up" ? 42 : hero.aim === "down" ? 6 : hero.crouching ? 14 : 23;
    this.drawFlash(hero.x + hero.facing * (hero.aim === "forward" ? 21 : 6), hero.y - height, 0xffb84f, 3);
  }

  private drawFlash(x: number, y: number, color: number, size: number): void {
    const left = Math.round(x);
    const top = Math.round(y);
    this.shots.fillStyle(color).fillRect(left - size, top - 1, size * 2 + 1, 3);
    this.shots.fillRect(left - 1, top - size, 3, size * 2 + 1);
    this.shots.fillStyle(0xffffff).fillRect(left - 1, top - 1, 3, 3);
  }

  private drawBullets(): void {
    for (const bullet of this.world.bullets) {
      const x = Math.round(bullet.x);
      const y = Math.round(bullet.y);
      if (bullet.from === "legion") {
        this.shots.fillStyle(0x14122b).fillRect(x - 3, y - 3, 7, 7);
        this.shots.fillStyle(0xff5a4a).fillRect(x - 2, y - 2, 5, 5);
        this.shots.fillStyle(0xffe6b0).fillRect(x - 1, y - 1, 2, 2);
        continue;
      }
      const vertical = bullet.vx === 0;
      const [w, h] = vertical ? [3, 9] : [9, 3];
      this.shots.fillStyle(0xff9a3f).fillRect(x - Math.floor(w / 2), y - Math.floor(h / 2), w, h);
      const [coreW, coreH] = vertical ? [1, 7] : [7, 1];
      this.shots.fillStyle(0xfff6d2).fillRect(x - Math.floor(coreW / 2), y - Math.floor(coreH / 2), coreW, coreH);
    }
  }

  private drawHud(): void {
    const { score, lives, status } = this.world;
    const width = this.scale.width;
    const contents = [width, score, lives, status].join("|");
    if (contents === this.hudContents) return;
    this.hudContents = contents;

    const ctx = this.hud.context;
    ctx.clearRect(0, 0, MAX_SCREEN_WIDTH, SCREEN_HEIGHT);
    drawText(ctx, this.look.name || DEFAULT_NAME, 8, 8, GOLD, 2);
    drawText(ctx, String(score).padStart(6, "0"), 8, 21, WHITE, 2);
    const livesText = `LIVES ${lives}`;
    drawText(ctx, livesText, width - textWidth(livesText, 2) - 8, 8, GOLD, 2);
    if (status !== "playing") {
      drawBox(ctx, Math.floor(width / 2) - 125, 64, 250, 62);
      drawCentered(ctx, status === "gameOver" ? "GAME OVER" : "PATH CLEARED!", width, 78, GOLD, 4);
      drawCentered(ctx, "PRESS ENTER", width, 108, WHITE, 2);
    }
    this.hud.refresh();
  }
}
