import type { Music } from "../audio/Jukebox";
import { SCREEN_HEIGHT, ZOOM } from "../config";
import { GROUND_Y } from "../sim/stage";
import type { Facing } from "../sim/world";
import { drawThroneRoom } from "./castleScenery";
import { between, ease, type Film } from "./Film";
import { createGunTexture } from "./gunArt";
import { addImage, FINE, noise } from "./pixels";
import { drawCastle, drawWilderness } from "./scenery";
import { drawBanner } from "./stonework";

export type StoryId = "intro" | "victory" | "defeat";

/** One scene of the story, which moves by itself until its time is up. */
export interface StoryScene {
  seconds: number;
  /** Told under the picture. {name} becomes the hero's name. */
  text: string;
  /** Whoever says it. Without a speaker, the storyteller does. */
  speaker?: "THE COMMANDER" | "{name}";
  /** Starts with this scene, and carries on until another scene changes it. */
  music?: Music;
  /** Sets the scene, and returns what happens in every frame. */
  play: (film: Film) => () => void;
}

const VILLAGE = { cabins: [150, 330, 560], lanterns: [262, 470] };

const QUIET_VALLEY: StoryScene = {
  seconds: 5.5,
  text: "Winter. A quiet valley in the Bavarian Alps.",
  music: "path",
  play: (film) => {
    film.valley(VILLAGE);
    const [neighbor, friend] = [film.villager(0), film.villager(1)];
    return () => {
      film.look(270 + ease(between(film.time, 0, 6)) * 110, 1);
      neighbor.show(250 + between(film.time, 0, 7) * 90, 1, "rest");
      friend.show(440, film.time > 2.5 ? -1 : 1, "rest");
    };
  },
};

const INVASION: StoryScene = {
  seconds: 5.5,
  text: "Then the Iron Legion came.",
  music: "boss",
  play: (film) => {
    film.valley(VILLAGE);
    film.tint(0xd898a0);
    const ranks = Array.from({ length: 7 }, (_, i) => film.soldier(i, i === 3 ? "guard" : "rifleman"));
    const banner = film.picture("banner", 0, 0, 30, 82, (pixels) => {
      pixels.rect(13, 0, 2, 82, 0x4a3a40);
      drawBanner(pixels, 5, 3, 44);
    });
    banner.setOrigin(0.5, 1).setDepth(2);
    return () => {
      const front = 560 - film.time * 34;
      film.look(front + 30, 1.45 - ease(between(film.time, 0, 5)) * 0.25);
      ranks.forEach((soldier, i) => soldier.show(front + i * 30, -1, i === 3 ? "ready" : "rest"));
      banner.setPosition(front + 82, GROUND_Y - 6 + Math.abs(Math.sin(film.time * 5)) * 1.2).setAngle(Math.sin(film.time * 5) * 1.5);
      for (let step = 0.4; step < 5.5; step += 0.5) if (film.cue(step)) film.play("land");
    };
  },
};

const ATTACK: StoryScene = {
  seconds: 5,
  text: "They burned the stores, and took the castle above.",
  play: (film) => {
    film.valley(VILLAGE);
    film.tint(0x9a7090);
    const shooters = [0, 1, 2].map((i) => film.soldier(i));
    const runners = [film.villager(0), film.villager(1)];
    return () => {
      const { time } = film;
      film.look(330, 1.1 + between(time, 0, 5) * 0.12);
      shooters.forEach((soldier, i) => {
        const beat = (time + i * 0.31) % 0.95;
        const isFiring = time > 0.6 && beat < 0.09;
        soldier.show(470 + i * 26, -1, "shoulder", { firing: isFiring });
        if (isFiring && film.cue(Math.floor((time + i * 0.31) / 0.95), `shot${i}`)) film.play("rifleman-shot");
      });
      runners.forEach((villager, i) => villager.show(330 + i * 40 - time * 95, -1, "forward", { running: true }));
      for (const [at, x, y] of [[0.8, 385, 150], [1.7, 200, 158], [2.7, 420, 178], [3.6, 360, 140]] as const) {
        if (film.cue(at)) film.explode(x, y, 34);
      }
      if (time > 0.9) film.fire(345, 144, 50, 24);
      if (time > 1.8) film.fire(165, 144, 50, 20);
    };
  },
};

