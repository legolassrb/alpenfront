import type * as Phaser from "phaser";
import type { Effect } from "../audio/Jukebox";
import { CHARACTER_DETAIL, snapToCanvas } from "../config";
import type { Look } from "../profile/look";
import { RESPAWN_SECONDS } from "../sim/combat";
import { canBeHit } from "../sim/damage";
import type { GunId } from "../sim/guns";
import type { Soldier } from "../sim/soldiers";
import { groundAt } from "../sim/stage";
import { STAB_SECONDS, type Attacker, type Bullet, type Hero, type Impact, type World } from "../sim/world";
import { createGateTextures, GATE_FRAMES, GATE_HEIGHT } from "./castleScenery";
import { createHeroTextures } from "./characters";
import { CommanderView } from "./CommanderView";
import { DamageNumbers } from "./DamageNumbers";
import { Effects } from "./Effects";
import { Figure } from "./Figure";
import { FindsView } from "./FindsView";
import { GRIPS } from "./gunArt";
import { HeroAnimator } from "./HeroAnimator";
import { Lights, type Lamp } from "./Lights";
import { addImage, Pixels } from "./pixels";
import { drawGrenade, SoldierView } from "./SoldierView";

const FALL_SECONDS = 0.45;
const GATE_DEPTH = 1;
const SHOTS_DEPTH = 6;

/** How hard each impact hits: seconds the action freezes, how far the screen shakes, and its sounds. */
const IMPACTS: Record<Impact["on"], { freeze: number; shake: number; sounds: Effect[] }> = {
  soldier: { freeze: 0.045, shake: 1.6, sounds: ["hit", "rifleman-down"] },
  hero: { freeze: 0.13, shake: 4, sounds: ["hit", "hero-down"] },
  heroHurt: { freeze: 0.03, shake: 2.2, sounds: ["hero-hurt"] },
  armor: { freeze: 0, shake: 0, sounds: ["hit"] },
  burn: { freeze: 0, shake: 0, sounds: [] },
  burst: { freeze: 0, shake: 1.2, sounds: ["burst"] },
  shield: { freeze: 0, shake: 0, sounds: ["clank"] },
  commander: { freeze: 0, shake: 0, sounds: ["clank"] },
  gate: { freeze: 0, shake: 0, sounds: ["ground"] },
  gateBroken: { freeze: 0.08, shake: 4, sounds: ["gate-broken"] },
  ground: { freeze: 0, shake: 0, sounds: ["ground"] },
  wall: { freeze: 0.05, shake: 5, sounds: ["explosion"] },
  explosion: { freeze: 0, shake: 3, sounds: ["explosion"] },
  crate: { freeze: 0, shake: 0, sounds: ["ground"] },
  crateBroken: { freeze: 0.03, shake: 1.2, sounds: ["burst"] },
  medal: { freeze: 0, shake: 0, sounds: ["upgrade"] },
  bombs: { freeze: 0, shake: 0, sounds: ["resume"] },
  freed: { freeze: 0, shake: 0, sounds: ["checkpoint"] },
};

const ATTACK_SOUNDS: Record<Attacker | "bomb" | "knife", Effect> = {
  knife: "swing",
  bomb: "throw",
  rifleman: "rifleman-shot",
  shield: "rifleman-shot",
  gunner: "rifleman-shot",
  grenadier: "throw",
  guard: "swing",
  commander: "cannon",
  mortar: "cannon",
};

/** The same sound waits this long before it plays again, or fast guns would drown everything else. */
const SOUND_GAP_SECONDS = 0.05;
/** Half the length and the width of each gun's bullets. */
const TRACERS: Record<GunId, readonly [number, number]> = {
  rifle: [4.5, 2.6],
  machineGun: [3.4, 1.9],
  shotgun: [2, 2.2],
  marksman: [9, 2.8],
  revolver: [3.4, 3.4],
  flamethrower: [2, 2],
};
const HEALTH_BAR = { width: 22, height: 2.5, above: 47 };

interface Options {
  look: Look;
  outdoors: boolean;
  lamps?: Lamp[];
  /** Left out where the fight should be silent. */
  onSound?: (sound: Effect) => void;
}

