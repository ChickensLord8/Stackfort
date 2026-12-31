import { CameraTransform } from '../core/input';
import { getTowerStats, TOWER_DEFS } from '../entities/towers';
import {
  EnemyEntity,
  EnemyType,
  GamePhase,
  GRID_COLS,
  GRID_ROWS,
  GridCoord,
  LightningArcEffect,
  ProjectileEntity,
  TILE_SIZE,
  TileType,
  TowerEntity,
  TowerType,
  WORLD_HEIGHT,
  WORLD_WIDTH,
} from '../types';
import { cellToWorld, isCellBuildable, WorldMap } from '../world/grid';
import { PlacementCheckResult } from '../world/pathfinding';
import { ParticleSystem } from './particles';
import { SpriteStackRenderer } from './spriteStack';

export interface RenderState {
  phase: GamePhase;
  time: number;
  map: WorldMap;
  towers: TowerEntity[];
  enemies: EnemyEntity[];
  projectiles: ProjectileEntity[];
  currentPath: GridCoord[];
  hoverCell: GridCoord | null;
  selectedBuildTower: TowerType | null;
  selectedTower: TowerEntity | null;
  hoverValidation: PlacementCheckResult | null;
  canAffordBuild: boolean;
  shakeX: number;
  shakeY: number;
  particles: ParticleSystem;
  baseHitFlash: number;
  barrageAimWorld?: { x: number; y: number } | null;
  barrageRadiusPx?: number;
  lightningArcs?: LightningArcEffect[];
}

interface DrawItem {
  sortY: number;
  draw: () => void;
}

interface LilyPad {
  x: number;
  y: number;
  r: number;
  angle: number;
  hasFlower: boolean;
  flowerColor: string;
  phase: number;
}

