import { GridCoord, TileType } from '../types';
import { inBounds, WorldMap } from './grid';

const DIRS: ReadonlyArray<GridCoord> = [
  { col: 1, row: 0 },
  { col: -1, row: 0 },
  { col: 0, row: 1 },
  { col: 0, row: -1 },
];

export function cellKey(col: number, row: number): number {
  return row * 1000 + col;
}

export function isBlockedCell(
  map: WorldMap,
  col: number,
  row: number,
  occupiedSet: Set<number>,
  extraBlocked?: GridCoord | null,
): boolean {
  if (!inBounds(col, row, map.cols, map.rows)) return true;
  if (extraBlocked && extraBlocked.col === col && extraBlocked.row === row) return true;
  const t = map.tiles[row][col];
  if (t === TileType.Water || t === TileType.Rock) return true;
  // Allow spawn and base to always be traversable
  if (t === TileType.Spawn || t === TileType.Base) return false;
  return occupiedSet.has(cellKey(col, row));
}

/**
 * BFS distance field from the base cell to every reachable tile.
 * Distance[row][col] = number of steps to base, or -1 if unreachable.
 */
export function computeDistanceField(
  map: WorldMap,
  occupiedSet: Set<number>,
  extraBlocked?: GridCoord | null,
): number[][] {
  const dist: number[][] = Array.from({ length: map.rows }, () =>
    Array.from({ length: map.cols }, () => -1),
  );

  const queueCol = new Int16Array(map.cols * map.rows);
  const queueRow = new Int16Array(map.cols * map.rows);
  let head = 0;
  let tail = 0;

  const { col: bc, row: br } = map.base;
  if (extraBlocked && extraBlocked.col === bc && extraBlocked.row === br) {
    return dist;
  }

  dist[br][bc] = 0;
  queueCol[tail] = bc;
  queueRow[tail] = br;
  tail++;

  while (head < tail) {
    const c = queueCol[head];
    const r = queueRow[head];
    head++;
    const nextD = dist[r][c] + 1;

    for (let i = 0; i < 4; i++) {
      const nc = c + DIRS[i].col;
      const nr = r + DIRS[i].row;
      if (nc < 0 || nc >= map.cols || nr < 0 || nr >= map.rows) continue;
      if (dist[nr][nc] !== -1) continue;
      if (isBlockedCell(map, nc, nr, occupiedSet, extraBlocked)) continue;
      dist[nr][nc] = nextD;
      queueCol[tail] = nc;
      queueRow[tail] = nr;
      tail++;
    }
  }

  return dist;
}

/**
 * Fast A* pathfinder from `start` to `goal` using Manhattan heuristic
 * and slight turn penalty preference for clean, natural-looking maze routes.
 */