const THREAT: StoryScene = {
  seconds: 5.5,
  text: "This castle is mine. So is your valley!",
  speaker: "THE COMMANDER",
  play: (film) => {
    film.picture("throne", 0, 0, 640, SCREEN_HEIGHT + 20, drawThroneRoom);
    film.light([{ x: 330, y: 150, color: 0xff8a3c, size: "large" }]);
    const { commander, show } = film.commander(500);
    return () => {
      const { time } = film;
      const arrived = between(time, 0, 2.2);
      commander.x = 520 - arrived * 90;
      commander.state = arrived < 1 ? "walking" : time < 3.6 ? "resting" : "warning";
      // His red eye glints as the cannon comes up.
      commander.timer = 0.4;
      film.look(commander.x - 24, 1.25 + ease(between(time, 1.8, 4)) * 0.55, GROUND_Y + 10 - ease(between(time, 1.8, 4)) * 14);
      for (const step of [0.2, 0.9, 1.6]) if (film.cue(step)) film.play("clank");
      show();
    };
  },
};

const MAP_SIZE = { width: 640, height: 210 };
const MAP_ROUTE = [[70, 158], [130, 172], [178, 140], [236, 160], [290, 126], [348, 146], [402, 108], [470, 116], [540, 84]] as const;

/** Where the red line is on the map, for a share of the way from the village to the castle. */
function routeAt(share: number): readonly [number, number] {
  const at = Math.min(share, 0.9999) * (MAP_ROUTE.length - 1);
  const from = Math.floor(at);
  const blend = ease(at - from);
  const [ax, ay] = MAP_ROUTE[from]!;
  const [bx, by] = MAP_ROUTE[from + 1]!;
  return [ax + (bx - ax) * (at - from), ay + (by - ay) * blend];
}

const PLAN: StoryScene = {
  seconds: 5.5,
  text: "The village has one plan, and needs one volunteer.",
  music: "path",
  play: (film) => {
    const { textures } = film.scene;
    if (!textures.exists("story-map")) {
      const texture = textures.createCanvas("story-map", MAP_SIZE.width * ZOOM, MAP_SIZE.height * ZOOM)!;
      texture.context.scale(ZOOM, ZOOM);
      paintMap(texture.context);
      texture.refresh();
    }
    film.scene.add.image(0, 0, "story-map").setOrigin(0).setScale(1 / ZOOM);
    return () => {
      const drawn = ease(between(film.time, 0.5, 4.2));
      const [tipX] = routeAt(drawn);
      const zoom = 1;
      const half = film.width / zoom / 2;
      film.look(Math.min(Math.max(tipX, half), MAP_SIZE.width - half), zoom, 189);
      for (let share = 0; share < drawn; share += 0.017) {
        if (Math.round(share / 0.017) % 3 === 2) continue;
        const [x, y] = routeAt(share);
        const [toX, toY] = routeAt(Math.min(share + 0.017, drawn));
        film.front.lineStyle(2.4, 0xb32f2f).lineBetween(x, y, toX, toY);
      }
      if (film.time < 4.3) return;
      // Then the castle is crossed out.
      const cross = between(film.time, 4.3, 4.6);
      if (film.cue(4.3)) film.play("hit");
      film.front.lineStyle(4, 0xb32f2f).lineBetween(545, 48, 545 + 44 * Math.min(1, cross * 2), 48 + 40 * Math.min(1, cross * 2));
      if (cross > 0.5) film.front.lineBetween(589, 48, 589 - 44 * (cross * 2 - 1), 48 + 40 * (cross * 2 - 1));
    };
  },
};

