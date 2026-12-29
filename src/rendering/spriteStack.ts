/**
 * Reusable procedural Sprite-Stacking renderer (fake 3D via Y-offset layered 2D slices).
 * High-resolution architectural & organic slice stacks are generated once onto offscreen
 * <canvas> buffers at startup with tight slice spacing, directional NW sunlight shading,
 * material grain, mortar seams, and ambient occlusion.
 *
 * Non-rotating stacks blit in 1 drawImage call via `bakedFlat`; rotating turrets/enemies
 * blit in 1 drawImage call via a lazy 48-bucket quantized rotation cache.
 */

export interface SpriteStackAsset {
  name: string;
  width: number;
  height: number;
  slices: HTMLCanvasElement[];
  sliceSpacing: number;
  bakedFlat: HTMLCanvasElement | null;
  bakedOffsetY: number;
  rotatedCache: Map<number, HTMLCanvasElement>;
  tintedCache: Map<string, HTMLCanvasElement[]>;
}

export interface DrawStackOptions {
  x: number;
  y: number;
  rotation?: number;
  scale?: number;
  sliceSpacing?: number;
  baseZ?: number;
  shadow?: boolean;
  shadowRadiusX?: number;
  shadowRadiusY?: number;
  shadowAlpha?: number;
  alpha?: number;
  tint?: 'white' | 'frost' | 'gold' | 'red' | 'blue' | null;
  tintStrength?: number;
  squashX?: number;
  squashY?: number;
}

type SlicePainter = (ctx: CanvasRenderingContext2D, z: number, t: number, w: number, h: number) => void;

function adjustHexBrightness(hex: string, factor: number): string {
  const clean = hex.replace('#', '');
  const n = Number.parseInt(clean, 16);
  const r = Math.max(0, Math.min(255, Math.round(((n >> 16) & 255) * factor)));
  const g = Math.max(0, Math.min(255, Math.round(((n >> 8) & 255) * factor)));
  const b = Math.max(0, Math.min(255, Math.round((n & 255) * factor)));
  return `rgb(${r},${g},${b})`;
}

