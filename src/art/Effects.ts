import type * as Phaser from "phaser";
import { snapToCanvas } from "../config";

interface Particle {
  kind: "snow" | "casing" | "spark" | "splinter";
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  life: number;
  size: number;
}

const CASING_GRAVITY = 520;
const SNOW_GRAVITY = 90;
const SPARK_GRAVITY = 260;
const GRAVITY = { snow: SNOW_GRAVITY, casing: CASING_GRAVITY, spark: SPARK_GRAVITY, splinter: CASING_GRAVITY };
const PARTICLE_DEPTH = 5;
const MAX_FOOTPRINTS = 70;
const BLAST_SECONDS = 0.32;

interface Blast {
  x: number;
  y: number;
  age: number;
  /** Compared with an ordinary grenade. */
  scale: number;
}

const GRENADE_RADIUS = 27;

/** Small details that react to the action: kicked-up snow, footprints, spent cartridges, splinters and sparks. */
export class Effects {
  private particles: Particle[] = [];
  /** Explosions still burning. */
  blasts: Blast[] = [];
  private readonly footprints: { x: number; y: number }[] = [];
  private readonly graphics: Phaser.GameObjects.Graphics;
  private readonly marks: Phaser.GameObjects.Graphics;

  /** Create this before the characters, so that footprints lie beneath them. */
  constructor(
    scene: Phaser.Scene,
    private readonly groundAt: (x: number) => number,
    /** Outdoors there is snow to kick up and leave footprints in. Indoors there is only dust. */
    private readonly outdoors: boolean,
  ) {
    this.marks = scene.add.graphics();
    this.graphics = scene.add.graphics().setDepth(PARTICLE_DEPTH);
  }

  leaveFootprint(x: number, y: number): void {
    if (!this.outdoors) return;
    this.footprints.push({ x: snapToCanvas(x), y: snapToCanvas(y) });
    if (this.footprints.length > MAX_FOOTPRINTS) this.footprints.shift();
  }

  /** Throws sparks back toward where a bullet came from. */
  throwSparks(x: number, y: number, count: number, direction: number): void {
    for (let i = 0; i < count; i++) {
      const angle = (Math.random() - 0.5) * 2.4;
      const speed = 50 + Math.random() * 110;
      this.particles.push({
        kind: "spark",
        x,
        y,
        vx: direction * Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 30,
        age: 0,
        life: 0.15 + Math.random() * 0.22,
        size: 1,
      });
    }
  }

  /** Sends the boards of a broken crate flying. */
  throwSplinters(x: number, y: number): void {
    for (let i = 0; i < 14; i++) {
      this.particles.push({
        kind: "splinter",
        x: x + (Math.random() - 0.5) * 16,
        y: y + (Math.random() - 0.5) * 18,
        vx: (Math.random() - 0.5) * 170,
        vy: -50 - Math.random() * 130,
        age: 0,
        life: 0.45 + Math.random() * 0.35,
        size: 2 + Math.random() * 4,
      });
    }
  }

  /** Kicks up snow at the feet. The direction is -1 for left, 1 for right, or 0 for both sides. */
  kickSnow(x: number, y: number, count: number, direction: number): void {
    for (let i = 0; i < count; i++) {
      const side = direction || (i % 2 ? 1 : -1);
      this.particles.push({
        kind: "snow",
        x: x + (Math.random() - 0.5) * 6,
        y: y - 1,
        vx: side * (12 + Math.random() * 38),
        vy: -(10 + Math.random() * 32),
        age: 0,
        life: 0.25 + Math.random() * 0.25,
        size: Math.random() < 0.4 ? 3 : 2,
      });
    }
  }

  explode(x: number, y: number, radius = GRENADE_RADIUS): void {
    this.blasts.push({ x, y: y - 8, age: 0, scale: radius / GRENADE_RADIUS });
    this.throwSparks(x, y - 6, 9, 1);
    this.throwSparks(x, y - 6, 9, -1);
    this.kickSnow(x, y, 12, 0);
  }

  ejectCasing(x: number, y: number, facing: number): void {
    const speed = 30 + Math.random() * 30;
    this.particles.push({
      kind: "casing", x, y, vx: -facing * speed, vy: -110 - Math.random() * 40, age: 0, life: 0.6, size: 2,
    });
  }

  advance(seconds: number): void {
    for (const particle of this.particles) {
      particle.age += seconds;
      particle.vy += GRAVITY[particle.kind] * seconds;
      particle.x += particle.vx * seconds;
      particle.y = Math.min(particle.y + particle.vy * seconds, this.groundAt(particle.x));
    }
    for (const blast of this.blasts) blast.age += seconds;
    this.blasts = this.blasts.filter(({ age }) => age < BLAST_SECONDS);
    this.particles = this.particles.filter((particle) => particle.age < particle.life);
  }

  draw(): void {
    this.marks.clear().fillStyle(0x8f9bd2);
    for (const { x, y } of this.footprints) this.marks.fillRect(x - 2, y, 4, 1).fillRect(x - 1, y + 1, 2, 1);

    this.graphics.clear();
    for (const { x, y, age, scale } of this.blasts) {
      const progress = age / BLAST_SECONDS;
      const radius = (10 + progress * 18) * scale;
      const colors = progress < 0.35 ? [0xf0692e, 0xffc04a, 0xfff6d2] : [0x4a3a52, 0xb8482e, 0xffa040];
      colors.forEach((color, i) => {
        const size = Math.max(0, radius * (1 - i * 0.3) * (progress < 0.5 ? 1 : 2 - progress * 2));
        this.graphics.fillStyle(color, 1 - progress * 0.5).fillCircle(snapToCanvas(x), snapToCanvas(y - progress * 6), size);
      });
    }
    for (const { kind, x, y, age, life, size } of this.particles) {
      const left = snapToCanvas(x);
      const top = snapToCanvas(y);
      if (kind === "casing") {
        this.graphics.fillStyle(0xf7c95a).fillRect(left, top, 2, 1);
      } else if (kind === "splinter") {
        this.graphics.fillStyle(age < life * 0.5 ? 0xb98050 : 0x7d5236).fillRect(left, top, size, 1.5);
      } else if (kind === "spark") {
        this.graphics.fillStyle(age < life * 0.4 ? 0xffffff : age < life * 0.7 ? 0xffd36a : 0xf06a3a);
        this.graphics.fillRect(left, top, 1.75, 0.75);
      } else {
        const remaining = 1 - age / life;
        const radius = (size / 2) * (0.4 + remaining * 0.6);
        this.graphics.fillStyle(this.outdoors ? 0xf4f6ff : 0xb3a4c0, 0.35 + remaining * 0.6).fillCircle(left, top - radius, radius);
      }
    }
  }
}