export function findPath(
  map: WorldMap,
  start: GridCoord,
  goal: GridCoord,
  occupiedSet: Set<number>,
  extraBlocked?: GridCoord | null,
): GridCoord[] | null {
  if (isBlockedCell(map, start.col, start.row, occupiedSet, extraBlocked)) return null;
  if (isBlockedCell(map, goal.col, goal.row, occupiedSet, extraBlocked)) return null;
  if (start.col === goal.col && start.row === goal.row) return [start];

  const size = map.cols * map.rows;
  const idx = (c: number, r: number) => r * map.cols + c;

  const gScore = new Float32Array(size);
  gScore.fill(Infinity);
  const fScore = new Float32Array(size);
  fScore.fill(Infinity);
  const cameFrom = new Int32Array(size);
  cameFrom.fill(-1);
  const closed = new Uint8Array(size);
  const inOpen = new Uint8Array(size);

  const open: number[] = [];
  const startIdx = idx(start.col, start.row);
  const goalIdx = idx(goal.col, goal.row);

  gScore[startIdx] = 0;
  fScore[startIdx] = Math.abs(goal.col - start.col) + Math.abs(goal.row - start.row);
  open.push(startIdx);
  inOpen[startIdx] = 1;

  while (open.length > 0) {
    // Small grid (264 cells), linear scan over open array is super fast & zero-alloc
    let bestPos = 0;
    let bestIdx = open[0];
    let bestF = fScore[bestIdx];
    for (let i = 1; i < open.length; i++) {
      const candidate = open[i];
      if (fScore[candidate] < bestF) {
        bestF = fScore[candidate];
        bestIdx = candidate;
        bestPos = i;
      }
    }

    if (bestIdx === goalIdx) {
      const path: GridCoord[] = [];
      let cur = bestIdx;
      while (cur !== -1) {
        const c = cur % map.cols;
        const r = (cur - c) / map.cols;
        path.push({ col: c, row: r });
        cur = cameFrom[cur];
      }
      path.reverse();
      return path;
    }

    open[bestPos] = open[open.length - 1];
    open.pop();
    inOpen[bestIdx] = 0;
    closed[bestIdx] = 1;

    const cc = bestIdx % map.cols;
    const cr = (bestIdx - cc) / map.cols;
    const prev = cameFrom[bestIdx];
    const prevDc = prev === -1 ? 1 : cc - (prev % map.cols);
    const prevDr = prev === -1 ? 0 : cr - (prev - (prev % map.cols)) / map.cols;

    for (let i = 0; i < 4; i++) {
      const dc = DIRS[i].col;
      const dr = DIRS[i].row;
      const nc = cc + dc;
      const nr = cr + dr;
      if (nc < 0 || nc >= map.cols || nr < 0 || nr >= map.rows) continue;
      if (isBlockedCell(map, nc, nr, occupiedSet, extraBlocked)) continue;

      const nIdx = idx(nc, nr);
      if (closed[nIdx]) continue;

      // Tiny tie-breaking turn penalty keeps paths straight & readable without increasing true length
      const turnPenalty = dc === prevDc && dr === prevDr ? 0 : 0.01;
      const tentativeG = gScore[bestIdx] + 1 + turnPenalty;

      if (tentativeG < gScore[nIdx]) {
        cameFrom[nIdx] = bestIdx;
        gScore[nIdx] = tentativeG;
        const h = Math.abs(goal.col - nc) + Math.abs(goal.row - nr);
        fScore[nIdx] = tentativeG + h;
        if (!inOpen[nIdx]) {
          open.push(nIdx);
          inOpen[nIdx] = 1;
        }
      }
    }
  }

  return null;
}

export interface PlacementCheckResult {
  valid: boolean;
  reason?: 'out_of_bounds' | 'unbuildable' | 'occupied' | 'enemy_on_tile' | 'blocks_spawn' | 'blocks_enemy';
  previewPath: GridCoord[] | null;
}

/**
 * Strict anti-block validation:
 * 1. Tile must be buildable grass and unoccupied.
 * 2. No active enemy may currently occupy the tile.
 * 3. Spawn must still have a valid path to Base.
 * 4. Every currently active enemy cell must still have a valid path to Base.
 */
export function validateTowerPlacement(
  map: WorldMap,
  target: GridCoord,
  occupiedSet: Set<number>,
  enemyCells: GridCoord[],
): PlacementCheckResult {
  if (!inBounds(target.col, target.row, map.cols, map.rows)) {
    return { valid: false, reason: 'out_of_bounds', previewPath: null };
  }
  if (target.col <= 1 || target.col >= map.cols - 2 || map.tiles[target.row][target.col] !== TileType.Grass) {
    return { valid: false, reason: 'unbuildable', previewPath: null };
  }
  if (occupiedSet.has(cellKey(target.col, target.row))) {
    return { valid: false, reason: 'occupied', previewPath: null };
  }
  for (const ec of enemyCells) {
    if (ec.col === target.col && ec.row === target.row) {
      return { valid: false, reason: 'enemy_on_tile', previewPath: null };
    }
  }

  // BFS from base validates both spawn AND every active enemy in O(W*H)
  const distField = computeDistanceField(map, occupiedSet, target);
  if (distField[map.spawn.row][map.spawn.col] === -1) {
    return { valid: false, reason: 'blocks_spawn', previewPath: null };
  }

  for (const ec of enemyCells) {
    if (!inBounds(ec.col, ec.row, map.cols, map.rows) || distField[ec.row][ec.col] === -1) {
      return { valid: false, reason: 'blocks_enemy', previewPath: null };
    }
  }

  const previewPath = findPath(map, map.spawn, map.base, occupiedSet, target);
  if (!previewPath) {
    return { valid: false, reason: 'blocks_spawn', previewPath: null };
  }

  return { valid: true, previewPath };
}
