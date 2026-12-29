import * as Phaser from "phaser";
import type { Effect } from "../audio/Jukebox";
import { MAX_SCREEN_WIDTH, SCREEN_HEIGHT, snapToCanvas, viewWidth, ZOOM } from "../config";
import type { Look } from "../profile/look";
import { CASTLE } from "../sim/castle";
import type { Commander } from "../sim/commander";
import type { GunId } from "../sim/guns";
import { GROUND_Y, type SoldierKind } from "../sim/stage";
import { createWorld, type Facing } from "../sim/world";
import { createHeroTextures, createSoldierTextures, runLegs, walkLegs, type UpperName } from "./characters";
import { CommanderView } from "./CommanderView";
import { Effects } from "./Effects";
import { Figure } from "./Figure";
import { GRIPS } from "./gunArt";
import { Lights, type Lamp } from "./Lights";
import { scatter, type Pixels } from "./pixels";
import { addPicture, addValley, type ValleyParts } from "./scenery";
import { Weather } from "./Weather";

/** Who the story is about. */
export interface Lead {
  look: Look;
  name: string;
  gun: GunId;
}

/** The black bars above and below the picture. Words go in the lower one. */
export const BARS = { top: 20, bottom: 42 };
const ACTOR_DEPTH = 2;
const TINT_DEPTH = 7;
const FRONT_DEPTH = 9;
/** Keeps a walked distance positive when an actor walks left. */
const FAR = 1e5;

/** How far a moment lies between two others, from 0 to 1. */
export const between = (time: number, from: number, to: number) => Phaser.Math.Clamp((time - from) / (to - from), 0, 1);
export const ease = Phaser.Math.Easing.Sine.InOut;

/** The hero, a villager or a soldier in a scene of the story. */
export class Actor {
  private fallenAt: number | undefined;
  private lastX: number | undefined;

  constructor(
    private readonly film: Film,
    private readonly figure: Figure,
    private readonly gun: GunId | undefined,
  ) {}

  /** Stands at a place, or walks or runs if the place has changed since the last frame. */
  show(x: number, facing: Facing, upper: UpperName, { up = 0, running = false, firing = false } = {}): void {
    const { time } = this.film;
    const isMoving = this.lastX !== undefined && Math.abs(x - this.lastX) > 0.01;
    this.lastX = x;
    const distance = x * facing + FAR;
    const legs = up > 0 ? "rise" : !isMoving ? "stand" : running ? runLegs(distance) : walkLegs(distance);
    const tail = this.gun && (up > 0 ? "rise" : isMoving ? "run" : "idle");
    const isRunning = isMoving && running && upper === "forward";
    this.figure.show({ legs, upper: isRunning ? "run" : upper, firing, tail }, x, GROUND_Y - up, facing, time * 1000);
    if (!firing) return;
    const isUp = upper === "up";
    const reach = this.gun ? GRIPS[this.gun].muzzle : 20;
    const [flashX, flashY] = [x + facing * (isUp ? 6 : reach), GROUND_Y - up - (isUp ? 42 : this.gun ? 23 : 29)];
    this.film.flash(flashX, flashY, 0xffb84f, 3);
  }

  /** Falls, starting from the first call. */
  fall(x: number, facing: Facing, seconds: number): void {
    this.fallenAt ??= this.film.time;
    this.figure.die((this.film.time - this.fallenAt) / seconds, x, GROUND_Y, facing);
  }
}

/** What a scene of the story is made with: a place, actors, light, explosions and a camera. */
export class Film {
  /** Seconds since the scene began. */
  time = 0;
  /** Shapes that are drawn again for every frame, in front of the actors. */
  readonly front: Phaser.GameObjects.Graphics;
  readonly effects: Effects;
  private lights: Lights | undefined;
  private weather: Weather | undefined;
  private sway: ((time: number) => void) | undefined;
  private readonly cues = new Set<string>();
  private shake = 0;

  constructor(
    readonly scene: Phaser.Scene,
    readonly lead: Lead,
    private readonly onSound: (sound: Effect) => void,
  ) {
    this.effects = new Effects(scene, () => GROUND_Y, true);
    this.front = scene.add.graphics().setDepth(FRONT_DEPTH);
  }

  get width(): number {
    return viewWidth(this.scene);
  }

  /** Call once per frame, before the scene moves. */
  advance(seconds: number): void {
    this.time += seconds;
    this.shake *= 0.002 ** seconds;
    this.front.clear();
    this.effects.advance(seconds);
    this.effects.draw();
    this.lights?.update(this.time * 1000);
    for (const { x, y } of this.effects.blasts) this.lights?.flash(x, y, 0xff9a4a);
    this.sway?.(this.time * 1000);
    this.weather?.draw(this.time * 1000, this.scene.cameras.main.scrollX, this.width);
  }

  /** The valley of the mountain path, under falling snow. */
  valley(parts: ValleyParts): void {
    const { sway, lamps, chimneys } = addValley(this.scene, CASTLE[0]!.stage, parts);
    this.sway = sway;
    this.weather = new Weather(this.scene, chimneys);
    this.light(lamps);
  }

  light(lamps: Lamp[]): void {
    this.lights = new Lights(this.scene, lamps);
  }

  picture(key: string, x: number, y: number, width: number, height: number, draw: (pixels: Pixels) => void, scroll = 1): Phaser.GameObjects.Image {
    return addPicture(this.scene, `story-${key}`, x, y, width, height, draw, scroll);
  }

  /** Colors the whole scene, for dusk, night or danger. Lamps and explosions still shine. */
  tint(color: number): void {
    this.scene.add
      .rectangle(-10, -400, MAX_SCREEN_WIDTH * 2, 1200, color)
      .setOrigin(0)
      .setScrollFactor(0)
      .setDepth(TINT_DEPTH)
      .setBlendMode(Phaser.BlendModes.MULTIPLY);
  }

