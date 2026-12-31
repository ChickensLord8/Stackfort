import { GRID_COLS, GRID_ROWS, GridCoord, SceneryProp, TILE_SIZE, TileType } from '../types';
import { MapId } from '../shared/mpRules';

export interface WorldMap {
  id: MapId;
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

function addBaseRimProps(
  props: SceneryProp[],
  nextId: () => number,
  rng: () => number,
  biome: MapId,
): void {
  const treeA: SceneryProp['kind'] =
    biome === 'twin_pillars' || biome === 'fortress_pass'
      ? 'autumn_tree'
      : biome === 'canyon' || biome === 'crossroads'
        ? 'pineSpruce'
        : 'pineA';
  const treeB: SceneryProp['kind'] =
    biome === 'twin_pillars' || biome === 'fortress_pass'
      ? 'cypress'
      : biome === 'canyon' || biome === 'crossroads'
        ? 'pineB'
        : 'pineB';
  const treeC: SceneryProp['kind'] =
    biome === 'twin_pillars' || biome === 'fortress_pass'
      ? 'autumn_tree'
      : biome === 'canyon' || biome === 'crossroads'
        ? 'pineSpruce'
        : 'oak';

  const rimSpots: Array<{ col: number; row: number; kind: SceneryProp['kind']; ox?: number; oy?: number; sc?: number }> = [
    // North forest border
    { col: 0, row: 1, kind: treeA, ox: -4, oy: -4, sc: 1.08 },
    { col: 1, row: 1, kind: treeB, ox: 6, oy: -10, sc: 0.96 },
    { col: 2, row: 1, kind: treeC, ox: 0, oy: -16, sc: 0.88 },
    { col: 3, row: 1, kind: treeA, ox: -6, oy: -12, sc: 0.82 },
    { col: 3, row: 1, kind: 'shrub', ox: 14, oy: -8, sc: 0.84 },
    { col: 8, row: 1, kind: treeB, ox: 4, oy: -16, sc: 0.86 },
    { col: 10, row: 1, kind: treeC, ox: 0, oy: -18, sc: 0.9 },
    { col: 12, row: 1, kind: treeA, ox: -2, oy: -16, sc: 0.84 },
    { col: 17, row: 1, kind: treeB, ox: 8, oy: -14, sc: 0.88 },
    { col: 18, row: 1, kind: 'shrub', ox: -12, oy: -10, sc: 0.86 },
    { col: 19, row: 1, kind: treeA, ox: 2, oy: -14, sc: 0.92 },
    { col: 20, row: 1, kind: treeC, ox: 4, oy: -10, sc: 0.98 },
    { col: 21, row: 1, kind: treeB, ox: 4, oy: -6, sc: 1.08 },

    // West & East border groves
    { col: 0, row: 2, kind: treeB, ox: -12, oy: -2, sc: 0.98 },
    { col: 0, row: 3, kind: treeA, ox: -14, oy: 0, sc: 0.88 },
    { col: 0, row: 3, kind: 'shrub', ox: 6, oy: -8, sc: 0.82 },
    { col: 0, row: 7, kind: treeC, ox: -12, oy: 4, sc: 0.92 },
    { col: 0, row: 8, kind: 'shrub', ox: 4, oy: 6, sc: 0.8 },
    { col: 0, row: 9, kind: treeA, ox: -10, oy: 4, sc: 0.98 },
    { col: 0, row: 10, kind: treeB, ox: -4, oy: 8, sc: 1.08 },

    { col: 21, row: 2, kind: treeA, ox: 12, oy: -2, sc: 0.98 },
    { col: 21, row: 3, kind: 'shrub', ox: -6, oy: 6, sc: 0.82 },
    { col: 21, row: 4, kind: treeB, ox: 14, oy: 2, sc: 0.9 },
    { col: 21, row: 8, kind: treeC, ox: 12, oy: 4, sc: 0.94 },
    { col: 21, row: 9, kind: 'shrub', ox: -4, oy: 8, sc: 0.84 },
    { col: 21, row: 10, kind: treeA, ox: 4, oy: 8, sc: 1.06 },

    // South forest border
    { col: 2, row: 10, kind: treeB, ox: -2, oy: 16, sc: 0.9 },
    { col: 3, row: 10, kind: 'shrub', ox: 12, oy: 14, sc: 0.82 },
    { col: 4, row: 10, kind: 'stump', ox: 2, oy: 18, sc: 0.92 },
    { col: 6, row: 10, kind: treeC, ox: 0, oy: 18, sc: 0.9 },
    { col: 14, row: 10, kind: treeA, ox: -4, oy: 18, sc: 0.9 },
    { col: 15, row: 10, kind: 'log', ox: 6, oy: 17, sc: 0.88 },
    { col: 16, row: 10, kind: treeB, ox: 4, oy: 16, sc: 0.88 },
    { col: 18, row: 10, kind: treeC, ox: 0, oy: 16, sc: 0.94 },
    { col: 19, row: 10, kind: 'shrub', ox: 8, oy: 14, sc: 0.88 },
  ];
  for (const s of rimSpots) {
    props.push({
      id: nextId(),
      kind: s.kind,
      col: s.col,
      row: s.row,
      offsetX: s.ox ?? 0,
      offsetY: s.oy ?? 0,
      rotation: rng() * Math.PI * 2,
      scale: s.sc ?? 1,
    });
  }
}

/**
 * Generates the classic wide alpine valley map with:
 * - Flowing riverbanks curving along the top and bottom edges
 * - Spacious open buildable meadow ideal for deep mazes
 * - Natural limestone boulder outcrops as strategic maze anchors
 */
export function createValleyMap(): WorldMap {
  const cols = GRID_COLS;
  const rows = GRID_ROWS;
  const tiles: TileType[][] = Array.from({ length: rows }, () =>
    Array.from({ length: cols }, () => TileType.Grass),
  );

  for (let c = 0; c < cols; c++) {
    tiles[0][c] = TileType.Water;
    if ((c >= 4 && c <= 7) || (c >= 13 && c <= 16)) {
      tiles[1][c] = TileType.Water;
    }
  }
  for (let c = 0; c < cols; c++) {
    tiles[rows - 1][c] = TileType.Water;
    if (c >= 8 && c <= 12) {
      tiles[rows - 2][c] = TileType.Water;
    }
  }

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

  tiles[spawn.row][0] = TileType.Path;
  tiles[spawn.row][spawn.col] = TileType.Spawn;
  tiles[base.row][base.col] = TileType.Base;
  tiles[base.row][cols - 1] = TileType.Path;
  tiles[spawn.row][2] = TileType.Path;
  tiles[base.row][19] = TileType.Path;

  const rng = createRng(42077);
  const props: SceneryProp[] = [];
  let propId = 1;
  const nextId = () => propId++;

  for (const r of rockCells) {
    props.push({
      id: nextId(),
      kind: 'boulder',
      col: r.col,
      row: r.row,
      offsetX: 0,
      offsetY: 0,
      rotation: rng() * Math.PI * 2,
      scale: 1.04,
    });
  }

  addBaseRimProps(props, nextId, rng, 'valley');

  // Storyboard props: siege red banner at portal, royal blue banners at keep, warm lanterns, reeds, logs & cove shrubs
  const extraProps: Array<{ col: number; row: number; kind: SceneryProp['kind']; ox?: number; oy?: number; sc?: number }> = [
    { col: 1, row: 4, kind: 'lantern', ox: 18, oy: 12, sc: 1 },
    { col: 1, row: 6, kind: 'lantern', ox: 18, oy: -12, sc: 1 },
    { col: 0, row: 4, kind: 'banner_red', ox: 18, oy: 14, sc: 1.02 },
    { col: 0, row: 6, kind: 'banner_red', ox: 18, oy: -14, sc: 1.02 },
    { col: 20, row: 5, kind: 'lantern', ox: -22, oy: 14, sc: 1 },
    { col: 20, row: 7, kind: 'lantern', ox: -22, oy: -14, sc: 1 },
    { col: 21, row: 5, kind: 'banner_blue', ox: -16, oy: 12, sc: 1.05 },
    { col: 21, row: 7, kind: 'banner_blue', ox: -16, oy: -12, sc: 1.05 },
    { col: 4, row: 1, kind: 'reeds', ox: -18, oy: 18, sc: 0.98 },
    { col: 6, row: 2, kind: 'reeds', ox: 10, oy: -20, sc: 0.85 },
    { col: 7, row: 1, kind: 'reeds', ox: 18, oy: 18, sc: 0.94 },
    { col: 13, row: 1, kind: 'reeds', ox: -18, oy: 18, sc: 0.98 },
    { col: 15, row: 2, kind: 'reeds', ox: -6, oy: -20, sc: 0.86 },
    { col: 16, row: 1, kind: 'reeds', ox: 18, oy: 18, sc: 0.9 },
    { col: 8, row: 10, kind: 'reeds', ox: -18, oy: -16, sc: 0.95 },
    { col: 10, row: 9, kind: 'reeds', ox: 4, oy: 20, sc: 0.86 },
    { col: 12, row: 10, kind: 'reeds', ox: 18, oy: -16, sc: 0.98 },
    { col: 5, row: 2, kind: 'log', ox: -2, oy: -18, sc: 0.88 },
    { col: 17, row: 10, kind: 'stump', ox: 8, oy: 14, sc: 0.82 },
    { col: 9, row: 1, kind: 'oak', ox: -6, oy: -15, sc: 0.78 },
  ];
  for (const s of extraProps) {
    props.push({
      id: nextId(),
      kind: s.kind,
      col: s.col,
      row: s.row,
      offsetX: s.ox ?? 0,
      offsetY: s.oy ?? 0,
      rotation: rng() * Math.PI * 2,
      scale: s.sc ?? 1,
    });
  }

  return { id: 'valley', cols, rows, tiles, spawn, base, props };
}

/**
 * Twin Bastions: golden-autumn highland plateau with carved sandstone ruin pillars & flickering braziers.
 */
export function createTwinPillarsMap(): WorldMap {
  const cols = GRID_COLS;
  const rows = GRID_ROWS;
  const tiles: TileType[][] = Array.from({ length: rows }, () =>
    Array.from({ length: cols }, () => TileType.Grass),
  );

  for (let c = 0; c < cols; c++) {
    tiles[0][c] = TileType.Water;
    tiles[rows - 1][c] = TileType.Water;
    if (c >= 9 && c <= 12) {
      tiles[1][c] = TileType.Water;
      tiles[rows - 2][c] = TileType.Water;
    }
  }

  const rockCells: GridCoord[] = [
    { col: 7, row: 3 },
    { col: 7, row: 8 },
    { col: 14, row: 3 },
    { col: 14, row: 8 },
    { col: 10, row: 5 },
    { col: 11, row: 6 },
  ];
  for (const r of rockCells) {
    tiles[r.row][r.col] = TileType.Rock;
  }

  const spawn: GridCoord = { col: 1, row: 6 };
  const base: GridCoord = { col: 20, row: 5 };

  tiles[spawn.row][0] = TileType.Path;
  tiles[spawn.row][spawn.col] = TileType.Spawn;
  tiles[spawn.row][2] = TileType.Path;
  tiles[base.row][base.col] = TileType.Base;
  tiles[base.row][cols - 1] = TileType.Path;
  tiles[base.row][19] = TileType.Path;

  const rng = createRng(88421);
  const props: SceneryProp[] = [];
  let propId = 1;
  const nextId = () => propId++;

  // Landmark sandstone ruin obelisks replacing generic boulders!
  for (const r of rockCells) {
    props.push({
      id: nextId(),
      kind: 'pillar',
      col: r.col,
      row: r.row,
      offsetX: 0,
      offsetY: 0,
      rotation: 0,
      scale: r.col === 10 || r.col === 11 ? 1.06 : 0.98,
    });
  }

  addBaseRimProps(props, nextId, rng, 'twin_pillars');

  const extraProps: Array<{ col: number; row: number; kind: SceneryProp['kind']; ox?: number; oy?: number; sc?: number }> = [
    { col: 1, row: 5, kind: 'brazier', ox: 18, oy: 12, sc: 1.0 },
    { col: 1, row: 7, kind: 'brazier', ox: 18, oy: -12, sc: 1.0 },
    { col: 0, row: 5, kind: 'banner_red', ox: 18, oy: 14, sc: 1.04 },
    { col: 0, row: 7, kind: 'banner_red', ox: 18, oy: -14, sc: 1.04 },
    { col: 20, row: 4, kind: 'brazier', ox: -22, oy: 14, sc: 1.0 },
    { col: 20, row: 6, kind: 'brazier', ox: -22, oy: -14, sc: 1.0 },
    { col: 21, row: 4, kind: 'banner_blue', ox: -16, oy: 12, sc: 1.06 },
    { col: 21, row: 6, kind: 'banner_blue', ox: -16, oy: -12, sc: 1.06 },
    { col: 9, row: 1, kind: 'reeds', ox: -16, oy: 18, sc: 0.92 },
    { col: 12, row: 1, kind: 'reeds', ox: 16, oy: 18, sc: 0.94 },
    { col: 9, row: 10, kind: 'reeds', ox: -16, oy: -16, sc: 0.92 },
    { col: 12, row: 10, kind: 'reeds', ox: 16, oy: -16, sc: 0.94 },
    { col: 6, row: 1, kind: 'cypress', ox: 8, oy: -14, sc: 0.98 },
    { col: 15, row: 1, kind: 'cypress', ox: -8, oy: -14, sc: 0.98 },
    { col: 5, row: 10, kind: 'cypress', ox: 4, oy: 16, sc: 0.95 },
    { col: 17, row: 10, kind: 'cypress', ox: -4, oy: 16, sc: 0.95 },
    { col: 8, row: 1, kind: 'brazier', ox: -18, oy: -4, sc: 0.85 },
    { col: 13, row: 10, kind: 'brazier', ox: 18, oy: 6, sc: 0.85 },
  ];
  for (const s of extraProps) {
    props.push({
      id: nextId(),
      kind: s.kind,
      col: s.col,
      row: s.row,
      offsetX: s.ox ?? 0,
      offsetY: s.oy ?? 0,
      rotation: rng() * Math.PI * 2,
      scale: s.sc ?? 1,
    });
  }

  return { id: 'twin_pillars', cols, rows, tiles, spawn, base, props };
}

/**
 * River Gorge: deep mossy blue-spruce pine gorge with slate crags & central split-river basin.
 */
export function createCanyonMap(): WorldMap {
  const cols = GRID_COLS;
  const rows = GRID_ROWS;
  const tiles: TileType[][] = Array.from({ length: rows }, () =>
    Array.from({ length: cols }, () => TileType.Grass),
  );

  for (let c = 0; c < cols; c++) {
    tiles[0][c] = TileType.Water;
    tiles[rows - 1][c] = TileType.Water;
  }

  // Central river pond splitting the valley into north & south lanes
  for (let c = 9; c <= 12; c++) {
    tiles[4][c] = TileType.Water;
    tiles[5][c] = TileType.Water;
    tiles[6][c] = TileType.Water;
    tiles[7][c] = TileType.Water;
  }

  const rockCells: GridCoord[] = [
    { col: 5, row: 2 },
    { col: 5, row: 9 },
    { col: 16, row: 2 },
    { col: 16, row: 9 },
  ];
  for (const r of rockCells) {
    tiles[r.row][r.col] = TileType.Rock;
  }

  const spawn: GridCoord = { col: 1, row: 5 };
  const base: GridCoord = { col: 20, row: 5 };

  tiles[spawn.row][0] = TileType.Path;
  tiles[spawn.row][spawn.col] = TileType.Spawn;
  tiles[spawn.row][2] = TileType.Path;
  tiles[base.row][base.col] = TileType.Base;
  tiles[base.row][cols - 1] = TileType.Path;
  tiles[base.row][19] = TileType.Path;

  const rng = createRng(19307);
  const props: SceneryProp[] = [];
  let propId = 1;
  const nextId = () => propId++;

  // Jagged stratified slate crags matching the mossy gorge biome
  for (const r of rockCells) {
    props.push({
      id: nextId(),
      kind: 'canyon_rock',
      col: r.col,
      row: r.row,
      offsetX: 0,
      offsetY: 0,
      rotation: rng() * Math.PI * 2,
      scale: 1.04,
    });
  }

  addBaseRimProps(props, nextId, rng, 'canyon');

  const extraProps: Array<{ col: number; row: number; kind: SceneryProp['kind']; ox?: number; oy?: number; sc?: number }> = [
    { col: 1, row: 4, kind: 'brazier', ox: 18, oy: 12, sc: 1 },
    { col: 1, row: 6, kind: 'brazier', ox: 18, oy: -12, sc: 1 },
    { col: 0, row: 4, kind: 'banner_red', ox: 18, oy: 14, sc: 1.02 },
    { col: 0, row: 6, kind: 'banner_red', ox: 18, oy: -14, sc: 1.02 },
    { col: 20, row: 4, kind: 'brazier', ox: -22, oy: 14, sc: 1 },
    { col: 20, row: 6, kind: 'brazier', ox: -22, oy: -14, sc: 1 },
    { col: 21, row: 4, kind: 'banner_blue', ox: -16, oy: 12, sc: 1.05 },
    { col: 21, row: 6, kind: 'banner_blue', ox: -16, oy: -12, sc: 1.05 },

    // Lush reeds & lantern beacons hugging the central gorge basin edges (never blocking buildable cells)
    { col: 9, row: 4, kind: 'reeds', ox: -14, oy: -16, sc: 1.0 },
    { col: 10, row: 4, kind: 'reeds', ox: 4, oy: -18, sc: 0.92 },
    { col: 12, row: 4, kind: 'reeds', ox: 16, oy: -14, sc: 0.96 },
    { col: 9, row: 7, kind: 'reeds', ox: -14, oy: 16, sc: 0.98 },
    { col: 11, row: 7, kind: 'reeds', ox: -2, oy: 18, sc: 0.92 },
    { col: 12, row: 7, kind: 'reeds', ox: 16, oy: 16, sc: 1.0 },
    { col: 9, row: 5, kind: 'reeds', ox: -20, oy: 8, sc: 0.88 },
    { col: 12, row: 6, kind: 'reeds', ox: 20, oy: -8, sc: 0.9 },

    // Scenic gorge moss logs & border spruce accents
    { col: 4, row: 1, kind: 'pineSpruce', ox: 4, oy: -16, sc: 0.88 },
    { col: 7, row: 1, kind: 'log', ox: -8, oy: -14, sc: 0.9 },
    { col: 15, row: 1, kind: 'pineSpruce', ox: 6, oy: -16, sc: 0.88 },
    { col: 11, row: 10, kind: 'log', ox: -4, oy: 18, sc: 0.92 },
    { col: 8, row: 10, kind: 'pineSpruce', ox: -2, oy: 18, sc: 0.86 },
  ];
  for (const s of extraProps) {
    props.push({
      id: nextId(),
      kind: s.kind,
      col: s.col,
      row: s.row,
      offsetX: s.ox ?? 0,
      offsetY: s.oy ?? 0,
      rotation: rng() * Math.PI * 2,
      scale: s.sc ?? 1,
    });
  }

  return { id: 'canyon', cols, rows, tiles, spawn, base, props };
}

/**
 * Serpent Pass: sun-drenched desert sandstone canyon with staggered rock walls carving a natural S-curve.
 */
export function createFortressPassMap(): WorldMap {
  const cols = GRID_COLS;
  const rows = GRID_ROWS;
  const tiles: TileType[][] = Array.from({ length: rows }, () =>
    Array.from({ length: cols }, () => TileType.Grass),
  );

  for (let c = 0; c < cols; c++) {
    tiles[0][c] = TileType.Water;
    tiles[rows - 1][c] = TileType.Water;
  }

  // Two staggered sandstone spurs creating a long natural S-curve ambush pass
  const rockCells: GridCoord[] = [
    // West canyon spur hanging from north bank
    { col: 6, row: 2 },
    { col: 6, row: 3 },
    { col: 6, row: 4 },
    { col: 6, row: 5 },
    { col: 6, row: 6 },
    // Center oasis rock island
    { col: 11, row: 5 },
    // East canyon spur rising from south bank
    { col: 15, row: 5 },
    { col: 15, row: 6 },
    { col: 15, row: 7 },
    { col: 15, row: 8 },
    { col: 15, row: 9 },
  ];
  for (const r of rockCells) {
    tiles[r.row][r.col] = TileType.Rock;
  }

  const spawn: GridCoord = { col: 1, row: 3 };
  const base: GridCoord = { col: 20, row: 8 };

  tiles[spawn.row][0] = TileType.Path;
  tiles[spawn.row][spawn.col] = TileType.Spawn;
  tiles[spawn.row][2] = TileType.Path;
  tiles[base.row][base.col] = TileType.Base;
  tiles[base.row][cols - 1] = TileType.Path;
  tiles[base.row][19] = TileType.Path;

  const rng = createRng(63109);
  const props: SceneryProp[] = [];
  let propId = 1;
  const nextId = () => propId++;

  for (const r of rockCells) {
    props.push({
      id: nextId(),
      kind: r.col === 11 ? 'pillar' : 'boulder',
      col: r.col,
      row: r.row,
      offsetX: 0,
      offsetY: 0,
      rotation: r.col === 11 ? 0 : rng() * Math.PI * 2,
      scale: r.col === 11 ? 1.08 : 0.96,
    });
  }

  addBaseRimProps(props, nextId, rng, 'fortress_pass');

  const extraProps: Array<{ col: number; row: number; kind: SceneryProp['kind']; ox?: number; oy?: number; sc?: number }> = [
    { col: 1, row: 2, kind: 'brazier', ox: 18, oy: 12, sc: 1 },
    { col: 1, row: 4, kind: 'brazier', ox: 18, oy: -12, sc: 1 },
    { col: 0, row: 2, kind: 'banner_red', ox: 18, oy: 14, sc: 1.04 },
    { col: 0, row: 4, kind: 'banner_red', ox: 18, oy: -14, sc: 1.04 },
    { col: 20, row: 7, kind: 'brazier', ox: -22, oy: 14, sc: 1 },
    { col: 20, row: 9, kind: 'brazier', ox: -22, oy: -14, sc: 1 },
    { col: 21, row: 7, kind: 'banner_blue', ox: -16, oy: 12, sc: 1.06 },
    { col: 21, row: 9, kind: 'banner_blue', ox: -16, oy: -12, sc: 1.06 },
    { col: 6, row: 7, kind: 'brazier', ox: 0, oy: -12, sc: 0.86 },
    { col: 15, row: 4, kind: 'brazier', ox: 0, oy: 12, sc: 0.86 },
    { col: 11, row: 1, kind: 'cypress', ox: 0, oy: -14, sc: 0.94 },
    { col: 11, row: 10, kind: 'cypress', ox: 0, oy: 16, sc: 0.94 },
  ];
  for (const s of extraProps) {
    props.push({
      id: nextId(),
      kind: s.kind,
      col: s.col,
      row: s.row,
      offsetX: s.ox ?? 0,
      offsetY: s.oy ?? 0,
      rotation: rng() * Math.PI * 2,
      scale: s.sc ?? 1,
    });
  }

  return { id: 'fortress_pass', cols, rows, tiles, spawn, base, props };
}

/**
 * Ashen Crossroads: volcanic slate highland with twin cooling pools and four central obsidian pillars forming 3 tactical lanes.
 */
export function createCrossroadsMap(): WorldMap {
  const cols = GRID_COLS;
  const rows = GRID_ROWS;
  const tiles: TileType[][] = Array.from({ length: rows }, () =>
    Array.from({ length: cols }, () => TileType.Grass),
  );

  for (let c = 0; c < cols; c++) {
    tiles[0][c] = TileType.Water;
    tiles[rows - 1][c] = TileType.Water;
  }

  // Twin water/lava basins dividing north, center, and south lanes
  for (let c = 8; c <= 10; c++) {
    tiles[3][c] = TileType.Water;
    tiles[4][c] = TileType.Water;
  }
  for (let c = 11; c <= 13; c++) {
    tiles[7][c] = TileType.Water;
    tiles[8][c] = TileType.Water;
  }

  const rockCells: GridCoord[] = [
    { col: 5, row: 5 },
    { col: 10, row: 6 },
    { col: 11, row: 5 },
    { col: 16, row: 6 },
  ];
  for (const r of rockCells) {
    tiles[r.row][r.col] = TileType.Rock;
  }

  const spawn: GridCoord = { col: 1, row: 6 };
  const base: GridCoord = { col: 20, row: 5 };

  tiles[spawn.row][0] = TileType.Path;
  tiles[spawn.row][spawn.col] = TileType.Spawn;
  tiles[spawn.row][2] = TileType.Path;
  tiles[base.row][base.col] = TileType.Base;
  tiles[base.row][cols - 1] = TileType.Path;
  tiles[base.row][19] = TileType.Path;

  const rng = createRng(99527);
  const props: SceneryProp[] = [];
  let propId = 1;
  const nextId = () => propId++;

  for (const r of rockCells) {
    props.push({
      id: nextId(),
      kind: 'canyon_rock',
      col: r.col,
      row: r.row,
      offsetX: 0,
      offsetY: 0,
      rotation: rng() * Math.PI * 2,
      scale: r.col === 10 || r.col === 11 ? 1.06 : 1.0,
    });
  }

  addBaseRimProps(props, nextId, rng, 'crossroads');

  const extraProps: Array<{ col: number; row: number; kind: SceneryProp['kind']; ox?: number; oy?: number; sc?: number }> = [
    { col: 1, row: 5, kind: 'brazier', ox: 18, oy: 12, sc: 1.04 },
    { col: 1, row: 7, kind: 'brazier', ox: 18, oy: -12, sc: 1.04 },
    { col: 0, row: 5, kind: 'banner_red', ox: 18, oy: 14, sc: 1.04 },
    { col: 0, row: 7, kind: 'banner_red', ox: 18, oy: -14, sc: 1.04 },
    { col: 20, row: 4, kind: 'brazier', ox: -22, oy: 14, sc: 1.04 },
    { col: 20, row: 6, kind: 'brazier', ox: -22, oy: -14, sc: 1.04 },
    { col: 21, row: 4, kind: 'banner_blue', ox: -16, oy: 12, sc: 1.06 },
    { col: 21, row: 6, kind: 'banner_blue', ox: -16, oy: -12, sc: 1.06 },
    { col: 7, row: 3, kind: 'brazier', ox: 16, oy: -4, sc: 0.88 },
    { col: 14, row: 8, kind: 'brazier', ox: -16, oy: 4, sc: 0.88 },
  ];
  for (const s of extraProps) {
    props.push({
      id: nextId(),
      kind: s.kind,
      col: s.col,
      row: s.row,
      offsetX: s.ox ?? 0,
      offsetY: s.oy ?? 0,
      rotation: rng() * Math.PI * 2,
      scale: s.sc ?? 1,
    });
  }

  return { id: 'crossroads', cols, rows, tiles, spawn, base, props };
}

export function createMapById(mapId: MapId): WorldMap {
  if (mapId === 'twin_pillars') return createTwinPillarsMap();
  if (mapId === 'canyon') return createCanyonMap();
  if (mapId === 'fortress_pass') return createFortressPassMap();
  if (mapId === 'crossroads') return createCrossroadsMap();
  return createValleyMap();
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