function paintMap(ctx: CanvasRenderingContext2D): void {
  const { width, height } = MAP_SIZE;
  ctx.fillStyle = "#e3c890";
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = "rgba(120, 80, 40, 0.13)";
  for (let i = 0; i < 46; i++) ctx.fillRect((i * 53) % width, (i * 37) % height, 14 + (i % 4) * 9, 3 + (i % 3) * 3);
  ctx.lineJoin = ctx.lineCap = "round";
  ctx.strokeStyle = "#5a3b2c";
  ctx.lineWidth = 1.3;
  for (const [x, base, size] of [[40, 118, 15], [120, 112, 22], [160, 116, 15], [230, 104, 24], [330, 94, 22], [372, 98, 15], [440, 86, 19], [280, 190, 14], [390, 184, 18], [480, 176, 22], [570, 170, 16]] as const) {
    ctx.fillStyle = "#f3e2b8";
    ctx.beginPath();
    ctx.moveTo(x - size, base);
    ctx.lineTo(x, base - size * 1.3);
    ctx.lineTo(x + size, base);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x, base - size * 1.3);
    ctx.lineTo(x + size * 0.15, base - size * 0.6);
    ctx.lineTo(x + size * 0.4, base - size * 0.2);
    ctx.stroke();
  }
  ctx.fillStyle = "#6d7a4a";
  for (let i = 0; i < 40; i++) {
    const [x, y] = [90 + ((i * 71) % 420), 176 + ((i * 29) % 24)];
    ctx.beginPath();
    ctx.moveTo(x - 3, y);
    ctx.lineTo(x, y - 8);
    ctx.lineTo(x + 3, y);
    ctx.fill();
  }
  ctx.fillStyle = "#8a4a3a";
  for (const [x, y] of [[36, 146], [52, 158], [30, 166]] as const) {
    ctx.fillRect(x, y, 11, 9);
    ctx.beginPath();
    ctx.moveTo(x - 3, y);
    ctx.lineTo(x + 5.5, y - 8);
    ctx.lineTo(x + 14, y);
    ctx.fill();
  }
  ctx.fillStyle = "#6a5a78";
  ctx.fillRect(545, 64, 44, 22);
  for (const [x, tall] of [[541, 34], [561, 46], [582, 34]] as const) {
    ctx.fillRect(x, 86 - tall, 12, tall);
    ctx.beginPath();
    ctx.moveTo(x - 2, 86 - tall);
    ctx.lineTo(x + 6, 72 - tall);
    ctx.lineTo(x + 14, 86 - tall);
    ctx.fill();
  }
}

const VOLUNTEER: StoryScene = {
  seconds: 5,
  text: "I'll take the mountain path.",
  speaker: "{name}",
  play: (film) => {
    film.valley(VILLAGE);
    film.tint(0xb0a8d8);
    const hero = film.hero();
    const crowd = [0, 1, 2].map((i) => film.villager(i));
    return () => {
      const { time } = film;
      const x = 330 + Math.min(1.4, time) * 80;
      const isUp = time > 2.6;
      const firing = [2.9, 3.15, 3.4].some((at) => time > at && time < at + 0.08);
      hero.show(x, 1, isUp ? "up" : "forward", { running: true, firing });
      for (const at of [2.9, 3.15, 3.4]) if (film.cue(at)) film.play(`shot-${film.lead.gun}`);
      crowd.forEach((villager, i) => {
        const hop = time > 3.5 ? Math.abs(Math.sin((time - 3.5) * 6 + i)) * 9 : 0;
        villager.show(372 - i * 27 + (i === 0 ? 0 : 4), 1, time > 3.5 ? "up" : "rest", { up: hop });
      });
      film.look(410 + ease(between(time, 0, 1.6)) * 20, 1.3 + ease(between(time, 1, 2.6)) * 0.45, GROUND_Y + 8);
    };
  },
};

const DEPARTURE: StoryScene = {
  seconds: 5.5,
  text: "Ten stages. One commander. No way back.",
  play: (film) => {
    film.valley({ castle: "near" });
    film.tint(0x7c84cc);
    const hero = film.hero();
    return () => {
      const { time } = film;
      const x = 200 + time * 108;
      hero.show(x, 1, "forward", { running: true });
      if (Math.floor(time * 5) % 2 === 0) film.effects.kickSnow(x - 4, GROUND_Y, 1, -1);
      film.look(x + 50 + time * 8, 1.4 - ease(between(time, 0, 4)) * 0.4);
      // Lightning over the castle.
      for (const at of [1.5, 3.7]) {
        if (film.cue(at)) film.play("commander-down");
        const age = time - at;
        if (age > 0 && age < 0.16) film.front.fillStyle(0xdfe6ff, 0.55 * (1 - age / 0.16)).fillRect(x - 500, -400, 1200, 800);
      }
    };
  },
};

