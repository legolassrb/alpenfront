import type * as Phaser from "phaser";
import { WorldView } from "../art/WorldView";
import { STEP_SECONDS } from "../config";
import type { Look } from "../profile/look";
import { Demo, type DemoPlace } from "../sim/demo";

/** Draws the fight on the landing screen, without sound. */
export class Skirmish {
  private readonly demo: Demo;
  private readonly view: WorldView;
  private unspentSeconds = 0;
  private time = 0;

  constructor(scene: Phaser.Scene, look: Look, start: number, place: () => DemoPlace) {
    this.demo = new Demo(start, place);
    this.view = new WorldView(scene, this.demo.world, { look, outdoors: true });
  }

  update(seconds: number, clock: number): void {
    this.unspentSeconds += seconds;
    while (this.unspentSeconds >= STEP_SECONDS) {
      this.unspentSeconds -= STEP_SECONDS;
      this.demo.step();
    }
    this.time += seconds * 1000;
    this.view.advanceEffects(seconds);
    this.view.advance(seconds);
    this.view.showImpacts();
    this.view.show(this.time, clock);
  }
}
