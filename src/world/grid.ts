import { GRID_COLS, GRID_ROWS, GridCoord, SceneryProp, TILE_SIZE, TileType } from '../types';

export interface WorldMap {
  cols: number;
  rows: number;
  tiles: TileType[][];
  spawn: GridCoord;
  base: GridCoord;
  props: SceneryProp[];
}

export function cellToWorld(col: number, row: number): { x: number; y: number } {
  return {
    x: (col + 0.5) * TILE_SIZE,
    y: (row + 0.5) * TILE_SIZE,
  };
}

export function worldToCell(x: number, y: number): GridCoord {
  return {
    col: Math.floor(x / TILE_SIZE),
    row: Math.floor(y / TILE_SIZE),
  };
}

export function inBounds(col: number, row: number, cols = GRID_COLS, rows = GRID_ROWS): boolean {
  return col >= 0 && col < cols && row >= 0 && row < rows;
}

/** Deterministic PRNG (Mulberry32) so scenery is identical and crisp on every run. */
function createRng(seed: number): () => number {
  let s = seed | 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Generates a wide alpine valley map with:
 * - Flowing riverbanks curving along the top and bottom edges and a scenic bend
 * - Spacious open buildable meadow (cols 2..19, rows 2..9) ideal for deep mazes
 * - Natural limestone boulder outcrops as strategic maze anchors
 * - Portal spawn on the west edge, fortified castle keep on the east edge
 */
export function createValleyMap(): WorldMap {
  const cols = GRID_COLS;
  const rows = GRID_ROWS;
  const tiles: TileType[][] = Array.from({ length: rows }, () =>
    Array.from({ length: cols }, () => TileType.Grass),
  );

  // Flowing northern river channel along the top edge with natural meanders
  for (let c = 0; c < cols; c++) {
    tiles[0][c] = TileType.Water;
    if ((c >= 4 && c <= 7) || (c >= 13 && c <= 16)) {
      tiles[1][c] = TileType.Water;
    }
  }

  // Flowing southern river channel along the bottom edge with a broad bank
  for (let c = 0; c < cols; c++) {
    tiles[rows - 1][c] = TileType.Water;
    if (c >= 8 && c <= 12) {
      tiles[rows - 2][c] = TileType.Water;
    }
  }

  // Subtle decorative natural river inlets / shallow rock outcrops to invite fun mazes
  const rockCells: GridCoord[] = [
    { col: 7, row: 4 },
    { col: 14, row: 7 },
    { col: 11, row: 5 },
  ];
  for (const r of rockCells) {
    tiles[r.row][r.col] = TileType.Rock;
  }

  const spawn: GridCoord = { col: 1, row: 5 };
  const base: GridCoord = { col: 20, row: 6 };

  // Approach dirt pads directly behind spawn and in front of base
  tiles[spawn.row][0] = TileType.Path;
  tiles[spawn.row][spawn.col] = TileType.Spawn;
  tiles[base.row][base.col] = TileType.Base;
  tiles[base.row][cols - 1] = TileType.Path;

  // Give clear staging grass pads around spawn and base
  tiles[spawn.row][2] = TileType.Path;
  tiles[base.row][19] = TileType.Path;

  // Populate sprite-stacked scenery props on non-buildable water banks, rock outcrops, and edges
  const rng = createRng(42077);
  const props: SceneryProp[] = [];
  let propId = 1;

  // Boulders on Rock tiles (these physically block building and pathfinding)
  for (const r of rockCells) {
    props.push({
      id: propId++,
      kind: 'boulder',
      col: r.col,
      row: r.row,
      offsetX: 0,
      offsetY: 0,
      rotation: rng() * Math.PI * 2,
      scale: 1.0,
    });
  }

  // Scenic trees & lanterns tucked cleanly onto the outer rim (never hiding buildable tiles!)
  const rimSpots: Array<{ col: number; row: number; kind: SceneryProp['kind']; ox?: number; oy?: number; sc?: number }> = [
    { col: 0, row: 1, kind: 'pineA', ox: -4, oy: -4, sc: 1.05 },
    { col: 1, row: 1, kind: 'pineB', ox: 6, oy: -10, sc: 0.92 },
    { col: 2, row: 1, kind: 'oak', ox: 0, oy: -16, sc: 0.85 },
    { col: 3, row: 1, kind: 'pineA', ox: -6, oy: -12, sc: 0.8 },
    { col: 8, row: 1, kind: 'pineB', ox: 4, oy: -16, sc: 0.82 },
    { col: 10, row: 1, kind: 'oak', ox: 0, oy: -18, sc: 0.86 },
    { col: 12, row: 1, kind: 'pineA', ox: -2, oy: -16, sc: 0.8 },
    { col: 17, row: 1, kind: 'pineB', ox: 8, oy: -14, sc: 0.84 },
    { col: 19, row: 1, kind: 'pineA', ox: 2, oy: -14, sc: 0.9 },
    { col: 20, row: 1, kind: 'oak', ox: 4, oy: -10, sc: 0.95 },
    { col: 21, row: 1, kind: 'pineB', ox: 4, oy: -6, sc: 1.05 },

    { col: 0, row: 2, kind: 'pineB', ox: -12, oy: -2, sc: 0.95 },
    { col: 0, row: 3, kind: 'pineA', ox: -14, oy: 0, sc: 0.86 },
    { col: 0, row: 7, kind: 'oak', ox: -12, oy: 4, sc: 0.9 },
    { col: 0, row: 9, kind: 'pineA', ox: -10, oy: 4, sc: 0.96 },
    { col: 0, row: 10, kind: 'pineB', ox: -4, oy: 8, sc: 1.05 },

    { col: 21, row: 2, kind: 'pineA', ox: 12, oy: -2, sc: 0.96 },
    { col: 21, row: 4, kind: 'pineB', ox: 14, oy: 2, sc: 0.88 },
    { col: 21, row: 8, kind: 'oak', ox: 12, oy: 4, sc: 0.92 },
    { col: 21, row: 10, kind: 'pineA', ox: 4, oy: 8, sc: 1.04 },

    { col: 2, row: 10, kind: 'pineB', ox: -2, oy: 16, sc: 0.86 },
    { col: 4, row: 10, kind: 'stump', ox: 2, oy: 18, sc: 0.9 },
    { col: 6, row: 10, kind: 'oak', ox: 0, oy: 18, sc: 0.86 },
    { col: 14, row: 10, kind: 'pineA', ox: -4, oy: 18, sc: 0.86 },
    { col: 16, row: 10, kind: 'pineB', ox: 4, oy: 16, sc: 0.84 },
    { col: 18, row: 10, kind: 'oak', ox: 0, oy: 16, sc: 0.9 },

    // Warm lanterns flanking spawn portal & castle gate
    { col: 1, row: 4, kind: 'lantern', ox: 18, oy: 12, sc: 1 },
    { col: 1, row: 6, kind: 'lantern', ox: 18, oy: -12, sc: 1 },
    { col: 20, row: 5, kind: 'lantern', ox: -22, oy: 14, sc: 1 },
    { col: 20, row: 7, kind: 'lantern', ox: -22, oy: -14, sc: 1 },

    // Riverbank reeds hugging the water edges
    { col: 4, row: 1, kind: 'reeds', ox: -18, oy: 18, sc: 0.95 },
    { col: 7, row: 1, kind: 'reeds', ox: 18, oy: 18, sc: 0.9 },
    { col: 13, row: 1, kind: 'reeds', ox: -18, oy: 18, sc: 0.95 },
    { col: 16, row: 1, kind: 'reeds', ox: 18, oy: 18, sc: 0.88 },
    { col: 8, row: 10, kind: 'reeds', ox: -18, oy: -16, sc: 0.92 },
    { col: 12, row: 10, kind: 'reeds', ox: 18, oy: -16, sc: 0.95 },
  ];

  for (const s of rimSpots) {
    props.push({
      id: propId++,
      kind: s.kind,
      col: s.col,
      row: s.row,
      offsetX: s.ox ?? 0,
      offsetY: s.oy ?? 0,
      rotation: rng() * Math.PI * 2,
      scale: s.sc ?? 1,
    });
  }

  return {
    cols,
    rows,
    tiles,
    spawn,
    base,
    props,
  };
}

export function isCellWalkableBase(map: WorldMap, col: number, row: number): boolean {
  if (!inBounds(col, row, map.cols, map.rows)) return false;
  const t = map.tiles[row][col];
  return t !== TileType.Water && t !== TileType.Rock;
}

export function isCellBuildable(map: WorldMap, col: number, row: number): boolean {
  if (!inBounds(col, row, map.cols, map.rows)) return false;
  // Keep outer frame cols 0 and 21 clear for scenery & portal/castle approaches
  if (col <= 1 || col >= map.cols - 2) return false;
  const t = map.tiles[row][col];
  return t === TileType.Grass;
}