const BREAKDOWN: StoryScene = {
  seconds: 5.5,
  text: "Impossible! My armor...",
  speaker: "THE COMMANDER",
  play: (film) => {
    film.picture("throne", 0, 0, 640, SCREEN_HEIGHT + 20, drawThroneRoom);
    film.light([]);
    const hero = film.hero();
    const { commander, show } = film.commander(450);
    commander.state = "dying";
    commander.phase = 3;
    return () => {
      const { time } = film;
      film.look(405, 1.35 + ease(between(time, 0, 4.5)) * 0.4, GROUND_Y + 8);
      hero.show(318, 1, time > 4 ? "up" : "forward");
      for (const [at, x, y, size] of [[0.4, 462, 160, 20], [1.1, 436, 172, 16], [1.7, 470, 142, 22], [2.3, 446, 150, 18], [2.9, 458, 178, 24], [3.4, 450, 156, 46]] as const) {
        if (film.cue(at)) film.explode(x, y, size);
      }
      if (time > 2.2) film.fire(438, 176, 26, 22);
      show();
    };
  },
};

const ROUT: StoryScene = {
  seconds: 5,
  text: "The Legion ran, and did not look back.",
  music: "victory",
  play: (film) => {
    film.valley({ cabins: [820], lanterns: [420, 650] });
    const legion = [0, 1, 2, 3, 4].map((i) => film.soldier(i));
    const hero = film.hero();
    return () => {
      const { time } = film;
      const x = 180 + time * 104;
      legion.forEach((soldier, i) => soldier.show(x + 96 + i * 24 + Math.sin(time * 3 + i * 2) * 4 + time * 5, 1, "rest", { running: true }));
      const beat = time % 0.6;
      const firing = time > 0.5 && beat < 0.08;
      hero.show(x, 1, "forward", { running: true, firing });
      if (firing && film.cue(Math.floor(time / 0.6), "shot")) {
        film.play(`shot-${film.lead.gun}`);
        film.effects.kickSnow(x + 84, GROUND_Y, 8, 1);
      }
      film.look(x + 84, 1.15);
    };
  },
};

const TRIUMPH: StoryScene = {
  seconds: 7,
  text: "{name} has freed the valley!",
  play: (film) => {
    film.valley(VILLAGE);
    film.tint(0xa89cd8);
    const hero = film.hero();
    const crowd = [0, 1, 2, 3].map((i) => film.villager(i));
    const places: [number, Facing][] = [[340, 1], [366, 1], [446, -1], [472, -1]];
    return () => {
      const { time } = film;
      const hop = (offset: number) => Math.max(0, Math.sin(time * 6.5 + offset)) * 12;
      hero.show(406, 1, "up", { up: time > 1 ? hop(0) * 0.7 : 0 });
      crowd.forEach((villager, i) => villager.show(places[i]![0], places[i]![1], "up", { up: hop(i * 1.7 + 1) }));
      film.look(406, 1.5 - ease(between(time, 0.5, 4)) * 0.45);
      for (const [at, x, y, color] of [[0.6, 330, 82, 0xff8a5a], [1.4, 480, 66, 0x7fd0ff], [2.2, 400, 88, 0xffe27a], [3.1, 300, 62, 0x9af08a], [3.8, 520, 84, 0xff7ac0], [4.6, 420, 60, 0xffc04a], [5, 340, 86, 0x7fd0ff]] as const) {
        film.firework(at, x, y, color);
      }
    };
  },
};

/** Climbs from left to right, for looking out from. */
const ridgeAt = (x: number) => GROUND_Y + Math.max(0, x - 250) * 0.55;

