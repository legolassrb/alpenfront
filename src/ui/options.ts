import type * as Phaser from "phaser";
import { Jukebox } from "../audio/Jukebox";
import { LEFT } from "../profile/controls";
import { MAX_VOLUME, profile } from "../profile/current";
import { MenuPanel } from "./panels";
import type { PanelStack } from "./PanelStack";
import { showScanlines } from "./scanlines";

/** Opens Options, which looks the same from the landing screen and the pause menu. */
export function openOptions(scene: Phaser.Scene, panels: PanelStack): void {
  const back = () => panels.close();
  const step = (volume: number, code: number) =>
    Math.min(MAX_VOLUME, Math.max(0, volume + (code === LEFT ? -1 : 1)));
  const percent = (volume: number) => (volume === 0 ? "OFF" : `${volume * 10}%`);
  const onOff = (on: boolean) => (on ? "ON" : "OFF");
  const toggleScanlines = () => {
    profile.scanlines = !profile.scanlines;
    showScanlines(scene.game, profile.scanlines);
  };
  const toggleShake = () => {
    profile.screenShake = !profile.screenShake;
  };

  panels.open(
    new MenuPanel({
      title: "OPTIONS",
      top: 58,
      items: [
        {
          label: () => `MUSIC: ${percent(profile.musicVolume)}`,
          adjust: (code) => {
            profile.musicVolume = step(profile.musicVolume, code);
            Jukebox.of(scene).updateVolume();
          },
        },
        {
          label: () => `SOUND: ${percent(profile.soundVolume)}`,
          adjust: (code) => {
            profile.soundVolume = step(profile.soundVolume, code);
          },
        },
        { label: () => `SCANLINES: ${onOff(profile.scanlines)}`, select: toggleScanlines, adjust: toggleScanlines },
        { label: () => `SCREEN SHAKE: ${onOff(profile.screenShake)}`, select: toggleShake, adjust: toggleShake },
        { label: () => "BACK", select: back },
      ],
      onEscape: back,
    }),
  );
}
