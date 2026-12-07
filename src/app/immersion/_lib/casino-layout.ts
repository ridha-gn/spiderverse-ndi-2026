// Where everything stands in the casino room « Casino des Souvenirs — 2046 », without three.js: the room's size and
// the place of each object, as shares of the room's width and depth, so that a bigger room spreads the same objects
// further apart instead of leaving them huddled at the door. The room (_three/casino-room.ts) builds from it, Nova
// walks between its posts (nova-walk.ts), and the tests check that nothing blocks the way or another object.
//
// The room is entered from z = 0 (its doorway) and runs to z = -d; x runs from -w/2 (left) to w/2 (right).

import { POKER_TABLE, pokerFootprint } from "./casino-poker";

export type Spot = { x: number; z: number };
export type Footprint = { x0: number; x1: number; z0: number; z1: number };

/** A hall of 20 by 24 m, 10 m high: the user asked for a huge space (the first room was 7.2 by 8 m). */
export const CASINO_SIZE = { w: 20, d: 24, high: 10 } as const;

/** Where the colonnade stands along each long wall, as shares of the depth: clear of the door, the board, the
 * console and the case, which hang between its columns. */
const COLONNADE = [0.07, 0.6, 0.77, 0.95] as const;

export type CasinoLayout = {
  /** The round stage of the « Roue des Connaissances ». */
  stage: Spot & { r: number };
  poker: Spot;
  /** The poker table's turn: its +z (the visitor's side) towards the middle of the room, (sin turn, cos turn). */
  pokerTurn: number;
  dice: Spot;
  roulette: Spot;
  jackpot: Spot;
  /** The collection case, against the right wall. */
  caseAt: Spot;
  /** The console opening the casino's pages, against the left wall (built by gallery-rooms.ts). */
  console: Spot & { turn: number };
  /** The progress board, on the left wall near the entrance. */
  board: Spot & { turn: number };
  /** The Sidi Bou Said door, on the right wall (decoration). */
  door: Spot & { turn: number };
  lanterns: (Spot & { y: number })[];
  columns: Spot[];
  goldenDie: Spot;
  /** Depth of the welcome screen floating over the way in. */
  welcomeZ: number;
  /** What stands on the floor, as boxes: `onWall` for what leans on a wall (the case, the columns, the console). */
  footprints: { id: string; box: Footprint; onWall: boolean }[];
  /** The way from the doorway to the stage, kept free. */
  corridor: Footprint;
  /** Where Nova stops on its round, in walking order: by the stage, the dice, the poker, the board, the roulette, the jackpot. */
  posts: Spot[];
  /** The brass sconces on the long walls, one between each pair of columns, 0.1 m from the wall, turned to the room. */
  sconces: (Spot & { turn: number })[];
  /** A warm pool of light over each game table: centred on it, `r` covering the table and 0.4 m around it. */
  tablePools: (Spot & { id: TablePoolId; r: number })[];
};

export type TablePoolId = "des" | "poker" | "roulette" | "jackpot" | "roue";

const box = (x: number, z: number, hx: number, hz: number): Footprint => ({ x0: x - hx, x1: x + hx, z0: z - hz, z1: z + hz });