/** Deterministic fast hash for repeatable stone/bark/metal grain */
function hash2(x: number, y: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

/**
 * Applies realistic vertical AO + directional upper-left sunlight gradient across a slice.
 */
function shadeSlice(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  t: number,
  directional = true,
  aoStrength = 0.36,
): void {
  ctx.save();
  ctx.globalCompositeOperation = 'source-atop';

  // Vertical ambient occlusion (darker ground contact, warmer sunlit upper layers)
  const darkness = (1 - t) * aoStrength;
  if (darkness > 0.01) {
    ctx.fillStyle = `rgba(18, 22, 26, ${darkness.toFixed(3)})`;
    ctx.fillRect(0, 0, w, h);
  }

  const highlight = Math.max(0, (t - 0.52) * 0.28);
  if (highlight > 0.01) {
    ctx.fillStyle = `rgba(255, 245, 212, ${highlight.toFixed(3)})`;
    ctx.fillRect(0, 0, w, h);
  }

  // Directional sun gradient (warm key light from top-left, cool slate shadow bottom-right)
  if (directional) {
    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, `rgba(255, 246, 214, ${(0.18 + t * 0.1).toFixed(3)})`);
    grad.addColorStop(0.45, 'rgba(255, 255, 255, 0)');
    grad.addColorStop(1, `rgba(16, 24, 34, ${(0.28 + (1 - t) * 0.1).toFixed(3)})`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
  }

  ctx.restore();
}

/** Paints subtle stone/metal/wood micro-speckle texture within existing slice alpha */
function addMaterialGrain(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  seed: number,
  count: number,
  lightAlpha = 0.14,
  darkAlpha = 0.18,
): void {
  ctx.save();
  ctx.globalCompositeOperation = 'source-atop';
  for (let i = 0; i < count; i++) {
    const gx = Math.floor(hash2(i + seed * 17, seed * 3) * w);
    const gy = Math.floor(hash2(seed * 7, i + seed * 13) * h);
    const isLight = (i + seed) % 2 === 0;
    ctx.fillStyle = isLight
      ? `rgba(255, 248, 224, ${lightAlpha})`
      : `rgba(24, 22, 20, ${darkAlpha})`;
    const sz = i % 3 === 0 ? 2 : 1;
    ctx.fillRect(gx, gy, sz, sz);
  }
  ctx.restore();
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

function drawOctagon(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number): void {
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4 + Math.PI / 8;
    const px = cx + Math.cos(a) * r;
    const py = cy + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

function drawPolygon(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  sides: number,
  rotOffset = 0,
): void {
  ctx.beginPath();
  for (let i = 0; i < sides; i++) {
    const a = rotOffset + (i * Math.PI * 2) / sides;
    const px = cx + Math.cos(a) * r;
    const py = cy + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

function strokeStoneJoints(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  z: number,
): void {
  ctx.save();
  ctx.strokeStyle = 'rgba(42, 38, 34, 0.42)';
  ctx.lineWidth = 1;
  const phase = (z % 2) * (Math.PI / 6);
  for (let i = 0; i < 6; i++) {
    const a = phase + (i * Math.PI) / 3;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * (r * 0.72), cy + Math.sin(a) * (r * 0.72));
    ctx.lineTo(cx + Math.cos(a) * (r + 0.5), cy + Math.sin(a) * (r + 0.5));
    ctx.stroke();
  }
  ctx.restore();
}

function buildStack(
  name: string,
  width: number,
  height: number,
  sliceCount: number,
  sliceSpacing: number,
  painter: SlicePainter,
  opts?: { directional?: boolean; ao?: number; grain?: number },
): SpriteStackAsset {
  const slices: HTMLCanvasElement[] = [];
  const directional = opts?.directional ?? true;
  const ao = opts?.ao ?? 0.36;
  const grain = opts?.grain ?? 0;

  for (let z = 0; z < sliceCount; z++) {
    const c = document.createElement('canvas');
    c.width = width;
    c.height = height;
    const ctx = c.getContext('2d')!;
    const t = sliceCount > 1 ? z / (sliceCount - 1) : 1;
    painter(ctx, z, t, width, height);
    if (grain > 0) {
      addMaterialGrain(ctx, width, height, z + name.length * 3, grain);
    }
    shadeSlice(ctx, width, height, t, directional, ao);
    slices.push(c);
  }
  return {
    name,
    width,
    height,
    slices,
    sliceSpacing,
    bakedFlat: null,
    bakedOffsetY: 0,
    rotatedCache: new Map(),
    tintedCache: new Map(),
  };
}

function getTintedSlices(
  asset: SpriteStackAsset,
  tint: 'white' | 'frost' | 'gold' | 'red' | 'blue',
): HTMLCanvasElement[] {
  const cached = asset.tintedCache.get(tint);
  if (cached) return cached;

  const colorMap: Record<typeof tint, string> = {
    white: 'rgba(255, 255, 255, 0.92)',
    frost: 'rgba(96, 205, 255, 0.62)',
    gold: 'rgba(255, 215, 92, 0.72)',
    red: 'rgba(239, 68, 68, 0.65)',
    blue: 'rgba(56, 189, 248, 0.55)',
  };

  const out: HTMLCanvasElement[] = asset.slices.map((src) => {
    const c = document.createElement('canvas');
    c.width = src.width;
    c.height = src.height;
    const ctx = c.getContext('2d')!;
    ctx.drawImage(src, 0, 0);
    ctx.globalCompositeOperation = 'source-atop';
    ctx.fillStyle = colorMap[tint];
    ctx.fillRect(0, 0, c.width, c.height);
    return c;
  });
  asset.tintedCache.set(tint, out);
  return out;
}

export class SpriteStackRenderer {
  public readonly assets: Record<string, SpriteStackAsset> = {};

  constructor() {
    this.generateAllAssets();
  }

  public get(name: string): SpriteStackAsset {
    return this.assets[name];
  }

  /**
   * Dual-layer realistic ground shadow: soft directional cast shadow toward SE + tight AO contact core.
   */
  public drawShadow(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    rx: number,
    ry: number,
    alpha = 0.28,
  ): void {
    ctx.save();
    // Longer soft directional shadow (sunlight from upper-left)
    ctx.fillStyle = `rgba(14, 24, 14, ${(alpha * 0.55).toFixed(3)})`;
    ctx.beginPath();
    ctx.ellipse(x + rx * 0.34, y + ry * 0.34, rx * 1.08, ry * 0.94, 0.14, 0, Math.PI * 2);
    ctx.fill();
    // Tight ambient-occlusion contact shadow directly under base
    ctx.fillStyle = `rgba(12, 18, 10, ${(alpha * 0.85).toFixed(3)})`;
    ctx.beginPath();
    ctx.ellipse(x + 1.5, y + 2.5, rx * 0.82, ry * 0.72, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  private ensureBakedFlat(asset: SpriteStackAsset, spacing: number): HTMLCanvasElement {
    if (asset.bakedFlat) return asset.bakedFlat;
    const totalH = Math.ceil((asset.slices.length - 1) * spacing);
    const canvas = document.createElement('canvas');
    canvas.width = asset.width;
    canvas.height = asset.height + totalH;
    const bctx = canvas.getContext('2d')!;
    const baseDrawY = totalH;
    for (let i = 0; i < asset.slices.length; i++) {
      bctx.drawImage(asset.slices[i], 0, baseDrawY - i * spacing);
    }
    asset.bakedFlat = canvas;
    asset.bakedOffsetY = totalH + asset.height * 0.5;
    return canvas;
  }

  private ensureBakedRotated(
    asset: SpriteStackAsset,
    spacing: number,
    bucket: number,
    buckets: number,
  ): HTMLCanvasElement {
    const cached = asset.rotatedCache.get(bucket);
    if (cached) return cached;
    const angle = (bucket / buckets) * Math.PI * 2;
    const totalH = Math.ceil((asset.slices.length - 1) * spacing);
    const pad = Math.ceil(Math.max(asset.width, asset.height) * 0.45);
    const cw = asset.width + pad;
    const ch = asset.height + pad + totalH;
    const canvas = document.createElement('canvas');
    canvas.width = cw;
    canvas.height = ch;
    const bctx = canvas.getContext('2d')!;
    const cx = cw * 0.5;
    const baseDrawY = ch - (asset.height + pad) * 0.5;
    for (let i = 0; i < asset.slices.length; i++) {
      bctx.save();
      bctx.translate(cx, baseDrawY - i * spacing);
      bctx.rotate(angle);
      bctx.drawImage(asset.slices[i], -asset.width * 0.5, -asset.height * 0.5);
      bctx.restore();
    }
    asset.rotatedCache.set(bucket, canvas);
    return canvas;
  }

  public drawStack(
    ctx: CanvasRenderingContext2D,
    asset: SpriteStackAsset,
    opts: DrawStackOptions,
  ): void {
    const scale = opts.scale ?? 1;
    const spacing = opts.sliceSpacing ?? asset.sliceSpacing;
    const baseZ = opts.baseZ ?? 0;
    const rot = opts.rotation ?? 0;
    const alpha = opts.alpha ?? 1;
    const sx = opts.squashX ?? 1;
    const sy = opts.squashY ?? 1;

    if (opts.shadow !== false) {
      const srx = opts.shadowRadiusX ?? asset.width * 0.34 * scale;
      const sry = opts.shadowRadiusY ?? asset.height * 0.25 * scale;
      this.drawShadow(ctx, opts.x, opts.y, srx, sry, (opts.shadowAlpha ?? 0.34) * alpha);
    }

    // Fast path 1: non-rotated, untinted sprite stacks blit in 1 drawImage call
    if (rot === 0 && !opts.tint && Math.abs(spacing - asset.sliceSpacing) < 0.01) {
      const flat = this.ensureBakedFlat(asset, asset.sliceSpacing);
      const w = flat.width * scale * sx;
      const h = flat.height * scale * sy;
      ctx.save();
      if (alpha < 1) ctx.globalAlpha = alpha;
      ctx.drawImage(
        flat,
        opts.x - w * 0.5,
        opts.y - baseZ * scale - asset.bakedOffsetY * scale * sy,
        w,
        h,
      );
      ctx.restore();
      return;
    }

    // Fast path 2: rotated untinted stacks use lazy 48-bucket quantized canvas cache
    if (!opts.tint && Math.abs(spacing - asset.sliceSpacing) < 0.01) {
      const buckets = 48;
      const norm = ((rot % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
      const bucket = Math.round((norm / (Math.PI * 2)) * buckets) % buckets;
      const baked = this.ensureBakedRotated(asset, asset.sliceSpacing, bucket, buckets);
      const pad = Math.ceil(Math.max(asset.width, asset.height) * 0.45);
      const offsetY = baked.height - (asset.height + pad) * 0.5;
      const w = baked.width * scale * sx;
      const h = baked.height * scale * sy;
      ctx.save();
      if (alpha < 1) ctx.globalAlpha = alpha;
      ctx.drawImage(
        baked,
        opts.x - w * 0.5,
        opts.y - baseZ * scale - offsetY * scale * sy,
        w,
        h,
      );
      ctx.restore();
      return;
    }

    const slices = asset.slices;
    const tinted = opts.tint ? getTintedSlices(asset, opts.tint) : null;
    const tintStrength = opts.tintStrength ?? 0.85;

    ctx.save();
    if (alpha < 1) ctx.globalAlpha = alpha;

    const w = asset.width * scale * sx;
    const h = asset.height * scale * sy;
    const halfW = w * 0.5;
    const halfH = h * 0.5;

    for (let i = 0; i < slices.length; i++) {
      const sliceY = opts.y - (baseZ + i * spacing * sy) * scale;
      if (rot !== 0) {
        ctx.save();
        ctx.translate(opts.x, sliceY);
        ctx.rotate(rot);
        ctx.drawImage(slices[i], -halfW, -halfH, w, h);
        if (tinted) {
          ctx.globalAlpha = alpha * tintStrength;
          ctx.drawImage(tinted[i], -halfW, -halfH, w, h);
        }
        ctx.restore();
      } else {
        ctx.drawImage(slices[i], opts.x - halfW, sliceY - halfH, w, h);
        if (tinted) {
          ctx.save();
          ctx.globalAlpha = alpha * tintStrength;
          ctx.drawImage(tinted[i], opts.x - halfW, sliceY - halfH, w, h);
          ctx.restore();
        }
      }
    }
    ctx.restore();
  }

  private generateAllAssets(): void {
    // ── ARCHER TOWER (detailed ashlar stone, timber corbels, plank deck, steel/gilded ballista) ──
    for (let tier = 0; tier < 3; tier++) {
      const baseSlices = 20 + tier * 6;
      const spacing = 1.32;
      this.assets[`tower_archer_base_${tier}`] = buildStack(
        `tower_archer_base_${tier}`,
        64,
        64,
        baseSlices,
        spacing,
        (ctx, z, t, w, h) => {
          const cx = w / 2;
          const cy = h / 2;
          const stoneLight = tier === 2 ? '#a9a79d' : '#969083';
          const stoneDark = tier === 2 ? '#6d6b64' : '#5e594f';
          const timber = tier === 0 ? '#8c5a32' : '#6e4222';
          const trim = tier === 2 ? '#dfb14f' : tier === 1 ? '#b27b43' : '#a34a36';

          // Grounded mossy stone plinth skirt
          if (z <= 3) {
            ctx.fillStyle = stoneDark;
            drawRoundedRect(ctx, cx - 25, cy - 25, 50, 50, 7);
            ctx.fill();
            ctx.fillStyle = stoneLight;
            drawRoundedRect(ctx, cx - 22, cy - 22, 44, 44, 6);
            ctx.fill();
            if (z <= 1) {
              // Subtle moss patches hugging foundation corners
              ctx.fillStyle = '#4e7a3d';
              ctx.beginPath();
              ctx.arc(cx - 21, cy + 16, 4.5, 0, Math.PI * 2);
              ctx.arc(cx + 18, cy + 19, 4, 0, Math.PI * 2);
              ctx.arc(cx - 19, cy - 18, 3.2, 0, Math.PI * 2);
              ctx.fill();
            }
            // Sloped stone corner buttresses on upgraded towers
            if (tier >= 1) {
              const b = 8 + (3 - z) * 1.1;
              ctx.fillStyle = '#625d54';
              ctx.fillRect(cx - 26, cy - 26, b, b);
              ctx.fillRect(cx + 26 - b, cy - 26, b, b);
              ctx.fillRect(cx - 26, cy + 26 - b, b, b);
              ctx.fillRect(cx + 26 - b, cy + 26 - b, b, b);
            }
          } else if (z < baseSlices - 5) {
            // Subtle tapered masonry tower shaft
            const shaftT = (z - 3) / Math.max(1, baseSlices - 8);
            const r = (tier === 2 ? 19.5 : 18) - shaftT * 2.1;
            const alternatingStone = z % 3 === 0 ? adjustHexBrightness(stoneLight, 0.93) : stoneLight;

            ctx.fillStyle = tier === 0 && z > baseSlices - 11 ? timber : alternatingStone;
            drawOctagon(ctx, cx, cy, r);
            ctx.fill();
            ctx.strokeStyle = stoneDark;
            ctx.lineWidth = 1.2;
            ctx.stroke();

            // Ashlar mortar joints
            if (z % 2 === 0 && !(tier === 0 && z > baseSlices - 11)) {
              strokeStoneJoints(ctx, cx, cy, r, z);
            }

            // Recessed arrow slits mid-height
            if (z >= Math.floor(baseSlices * 0.34) && z <= Math.floor(baseSlices * 0.56)) {
              ctx.fillStyle = '#1e1b17';
              ctx.fillRect(cx - 1.5, cy - r - 0.5, 3, 4);
              ctx.fillRect(cx - 1.5, cy + r - 3.5, 3, 4);
              ctx.fillRect(cx - r - 0.5, cy - 1.5, 4, 3);
              ctx.fillRect(cx + r - 3.5, cy - 1.5, 4, 3);
            }

            // Chamfered corner timber ribs / brass strips
            ctx.fillStyle = tier === 2 ? '#d9ab4c' : '#573a23';
            const off = r * 0.69;
            ctx.fillRect(cx - off - 2.4, cy - off - 2.4, 4.8, 4.8);
            ctx.fillRect(cx + off - 2.4, cy - off - 2.4, 4.8, 4.8);
            ctx.fillRect(cx - off - 2.4, cy + off - 2.4, 4.8, 4.8);
            ctx.fillRect(cx + off - 2.4, cy + off - 2.4, 4.8, 4.8);

            // Ornamental masonry stringcourse belt
            if (tier >= 1 && z === Math.floor(baseSlices * 0.6)) {
              ctx.fillStyle = trim;
              drawOctagon(ctx, cx, cy, r + 1.8);
              ctx.fill();
            }
          } else if (z < baseSlices - 3) {
            // Timber machicolation corbels flaring beneath the parapet deck
            ctx.fillStyle = '#5c3b20';
            const flare = 19 + (z - (baseSlices - 5)) * 2.2;
            drawRoundedRect(ctx, cx - flare, cy - flare, flare * 2, flare * 2, 5);
            ctx.fill();
            // Corbel shadow brackets
            ctx.fillStyle = '#3d2715';
            for (let k = -1; k <= 1; k++) {
              ctx.fillRect(cx + k * 10 - 2, cy + flare - 3, 4, 3);
              ctx.fillRect(cx + k * 10 - 2, cy - flare, 4, 3);
            }
          } else if (z === baseSlices - 3) {
            // Parapet stone collar + weathered timber plank floor
            ctx.fillStyle = trim;
            drawRoundedRect(ctx, cx - 22, cy - 22, 44, 44, 6);
            ctx.fill();
            ctx.fillStyle = '#9e7448';
            drawRoundedRect(ctx, cx - 18, cy - 18, 36, 36, 4);
            ctx.fill();
            // Wood plank seam lines
            ctx.strokeStyle = 'rgba(58, 38, 18, 0.45)';
            ctx.lineWidth = 1;
            for (let p = -12; p <= 12; p += 6) {
              ctx.beginPath();
              ctx.moveTo(cx - 17, cy + p);
              ctx.lineTo(cx + 17, cy + p);
              ctx.stroke();
            }
            // Small arrow quiver barrel on the deck
            ctx.fillStyle = '#59361c';
            ctx.beginPath();
            ctx.arc(cx - 12, cy - 11, 3.6, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#f2e0b6';
            ctx.fillRect(cx - 13, cy - 12, 2, 2);
          } else {
            // Detailed battlements (corner merlons + side crenels)
            ctx.fillStyle = tier === 2 ? '#e6ba5a' : '#9c4b37';
            const merlon = 8;
            ctx.fillRect(cx - 22, cy - 22, merlon, merlon);
            ctx.fillRect(cx + 22 - merlon, cy - 22, merlon, merlon);
            ctx.fillRect(cx - 22, cy + 22 - merlon, merlon, merlon);
            ctx.fillRect(cx + 22 - merlon, cy + 22 - merlon, merlon, merlon);
            // Turret mounting ring
            ctx.fillStyle = '#524b42';
            ctx.beginPath();
            ctx.arc(cx, cy, 10.5, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = t > 0.96 ? '#c49b54' : '#736a5d';
            ctx.beginPath();
            ctx.arc(cx, cy, 7.5, 0, Math.PI * 2);
            ctx.fill();
          }
        },
        { grain: 22, ao: 0.38 },
      );

      this.assets[`tower_archer_turret_${tier}`] = buildStack(
        `tower_archer_turret_${tier}`,
        60,
        60,
        8 + tier * 2,
        1.25,
        (ctx, z, t, w, h) => {
          const cx = w / 2;
          const cy = h / 2;
          const bowMat = tier === 2 ? '#e8bd58' : tier === 1 ? '#9fb0bd' : '#85532b';
          const bowRim = tier === 2 ? '#8c6115' : '#4a311b';
          const stock = tier === 2 ? '#8c2d23' : '#633c1f';

          // Iron swivel carriage + windlass wheel
          if (z <= 2) {
            ctx.fillStyle = '#383430';
            ctx.beginPath();
            ctx.arc(cx, cy, 9.5 + tier, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#73695c';
            ctx.fillRect(cx - 12, cy - 2, 5, 4);
          }

          if (z >= 1 && z < 6 + tier * 2) {
            if (tier === 2) {
              // Twin heavy repeating ballista rails
              ctx.fillStyle = stock;
              drawRoundedRect(ctx, cx - 9, cy - 9.5, 29, 6, 2);
              ctx.fill();
              drawRoundedRect(ctx, cx - 9, cy + 3.5, 29, 6, 2);
              ctx.fill();
              // Gilded laminated curved bow arms
              ctx.strokeStyle = bowRim;
              ctx.lineWidth = 6.2;
              ctx.lineCap = 'round';
              ctx.beginPath();
              ctx.moveTo(cx + 8, cy - 21);
              ctx.quadraticCurveTo(cx + 19, cy, cx + 8, cy + 21);
              ctx.stroke();
              ctx.strokeStyle = bowMat;
              ctx.lineWidth = 3.8;
              ctx.stroke();
              // Bowstring & twin steel-tipped bolts
              ctx.strokeStyle = '#efe5cb';
              ctx.lineWidth = 1.4;
              ctx.beginPath();
              ctx.moveTo(cx + 8, cy - 20);
              ctx.lineTo(cx + 1, cy);
              ctx.lineTo(cx + 8, cy + 20);
              ctx.stroke();
              if (z >= 3) {
                ctx.fillStyle = '#d9bf82';
                ctx.fillRect(cx + 3, cy - 7.5, 20, 2);
                ctx.fillRect(cx + 3, cy + 5.5, 20, 2);
                ctx.fillStyle = '#dbe4eb';
                ctx.fillRect(cx + 22, cy - 8.5, 4, 4);
                ctx.fillRect(cx + 22, cy + 4.5, 4, 4);
              }
            } else {
              // Carved stock with iron side rail
              ctx.fillStyle = stock;
              drawRoundedRect(ctx, cx - 10, cy - 4, 28, 8, 2);
              ctx.fill();
              // Curved laminated prod arms
              const span = 15 + tier * 2.5;
              ctx.strokeStyle = bowRim;
              ctx.lineWidth = 5.4;
              ctx.lineCap = 'round';
              ctx.beginPath();
              ctx.moveTo(cx + 6, cy - span);
              ctx.quadraticCurveTo(cx + 17, cy, cx + 6, cy + span);
              ctx.stroke();
              ctx.strokeStyle = bowMat;
              ctx.lineWidth = 3.2;
              ctx.stroke();
              // Bowstring & feathered bolt
              ctx.strokeStyle = '#f2e8cf';
              ctx.lineWidth = 1.3;
              ctx.beginPath();
              ctx.moveTo(cx + 6, cy - span + 1);
              ctx.lineTo(cx, cy);
              ctx.lineTo(cx + 6, cy + span - 1);
              ctx.stroke();
              if (z >= 3) {
                ctx.fillStyle = '#634329';
                ctx.fillRect(cx + 1, cy - 1.2, 22, 2.4);
                ctx.fillStyle = '#dbe4eb';
                ctx.beginPath();
                ctx.moveTo(cx + 27, cy);
                ctx.lineTo(cx + 21, cy - 3);
                ctx.lineTo(cx + 21, cy + 3);
                ctx.closePath();
                ctx.fill();
                ctx.fillStyle = '#c94032';
                ctx.fillRect(cx - 2, cy - 2.5, 4, 5);
              }
            }
          }

          if (t > 0.72) {
            // Gunner brass cap / housing cover
            ctx.fillStyle = tier === 2 ? '#b8372c' : tier === 1 ? '#c48635' : '#6b472b';
            ctx.beginPath();
            ctx.arc(cx - 2, cy, 5.8, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#e8c468';
            ctx.beginPath();
            ctx.arc(cx - 2, cy, 2.3, 0, Math.PI * 2);
            ctx.fill();
          }
        },
        { directional: true, grain: 8 },
      );
    }

    // ── MORTAR TOWER (granite bastion, riveted straps, ammo kegs, tapered siege cannon) ──
    for (let tier = 0; tier < 3; tier++) {
      const baseSlices = 18 + tier * 5;
      const spacing = 1.32;
      this.assets[`tower_mortar_base_${tier}`] = buildStack(
        `tower_mortar_base_${tier}`,
        66,
        66,
        baseSlices,
        spacing,
        (ctx, z, t, w, h) => {
          const cx = w / 2;
          const cy = h / 2;
          const granite = tier === 2 ? '#595c63' : '#6d6962';
          const band = tier === 2 ? '#d9a441' : tier === 1 ? '#b86d37' : '#73604a';

          if (z <= 3) {
            // Heavy chamfered battered foundation
            const expand = (3 - z) * 1.1;
            ctx.fillStyle = '#403d39';
            drawOctagon(ctx, cx, cy, 27 + expand);
            ctx.fill();
            ctx.fillStyle = granite;
            drawOctagon(ctx, cx, cy, 24 + expand * 0.6);
            ctx.fill();
            if (z <= 1) {
              ctx.fillStyle = '#4c703b';
              ctx.beginPath();
              ctx.arc(cx + 21, cy + 16, 4.2, 0, Math.PI * 2);
              ctx.arc(cx - 22, cy + 15, 3.6, 0, Math.PI * 2);
              ctx.fill();
            }
          } else if (z < baseSlices - 3) {
            const shrink = t * 3.5;
            const r = 24 - shrink;
            ctx.fillStyle = z % 3 === 0 ? adjustHexBrightness(granite, 0.9) : granite;
            drawOctagon(ctx, cx, cy, r);
            ctx.fill();
            strokeStoneJoints(ctx, cx, cy, r, z);

            // Riveted iron/bronze reinforcement straps
            if (
              z === Math.floor(baseSlices * 0.35) ||
              z === Math.floor(baseSlices * 0.65) ||
              (tier >= 1 && z === Math.floor(baseSlices * 0.5))
            ) {
              ctx.fillStyle = band;
              drawOctagon(ctx, cx, cy, r + 1.5);
              ctx.fill();
              ctx.fillStyle = '#292724';
              for (let i = 0; i < 8; i++) {
                const a = (i * Math.PI) / 4;
                ctx.beginPath();
                ctx.arc(cx + Math.cos(a) * (r + 0.5), cy + Math.sin(a) * (r + 0.5), 1.3, 0, Math.PI * 2);
                ctx.fill();
              }
            }

            // Tier 3 recessed furnace vent glow
            if (tier === 2 && z >= 6 && z <= 9) {
              ctx.fillStyle = '#ea580c';
              ctx.fillRect(cx - r - 0.5, cy - 3.5, r * 2 + 1, 7);
              ctx.fillRect(cx - 3.5, cy - r - 0.5, 7, r * 2 + 1);
              ctx.fillStyle = '#fde047';
              ctx.fillRect(cx - r, cy - 1.5, r * 2, 3);
            }
          } else {
            // Fortified stone artillery deck with iron turntable ring + stacked shells & keg
            ctx.fillStyle = band;
            drawOctagon(ctx, cx, cy, 21.5);
            ctx.fill();
            ctx.fillStyle = '#3c3935';
            ctx.beginPath();
            ctx.arc(cx, cy, 17, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = '#6e6a64';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(cx, cy, 14, 0, Math.PI * 2);
            ctx.stroke();

            // Ammo keg & stacked iron cannonballs
            if (z >= baseSlices - 2) {
              ctx.fillStyle = '#6b4527';
              ctx.beginPath();
              ctx.arc(cx - 12, cy + 10, 4, 0, Math.PI * 2);
              ctx.fill();
              ctx.fillStyle = '#1f2226';
              ctx.beginPath();
              ctx.arc(cx - 12, cy - 10, 3.6, 0, Math.PI * 2);
              ctx.arc(cx - 15, cy - 5, 3.4, 0, Math.PI * 2);
              ctx.arc(cx - 9, cy - 6, 3.4, 0, Math.PI * 2);
              ctx.fill();
              ctx.fillStyle = '#5c646e';
              ctx.beginPath();
              ctx.arc(cx - 13, cy - 11, 1.3, 0, Math.PI * 2);
              ctx.fill();
            }
          }
        },
        { grain: 28, ao: 0.4 },
      );

      this.assets[`tower_mortar_turret_${tier}`] = buildStack(
        `tower_mortar_turret_${tier}`,
        64,
        64,
        12 + tier * 3,
        1.2,
        (ctx, z, t, w, h) => {
          const cx = w / 2;
          const cy = h / 2;
          const iron = tier === 2 ? '#2e3238' : '#3d4147';
          const brass = tier === 2 ? '#eab94f' : tier === 1 ? '#c77f42' : '#857766';

          // Heavy oak trunnion carriage with iron brackets
          if (z < 5) {
            ctx.fillStyle = '#5c3c22';
            drawRoundedRect(ctx, cx - 13, cy - 13, 26, 26, 4);
            ctx.fill();
            ctx.fillStyle = '#26282b';
            ctx.fillRect(cx - 14, cy - 10, 28, 3);
            ctx.fillRect(cx - 14, cy + 7, 28, 3);
          }

          // Tapered elevated cannon barrel(s)
          const forward = z * (1.28 + tier * 0.1) - 4;
          const taper = 1 - t * 0.16;

          if (tier === 2) {
            for (const oy of [-6.8, 6.8]) {
              const rad = 7.4 * taper;
              const isBand = z === 4 || z === 10 || z === 15;
              ctx.fillStyle = isBand ? brass : iron;
              ctx.beginPath();
              ctx.arc(cx + forward, cy + oy, rad, 0, Math.PI * 2);
              ctx.fill();
              if (t > 0.78) {
                ctx.fillStyle = '#121316';
                ctx.beginPath();
                ctx.arc(cx + forward + 1, cy + oy, rad * 0.56, 0, Math.PI * 2);
                ctx.fill();
              }
            }
          } else {
            const rad = (10.5 + tier * 1.4) * taper;
            const isBand = z === 4 || z === 8 || t > 0.9;
            ctx.fillStyle = isBand ? brass : iron;
            ctx.beginPath();
            ctx.arc(cx + forward, cy, rad, 0, Math.PI * 2);
            ctx.fill();
            // Metallic highlight sheen strip
            ctx.fillStyle = 'rgba(220, 230, 240, 0.25)';
            ctx.beginPath();
            ctx.arc(cx + forward - 2, cy - rad * 0.4, rad * 0.3, 0, Math.PI * 2);
            ctx.fill();
            // Hollow dark mortar bore
            if (t > 0.8) {
              ctx.fillStyle = '#0f1012';
              ctx.beginPath();
              ctx.arc(cx + forward + 1.2, cy, rad * 0.58, 0, Math.PI * 2);
              ctx.fill();
            }
          }
        },
        { grain: 14 },
      );
    }

    // ── FROST TOWER (carved marble-and-basalt plinth, flying ice ribs, faceted quartz spire) ──
    for (let tier = 0; tier < 3; tier++) {
      const baseSlices = 19 + tier * 5;
      const spacing = 1.3;
      this.assets[`tower_frost_base_${tier}`] = buildStack(
        `tower_frost_base_${tier}`,
        64,
        64,
        baseSlices,
        spacing,
        (ctx, z, t, w, h) => {
          const cx = w / 2;
          const cy = h / 2;
          if (z <= 3) {
            ctx.fillStyle = '#4a5a68';
            drawOctagon(ctx, cx, cy, 24 - z * 0.6);
            ctx.fill();
            ctx.fillStyle = '#b4d0df';
            drawOctagon(ctx, cx, cy, 20 - z * 0.4);
            ctx.fill();
            // Frost rim dusting
            if (z <= 1) {
              ctx.fillStyle = '#e0f4fc';
              ctx.beginPath();
              ctx.arc(cx - 18, cy + 12, 4, 0, Math.PI * 2);
              ctx.arc(cx + 16, cy - 14, 3.8, 0, Math.PI * 2);
              ctx.fill();
            }
          } else if (z < baseSlices - 3) {
            const r = 18 - t * 3.2;
            const runeSlice = z % 5 === 0;
            ctx.fillStyle = runeSlice ? '#5cc4e8' : '#7a8e9e';
            drawOctagon(ctx, cx, cy, r);
            ctx.fill();
            strokeStoneJoints(ctx, cx, cy, r, z);

            // Chiseled marble corner ribs
            ctx.fillStyle = '#d3e9f5';
            for (let i = 0; i < 4; i++) {
              const a = (i * Math.PI) / 2 + Math.PI / 4;
              ctx.fillRect(
                cx + Math.cos(a) * (r + 0.5) - 2,
                cy + Math.sin(a) * (r + 0.5) - 2,
                4,
                4,
              );
            }
            if (tier >= 1 && z > 4 && z < baseSlices - 4) {
              // Sculpted glacial buttress fins
              ctx.fillStyle = '#8ad8f5';
              const d = r + 3.2;
              ctx.fillRect(cx - d - 2, cy - 2, 4.5, 4);
              ctx.fillRect(cx + d - 2.5, cy - 2, 4.5, 4);
              ctx.fillRect(cx - 2, cy - d - 2, 4, 4.5);
              ctx.fillRect(cx - 2, cy + d - 2.5, 4, 4.5);
            }
          } else {
            // Luminous crystal cradle
            ctx.fillStyle = tier === 2 ? '#e6f9ff' : '#9ee1f7';
            drawOctagon(ctx, cx, cy, 17.5);
            ctx.fill();
            ctx.fillStyle = '#288db8';
            ctx.beginPath();
            ctx.arc(cx, cy, 10.5, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#ccf2ff';
            ctx.beginPath();
            ctx.arc(cx, cy, 6.2, 0, Math.PI * 2);
            ctx.fill();
          }
        },
        { grain: 16, ao: 0.34 },
      );

      this.assets[`tower_frost_turret_${tier}`] = buildStack(
        `tower_frost_turret_${tier}`,
        56,
        56,
        15 + tier * 3,
        1.2,
        (ctx, z, t, w, h) => {
          const cx = w / 2;
          const cy = h / 2;
          const rad = Math.sin(t * Math.PI) * (10.5 + tier * 2.1) + 2;

          // Multi-faceted quartz diamond spire
          ctx.fillStyle = t > 0.62 ? '#ddf7ff' : '#35aedb';
          drawPolygon(ctx, cx, cy, rad, 6, Math.PI / 6);
          ctx.fill();

          // Internal bright crystalline facet wedge
          ctx.fillStyle = 'rgba(255, 255, 255, 0.58)';
          ctx.beginPath();
          ctx.moveTo(cx, cy);
          ctx.lineTo(cx - rad * 0.85, cy - rad * 0.48);
          ctx.lineTo(cx + rad * 0.1, cy - rad);
          ctx.closePath();
          ctx.fill();

          // Dark crystalline seam edge
          ctx.strokeStyle = 'rgba(20, 88, 128, 0.48)';
          ctx.lineWidth = 1;
          drawPolygon(ctx, cx, cy, rad, 6, Math.PI / 6);
          ctx.stroke();

          if (tier >= 1 && z >= 4 && z <= 10 + tier) {
            const dist = 12.5 + tier * 2.2;
            ctx.fillStyle = '#b4eeff';
            const shardCount = tier === 2 ? 4 : 2;
            for (let i = 0; i < shardCount; i++) {
              const a = (i * Math.PI * 2) / shardCount;
              drawPolygon(ctx, cx + Math.cos(a) * dist, cy + Math.sin(a) * dist, 3.3, 4);
              ctx.fill();
            }
          }
        },
        { directional: false, ao: 0.22 },
      );
    }

    // ── FORTIFIED CASTLE BASE (heroic detailed citadel keep with slate shingle roofs & iron portcullis) ──
    this.assets['castle_base'] = buildStack(
      'castle_base',
      100,
      100,
      38,
      1.35,
      (ctx, z, _t, w, h) => {
        const cx = w / 2;
        const cy = h / 2;
        const stone = '#a39d90';
        const darkStone = '#666056';
        const slate = '#2d5878';
        const slateLight = '#3c7196';
        const corners: ReadonlyArray<[number, number]> = [
          [-29, -27],
          [29, -27],
          [-29, 27],
          [29, 27],
        ];

        // Battered bedrock & stone plinth
        if (z <= 4) {
          const ex = (4 - z) * 0.9;
          ctx.fillStyle = darkStone;
          drawRoundedRect(ctx, cx - 39 - ex, cy - 37 - ex, 78 + ex * 2, 74 + ex * 2, 7);
          ctx.fill();
          ctx.fillStyle = stone;
          drawRoundedRect(ctx, cx - 36 - ex * 0.5, cy - 34 - ex * 0.5, 72 + ex, 68 + ex, 6);
          ctx.fill();
          // Timber bridge planks leading out west gate
          if (z <= 1) {
            ctx.fillStyle = '#80532d';
            ctx.fillRect(cx - 46, cy - 10, 12, 20);
            ctx.fillStyle = '#4a2e16';
            ctx.fillRect(cx - 44, cy - 10, 1.5, 20);
            ctx.fillRect(cx - 40, cy - 10, 1.5, 20);
          }
        } else if (z <= 19) {
          // Curtain walls with alternating masonry bands
          ctx.fillStyle = z % 3 === 0 ? '#918c80' : stone;
          drawRoundedRect(ctx, cx - 32, cy - 30, 64, 60, 4);
          ctx.fill();
          ctx.strokeStyle = darkStone;
          ctx.lineWidth = 1.2;
          ctx.stroke();

          // Recessed cobblestone courtyard inside curtain walls
          if (z >= 9) {
            ctx.fillStyle = '#756856';
            ctx.fillRect(cx - 21, cy - 19, 42, 38);
            // Tiny courtyard well & supply crates
            if (z <= 11) {
              ctx.fillStyle = '#423f3a';
              ctx.beginPath();
              ctx.arc(cx + 12, cy + 10, 4.5, 0, Math.PI * 2);
              ctx.fill();
              ctx.fillStyle = '#2d7aa3';
              ctx.beginPath();
              ctx.arc(cx + 12, cy + 10, 2.5, 0, Math.PI * 2);
              ctx.fill();
            }
          }

          // West gatehouse tunnel + iron portcullis grate + warm inner torchlight
          if (z <= 14) {
            ctx.fillStyle = '#1f1711';
            ctx.fillRect(cx - 33, cy - 9, 13, 18);
            if (z >= 10 && z <= 13) {
              ctx.fillStyle = '#474c54';
              ctx.fillRect(cx - 32, cy - 7, 2, 14);
            }
            if (z >= 6 && z <= 10) {
              ctx.fillStyle = '#eb9334';
              ctx.fillRect(cx - 24, cy - 5, 3, 10);
            }
          }

          // Arrow slits along north/south walls
          if (z >= 10 && z <= 15) {
            ctx.fillStyle = '#24201b';
            ctx.fillRect(cx - 12, cy - 30.5, 2.5, 4);
            ctx.fillRect(cx + 9.5, cy - 30.5, 2.5, 4);
            ctx.fillRect(cx - 12, cy + 26.5, 2.5, 4);
            ctx.fillRect(cx + 9.5, cy + 26.5, 2.5, 4);
          }

          // Cylindrical bastion corner towers
          for (const [ox, oy] of corners) {
            ctx.fillStyle = z % 3 === 0 ? '#969185' : '#ada79b';
            ctx.beginPath();
            ctx.arc(cx + ox, cy + oy, 11.2, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = darkStone;
            ctx.lineWidth = 1;
            ctx.stroke();
          }
        } else if (z <= 23) {
          // Wall-walk merlons + flaring bastion roof eaves + central keep base
          ctx.fillStyle = '#807a6f';
          ctx.fillRect(cx - 31, cy - 29, 62, 58);
          ctx.fillStyle = '#5c544a';
          ctx.fillRect(cx - 23, cy - 21, 46, 42);

          // Corner turret slate roofs with brass collar ring
          for (const [ox, oy] of corners) {
            const rr = 12.6 - (z - 20) * 1.1;
            ctx.fillStyle = z === 20 ? '#d9ab4c' : z % 2 === 0 ? slateLight : slate;
            ctx.beginPath();
            ctx.arc(cx + ox, cy + oy, rr, 0, Math.PI * 2);
            ctx.fill();
          }

          // Central fortified keep
          ctx.fillStyle = stone;
          drawRoundedRect(ctx, cx - 16, cy - 16, 32, 32, 3);
          ctx.fill();
          // Golden arched window light
          if (z >= 21) {
            ctx.fillStyle = '#f5c662';
            ctx.fillRect(cx - 16.5, cy - 3, 2.5, 6);
            ctx.fillRect(cx - 3, cy + 14, 6, 2.5);
          }
        } else if (z <= 31) {
          // Peaked corner roofs + elevated keep shaft with machicolations
          for (const [ox, oy] of corners) {
            const rr = Math.max(1.5, 9.2 - (z - 23) * 1.05);
            if (rr > 1.8) {
              ctx.fillStyle = z % 2 === 0 ? slateLight : slate;
              ctx.beginPath();
              ctx.arc(cx + ox, cy + oy, rr, 0, Math.PI * 2);
              ctx.fill();
            } else if (z === 30) {
              ctx.fillStyle = '#f0c45d';
              ctx.beginPath();
              ctx.arc(cx + ox, cy + oy, 2, 0, Math.PI * 2);
              ctx.fill();
            }
          }
          ctx.fillStyle = z === 31 ? '#dfb14f' : '#b8b2a4';
          drawRoundedRect(ctx, cx - 15, cy - 15, 30, 30, 3);
          ctx.fill();
          if (z >= 26 && z <= 29) {
            ctx.fillStyle = '#f5ca69';
            ctx.fillRect(cx - 15.5, cy - 2.5, 2.5, 5);
            ctx.fillRect(cx + 13, cy - 2.5, 2.5, 5);
          }
        } else {
          // Shingled central slate hip roof + brass finial ridge
          const rr = Math.max(2, 16.5 - (z - 32) * 2.5);
          ctx.fillStyle = z % 2 === 0 ? slateLight : slate;
          drawRoundedRect(ctx, cx - rr, cy - rr, rr * 2, rr * 2, 2);
          ctx.fill();
          if (z >= 36) {
            ctx.fillStyle = '#f0c45d';
            ctx.fillRect(cx - 2.5, cy - 2.5, 5, 5);
          }
        }
      },
      { grain: 30, ao: 0.42 },
    );

    // ── SPAWN PORTAL ARCH (ancient obsidian/granite monolith arch with glowing magma core) ──
    this.assets['spawn_portal'] = buildStack(
      'spawn_portal',
      74,
      74,
      30,
      1.32,
      (ctx, z, _t, w, h) => {
        const cx = w / 2;
        const cy = h / 2;
        if (z <= 3) {
          ctx.fillStyle = '#38322e';
          drawRoundedRect(ctx, cx - 25, cy - 30, 50, 60, 7);
          ctx.fill();
          ctx.fillStyle = '#524b45';
          drawRoundedRect(ctx, cx - 22, cy - 27, 44, 54, 5);
          ctx.fill();
        } else if (z <= 19) {
          // Carved twin pillars with beveled stone ribs
          const stone = z % 3 === 0 ? '#4d4642' : '#5e5650';
          ctx.fillStyle = stone;
          drawRoundedRect(ctx, cx - 12, cy - 28, 24, 14, 3);
          ctx.fill();
          drawRoundedRect(ctx, cx - 12, cy + 14, 24, 14, 3);
          ctx.fill();

          // Dark rune trim & ember vents
          ctx.fillStyle = '#f97316';
          ctx.fillRect(cx + 8, cy - 22, 3, 4);
          ctx.fillRect(cx + 8, cy + 18, 3, 4);

          // Layered blazing portal core inside the arch
          if (z >= 5 && z <= 18) {
            ctx.fillStyle = z % 2 === 0 ? '#dc2626' : '#ea580c';
            ctx.fillRect(cx - 4, cy - 14, 8, 28);
            ctx.fillStyle = '#fb923c';
            ctx.fillRect(cx - 2.5, cy - 10, 5, 20);
            ctx.fillStyle = '#fef08a';
            ctx.fillRect(cx - 1.2, cy - 6, 2.4, 12);
          }
        } else if (z <= 25) {
          // Heavy carved keystone lintel
          ctx.fillStyle = '#575049';
          drawRoundedRect(ctx, cx - 13, cy - 29, 26, 58, 6);
          ctx.fill();
          ctx.fillStyle = '#736b63';
          drawRoundedRect(ctx, cx - 10, cy - 24, 20, 48, 4);
          ctx.fill();
          ctx.fillStyle = '#f97316';
          ctx.fillRect(cx - 2.5, cy - 17, 5, 34);
        } else {
          // Weathered mossy stepped cap
          const r = Math.max(5, 26 - (z - 25) * 4.5);
          ctx.fillStyle = z >= 28 ? '#5d8a43' : '#6e665c';
          drawRoundedRect(ctx, cx - 10, cy - r, 20, r * 2, 4);
          ctx.fill();
        }
      },
      { grain: 26, ao: 0.42 },
    );

    // ── ENEMY: SWARMER (detailed 6-legged metallic crimson scarab) ──
    this.assets['enemy_swarmer'] = buildStack(
      'enemy_swarmer',
      38,
      38,
      11,
      1.15,
      (ctx, z, _t, w, h) => {
        const cx = w / 2;
        const cy = h / 2;
        if (z <= 2) {
          // 6 articulated chitin legs
          ctx.fillStyle = '#261412';
          for (const ox of [-6, 0, 6]) {
            ctx.fillRect(cx + ox - 1.2, cy - 11, 2.4, 22);
          }
        }
        if (z >= 2 && z <= 8) {
          // Segmented glossy carapace
          ctx.fillStyle = z >= 7 ? '#d94534' : '#9c241b';
          ctx.beginPath();
          ctx.ellipse(cx - 2, cy, 10, 7.2, 0, 0, Math.PI * 2);
          ctx.fill();
          // Thorax head plate forward (+X)
          ctx.fillStyle = '#5c1813';
          ctx.beginPath();
          ctx.arc(cx + 6, cy, 5.2, 0, Math.PI * 2);
          ctx.fill();
          // Twin curved mandibles
          if (z >= 3 && z <= 5) {
            ctx.fillStyle = '#d4b483';
            ctx.fillRect(cx + 10, cy - 4.2, 4, 2);
            ctx.fillRect(cx + 10, cy + 2.2, 4, 2);
            // Glowing amber eyes
            ctx.fillStyle = '#fde047';
            ctx.fillRect(cx + 7.5, cy - 3.2, 2.2, 2);
            ctx.fillRect(cx + 7.5, cy + 1.2, 2.2, 2);
          }
        }
        if (z >= 9) {
          // Metallic bronze dorsal ridge
          ctx.fillStyle = '#f2c155';
          ctx.fillRect(cx - 7, cy - 1.6, 11, 3.2);
        }
      },
      { grain: 6 },
    );

    // ── ENEMY: RAIDER (armored footman with heater shield, pauldrons, spear & plumed sallet helm) ──
    this.assets['enemy_raider'] = buildStack(
      'enemy_raider',
      42,
      42,
      16,
      1.2,
      (ctx, z, _t, w, h) => {
        const cx = w / 2;
        const cy = h / 2;
        if (z <= 3) {
          // Leather boots
          ctx.fillStyle = '#36261d';
          ctx.fillRect(cx - 3.5, cy - 7, 7, 5);
          ctx.fillRect(cx - 3.5, cy + 2, 7, 5);
        } else if (z <= 9) {
          // Flowing crimson cloak (-X)
          ctx.fillStyle = '#8c2820';
          ctx.fillRect(cx - 10, cy - 7.5, 8, 15);
          // Steel chainmail torso & pauldrons
          ctx.fillStyle = '#606c78';
          ctx.beginPath();
          ctx.ellipse(cx, cy, 7.2, 8.2, 0, 0, Math.PI * 2);
          ctx.fill();
          if (z >= 7) {
            ctx.fillStyle = '#96a2ad';
            ctx.beginPath();
            ctx.arc(cx, cy - 7.8, 4, 0, Math.PI * 2);
            ctx.arc(cx, cy + 7.8, 4, 0, Math.PI * 2);
            ctx.fill();
          }
          // Heater shield with brass boss forward (+X)
          ctx.fillStyle = '#2e2924';
          ctx.fillRect(cx + 5.5, cy - 8, 4, 16);
          ctx.fillStyle = '#d18a32';
          ctx.fillRect(cx + 6.5, cy - 6.5, 2.5, 13);
          // Steel spear extending along right flank
          ctx.fillStyle = '#4f3722';
          ctx.fillRect(cx - 4, cy + 8.5, 18, 2);
          ctx.fillStyle = '#dce6f0';
          ctx.fillRect(cx + 13, cy + 7.8, 4.5, 3.4);
        } else if (z <= 13) {
          // Pointed steel helmet
          ctx.fillStyle = z === 13 ? '#b8c4cf' : '#85929e';
          ctx.beginPath();
          ctx.arc(cx, cy, 6.2, 0, Math.PI * 2);
          ctx.fill();
          // Face slit visor
          if (z === 11) {
            ctx.fillStyle = '#1f2326';
            ctx.fillRect(cx + 3.5, cy - 4, 2.5, 8);
          }
        } else {
          // Sweeping crimson plume crest
          ctx.fillStyle = '#db3d2e';
          ctx.fillRect(cx - 9, cy - 2, 11, 4);
        }
      },
      { grain: 8 },
    );

    // ── ENEMY: IRON TANK (heavy riveted siege crawler with roller treads & exhaust stacks) ──
    this.assets['enemy_tank'] = buildStack(
      'enemy_tank',
      54,
      54,
      19,
      1.3,
      (ctx, z, _t, w, h) => {
        const cx = w / 2;
        const cy = h / 2;
        if (z <= 4) {
          // Heavy multi-cleat steel tracks
          ctx.fillStyle = '#24272b';
          drawRoundedRect(ctx, cx - 18, cy - 15.5, 36, 8, 2.5);
          ctx.fill();
          drawRoundedRect(ctx, cx - 18, cy + 7.5, 36, 8, 2.5);
          ctx.fill();
          ctx.fillStyle = '#474c54';
          for (let tx = -15; tx <= 15; tx += 6) {
            ctx.fillRect(cx + tx, cy - 15.5, 2, 8);
            ctx.fillRect(cx + tx, cy + 7.5, 2, 8);
          }
        } else if (z <= 12) {
          // Sloped armored riveted hull
          ctx.fillStyle = z === 12 ? '#7b8794' : '#4e5863';
          drawRoundedRect(ctx, cx - 17, cy - 13, 34, 26, 4.5);
          ctx.fill();
          ctx.strokeStyle = '#2b3036';
          ctx.lineWidth = 1.2;
          ctx.stroke();

          // Armored brass ramming glacis prow (+X)
          ctx.fillStyle = '#c4923a';
          ctx.fillRect(cx + 13, cy - 10.5, 5, 21);
          // Glowing amber driver slit
          if (z === 9 || z === 10) {
            ctx.fillStyle = '#fb923c';
            ctx.fillRect(cx + 14.5, cy - 5.5, 3, 11);
          }
          // Twin rear exhaust stacks (-X)
          ctx.fillStyle = '#30343a';
          ctx.beginPath();
          ctx.arc(cx - 17, cy - 8, 3, 0, Math.PI * 2);
          ctx.arc(cx - 17, cy + 8, 3, 0, Math.PI * 2);
          ctx.fill();
        } else {
          // Cast-iron rotating turret dome + heavy barrel
          ctx.fillStyle = z >= 17 ? '#a3b0bd' : '#3a424a';
          ctx.beginPath();
          ctx.arc(cx - 2, cy, 9.5 - (z - 13) * 0.4, 0, Math.PI * 2);
          ctx.fill();
          if (z >= 14 && z <= 16) {
            ctx.fillStyle = '#23272b';
            ctx.fillRect(cx + 4, cy - 2.6, 15, 5.2);
            ctx.fillStyle = '#c4923a';
            ctx.fillRect(cx + 16, cy - 3.2, 2.5, 6.4);
          }
        }
      },
      { grain: 20 },
    );

    // ── ENEMY: BOSS DREADNOUGHT (colossal horned iron golem with magma core & spiked pauldrons) ──
    this.assets['enemy_boss'] = buildStack(
      'enemy_boss',
      76,
      76,
      30,
      1.35,
      (ctx, z, _t, w, h) => {
        const cx = w / 2;
        const cy = h / 2;
        if (z <= 5) {
          // Armored iron greaves
          ctx.fillStyle = '#281e29';
          drawRoundedRect(ctx, cx - 10, cy - 17, 16, 11, 4);
          ctx.fill();
          drawRoundedRect(ctx, cx - 10, cy + 6, 16, 11, 4);
          ctx.fill();
        } else if (z <= 19) {
          // Massive segmented iron cuirass
          ctx.fillStyle = z % 3 === 0 ? '#572840' : '#39303d';
          drawRoundedRect(ctx, cx - 17, cy - 22, 34, 44, 10);
          ctx.fill();
          ctx.strokeStyle = '#1f1924';
          ctx.lineWidth = 1.4;
          ctx.stroke();

          // Glowing molten furnace core visible between chest ribs
          if (z >= 9 && z <= 16) {
            ctx.fillStyle = '#ea580c';
            ctx.beginPath();
            ctx.arc(cx + 13, cy, 7.2, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#fde047';
            ctx.beginPath();
            ctx.arc(cx + 14.5, cy, 3.8, 0, Math.PI * 2);
            ctx.fill();
          }

          // Twin massive brass-trimmed spiked pauldrons
          if (z >= 13) {
            ctx.fillStyle = '#d9a441';
            ctx.beginPath();
            ctx.arc(cx - 1, cy - 22, 9.5, 0, Math.PI * 2);
            ctx.arc(cx - 1, cy + 22, 9.5, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#524257';
            ctx.beginPath();
            ctx.arc(cx - 1, cy - 22, 6.2, 0, Math.PI * 2);
            ctx.arc(cx - 1, cy + 22, 6.2, 0, Math.PI * 2);
            ctx.fill();
          }
          // Heavy gauntleted fists forward
          if (z >= 9 && z <= 14) {
            ctx.fillStyle = '#4c4252';
            ctx.beginPath();
            ctx.arc(cx + 14, cy - 20, 7, 0, Math.PI * 2);
            ctx.arc(cx + 14, cy + 20, 7, 0, Math.PI * 2);
            ctx.fill();
          }
        } else if (z <= 26) {
          // Horned dread helm
          ctx.fillStyle = '#45384d';
          ctx.beginPath();
          ctx.arc(cx + 2, cy, 12.2, 0, Math.PI * 2);
          ctx.fill();
          if (z >= 22 && z <= 23) {
            ctx.fillStyle = '#fde047';
            ctx.fillRect(cx + 10.5, cy - 6, 3.5, 3.2);
            ctx.fillRect(cx + 10.5, cy + 2.8, 3.5, 3.2);
          }
          // Curved ridged ivory horns
          const ht = (z - 19) / 7;
          ctx.fillStyle = ht > 0.7 ? '#3d3028' : '#e6d5af';
          ctx.beginPath();
          ctx.arc(cx + 6 + ht * 8, cy - 13 - ht * 11, 3.8 * (1 - ht * 0.45), 0, Math.PI * 2);
          ctx.arc(cx + 6 + ht * 8, cy + 13 + ht * 11, 3.8 * (1 - ht * 0.45), 0, Math.PI * 2);
          ctx.fill();
        } else {
          // Golden crown spikes
          ctx.fillStyle = '#f2c155';
          drawOctagon(ctx, cx + 2, cy, Math.max(2, 10.5 - (z - 26) * 2.5));
          ctx.fill();
        }
      },
      { grain: 26, ao: 0.4 },
    );

    // ── SCENERY: REALISTIC CONIFER PINES (tightly layered serrated needle boughs + bark trunk) ──
    const makePine = (name: string, darkHex: string, midHex: string, tipHex: string, hSlices: number) =>
      buildStack(
        name,
        54,
        54,
        hSlices,
        1.32,
        (ctx, z, t, w, h) => {
          const cx = w / 2;
          const cy = h / 2;
          if (z <= 5) {
            // Textured flared bark trunk + needle litter ring
            if (z === 0) {
              ctx.fillStyle = 'rgba(62, 52, 32, 0.35)';
              ctx.beginPath();
              ctx.arc(cx, cy, 12, 0, Math.PI * 2);
              ctx.fill();
            }
            ctx.fillStyle = z % 2 === 0 ? '#5c3c24' : '#4a301c';
            ctx.beginPath();
            ctx.arc(cx, cy, 5.5 - z * 0.3, 0, Math.PI * 2);
            ctx.fill();
          } else {
            const bt = (z - 5) / Math.max(1, hSlices - 6);
            // Natural tiered alpine pine silhouette (wavy bough shelves tapering to a crisp crown)
            const shelf = Math.sin(bt * Math.PI * 5.2) * 2.2;
            const r = Math.max(2.2, (1 - bt * 0.88) * 19.5 + shelf);
            const col = bt > 0.72 ? tipHex : bt > 0.32 ? midHex : darkHex;
            ctx.fillStyle = adjustHexBrightness(col, 0.9 + (z % 3) * 0.06);
            ctx.beginPath();
            const spikes = 11;
            for (let i = 0; i < spikes * 2; i++) {
              const a = (i * Math.PI) / spikes + z * 0.38;
              const pr = r * (i % 2 === 0 ? 1.04 : 0.68);
              const px = cx + Math.cos(a) * pr;
              const py = cy + Math.sin(a) * pr;
              if (i === 0) ctx.moveTo(px, py);
              else ctx.lineTo(px, py);
            }
            ctx.closePath();
            ctx.fill();
            // Inner dark bough occlusion core
            if (t < 0.85) {
              ctx.fillStyle = 'rgba(18, 42, 22, 0.25)';
              ctx.beginPath();
              ctx.arc(cx, cy, r * 0.45, 0, Math.PI * 2);
              ctx.fill();
            }
          }
        },
        { grain: 14, ao: 0.42 },
      );

    this.assets['pineA'] = makePine('pineA', '#1e4a2b', '#2f6b3c', '#589e52', 28);
    this.assets['pineB'] = makePine('pineB', '#1b4030', '#2b5e46', '#4a8c62', 25);

    // ── SCENERY: REALISTIC BROAD OAK (buttress roots, multi-lobe sunlit leaf canopy) ──
    this.assets['oak'] = buildStack(
      'oak',
      60,
      60,
      26,
      1.3,
      (ctx, z, _t, w, h) => {
        const cx = w / 2;
        const cy = h / 2;
        if (z <= 7) {
          // Buttress roots flaring into ground
          ctx.fillStyle = z % 2 === 0 ? '#634128' : '#52341f';
          if (z <= 2) {
            const rf = 10 - z * 1.5;
            for (let i = 0; i < 4; i++) {
              const a = (i * Math.PI) / 2 + 0.4;
              ctx.beginPath();
              ctx.ellipse(cx + Math.cos(a) * 4, cy + Math.sin(a) * 4, rf * 0.85, 3.6, a, 0, Math.PI * 2);
              ctx.fill();
            }
          }
          ctx.beginPath();
          ctx.arc(cx, cy, 6.2 - z * 0.22, 0, Math.PI * 2);
          ctx.fill();
        } else {
          const ct = (z - 7) / 18;
          const r = Math.sin(ct * Math.PI) * 16.5 + 4;
          const col = ct > 0.7 ? '#84b846' : ct > 0.35 ? '#4c8539' : '#316128';
          ctx.fillStyle = adjustHexBrightness(col, 0.94 + (z % 2) * 0.08);
          ctx.beginPath();
          ctx.arc(cx, cy, r * 0.88, 0, Math.PI * 2);
          ctx.arc(cx - r * 0.5, cy - r * 0.26, r * 0.66, 0, Math.PI * 2);
          ctx.arc(cx + r * 0.48, cy + r * 0.22, r * 0.62, 0, Math.PI * 2);
          ctx.arc(cx + r * 0.22, cy - r * 0.46, r * 0.58, 0, Math.PI * 2);
          ctx.arc(cx - r * 0.28, cy + r * 0.44, r * 0.56, 0, Math.PI * 2);
          ctx.fill();
          if (ct > 0.78) {
            ctx.fillStyle = '#aed66b';
            ctx.beginPath();
            ctx.arc(cx - 3.5, cy - 3.5, r * 0.48, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      },
      { grain: 18, ao: 0.42 },
    );

    // ── SCENERY: STRATIFIED LIMESTONE BOULDER (craggy rock planes, moss ledges, scree stones) ──
    this.assets['boulder'] = buildStack(
      'boulder',
      58,
      58,
      19,
      1.3,
      (ctx, z, t, w, h) => {
        const cx = w / 2;
        const cy = h / 2;
        if (z <= 1) {
          // Small scree pebbles around boulder skirt
          ctx.fillStyle = '#69645b';
          ctx.beginPath();
          ctx.arc(cx + 21, cy + 12, 3.2, 0, Math.PI * 2);
          ctx.arc(cx - 20, cy + 14, 2.8, 0, Math.PI * 2);
          ctx.arc(cx - 17, cy - 15, 2.4, 0, Math.PI * 2);
          ctx.fill();
        }
        const r = (1 - t * 0.42) * 23;
        const stepOffset = Math.floor(z / 4) * 1.1;
        ctx.fillStyle = t > 0.8 ? '#6d9449' : t > 0.55 ? '#9e988d' : t > 0.25 ? '#807b72' : '#5e5a53';
        ctx.beginPath();
        const pts = 9;
        for (let i = 0; i < pts; i++) {
          const a = (i * Math.PI * 2) / pts + stepOffset * 0.08;
          const crag = 0.8 + hash2(i + 2, Math.floor(z / 3)) * 0.34;
          const px = cx + Math.cos(a) * r * crag;
          const py = cy + Math.sin(a) * r * crag;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();
        // Rock fracture seam line
        if (z >= 4 && z <= 12) {
          ctx.strokeStyle = 'rgba(38, 36, 32, 0.38)';
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(cx - r * 0.5, cy - 2);
          ctx.lineTo(cx + r * 0.4, cy + 5);
          ctx.stroke();
        }
      },
      { grain: 26, ao: 0.4 },
    );

    // ── SCENERY: WROUGHT-IRON LANTERN POST ──
    this.assets['lantern'] = buildStack(
      'lantern',
      28,
      28,
      18,
      1.15,
      (ctx, z, _t, w, h) => {
        const cx = w / 2;
        const cy = h / 2;
        if (z <= 2) {
          ctx.fillStyle = '#69635a';
          ctx.beginPath();
          ctx.arc(cx, cy, 5.2 - z * 0.8, 0, Math.PI * 2);
          ctx.fill();
        } else if (z <= 11) {
          ctx.fillStyle = '#382f27';
          ctx.beginPath();
          ctx.arc(cx, cy, 2.5, 0, Math.PI * 2);
          ctx.fill();
        } else if (z <= 15) {
          ctx.fillStyle = '#f59e0b';
          ctx.beginPath();
          ctx.arc(cx, cy, 4.4, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#fef3c7';
          ctx.beginPath();
          ctx.arc(cx, cy, 2.8, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillStyle = '#292522';
          drawOctagon(ctx, cx, cy, 5.6 - (z - 16) * 1.8);
          ctx.fill();
        }
      },
      { directional: false, ao: 0.25 },
    );

    // ── SCENERY: RIVERBANK REEDS & CATTAILS ──
    this.assets['reeds'] = buildStack(
      'reeds',
      34,
      34,
      12,
      1.2,
      (ctx, z, t, w, h) => {
        const cx = w / 2;
        const cy = h / 2;
        const sway = t * 2.2;
        const stalks = [
          [-6, -2, true],
          [5, 3, true],
          [1, -7, false],
          [-2, 6, false],
        ] as const;
        for (const [ox, oy, head] of stalks) {
          const sx = cx + ox + sway * (ox > 0 ? 0.6 : 1);
          const sy = cy + oy;
          ctx.fillStyle = head && z >= 8 ? '#613c21' : t > 0.5 ? '#5b9647' : '#3d6e30';
          ctx.beginPath();
          ctx.arc(sx, sy, head && z >= 8 ? 2.4 : 1.5, 0, Math.PI * 2);
          ctx.fill();
        }
      },
      { directional: true, ao: 0.3 },
    );

    // ── SCENERY: WOODEN STUMP (bark ridges + concentric growth rings + split crack) ──
    this.assets['stump'] = buildStack(
      'stump',
      34,
      34,
      8,
      1.25,
      (ctx, z, _t, w, h) => {
        const cx = w / 2;
        const cy = h / 2;
        if (z < 7) {
          ctx.fillStyle = z % 2 === 0 ? '#5e3d24' : '#4a2f1c';
          drawPolygon(ctx, cx, cy, 9.2 - z * 0.42, 9);
          ctx.fill();
        } else {
          ctx.fillStyle = '#cfa97a';
          ctx.beginPath();
          ctx.arc(cx, cy, 6.8, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#997142';
          ctx.lineWidth = 0.9;
          ctx.beginPath();
          ctx.arc(cx, cy, 4.4, 0, Math.PI * 2);
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(cx, cy, 2.2, 0, Math.PI * 2);
          ctx.stroke();
          ctx.strokeStyle = 'rgba(70, 44, 20, 0.5)';
          ctx.beginPath();
          ctx.moveTo(cx, cy);
          ctx.lineTo(cx + 5, cy + 2.5);
          ctx.stroke();
        }
      },
      { grain: 10, ao: 0.38 },
    );
  }
}
