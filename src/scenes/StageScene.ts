import * as Phaser from "phaser";
import { createCharacterTextures, type Pose } from "../art/characters";
import { drawText, textWidth } from "../art/lettering";
import { createScenery } from "../art/scenery";
import { MAX_SCREEN_WIDTH, SCREEN_HEIGHT, STEP_SECONDS } from "../config";
import { MOUNTAIN_PATH } from "../sim/stage";
import { createWorld, stepWorld, type Aim, type Facing, type World } from "../sim/world";

type KeyName = "left" | "right" | "up" | "down" | "jump" | "shoot" | "start";

const KEY_CODES: Record<KeyName, number> = {
  left: Phaser.Input.Keyboard.KeyCodes.LEFT,
  right: Phaser.Input.Keyboard.KeyCodes.RIGHT,
  up: Phaser.Input.Keyboard.KeyCodes.UP,
  down: Phaser.Input.Keyboard.KeyCodes.DOWN,
  jump: Phaser.Input.Keyboard.KeyCodes.X,
  shoot: Phaser.Input.Keyboard.KeyCodes.Z,
  start: Phaser.Input.Keyboard.KeyCodes.ENTER,
};

/** A long pause between frames, such as a hidden tab, must not fast-forward the game. */
const MAX_FRAME_SECONDS = 0.1;

interface Figure {
  body: Phaser.GameObjects.Image;
  rifle: Phaser.GameObjects.Image;
}

/** Plays one stage: reads the keyboard, steps the simulation and draws the result. */
export class StageScene extends Phaser.Scene {
  private world!: World;
  private keys!: Record<KeyName, Phaser.Input.Keyboard.Key>;
  private paused = false;
  private unspentSeconds = 0;
  private hero!: Figure;
  private riflemen: Figure[] = [];
  private bullets!: Phaser.GameObjects.Graphics;
  private hud!: Phaser.Textures.CanvasTexture;
  private hudContents = "";

  constructor() {
    super("stage");
  }

  create(): void {
    if (!this.textures.exists("rifle")) createCharacterTextures(this.textures);
    createScenery(this, MOUNTAIN_PATH);

    this.riflemen = MOUNTAIN_PATH.riflemen.map(() => this.addFigure("rifleman"));
    this.hero = this.addFigure("hero");
    this.bullets = this.add.graphics();

    this.hud = (this.textures.exists("hud")
      ? this.textures.get("hud")
      : this.textures.createCanvas("hud", MAX_SCREEN_WIDTH, SCREEN_HEIGHT)) as Phaser.Textures.CanvasTexture;
    this.add.image(0, 0, "hud").setOrigin(0).setScrollFactor(0);

    this.keys = this.input.keyboard!.addKeys(KEY_CODES) as Record<KeyName, Phaser.Input.Keyboard.Key>;
    this.startRun();
  }

  override update(time: number, delta: number): void {
    if (Phaser.Input.Keyboard.JustDown(this.keys.start)) {
      if (this.world.status === "playing") this.paused = !this.paused;
      else this.startRun();
    }
    if (!this.paused) this.advance(delta / 1000);

    this.drawWorld(time);
    this.drawHud();
  }

  private startRun(): void {
    this.world = createWorld(MOUNTAIN_PATH);
    this.paused = false;
    this.unspentSeconds = 0;
  }

  private advance(seconds: number): void {
    const { left, right, up, down, jump, shoot } = this.keys;
    const input = {
      left: left.isDown,
      right: right.isDown,
      up: up.isDown,
      down: down.isDown,
      jump: jump.isDown,
      shoot: shoot.isDown,
    };
    this.unspentSeconds += Math.min(seconds, MAX_FRAME_SECONDS);
    while (this.unspentSeconds >= STEP_SECONDS) {
      stepWorld(this.world, input, STEP_SECONDS);
      this.unspentSeconds -= STEP_SECONDS;
    }
  }

  private addFigure(kind: "hero" | "rifleman"): Figure {
    return {
      body: this.add.image(0, 0, `${kind}-stand`).setOrigin(0.5, 1),
      rifle: this.add.image(0, 0, "rifle"),
    };
  }