  hero(): Actor {
    const { look, gun } = this.lead;
    return this.actor(createHeroTextures(this.scene.textures, look, gun), gun);
  }

  /** Someone from the village, never dressed like the hero. */
  villager(number: number): Actor {
    const { look } = this.lead;
    const other = (choice: number) => (choice + 1 + (number % 2)) % 3;
    const costume = { name: "", headgear: other(look.headgear), uniform: other(look.uniform), skin: other(look.skin) };
    return this.actor(createHeroTextures(this.scene.textures, costume, "rifle"), "rifle");
  }

  soldier(number: number, kind: SoldierKind = "rifleman"): Actor {
    return this.actor(createSoldierTextures(this.scene.textures, kind, number));
  }

  private actor(costume: string, gun?: GunId): Actor {
    return new Actor(this, new Figure(this.scene, costume, 1, ACTOR_DEPTH), gun);
  }

  /** The commander, who shows whatever state he is put in. */
  commander(x: number): { commander: Commander; show: () => void } {
    const commander = createWorld(CASTLE.at(-1)!.stage).commander!;
    Object.assign(commander, { x, y: GROUND_Y });
    const view = new CommanderView(this.scene, commander, (...flash) => this.flash(...flash));
    return { commander, show: () => view.show(this.time * 1000) };
  }

  /**
   * Points the camera. The floor is the lowest place above the words. Shaking fades away by itself.
   * The camera never looks past the left edge of the world.
   */
  look(middle: number, zoom = 1, floor = GROUND_Y + 10): void {
    const { main } = this.scene.cameras;
    main.setZoom(ZOOM * zoom);
    const [shakeX, shakeY] = [Math.sin(this.time * 90) * this.shake, Math.cos(this.time * 70) * this.shake];
    main.scrollX = Math.max(0, snapToCanvas(middle - this.width / zoom / 2)) + shakeX;
    main.scrollY = snapToCanvas(floor - (SCREEN_HEIGHT - BARS.bottom) / zoom) + shakeY;
  }

  /** True once, as soon as the scene gets this far. */
  cue(seconds: number, name = ""): boolean {
    const key = `${name}${seconds}`;
    if (this.time < seconds || this.cues.has(key)) return false;
    this.cues.add(key);
    return true;
  }

  play(sound: Effect): void {
    this.onSound(sound);
  }

  explode(x: number, y: number, radius: number): void {
    this.effects.explode(x, y, radius);
    this.shake = Math.max(this.shake, radius / 14);
    this.play("explosion");
  }

  flash(x: number, y: number, color: number, size: number): void {
    const points = Array.from({ length: 8 }, (_, i) => {
      const angle = (i / 8) * Math.PI * 2;
      const reach = i % 2 ? size * 0.6 : size * 1.7 + 1;
      return new Phaser.Math.Vector2(x + Math.cos(angle) * reach, y + Math.sin(angle) * reach);
    });
    this.front.fillStyle(color).fillPoints(points, true).fillStyle(0xffffff).fillCircle(x, y, size * 0.7);
    if (size > 1) this.lights?.flash(x, y, color);
  }

  /** Flames with smoke above them, burning along a stretch. */
  fire(x: number, y: number, width: number, height: number): void {
    for (let i = 0; i < width; i++) {
      const age = (this.time * (1.1 + scatter(i) * 0.7) + scatter(i + 50)) % 1;
      const left = x + scatter(i + 90) * width + Math.sin(this.time * 7 + i) * 2 * age;
      const tall = height * (0.55 + scatter(i + 30) * 0.6);
      if (i % 5 === 0) {
        this.front.fillStyle(0x2a2036, 0.3 * (1 - age)).fillCircle(left + age * 16, y - height * (0.8 + age * 1.8), 3 + age * 7);
      }
      this.front.fillStyle(age < 0.16 ? 0xfff0b0 : age < 0.4 ? 0xffc04a : age < 0.68 ? 0xf0692e : 0xa83a34, 0.95 * (1 - age * 0.8));
      this.front.fillCircle(left, y + 1 - age * tall, 3 * (1 - age * 0.75));
    }
    this.lights?.flash(x + width / 2, y - height / 2, 0xff8a3c, "large", 0.6 + 0.2 * Math.sin(this.time * 17));
  }

  /** A rocket that climbs and bursts, starting at the given second. */
  firework(start: number, x: number, y: number, color: number): void {
    const age = this.time - start;
    if (age < 0 || age > 2) return;
    if (this.cue(start, "launch")) this.play("throw");
    if (age < 0.5) {
      const top = GROUND_Y - (GROUND_Y - y) * Phaser.Math.Easing.Quadratic.Out(age * 2);
      this.front.fillStyle(0xffe6b0).fillRect(x - 0.5, top, 1, 6);
      return;
    }
    if (this.cue(start + 0.5, "burst")) this.play("burst");
    const spread = Phaser.Math.Easing.Cubic.Out((age - 0.5) / 1.5);
    for (let i = 0; i < 40; i++) {
      const angle = (i / 20) * Math.PI * 2;
      const reach = (i < 20 ? 38 : 22) * spread;
      this.front.fillStyle(i % 3 ? color : 0xffffff, 1 - spread * 0.95);
      this.front.fillCircle(x + Math.cos(angle) * reach, y + Math.sin(angle) * reach + spread * spread * 12, 1.3 * (1 - spread * 0.5));
    }
    this.lights?.flash(x, y, color, "large", 0.5 * (1 - spread));
  }
}