const NEXT_CASTLE: StoryScene = {
  seconds: 6,
  text: "But beyond the pass, a bigger castle waits...",
  play: (film) => {
    film.picture("wilderness", 0, 0, 640, SCREEN_HEIGHT + 20, drawWilderness, 0.2);
    film.picture("great-castle", 262, 14, 230, 230, (pixels) => drawCastle(pixels, 18, 196, 1.95), 0.45);
    film.picture("ridge", 0, GROUND_Y - 6, 700, 120, (pixels) => {
      for (let x = 0; x < pixels.width; x += FINE) {
        const top = ridgeAt(x) - GROUND_Y + 4 + noise(x / 20) * 2;
        pixels.rect(x, top, FINE, 5, 0xe6ebff);
        pixels.rect(x, top + 5, FINE, 4 + noise(x / 7) * 5, 0x9fb0e2);
        pixels.rect(x, top + 12, FINE, 110, 0x3a3564);
      }
    });
    film.tint(0xc08aa8);
    const hero = film.hero();
    return () => {
      const { time } = film;
      hero.show(110 + Math.min(1, between(time, 0, 2)) * 110, 1, "rest");
      film.look(230 + ease(between(time, 1.5, 5)) * 70, 1.7 - ease(between(time, 1.2, 4.5)) * 0.7, GROUND_Y + 10);
    };
  },
};

const LAST_STAND: StoryScene = {
  seconds: 5,
  text: "{name} fought to the last...",
  play: (film) => {
    film.valley({ lanterns: [420] });
    film.tint(0xb87884);
    const hero = film.hero();
    const legion = [0, 1, 2].map((i) => film.soldier(i));
    return () => {
      const { time } = film;
      const isDown = time > 2.4;
      if (isDown) hero.fall(340, 1, 1.3);
      else {
        const firing = time % 0.35 < 0.08;
        hero.show(340, 1, "forward", { firing });
        if (firing && film.cue(Math.floor(time / 0.35), "shot")) film.play(`shot-${film.lead.gun}`);
      }
      legion.forEach((soldier, i) => {
        const firing = !isDown && (time + i * 0.27) % 0.8 < 0.08;
        soldier.show(450 + i * 28 - between(time, 0, 1) * 12, -1, isDown ? "rest" : "shoulder", { firing });
      });
      for (const [at, x, size] of [[0.7, 300, 24], [1.5, 384, 26], [2.35, 352, 46]] as const) if (film.cue(at)) film.explode(x, GROUND_Y - 4, size);
      if (film.cue(2.5)) film.play("hero-down");
      film.look(385 - ease(between(time, 2, 4)) * 40, 1.25 + ease(between(time, 2, 4.5)) * 0.4);
    };
  },
};

const LAUGHTER: StoryScene = {
  seconds: 4.5,
  text: "Ha ha! Was that everything?",
  speaker: "THE COMMANDER",
  play: (film) => {
    film.picture("throne", 0, 0, 640, SCREEN_HEIGHT + 20, drawThroneRoom);
    film.tint(0xd89aa4);
    film.light([]);
    const { commander, show } = film.commander(430);
    commander.state = "resting";
    return () => {
      const laugh = film.time > 0.5 ? Math.abs(Math.sin(film.time * 11)) * 2.2 : 0;
      commander.y = GROUND_Y - laugh;
      film.look(414, 1.5 + between(film.time, 0, 4.5) * 0.3, GROUND_Y);
      show();
    };
  },
};

const HOPE: StoryScene = {
  seconds: 6,
  text: "But the valley has not given up. Try again!",
  music: "path",
  play: (film) => {
    film.valley({ cabins: [420, 560], lanterns: [330] });
    film.tint(0x8a90d4);
    const gun = createGunTexture(film.scene.textures, film.lead.gun);
    const planted = addImage(film.scene, 300, GROUND_Y - 10, gun).setAngle(81).setDepth(2);
    const villager = film.villager(0);
    return () => {
      const { time } = film;
      const x = 214 + between(time, 0.6, 2.6) * 72;
      const taken = time > 3.5;
      planted.setVisible(!taken);
      // Someone else takes up the gun, and holds it high.
      villager.show(x, 1, taken ? "up" : time > 2.8 ? "down" : "rest");
      if (film.cue(3.5)) film.play("upgrade");
      film.look(290 + ease(between(time, 3, 5.5)) * 30, 1.65 - ease(between(time, 3, 5.5)) * 0.4);
    };
  },
};

export const STORIES: Record<StoryId, readonly StoryScene[]> = {
  intro: [QUIET_VALLEY, INVASION, ATTACK, THREAT, PLAN, VOLUNTEER, DEPARTURE],
  victory: [BREAKDOWN, ROUT, TRIUMPH, NEXT_CASTLE],
  defeat: [LAST_STAND, LAUGHTER, HOPE],
};