export function casinoLayout(w: number, d: number): CasinoLayout {
  const stage = { x: 0, z: -0.68 * d, r: 1.4 };
  const poker = { x: -0.25 * w, z: -0.2 * d };
  // Turned to the middle of the room as the dice table is (casino-room.ts, towardCentre).
  const pokerTurn = Math.atan2(0 - poker.x, -0.32 * d - poker.z);
  const dice = { x: 0.25 * w, z: -0.2 * d };
  const roulette = { x: -0.38 * w, z: -0.87 * d };
  const jackpot = { x: 0.38 * w, z: -0.87 * d };
  const caseAt = { x: w / 2 - 0.32, z: -0.43 * d };
  const console = { x: -w / 2 + 0.45, z: -0.43 * d, turn: Math.PI / 2 };
  const columns = COLONNADE.flatMap((share) => [
    { x: -w / 2 + 0.32, z: -share * d },
    { x: w / 2 - 0.32, z: -share * d },
  ]);
  /** The left column by the stage, where the golden die hides. */
  const byStage = columns[2];
  const board = { x: -w / 2 + 0.05, z: -0.25 * d, turn: Math.PI / 2 };
  const door = { x: w / 2 - 0.05, z: -0.22 * d, turn: -Math.PI / 2 };
  // What hangs on or leans against each long wall, with its half-width along the wall: a sconce stays 1 m clear of it.
  const onWall = [
    { side: -1, z: board.z, half: 0.8 },
    { side: -1, z: console.z, half: 0.75 },
    { side: 1, z: door.z, half: 0.8 },
    { side: 1, z: caseAt.z, half: 0.9 },
  ];
  const sconces = [-1, 1].flatMap((side) =>
    COLONNADE.slice(1)
      .map((share, i) => -((COLONNADE[i] + share) / 2) * d)
      .filter((z) => onWall.every((o) => o.side !== side || Math.abs(z - o.z) >= o.half + 1))
      .map((z) => ({ x: side * (w / 2 - 0.1), z, turn: -side * (Math.PI / 2) })),
  );
  const footprints = [
    { id: "stage", box: box(stage.x, stage.z, stage.r, stage.r), onWall: false },
    // The big oval poker table (2.3 × 1.35 m over its rail) turned to the middle, and its screen behind it (casino-poker.ts).
    { id: "poker", box: pokerFootprint(poker, pokerTurn), onWall: false },
    // The dice table turns to face the middle of the room, its big screen behind it: a box for any turn.
    { id: "dice", box: box(dice.x, dice.z, 1.1, 1.1), onWall: false },
    // The roulette table faces the entrance (casino-roulette-table.ts, ROULETTE_TABLE_BOX): 1.72 m across with its rail,
    // from its big screen behind (0.65 m) to its rail in front (0.52 m).
    { id: "roulette", box: { x0: roulette.x - 0.86, x1: roulette.x + 0.86, z0: roulette.z - 0.65, z1: roulette.z + 0.52 }, onWall: false },
    // The slot machine faces the entrance (casino-jackpot-table.ts, JACKPOT_TABLE_BOX), 1.3 times its model's size on a
    // plinth: its screen above it, 1.3 m across, from the plinth's back (0.54 m) to its front (0.6 m).
    { id: "jackpot", box: { x0: jackpot.x - 0.65, x1: jackpot.x + 0.65, z0: jackpot.z - 0.54, z1: jackpot.z + 0.6 }, onWall: false },
    { id: "case", box: { x0: caseAt.x - 0.3, x1: w / 2, z0: caseAt.z - 0.9, z1: caseAt.z + 0.9 }, onWall: true },
    { id: "console", box: { x0: -w / 2, x1: console.x + 0.35, z0: console.z - 0.75, z1: console.z + 0.75 }, onWall: true },
    ...columns.map((c, i) => ({ id: `column-${i}`, box: box(c.x, c.z, 0.3, 0.3), onWall: true })),
  ];
  return {
    stage,
    poker,
    pokerTurn,
    dice,
    roulette,
    jackpot,
    caseAt,
    console,
    board,
    door,
    // A row of lanterns each side of the aisle, from the welcome screen to the stage.
    lanterns: [0.2, 0.32, 0.44].flatMap((share) => [
      { x: -0.12 * w, z: -share * d, y: 5.2 },
      { x: 0.12 * w, z: -share * d, y: 5.2 },
    ]),
    columns,
    goldenDie: { x: byStage.x + 0.3, z: byStage.z + 0.15 },
    welcomeZ: -0.2 * d,
    footprints,
    corridor: { x0: -0.7, x1: 0.7, z0: stage.z + stage.r, z1: -0.3 },
    posts: [
      { x: stage.r + 0.9, z: stage.z + 1.1 },
      { x: 0.12 * w, z: -0.31 * d },
      { x: -0.12 * w, z: -0.31 * d },
      { x: -0.31 * w, z: -0.4 * d },
      { x: -0.25 * w, z: -0.86 * d },
      { x: 0.26 * w, z: -0.86 * d },
    ],
    sconces,
    // Each radius: the table's half-width (the dice table's half-diagonal, the poker's oval half-length, the roulette
    // table's half-diagonal, the jackpot's cabinet, the stage) and 0.4 m. The Roue's pool is the stage, lit by its own
    // spotlights.
    tablePools: [
      { id: "des", x: dice.x, z: dice.z, r: 0.77 + 0.4 },
      { id: "poker", x: poker.x, z: poker.z, r: POKER_TABLE.rx + 0.4 },
      { id: "roulette", x: roulette.x, z: roulette.z, r: 0.99 + 0.4 },
      { id: "jackpot", x: jackpot.x, z: jackpot.z, r: 0.65 + 0.4 },
      { id: "roue", x: stage.x, z: stage.z, r: stage.r + 0.4 },
    ],
  };
}