/** Draws everything that happens in a world: characters, shots, grenades, gates, light and sparks. */
export class WorldView {
  private readonly hero: Figure;
  private readonly animator: HeroAnimator;
  private readonly effects: Effects;
  private readonly lights: Lights;
  private readonly shots: Phaser.GameObjects.Graphics;
  private readonly commander: CommanderView | undefined;
  private readonly soldiers = new Map<Soldier, SoldierView>();
  private readonly gates: { x: number; health: number; image: Phaser.GameObjects.Image }[];
  private readonly grenades: Phaser.GameObjects.Image[] = [];
  private readonly finds: FindsView;
  private readonly numbers: DamageNumbers;
  private readonly onSound: (sound: Effect) => void;
  private readonly lastPlayed = new Map<Effect, number>();
  private seconds = 0;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly world: World,
    { look, outdoors, lamps = [], onSound = () => {} }: Options,
  ) {
    this.onSound = onSound;
    this.numbers = new DamageNumbers(scene);
    this.lights = new Lights(scene, lamps);
    this.effects = new Effects(scene, (x) => groundAt(world.stage, x), outdoors);
    this.gates = this.createGates();
    this.finds = new FindsView(scene, world);
    this.commander = world.commander && new CommanderView(scene, world.commander, this.flash);
    this.hero = new Figure(scene, createHeroTextures(scene.textures, look, world.gun), 1, 0.5);
    this.animator = new HeroAnimator(world.gun, this.effects, (cue) => this.play(cue));
    this.shots = scene.add.graphics().setDepth(SHOTS_DEPTH);
    // Drawn now, so that enemies don't cause a delay when they first appear.
    for (const soldier of world.soldiers) this.viewOf(soldier);
  }

  /** Moves particles on. They keep flying while a hit freezes the action. */
  advanceEffects(seconds: number): void {
    this.seconds += seconds;
    this.effects.advance(seconds);
    this.numbers.advance(seconds);
  }

  advance(seconds: number): void {
    if (!this.world.hero.dead) this.animator.advance(this.world.hero, seconds);
  }

  /** Shows what has struck since the last call, and returns how strongly to freeze and shake the picture. */
  showImpacts(): { freeze: number; shake: number } {
    const { attacks, impacts, hero } = this.world;
    const strength = { freeze: 0, shake: 0 };
    for (const { by } of attacks.splice(0)) this.play(ATTACK_SOUNDS[by]);
    for (const { x, y, on, damage, critical, target, radius, points, name } of impacts.splice(0)) {
      const { freeze, shake, sounds } = IMPACTS[on];
      strength.freeze = Math.max(strength.freeze, freeze);
      strength.shake = Math.max(strength.shake, shake);
      for (const sound of sounds) this.play(sound);
      if (critical) this.play("critical");
      if (damage && target) {
        const style = target === hero ? "hero" : critical ? "critical" : on === "burn" ? "burn" : "normal";
        this.numbers.add(target, x, y - 6, damage, style);
      }
      if (on === "burn") continue;
      if (on === "medal" || on === "bombs" || on === "freed") {
        const words = on === "medal" ? `+${points}` : on === "bombs" ? `+${points} BOMBS` : `${name} IS FREE! +${points}`;
        this.numbers.say(words, x, y - 12, on === "bombs" ? "#9fd07a" : "#ffe27a");
        continue;
      }
      const towardHero = Math.sign(hero.x - x) || -hero.facing;
      if (on === "ground") this.effects.kickSnow(x, y, 4, 0);
      else if (on === "explosion" || on === "burst") this.effects.explode(x, y, radius);
      else if (on === "crateBroken") this.effects.throwSplinters(x, y);
      else if (on === "gateBroken") this.effects.explode(x, y + 16);
      else {
        const count = on === "soldier" || on === "hero" ? 12 : critical ? 10 : 5;
        this.effects.throwSparks(x, y, count, target === hero ? -towardHero : towardHero);
      }
    }
    return strength;
  }

  private play(sound: Effect): void {
    if (this.seconds - (this.lastPlayed.get(sound) ?? -1) < SOUND_GAP_SECONDS) return;
    this.lastPlayed.set(sound, this.seconds);
    this.onSound(sound);
  }

  /** Time is in milliseconds of play. Lamps keep flickering by the clock while the game is paused. */
  show(time: number, clock: number, isVictory = false): void {
    this.lights.update(clock);
    this.shots.clear();
    this.effects.draw();
    for (const { x, y } of this.effects.blasts) this.lights.flash(x, y, 0xff9a4a);
    this.showHero(time, isVictory);
    this.showSoldiers(time);
    this.commander?.show(time);
    this.showGates();
    this.finds.show(time);
    this.showGrenades(time);
    this.showConditions(time);
    this.showBullets();
    this.numbers.draw();
  }

  private showHero(time: number, isVictory: boolean): void {
    const { hero } = this.world;
    const { x, y, facing } = hero;
    this.hero.tint(hero.hurtTimer > 0 && !hero.dead ? 0xff7a6a : 0xffffff);
    if (hero.dead) this.hero.die((RESPAWN_SECONDS - hero.respawnTimer) / FALL_SECONDS, x, y, facing);
    else if (isVictory) this.hero.show({ legs: "stand", upper: "up", tail: "idle" }, x, y, facing, time);
    else if (hero.safeTimer > 0 && Math.floor(time / 70) % 2 === 0) this.hero.hide();
    else this.showActiveHero(hero, time);
  }

  private showActiveHero(hero: Hero, time: number): void {
    const pose = this.animator.pose(hero);
    this.hero.show(pose, hero.x, hero.y, hero.facing, time);
    if (hero.knifeTimer > 0) this.showSlash(hero);
    if (!pose.firing || this.world.gun === "flamethrower") return;
    const height = hero.aim === "up" ? 42 : hero.aim === "down" ? 6 : hero.crouching ? 14 : 23;
    this.flash(hero.x + hero.facing * (hero.aim === "forward" ? GRIPS[this.world.gun].muzzle : 6), hero.y - height, 0xffb84f, 3);
  }

  /** The path of the blade, which fades as the stab ends. */
  private showSlash({ x, y, facing, crouching, knifeTimer }: Hero): void {
    const left = knifeTimer / STAB_SECONDS;
    const middle = y - (crouching ? 16 : 24);
    const [from, to] = facing > 0 ? [-1.1, 0.8] : [Math.PI - 0.8, Math.PI + 1.1];
    this.shots.lineStyle(2.4, 0xbfd8ff, 0.7 * left).beginPath().arc(x + facing * 6, middle, 21, from, to).strokePath();
    this.shots.lineStyle(1, 0xffffff, left).beginPath().arc(x + facing * 6, middle, 21, from, to).strokePath();
  }

  private viewOf(soldier: Soldier): SoldierView {
    let view = this.soldiers.get(soldier);
    if (!view) {
      view = new SoldierView(this.scene, soldier, this.flash);
      this.soldiers.set(soldier, view);
    }
    return view;
  }

  private showSoldiers(time: number): void {
    for (const soldier of this.world.soldiers) this.viewOf(soldier).show(time);
    for (const [soldier, view] of this.soldiers) {
      if (this.world.soldiers.includes(soldier)) continue;
      view.destroy();
      this.soldiers.delete(soldier);
    }
  }

  private createGates(): { x: number; health: number; image: Phaser.GameObjects.Image }[] {
    createGateTextures(this.scene.textures);
    return this.world.gates.map(({ x, health }) => {
      const feet = Math.round(groundAt(this.world.stage, x)) + 2;
      const image = addImage(this.scene, x, feet - GATE_HEIGHT, "gate-0").setOrigin(0.5, 0).setDepth(GATE_DEPTH);
      return { x, health, image };
    });
  }

  private showGates(): void {
    for (const { x, health, image } of this.gates) {
      const gate = this.world.gates.find((standing) => standing.x === x);
      image.setVisible(gate !== undefined);
      const damage = gate ? Math.floor((1 - gate.health / health) * GATE_FRAMES) : 0;
      image.setTexture(`gate-${Math.min(damage, GATE_FRAMES - 1)}`);
    }
  }

  private showGrenades(time: number): void {
    const { grenades } = this.world;
    while (this.grenades.length < grenades.length) this.grenades.push(this.addGrenade());
    this.grenades.forEach((image, i) => {
      const grenade = grenades[i];
      image.setVisible(grenade !== undefined);
      if (!grenade) return;
      image.setPosition(snapToCanvas(grenade.x), snapToCanvas(grenade.y) - 3);
      image.setAngle(grenade.landed ? 80 : (time * 0.9) % 360);
      if (grenade.landed && Math.floor(time / 60) % 2 === 0) this.flash(grenade.x, grenade.y - 5, 0xff6a4a, 1);
    });
  }

  private addGrenade(): Phaser.GameObjects.Image {
    if (!this.scene.textures.exists("grenade-flying")) {
      const pixels = new Pixels(9, 9, CHARACTER_DETAIL);
      drawGrenade(pixels, 4, 4);
      pixels.addTo(this.scene.textures, "grenade-flying");
    }
    return addImage(this.scene, 0, 0, "grenade-flying").setDepth(SHOTS_DEPTH);
  }

  /** A star-shaped muzzle flash or warning glint, which also lights its surroundings when large. */
  private readonly flash = (x: number, y: number, color: number, size: number): void => {
    const left = snapToCanvas(x);
    const top = snapToCanvas(y);
    const star = (reach: number, waist: number) => {
      const points = Array.from({ length: 8 }, (_, i) => {
        const angle = (i / 8) * Math.PI * 2;
        const radius = i % 2 ? waist : reach;
        return { x: left + Math.cos(angle) * radius, y: top + Math.sin(angle) * radius };
      });
      this.shots.fillPoints(points as Phaser.Math.Vector2[], true);
    };
    this.shots.fillStyle(color);
    star(size * 1.7 + 1, size * 0.6 + 0.5);
    this.shots.fillStyle(0xffffff);
    star(size + 0.6, size * 0.35 + 0.3);
    if (size > 1) this.lights.flash(x, y, color);
  };

  /** Health bars over wounded soldiers, and flames on burning enemies. */
  private showConditions(time: number): void {
    const { soldiers, commander } = this.world;
    for (const soldier of soldiers) {
      const { x, y, health, maxHealth, state } = soldier;
      if (state === "dying" || state === "hidden") continue;
      if (soldier.burnTimer > 0) this.showFlames(x, y, 7, 30, time);
      if (health >= maxHealth) continue;
      const { width, height, above } = HEALTH_BAR;
      const left = snapToCanvas(x - width / 2);
      const top = snapToCanvas(y - above - (soldier.kind === "guard" ? 5 : 0));
      const share = health / maxHealth;
      this.shots.fillStyle(0x14122b).fillRect(left - 0.75, top - 0.75, width + 1.5, height + 1.5);
      this.shots.fillStyle(0x4a2440).fillRect(left, top, width, height);
      this.shots.fillStyle(share > 0.5 ? 0x7fd06a : share > 0.25 ? 0xf0b840 : 0xe2543f);
      this.shots.fillRect(left, top, width * share, height);
    }
    if (commander && commander.burnTimer > 0 && canBeHit(commander)) {
      this.showFlames(commander.x, commander.y, 15, 52, time);
    }
  }

  private showFlames(x: number, y: number, halfWidth: number, height: number, time: number): void {
    for (let i = 0; i < 7; i++) {
      const age = (time / 420 + i / 7) % 1;
      const left = x + Math.sin(i * 5.3) * halfWidth + Math.sin(time / 90 + i) * 1.2;
      const top = y - ((i * 0.37) % 1) * height - age * 12;
      this.shots.fillStyle(age < 0.4 ? 0xffd36a : 0xf0692e, 0.85 * (1 - age)).fillCircle(left, top, 2.6 * (1 - age * 0.6));
    }
  }

  private showBullets(): void {
    for (const bullet of this.world.bullets) {
      if (bullet.from === "legion") this.showLegionBullet(bullet);
      else if (bullet.gun === "flamethrower") this.showFlame(bullet);
      else this.showTracer(bullet);
    }
  }

  /** Heavy shots look bigger. */
  private showLegionBullet({ x, y, damage }: Bullet): void {
    const size = 1.7 + damage * 0.09;
    this.shots.fillStyle(0x14122b).fillCircle(x, y, size + 0.7);
    this.shots.fillStyle(damage < 10 ? 0xffa03f : 0xff5a4a).fillCircle(x, y, size);
    this.shots.fillStyle(0xffe6b0).fillCircle(x - 0.5, y - 0.6, size * 0.45);
  }

  private showTracer({ x, y, vx, vy, gun, critical }: Bullet): void {
    const [length, width] = TRACERS[gun ?? "rifle"];
    const speed = Math.hypot(vx, vy) || 1;
    const [dx, dy] = [(vx / speed) * length, (vy / speed) * length];
    this.shots.lineStyle(width, critical ? 0xff4a3a : 0xff9a3f).lineBetween(x - dx, y - dy, x + dx, y + dy);
    this.shots.lineStyle(width * 0.45, critical ? 0xffe27a : 0xfff6d2);
    this.shots.lineBetween(x - dx * 0.7, y - dy * 0.7, x + dx, y + dy);
  }

  /** Flames grow and darken as they fly. */
  private showFlame({ x, y, life }: Bullet): void {
    const { range, bulletSpeed } = this.world.stats;
    const age = 1 - (life * bulletSpeed) / range;
    const size = 2.2 + age * 7;
    const top = y - age * 5;
    this.shots.fillStyle(age < 0.55 ? 0xf0692e : 0x9a3a3a, 0.75 * (1 - age * 0.8)).fillCircle(x, top, size);
    this.shots.fillStyle(age < 0.55 ? 0xffd36a : 0xf0692e, 0.85 * (1 - age)).fillCircle(x, top + size * 0.15, size * 0.55);
    if (age > 0.35 && age < 0.45) this.lights.flash(x, top, 0xff9a4a);
  }
}
