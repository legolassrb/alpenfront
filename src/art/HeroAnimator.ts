import type { GunId } from "../sim/guns";
import { type Aim, type Facing, type Hero } from "../sim/world";
import { runLegs, type UpperName } from "./characters";
import type { Effects } from "./Effects";
import type { Pose } from "./Figure";

/** Moments that have a sound. */
export type HeroCue = `shot-${GunId}` | "jump" | "land";

const LAND_SECONDS = 0.11;
const SKID_SECONDS = 0.13;
const CROUCH_SECONDS = 0.06;
/** How long the rifle takes to swing up or down. */
const SWING_SECONDS = 0.06;
/** Near the top of a jump, where the hero tucks between rising and falling. */
const APEX_SPEED = 75;
/** How far the hero runs between footfalls. */
const STEP_LENGTH = 23;

/** Chooses the hero's pose by watching how the hero moves from one frame to the next. */
export class HeroAnimator {
  private wasGrounded = true;
  private lastVx = 0;
  private lastFacing: Facing = 1;
  private lastFiring = 0;
  private fallSpeed = 0;
  private distance = 0;
  private landing = 0;
  private skidding = 0;
  private crouched = 0;
  private aim: Aim = "forward";
  private lastAim: Aim = "forward";
  private swinging = 0;

  constructor(
    private readonly gun: GunId,
    private readonly effects: Effects,
    private readonly onCue: (cue: HeroCue) => void,
  ) {}

  /** Moves the animation on. Call this only while the game is running. */
  advance(hero: Hero, seconds: number): void {
    this.landing = Math.max(0, this.landing - seconds);
    this.skidding = Math.max(0, this.skidding - seconds);
    this.swinging = Math.max(0, this.swinging - seconds);
    if (hero.aim !== this.aim) {
      this.lastAim = this.aim;
      this.aim = hero.aim;
      this.swinging = SWING_SECONDS;
    }
    this.crouched = hero.crouching ? this.crouched + seconds : 0;

    if (hero.grounded && !this.wasGrounded) {
      this.landing = LAND_SECONDS;
      this.onCue("land");
      this.effects.kickSnow(hero.x, hero.y, this.fallSpeed > 200 ? 9 : 4, 0);
    } else if (!hero.grounded && this.wasGrounded && hero.vy < 0) {
      this.onCue("jump");
      this.effects.kickSnow(hero.x, hero.y, 6, 0);
    }

    // A second jump, off nothing but air.
    if (!hero.grounded && !this.wasGrounded && hero.vy < this.fallSpeed - 100) {
      this.onCue("jump");
      this.effects.kickSnow(hero.x, hero.y, 8, 0);
    }

    const stopped = this.lastVx !== 0 && hero.vx === 0 && !hero.crouching;
    const turned = hero.facing !== this.lastFacing && this.lastVx !== 0;
    if (hero.grounded && this.wasGrounded && (stopped || turned)) {
      this.skidding = SKID_SECONDS;
      this.effects.kickSnow(hero.x + this.lastFacing * 5, hero.y, 5, this.lastFacing);
    }

    if (hero.grounded && hero.vx !== 0) {
      const steps = Math.floor(this.distance / STEP_LENGTH);
      this.distance += Math.abs(hero.vx) * seconds;
      if (Math.floor(this.distance / STEP_LENGTH) > steps) {
        this.effects.kickSnow(hero.x - hero.facing * 4, hero.y, 2, -hero.facing);
        this.effects.leaveFootprint(hero.x, hero.y);
      }
    } else {
      this.distance = 0;
    }

    if (hero.firingTimer > this.lastFiring) {
      this.onCue(`shot-${this.gun}`);
    }
    if (hero.firingTimer > this.lastFiring && this.gun !== "flamethrower") {
      const height = hero.crouching ? 16 : 25;
      this.effects.ejectCasing(hero.x + hero.facing * 6, hero.y - height, hero.facing);
    }

    this.wasGrounded = hero.grounded;
    this.lastVx = hero.vx;
    this.lastFacing = hero.facing;
    this.lastFiring = hero.firingTimer;
    this.fallSpeed = hero.vy;
  }

  pose(hero: Hero): Pose {
    const firing = hero.firingTimer > 0;
    const running = hero.grounded && hero.vx !== 0;
    let upper: UpperName = hero.aim;
    if (hero.aim === "forward") {
      if (hero.crouching && this.crouched > CROUCH_SECONDS) upper = "kneel";
      else if (running) upper = "run";
    }
    if (hero.knifeTimer > 0) {
      upper = "stab";
    } else if (this.swinging > 0 && !firing) {
      upper = this.aim === "up" || this.lastAim === "up" ? "raisedHalf" : "loweredHalf";
    }
    return { legs: this.legs(hero, running), upper, firing, tail: this.tail(hero, running) };
  }

  private legs(hero: Hero, running: boolean): string {
    if (!hero.grounded) return hero.vy < -APEX_SPEED ? "rise" : hero.vy < APEX_SPEED ? "apex" : "fall";
    if (hero.crouching) return this.crouched > CROUCH_SECONDS ? "crouch" : "bend";
    if (this.skidding > 0) return "skid";
    if (running) return runLegs(this.distance);
    return this.landing > 0 ? "bend" : "stand";
  }

  private tail(hero: Hero, running: boolean): Pose["tail"] {
    if (!hero.grounded) return hero.vy < 0 ? "rise" : "fall";
    return running ? "run" : "idle";
  }
}
