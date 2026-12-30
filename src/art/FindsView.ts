import type * as Phaser from "phaser";
import { CHARACTER_DETAIL, snapToCanvas } from "../config";
import { CRATE_HEIGHT, type Crate, type Pickup, type Prisoner } from "../sim/finds";
import type { World } from "../sim/world";
import { createPrisonerTextures } from "./characters";
import { Figure } from "./Figure";
import { LEATHER, WOOD } from "./pen";
import { addImage, INK, mix, Pixels, ramp } from "./pixels";
import { drawGrenade } from "./SoldierView";

const CRATE_DEPTH = 0.2;
const PICKUP_DEPTH = 4;
const CHEER_MS = 260;

/** Crates, what falls out of them, and prisoners. */
export class FindsView {
  private readonly crates: { crate: Crate; image: Phaser.GameObjects.Image }[];
  private readonly prisoners: { prisoner: Prisoner; figure: Figure; ropes: Phaser.GameObjects.Image }[];
  private readonly pickups = new Map<Pickup, Phaser.GameObjects.Image>();

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly world: World,
  ) {
    createFindTextures(scene.textures);
    const standing = (x: number, y: number, key: string) => addImage(scene, snapToCanvas(x), snapToCanvas(y) + 1, key).setOrigin(0.5, 1);
    this.crates = world.crates.map((crate) => ({ crate, image: standing(crate.x, crate.y, "crate").setDepth(CRATE_DEPTH) }));
    this.prisoners = world.prisoners.map((prisoner) => {
      const { x, y, name } = prisoner;
      standing(x, y, "prisoner-post").setDepth(0);
      const figure = new Figure(scene, createPrisonerTextures(scene.textures, name.length), 1, 0);
      return { prisoner, figure, ropes: standing(x, y, "prisoner-ropes").setDepth(0.1) };
    });
  }

  show(time: number): void {
    const { crates, pickups, hero } = this.world;
    for (const { crate, image } of this.crates) {
      image.setVisible(crates.includes(crate)).setTint(crate.hurtTimer > 0 ? 0xffc0a0 : 0xffffff);
    }
    for (const { prisoner, figure, ropes } of this.prisoners) {
      const { x, y, isFree } = prisoner;
      ropes.setVisible(!isFree);
      const upper = isFree && Math.floor(time / CHEER_MS) % 2 === 0 ? "cheer" : "ready";
      figure.show({ legs: "stand", upper }, x, y, hero.x < x ? -1 : 1, time);
    }
    this.showPickups(pickups, time);
  }

  private showPickups(pickups: Pickup[], time: number): void {
    for (const pickup of pickups) {
      let image = this.pickups.get(pickup);
      if (!image) {
        image = addImage(this.scene, 0, 0, pickup.kind).setOrigin(0.5, 1).setDepth(PICKUP_DEPTH);
        this.pickups.set(pickup, image);
      }
      // Bobs gently once it lies still, to catch the eye.
      const lift = pickup.vy === 0 ? 1.5 + Math.sin(time / 220) * 1.5 : 0;
      image.setPosition(snapToCanvas(pickup.x), snapToCanvas(pickup.y - lift));
    }
    for (const [pickup, image] of this.pickups) {
      if (pickups.includes(pickup)) continue;
      image.destroy();
      this.pickups.delete(pickup);
    }
  }
}

function createFindTextures(textures: Phaser.Textures.TextureManager): void {
  if (textures.exists("crate")) return;

  const [width, height] = [24, CRATE_HEIGHT];
  const crate = new Pixels(width, height, CHARACTER_DETAIL);
  crate.rect(0, 0, width, height, INK);
  crate.rect(0.75, 0.75, width - 1.5, height - 1.5, WOOD.dark);
  for (let y = 4; y < height - 4; y += 4.5) {
    crate.rect(3, y, width - 6, 4, mix(WOOD.base, WOOD.dark, 0.35));
    crate.rect(3, y, width - 6, 0.5, WOOD.light);
    crate.rect(3, y + 4, width - 6, 0.5, WOOD.deep);
  }
  crate.capsule([4, height - 5], [width - 5, 4], 1.3, 1.3, WOOD, WOOD.deep);
  for (const x of [0.75, width - 4.25]) {
    crate.rect(x, 0.75, 3.5, height - 1.5, WOOD.base);
    crate.rect(x, 0.75, 0.5, height - 1.5, WOOD.light);
  }
  for (const y of [0.75, height - 4.25]) {
    crate.rect(0.75, y, width - 1.5, 3.5, WOOD.base);
    crate.rect(0.75, y, width - 1.5, 0.5, WOOD.shine);
    for (const x of [2, width - 3]) crate.rect(x, y + 1.25, 1, 1, INK);
  }
  // A brass star tells it apart from the boxes in the scenery.
  const brass = ramp(0xf0b93a);
  const [middleX, middleY] = [width / 2 - 0.5, height / 2 - 0.5];
  crate.capsule([middleX, middleY], [middleX, middleY], 5.6, 5.6, ramp(0xa8303e));
  for (let i = 0; i < 5; i++) {
    const angle = (i / 5) * Math.PI * 2 - Math.PI / 2;
    const tip = [middleX + Math.cos(angle) * 4.2, middleY + Math.sin(angle) * 4.2] as const;
    crate.capsule([middleX, middleY], tip, 1.5, 0.4, brass, brass.base);
  }
  crate.addTo(textures, "crate");

  // A gold star on a ribbon.
  const gold = ramp(0xf0b93a);
  const medal = new Pixels(14, 18, CHARACTER_DETAIL);
  medal.capsule([4.5, 1.5], [6.5, 7], 1.5, 1.5, ramp(0xc7443f));
  medal.capsule([8.5, 1.5], [6.5, 7], 1.5, 1.5, ramp(0x3f79bd));
  const points = Array.from({ length: 5 }, (_, i) => (i / 5) * Math.PI * 2 - Math.PI / 2);
  for (const angle of points) {
    medal.capsule([6.5, 11.5], [6.5 + Math.cos(angle) * 5, 11.5 + Math.sin(angle) * 5], 2.1, 0.5, gold);
  }
  medal.capsule([6.5, 11.5], [6.5, 11.5], 1.9, 1.9, ramp(0xffd96a), gold.dark);
  medal.addTo(textures, "medal");

  const bombs = new Pixels(16, 11, CHARACTER_DETAIL);
  for (const x of [4, 11]) drawGrenade(bombs, x, 6);
  bombs.addTo(textures, "bombs");

  const post = new Pixels(8, 52, CHARACTER_DETAIL);
  post.capsule([3.5, 3], [3.5, 52], 2.2, 2.2, WOOD);
  post.addTo(textures, "prisoner-post");

  const ropes = new Pixels(18, 32, CHARACTER_DETAIL);
  for (const y of [7, 10, 13]) ropes.capsule([3, y], [14, y + 0.8], 0.75, 0.75, ramp(0xe0cfa0), LEATHER.deep);
  ropes.addTo(textures, "prisoner-ropes");
}