  private drawWorld(time: number): void {
    const { hero, riflemen, bullets, stage } = this.world;
    const camera = this.cameras.main;
    const farthest = Math.max(stage.width - this.scale.width, 0);
    camera.scrollX = Math.round(Phaser.Math.Clamp(hero.x - this.scale.width * 0.4, 0, farthest));

    const stride: Pose = Math.floor(time / 110) % 2 ? "run1" : "run2";
    const blink = Math.floor(time / 70) % 2 === 0;

    const heroPose: Pose = !hero.grounded ? "jump" : hero.crouching ? "crouch" : hero.vx !== 0 ? stride : "stand";
    this.placeFigure(this.hero, `hero-${heroPose}`, hero.x, hero.y, hero.facing, hero.aim, hero.crouching ? 9 : 16);
    this.setFallen(this.hero, hero.dead, hero.facing);
    this.setVisible(this.hero, hero.dead || hero.safeTimer === 0 || blink);

    this.riflemen.forEach((figure, index) => {
      const rifleman = riflemen[index];
      this.setVisible(figure, rifleman !== undefined && (rifleman.state !== "dying" || blink));
      if (!rifleman) return;
      const pose = rifleman.state === "walking" ? stride : "stand";
      this.placeFigure(figure, `rifleman-${pose}`, rifleman.x, rifleman.y, rifleman.facing, "forward", 18);
      if (rifleman.state !== "aiming") figure.rifle.setAngle(35 * rifleman.facing).y += 5;
      this.setFallen(figure, rifleman.state === "dying", rifleman.facing);
    });

    this.bullets.clear();
    for (const bullet of bullets) {
      const fromHero = bullet.from === "hero";
      const x = Math.round(bullet.x);
      const y = Math.round(bullet.y);
      this.bullets.fillStyle(fromHero ? 0xffe27a : 0xff5a4a).fillRect(x - 2, y - 2, 5, 5);
      this.bullets.fillStyle(0xffffff).fillRect(x - 1, y - 1, 3, 3);
    }
  }

  private placeFigure(
    figure: Figure,
    texture: string,
    x: number,
    y: number,
    facing: Facing,
    aim: Aim,
    gunHeight: number,
  ): void {
    const left = Math.round(x);
    const feet = Math.round(y);
    figure.body.setTexture(texture).setPosition(left, feet + 1).setFlipX(facing < 0);
    figure.rifle.setFlipX(facing < 0);
    if (aim === "forward") {
      figure.rifle.setAngle(0).setPosition(left + facing * 7, feet - gunHeight);
    } else {
      const up = aim === "up";
      figure.rifle.setAngle(up ? -90 * facing : 90 * facing);
      figure.rifle.setPosition(left + facing * 5, feet - gunHeight + (up ? -7 : 9));
    }
  }

  private setFallen(figure: Figure, fallen: boolean, facing: Facing): void {
    figure.body.setAngle(fallen ? -90 * facing : 0);
    if (fallen) {
      figure.body.x += facing * 12;
      figure.body.y -= 8;
      figure.rifle.setVisible(false);
    }
  }

  private setVisible(figure: Figure, visible: boolean): void {
    figure.body.setVisible(visible);
    figure.rifle.setVisible(visible && figure.body.angle === 0);
  }

  private drawHud(): void {
    const { score, lives, status } = this.world;
    const width = this.scale.width;
    const message =
      status === "gameOver"
        ? ["GAME OVER", "PRESS ENTER"]
        : status === "cleared"
          ? ["PATH CLEARED!", "PRESS ENTER"]
          : this.paused
            ? ["PAUSED", "PRESS ENTER"]
            : [];
    const contents = [width, score, lives, ...message].join("|");
    if (contents === this.hudContents) return;
    this.hudContents = contents;

    const ctx = this.hud.context;
    ctx.clearRect(0, 0, MAX_SCREEN_WIDTH, SCREEN_HEIGHT);
    drawText(ctx, `SCORE ${String(score).padStart(6, "0")}`, 8, 8, "#ffffff", 2);
    const livesText = `LIVES ${lives}`;
    drawText(ctx, livesText, width - textWidth(livesText, 2) - 8, 8, "#ffe27a", 2);
    message.forEach((line, index) => {
      const scale = index === 0 ? 4 : 2;
      const x = Math.floor((width - textWidth(line, scale)) / 2);
      drawText(ctx, line, x, index === 0 ? 76 : 106, index === 0 ? "#ffe27a" : "#ffffff", scale);
    });
    this.hud.refresh();
  }
}
