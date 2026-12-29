import * as Phaser from "phaser";
import { MAX_VOLUME, profile } from "../profile/current";

export type Music = "menu" | "path" | "castle" | "keep" | "boss" | "victory";

/** Each effect's loudness next to the others, from 0 to 1. */
const EFFECTS = {
  "shot-rifle": 0.32,
  "shot-machineGun": 0.13,
  "shot-shotgun": 0.55,
  "shot-marksman": 0.5,
  "shot-revolver": 0.17,
  "shot-flamethrower": 0.16,
  critical: 0.3,
  "hero-hurt": 0.7,
  burst: 0.5,
  upgrade: 0.22,
  "rifleman-shot": 0.4,
  hit: 0.5,
  ground: 0.25,
  "rifleman-down": 0.45,
  "hero-down": 0.7,
  jump: 0.35,
  land: 1,
  checkpoint: 0.6,
  "game-over": 0.7,
  explosion: 0.5,
  "commander-down": 0.6,
  clank: 0.3,
  cannon: 0.5,
  swing: 0.5,
  throw: 0.4,
  "gate-broken": 0.9,
  "menu-move": 0.45,
  "menu-select": 0.45,
  pause: 0.5,
  resume: 0.5,
};
export type Effect = keyof typeof EFFECTS;

/** Evens out the tracks, since some were recorded louder than others. */
const TRACKS: Record<Music, number> = {
  menu: 0.4,
  path: 0.6,
  castle: 0.36,
  keep: 0.36,
  boss: 0.38,
  victory: 0.55,
};
/** How loud music stays while the game is paused. */
const PAUSED_LEVEL = 0.35;

/** Loads and plays all audio. It runs beside the other scenes, so music carries on between them. */
export class Jukebox extends Phaser.Scene {
  private wanted: Music | undefined;
  private playing: Phaser.Sound.WebAudioSound | Phaser.Sound.HTML5AudioSound | undefined;
  private quiet = false;

  constructor() {
    super({ key: "jukebox", active: true });
  }

  static of(scene: Phaser.Scene): Jukebox {
    return scene.scene.get("jukebox") as Jukebox;
  }

  create(): void {
    for (const effect of Object.keys(EFFECTS)) this.load.audio(effect, `audio/${effect}.wav`);
    for (const track of Object.keys(TRACKS)) {
      this.load.audio(`music-${track}`, [`audio/music-${track}.ogg`, `audio/music-${track}.m4a`]);
    }
    // The game starts without waiting for audio. Music joins in once it has loaded.
    this.load.on("filecomplete", (key: string) => {
      if (key === `music-${this.wanted}`) this.startWanted();
    });
    this.load.start();
  }

  playMusic(track: Music): void {
    this.quiet = false;
    if (this.wanted === track) return this.updateVolume();
    this.stopMusic();
    this.wanted = track;
    this.startWanted();
  }

  stopMusic(): void {
    this.playing?.destroy();
    this.playing = undefined;
    this.wanted = undefined;
  }

  /** Lowers the music while the game is paused. */
  setQuiet(quiet: boolean): void {
    this.quiet = quiet;
    this.updateVolume();
  }

  play(effect: Effect): void {
    const volume = (EFFECTS[effect] * profile.soundVolume) / MAX_VOLUME;
    if (volume === 0 || this.sound.locked || !this.cache.audio.exists(effect)) return;
    this.sound.play(effect, { volume });
  }

  /** Applies the music volume chosen in Options. */
  updateVolume(): void {
    if (!this.wanted) return;
    const level = (TRACKS[this.wanted] * profile.musicVolume) / MAX_VOLUME;
    this.playing?.setVolume(this.quiet ? level * PAUSED_LEVEL : level);
  }

  private startWanted(): void {
    const key = `music-${this.wanted}`;
    if (!this.wanted || this.playing || !this.cache.audio.exists(key)) return;
    this.playing = this.sound.add(key, { loop: true }) as Phaser.Sound.WebAudioSound;
    this.updateVolume();
    this.playing.play();
  }
}
