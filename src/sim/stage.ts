/** A platform the hero can jump up through and land on. */
export interface Ledge {
  x: number;
  y: number;
  width: number;
}

export interface RiflemanSpawn {
  x: number;
  y: number;
  /** Whether he walks toward the hero. Riflemen on ledges hold their position. */
  walks: boolean;
}

export interface Stage {
  width: number;
  ledges: Ledge[];
  checkpoints: number[];
  riflemen: RiflemanSpawn[];
}

export const GROUND_Y = 188;

const onGround = (x: number): RiflemanSpawn => ({ x, y: GROUND_Y, walks: true });
const onLedge = (x: number, y: number): RiflemanSpawn => ({ x, y, walks: false });

export const MOUNTAIN_PATH: Stage = {
  width: 1900,
  checkpoints: [40, 680, 1280],
  ledges: [
    { x: 400, y: 146, width: 90 },
    { x: 780, y: 146, width: 80 },
    { x: 880, y: 104, width: 90 },
    { x: 1360, y: 146, width: 110 },
    { x: 1540, y: 146, width: 80 },
    { x: 1630, y: 104, width: 80 },
  ],
  riflemen: [
    onGround(330),
    onLedge(460, 146),
    onGround(600),
    onLedge(925, 104),
    onGround(980),
    onGround(1120),
    onLedge(1430, 146),
    onGround(1500),
    onLedge(1670, 104),
    onGround(1720),
    onGround(1780),
  ],
};
