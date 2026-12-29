import * as Phaser from "phaser";
import { drawLogo, LOGO_WIDTH } from "../art/lettering";
import { centerTitleScenery, createTitleScenery } from "../art/scenery";
import { Weather } from "../art/Weather";
import { profile } from "../profile/current";
import { ControlsPanel, drawCentered, MenuPanel, WHITE, type MenuItem } from "../ui/panels";
import { PanelStack, type Panel } from "../ui/PanelStack";
import { showScanlines } from "../ui/scanlines";

/** The landing screen. */
export class TitleScene extends Phaser.Scene {
  private panels!: PanelStack;
  private weather!: Weather;

  constructor() {
    super("title");
  }

  create(): void {
    createTitleScenery(this);
    this.weather = new Weather(this);
    this.panels = new PanelStack(this);
    this.panels.open(this.mainMenu());

    this.input.keyboard!.on("keydown", (event: KeyboardEvent) => this.panels.onKey(event.keyCode));
    const redraw = () => this.panels.redraw();
    this.scale.on("resize", redraw);
    this.events.once("shutdown", () => this.scale.off("resize", redraw));
  }

  override update(time: number): void {
    centerTitleScenery(this);
    this.weather.draw(time, 0, this.scale.width);
  }

  private mainMenu(): Panel {
    const { run } = profile;
    const items: MenuItem[] = [
      { label: () => "NEW RUN", select: () => (run ? this.panels.open(this.replaceMenu()) : this.newRun()) },
      { label: () => "CONTROLS", select: () => this.panels.open(new ControlsPanel(() => this.panels.close())) },
      { label: () => "OPTIONS", select: () => this.panels.open(this.optionsMenu()) },
    ];
    if (run) items.unshift({ label: () => "CONTINUE", select: () => this.scene.start("stage", run) });

    const menu = new MenuPanel({ items, top: 122, onEscape: () => {} });
    return {
      onKey: (code) => menu.onKey(code),
      draw: (ctx, width) => {
        drawLogo(ctx, Math.floor((width - LOGO_WIDTH) / 2), 24);
        menu.draw(ctx, width);
        drawCentered(ctx, "ARROWS: MOVE    ENTER: SELECT", width, 214, WHITE, 1);
      },
    };
  }

  private replaceMenu(): Panel {
    const back = () => this.panels.close();
    return new MenuPanel({
      title: "REPLACE SAVED RUN?",
      items: [
        { label: () => "NO", select: back },
        { label: () => "YES", select: () => this.newRun() },
      ],
      onEscape: back,
    });
  }

  private optionsMenu(): Panel {
    const back = () => this.panels.close();
    return new MenuPanel({
      title: "OPTIONS",
      items: [
        {
          label: () => `SCANLINES: ${profile.scanlines ? "ON" : "OFF"}`,
          select: () => {
            profile.scanlines = !profile.scanlines;
            showScanlines(this.game, profile.scanlines);
          },
        },
        { label: () => "BACK", select: back },
      ],
      onEscape: back,
    });
  }

  private newRun(): void {
    this.scene.start("hero");
  }
}
