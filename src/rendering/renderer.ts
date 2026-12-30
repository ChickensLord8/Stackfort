import { CameraTransform } from '../core/input';
import { getTowerStats, TOWER_DEFS } from '../entities/towers';
import {
  EnemyEntity,
  EnemyType,
  GamePhase,
  GRID_COLS,
  GRID_ROWS,
  GridCoord,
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
      // Closer cinematic diorama framing with gentle drift across the sunlit valley
      const coverScale = Math.max(cssWidth / WORLD_WIDTH, cssHeight / WORLD_HEIGHT);
      scale = Math.min(coverScale * 1.04, Math.max(scale * 1.12, coverScale * 0.96));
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
            sd[idx] = 10;
            sd[idx + 1] = 28;
            sd[idx + 2] = 38;
            sd[idx + 3] = Math.round(cliffShadow * 255);
          } else if (shoreGlow > 0.04) {
            // Turquoise shallow shelf glowing over river sand + crisp organic white foam hug along bank curve
            const foamHug = wf > 0.495 && wf < 0.565 ? Math.exp(-Math.pow((wf - 0.53) / 0.024, 2)) : 0;
            const sr = lerpChannel(56, 118, shoreGlow);
            const sg = lerpChannel(158, 206, shoreGlow);
            const sb = lerpChannel(176, 198, shoreGlow);
            sd[idx] = lerpChannel(sr, 234, foamHug * 0.85);
            sd[idx + 1] = lerpChannel(sg, 250, foamHug * 0.85);
            sd[idx + 2] = lerpChannel(sb, 255, foamHug * 0.85);
            sd[idx + 3] = Math.round(clamp(shoreGlow * 135 + foamHug * 145, 0, 255));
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

        // Subtle cool moss/clover tint near shaded tree/river edges
        const dampRim = clamp((wf - 0.14) / 0.28, 0, 1);
        r -= dampRim * 14;
        g -= dampRim * 10;
        b += dampRim * 3;

        // Fine grass blade texture noise
        const grain = (detail - 0.5) * 18 + (micro - 0.5) * 8;
        r += grain * 0.85;
        g += grain * 1.05;
        b += grain * 0.6;

        // Sandy/muddy layered riverbank slope (northern bank shows stratified clay cliff wall facing south!)
        if (wf > 0.30) {
          const wfSouth = this.sampleWaterField(map, x, y + 12);
          const isSouthFacingCliff = wfSouth > wf + 0.08;
          const bankT = clamp((wf - 0.30) / 0.19, 0, 1);
          if (isSouthFacingCliff) {
            // Layered earth cliff: grassy lip -> warm sand -> terracotta loam -> dark wet rock undercut
            let cr = 180;
            let cg = 152;
            let cb = 104;
            if (wf > 0.43) {
              cr = 92;
              cg = 71;
              cb = 49;
            } else if (wf > 0.37) {
              cr = 138;
              cg = 108;
              cb = 73;
            }
            const strata = (smoothNoise(x * 0.16, y * 0.65) - 0.5) * 24;
            const blend = clamp(bankT * 1.25, 0, 1);
            r = lerp(r, cr + strata, blend);
            g = lerp(g, cg + strata * 0.8, blend);
            b = lerp(b, cb + strata * 0.6, blend);
          } else {
            // Gentle sandy pebble shore rim
            const sandR = 194 + (detail - 0.5) * 26;
            const sandG = 169 + (detail - 0.5) * 22;
            const sandB = 122 + (detail - 0.5) * 18;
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

        // Subtle sunlit worn desire-path trail connecting spawn toward center & castle
        const trailY = lerp(spawnY, baseY, clamp((x - spawnX) / (baseX - spawnX), 0, 1)) +
          Math.sin(x * 0.011) * 18;
        const inSpan = x > spawnX + 20 && x < baseX - 20;
        const dTrail = inSpan ? Math.abs(y - trailY) : 999;
        const trailT = clamp(1 - (dTrail + (detail - 0.5) * 18) / 28, 0, 1) * 0.34;

        const dirtTotal = Math.max(roadT, trailT);
        if (dirtTotal > 0.02) {
          const dr = 186 + (detail - 0.5) * 26 + (micro - 0.5) * 10;
          const dg = 158 + (detail - 0.5) * 22 + (micro - 0.5) * 9;
          const db = 114 + (detail - 0.5) * 18 + (micro - 0.5) * 8;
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
      if (p.kind === 'reeds' || p.kind === 'lantern') continue;
      const pos = cellToWorld(p.col, p.row);
      const px = pos.x + p.offsetX + 5;
      const py = pos.y + p.offsetY + 6;
      const rad = p.kind === 'boulder' ? 28 : p.kind === 'stump' ? 14 : 30 * p.scale;
      const g = tCtx.createRadialGradient(px, py, 2, px, py, rad);
      g.addColorStop(0, p.kind === 'boulder' ? 'rgba(24, 34, 18, 0.34)' : 'rgba(26, 44, 18, 0.24)');
      g.addColorStop(1, 'rgba(26, 44, 18, 0)');
      tCtx.save();
      tCtx.globalCompositeOperation = 'source-atop';
      tCtx.fillStyle = g;
      tCtx.beginPath();
      tCtx.ellipse(px, py, rad, rad * 0.72, 0, 0, Math.PI * 2);
      tCtx.fill();
      tCtx.restore();
    }

    // 5. Lush curved grass blade tufts & organic wildflower clusters baked onto the meadow
    tCtx.save();
    tCtx.globalCompositeOperation = 'source-atop';
    for (let i = 0; i < 290; i++) {
      const gx = hash2D(i * 7, 19) * WORLD_WIDTH;
      const gy = hash2D(i * 11, 23) * WORLD_HEIGHT;
      const wf = this.sampleWaterField(map, gx, gy);
      if (wf > 0.26) continue;
      // Avoid crowding cobblestone spawn & base plazas
      if (Math.hypot(gx - spawnX, gy - spawnY) < 64 || Math.hypot(gx - baseX, gy - baseY) < 76) continue;

      const h = hash2D(i, 101);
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

    // Wildflower clusters (white daisies, golden buttercups, soft lavender clover)
    for (let i = 0; i < 48; i++) {
      const fx = hash2D(i * 13, 501) * (WORLD_WIDTH - 60) + 30;
      const fy = hash2D(i * 17, 607) * (WORLD_HEIGHT - 60) + 30;
      const wf = this.sampleWaterField(map, fx, fy);
      if (wf > 0.24) continue;
      if (Math.hypot(fx - spawnX, fy - spawnY) < 72 || Math.hypot(fx - baseX, fy - baseY) < 84) continue;

      const clusterCount = 2 + Math.floor(hash2D(i, 709) * 4);
      const palette = hash2D(i, 809);
      const petalColor =
        palette < 0.45 ? '#fffdf0' : palette < 0.78 ? '#fde068' : '#e9d5ff';
      const centerColor = palette < 0.45 ? '#f59e0b' : palette < 0.78 ? '#b45309' : '#facc15';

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

    // 7. Seed calm-cove lily pads dynamically on actual interior water tiles per map
    const pads: LilyPad[] = [];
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
    this.lilyPads = pads.slice(0, 12);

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

    // 1. Full-bleed animated flowing river water filling the ENTIRE viewport seamlessly (zero letterbox bars!)
    this.renderExtendedBackdrop(ctx, cam, state.time);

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
        sortY: py + (p.kind === 'boulder' ? 2 : 0),
        draw: () => {
          const isFoliage =
            p.kind === 'pineA' || p.kind === 'pineB' || p.kind === 'oak' || p.kind === 'reeds';
          const wind = isFoliage ? Math.sin(state.time * 1.6 + p.id * 0.9) * 0.025 : 0;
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
              shadowAlpha: p.kind === 'boulder' ? 0.34 : 0.25,
            });
          }
          if (p.kind === 'lantern') {
            ctx.save();
            const pulse = 0.22 + Math.sin(state.time * 4 + p.id) * 0.05;
            ctx.fillStyle = `rgba(255, 200, 82, ${pulse})`;
            ctx.beginPath();
            ctx.arc(px, py - 14, 16, 0, Math.PI * 2);
            ctx.fill();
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
          shadowRadiusX: 31,
          shadowRadiusY: 22,
          shadowAlpha: 0.36,
        });
        ctx.save();
        const glow = 0.24 + Math.sin(state.time * 4.2) * 0.1;
        ctx.fillStyle = `rgba(217, 70, 239, ${glow * 0.7})`;
        ctx.beginPath();
        ctx.arc(spawnPos.x - 2, spawnPos.y - 16, 20 + Math.sin(state.time * 3.1) * 2.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = `rgba(251, 146, 60, ${glow})`;
        ctx.beginPath();
        ctx.arc(spawnPos.x - 2, spawnPos.y - 16, 13, 0, Math.PI * 2);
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
          shadowRadiusX: 48,
          shadowRadiusY: 34,
          shadowAlpha: 0.4,
          tint: state.baseHitFlash > 0.2 ? 'red' : null,
          tintStrength: state.baseHitFlash * 0.65,
        });
        this.renderCastleBanner(ctx, basePos.x + 6, basePos.y - 52, state.time);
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
        tType === TowerType.Frost ? '56, 224, 255' : tType === TowerType.Mortar ? '245, 158, 11' : '239, 68, 68';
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
            rotation: tType === TowerType.Frost ? state.time * 1.4 : 0,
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
      this.drawQueue.push({
        sortY: e.y + (e.type === EnemyType.Boss ? 8 : 2),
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

    ctx.restore();

    // 18. Cached whisper-subtle edge vignette grounding the sunlit diorama
    ctx.drawImage(this.vignetteCanvas, 0, 0);
  }

  private renderExtendedBackdrop(
    ctx: CanvasRenderingContext2D,
    cam: CameraTransform,
    time: number,
  ): void {
    const { cssWidth, cssHeight } = cam;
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

    // Matching meadow earth skirt + sunlit grass surface (flat solid fills — zero per-frame gradient!)
    ctx.fillStyle = '#5c4630';
    ctx.fillRect(-wingW, botBankY - 7, wingW + 6, 8);
    ctx.fillRect(WORLD_WIDTH - 6, botBankY - 7, wingW + 6, 8);

    ctx.fillStyle =
      map.id === 'twin_pillars'
        ? '#8c904b'
        : map.id === 'canyon'
          ? '#467a52'
          : '#568a46';
    ctx.fillRect(-wingW, topBankY, wingW + 4, midH - 6);
    ctx.fillRect(WORLD_WIDTH - 4, topBankY, wingW + 4, midH - 6);

    // Soft sandy north shore rim on wings
    ctx.fillStyle = '#b9a074';
    ctx.fillRect(-wingW, topBankY, wingW + 4, 8);
    ctx.fillRect(WORLD_WIDTH - 4, topBankY, wingW + 4, 8);

    // Continue spawn/base dirt approaches outward slightly so the road feels connected to the realm
    const spY = (map.spawn.row + 0.5) * TILE_SIZE;
    const bsY = (map.base.row + 0.5) * TILE_SIZE;
    ctx.fillStyle = 'rgba(182, 152, 108, 0.85)';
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

  private renderWaterDetails(ctx: CanvasRenderingContext2D, _map: WorldMap, time: number): void {
    // Organic gentle river ripple flecks that avoid boxy tile borders
    const flow = time * 24;
    ctx.save();
    ctx.fillStyle = 'rgba(220, 247, 255, 0.28)';
    for (let i = 0; i < 16; i++) {
      const isNorth = i % 2 === 0;
      const baseY = isNorth ? 14 + (i * 11) % 66 : WORLD_HEIGHT - 80 + (i * 13) % 66;
      const w = 14 + (i % 4) * 8;
      const x = ((flow * (0.8 + (i % 3) * 0.2) + i * 137) % (WORLD_WIDTH + w * 2)) - w;
      ctx.fillRect(x, baseY + Math.sin(time * 1.8 + i) * 1.5, w, 1.8);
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
    const recoilShift = t.recoil * (t.type === TowerType.Mortar ? 6.5 : 3.8);
    const tx = t.x - Math.cos(t.angle) * recoilShift;
    const ty = t.y - Math.sin(t.angle) * recoilShift;
    const frostHover = t.type === TowerType.Frost ? Math.sin(time * 3.6 + t.id) * 2.8 + 4 : 0;
    const turretBaseZ = (base.slices.length - 1) * base.sliceSpacing * sy + frostHover;

    this.stacks.drawStack(ctx, turret, {
      x: tx,
      y: ty,
      baseZ: turretBaseZ,
      rotation: t.type === TowerType.Frost ? time * (1.35 + t.tier * 0.42) + t.id : t.angle,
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
    if (t.recoil > 0.35 && t.type !== TowerType.Frost) {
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

    const bob = e.dead ? 0 : Math.abs(Math.sin(e.walkPhase)) * (e.type === EnemyType.Swarmer ? 2.5 : 3.2);
    const sway = e.dead ? 0 : Math.sin(e.walkPhase) * 0.08;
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

    const alpha = e.dead ? Math.max(0, e.deathTimer / 0.36) : 1;
    const scale = e.dead ? 0.95 + (1 - alpha) * 0.25 : 1;
    const sx = e.dead ? 1 + (1 - alpha) * 0.35 : 1 + e.squash * 0.22;
    const sy = e.dead ? Math.max(0.25, alpha) : 1 - e.squash * 0.16;

    // Fiery golden Warhorn Haste aura + speed lines beneath surged invaders
    if (!e.dead && e.hasteTimer && e.hasteTimer > 0) {
      ctx.save();
      ctx.strokeStyle = 'rgba(251, 146, 60, 0.85)';
      ctx.fillStyle = 'rgba(251, 146, 60, 0.2)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(e.x, e.y + 2, e.type === EnemyType.Boss ? 24 : e.type === EnemyType.Tank ? 18 : 13, 8, 0, 0, Math.PI * 2);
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
      shadowRadiusX: e.type === EnemyType.Boss ? 22 : e.type === EnemyType.Tank ? 17 : 10,
      shadowRadiusY: e.type === EnemyType.Boss ? 15 : e.type === EnemyType.Tank ? 12 : 7,
      tint,
      tintStrength,
    });
  }

  private renderEnemyHealthBar(ctx: CanvasRenderingContext2D, e: EnemyEntity): void {
    const showBar = e.hp < e.maxHp || e.type === EnemyType.Boss || e.type === EnemyType.Tank;
    if (!showBar) return;

    const w = e.type === EnemyType.Boss ? 48 : e.type === EnemyType.Tank ? 34 : 24;
    const h = e.type === EnemyType.Boss ? 6 : 4.5;
    const barZ = e.type === EnemyType.Boss ? 49 : e.type === EnemyType.Tank ? 32 : e.type === EnemyType.Raider ? 26 : 19;
    const bx = e.x - w * 0.5;
    const by = e.y - barZ;
    const pct = Math.max(0, Math.min(1, e.hp / e.maxHp));

    ctx.save();
    ctx.fillStyle = 'rgba(18, 16, 14, 0.9)';
    ctx.beginPath();
    ctx.roundRect(bx - 1, by - 1, w + 2, h + 2, 2);
    ctx.fill();
    ctx.fillStyle = e.slowTimer > 0 ? '#38bdf8' : pct > 0.5 ? '#4ade80' : pct > 0.25 ? '#facc15' : '#ef4444';
    ctx.fillRect(bx, by, w * pct, h);

    if (e.armor > 0) {
      const ix = bx - 5.5;
      const iy = by + h * 0.5;
      ctx.fillStyle = '#cbd5e1';
      ctx.strokeStyle = '#1e293b';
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