// Fast deterministic value noise helpers for organic baked ground
function hash2D(ix: number, iy: number): number {
  let n = Math.imul(ix, 374761393) + Math.imul(iy, 668265263);
  n = (n ^ (n >>> 13)) >>> 0;
  n = Math.imul(n, 1274126177) >>> 0;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

function smoothNoise(x: number, y: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const a = hash2D(ix, iy);
  const b = hash2D(ix + 1, iy);
  const c = hash2D(ix, iy + 1);
  const d = hash2D(ix + 1, iy + 1);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

function fbm(x: number, y: number): number {
  return (
    smoothNoise(x, y) * 0.56 +
    smoothNoise(x * 2.03 + 17.1, y * 2.03 + 31.7) * 0.29 +
    smoothNoise(x * 4.07 + 43.2, y * 4.07 + 11.3) * 0.15
  );
}

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function lerpChannel(a: number, b: number, t: number): number {
  return Math.round(a + (b - a) * t);
}

export class GameRenderer {
  public readonly stacks: SpriteStackRenderer;
  private terrainCanvas: HTMLCanvasElement;
  private waterShelfCanvas: HTMLCanvasElement;
  private buildGridCanvas: HTMLCanvasElement;
  private vignetteCanvas: HTMLCanvasElement;
  private backdropCanvas: HTMLCanvasElement;
  private lastViewportKey = '';
  private bakedMapId: string | null = null;
  private terrainReady = false;
  private drawQueue: DrawItem[] = [];
  private lilyPads: LilyPad[] = [];
  private foamPts: Array<{ x: number; y: number; r: number; phase: number }> = [];

  constructor() {
    this.stacks = new SpriteStackRenderer();
    this.terrainCanvas = document.createElement('canvas');
    this.terrainCanvas.width = WORLD_WIDTH;
    this.terrainCanvas.height = WORLD_HEIGHT;
    this.waterShelfCanvas = document.createElement('canvas');
    this.waterShelfCanvas.width = WORLD_WIDTH;
    this.waterShelfCanvas.height = WORLD_HEIGHT;
    this.buildGridCanvas = document.createElement('canvas');
    this.buildGridCanvas.width = WORLD_WIDTH;
    this.buildGridCanvas.height = WORLD_HEIGHT;
    this.vignetteCanvas = document.createElement('canvas');
    this.backdropCanvas = document.createElement('canvas');
  }

  public computeCamera(
    cssWidth: number,
    cssHeight: number,
    phase: GamePhase,
    time: number,
  ): CameraTransform {
    // Full-bleed viewport framing: HUD floats cleanly over outer river banks while the
    // entire playable valley stretches nearly edge-to-edge across the screen.
    const isNarrow = cssWidth < 680;
    const padTop = phase === GamePhase.Title ? 0 : isNarrow ? 54 : 2;
    const padBottom = phase === GamePhase.Title ? 0 : isNarrow ? 82 : 2;
    const padX = phase === GamePhase.Title ? 0 : 2;

    const availW = Math.max(300, cssWidth - padX * 2);
    const availH = Math.max(200, cssHeight - padTop - padBottom);

    let scale = Math.min(availW / WORLD_WIDTH, availH / WORLD_HEIGHT);
    if (phase === GamePhase.Title) {
      // Closer cinematic diorama framing while keeping portal and keep cleanly visible
      const coverScale = Math.max(cssWidth / WORLD_WIDTH, cssHeight / WORLD_HEIGHT);
      scale = Math.min(coverScale * 0.99, Math.max(scale * 1.06, coverScale * 0.94));
    }

    const driftX = phase === GamePhase.Title ? Math.sin(time * 0.22) * 24 : 0;
    const driftY = phase === GamePhase.Title ? Math.cos(time * 0.17) * 8 : 0;

    const offsetX = (cssWidth - WORLD_WIDTH * scale) * 0.5 + driftX;
    const offsetY =
      phase === GamePhase.Title
        ? (cssHeight - WORLD_HEIGHT * scale) * 0.5 + driftY
        : padTop + (availH - WORLD_HEIGHT * scale) * 0.5;

    return { offsetX, offsetY, scale, cssWidth, cssHeight };
  }

  private sampleWaterField(map: WorldMap, wx: number, wy: number): number {
    // Smooth organic distance-ish water mask in [0=land, 1=deep water] using bilinear grid interpolation
    // perturbed with subtle multi-octave shoreline noise so banks curve naturally instead of box corners.
    const gx = wx / TILE_SIZE - 0.5;
    const gy = wy / TILE_SIZE - 0.5;
    const cx = Math.floor(gx);
    const cy = Math.floor(gy);
    const tx = gx - cx;
    const ty = gy - cy;
    const sx = tx * tx * (3 - 2 * tx);
    const sy = ty * ty * (3 - 2 * ty);

    const isWaterAt = (c: number, r: number): number => {
      // Seamless river continuation beyond east/west world bounds for top & bottom rows
      const cc = clamp(c, 0, map.cols - 1);
      if (r < 0 || r >= map.rows) return 1;
      return map.tiles[r][cc] === TileType.Water ? 1 : 0;
    };

    const w00 = isWaterAt(cx, cy);
    const w10 = isWaterAt(cx + 1, cy);
    const w01 = isWaterAt(cx, cy + 1);
    const w11 = isWaterAt(cx + 1, cy + 1);
    const bil = lerp(lerp(w00, w10, sx), lerp(w01, w11, sx), sy);

    // Subtle sinusoidal bank warp so shorelines feel carved by river current
    const warp = (fbm(wx * 0.018, wy * 0.018) - 0.5) * 0.24;
    return clamp(bil + warp, 0, 1);
  }

  private bakeStaticTerrain(map: WorldMap): void {
    const tCtx = this.terrainCanvas.getContext('2d')!;
    const sCtx = this.waterShelfCanvas.getContext('2d')!;
    tCtx.clearRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
    sCtx.clearRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);

    // 1. Pixel-level painterly terrain & rounded shoreline mask (runs once at startup, ~8ms)
    const landImg = tCtx.createImageData(WORLD_WIDTH, WORLD_HEIGHT);
    const shelfImg = sCtx.createImageData(WORLD_WIDTH, WORLD_HEIGHT);
    const ld = landImg.data;
    const sd = shelfImg.data;

    // Precompute spawn/base plazas for smooth organic stone/dirt road blending
    const spawnX = (map.spawn.col + 0.5) * TILE_SIZE;
    const spawnY = (map.spawn.row + 0.5) * TILE_SIZE;
    const baseX = (map.base.col + 0.5) * TILE_SIZE;
    const baseY = (map.base.row + 0.5) * TILE_SIZE;

    for (let y = 0; y < WORLD_HEIGHT; y++) {
      // Soft vertical valley light gradient (slightly sunlit mid-meadow, lush shaded edges)
      const ny = y / WORLD_HEIGHT;
      const valleyShade = 1.0 - Math.pow((ny - 0.5) * 1.45, 2) * 0.07;

      for (let x = 0; x < WORLD_WIDTH; x++) {
        const idx = (y * WORLD_WIDTH + x) * 4;
        const wf = this.sampleWaterField(map, x, y);
        const macro = fbm(x * 0.009, y * 0.009);
        const detail = smoothNoise(x * 0.085 + 9.2, y * 0.085 + 3.7);
        const micro = hash2D(x, y);

        // Submerged shallow shelf + bank cast shadow in the water layer
        if (wf > 0.12) {
          // Near shore (wf close to 0.5) gets bright turquoise sandbar glow
          const shoreGlow = Math.exp(-Math.pow((wf - 0.52) / 0.19, 2));
          // Slight northern-bank cliff shadow cast southward into the water
          const wfNorth = this.sampleWaterField(map, x, y - 10);
          const cliffShadow = wfNorth < 0.48 && wf > 0.48 ? clamp((0.52 - wfNorth) * 1.8, 0, 1) * 0.34 : 0;

          if (cliffShadow > 0.02) {
            sd[idx] = map.id === 'crossroads' ? 48 : map.id === 'canyon' ? 6 : 10;
            sd[idx + 1] = map.id === 'crossroads' ? 18 : map.id === 'canyon' ? 20 : 28;
            sd[idx + 2] = map.id === 'crossroads' ? 12 : map.id === 'canyon' ? 30 : 38;
            sd[idx + 3] = Math.round(cliffShadow * 255);
          } else if (shoreGlow > 0.04) {
            if (map.id === 'crossroads') {
              // Glowing molten amber-orange ember rim inside volcanic pools
              const crust = wf > 0.495 && wf < 0.57 ? Math.exp(-Math.pow((wf - 0.53) / 0.025, 2)) : 0;
              const sr = lerpChannel(180, 255, shoreGlow);
              const sg = lerpChannel(62, 168, shoreGlow);
              const sb = lerpChannel(16, 48, shoreGlow);
              sd[idx] = lerpChannel(sr, 255, crust * 0.7);
              sd[idx + 1] = lerpChannel(sg, 224, crust * 0.7);
              sd[idx + 2] = lerpChannel(sb, 110, crust * 0.7);
              sd[idx + 3] = Math.round(clamp(shoreGlow * 195 + crust * 180, 0, 255));
            } else {
              // Turquoise shallow shelf glowing over river sand + crisp organic white foam hug along bank curve
              const foamHug = wf > 0.495 && wf < 0.565 ? Math.exp(-Math.pow((wf - 0.53) / 0.024, 2)) : 0;
              const sr =
                map.id === 'twin_pillars'
                  ? lerpChannel(72, 148, shoreGlow)
                  : map.id === 'canyon'
                    ? lerpChannel(32, 92, shoreGlow)
                    : map.id === 'fortress_pass'
                      ? lerpChannel(48, 128, shoreGlow)
                      : lerpChannel(56, 118, shoreGlow);
              const sg =
                map.id === 'twin_pillars'
                  ? lerpChannel(152, 198, shoreGlow)
                  : map.id === 'canyon'
                    ? lerpChannel(138, 190, shoreGlow)
                    : map.id === 'fortress_pass'
                      ? lerpChannel(168, 212, shoreGlow)
                      : lerpChannel(158, 206, shoreGlow);
              const sb =
                map.id === 'twin_pillars'
                  ? lerpChannel(158, 174, shoreGlow)
                  : map.id === 'canyon'
                    ? lerpChannel(166, 198, shoreGlow)
                    : map.id === 'fortress_pass'
                      ? lerpChannel(162, 186, shoreGlow)
                      : lerpChannel(176, 198, shoreGlow);
              sd[idx] = lerpChannel(sr, 238, foamHug * 0.85);
              sd[idx + 1] = lerpChannel(sg, 250, foamHug * 0.85);
              sd[idx + 2] = lerpChannel(sb, 255, foamHug * 0.85);
              sd[idx + 3] = Math.round(clamp(shoreGlow * 145 + foamHug * 150, 0, 255));
            }
          } else if (map.id === 'crossroads' && wf > 0.62) {
            // Molten ember pool core
            const deepT = clamp((wf - 0.62) / 0.34, 0, 1);
            const magma = smoothNoise(x * 0.05, y * 0.05);
            sd[idx] = Math.round(lerp(195, 255, magma * deepT));
            sd[idx + 1] = Math.round(lerp(58, 146, magma * deepT));
            sd[idx + 2] = Math.round(lerp(14, 34, magma * deepT));
            sd[idx + 3] = Math.round(lerp(150, 225, deepT));
          } else if (map.id === 'canyon' && wf > 0.72) {
            // Deep emerald-sapphire abyss core inside the central gorge pond
            const deepT = clamp((wf - 0.72) / 0.25, 0, 1);
            sd[idx] = 6;
            sd[idx + 1] = 36;
            sd[idx + 2] = 56;
            sd[idx + 3] = Math.round(deepT * 115);
          }
        }

        // Alpha-feathered rounded land mask (water = transparent so animated river flows seamlessly under banks!)
        if (wf >= 0.53) {
          continue;
        }
        const landAlpha = wf > 0.485 ? clamp((0.53 - wf) / 0.045, 0, 1) : 1;

        // Distinct biome meadow palette per arena map
        let r = lerp(74, 108, macro);
        let g = lerp(124, 162, macro);
        let b = lerp(52, 74, macro);
        if (map.id === 'twin_pillars') {
          // Warm golden-ochre highland plateau
          r = lerp(126, 164, macro);
          g = lerp(128, 162, macro);
          b = lerp(62, 82, macro);
        } else if (map.id === 'canyon') {
          // Cool mossy pine gorge
          r = lerp(58, 86, macro);
          g = lerp(112, 144, macro);
          b = lerp(66, 92, macro);
        } else if (map.id === 'fortress_pass') {
          // Sun-baked sandstone desert dunes (warm golden-terracotta)
          r = lerp(194, 224, macro);
          g = lerp(160, 188, macro);
          b = lerp(104, 128, macro);
        } else if (map.id === 'crossroads') {
          // Sunlit volcanic slate plateau (kept mid-value so towers & units pop crisply!)
          r = lerp(82, 108, macro);
          g = lerp(78, 98, macro);
          b = lerp(76, 94, macro);
        }

        // Warm golden sunlit patches across center meadow
        const meadowCenter = Math.exp(
          -Math.pow((x - WORLD_WIDTH * 0.5) / (WORLD_WIDTH * 0.42), 2) -
            Math.pow((y - WORLD_HEIGHT * 0.5) / (WORLD_HEIGHT * 0.38), 2),
        );
        const sunPatch = clamp((macro - 0.46) * 2.4, 0, 1) * meadowCenter;
        r += sunPatch * (map.id === 'twin_pillars' ? 30 : 26);
        g += sunPatch * (map.id === 'canyon' ? 18 : 22);
        b += sunPatch * (map.id === 'canyon' ? 10 : 4);

        // Subtle cool moss/clover tint near shaded tree/river edges (or warm scorch near volcanic ember pools)
        const dampRim = clamp((wf - 0.14) / 0.28, 0, 1);
        if (map.id === 'crossroads') {
          r += dampRim * 18;
          g -= dampRim * 8;
          b -= dampRim * 14;
        } else {
          r -= dampRim * 14;
          g -= dampRim * 10;
          b += dampRim * 3;
        }

        // Fine grass blade / sand / basalt texture noise
        const grain = (detail - 0.5) * 18 + (micro - 0.5) * 8;
        r += grain * 0.85;
        g += grain * (map.id === 'crossroads' ? 0.8 : 1.05);
        b += grain * 0.6;

        // Sandy/muddy layered riverbank slope (northern bank shows stratified clay cliff wall facing south!)
        if (wf > 0.30) {
          const wfSouth = this.sampleWaterField(map, x, y + 12);
          const isSouthFacingCliff = wfSouth > wf + 0.08;
          const bankT = clamp((wf - 0.30) / 0.19, 0, 1);
          if (isSouthFacingCliff) {
            // Layered earth/rock cliff: biome-tailored strata & dark wet undercut
            let cr =
              map.id === 'twin_pillars'
                ? 196
                : map.id === 'canyon'
                  ? 104
                  : map.id === 'fortress_pass'
                    ? 192
                    : map.id === 'crossroads'
                      ? 84
                      : 180;
            let cg =
              map.id === 'twin_pillars'
                ? 148
                : map.id === 'canyon'
                  ? 116
                  : map.id === 'fortress_pass'
                    ? 124
                    : map.id === 'crossroads'
                      ? 72
                      : 152;
            let cb =
              map.id === 'twin_pillars'
                ? 92
                : map.id === 'canyon'
                  ? 120
                  : map.id === 'fortress_pass'
                    ? 76
                    : map.id === 'crossroads'
                      ? 66
                      : 104;
            if (wf > 0.43) {
              cr =
                map.id === 'twin_pillars'
                  ? 110
                  : map.id === 'canyon'
                    ? 44
                    : map.id === 'fortress_pass'
                      ? 122
                      : map.id === 'crossroads'
                        ? 48
                        : 92;
              cg =
                map.id === 'twin_pillars'
                  ? 72
                  : map.id === 'canyon'
                    ? 56
                    : map.id === 'fortress_pass'
                      ? 76
                      : map.id === 'crossroads'
                        ? 34
                        : 71;
              cb =
                map.id === 'twin_pillars'
                  ? 42
                  : map.id === 'canyon'
                    ? 62
                    : map.id === 'fortress_pass'
                      ? 44
                      : map.id === 'crossroads'
                        ? 30
                        : 49;
            } else if (wf > 0.37) {
              cr =
                map.id === 'twin_pillars'
                  ? 156
                  : map.id === 'canyon'
                    ? 72
                    : map.id === 'fortress_pass'
                      ? 162
                      : map.id === 'crossroads'
                        ? 68
                        : 138;
              cg =
                map.id === 'twin_pillars'
                  ? 106
                  : map.id === 'canyon'
                    ? 86
                    : map.id === 'fortress_pass'
                      ? 102
                      : map.id === 'crossroads'
                        ? 50
                        : 108;
              cb =
                map.id === 'twin_pillars'
                  ? 60
                  : map.id === 'canyon'
                    ? 92
                    : map.id === 'fortress_pass'
                      ? 58
                      : map.id === 'crossroads'
                        ? 44
                        : 73;
            }
            const strata = (smoothNoise(x * 0.16, y * 0.65) - 0.5) * 26;
            const blend = clamp(bankT * 1.25, 0, 1);
            r = lerp(r, cr + strata, blend);
            g = lerp(g, cg + strata * 0.8, blend);
            b = lerp(b, cb + strata * 0.6, blend);
          } else {
            // Gentle sandy/pebble/basalt shore rim
            const sandR =
              (map.id === 'canyon'
                ? 150
                : map.id === 'twin_pillars'
                  ? 208
                  : map.id === 'fortress_pass'
                    ? 226
                    : map.id === 'crossroads'
                      ? 112
                      : 194) +
              (detail - 0.5) * 26;
            const sandG =
              (map.id === 'canyon'
                ? 144
                : map.id === 'twin_pillars'
                  ? 174
                  : map.id === 'fortress_pass'
                    ? 192
                    : map.id === 'crossroads'
                      ? 84
                      : 169) +
              (detail - 0.5) * 22;
            const sandB =
              (map.id === 'canyon'
                ? 128
                : map.id === 'twin_pillars'
                  ? 118
                  : map.id === 'fortress_pass'
                    ? 138
                    : map.id === 'crossroads'
                      ? 66
                      : 122) +
              (detail - 0.5) * 18;
            const blend = Math.pow(bankT, 1.35) * 0.88;
            r = lerp(r, sandR, blend);
            g = lerp(g, sandG, blend);
            b = lerp(b, sandB, blend);
          }
        }

        // Organic worn dirt/stone road approaches at Spawn (west) and Castle Keep (east)
        const dSpawnLine = Math.hypot(
          Math.max(0, Math.abs(x - spawnX) - 44),
          (y - spawnY) * 1.15,
        );
        const dBaseLine = Math.hypot(
          Math.max(0, Math.abs(x - baseX) - 48),
          (y - baseY) * 1.05,
        );
        const roadNoise = (detail - 0.5) * 16 + (macro - 0.5) * 12;
        const spawnRoad = clamp(1 - (dSpawnLine + roadNoise) / 36, 0, 1);
        const baseRoad = clamp(1 - (dBaseLine + roadNoise) / 40, 0, 1);
        const roadT = Math.max(spawnRoad, baseRoad);

        // Biome-tailored worn desire-path trail guiding the eye from spawn to keep
        const normX = clamp((x - spawnX) / (baseX - spawnX), 0, 1);
        const inSpan = x > spawnX + 20 && x < baseX - 20;
        let dTrail = 999;
        if (inSpan) {
          if (map.id === 'canyon') {
            // Split north & south crossing trails curving cleanly around the central river basin
            const arch = Math.sin(normX * Math.PI);
            const northY = lerp(spawnY, baseY, normX) - arch * 162;
            const southY = lerp(spawnY, baseY, normX) + arch * 162;
            dTrail = Math.min(Math.abs(y - northY), Math.abs(y - southY));
          } else if (map.id === 'fortress_pass') {
            // S-curve winding around staggered sandstone spurs
            const waveY = lerp(spawnY, baseY, normX) + Math.sin(normX * Math.PI * 2.2) * 112;
            dTrail = Math.abs(y - waveY);
          } else {
            const trailY = lerp(spawnY, baseY, normX) + Math.sin(x * 0.011) * (map.id === 'twin_pillars' ? 12 : 18);
            dTrail = Math.abs(y - trailY);
          }
        }
        const trailT =
          clamp(1 - (dTrail + (detail - 0.5) * 18) / 29, 0, 1) *
          (map.id === 'canyon' || map.id === 'fortress_pass' ? 0.36 : 0.34);

        const dirtTotal = Math.max(roadT, trailT);
        if (dirtTotal > 0.02) {
          const dr =
            (map.id === 'twin_pillars'
              ? 198
              : map.id === 'canyon'
                ? 148
                : map.id === 'fortress_pass'
                  ? 228
                  : map.id === 'crossroads'
                    ? 122
                    : 186) +
            (detail - 0.5) * 26 +
            (micro - 0.5) * 10;
          const dg =
            (map.id === 'twin_pillars'
              ? 166
              : map.id === 'canyon'
                ? 132
                : map.id === 'fortress_pass'
                  ? 198
                  : map.id === 'crossroads'
                    ? 110
                    : 158) +
            (detail - 0.5) * 22 +
            (micro - 0.5) * 9;
          const db =
            (map.id === 'twin_pillars'
              ? 114
              : map.id === 'canyon'
                ? 104
                : map.id === 'fortress_pass'
                  ? 142
                  : map.id === 'crossroads'
                    ? 98
                    : 114) +
            (detail - 0.5) * 18 +
            (micro - 0.5) * 8;
          r = lerp(r, dr, dirtTotal * 0.92);
          g = lerp(g, dg, dirtTotal * 0.92);
          b = lerp(b, db, dirtTotal * 0.92);
        }

        ld[idx] = clamp(Math.round(r * valleyShade), 0, 255);
        ld[idx + 1] = clamp(Math.round(g * valleyShade), 0, 255);
        ld[idx + 2] = clamp(Math.round(b * valleyShade), 0, 255);
        ld[idx + 3] = Math.round(landAlpha * 255);
      }
    }

    tCtx.putImageData(landImg, 0, 0);
    sCtx.putImageData(shelfImg, 0, 0);

    // 2. Hand-placed cobbled flagstones on Spawn & Castle plazas (with mortar rims & NW highlights)
    const drawCobblePlaza = (cx: number, cy: number, colsCount: number, rowsCount: number, tone: 'dark' | 'warm') => {
      const startX = cx - colsCount * 14;
      const startY = cy - rowsCount * 12;
      for (let rr = 0; rr < rowsCount; rr++) {
        for (let cc = 0; cc < colsCount; cc++) {
          const h = hash2D(cc * 13 + Math.floor(cx), rr * 17 + Math.floor(cy));
          const sx = startX + cc * 28 + (rr % 2) * 12 + (h - 0.5) * 4;
          const sy = startY + rr * 22 + (h - 0.5) * 3;
          const w = 18 + h * 7;
          const hh = 13 + h * 4;
          // Skip corners for organic rounded plaza silhouette
          const dx = sx + w * 0.5 - cx;
          const dy = sy + hh * 0.5 - cy;
          if (Math.hypot(dx / (colsCount * 14), dy / (rowsCount * 12)) > 0.96) continue;

          // Mortar gap shadow
          tCtx.fillStyle = 'rgba(42, 34, 24, 0.42)';
          tCtx.beginPath();
          tCtx.roundRect(sx - 1.5, sy - 1, w + 3, hh + 3, 4);
          tCtx.fill();

          // Stone face
          const shade = (h - 0.5) * 20;
          if (tone === 'dark') {
            tCtx.fillStyle = `rgb(${112 + shade}, ${103 + shade}, ${92 + shade})`;
          } else {
            tCtx.fillStyle = `rgb(${164 + shade}, ${152 + shade}, ${130 + shade})`;
          }
          tCtx.beginPath();
          tCtx.roundRect(sx, sy, w, hh, 3.5);
          tCtx.fill();

          // NW bevel highlight
          tCtx.fillStyle = 'rgba(255, 248, 224, 0.24)';
          tCtx.fillRect(sx + 2.5, sy + 2, w - 7, 3);
        }
      }
    };

    drawCobblePlaza(spawnX - 18, spawnY, 5, 3, 'dark');
    drawCobblePlaza(baseX - 12, baseY, 6, 4, 'warm');

    // 2b. Biome signature ground centerpieces & inlaid stepping stones!
    tCtx.save();
    tCtx.globalCompositeOperation = 'source-atop';
    if (map.id === 'twin_pillars') {
      // Ancient sunken sandstone compass-ring mosaic between the central twin pillars
      const mx = WORLD_WIDTH * 0.5;
      const my = WORLD_HEIGHT * 0.5;
      tCtx.strokeStyle = 'rgba(226, 200, 146, 0.42)';
      tCtx.lineWidth = 10;
      tCtx.beginPath();
      tCtx.arc(mx, my, 88, 0, Math.PI * 2);
      tCtx.stroke();
      tCtx.strokeStyle = 'rgba(130, 96, 52, 0.32)';
      tCtx.lineWidth = 2;
      tCtx.beginPath();
      tCtx.arc(mx, my, 93, 0, Math.PI * 2);
      tCtx.arc(mx, my, 83, 0, Math.PI * 2);
      tCtx.stroke();
      // Compass cardinal inlay spokes
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        tCtx.strokeStyle = i % 2 === 0 ? 'rgba(218, 174, 82, 0.38)' : 'rgba(164, 134, 88, 0.25)';
        tCtx.lineWidth = i % 2 === 0 ? 3.5 : 2;
        tCtx.beginPath();
        tCtx.moveTo(mx + Math.cos(a) * 34, my + Math.sin(a) * 34);
        tCtx.lineTo(mx + Math.cos(a) * 84, my + Math.sin(a) * 84);
        tCtx.stroke();
      }
      // Subtle warm inlaid flagstones around outer pillar bases
      for (let i = 0; i < 16; i++) {
        const a = (i * Math.PI * 2) / 16 + 0.1;
        const sx = mx + Math.cos(a) * 116;
        const sy = my + Math.sin(a) * 116;
        tCtx.fillStyle = i % 2 === 0 ? 'rgba(210, 184, 132, 0.38)' : 'rgba(182, 152, 102, 0.32)';
        tCtx.beginPath();
        tCtx.roundRect(sx - 9, sy - 6, 18, 12, 3);
        tCtx.fill();
      }
      // Scattered fallen golden-amber birch leaves along the plateau edges
      for (let i = 0; i < 120; i++) {
        const lx = hash2D(i * 11, 211) * WORLD_WIDTH;
        const ly = hash2D(i * 17, 251) * WORLD_HEIGHT;
        if (this.sampleWaterField(map, lx, ly) > 0.25) continue;
        const cPick = hash2D(i, 313);
        tCtx.fillStyle = cPick < 0.45 ? 'rgba(234, 179, 8, 0.56)' : cPick < 0.8 ? 'rgba(234, 114, 24, 0.52)' : 'rgba(185, 62, 28, 0.48)';
        tCtx.save();
        tCtx.translate(lx, ly);
        tCtx.rotate(hash2D(i, 353) * Math.PI);
        tCtx.beginPath();
        tCtx.ellipse(0, 0, 3.2, 1.8, 0, 0, Math.PI * 2);
        tCtx.fill();
        tCtx.restore();
      }
    } else if (map.id === 'canyon') {
      // Stepping stones guiding eyes cleanly along the north & south gorge crossings
      const drawSteppingArc = (sign: number) => {
        for (let i = 1; i <= 14; i++) {
          const t = i / 15;
          const sx = lerp(spawnX + 68, baseX - 68, t);
          const sy = lerp(spawnY, baseY, t) + sign * Math.sin(t * Math.PI) * 162 + (hash2D(i, 91 + sign) - 0.5) * 6;
          if (this.sampleWaterField(map, sx, sy) > 0.24) continue;
          tCtx.fillStyle = 'rgba(34, 46, 52, 0.34)';
          tCtx.beginPath();
          tCtx.ellipse(sx + 1, sy + 1.5, 9, 6.5, hash2D(i, 17) * 0.6, 0, Math.PI * 2);
          tCtx.fill();
          tCtx.fillStyle = i % 2 === 0 ? 'rgba(128, 144, 146, 0.52)' : 'rgba(104, 120, 124, 0.48)';
          tCtx.beginPath();
          tCtx.ellipse(sx, sy, 8.2, 5.8, hash2D(i, 17) * 0.6, 0, Math.PI * 2);
          tCtx.fill();
          tCtx.fillStyle = 'rgba(218, 240, 238, 0.2)';
          tCtx.beginPath();
          tCtx.ellipse(sx - 2, sy - 1.5, 4, 2.2, 0, 0, Math.PI * 2);
          tCtx.fill();
        }
      };
      drawSteppingArc(-1);
      drawSteppingArc(1);
    } else if (map.id === 'fortress_pass') {
      // Wind-swept sandstone dune ripples & ancient caravan flagstones
      tCtx.strokeStyle = 'rgba(244, 218, 168, 0.28)';
      tCtx.lineWidth = 3;
      for (let i = 0; i < 9; i++) {
        const dy = 72 + i * 58;
        tCtx.beginPath();
        for (let x = 20; x < WORLD_WIDTH - 20; x += 28) {
          const wy = dy + Math.sin(x * 0.008 + i * 1.4) * 10;
          if (x === 20) tCtx.moveTo(x, wy);
          else tCtx.lineTo(x, wy);
        }
        tCtx.stroke();
      }
      for (let i = 1; i <= 15; i++) {
        const t = i / 16;
        const sx = lerp(spawnX + 68, baseX - 68, t);
        const sy = lerp(spawnY, baseY, t) + Math.sin(t * Math.PI * 2.2) * 112;
        if (this.sampleWaterField(map, sx, sy) > 0.24) continue;
        tCtx.fillStyle = 'rgba(130, 88, 42, 0.28)';
        tCtx.beginPath();
        tCtx.roundRect(sx - 9, sy - 6, 18, 12, 3);
        tCtx.fill();
        tCtx.fillStyle = 'rgba(242, 214, 164, 0.56)';
        tCtx.beginPath();
        tCtx.roundRect(sx - 8, sy - 7, 16, 11, 3);
        tCtx.fill();
      }
    } else if (map.id === 'crossroads') {
      // Cracked volcanic ash veins + carved basalt center sigil
      const mx = WORLD_WIDTH * 0.5;
      const my = WORLD_HEIGHT * 0.5;
      tCtx.strokeStyle = 'rgba(251, 146, 60, 0.22)';
      tCtx.lineWidth = 4;
      tCtx.beginPath();
      tCtx.arc(mx, my, 64, 0, Math.PI * 2);
      tCtx.stroke();
      tCtx.strokeStyle = 'rgba(253, 224, 71, 0.16)';
      tCtx.lineWidth = 1.6;
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3;
        tCtx.beginPath();
        tCtx.moveTo(mx + Math.cos(a) * 26, my + Math.sin(a) * 26);
        tCtx.lineTo(mx + Math.cos(a) * 60, my + Math.sin(a) * 60);
        tCtx.stroke();
      }
      for (let i = 1; i <= 14; i++) {
        const t = i / 15;
        const sx = lerp(spawnX + 64, baseX - 64, t);
        const sy = lerp(spawnY, baseY, t) + Math.sin(t * Math.PI * 2) * 8;
        if (this.sampleWaterField(map, sx, sy) > 0.22) continue;
        tCtx.fillStyle = 'rgba(30, 26, 24, 0.42)';
        tCtx.beginPath();
        tCtx.roundRect(sx - 8, sy - 5, 16, 10, 2);
        tCtx.fill();
        tCtx.fillStyle = 'rgba(136, 126, 118, 0.44)';
        tCtx.beginPath();
        tCtx.roundRect(sx - 7, sy - 6, 14, 9, 2);
        tCtx.fill();
      }
    } else {
      // Alpine Valley: subtle winding stepping-stone trail & soft clover rings
      for (let i = 1; i <= 12; i++) {
        const t = i / 13;
        const sx = lerp(spawnX + 74, baseX - 78, t);
        const sy = lerp(spawnY, baseY, t) + Math.sin(sx * 0.011) * 18 + (hash2D(i, 44) - 0.5) * 8;
        tCtx.fillStyle = 'rgba(42, 48, 30, 0.26)';
        tCtx.beginPath();
        tCtx.ellipse(sx + 1, sy + 1.4, 7.5, 5.2, hash2D(i, 66), 0, Math.PI * 2);
        tCtx.fill();
        tCtx.fillStyle = i % 2 === 0 ? 'rgba(196, 182, 152, 0.46)' : 'rgba(176, 162, 134, 0.42)';
        tCtx.beginPath();
        tCtx.ellipse(sx, sy, 7, 4.8, hash2D(i, 66), 0, Math.PI * 2);
        tCtx.fill();
      }
    }
    tCtx.restore();

    // 3. Scattered wet river pebbles hugging curved shorelines
    for (let i = 0; i < 160; i++) {
      const px = hash2D(i * 3, 71) * WORLD_WIDTH;
      const py = hash2D(i * 5, 97) * WORLD_HEIGHT;
      const wf = this.sampleWaterField(map, px, py);
      if (wf < 0.29 || wf > 0.46) continue;
      const rx = 2.4 + hash2D(i, 13) * 3.8;
      const ry = 1.6 + hash2D(i, 29) * 2.4;
      const ang = hash2D(i, 41) * Math.PI;
      const tone = 115 + Math.floor(hash2D(i, 53) * 58);

      tCtx.save();
      tCtx.translate(px, py);
      tCtx.rotate(ang);
      tCtx.fillStyle = 'rgba(32, 26, 20, 0.34)';
      tCtx.beginPath();
      tCtx.ellipse(0.8, 1.2, rx, ry, 0, 0, Math.PI * 2);
      tCtx.fill();
      tCtx.fillStyle = `rgb(${tone}, ${tone - 4}, ${tone - 12})`;
      tCtx.beginPath();
      tCtx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
      tCtx.fill();
      tCtx.fillStyle = 'rgba(255,250,235,0.28)';
      tCtx.beginPath();
      tCtx.ellipse(-rx * 0.25, -ry * 0.25, rx * 0.45, ry * 0.35, 0, 0, Math.PI * 2);
      tCtx.fill();
      tCtx.restore();
    }

    // 4. Soft dappled ground AO beneath natural rock outcrops, portal, castle & rim trees
    for (let i = 0; i < map.props.length; i++) {
      const p = map.props[i];
      if (p.kind === 'reeds' || p.kind === 'lantern' || p.kind === 'brazier' || p.kind === 'banner_blue' || p.kind === 'banner_red') continue;
      const pos = cellToWorld(p.col, p.row);
      const px = pos.x + p.offsetX + 5;
      const py = pos.y + p.offsetY + 6;
      const rad =
        p.kind === 'boulder' || p.kind === 'pillar' || p.kind === 'canyon_rock'
          ? 29
          : p.kind === 'stump' || p.kind === 'shrub'
            ? 16
            : p.kind === 'log'
              ? 20
              : 30 * p.scale;
      const g = tCtx.createRadialGradient(px, py, 2, px, py, rad);
      g.addColorStop(
        0,
        p.kind === 'boulder' || p.kind === 'pillar' || p.kind === 'canyon_rock'
          ? 'rgba(24, 34, 18, 0.36)'
          : 'rgba(26, 44, 18, 0.25)',
      );
      g.addColorStop(1, 'rgba(26, 44, 18, 0)');
      tCtx.save();
      tCtx.globalCompositeOperation = 'source-atop';
      tCtx.fillStyle = g;
      tCtx.beginPath();
      tCtx.ellipse(px, py, rad, rad * 0.72, 0, 0, Math.PI * 2);
      tCtx.fill();
      tCtx.restore();
    }

    // 5. Biome-tailored surface tufts & ground accents baked onto terrain
    tCtx.save();
    tCtx.globalCompositeOperation = 'source-atop';
    for (let i = 0; i < (map.id === 'fortress_pass' || map.id === 'crossroads' ? 120 : 290); i++) {
      const gx = hash2D(i * 7, 19) * WORLD_WIDTH;
      const gy = hash2D(i * 11, 23) * WORLD_HEIGHT;
      const wf = this.sampleWaterField(map, gx, gy);
      if (wf > 0.26) continue;
      // Avoid crowding cobblestone spawn & base plazas
      if (Math.hypot(gx - spawnX, gy - spawnY) < 64 || Math.hypot(gx - baseX, gy - baseY) < 76) continue;

      const h = hash2D(i, 101);
      if (map.id === 'crossroads') {
        // Subtle basalt chip & faint warm cinder speck
        tCtx.fillStyle = h < 0.72 ? 'rgba(54, 48, 44, 0.55)' : 'rgba(251, 146, 60, 0.35)';
        tCtx.beginPath();
        tCtx.ellipse(gx, gy, h < 0.72 ? 3.2 : 1.7, h < 0.72 ? 2.1 : 1.4, h * Math.PI, 0, Math.PI * 2);
        tCtx.fill();
        continue;
      }
      if (map.id === 'fortress_pass') {
        // Sparse sunlit dry dune pebbles & golden desert grass sprigs
        if (h < 0.58) {
          tCtx.fillStyle = h < 0.28 ? 'rgba(148, 108, 62, 0.42)' : 'rgba(244, 218, 168, 0.52)';
          tCtx.beginPath();
          tCtx.ellipse(gx, gy, 2.8, 1.8, h * Math.PI, 0, Math.PI * 2);
          tCtx.fill();
        } else {
          tCtx.strokeStyle = 'rgba(176, 134, 68, 0.5)';
          tCtx.lineWidth = 1.4;
          tCtx.lineCap = 'round';
          for (let b = 0; b < 2; b++) {
            const bx = gx + b * 3;
            const lean = (hash2D(i + b, 303) - 0.5) * 5;
            tCtx.beginPath();
            tCtx.moveTo(bx, gy);
            tCtx.quadraticCurveTo(bx + lean * 0.5, gy - 3, bx + lean, gy - 5.5);
            tCtx.stroke();
          }
        }
        continue;
      }

      const bladeCount = 2 + Math.floor(h * 3);
      const shadeDark = h < 0.35;
      tCtx.strokeStyle = shadeDark
        ? 'rgba(42, 74, 30, 0.44)'
        : h < 0.72
          ? 'rgba(132, 184, 78, 0.5)'
          : 'rgba(164, 206, 94, 0.48)';
      tCtx.lineWidth = 1.6;
      tCtx.lineCap = 'round';
      for (let b = 0; b < bladeCount; b++) {
        const bx = gx + (b - bladeCount * 0.5) * 3.1;
        const lean = (hash2D(i + b, 303) - 0.5) * 6;
        const bh = 4.5 + hash2D(i + b, 409) * 4.5;
        tCtx.beginPath();
        tCtx.moveTo(bx, gy);
        tCtx.quadraticCurveTo(bx + lean * 0.5, gy - bh * 0.65, bx + lean, gy - bh);
        tCtx.stroke();
      }
    }

    // Wildflower clusters (only on verdant meadow/plateau/gorge biomes — skip desert & volcanic!)
    if (map.id !== 'fortress_pass' && map.id !== 'crossroads') {
      for (let i = 0; i < 68; i++) {
        const fx = hash2D(i * 13, 501) * (WORLD_WIDTH - 60) + 30;
        const fy = hash2D(i * 17, 607) * (WORLD_HEIGHT - 60) + 30;
        const wf = this.sampleWaterField(map, fx, fy);
        if (wf > 0.24) continue;
        if (Math.hypot(fx - spawnX, fy - spawnY) < 72 || Math.hypot(fx - baseX, fy - baseY) < 84) continue;

        const clusterCount = 2 + Math.floor(hash2D(i, 709) * 4);
        const palette = hash2D(i, 809);
        const petalColor =
          map.id === 'twin_pillars'
            ? palette < 0.45
              ? '#fde047'
              : palette < 0.78
                ? '#fb923c'
                : '#fecaca'
            : map.id === 'canyon'
              ? palette < 0.45
                ? '#e0f2fe'
                : palette < 0.78
                  ? '#99f6e4'
                  : '#ddd6fe'
              : palette < 0.45
                ? '#fffdf0'
                : palette < 0.78
                  ? '#fde068'
                  : '#e9d5ff';
        const centerColor =
          map.id === 'twin_pillars'
            ? '#b45309'
            : map.id === 'canyon'
              ? '#0ea5e9'
              : palette < 0.45
                ? '#f59e0b'
                : palette < 0.78
                  ? '#b45309'
                  : '#facc15';

        for (let k = 0; k < clusterCount; k++) {
          const ox = (hash2D(i * 3 + k, 907) - 0.5) * 20;
          const oy = (hash2D(i * 5 + k, 991) - 0.5) * 14;
          const pr = 1.6 + hash2D(i + k, 111) * 1.1;
          // Tiny leaf base
          tCtx.fillStyle = 'rgba(46, 86, 32, 0.5)';
          tCtx.beginPath();
          tCtx.arc(fx + ox, fy + oy + 1.2, pr + 0.8, 0, Math.PI * 2);
          tCtx.fill();
          // Petals
          tCtx.fillStyle = petalColor;
          tCtx.beginPath();
          tCtx.arc(fx + ox, fy + oy, pr, 0, Math.PI * 2);
          tCtx.fill();
          // Warm core
          tCtx.fillStyle = centerColor;
          tCtx.beginPath();
          tCtx.arc(fx + ox, fy + oy, pr * 0.42, 0, Math.PI * 2);
          tCtx.fill();
        }
      }
    }

    // Whisper-soft subtle stone corner ticks inside buildable cells so grid alignment feels natural
    for (let r = 0; r < map.rows; r++) {
      for (let c = 0; c < map.cols; c++) {
        if (!isCellBuildable(map, c, r)) continue;
        const x = c * TILE_SIZE;
        const y = r * TILE_SIZE;
        if (this.sampleWaterField(map, x + TILE_SIZE * 0.5, y + TILE_SIZE * 0.5) > 0.25) continue;
        tCtx.fillStyle = 'rgba(30, 52, 22, 0.16)';
        tCtx.fillRect(x - 1, y - 1, 2, 2);
      }
    }
    tCtx.restore();

    // 6. Bake buildable grid overlay once into buildGridCanvas (clean soft inset + crisp corner ticks)
    const gCtx = this.buildGridCanvas.getContext('2d')!;
    gCtx.clearRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
    for (let r = 0; r < map.rows; r++) {
      for (let c = 0; c < map.cols; c++) {
        if (!isCellBuildable(map, c, r)) continue;
        const x = c * TILE_SIZE;
        const y = r * TILE_SIZE;
        // Whisper-quiet perimeter frame
        gCtx.strokeStyle = 'rgba(255, 250, 224, 0.11)';
        gCtx.lineWidth = 1;
        gCtx.strokeRect(x + 1.5, y + 1.5, TILE_SIZE - 3, TILE_SIZE - 3);
        // Subtle crisp corner L-ticks for precision maze placement
        gCtx.strokeStyle = 'rgba(255, 248, 214, 0.28)';
        gCtx.lineWidth = 1.4;
        const arm = 6;
        gCtx.beginPath();
        gCtx.moveTo(x + 2, y + 2 + arm);
        gCtx.lineTo(x + 2, y + 2);
        gCtx.lineTo(x + 2 + arm, y + 2);
        gCtx.moveTo(x + TILE_SIZE - 2 - arm, y + 2);
        gCtx.lineTo(x + TILE_SIZE - 2, y + 2);
        gCtx.lineTo(x + TILE_SIZE - 2, y + 2 + arm);
        gCtx.moveTo(x + 2, y + TILE_SIZE - 2 - arm);
        gCtx.lineTo(x + 2, y + TILE_SIZE - 2);
        gCtx.lineTo(x + 2 + arm, y + TILE_SIZE - 2);
        gCtx.moveTo(x + TILE_SIZE - 2 - arm, y + TILE_SIZE - 2);
        gCtx.lineTo(x + TILE_SIZE - 2, y + TILE_SIZE - 2);
        gCtx.lineTo(x + TILE_SIZE - 2, y + TILE_SIZE - 2 - arm);
        gCtx.stroke();
      }
    }

    // 7. Seed calm-cove lily pads dynamically on actual interior water tiles (skip molten lava!)
    const pads: LilyPad[] = [];
    if (map.id !== 'crossroads') {
      for (let r = 1; r < map.rows - 1; r++) {
        for (let c = 1; c < map.cols - 1; c++) {
          if (map.tiles[r][c] !== TileType.Water) continue;
          const seed = hash2D(c * 19, r * 29);
          if (seed < 0.48) continue;
          const px = (c + 0.3 + hash2D(c + 3, r + 7) * 0.4) * TILE_SIZE;
          const py = (r + 0.3 + hash2D(c + 11, r + 5) * 0.4) * TILE_SIZE;
          if (this.sampleWaterField(map, px, py) < 0.62) continue;
          pads.push({
            x: px,
            y: py,
            r: 6.4 + hash2D(c * 7, r * 13) * 2.6,
            angle: seed * Math.PI * 2,
            hasFlower: seed > 0.78,
            flowerColor: seed > 0.89 ? '#fef08a' : '#fbcfe8',
            phase: seed * 6.28,
          });
        }
      }
    }
    this.lilyPads = pads.slice(0, 14);

    // 8. Sample organic shoreline foam dots so animated surf hugs every cove & central gorge basin
    const foam: Array<{ x: number; y: number; r: number; phase: number }> = [];
    for (let y = 14; y < WORLD_HEIGHT - 14; y += 22) {
      for (let x = 16; x < WORLD_WIDTH - 16; x += 24) {
        const wf = this.sampleWaterField(map, x, y);
        if (wf < 0.515 || wf > 0.61) continue;
        const jx = (hash2D(x, y) - 0.5) * 10;
        const jy = (hash2D(y, x) - 0.5) * 10;
        foam.push({
          x: x + jx,
          y: y + jy,
          r: 6 + hash2D(x + 7, y + 13) * 8,
          phase: hash2D(x * 3, y * 5) * Math.PI * 2,
        });
      }
    }
    this.foamPts = foam;

    this.bakedMapId = map.id;
    this.terrainReady = true;
  }

  private ensureViewportCaches(cssWidth: number, cssHeight: number): void {
    const key = `${cssWidth}x${cssHeight}`;
    if (key === this.lastViewportKey) return;
    this.lastViewportKey = key;

    // Cache full-screen cerulean river backdrop gradient
    this.backdropCanvas.width = Math.max(1, Math.round(cssWidth));
    this.backdropCanvas.height = Math.max(1, Math.round(cssHeight));
    const bCtx = this.backdropCanvas.getContext('2d')!;
    const bg = bCtx.createLinearGradient(0, 0, 0, cssHeight);
    bg.addColorStop(0, '#1c6688');
    bg.addColorStop(0.5, '#267ea5');
    bg.addColorStop(1, '#195d7d');
    bCtx.fillStyle = bg;
    bCtx.fillRect(0, 0, cssWidth, cssHeight);

    // Cache subtle radial edge vignette once per resize
    this.vignetteCanvas.width = Math.max(1, Math.round(cssWidth));
    this.vignetteCanvas.height = Math.max(1, Math.round(cssHeight));
    const vCtx = this.vignetteCanvas.getContext('2d')!;
    const vig = vCtx.createRadialGradient(
      cssWidth * 0.5,
      cssHeight * 0.5,
      Math.min(cssWidth, cssHeight) * 0.45,
      cssWidth * 0.5,
      cssHeight * 0.5,
      Math.max(cssWidth, cssHeight) * 0.78,
    );
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(8, 22, 30, 0.28)');
    vCtx.fillStyle = vig;
    vCtx.fillRect(0, 0, cssWidth, cssHeight);
  }

  public render(
    ctx: CanvasRenderingContext2D,
    cam: CameraTransform,
    state: RenderState,
  ): void {
    if (!this.terrainReady || this.bakedMapId !== state.map.id) {
      this.bakeStaticTerrain(state.map);
    }

    const { cssWidth, cssHeight } = cam;
    this.ensureViewportCaches(cssWidth, cssHeight);

    // 1. Full-bleed animated river/magma filling the ENTIRE viewport seamlessly (zero letterbox bars!)
    this.renderExtendedBackdrop(ctx, cam, state.time, state.map.id);

    ctx.save();
    ctx.translate(cam.offsetX + state.shakeX, cam.offsetY + state.shakeY);
    ctx.scale(cam.scale, cam.scale);

    // 2. Seamless extended meadow wings left/right beyond 0..WORLD_WIDTH so ultrawide screens stay full-bleed
    this.renderWorldWings(ctx, state.map);

    // 3. Soft turquoise shoreline shelves & cliff cast shadows on the flowing water
    ctx.drawImage(this.waterShelfCanvas, 0, 0);

    // 4. Gently bobbing lily pads in quiet river bends (masked naturally by sculpted terrain above)
    this.renderLilyPads(ctx, state.time);

    // 5. Crisp animated shoreline foam rings pulsing underneath the overhanging bank rims
    this.renderWaterDetails(ctx, state.map, state.time);

    // 6. Baked organic terrain with transparent water cutouts (reveals animated river with zero box corners!)
    ctx.drawImage(this.terrainCanvas, 0, 0);

    // 7. Dynamic subtle build grid shown when placing towers (single cached blit)
    if (state.phase === GamePhase.Playing && state.selectedBuildTower) {
      ctx.drawImage(this.buildGridCanvas, 0, 0);
    }

    // 8. Animated dotted live path along the ground plane + directional chevrons
    const previewingValidPath =
      state.phase === GamePhase.Playing &&
      Boolean(state.selectedBuildTower) &&
      Boolean(state.hoverValidation?.valid) &&
      state.canAffordBuild;
    this.renderPathLine(
      ctx,
      state.currentPath,
      state.time,
      '#f9e39e',
      previewingValidPath ? 0.25 : 0.84,
      1.0,
    );

    // 9. Hover outline on existing placed towers (discovers click-to-inspect!)
    if (state.phase === GamePhase.Playing && state.hoverCell) {
      const hoveredTower = state.towers.find(
        (t) => t.col === state.hoverCell!.col && t.row === state.hoverCell!.row,
      );
      if (hoveredTower && hoveredTower.id !== state.selectedTower?.id && !state.selectedBuildTower) {
        this.renderHoveredTowerHint(ctx, hoveredTower);
      }
    }

    // 10. Hover preview path + range circle + valid/invalid tile highlight + path delta badge
    if (state.phase === GamePhase.Playing && state.selectedBuildTower && state.hoverCell) {
      this.renderBuildPreview(ctx, state);
    }

    // 10b. Defender Arrow Rain Barrage aiming reticle (multiplayer active ability)
    if (state.phase === GamePhase.Playing && state.barrageAimWorld) {
      const rp = state.barrageRadiusPx ?? 88;
      const bp = state.barrageAimWorld;
      ctx.save();
      ctx.fillStyle = 'rgba(251, 146, 60, 0.2)';
      ctx.strokeStyle = '#fb923c';
      ctx.lineWidth = 2.6;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.arc(bp.x, bp.y, rp, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(bp.x - 10, bp.y);
      ctx.lineTo(bp.x + 10, bp.y);
      ctx.moveTo(bp.x, bp.y - 10);
      ctx.lineTo(bp.x, bp.y + 10);
      ctx.stroke();
      ctx.restore();
    }

    // 11. Selected tower range ring + subtle base halo
    if (state.phase === GamePhase.Playing && state.selectedTower) {
      this.renderSelectedTowerRing(ctx, state.selectedTower);
    }

    // 12. Ground shockwave rings (mortar explosions, frost pulses)
    state.particles.renderGroundRings(ctx);

    // 13. Base hit danger pulse
    const basePos = cellToWorld(state.map.base.col, state.map.base.row);
    const spawnPos = cellToWorld(state.map.spawn.col, state.map.spawn.row);
    if (state.baseHitFlash > 0) {
      ctx.save();
      ctx.fillStyle = `rgba(239, 68, 68, ${state.baseHitFlash * 0.45})`;
      ctx.beginPath();
      ctx.arc(basePos.x, basePos.y, 46, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 14. Build Y-sorted draw queue (painter's algorithm) for all sprite-stacked objects
    this.drawQueue.length = 0;

    for (let i = 0; i < state.map.props.length; i++) {
      const p = state.map.props[i];
      const pos = cellToWorld(p.col, p.row);
      const px = pos.x + p.offsetX;
      const py = pos.y + p.offsetY;
      this.drawQueue.push({
        sortY: py + (p.kind === 'boulder' || p.kind === 'pillar' || p.kind === 'canyon_rock' ? 3 : 0),
        draw: () => {
          const isFoliage =
            p.kind === 'pineA' ||
            p.kind === 'pineB' ||
            p.kind === 'pineSpruce' ||
            p.kind === 'oak' ||
            p.kind === 'autumn_tree' ||
            p.kind === 'cypress' ||
            p.kind === 'shrub' ||
            p.kind === 'reeds';
          const wind = isFoliage ? Math.sin(state.time * 1.6 + p.id * 0.9) * 0.028 : 0;
          const isLandmark = p.kind === 'boulder' || p.kind === 'pillar' || p.kind === 'canyon_rock';
          const asset = this.stacks.get(p.kind);
          if (asset) {
            this.stacks.drawStack(ctx, asset, {
              x: px,
              y: py,
              rotation: 0,
              scale: p.scale,
              squashX: 1 + wind,
              squashY: 1 - wind * 0.5,
              shadow: p.kind !== 'reeds',
              shadowAlpha: isLandmark ? 0.36 : 0.25,
            });
          }
          if (p.kind === 'lantern') {
            ctx.save();
            const pulse = 0.22 + Math.sin(state.time * 4 + p.id) * 0.05;
            ctx.fillStyle = `rgba(255, 200, 82, ${pulse})`;
            ctx.beginPath();
            ctx.arc(px, py - 14, 17, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          } else if (p.kind === 'brazier') {
            ctx.save();
            const f1 = Math.sin(state.time * 7.5 + p.id * 1.3);
            const f2 = Math.cos(state.time * 11.2 + p.id * 0.7);
            const glowR = (20 + f1 * 2.8) * p.scale;
            ctx.fillStyle = `rgba(251, 146, 60, ${0.24 + f1 * 0.06})`;
            ctx.beginPath();
            ctx.arc(px, py - 15 * p.scale, glowR, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = `rgba(254, 240, 138, ${0.38 + f2 * 0.1})`;
            ctx.beginPath();
            ctx.arc(px + f2 * 1.2, py - 17 * p.scale, 6.2 * p.scale, 0, Math.PI * 2);
            ctx.fill();
            // Tiny rising dancing ember spark
            const spPhase = (state.time * 1.4 + p.id * 0.37) % 1;
            ctx.fillStyle = `rgba(254, 240, 138, ${(1 - spPhase) * 0.9})`;
            ctx.beginPath();
            ctx.arc(px + Math.sin(spPhase * 8 + p.id) * 4, py - (18 + spPhase * 16) * p.scale, 1.5, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          } else if (p.kind === 'banner_blue' || p.kind === 'banner_red') {
            const isBlue = p.kind === 'banner_blue';
            const topY = py - 24 * p.scale;
            const wave1 = Math.sin(state.time * 5.2 + p.id) * 2.2;
            const wave2 = Math.sin(state.time * 5.2 - 1.3 + p.id) * 3.8;
            const dir = isBlue ? -1 : 1;
            ctx.save();
            ctx.fillStyle = isBlue ? '#2563eb' : '#b91c1c';
            ctx.beginPath();
            ctx.moveTo(px + dir * 1.2, topY);
            ctx.quadraticCurveTo(px + dir * 8.5, topY + wave1, px + dir * 16, topY + 2.5 + wave2);
            ctx.lineTo(px + dir * 12.5, topY + 6 + wave2 * 0.7);
            ctx.lineTo(px + dir * 16, topY + 9.5 + wave2);
            ctx.quadraticCurveTo(px + dir * 8.5, topY + 9.5 + wave1, px + dir * 1.2, topY + 9.5);
            ctx.closePath();
            ctx.fill();
            ctx.fillStyle = isBlue ? '#fde047' : '#fb923c';
            ctx.fillRect(px + (isBlue ? -9 : 3), topY + 3.6 + wave1 * 0.25, 6, 2.2);
            ctx.restore();
          }
        },
      });
    }

    // Spawn portal arch
    this.drawQueue.push({
      sortY: spawnPos.y + 4,
      draw: () => {
        const asset = this.stacks.get('spawn_portal');
        this.stacks.drawStack(ctx, asset, {
          x: spawnPos.x - 4,
          y: spawnPos.y + 2,
          scale: 1.06,
          shadowRadiusX: 35,
          shadowRadiusY: 25,
          shadowAlpha: 0.38,
        });
        ctx.save();
        const glow = 0.25 + Math.sin(state.time * 4.2) * 0.1;
        ctx.fillStyle = `rgba(217, 70, 239, ${glow * 0.7})`;
        ctx.beginPath();
        ctx.arc(spawnPos.x - 2, spawnPos.y - 19, 23 + Math.sin(state.time * 3.1) * 2.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = `rgba(251, 146, 60, ${glow})`;
        ctx.beginPath();
        ctx.arc(spawnPos.x - 2, spawnPos.y - 19, 14, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      },
    });

    // Fortified castle base + fluttering banner
    this.drawQueue.push({
      sortY: basePos.y + 10,
      draw: () => {
        const asset = this.stacks.get('castle_base');
        this.stacks.drawStack(ctx, asset, {
          x: basePos.x + 6,
          y: basePos.y + 4,
          scale: 1.06,
          shadowRadiusX: 52,
          shadowRadiusY: 36,
          shadowAlpha: 0.42,
          tint: state.baseHitFlash > 0.2 ? 'red' : null,
          tintStrength: state.baseHitFlash * 0.65,
        });
        this.renderCastleBanner(ctx, basePos.x + 6, basePos.y - 59, state.time);
      },
    });

    // Identify MVP tower (highest kills >= 3) for subtle golden champion halo
    let mvpTowerId = -1;
    let mvpKills = 2;
    for (let i = 0; i < state.towers.length; i++) {
      if (state.towers[i].kills > mvpKills) {
        mvpKills = state.towers[i].kills;
        mvpTowerId = state.towers[i].id;
      }
    }

    // Placed towers
    for (let i = 0; i < state.towers.length; i++) {
      const t = state.towers[i];
      const isMvp = t.id === mvpTowerId;
      this.drawQueue.push({
        sortY: t.y + 4,
        draw: () => {
          if (isMvp) {
            ctx.save();
            ctx.strokeStyle = `rgba(250, 204, 21, ${0.55 + Math.sin(state.time * 3.8) * 0.22})`;
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.ellipse(t.x, t.y + 4, 26, 17, 0, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
          }
          this.renderTower(ctx, t, state.time, state.selectedTower?.id === t.id);
        },
      });
    }

    // Ghost tower preview placed on hovered buildable tile
    if (
      state.phase === GamePhase.Playing &&
      state.selectedBuildTower &&
      state.hoverCell &&
      state.hoverValidation &&
      state.hoverValidation.valid &&
      state.canAffordBuild
    ) {
      const hp = cellToWorld(state.hoverCell.col, state.hoverCell.row);
      const tType = state.selectedBuildTower;
      const accent =
        tType === TowerType.Arc
          ? '167, 139, 250'
          : tType === TowerType.Frost
            ? '56, 224, 255'
            : tType === TowerType.Mortar
              ? '245, 158, 11'
              : '239, 68, 68';
      const bob = Math.sin(state.time * 5.2) * 1.8;
      this.drawQueue.push({
        sortY: hp.y + 4,
        draw: () => {
          ctx.save();
          ctx.strokeStyle = `rgba(${accent}, ${0.7 + Math.sin(state.time * 5.2) * 0.2})`;
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.ellipse(hp.x, hp.y + 2, 25, 17, 0, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
          const base = this.stacks.get(`tower_${tType}_base_0`);
          const turret = this.stacks.get(`tower_${tType}_turret_0`);
          this.stacks.drawStack(ctx, base, {
            x: hp.x,
            y: hp.y,
            baseZ: bob,
            scale: 0.94,
            alpha: 0.78,
            shadowAlpha: 0.22,
          });
          this.stacks.drawStack(ctx, turret, {
            x: hp.x,
            y: hp.y,
            baseZ: (base.slices.length - 1) * base.sliceSpacing + bob,
            rotation: tType === TowerType.Frost || tType === TowerType.Arc ? state.time * 1.4 : 0,
            scale: 0.94,
            alpha: 0.84,
            shadow: false,
          });
        },
      });
    }

    // Enemies
    for (let i = 0; i < state.enemies.length; i++) {
      const e = state.enemies[i];
      const sortOff =
        e.type === EnemyType.Titan
          ? 10
          : e.type === EnemyType.Boss
            ? 8
            : e.type === EnemyType.Warlord
              ? 6
              : e.type === EnemyType.Tank || e.type === EnemyType.Bulwark || e.type === EnemyType.Splitter
                ? 4
                : 2;
      this.drawQueue.push({
        sortY: e.y + sortOff,
        draw: () => this.renderEnemy(ctx, e),
      });
    }

    // Projectiles
    for (let i = 0; i < state.projectiles.length; i++) {
      const p = state.projectiles[i];
      if (!p.active) continue;
      this.drawQueue.push({
        sortY: p.y + 18,
        draw: () => this.renderProjectile(ctx, p),
      });
    }

    this.drawQueue.sort((a, b) => a.sortY - b.sortY);
    for (let i = 0; i < this.drawQueue.length; i++) {
      this.drawQueue[i].draw();
    }

    // 14b. Jagged Tesla chain lightning bolts rendered crisply over units & towers
    if (state.lightningArcs && state.lightningArcs.length > 0) {
      this.renderLightningArcs(ctx, state.lightningArcs);
    }

    // 15. Grounded enemy health bars & armor badges
    for (let i = 0; i < state.enemies.length; i++) {
      const e = state.enemies[i];
      if (!e.dead && !e.reachedBase) {
        this.renderEnemyHealthBar(ctx, e);
      }
    }

    // 16. Pooled 3D-projected particles & floating popups
    state.particles.renderParticles(ctx);
    state.particles.renderPopups(ctx);

    // 17. Draw floating path-delta / status pill *above* towers & popups so it never clips under roofs
    if (state.phase === GamePhase.Playing && state.selectedBuildTower && state.hoverCell) {
      this.renderBuildBadge(ctx, state);
    }

    // 17b. Subtle drifting biome atmosphere (pollen / autumn leaves / river mist wisps + gentle sun dapple)
    this.renderBiomeAtmosphere(ctx, state.map, state.time);

    ctx.restore();

    // 18. Cached whisper-subtle edge vignette grounding the sunlit diorama
    ctx.drawImage(this.vignetteCanvas, 0, 0);
  }

  private renderExtendedBackdrop(
    ctx: CanvasRenderingContext2D,
    cam: CameraTransform,
    time: number,
    mapId: string,
  ): void {
    const { cssWidth, cssHeight } = cam;
    if (mapId === 'crossroads') {
      const magmaBg = ctx.createLinearGradient(0, 0, 0, cssHeight);
      magmaBg.addColorStop(0, '#4f190d');
      magmaBg.addColorStop(0.5, '#7c2410');
      magmaBg.addColorStop(1, '#43140b');
      ctx.fillStyle = magmaBg;
      ctx.fillRect(0, 0, cssWidth, cssHeight);

      // Slow glowing molten veins drifting beneath the volcanic caldera
      const flow = time * 14;
      ctx.fillStyle = 'rgba(251, 146, 60, 0.24)';
      for (let i = 0; i < 20; i++) {
        const y = ((i * 42 + Math.sin(time * 0.35 + i * 2.1) * 8) % (cssHeight + 40)) - 20;
        const len = 42 + (i % 5) * 22;
        const x = ((flow * (0.55 + (i % 3) * 0.2) + i * 197) % (cssWidth + len * 2)) - len;
        ctx.fillRect(x, y, len, i % 3 === 0 ? 3.2 : 2);
      }
      return;
    }

    ctx.drawImage(this.backdropCanvas, 0, 0);

    // Flowing sunlit water current streaks across the full viewport width (organic varied bands!)
    const flow = time * 28;
    ctx.fillStyle = 'rgba(165, 232, 250, 0.24)';
    for (let i = 0; i < 24; i++) {
      const y = ((i * 38 + Math.sin(time * 0.45 + i * 1.9) * 6) % (cssHeight + 36)) - 18;
      const len = 34 + (i % 5) * 20;
      const x = ((flow * (0.65 + (i % 4) * 0.2) + i * 211) % (cssWidth + len * 2)) - len;
      ctx.fillRect(x, y, len, i % 3 === 0 ? 2.6 : 1.8);
    }
  }

  private renderWorldWings(ctx: CanvasRenderingContext2D, map: WorldMap): void {
    // Seamlessly continue the left & right valley grass strips past x=0 and x=WORLD_WIDTH
    const wingW = 700;
    const topBankY = TILE_SIZE * 1.0 - 4;
    const botBankY = (map.rows - 1) * TILE_SIZE + 4;
    const midH = botBankY - topBankY;

    // Gentle shadow rim where wing land meets north/south rivers
    ctx.fillStyle = 'rgba(10, 32, 42, 0.22)';
    ctx.fillRect(-wingW, botBankY, wingW + 8, 12);
    ctx.fillRect(WORLD_WIDTH - 8, botBankY, wingW + 8, 12);

    // Matching meadow earth skirt + sunlit grass/sand/slate surface (flat solid fills — zero per-frame gradient!)
    ctx.fillStyle =
      map.id === 'twin_pillars'
        ? '#6c492a'
        : map.id === 'canyon'
          ? '#344046'
          : map.id === 'fortress_pass'
            ? '#9a6838'
            : map.id === 'crossroads'
              ? '#362d28'
              : '#5c4630';
    ctx.fillRect(-wingW, botBankY - 7, wingW + 6, 8);
    ctx.fillRect(WORLD_WIDTH - 6, botBankY - 7, wingW + 6, 8);

    ctx.fillStyle =
      map.id === 'twin_pillars'
        ? '#8c904b'
        : map.id === 'canyon'
          ? '#467a52'
          : map.id === 'fortress_pass'
            ? '#cfa86e'
            : map.id === 'crossroads'
              ? '#5a5450'
              : '#568a46';
    ctx.fillRect(-wingW, topBankY, wingW + 4, midH - 6);
    ctx.fillRect(WORLD_WIDTH - 4, topBankY, wingW + 4, midH - 6);

    // Soft sandy/slate north shore rim on wings
    ctx.fillStyle =
      map.id === 'twin_pillars'
        ? '#caa66f'
        : map.id === 'canyon'
          ? '#828b88'
          : map.id === 'fortress_pass'
            ? '#e5c892'
            : map.id === 'crossroads'
              ? '#785a46'
              : '#b9a074';
    ctx.fillRect(-wingW, topBankY, wingW + 4, 8);
    ctx.fillRect(WORLD_WIDTH - 4, topBankY, wingW + 4, 8);

    // Continue spawn/base dirt approaches outward slightly so the road feels connected to the realm
    const spY = (map.spawn.row + 0.5) * TILE_SIZE;
    const bsY = (map.base.row + 0.5) * TILE_SIZE;
    ctx.fillStyle = map.id === 'crossroads' ? 'rgba(130, 118, 108, 0.85)' : 'rgba(182, 152, 108, 0.85)';
    ctx.fillRect(-wingW, spY - 18, wingW + 6, 36);
    ctx.fillRect(WORLD_WIDTH - 6, bsY - 18, wingW + 6, 36);
  }

  private renderLilyPads(ctx: CanvasRenderingContext2D, time: number): void {
    for (let i = 0; i < this.lilyPads.length; i++) {
      const p = this.lilyPads[i];
      const bobX = Math.sin(time * 0.9 + p.phase) * 1.6;
      const bobY = Math.cos(time * 0.7 + p.phase) * 1.1;
      ctx.save();
      ctx.translate(p.x + bobX, p.y + bobY);
      ctx.rotate(p.angle + Math.sin(time * 0.5 + p.phase) * 0.08);
      // Submerged shadow
      ctx.fillStyle = 'rgba(10, 36, 48, 0.34)';
      ctx.beginPath();
      ctx.arc(1.2, 2.0, p.r, 0.25, Math.PI * 2 - 0.25);
      ctx.lineTo(0, 0);
      ctx.closePath();
      ctx.fill();
      // Leaf body with classic notch
      ctx.fillStyle = '#3d8242';
      ctx.beginPath();
      ctx.arc(0, 0, p.r, 0.28, Math.PI * 2 - 0.28);
      ctx.lineTo(0, 0);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#5da458';
      ctx.beginPath();
      ctx.arc(-p.r * 0.2, -p.r * 0.15, p.r * 0.55, 0.4, Math.PI * 1.6);
      ctx.fill();
      if (p.hasFlower) {
        ctx.fillStyle = p.flowerColor;
        ctx.beginPath();
        ctx.arc(1.2, -0.5, p.r * 0.34, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#f59e0b';
        ctx.beginPath();
        ctx.arc(1.2, -0.5, p.r * 0.15, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  private renderWaterDetails(ctx: CanvasRenderingContext2D, map: WorldMap, time: number): void {
    const flow = time * 24;
    ctx.save();

    // Organic shimmering shoreline surf wisps (or glowing magma crust pulses on crossroads!)
    for (let i = 0; i < this.foamPts.length; i++) {
      const f = this.foamPts[i];
      const pulse = Math.sin(time * 1.85 + f.phase);
      const driftX = Math.cos(time * 1.1 + f.phase * 1.3) * 2.4;
      const w = f.r * 1.15 + pulse * 2.4;
      const h = 2.0 + (pulse * 0.5 + 0.5) * 1.1;
      const alpha = 0.09 + (pulse * 0.5 + 0.5) * 0.14;
      ctx.fillStyle =
        map.id === 'crossroads'
          ? `rgba(254, 215, 102, ${(alpha * 1.4).toFixed(3)})`
          : `rgba(232, 250, 255, ${alpha})`;
      ctx.beginPath();
      ctx.roundRect(f.x + driftX - w * 0.5, f.y - h * 0.5, w, h, h * 0.5);
      ctx.fill();
    }

    // Gentle sunlit river current streaks across north & south channels
    ctx.fillStyle =
      map.id === 'crossroads'
        ? 'rgba(253, 186, 116, 0.28)'
        : map.id === 'twin_pillars'
          ? 'rgba(255, 244, 210, 0.24)'
          : 'rgba(220, 247, 255, 0.28)';
    for (let i = 0; i < 18; i++) {
      const isNorth = i % 2 === 0;
      const baseY = isNorth ? 14 + (i * 11) % 66 : WORLD_HEIGHT - 80 + (i * 13) % 66;
      const w = 14 + (i % 4) * 8;
      const x = ((flow * (0.8 + (i % 3) * 0.2) + i * 137) % (WORLD_WIDTH + w * 2)) - w;
      ctx.fillRect(x, baseY + Math.sin(time * 1.8 + i) * 1.5, w, 1.8);
    }

    // Swirling current flecks around the River Gorge central basin
    if (map.id === 'canyon') {
      const cx = WORLD_WIDTH * 0.5;
      const cy = WORLD_HEIGHT * 0.5;
      ctx.fillStyle = 'rgba(204, 251, 241, 0.26)';
      for (let i = 0; i < 8; i++) {
        const a = time * 0.55 + (i * Math.PI * 2) / 8;
        const rx = 56 + (i % 2) * 16;
        const ry = 54 + ((i + 1) % 2) * 18;
        ctx.beginPath();
        ctx.ellipse(cx + Math.cos(a) * rx, cy + Math.sin(a) * ry, 7.5, 2.1, a + Math.PI * 0.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  private renderBiomeAtmosphere(ctx: CanvasRenderingContext2D, map: WorldMap, time: number): void {
    ctx.save();
    // Subtle drifting sunlit cloud-dapple bands across the valley
    const drift = (time * 18) % (WORLD_WIDTH + 480);
    ctx.fillStyle = map.id === 'canyon' ? 'rgba(186, 230, 253, 0.045)' : 'rgba(255, 250, 214, 0.05)';
    for (let i = 0; i < 3; i++) {
      const cx = ((drift + i * 520) % (WORLD_WIDTH + 480)) - 240;
      const cy = 180 + i * 160 + Math.sin(time * 0.25 + i * 2) * 20;
      ctx.beginPath();
      ctx.ellipse(cx, cy, 170, 58, -0.18, 0, Math.PI * 2);
      ctx.fill();
    }

    if (map.id === 'twin_pillars') {
      // Drifting golden autumn leaves tumbling gently on the highland breeze
      for (let i = 0; i < 14; i++) {
        const lx = ((time * (22 + (i % 4) * 5) + i * 131) % (WORLD_WIDTH + 40)) - 20;
        const ly = ((i * 53 + Math.sin(time * 1.4 + i) * 18) % (WORLD_HEIGHT - 60)) + 30;
        ctx.save();
        ctx.translate(lx, ly);
        ctx.rotate(time * 1.8 + i * 0.9);
        ctx.fillStyle = i % 3 === 0 ? 'rgba(250, 204, 21, 0.72)' : i % 3 === 1 ? 'rgba(249, 115, 22, 0.68)' : 'rgba(220, 38, 38, 0.56)';
        ctx.beginPath();
        ctx.ellipse(0, 0, 3.6, 1.9, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    } else if (map.id === 'canyon') {
      // Soft silver mist wisps & glowing cool fireflies hovering near the central gorge pond
      const cx = WORLD_WIDTH * 0.5;
      const cy = WORLD_HEIGHT * 0.5;
      ctx.fillStyle = 'rgba(224, 242, 254, 0.08)';
      for (let i = 0; i < 3; i++) {
        const mx = cx + Math.sin(time * 0.4 + i * 2.1) * 65;
        const my = cy + Math.cos(time * 0.35 + i * 1.7) * 55;
        ctx.beginPath();
        ctx.ellipse(mx, my, 58 + i * 10, 26, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      for (let i = 0; i < 10; i++) {
        const fx = cx + Math.cos(time * 0.6 + i * 1.3) * (60 + (i % 3) * 42);
        const fy = cy + Math.sin(time * 0.8 + i * 1.9) * (65 + (i % 2) * 38);
        const alpha = 0.25 + (Math.sin(time * 3.4 + i * 2.2) * 0.5 + 0.5) * 0.65;
        ctx.fillStyle = `rgba(153, 246, 228, ${alpha})`;
        ctx.beginPath();
        ctx.arc(fx, fy, 2.0, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (map.id === 'fortress_pass') {
      // Drifting golden desert sand motes sparkling in warm sunlight
      for (let i = 0; i < 16; i++) {
        const sx = ((time * (28 + (i % 4) * 6) + i * 119) % (WORLD_WIDTH + 30)) - 15;
        const sy = ((i * 47 + Math.sin(time * 1.1 + i * 1.5) * 12) % (WORLD_HEIGHT - 60)) + 30;
        const alpha = 0.25 + (Math.sin(time * 2.2 + i) * 0.5 + 0.5) * 0.45;
        ctx.fillStyle = `rgba(255, 232, 178, ${alpha})`;
        ctx.beginPath();
        ctx.arc(sx, sy, 1.9, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (map.id === 'crossroads') {
      // Rising glowing embers drifting over the volcanic crossroads
      for (let i = 0; i < 18; i++) {
        const ex = (hash2D(i * 19, 13) * WORLD_WIDTH + Math.sin(time * 0.9 + i * 1.7) * 24 + WORLD_WIDTH) % WORLD_WIDTH;
        const ey = WORLD_HEIGHT - ((time * (18 + (i % 4) * 5) + i * 67) % WORLD_HEIGHT);
        const alpha = 0.35 + (Math.sin(time * 4 + i * 1.8) * 0.5 + 0.5) * 0.55;
        ctx.fillStyle = i % 2 === 0 ? `rgba(251, 146, 60, ${alpha})` : `rgba(254, 240, 138, ${alpha})`;
        ctx.beginPath();
        ctx.arc(ex, ey, 1.8 + (i % 2) * 0.7, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      // Alpine Valley: gentle sunlit golden pollen motes floating on the breeze
      for (let i = 0; i < 12; i++) {
        const px = ((time * (12 + (i % 3) * 4) + i * 149) % (WORLD_WIDTH + 20)) - 10;
        const py = ((i * 59 + Math.sin(time * 1.1 + i * 1.7) * 14) % (WORLD_HEIGHT - 80)) + 40;
        const alpha = 0.22 + (Math.sin(time * 2.5 + i) * 0.5 + 0.5) * 0.42;
        ctx.fillStyle = `rgba(254, 243, 199, ${alpha})`;
        ctx.beginPath();
        ctx.arc(px, py, 1.8, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  private renderPathLine(
    ctx: CanvasRenderingContext2D,
    path: GridCoord[],
    time: number,
    color: string,
    alpha: number,
    widthScale: number,
  ): void {
    if (path.length < 2) return;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    for (let i = 0; i < path.length; i++) {
      const p = cellToWorld(path[i].col, path[i].row);
      if (i === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    }

    // Crisp dark backing stroke for readability across sunlit grass and stone cobbles
    ctx.globalAlpha = alpha * 0.44;
    ctx.strokeStyle = '#181e12';
    ctx.lineWidth = 6.6 * widthScale;
    ctx.setLineDash([7, 11]);
    ctx.lineDashOffset = -time * 38;
    ctx.stroke();

    // Primary animated dotted route line
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = color;
    ctx.lineWidth = 3.9 * widthScale;
    ctx.stroke();

    // Subtle moving chevron arrows showing flow direction from Spawn to Castle
    if (alpha > 0.5 && path.length >= 4) {
      ctx.setLineDash([]);
      ctx.fillStyle = color;
      ctx.strokeStyle = '#181e12';
      ctx.lineWidth = 1.4;
      const step = Math.max(4, Math.floor(path.length / 4));
      for (let i = 2; i < path.length - 1; i += step) {
        const a = cellToWorld(path[i - 1].col, path[i - 1].row);
        const b = cellToWorld(path[i].col, path[i].row);
        const mx = (a.x + b.x) * 0.5;
        const my = (a.y + b.y) * 0.5;
        const ang = Math.atan2(b.y - a.y, b.x - a.x);
        ctx.save();
        ctx.translate(mx, my);
        ctx.rotate(ang);
        ctx.globalAlpha = alpha * 0.85;
        ctx.beginPath();
        ctx.moveTo(5, 0);
        ctx.lineTo(-3.5, -4.5);
        ctx.lineTo(-1.5, 0);
        ctx.lineTo(-3.5, 4.5);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
    }
    ctx.restore();
  }

  private renderHoveredTowerHint(ctx: CanvasRenderingContext2D, tower: TowerEntity): void {
    const stats = getTowerStats(tower);
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 244, 196, 0.36)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.arc(tower.x, tower.y, stats.range * TILE_SIZE, 0, Math.PI * 2);
    ctx.stroke();

    ctx.setLineDash([]);
    ctx.strokeStyle = 'rgba(253, 224, 71, 0.72)';
    ctx.lineWidth = 2;
    ctx.strokeRect(tower.col * TILE_SIZE + 3, tower.row * TILE_SIZE + 3, TILE_SIZE - 6, TILE_SIZE - 6);
    ctx.restore();
  }

  private renderBuildPreview(ctx: CanvasRenderingContext2D, state: RenderState): void {
    const hc = state.hoverCell!;
    if (hc.col < 0 || hc.col >= GRID_COLS || hc.row < 0 || hc.row >= GRID_ROWS) return;
    const x = hc.col * TILE_SIZE;
    const y = hc.row * TILE_SIZE;
    const center = cellToWorld(hc.col, hc.row);
    const valid = Boolean(state.hoverValidation?.valid) && state.canAffordBuild;
    const def = TOWER_DEFS[state.selectedBuildTower!];
    const rangePx = def.tiers[0].range * TILE_SIZE;

    // Preview recalculated path in crisp sky-blue when valid
    if (state.hoverValidation?.valid && state.hoverValidation.previewPath) {
      this.renderPathLine(ctx, state.hoverValidation.previewPath, state.time * 1.25, '#7dd3fc', 0.94, 1.12);
    }

    // Crisp translucent range circle preview
    ctx.save();
    ctx.fillStyle = valid ? 'rgba(125, 211, 252, 0.14)' : 'rgba(239, 68, 68, 0.16)';
    ctx.strokeStyle = valid ? 'rgba(125, 211, 252, 0.82)' : 'rgba(239, 68, 68, 0.88)';
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.arc(center.x, center.y, rangePx, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // Tile highlight border + clear X marker when invalid/blocked
    ctx.save();
    ctx.fillStyle = valid ? 'rgba(74, 222, 128, 0.28)' : 'rgba(239, 68, 68, 0.36)';
    ctx.strokeStyle = valid ? '#4ade80' : '#ef4444';
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.roundRect(x + 2, y + 2, TILE_SIZE - 4, TILE_SIZE - 4, 6);
    ctx.fill();
    ctx.stroke();

    if (!valid) {
      ctx.strokeStyle = '#fecaca';
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x + 14, y + 14);
      ctx.lineTo(x + TILE_SIZE - 14, y + TILE_SIZE - 14);
      ctx.moveTo(x + TILE_SIZE - 14, y + 14);
      ctx.lineTo(x + 14, y + TILE_SIZE - 14);
      ctx.stroke();
    }
    ctx.restore();
  }

  private renderBuildBadge(ctx: CanvasRenderingContext2D, state: RenderState): void {
    const hc = state.hoverCell!;
    if (hc.col < 0 || hc.col >= GRID_COLS || hc.row < 0 || hc.row >= GRID_ROWS) return;
    const def = TOWER_DEFS[state.selectedBuildTower!];
    const center = cellToWorld(hc.col, hc.row);

    let label = '';
    let bg = 'rgba(26, 22, 17, 0.92)';
    let border = '#8a7048';
    let textCol = '#f8f0dc';

    if (!state.canAffordBuild) {
      label = `Need ${def.cost}g`;
      bg = 'rgba(66, 36, 16, 0.94)';
      border = '#f59e0b';
      textCol = '#fde68a';
    } else if (!state.hoverValidation?.valid) {
      const reason = state.hoverValidation?.reason;
      label =
        reason === 'blocks_spawn' || reason === 'blocks_enemy'
          ? 'Path blocked!'
          : reason === 'enemy_on_tile'
            ? 'Enemy here'
            : 'Invalid tile';
      bg = 'rgba(72, 22, 20, 0.94)';
      border = '#ef4444';
      textCol = '#fee2e2';
    } else if (state.hoverValidation.previewPath) {
      const delta = state.hoverValidation.previewPath.length - state.currentPath.length;
      if (delta > 0) {
        label = `+${delta} path`;
        bg = 'rgba(18, 52, 32, 0.94)';
        border = '#4ade80';
        textCol = '#dcfce7';
      } else {
        label = 'Same path';
        bg = 'rgba(26, 22, 17, 0.90)';
        border = '#8a7048';
        textCol = '#e7dcc2';
      }
    } else {
      return;
    }

    ctx.save();
    ctx.font = "700 12px 'DM Sans', system-ui, sans-serif";
    const tw = ctx.measureText(label).width;
    const pw = tw + 16;
    const ph = 22;
    const px = clamp(center.x - pw * 0.5, 6, WORLD_WIDTH - pw - 6);
    const py = center.y < 72 ? center.y + 34 : center.y - 54;

    ctx.fillStyle = bg;
    ctx.strokeStyle = border;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(px, py, pw, ph, 11);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = textCol;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, px + pw * 0.5, py + ph * 0.5 + 0.5);
    ctx.restore();
  }

  private renderSelectedTowerRing(ctx: CanvasRenderingContext2D, tower: TowerEntity): void {
    const stats = getTowerStats(tower);
    const rangePx = stats.range * TILE_SIZE;
    ctx.save();
    ctx.fillStyle = 'rgba(250, 214, 115, 0.12)';
    ctx.strokeStyle = 'rgba(250, 214, 115, 0.86)';
    ctx.lineWidth = 2;
    ctx.setLineDash([7, 6]);
    ctx.beginPath();
    ctx.arc(tower.x, tower.y, rangePx, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.setLineDash([]);
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.roundRect(tower.col * TILE_SIZE + 3, tower.row * TILE_SIZE + 3, TILE_SIZE - 6, TILE_SIZE - 6, 6);
    ctx.stroke();
    ctx.restore();
  }

  private renderTower(
    ctx: CanvasRenderingContext2D,
    t: TowerEntity,
    time: number,
    isSelected: boolean,
  ): void {
    const base = this.stacks.get(`tower_${t.type}_base_${t.tier}`);
    const turret = this.stacks.get(`tower_${t.type}_turret_${t.tier}`);
    const pop = t.placeAnim > 0 ? Math.sin(t.placeAnim * Math.PI) * 0.18 : 0;
    const sx = 1 + pop;
    const sy = 1 - pop * 0.5 + (t.placeAnim > 0 ? Math.sin(t.placeAnim * Math.PI * 2) * 0.08 : 0);

    // Ambient ground glow rings for high-craft magical / industrial presence
    if (t.type === TowerType.Frost) {
      const pulse = 0.22 + Math.sin(time * 3.1 + t.id) * 0.08;
      ctx.save();
      ctx.strokeStyle = `rgba(92, 232, 255, ${pulse + t.tier * 0.09})`;
      ctx.lineWidth = 1.6 + t.tier * 0.6;
      ctx.beginPath();
      ctx.ellipse(t.x, t.y + 3, 25 + t.tier * 3.5, 16 + t.tier * 2, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    } else if (t.type === TowerType.Arc) {
      const pulse = 0.26 + Math.sin(time * 5.4 + t.id) * 0.1;
      ctx.save();
      ctx.strokeStyle = `rgba(167, 139, 250, ${pulse + t.tier * 0.08})`;
      ctx.fillStyle = 'rgba(139, 92, 246, 0.08)';
      ctx.lineWidth = 1.8 + t.tier * 0.5;
      ctx.beginPath();
      ctx.ellipse(t.x, t.y + 3, 26 + t.tier * 3, 17 + t.tier * 2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    } else if (t.type === TowerType.Mortar && t.tier === 2) {
      const flicker = 0.2 + Math.sin(time * 8.5 + t.id * 1.7) * 0.07;
      ctx.save();
      ctx.fillStyle = `rgba(255, 102, 20, ${flicker})`;
      ctx.beginPath();
      ctx.ellipse(t.x, t.y + 2, 30, 19, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    const flashTint = t.upgradeFlash > 0.15 ? 'gold' : null;
    this.stacks.drawStack(ctx, base, {
      x: t.x,
      y: t.y,
      scale: 0.94,
      squashX: sx,
      squashY: sy,
      shadowRadiusX: 28,
      shadowRadiusY: 20,
      shadowAlpha: 0.36,
      tint: flashTint,
      tintStrength: t.upgradeFlash * 0.7,
    });

    // Mortar muzzle puff / flash on recoil
    const recoilShift = t.type === TowerType.Arc ? 0 : t.recoil * (t.type === TowerType.Mortar ? 6.5 : 3.8);
    const tx = t.x - Math.cos(t.angle) * recoilShift;
    const ty = t.y - Math.sin(t.angle) * recoilShift;
    const frostHover = t.type === TowerType.Frost ? Math.sin(time * 3.6 + t.id) * 2.8 + 4 : 0;
    const arcHover = t.type === TowerType.Arc ? Math.sin(time * 5.2 + t.id) * 1.6 + 2 : 0;
    const turretBaseZ = (base.slices.length - 1) * base.sliceSpacing * sy + frostHover + arcHover;

    this.stacks.drawStack(ctx, turret, {
      x: tx,
      y: ty,
      baseZ: turretBaseZ,
      rotation:
        t.type === TowerType.Frost
          ? time * (1.35 + t.tier * 0.42) + t.id
          : t.type === TowerType.Arc
            ? time * (2.1 + t.tier * 0.55) + t.id
            : t.angle,
      scale: 0.94,
      shadow: false,
      tint: flashTint,
      tintStrength: t.upgradeFlash * 0.75,
    });

    // Archer T1/T2 cute fluttering crimson pennant flag on parapet corner
    if (t.type === TowerType.Archer && t.tier >= 1) {
      const fx = t.x - 16;
      const fy = t.y - turretBaseZ * 0.94 - (t.tier === 2 ? 12 : 4);
      const wave = Math.sin(time * 6.5 + t.id) * 2.2;
      ctx.save();
      ctx.fillStyle = '#5c3c22';
      ctx.fillRect(fx - 1, fy - 12, 2, 13);
      ctx.fillStyle = t.tier === 2 ? '#fde047' : '#d4a359';
      ctx.beginPath();
      ctx.arc(fx, fy - 13, 1.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = t.tier === 2 ? '#ef4444' : '#d93d30';
      ctx.beginPath();
      ctx.moveTo(fx + 1, fy - 11.5);
      ctx.quadraticCurveTo(fx + 6.5, fy - 12 + wave, fx + 12, fy - 8.5 + wave * 0.8);
      ctx.lineTo(fx + 1, fy - 5.5);
      ctx.closePath();
      ctx.fill();
      if (t.tier === 2) {
        ctx.fillStyle = '#fde047';
        ctx.fillRect(fx + 2.5, fy - 9.2 + wave * 0.2, 4, 1.6);
      }
      ctx.restore();
    }

    // Muzzle smoke/spark puff right after firing
    if (t.recoil > 0.35 && t.type !== TowerType.Frost && t.type !== TowerType.Arc) {
      const mx = t.x + Math.cos(t.angle) * (t.type === TowerType.Mortar ? 20 : 18);
      const my = t.y + Math.sin(t.angle) * (t.type === TowerType.Mortar ? 14 : 12) - turretBaseZ * 0.94 - (t.type === TowerType.Mortar ? 10 : 5);
      const pAlpha = Math.min(0.85, (t.recoil - 0.3) * 1.3);
      ctx.save();
      ctx.fillStyle = t.type === TowerType.Mortar ? `rgba(255, 224, 110, ${pAlpha})` : `rgba(255, 245, 200, ${pAlpha * 0.85})`;
      ctx.beginPath();
      ctx.arc(mx, my, (t.type === TowerType.Mortar ? 9.5 : 4.5) * t.recoil, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Orbiting twinkling sparkle motes around Frost crystal spire
    if (t.type === TowerType.Frost) {
      const count = t.tier === 2 ? 3 : t.tier === 1 ? 2 : 1;
      ctx.save();
      for (let i = 0; i < count; i++) {
        const a = time * (2.4 + i * 0.5) + t.id + (i * Math.PI * 2) / count;
        const sx2 = t.x + Math.cos(a) * (15 + t.tier * 3);
        const sy2 = t.y + Math.sin(a) * (8 + t.tier * 1.5) - turretBaseZ * 0.94 - 11 - Math.sin(a * 2) * 3.5;
        ctx.fillStyle = 'rgba(224, 252, 255, 0.95)';
        ctx.beginPath();
        ctx.arc(sx2, sy2, 1.8 + Math.sin(time * 7 + i * 2) * 0.6, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Electric violet-cyan spark motes crackling around Tesla crown orb
    if (t.type === TowerType.Arc) {
      const orbY = t.y - turretBaseZ * 0.94 - 17;
      ctx.save();
      const glow = 0.25 + Math.sin(time * 9 + t.id) * 0.1 + t.recoil * 0.4;
      ctx.fillStyle = `rgba(196, 181, 253, ${glow})`;
      ctx.beginPath();
      ctx.arc(t.x, orbY, 9.5 + t.tier * 2 + t.recoil * 5, 0, Math.PI * 2);
      ctx.fill();
      const sparks = 2 + t.tier;
      for (let i = 0; i < sparks; i++) {
        const a = time * (4.2 + i * 0.9) + t.id * 1.3 + (i * Math.PI * 2) / sparks;
        const sx2 = t.x + Math.cos(a) * (12 + t.tier * 2.5);
        const sy2 = orbY + Math.sin(a) * (5 + t.tier);
        ctx.fillStyle = i % 2 === 0 ? '#f5f3ff' : '#67e8f9';
        ctx.beginPath();
        ctx.arc(sx2, sy2, 1.8, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Crisp golden tier star/gem pips along base front plinth
    if (t.tier > 0 || isSelected) {
      ctx.save();
      const count = t.tier + 1;
      const startX = t.x - (count - 1) * 6.5;
      for (let i = 0; i < count; i++) {
        const px = startX + i * 13;
        const py = t.y + 20.5;
        ctx.fillStyle = '#1e1610';
        ctx.beginPath();
        ctx.arc(px, py, 4.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = t.tier === 2 ? '#ffe45e' : t.tier === 1 ? '#f5b841' : '#e0aa53';
        if (t.tier === 2) {
          // Diamond crown gem for max-tier towers
          ctx.beginPath();
          ctx.moveTo(px, py - 3.3);
          ctx.lineTo(px + 3, py);
          ctx.lineTo(px, py + 3.3);
          ctx.lineTo(px - 3, py);
          ctx.closePath();
          ctx.fill();
        } else {
          ctx.beginPath();
          ctx.arc(px, py, 2.7, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    }
  }

  private renderEnemy(ctx: CanvasRenderingContext2D, e: EnemyEntity): void {
    const assetKey = `enemy_${e.type}`;
    const asset = this.stacks.get(assetKey);
    if (!asset) return;

    const bobAmp =
      e.type === EnemyType.Swarmer
        ? 2.5
        : e.type === EnemyType.Sprinter
          ? 3.8
          : e.type === EnemyType.Titan
            ? 2.4
            : 3.2;
    const bob = e.dead ? 0 : Math.abs(Math.sin(e.walkPhase)) * bobAmp;
    const sway = e.dead ? 0 : Math.sin(e.walkPhase) * (e.type === EnemyType.Sprinter ? 0.12 : 0.08);
    const isSlowed = e.slowTimer > 0 && !e.dead;

    let tint: 'white' | 'frost' | null = null;
    let tintStrength = 0;
    if (e.hitFlash > 0) {
      tint = 'white';
      tintStrength = 0.85;
    } else if (isSlowed) {
      tint = 'frost';
      tintStrength = 0.58;
    }

    const isPhasing = Boolean(e.phaseTimer && e.phaseTimer > 0 && !e.dead);
    const alpha = e.dead
      ? Math.max(0, e.deathTimer / 0.36)
      : e.type === EnemyType.Wraith
        ? isPhasing
          ? 0.62
          : 0.82
        : 1;
    const scale = e.dead ? 0.95 + (1 - alpha) * 0.25 : 1;
    const sx = e.dead ? 1 + (1 - alpha) * 0.35 : 1 + e.squash * 0.22;
    const sy = e.dead ? Math.max(0.25, alpha) : 1 - e.squash * 0.16;

    // Subtle emerald healing aura under Runepriest Shamans
    if (!e.dead && e.type === EnemyType.Shaman) {
      const pulse = 0.5 + 0.5 * Math.sin(e.walkPhase * 0.9);
      ctx.save();
      ctx.strokeStyle = `rgba(52, 211, 153, ${(0.3 + pulse * 0.25).toFixed(3)})`;
      ctx.fillStyle = 'rgba(16, 185, 129, 0.1)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.ellipse(e.x, e.y + 2, 16 + pulse * 3, 10 + pulse * 1.8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    } else if (!e.dead && e.type === EnemyType.Splitter) {
      // Violet brood-pod glow ring
      const pulse = 0.5 + 0.5 * Math.sin(e.walkPhase * 1.1);
      ctx.save();
      ctx.strokeStyle = `rgba(192, 132, 252, ${(0.38 + pulse * 0.28).toFixed(3)})`;
      ctx.fillStyle = 'rgba(168, 85, 247, 0.12)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(e.x, e.y + 2, 16 + pulse * 2.5, 10.5 + pulse * 1.4, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    } else if (!e.dead && e.type === EnemyType.Wraith) {
      // Spectral cyan aura (brightens sharply during phase blink)
      const pulse = 0.5 + 0.5 * Math.sin(e.walkPhase * 1.6);
      ctx.save();
      ctx.strokeStyle = isPhasing
        ? 'rgba(165, 243, 252, 0.92)'
        : `rgba(56, 189, 248, ${(0.35 + pulse * 0.25).toFixed(3)})`;
      ctx.fillStyle = isPhasing ? 'rgba(103, 232, 249, 0.22)' : 'rgba(56, 189, 248, 0.1)';
      ctx.lineWidth = isPhasing ? 2.2 : 1.5;
      ctx.beginPath();
      ctx.ellipse(e.x, e.y + 2, 14 + pulse * 2 + (isPhasing ? 4 : 0), 9 + (isPhasing ? 2 : 0), 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    } else if (!e.dead && e.type === EnemyType.Warlord) {
      // Crimson-gold Warlord command banner ring
      const pulse = 0.5 + 0.5 * Math.sin(e.walkPhase * 0.85);
      ctx.save();
      ctx.strokeStyle = `rgba(248, 113, 113, ${(0.45 + pulse * 0.28).toFixed(3)})`;
      ctx.fillStyle = 'rgba(220, 38, 38, 0.12)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(e.x, e.y + 2, 21 + pulse * 3, 13 + pulse * 1.8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Crisp cyan energy barrier aura under Shieldbearers while shield holds
    if (!e.dead && e.shield && e.shield > 0) {
      const sp = Math.min(1, e.shield / Math.max(1, e.maxShield ?? e.shield));
      ctx.save();
      ctx.strokeStyle = `rgba(34, 211, 238, ${(0.48 + sp * 0.42).toFixed(3)})`;
      ctx.fillStyle = `rgba(6, 182, 212, ${(0.1 + sp * 0.12).toFixed(3)})`;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.ellipse(e.x, e.y + 1, 19, 12.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Subtle blazing molten aura ring under Siege Colossus Titan
    if (!e.dead && e.type === EnemyType.Titan) {
      const pulse = 0.5 + 0.5 * Math.sin(e.walkPhase * 0.8);
      ctx.save();
      ctx.strokeStyle = `rgba(251, 146, 60, ${(0.45 + pulse * 0.3).toFixed(3)})`;
      ctx.fillStyle = 'rgba(234, 88, 12, 0.14)';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.ellipse(e.x, e.y + 3, 30 + pulse * 3, 18 + pulse * 2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Fiery golden Warhorn Haste aura + speed lines beneath surged invaders
    if (!e.dead && e.hasteTimer && e.hasteTimer > 0) {
      ctx.save();
      ctx.strokeStyle = 'rgba(251, 146, 60, 0.85)';
      ctx.fillStyle = 'rgba(251, 146, 60, 0.2)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      const auraRx =
        e.type === EnemyType.Titan ? 29 : e.type === EnemyType.Boss ? 24 : e.type === EnemyType.Warlord ? 21 : e.type === EnemyType.Tank ? 18 : 13;
      ctx.ellipse(e.x, e.y + 2, auraRx, 8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Trailing surge wind-streaks opposite movement direction
      const bx = -Math.cos(e.angle);
      const by = -Math.sin(e.angle);
      const px = -by;
      const py = bx;
      ctx.strokeStyle = 'rgba(254, 240, 138, 0.78)';
      ctx.lineWidth = 1.6;
      ctx.lineCap = 'round';
      for (const s of [-6, 0, 6]) {
        const len = s === 0 ? 15 : 10;
        const sx0 = e.x + px * s + bx * 6;
        const sy0 = e.y + py * s + by * 6;
        ctx.beginPath();
        ctx.moveTo(sx0, sy0);
        ctx.lineTo(sx0 + bx * len, sy0 + by * len);
        ctx.stroke();
      }
      ctx.restore();
    }

    const srx =
      e.type === EnemyType.Titan
        ? 27
        : e.type === EnemyType.Boss
          ? 22
          : e.type === EnemyType.Warlord
            ? 19
            : e.type === EnemyType.Tank || e.type === EnemyType.Bulwark
              ? 17
              : e.type === EnemyType.Brute || e.type === EnemyType.Splitter
                ? 14
                : 10;
    const sry =
      e.type === EnemyType.Titan
        ? 18
        : e.type === EnemyType.Boss
          ? 15
          : e.type === EnemyType.Warlord
            ? 13
            : e.type === EnemyType.Tank || e.type === EnemyType.Bulwark
              ? 12
              : e.type === EnemyType.Brute || e.type === EnemyType.Splitter
                ? 10
                : 7;

    this.stacks.drawStack(ctx, asset, {
      x: e.x,
      y: e.y,
      baseZ: bob,
      rotation: e.dead ? e.deathAngle : e.angle + sway,
      scale,
      squashX: sx,
      squashY: sy,
      alpha,
      shadow: !e.dead || alpha > 0.3,
      shadowRadiusX: srx,
      shadowRadiusY: sry,
      tint,
      tintStrength,
    });
  }

  private renderEnemyHealthBar(ctx: CanvasRenderingContext2D, e: EnemyEntity): void {
    const isBoss = e.type === EnemyType.Boss || e.type === EnemyType.Titan;
    const hasShield = Boolean(e.maxShield && e.maxShield > 0 && e.shield && e.shield > 0);
    const showBar =
      e.hp < e.maxHp ||
      hasShield ||
      isBoss ||
      e.type === EnemyType.Warlord ||
      e.type === EnemyType.Bulwark ||
      e.type === EnemyType.Tank ||
      e.type === EnemyType.Shaman ||
      e.type === EnemyType.Splitter;
    if (!showBar) return;

    const w =
      e.type === EnemyType.Titan
        ? 58
        : e.type === EnemyType.Boss
          ? 48
          : e.type === EnemyType.Warlord
            ? 40
            : e.type === EnemyType.Tank || e.type === EnemyType.Bulwark
              ? 34
              : e.type === EnemyType.Brute || e.type === EnemyType.Splitter
                ? 30
                : 24;
    const h = e.type === EnemyType.Titan ? 7 : e.type === EnemyType.Boss ? 6 : 4.5;
    const barZ =
      e.type === EnemyType.Titan
        ? 64
        : e.type === EnemyType.Boss
          ? 54
          : e.type === EnemyType.Warlord
            ? 48
            : e.type === EnemyType.Tank
              ? 36
              : e.type === EnemyType.Brute ||
                  e.type === EnemyType.Shaman ||
                  e.type === EnemyType.Bulwark ||
                  e.type === EnemyType.Splitter ||
                  e.type === EnemyType.Wraith
                ? 34
                : e.type === EnemyType.Raider || e.type === EnemyType.Sprinter
                  ? 29
                  : 22;
    const bx = e.x - w * 0.5;
    const by = e.y - barZ;
    const pct = Math.max(0, Math.min(1, e.hp / e.maxHp));

    ctx.save();
    ctx.fillStyle = 'rgba(18, 16, 14, 0.92)';
    ctx.beginPath();
    ctx.roundRect(bx - 1, by - 1, w + 2, h + 2, 2);
    ctx.fill();
    if (isBoss) {
      ctx.strokeStyle = e.type === EnemyType.Titan ? 'rgba(251, 146, 60, 0.85)' : 'rgba(232, 121, 249, 0.8)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }
    ctx.fillStyle =
      e.slowTimer > 0
        ? '#38bdf8'
        : e.type === EnemyType.Titan
          ? '#f97316'
          : e.type === EnemyType.Boss
            ? '#e879f9'
            : e.type === EnemyType.Warlord
              ? '#f87171'
              : pct > 0.5
                ? '#4ade80'
                : pct > 0.25
                  ? '#facc15'
                  : '#ef4444';
    ctx.fillRect(bx, by, w * pct, h);

    // Regenerating cyan energy shield bar layered right above HP bar
    if (hasShield && e.maxShield) {
      const spct = Math.max(0, Math.min(1, (e.shield ?? 0) / e.maxShield));
      ctx.fillStyle = 'rgba(12, 22, 28, 0.92)';
      ctx.fillRect(bx - 0.5, by - 4.5, w + 1, 3.2);
      ctx.fillStyle = '#22d3ee';
      ctx.fillRect(bx, by - 4, w * spct, 2.2);
    }

    if (e.armor > 0) {
      const isShredded = Boolean(e.armorShredTimer && e.armorShredTimer > 0);
      const ix = bx - 5.5;
      const iy = by + h * 0.5;
      ctx.fillStyle = isShredded ? '#f59e0b' : isBoss ? '#fde047' : '#cbd5e1';
      ctx.strokeStyle = isShredded ? '#451a03' : '#1e293b';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(ix, iy - 3.5);
      ctx.lineTo(ix + 3.2, iy - 1);
      ctx.lineTo(ix + 2.2, iy + 3);
      ctx.lineTo(ix, iy + 4.2);
      ctx.lineTo(ix - 2.2, iy + 3);
      ctx.lineTo(ix - 3.2, iy - 1);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      if (isShredded) {
        // Cracked armor diagonal slash
        ctx.strokeStyle = '#fef3c7';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(ix - 1.5, iy - 1.8);
        ctx.lineTo(ix + 1.5, iy + 2.2);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  private renderLightningArcs(ctx: CanvasRenderingContext2D, arcs: LightningArcEffect[]): void {
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (let i = 0; i < arcs.length; i++) {
      const arc = arcs[i];
      if (arc.points.length < 2) continue;
      const alpha = Math.max(0, Math.min(1, arc.life / arc.maxLife));

      const buildJagged = () => {
        ctx.beginPath();
        for (let j = 0; j < arc.points.length - 1; j++) {
          const a = arc.points[j];
          const b = arc.points[j + 1];
          const ax = a.x;
          const ay = a.y - a.z;
          const bx = b.x;
          const by = b.y - b.z;
          if (j === 0) ctx.moveTo(ax, ay);
          const dx = bx - ax;
          const dy = by - ay;
          const len = Math.max(1, Math.hypot(dx, dy));
          const nx = -dy / len;
          const ny = dx / len;
          const segs = Math.max(2, Math.min(5, Math.floor(len / 24)));
          for (let s = 1; s < segs; s++) {
            const t = s / segs;
            const jitter = (Math.random() - 0.5) * 14;
            ctx.lineTo(ax + dx * t + nx * jitter, ay + dy * t + ny * jitter);
          }
          ctx.lineTo(bx, by);
        }
      };

      // Outer violet electric halo
      buildJagged();
      ctx.strokeStyle = `rgba(139, 92, 246, ${(alpha * 0.55).toFixed(3)})`;
      ctx.lineWidth = 6 + arc.tier * 1.4;
      ctx.stroke();

      // Mid cyan spark
      buildJagged();
      ctx.strokeStyle = `rgba(103, 232, 249, ${(alpha * 0.9).toFixed(3)})`;
      ctx.lineWidth = 2.6 + arc.tier * 0.5;
      ctx.stroke();

      // Hot white filament core
      buildJagged();
      ctx.strokeStyle = `rgba(255, 255, 255, ${alpha.toFixed(3)})`;
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }
    ctx.restore();
  }

  private renderProjectile(ctx: CanvasRenderingContext2D, p: ProjectileEntity): void {
    const shadowScale = p.kind === 'mortar' ? 1 + (1 - Math.min(1, p.z / 70)) * 0.4 : 1;
    this.stacks.drawShadow(
      ctx,
      p.x,
      p.y,
      (p.kind === 'mortar' ? 7 : 3.4) * shadowScale,
      (p.kind === 'mortar' ? 4.6 : 2.1) * shadowScale,
      Math.max(0.14, 0.38 - p.z * 0.002),
    );

    const drawY = p.y - p.z;
    ctx.save();
    ctx.translate(p.x, drawY);

    if (p.kind === 'arrow') {
      ctx.rotate(p.angle);
      // Subtle bright motion streak
      ctx.fillStyle = 'rgba(255, 240, 200, 0.45)';
      ctx.fillRect(-16, -0.8, 8, 1.6);
      ctx.fillStyle = '#5c3418';
      ctx.fillRect(-8, -1.3, 15.5, 2.6);
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath();
      ctx.moveTo(10, 0);
      ctx.lineTo(5, -2.8);
      ctx.lineTo(5, 2.8);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(-10, -2.8, 4.4, 5.6);
    } else if (p.kind === 'mortar') {
      // Glowing outer heat rim
      ctx.fillStyle = 'rgba(255, 112, 28, 0.35)';
      ctx.beginPath();
      ctx.arc(0, 0, 8.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#191c22';
      ctx.beginPath();
      ctx.arc(0, 0, 6.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#6c7685';
      ctx.beginPath();
      ctx.arc(-2, -2, 2.6, 0, Math.PI * 2);
      ctx.fill();
      // Flickering bright orange-yellow fuse spark
      ctx.fillStyle = '#ff7b1a';
      ctx.beginPath();
      ctx.arc(3.8, -4.4, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(4, -4.6, 1.6, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Radiant spinning multi-faceted frost crystal shard
      ctx.fillStyle = 'rgba(82, 224, 255, 0.34)';
      ctx.beginPath();
      ctx.arc(0, 0, 8.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.rotate(p.angle + p.progress * 11);
      ctx.fillStyle = '#f0fcff';
      ctx.beginPath();
      ctx.moveTo(7.4, 0);
      ctx.lineTo(0, -5);
      ctx.lineTo(-7.4, 0);
      ctx.lineTo(0, 5);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#0ea5e9';
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }
    ctx.restore();
  }

  private renderCastleBanner(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    time: number,
  ): void {
    ctx.save();
    ctx.fillStyle = '#473624';
    ctx.fillRect(x - 1.5, y - 22, 3, 24);
    ctx.fillStyle = '#e6b85c';
    ctx.beginPath();
    ctx.arc(x, y - 23, 2.8, 0, Math.PI * 2);
    ctx.fill();

    const wave1 = Math.sin(time * 5.2) * 3;
    const wave2 = Math.sin(time * 5.2 - 1.4) * 5;
    ctx.fillStyle = '#2563eb';
    ctx.beginPath();
    ctx.moveTo(x + 1, y - 21);
    ctx.quadraticCurveTo(x + 11, y - 21 + wave1, x + 22, y - 18 + wave2);
    ctx.lineTo(x + 17, y - 13 + wave2 * 0.7);
    ctx.lineTo(x + 22, y - 9 + wave2);
    ctx.quadraticCurveTo(x + 11, y - 9 + wave1, x + 1, y - 9);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#facc15';
    ctx.fillRect(x + 4, y - 16.5 + wave1 * 0.25, 8, 3);
    ctx.restore();
  }
}
