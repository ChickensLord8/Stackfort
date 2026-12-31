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
  aoStrength = 0.32,
): void {
  ctx.save();
  ctx.globalCompositeOperation = 'source-atop';

  // Vertical ambient occlusion (grounded dark base transitioning cleanly to vibrant sunlit upper tiers)
  const darkness = (1 - t) * aoStrength;
  if (darkness > 0.01) {
    ctx.fillStyle = `rgba(18, 22, 32, ${darkness.toFixed(3)})`;
    ctx.fillRect(0, 0, w, h);
  }

  // Sun-kissed top-slice rim highlight for punchy toy-crafted clarity
  const highlight = Math.max(0, (t - 0.44) * 0.36);
  if (highlight > 0.01) {
    ctx.fillStyle = `rgba(255, 248, 220, ${highlight.toFixed(3)})`;
    ctx.fillRect(0, 0, w, h);
  }

  // Directional sun gradient (warm golden key light top-left, crisp cool slate shade bottom-right)
  if (directional) {
    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, `rgba(255, 249, 222, ${(0.22 + t * 0.12).toFixed(3)})`);
    grad.addColorStop(0.46, 'rgba(255, 255, 255, 0)');
    grad.addColorStop(1, `rgba(16, 24, 40, ${(0.24 + (1 - t) * 0.1).toFixed(3)})`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
  }

  ctx.restore();
}

/** Strokes a subtle crisp contour around the current path to sharpen silhouette readability */
function strokeContour(
  ctx: CanvasRenderingContext2D,
  color = 'rgba(24, 18, 14, 0.58)',
  lineWidth = 1.4,
): void {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = lineWidth;
  ctx.lineJoin = 'round';
  ctx.stroke();
  ctx.restore();
}

/** Draws a crisp star / diamond shape for crests, shards, and ornaments */
function drawStar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  outerR: number,
  innerR: number,
  points = 4,
  rotOffset = 0,
): void {
  ctx.beginPath();
  for (let i = 0; i < points * 2; i++) {
    const a = rotOffset + (i * Math.PI) / points;
    const r = i % 2 === 0 ? outerR : innerR;
    const px = cx + Math.cos(a) * r;
    const py = cy + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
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
    // ── ARCHER TOWER (warm sandstone, cedar timber, royal crimson & gilded gold ballista) ──
    for (let tier = 0; tier < 3; tier++) {
      const baseSlices = 20 + tier * 5;
      const spacing = 1.34;
      this.assets[`tower_archer_base_${tier}`] = buildStack(
        `tower_archer_base_${tier}`,
        66,
        66,
        baseSlices,
        spacing,
        (ctx, z, t, w, h) => {
          const cx = w / 2;
          const cy = h / 2;
          const stoneLight = tier === 2 ? '#e4dccb' : tier === 1 ? '#d5cbb5' : '#c9bda4';
          const stoneMid = tier === 2 ? '#c4baa4' : '#afa38c';
          const stoneDark = '#4a4136';
          const timber = tier === 0 ? '#9c5f30' : '#73401f';
          const crimson = tier === 2 ? '#d9352b' : '#bf362c';
          const crimsonHi = '#ef5548';
          const gold = '#f5c249';
          const trim = tier === 2 ? gold : tier === 1 ? '#cf8b3c' : crimson;

          // Grounded mossy sandstone plinth skirt
          if (z <= 3) {
            ctx.fillStyle = stoneDark;
            drawRoundedRect(ctx, cx - 25.5, cy - 25.5, 51, 51, 7.5);
            ctx.fill();
            ctx.fillStyle = stoneLight;
            drawRoundedRect(ctx, cx - 23.5, cy - 23.5, 47, 47, 6.5);
            ctx.fill();
            strokeContour(ctx, 'rgba(32, 24, 16, 0.55)', 1.2);
            if (z <= 1) {
              // Charming corner moss tufts & warm front doorstep flagstone
              ctx.fillStyle = '#5c943e';
              ctx.beginPath();
              ctx.arc(cx - 21.5, cy + 16.5, 4.8, 0, Math.PI * 2);
              ctx.arc(cx + 19, cy + 19, 4.2, 0, Math.PI * 2);
              ctx.arc(cx - 20, cy - 18.5, 3.6, 0, Math.PI * 2);
              ctx.fill();
              ctx.fillStyle = '#87bf54';
              ctx.beginPath();
              ctx.arc(cx - 22.2, cy + 15.6, 2.2, 0, Math.PI * 2);
              ctx.fill();
              // Threshold stone slab at south front
              ctx.fillStyle = '#dcd4c2';
              drawRoundedRect(ctx, cx - 7, cy + 21, 14, 6.5, 2);
              ctx.fill();
              strokeContour(ctx, 'rgba(40, 32, 24, 0.45)', 0.9);
            }
            // Sloped heavy corner buttresses on T1 & T2
            if (tier >= 1) {
              const b = (tier === 2 ? 10 : 8.5) + (3 - z) * 1.1;
              ctx.fillStyle = tier === 2 ? '#8f8470' : '#786e5e';
              for (const [bx, by] of [
                [cx - 26.5, cy - 26.5],
                [cx + 26.5 - b, cy - 26.5],
                [cx - 26.5, cy + 26.5 - b],
                [cx + 26.5 - b, cy + 26.5 - b],
              ]) {
                drawRoundedRect(ctx, bx, by, b, b, 2.2);
                ctx.fill();
                strokeContour(ctx, 'rgba(30, 22, 14, 0.45)', 0.9);
              }
            }
          } else if (z < baseSlices - 5) {
            // Tapered masonry shaft with alternating ashlar courses
            const shaftT = (z - 3) / Math.max(1, baseSlices - 8);
            const r = (tier === 2 ? 20 : 18.5) - shaftT * 1.9;
            const courseCol = z % 3 === 0 ? stoneMid : stoneLight;

            ctx.fillStyle = tier === 0 && z > baseSlices - 11 ? timber : courseCol;
            drawOctagon(ctx, cx, cy, r);
            ctx.fill();
            strokeContour(ctx, 'rgba(36, 28, 20, 0.55)', 1.2);

            if (z % 2 === 0 && !(tier === 0 && z > baseSlices - 11)) {
              strokeStoneJoints(ctx, cx, cy, r, z);
            }

            // Tier 0 timber cross-bracing iron nails
            if (tier === 0 && z === baseSlices - 10) {
              ctx.fillStyle = '#4a301c';
              drawOctagon(ctx, cx, cy, r + 1.2);
              ctx.fill();
            }

            // Recessed arrow slits (warm glowing torchlight inside on T2!)
            if (z >= Math.floor(baseSlices * 0.34) && z <= Math.floor(baseSlices * 0.58)) {
              ctx.fillStyle = tier === 2 ? '#ffbe4a' : '#241c14';
              ctx.fillRect(cx - 1.8, cy - r - 0.5, 3.6, 4.2);
              ctx.fillRect(cx - 1.8, cy + r - 3.7, 3.6, 4.2);
              ctx.fillRect(cx - r - 0.5, cy - 1.8, 4.2, 3.6);
              ctx.fillRect(cx + r - 3.7, cy - 1.8, 4.2, 3.6);
              if (tier === 2) {
                ctx.fillStyle = '#fff3b0';
                ctx.fillRect(cx - 1, cy + r - 2.6, 2, 2.2);
                ctx.fillRect(cx + r - 2.6, cy - 1, 2.2, 2);
              }
            }

            // Mounted royal crimson & gold shield bosses on T1+ faces
            if (tier >= 1 && z >= Math.floor(baseSlices * 0.42) && z <= Math.floor(baseSlices * 0.56)) {
              ctx.fillStyle = crimson;
              for (const [sx, sy] of [
                [cx, cy + r + 1.2],
                [cx, cy - r - 1.2],
                [cx + r + 1.2, cy],
                [cx - r - 1.2, cy],
              ]) {
                ctx.beginPath();
                ctx.arc(sx, sy, tier === 2 ? 3.8 : 3, 0, Math.PI * 2);
                ctx.fill();
                ctx.fillStyle = gold;
                ctx.beginPath();
                ctx.arc(sx, sy, tier === 2 ? 1.8 : 1.3, 0, Math.PI * 2);
                ctx.fill();
                ctx.fillStyle = crimson;
              }
            }

            // Chamfered corner ribs (dark cedar on T0/T1, gleaming gold on T2)
            ctx.fillStyle = tier === 2 ? gold : '#5c381c';
            const off = r * 0.7;
            for (const [rx, ry] of [
              [-off, -off],
              [off, -off],
              [-off, off],
              [off, off],
            ]) {
              ctx.fillRect(cx + rx - 2.5, cy + ry - 2.5, 5, 5);
            }

            // Ornamental crimson/gold stringcourse belts
            if (z === Math.floor(baseSlices * 0.62) || (tier === 2 && z === Math.floor(baseSlices * 0.28))) {
              ctx.fillStyle = trim;
              drawOctagon(ctx, cx, cy, r + 2.2);
              ctx.fill();
              strokeContour(ctx, 'rgba(34, 22, 12, 0.5)', 1);
            }

            // T2 soaring corner mini-turret bases peeking out before the parapet
            if (tier === 2 && z >= baseSlices - 12) {
              for (const [tx, ty] of [
                [-19.5, -19.5],
                [19.5, -19.5],
                [-19.5, 19.5],
                [19.5, 19.5],
              ]) {
                ctx.fillStyle = z % 2 === 0 ? '#dbd2c0' : '#c8beaa';
                ctx.beginPath();
                ctx.arc(cx + tx, cy + ty, 6.2, 0, Math.PI * 2);
                ctx.fill();
                strokeContour(ctx, 'rgba(34, 24, 16, 0.45)', 0.9);
              }
            }
          } else if (z < baseSlices - 3) {
            // Overhanging cedar machicolation corbels + T2 corner turret gilded collars
            const flare = 19.5 + (z - (baseSlices - 5)) * 2.1;
            ctx.fillStyle = tier === 2 ? '#6e3d1e' : '#5e381d';
            drawRoundedRect(ctx, cx - flare, cy - flare, flare * 2, flare * 2, 5);
            ctx.fill();
            strokeContour(ctx, 'rgba(28, 18, 10, 0.55)', 1.1);
            ctx.fillStyle = '#3b2311';
            for (let k = -1; k <= 1; k++) {
              ctx.fillRect(cx + k * 10 - 2.2, cy + flare - 3.2, 4.4, 3.2);
              ctx.fillRect(cx + k * 10 - 2.2, cy - flare, 4.4, 3.2);
            }
            if (tier === 2) {
              // Crimson-and-gold conical eaves base on 4 mini-turrets
              for (const [tx, ty] of [
                [-21, -21],
                [21, -21],
                [-21, 21],
                [21, 21],
              ]) {
                ctx.fillStyle = z === baseSlices - 5 ? gold : crimson;
                ctx.beginPath();
                ctx.arc(cx + tx, cy + ty, 7.2 - (z - (baseSlices - 5)) * 0.5, 0, Math.PI * 2);
                ctx.fill();
                strokeContour(ctx, 'rgba(40, 14, 10, 0.5)', 0.9);
              }
            }
          } else if (z === baseSlices - 3) {
            // Parapet deck rim + rich cedar wood plank floor + royal crimson rug ring on T2
            ctx.fillStyle = trim;
            drawRoundedRect(ctx, cx - 22.5, cy - 22.5, 45, 45, 6);
            ctx.fill();
            strokeContour(ctx, 'rgba(38, 22, 12, 0.55)', 1.1);
            ctx.fillStyle = '#b58450';
            drawRoundedRect(ctx, cx - 18.5, cy - 18.5, 37, 37, 4);
            ctx.fill();
            ctx.strokeStyle = 'rgba(64, 40, 18, 0.5)';
            ctx.lineWidth = 1;
            for (let p = -12; p <= 12; p += 6) {
              ctx.beginPath();
              ctx.moveTo(cx - 17, cy + p);
              ctx.lineTo(cx + 17, cy + p);
              ctx.stroke();
            }
            if (tier === 2) {
              ctx.fillStyle = crimson;
              ctx.beginPath();
              ctx.arc(cx, cy, 13.5, 0, Math.PI * 2);
              ctx.fill();
              ctx.strokeStyle = gold;
              ctx.lineWidth = 1.6;
              ctx.stroke();
            }
            // Feathered arrow quiver barrel(s) on deck
            const barrels: ReadonlyArray<[number, number]> =
              tier === 0
                ? [[-12.5, -11.5]]
                : [
                    [-12.5, -11.5],
                    [12.5, 11.5],
                  ];
            for (const [bx, by] of barrels) {
              ctx.fillStyle = '#633818';
              ctx.beginPath();
              ctx.arc(cx + bx, cy + by, 4, 0, Math.PI * 2);
              ctx.fill();
              ctx.fillStyle = '#fef3c7';
              ctx.fillRect(cx + bx - 1.5, cy + by - 1.5, 3, 3);
              ctx.fillStyle = crimsonHi;
              ctx.fillRect(cx + bx - 0.5, cy + by - 2.5, 2, 2);
            }
          } else {
            // Bold battlements (vivid crimson merlons with crisp ivory/gold caps)
            const merlon = 8.4;
            const capCol = t > 0.96 && tier === 2 ? gold : crimsonHi;
            const bodyCol = tier === 2 ? crimson : tier === 1 ? '#c43a2e' : '#b83c2e';
            ctx.fillStyle = t > 0.95 ? capCol : bodyCol;
            for (const [mx, my] of [
              [cx - 22.5, cy - 22.5],
              [cx + 22.5 - merlon, cy - 22.5],
              [cx - 22.5, cy + 22.5 - merlon],
              [cx + 22.5 - merlon, cy + 22.5 - merlon],
            ]) {
              drawRoundedRect(ctx, mx, my, merlon, merlon, 1.5);
              ctx.fill();
              strokeContour(ctx, 'rgba(38, 16, 12, 0.5)', 0.9);
            }
            // Tier 2 pointed corner turret finials
            if (tier === 2) {
              for (const [tx, ty] of [
                [-21, -21],
                [21, -21],
                [-21, 21],
                [21, 21],
              ]) {
                ctx.fillStyle = t > 0.96 ? '#fff099' : crimsonHi;
                ctx.beginPath();
                ctx.arc(cx + tx, cy + ty, t > 0.96 ? 3 : 5.2, 0, Math.PI * 2);
                ctx.fill();
              }
            }
            // Brass & iron swivel mounting ring
            ctx.fillStyle = '#3f3830';
            ctx.beginPath();
            ctx.arc(cx, cy, 11.2, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = t > 0.96 ? gold : '#8d8170';
            ctx.beginPath();
            ctx.arc(cx, cy, 8, 0, Math.PI * 2);
            ctx.fill();
          }
        },
        { grain: 16, ao: 0.34 },
      );

      this.assets[`tower_archer_turret_${tier}`] = buildStack(
        `tower_archer_turret_${tier}`,
        66,
        66,
        8 + tier * 1,
        1.2,
        (ctx, z, _t, w, h) => {
          const cx = w / 2;
          const cy = h / 2;
          const bowMat = tier === 2 ? '#ffd052' : tier === 1 ? '#e2ecf5' : '#de9c50';
          const bowRim = tier === 2 ? '#8c5208' : tier === 1 ? '#2f4359' : '#4a2910';
          const stock = tier === 2 ? '#c42e25' : tier === 1 ? '#7d4420' : '#73421f';

          // Low sleek iron swivel ring + rear crank handle
          if (z <= 2) {
            ctx.fillStyle = '#2d2823';
            ctx.beginPath();
            ctx.arc(cx - 1, cy, 9.2 + tier * 1.1, 0, Math.PI * 2);
            ctx.fill();
            strokeContour(ctx, 'rgba(18, 14, 10, 0.55)', 1);
            ctx.fillStyle = tier === 2 ? '#f5c249' : '#9c8e7c';
            ctx.fillRect(cx - 14, cy - 2.4, 6, 4.8);
          }

          if (tier === 2) {
            // Side-mounted compact gilded quiver drums
            if (z >= 1 && z <= 4) {
              ctx.fillStyle = '#9e231b';
              ctx.beginPath();
              ctx.arc(cx - 5, cy - 12.5, 3.8, 0, Math.PI * 2);
              ctx.arc(cx - 5, cy + 12.5, 3.8, 0, Math.PI * 2);
              ctx.fill();
              strokeContour(ctx, 'rgba(30, 10, 8, 0.5)', 0.9);
              ctx.fillStyle = '#fde047';
              ctx.beginPath();
              ctx.arc(cx - 5, cy - 12.5, 1.8, 0, Math.PI * 2);
              ctx.arc(cx - 5, cy + 12.5, 1.8, 0, Math.PI * 2);
              ctx.fill();
            }

            // Twin sleek royal-crimson repeating ballista rails
            if (z >= 2 && z <= 5) {
              ctx.fillStyle = stock;
              drawRoundedRect(ctx, cx - 10, cy - 9.8, 30, 5.8, 2);
              ctx.fill();
              strokeContour(ctx, 'rgba(38, 12, 10, 0.55)', 0.9);
              drawRoundedRect(ctx, cx - 10, cy + 4, 30, 5.8, 2);
              ctx.fill();
              strokeContour(ctx, 'rgba(38, 12, 10, 0.55)', 0.9);
              // Gold rail trim
              ctx.fillStyle = '#f5c249';
              ctx.fillRect(cx - 8, cy - 4.4, 6, 8.8);
            }

            // Sweeping laminated golden double bow limbs (distinct flat arched weapon!)
            if (z >= 2 && z <= 5) {
              ctx.strokeStyle = bowRim;
              ctx.lineWidth = 7;
              ctx.lineCap = 'round';
              ctx.beginPath();
              ctx.moveTo(cx + 6, cy - 23.5);
              ctx.quadraticCurveTo(cx + 21, cy, cx + 6, cy + 23.5);
              ctx.stroke();
              ctx.strokeStyle = bowMat;
              ctx.lineWidth = 4.2;
              ctx.stroke();
              // Glowing ivory wing-tip nocks
              ctx.fillStyle = '#fff5bd';
              ctx.beginPath();
              ctx.arc(cx + 6, cy - 23.5, 2.7, 0, Math.PI * 2);
              ctx.arc(cx + 6, cy + 23.5, 2.7, 0, Math.PI * 2);
              ctx.fill();
            }

            // Razor-thin bowstring ONLY on the bolt plane (no vertical wall!)
            if (z === 4) {
              ctx.strokeStyle = '#fff8e1';
              ctx.lineWidth = 1.6;
              ctx.beginPath();
              ctx.moveTo(cx + 6, cy - 22.5);
              ctx.lineTo(cx - 2, cy);
              ctx.lineTo(cx + 6, cy + 22.5);
              ctx.stroke();
            }

            // Twin loaded heavy gilded bolts extending sharply forward
            if (z >= 4 && z <= 5) {
              ctx.fillStyle = '#f5d27a';
              ctx.fillRect(cx + 1, cy - 8, 24, 2.2);
              ctx.fillRect(cx + 1, cy + 5.8, 24, 2.2);
              ctx.fillStyle = '#f8fafc';
              ctx.beginPath();
              ctx.moveTo(cx + 31, cy - 6.9);
              ctx.lineTo(cx + 23, cy - 10.6);
              ctx.lineTo(cx + 23, cy - 3.2);
              ctx.closePath();
              ctx.fill();
              ctx.beginPath();
              ctx.moveTo(cx + 31, cy + 6.9);
              ctx.lineTo(cx + 23, cy + 3.2);
              ctx.lineTo(cx + 23, cy + 10.6);
              ctx.closePath();
              ctx.fill();
              ctx.fillStyle = '#ef4444';
              ctx.fillRect(cx - 2, cy - 9.3, 4.4, 4.8);
              ctx.fillRect(cx - 2, cy + 4.5, 4.4, 4.8);
            }

            // Low crisp golden gunner crest plate (not a tall dome!)
            if (z >= 6 && z <= 7) {
              ctx.fillStyle = '#b8251e';
              ctx.beginPath();
              ctx.arc(cx - 2.5, cy, z === 7 ? 3.8 : 5.4, 0, Math.PI * 2);
              ctx.fill();
              strokeContour(ctx, 'rgba(30, 10, 8, 0.5)', 0.9);
              ctx.fillStyle = '#ffe57a';
              ctx.beginPath();
              ctx.arc(cx - 2.5, cy, 2, 0, Math.PI * 2);
              ctx.fill();
            }
          } else {
            // Sleek carved crossbow/arbalest stock
            if (z >= 2 && z <= 5) {
              ctx.fillStyle = stock;
              drawRoundedRect(ctx, cx - 12, cy - 4.2, 31, 8.4, 2.2);
              ctx.fill();
              strokeContour(ctx, 'rgba(32, 18, 10, 0.55)', 0.9);
              // Side steel tension stirrup bar at front nose
              if (tier === 1) {
                ctx.fillStyle = '#9db4cc';
                ctx.fillRect(cx + 15, cy - 5.2, 3, 10.4);
              }
            }

            // Sweeping laminated bow arms
            if (z >= 2 && z <= 5) {
              const span = 17 + tier * 3.5;
              ctx.strokeStyle = bowRim;
              ctx.lineWidth = 6.2;
              ctx.lineCap = 'round';
              ctx.beginPath();
              ctx.moveTo(cx + 5, cy - span);
              ctx.quadraticCurveTo(cx + 19, cy, cx + 5, cy + span);
              ctx.stroke();
              ctx.strokeStyle = bowMat;
              ctx.lineWidth = 3.6;
              ctx.stroke();
              if (tier === 1) {
                ctx.fillStyle = '#f5c249';
                ctx.beginPath();
                ctx.arc(cx + 5, cy - span, 2.5, 0, Math.PI * 2);
                ctx.arc(cx + 5, cy + span, 2.5, 0, Math.PI * 2);
                ctx.fill();
              }
            }

            // Razor-thin bowstring ONLY on the bolt plane (z === 4)!
            if (z === 4) {
              const span = 17 + tier * 3.5;
              ctx.strokeStyle = '#fff5dc';
              ctx.lineWidth = 1.5;
              ctx.beginPath();
              ctx.moveTo(cx + 5, cy - span + 1);
              ctx.lineTo(cx - 2.5, cy);
              ctx.lineTo(cx + 5, cy + span - 1);
              ctx.stroke();
            }

            // Gleaming loaded arrow bolt protruding clearly ahead
            if (z >= 4 && z <= 5) {
              ctx.fillStyle = '#8c562c';
              ctx.fillRect(cx - 1, cy - 1.3, 25, 2.6);
              ctx.fillStyle = '#f8fafc';
              ctx.beginPath();
              ctx.moveTo(cx + 30.5, cy);
              ctx.lineTo(cx + 22.5, cy - 3.8);
              ctx.lineTo(cx + 22.5, cy + 3.8);
              ctx.closePath();
              ctx.fill();
              ctx.fillStyle = '#ef4444';
              ctx.fillRect(cx - 4, cy - 3, 4.8, 6);
            }

            // Low compact pivot latch cap (only 1-2 thin layers)
            if (z >= 6) {
              ctx.fillStyle = tier === 1 ? '#d9932e' : '#8a5429';
              ctx.beginPath();
              ctx.arc(cx - 3.5, cy, 4.5, 0, Math.PI * 2);
              ctx.fill();
              strokeContour(ctx, 'rgba(30, 18, 10, 0.45)', 0.8);
              ctx.fillStyle = '#f5cf73';
              ctx.beginPath();
              ctx.arc(cx - 3.5, cy, 1.9, 0, Math.PI * 2);
              ctx.fill();
            }
          }
        },
        { directional: true, grain: 5, ao: 0.22 },
      );
    }

    // ── MORTAR TOWER (forged gunmetal, hammered copper, glowing volcanic dread-bombard) ──
    for (let tier = 0; tier < 3; tier++) {
      const baseSlices = 19 + tier * 5;
      const spacing = 1.32;
      this.assets[`tower_mortar_base_${tier}`] = buildStack(
        `tower_mortar_base_${tier}`,
        68,
        68,
        baseSlices,
        spacing,
        (ctx, z, t, w, h) => {
          const cx = w / 2;
          const cy = h / 2;
          const iron = tier === 2 ? '#3d434e' : tier === 1 ? '#525864' : '#656970';
          const ironAlt = tier === 2 ? '#30353e' : '#4a4f59';
          const band = tier === 2 ? '#f5b841' : tier === 1 ? '#e07b38' : '#a68259';
          const bandHi = tier === 2 ? '#ffe17d' : tier === 1 ? '#ffab5e' : '#cca372';

          if (z <= 3) {
            // Heavy chamfered octagonal armored foundation
            const expand = (3 - z) * 1.15;
            ctx.fillStyle = '#24272e';
            drawOctagon(ctx, cx, cy, 27 + expand);
            ctx.fill();
            ctx.fillStyle = iron;
            drawOctagon(ctx, cx, cy, 24.5 + expand * 0.55);
            ctx.fill();
            strokeContour(ctx, 'rgba(16, 18, 22, 0.65)', 1.3);
            if (z <= 2) {
              // Chunky tan sandbag cushions around T0 bunker; bolted corner horns on T1/T2
              if (tier === 0) {
                ctx.fillStyle = '#c2a270';
                for (let i = 0; i < 4; i++) {
                  const a = (i * Math.PI) / 2 + Math.PI / 4;
                  ctx.beginPath();
                  ctx.ellipse(
                    cx + Math.cos(a) * 24,
                    cy + Math.sin(a) * 24,
                    6.8,
                    3.6,
                    a + Math.PI / 2,
                    0,
                    Math.PI * 2,
                  );
                  ctx.fill();
                  strokeContour(ctx, 'rgba(48, 36, 20, 0.45)', 0.9);
                }
              } else {
                // Armored jutting bastion buttresses
                ctx.fillStyle = tier === 2 ? '#d98f29' : '#6f7785';
                for (let i = 0; i < 4; i++) {
                  const a = (i * Math.PI) / 2 + Math.PI / 4;
                  const bx = cx + Math.cos(a) * (26.5 + expand * 0.4);
                  const by = cy + Math.sin(a) * (26.5 + expand * 0.4);
                  ctx.beginPath();
                  ctx.arc(bx, by, tier === 2 ? 5.6 : 4.8, 0, Math.PI * 2);
                  ctx.fill();
                  strokeContour(ctx, 'rgba(20, 16, 12, 0.55)', 1);
                }
              }
            }
          } else if (z < baseSlices - 3) {
            const shrink = t * 3.1;
            const r = 24 - shrink;
            ctx.fillStyle = z % 3 === 0 ? ironAlt : iron;
            drawOctagon(ctx, cx, cy, r);
            ctx.fill();
            strokeContour(ctx, 'rgba(18, 20, 26, 0.6)', 1.2);
            strokeStoneJoints(ctx, cx, cy, r, z);

            // Riveted hammered copper / gilded brass reinforcement straps
            if (
              z === Math.floor(baseSlices * 0.34) ||
              z === Math.floor(baseSlices * 0.66) ||
              (tier >= 1 && z === Math.floor(baseSlices * 0.5))
            ) {
              ctx.fillStyle = band;
              drawOctagon(ctx, cx, cy, r + 2);
              ctx.fill();
              strokeContour(ctx, 'rgba(28, 18, 10, 0.55)', 1);
              ctx.fillStyle = '#fff0b3';
              for (let i = 0; i < 8; i++) {
                const a = (i * Math.PI) / 4;
                ctx.beginPath();
                ctx.arc(cx + Math.cos(a) * (r + 0.7), cy + Math.sin(a) * (r + 0.7), 1.5, 0, Math.PI * 2);
                ctx.fill();
              }
            }

            // Tier 1+ bolted iron blast-shield fender ribs protruding from 4 sides
            if (tier >= 1 && z >= 6 && z <= baseSlices - 5) {
              ctx.fillStyle = tier === 2 ? '#e8a238' : '#7a8391';
              const d = r + 2.5;
              ctx.fillRect(cx - d - 2.2, cy - 3.6, 4.4, 7.2);
              ctx.fillRect(cx + d - 2.2, cy - 3.6, 4.4, 7.2);
              ctx.fillRect(cx - 3.6, cy - d - 2.2, 7.2, 4.4);
              ctx.fillRect(cx - 3.6, cy + d - 2.2, 7.2, 4.4);
            }

            // Tier 2 blazing volcanic furnace grates glowing out each cardinal side
            if (tier === 2 && z >= 6 && z <= 11) {
              ctx.fillStyle = '#ff5a14';
              ctx.fillRect(cx - r - 1.2, cy - 4.2, r * 2 + 2.4, 8.4);
              ctx.fillRect(cx - 4.2, cy - r - 1.2, 8.4, r * 2 + 2.4);
              ctx.fillStyle = '#ffe159';
              ctx.fillRect(cx - r - 0.5, cy - 2, r * 2 + 1, 4);
              ctx.fillRect(cx - 2, cy - r - 0.5, 4, r * 2 + 1);
            }
          } else {
            // Fortified armored artillery deck + gleaming brass collar + props
            ctx.fillStyle = bandHi;
            drawOctagon(ctx, cx, cy, 22);
            ctx.fill();
            strokeContour(ctx, 'rgba(26, 18, 10, 0.55)', 1.2);
            ctx.fillStyle = '#2d3138';
            ctx.beginPath();
            ctx.arc(cx, cy, 17.5, 0, Math.PI * 2);
            ctx.fill();
            if (tier === 2) {
              // Subtle glowing magma grate ring inside the dread-bombard turntable
              ctx.strokeStyle = '#ff6a1a';
              ctx.lineWidth = 2.6;
              ctx.beginPath();
              ctx.arc(cx, cy, 14.2, 0, Math.PI * 2);
              ctx.stroke();
            } else {
              ctx.strokeStyle = '#7b8494';
              ctx.lineWidth = 2;
              ctx.beginPath();
              ctx.arc(cx, cy, 14.5, 0, Math.PI * 2);
              ctx.stroke();
            }

            // Playful deck props: red-striped powder keg + glossy black cannonball pyramid
            if (z >= baseSlices - 2) {
              // Powder keg
              ctx.fillStyle = '#854d27';
              ctx.beginPath();
              ctx.arc(cx - 12.5, cy + 10.5, 4.4, 0, Math.PI * 2);
              ctx.fill();
              ctx.strokeStyle = '#ef4444';
              ctx.lineWidth = 1.6;
              ctx.stroke();
              // Stacked iron bombs/cannonballs with glossy specular dots
              ctx.fillStyle = '#181a1f';
              ctx.beginPath();
              ctx.arc(cx - 12.5, cy - 10.5, 3.8, 0, Math.PI * 2);
              ctx.arc(cx - 15.5, cy - 5.2, 3.6, 0, Math.PI * 2);
              ctx.arc(cx - 9.2, cy - 6, 3.6, 0, Math.PI * 2);
              ctx.fill();
              ctx.fillStyle = '#a3b3c7';
              ctx.beginPath();
              ctx.arc(cx - 13.7, cy - 11.7, 1.4, 0, Math.PI * 2);
              ctx.arc(cx - 16.5, cy - 6.3, 1.2, 0, Math.PI * 2);
              ctx.fill();
              if (tier === 2) {
                // Extra gilded mega-shell sitting on the right rear
                ctx.fillStyle = '#f5b841';
                ctx.beginPath();
                ctx.arc(cx + 12.5, cy - 10, 3.6, 0, Math.PI * 2);
                ctx.fill();
              }
            }
          }
        },
        { grain: 18, ao: 0.36 },
      );

      this.assets[`tower_mortar_turret_${tier}`] = buildStack(
        `tower_mortar_turret_${tier}`,
        68,
        68,
        13 + tier * 3,
        1.22,
        (ctx, z, t, w, h) => {
          const cx = w / 2;
          const cy = h / 2;
          const iron = tier === 2 ? '#292e36' : '#3a404a';
          const brass = tier === 2 ? '#ffbe42' : tier === 1 ? '#eb8538' : '#b89468';

          // Chunky oak & riveted iron trunnion carriage
          if (z < 5) {
            ctx.fillStyle = tier === 2 ? '#5c3318' : '#6e4526';
            drawRoundedRect(ctx, cx - 14, cy - 14, 28, 28, 4.5);
            ctx.fill();
            strokeContour(ctx, 'rgba(20, 14, 10, 0.55)', 1.1);
            ctx.fillStyle = '#23262b';
            ctx.fillRect(cx - 15, cy - 10.5, 30, 3.4);
            ctx.fillRect(cx - 15, cy + 7.1, 30, 3.4);
          }

          // Curved front copper/brass blast shield on T1+
          if (tier >= 1 && z >= 2 && z <= 7) {
            ctx.strokeStyle = tier === 2 ? '#ffbe42' : '#eb8538';
            ctx.lineWidth = tier === 2 ? 4.4 : 3.4;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.arc(cx + 2, cy, 13.5, -Math.PI * 0.42, Math.PI * 0.42);
            ctx.stroke();
          }

          // Elevated tapered cannon barrel(s)
          const forward = z * (1.28 + tier * 0.08) - 4.5;
          const taper = 1 - t * 0.14;

          if (tier === 2) {
            // Breech ember vents at the rear
            if (z >= 2 && z <= 5) {
              ctx.fillStyle = '#ff6a1a';
              ctx.beginPath();
              ctx.arc(cx - 10, cy - 6.5, 2.8, 0, Math.PI * 2);
              ctx.arc(cx - 10, cy + 6.5, 2.8, 0, Math.PI * 2);
              ctx.fill();
            }
            // Twin colossal brass-crowned super-mortar barrels
            for (const oy of [-7.5, 7.5]) {
              const rad = (t > 0.88 ? 8.6 : 7.8) * taper;
              const isBand = z === 4 || z === 10 || t > 0.86;
              ctx.fillStyle = isBand ? brass : iron;
              ctx.beginPath();
              ctx.arc(cx + forward, cy + oy, rad, 0, Math.PI * 2);
              ctx.fill();
              strokeContour(ctx, 'rgba(14, 16, 20, 0.55)', 1);
              // Bright metallic specular streak
              ctx.fillStyle = 'rgba(255, 240, 200, 0.32)';
              ctx.beginPath();
              ctx.arc(cx + forward - 2, cy + oy - rad * 0.38, rad * 0.28, 0, Math.PI * 2);
              ctx.fill();
              // Glowing molten amber bore interior!
              if (t > 0.78) {
                ctx.fillStyle = '#18100d';
                ctx.beginPath();
                ctx.arc(cx + forward + 1.2, cy + oy, rad * 0.58, 0, Math.PI * 2);
                ctx.fill();
                ctx.fillStyle = '#ff6a1a';
                ctx.beginPath();
                ctx.arc(cx + forward + 1.2, cy + oy, rad * 0.36, 0, Math.PI * 2);
                ctx.fill();
              }
            }
          } else {
            // Single chunky stubby mortar pot (T0) or flared siege cannon (T1)
            const flare = t > 0.88 ? 1.12 : 1;
            const rad = (11 + tier * 1.5) * taper * flare;
            const isBand = z === 4 || z === 8 || t > 0.86;
            ctx.fillStyle = isBand ? brass : iron;
            ctx.beginPath();
            ctx.arc(cx + forward, cy, rad, 0, Math.PI * 2);
            ctx.fill();
            strokeContour(ctx, 'rgba(16, 18, 22, 0.55)', 1.1);
            // Crisp specular metallic sheen
            ctx.fillStyle = 'rgba(240, 248, 255, 0.32)';
            ctx.beginPath();
            ctx.arc(cx + forward - 2.2, cy - rad * 0.38, rad * 0.3, 0, Math.PI * 2);
            ctx.fill();
            // Deep hollow dark mortar bore
            if (t > 0.8) {
              ctx.fillStyle = '#0d0e12';
              ctx.beginPath();
              ctx.arc(cx + forward + 1.2, cy, rad * 0.58, 0, Math.PI * 2);
              ctx.fill();
            }
          }
        },
        { grain: 10, ao: 0.28 },
      );
    }

    // ── FROST TOWER (alabaster marble, deep sapphire, luminous aurora crystal spire) ──
    for (let tier = 0; tier < 3; tier++) {
      const baseSlices = 20 + tier * 5;
      const spacing = 1.32;
      this.assets[`tower_frost_base_${tier}`] = buildStack(
        `tower_frost_base_${tier}`,
        66,
        66,
        baseSlices,
        spacing,
        (ctx, z, t, w, h) => {
          const cx = w / 2;
          const cy = h / 2;
          const marble = tier === 2 ? '#edf8ff' : '#d8edf9';
          const sapphire = tier === 2 ? '#234e7d' : '#35668f';
          const runeCyan = '#38e8ff';
          const goldTrim = '#f5d061';

          if (z <= 3) {
            // Frosted sapphire & alabaster octagonal foundation with snowdrifts
            ctx.fillStyle = sapphire;
            drawOctagon(ctx, cx, cy, 25.5 - z * 0.55);
            ctx.fill();
            strokeContour(ctx, 'rgba(14, 34, 58, 0.58)', 1.2);
            ctx.fillStyle = marble;
            drawOctagon(ctx, cx, cy, 21.5 - z * 0.4);
            ctx.fill();
            if (z <= 1) {
              // Sparkling frosty cyan ice puddle & snow mounds around base
              ctx.fillStyle = '#b8f3ff';
              ctx.beginPath();
              ctx.arc(cx - 19, cy + 13, 5, 0, Math.PI * 2);
              ctx.arc(cx + 17.5, cy - 14.5, 4.4, 0, Math.PI * 2);
              ctx.arc(cx + 15, cy + 17, 3.8, 0, Math.PI * 2);
              ctx.fill();
              ctx.fillStyle = '#ffffff';
              ctx.beginPath();
              ctx.arc(cx - 19.5, cy + 12.2, 2.2, 0, Math.PI * 2);
              ctx.fill();
            }
          } else if (z < baseSlices - 3) {
            const r = 18.5 - t * 2.8;
            const isRune = z % 5 === 0 || (tier === 2 && z % 4 === 0);
            ctx.fillStyle = isRune ? runeCyan : z % 2 === 0 ? '#5c8cb5' : sapphire;
            drawOctagon(ctx, cx, cy, r);
            ctx.fill();
            strokeContour(ctx, 'rgba(16, 36, 62, 0.5)', 1.1);

            // Chiseled alabaster corner ribs (gilded silver-gold on T2!)
            ctx.fillStyle = tier === 2 && z % 6 === 0 ? goldTrim : marble;
            for (let i = 0; i < 4; i++) {
              const a = (i * Math.PI) / 2 + Math.PI / 4;
              ctx.fillRect(
                cx + Math.cos(a) * (r + 0.6) - 2.3,
                cy + Math.sin(a) * (r + 0.6) - 2.3,
                4.6,
                4.6,
              );
            }
            if (tier >= 1 && z > 4 && z < baseSlices - 4) {
              // Sweeping sculpted glacial flying buttresses / spire pylons
              const finDist = r + (tier === 2 ? 4.4 : 3.4);
              ctx.fillStyle = tier === 2 && z > baseSlices - 8 ? goldTrim : '#7be8ff';
              ctx.fillRect(cx - finDist - 2.2, cy - 2.6, 4.8, 5.2);
              ctx.fillRect(cx + finDist - 2.6, cy - 2.6, 4.8, 5.2);
              ctx.fillRect(cx - 2.6, cy - finDist - 2.2, 5.2, 4.8);
              ctx.fillRect(cx - 2.6, cy + finDist - 2.6, 5.2, 4.8);
            }
          } else {
            // Ornate luminous crystal chalice cradle
            ctx.fillStyle = tier === 2 ? goldTrim : '#c8f3ff';
            drawOctagon(ctx, cx, cy, 19);
            ctx.fill();
            strokeContour(ctx, 'rgba(14, 52, 82, 0.55)', 1.1);
            ctx.fillStyle = '#0e6d9e';
            ctx.beginPath();
            ctx.arc(cx, cy, 13.5, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = runeCyan;
            ctx.beginPath();
            ctx.arc(cx, cy, 9.2, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#eefcff';
            drawStar(ctx, cx, cy, 7.2, 3, 4);
            ctx.fill();
            // Four delicate curved cradle prongs holding the crystal aura
            if (t > 0.94 && tier >= 1) {
              ctx.fillStyle = tier === 2 ? goldTrim : marble;
              for (let i = 0; i < 4; i++) {
                const a = (i * Math.PI) / 2 + Math.PI / 4;
                ctx.beginPath();
                ctx.arc(cx + Math.cos(a) * 16.5, cy + Math.sin(a) * 16.5, 3, 0, Math.PI * 2);
                ctx.fill();
              }
            }
          }
        },
        { grain: 10, ao: 0.26 },
      );

      this.assets[`tower_frost_turret_${tier}`] = buildStack(
        `tower_frost_turret_${tier}`,
        68,
        68,
        22 + tier * 4,
        1.18,
        (ctx, z, t, w, h) => {
          const cx = w / 2;
          const cy = h / 2;

          // Razor-sharp hexagonal/octagonal bipyramid diamond spire!
          const waist = 0.3;
          const maxR = 11.2 + tier * 1.4;
          const rad =
            t <= waist
              ? 1.5 + (t / waist) * (maxR - 1.5)
              : Math.max(0.9, ((1 - t) / (1 - waist)) * maxR);

          // Rich jewel-tone sapphire-to-electric-cyan-to-diamond-white gradient
          ctx.fillStyle =
            t > 0.84 ? '#ffffff' : t > 0.58 ? '#8ef0ff' : t > 0.3 ? '#24c4f5' : '#0f7bb8';
          drawPolygon(ctx, cx, cy, rad, tier === 2 ? 6 : 6, Math.PI / 6);
          ctx.fill();

          // Sharp crystalline specular facet wedge on NW face
          if (rad > 2.2) {
            ctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
            ctx.beginPath();
            ctx.moveTo(cx, cy);
            ctx.lineTo(cx - rad * 0.86, cy - rad * 0.44);
            ctx.lineTo(cx + rad * 0.08, cy - rad);
            ctx.closePath();
            ctx.fill();
            // Deep cool sapphire facet on SE face for crisp gemstone contrast
            ctx.fillStyle = 'rgba(8, 56, 108, 0.38)';
            ctx.beginPath();
            ctx.moveTo(cx, cy);
            ctx.lineTo(cx + rad * 0.86, cy + rad * 0.44);
            ctx.lineTo(cx - rad * 0.08, cy + rad);
            ctx.closePath();
            ctx.fill();
          }

          drawPolygon(ctx, cx, cy, rad, 6, Math.PI / 6);
          strokeContour(ctx, 'rgba(10, 56, 98, 0.65)', 1.15);

          // Cleanly separated floating diamond ice shards orbiting in negative space!
          if (tier >= 1 && z >= 6 && z <= 13 + tier) {
            const st = (z - 6) / Math.max(1, 7 + tier);
            const sr = Math.sin(st * Math.PI) * 3.8 + 1;
            const dist = 19.5 + tier * 2;
            const shardCount = tier === 2 ? 4 : 2;
            for (let i = 0; i < shardCount; i++) {
              const a = (i * Math.PI * 2) / shardCount;
              const sx = cx + Math.cos(a) * dist;
              const sy = cy + Math.sin(a) * dist;
              ctx.fillStyle = st > 0.65 ? '#ffffff' : i % 2 === 0 ? '#7aeaff' : '#c9f8ff';
              drawPolygon(ctx, sx, sy, sr, 4);
              ctx.fill();
              strokeContour(ctx, 'rgba(10, 68, 118, 0.6)', 0.9);
            }
          }

          // Tier 2 delicate glowing gold-and-cyan halo ring orbiting cleanly around the upper spire
          if (tier === 2 && z === 19) {
            ctx.strokeStyle = '#6beeff';
            ctx.lineWidth = 2.1;
            ctx.beginPath();
            ctx.arc(cx, cy, 17, 0, Math.PI * 2);
            ctx.stroke();
            ctx.strokeStyle = '#fde047';
            ctx.lineWidth = 1.2;
            ctx.beginPath();
            ctx.arc(cx, cy, 14.5, 0, Math.PI * 2);
            ctx.stroke();
          }
        },
        { directional: false, ao: 0.14 },
      );

      // ── ARC / TESLA SPIRE (copper-and-brass conductor tower with violet-cyan capacitor rings & gleaming crown orb) ──
      this.assets[`tower_arc_base_${tier}`] = buildStack(
        `tower_arc_base_${tier}`,
        70,
        70,
        24 + tier * 3,
        1.14,
        (ctx, z, _t, w, h) => {
          const cx = w / 2;
          const cy = h / 2;
          if (z <= 5) {
            // Heavy chamfered gunmetal & brass octagon plinth
            ctx.fillStyle = z === 5 ? '#6c7685' : z % 2 === 0 ? '#3e4652' : '#4f5866';
            drawOctagon(ctx, cx, cy, 24.5 - z * 0.45);
            ctx.fill();
            strokeContour(ctx, 'rgba(18, 22, 28, 0.72)', 1.25);
            if (z === 2 || z === 3) {
              ctx.strokeStyle = '#d4a147';
              ctx.lineWidth = 1.6;
              drawOctagon(ctx, cx, cy, 22.8);
              ctx.stroke();
            }
          } else if (z <= 12) {
            // Dark bronze generator housing with 4 copper cooling fins
            const r = 17.5 - (z - 5) * 0.5;
            ctx.fillStyle = z % 2 === 0 ? '#4d3a2c' : '#634935';
            drawOctagon(ctx, cx, cy, r);
            ctx.fill();
            strokeContour(ctx, 'rgba(22, 16, 12, 0.65)', 1.15);
            for (let i = 0; i < 4; i++) {
              const a = (i * Math.PI) / 2 + Math.PI / 4;
              ctx.fillStyle = '#c87c3e';
              ctx.beginPath();
              ctx.arc(cx + Math.cos(a) * (r + 1.5), cy + Math.sin(a) * (r + 1.5), 3.6, 0, Math.PI * 2);
              ctx.fill();
              strokeContour(ctx, 'rgba(30, 18, 10, 0.55)', 0.9);
            }
          } else {
            // Glowing stepped insulation discs ringed with violet-cyan capacitor bands
            const ringIdx = (z - 12) % 3;
            const r = 12.5 + (ringIdx === 1 ? 3.2 : 0) - Math.max(0, (z - 18) * 0.4);
            ctx.fillStyle = ringIdx === 1 ? (tier === 2 ? '#c4b5fd' : '#8b5cf6') : '#3b4252';
            ctx.beginPath();
            ctx.arc(cx, cy, Math.max(7, r), 0, Math.PI * 2);
            ctx.fill();
            strokeContour(ctx, 'rgba(20, 16, 38, 0.6)', 1.05);
            if (ringIdx === 1) {
              ctx.strokeStyle = tier >= 1 ? '#67e8f9' : '#a78bfa';
              ctx.lineWidth = 1.6;
              ctx.beginPath();
              ctx.arc(cx, cy, Math.max(7, r) - 1.2, 0, Math.PI * 2);
              ctx.stroke();
            }
          }
        },
        { grain: 10, ao: 0.28 },
      );

      this.assets[`tower_arc_turret_${tier}`] = buildStack(
        `tower_arc_turret_${tier}`,
        66,
        66,
        20 + tier * 3,
        1.16,
        (ctx, z, t, w, h) => {
          const cx = w / 2;
          const cy = h / 2;
          if (z <= 5) {
            // Brass emitter collar with glowing coil ring
            ctx.fillStyle = z >= 4 ? '#f5cb6c' : '#b8822e';
            ctx.beginPath();
            ctx.arc(cx, cy, 12.5 - z * 0.4, 0, Math.PI * 2);
            ctx.fill();
            strokeContour(ctx, 'rgba(34, 22, 8, 0.62)', 1.1);
            // Tier prong spires radiating outward
            const prongs = 3 + tier;
            for (let i = 0; i < prongs; i++) {
              const a = (i * Math.PI * 2) / prongs;
              const px = cx + Math.cos(a) * (13 + tier * 1.4);
              const py = cy + Math.sin(a) * (13 + tier * 1.4);
              ctx.fillStyle = '#e2e8f0';
              ctx.beginPath();
              ctx.arc(px, py, 2.2, 0, Math.PI * 2);
              ctx.fill();
              strokeContour(ctx, 'rgba(20, 24, 34, 0.5)', 0.8);
            }
          } else {
            // Hovering luminous violet-cyan-white Tesla sphere orb
            const ot = Math.max(0, Math.min(1, (t - 0.25) / 0.75));
            const maxR = 10.2 + tier * 1.6;
            const r = Math.max(1.8, Math.sin(ot * Math.PI) * maxR);
            ctx.fillStyle =
              ot > 0.78 ? '#f8fafc' : ot > 0.5 ? '#a5f3fc' : ot > 0.24 ? '#a78bfa' : '#6d28d9';
            ctx.beginPath();
            ctx.arc(cx, cy, r, 0, Math.PI * 2);
            ctx.fill();
            strokeContour(ctx, 'rgba(30, 16, 68, 0.55)', 1.0);
            if (tier >= 1 && z === 13 + tier) {
              ctx.strokeStyle = '#67e8f9';
              ctx.lineWidth = 1.8;
              ctx.beginPath();
              ctx.arc(cx, cy, 15.5 + tier, 0, Math.PI * 2);
              ctx.stroke();
            }
          }
        },
        { directional: false, ao: 0.12 },
      );
    }

    // ── FORTIFIED CASTLE BASE (heroic royal citadel keep with machicolated turrets, drawbridge, courtyard well & gilded spires) ──
    this.assets['castle_base'] = buildStack(
      'castle_base',
      112,
      112,
      44,
      1.32,
      (ctx, z, _t, w, h) => {
        const cx = w / 2;
        const cy = h / 2;
        const stone = '#e6decb';
        const stoneMid = '#c7bda8';
        const darkStone = '#474036';
        const slate = '#1f5a9c';
        const slateLight = '#3c8ce0';
        const gold = '#f6c54d';
        const corners: ReadonlyArray<[number, number]> = [
          [-32, -29],
          [32, -29],
          [-32, 29],
          [32, 29],
        ];

        // Battered bedrock plinth, mossy foundation & timber drawbridge
        if (z <= 5) {
          const ex = (5 - z) * 0.95;
          ctx.fillStyle = darkStone;
          drawRoundedRect(ctx, cx - 42 - ex, cy - 39 - ex, 84 + ex * 2, 78 + ex * 2, 8);
          ctx.fill();
          ctx.fillStyle = z === 5 ? stone : stoneMid;
          drawRoundedRect(ctx, cx - 39 - ex * 0.5, cy - 36 - ex * 0.5, 78 + ex, 72 + ex, 7);
          ctx.fill();
          strokeContour(ctx, 'rgba(30, 22, 16, 0.56)', 1.25);

          // Subtle moss cushions hugging foundation corners
          if (z <= 2) {
            ctx.fillStyle = '#5a913b';
            ctx.beginPath();
            ctx.arc(cx - 38, cy + 31, 6.2, 0, Math.PI * 2);
            ctx.arc(cx + 37, cy + 33, 5.4, 0, Math.PI * 2);
            ctx.arc(cx + 38, cy - 31, 5.0, 0, Math.PI * 2);
            ctx.arc(cx - 36, cy - 33, 4.4, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#8ac456';
            ctx.beginPath();
            ctx.arc(cx - 39.2, cy + 29.8, 2.5, 0, Math.PI * 2);
            ctx.arc(cx + 36, cy + 31.8, 2.2, 0, Math.PI * 2);
            ctx.fill();
          }
          // Heavy oak drawbridge planks & iron guard chains exiting west gate
          if (z <= 2) {
            ctx.fillStyle = '#7d4d27';
            drawRoundedRect(ctx, cx - 51, cy - 11, 15, 22, 2);
            ctx.fill();
            strokeContour(ctx, 'rgba(38, 22, 10, 0.55)', 1);
            ctx.fillStyle = '#472a13';
            for (let px = -48; px <= -38; px += 3.5) {
              ctx.fillRect(cx + px, cy - 10.5, 1.3, 21);
            }
            if (z === 2) {
              ctx.fillStyle = '#d1d5db';
              ctx.fillRect(cx - 48, cy - 10.8, 12, 1.8);
              ctx.fillRect(cx - 48, cy + 9, 12, 1.8);
            }
          }
          // Corner stone buttress feet
          for (const [ox, oy] of corners) {
            ctx.fillStyle = z === 5 ? stone : '#99907e';
            ctx.beginPath();
            ctx.arc(cx + ox, cy + oy, 13.5 + (5 - z) * 0.45, 0, Math.PI * 2);
            ctx.fill();
            strokeContour(ctx, 'rgba(30, 22, 16, 0.5)', 1);
          }
        } else if (z <= 21) {
          // Curtain walls with alternating ashlar courses & subtle stone joints
          ctx.fillStyle = z % 3 === 0 ? stoneMid : stone;
          drawRoundedRect(ctx, cx - 35, cy - 32, 70, 64, 5);
          ctx.fill();
          strokeContour(ctx, 'rgba(32, 26, 20, 0.58)', 1.25);

          // Recessed warm cobblestone courtyard + tiny blue-roofed well
          if (z >= 10) {
            ctx.fillStyle = '#7c6e5b';
            drawRoundedRect(ctx, cx - 23, cy - 20, 46, 40, 3);
            ctx.fill();
            if (z <= 13) {
              // Courtyard well
              ctx.fillStyle = '#47433e';
              ctx.beginPath();
              ctx.arc(cx + 13, cy + 11, 5.2, 0, Math.PI * 2);
              ctx.fill();
              ctx.fillStyle = '#3898cf';
              ctx.beginPath();
              ctx.arc(cx + 13, cy + 11, 3.0, 0, Math.PI * 2);
              ctx.fill();
              // Stacked oak supply crates
              ctx.fillStyle = '#9c6334';
              ctx.fillRect(cx + 10, cy - 15, 7, 7);
              strokeContour(ctx, 'rgba(38, 22, 10, 0.5)', 0.9);
            }
          }

          // West arched gatehouse tunnel + iron portcullis grate + warm inner hearth glow
          if (z <= 15) {
            ctx.fillStyle = '#1b140f';
            ctx.fillRect(cx - 36, cy - 9.5, 14, 19);
            // Flanking royal crimson/blue heraldic gate shields
            if (z >= 9 && z <= 13) {
              ctx.fillStyle = slate;
              ctx.beginPath();
              ctx.arc(cx - 35.5, cy - 14, 3.4, 0, Math.PI * 2);
              ctx.arc(cx - 35.5, cy + 14, 3.4, 0, Math.PI * 2);
              ctx.fill();
              ctx.fillStyle = gold;
              ctx.beginPath();
              ctx.arc(cx - 35.5, cy - 14, 1.4, 0, Math.PI * 2);
              ctx.arc(cx - 35.5, cy + 14, 1.4, 0, Math.PI * 2);
              ctx.fill();
            }
            if (z >= 10 && z <= 14) {
              ctx.fillStyle = '#64748b';
              ctx.fillRect(cx - 35, cy - 7.5, 2.2, 15);
              if (z % 2 === 0) ctx.fillRect(cx - 35, cy - 3.5, 2.2, 7);
            }
            if (z >= 6 && z <= 11) {
              ctx.fillStyle = '#f59e0b';
              ctx.fillRect(cx - 26, cy - 6, 3.6, 12);
              ctx.fillStyle = '#fef3c7';
              ctx.fillRect(cx - 25, cy - 3, 2, 6);
            }
          }

          // Torchlit arrow slits along north/south walls
          if (z >= 11 && z <= 16) {
            ctx.fillStyle = z >= 13 && z <= 14 ? '#fbbf24' : '#24201b';
            for (const ax of [-13, 10]) {
              ctx.fillRect(cx + ax, cy - 32.8, 3, 4.4);
              ctx.fillRect(cx + ax, cy + 28.4, 3, 4.4);
            }
          }

          // Sculpted cylindrical bastion corner towers with alternating masonry bands
          for (const [ox, oy] of corners) {
            ctx.fillStyle = z % 3 === 0 ? '#a69f90' : '#ccc5b4';
            ctx.beginPath();
            ctx.arc(cx + ox, cy + oy, 12.2, 0, Math.PI * 2);
            ctx.fill();
            strokeContour(ctx, 'rgba(30, 24, 18, 0.56)', 1.1);
            if (z % 2 === 0) strokeStoneJoints(ctx, cx + ox, cy + oy, 12.2, z);
            // Warm slit windows on outer bastion arcs
            if (z >= 12 && z <= 15) {
              ctx.fillStyle = '#ffcb57';
              ctx.fillRect(cx + ox + Math.sign(ox) * 9.2 - 1.4, cy + oy - 1.8, 2.8, 3.6);
            }
          }
        } else if (z <= 26) {
          // Overhanging parapet wall-walk, crenellations, corner turret brass collars & central keep shaft
          if (z <= 23) {
            ctx.fillStyle = z === 22 ? '#5d3a1e' : '#857d70';
            drawRoundedRect(ctx, cx - 36, cy - 33, 72, 66, 5);
            ctx.fill();
            strokeContour(ctx, 'rgba(28, 22, 16, 0.55)', 1.15);
            ctx.fillStyle = '#63594d';
            drawRoundedRect(ctx, cx - 25, cy - 22, 50, 44, 3);
            ctx.fill();
          } else {
            // Crisp stone parapet merlons along curtain wall perimeter
            ctx.fillStyle = stone;
            for (let mx = -20; mx <= 12; mx += 12) {
              ctx.fillRect(cx + mx, cy - 34, 7.2, 5);
              ctx.fillRect(cx + mx, cy + 29, 7.2, 5);
            }
          }

          // Corner turret royal-blue conical slate roofs with gilded trim rings
          for (const [ox, oy] of corners) {
            const rr = 14.2 - (z - 22) * 1.1;
            ctx.fillStyle = z === 22 ? gold : z % 2 === 0 ? slateLight : slate;
            ctx.beginPath();
            ctx.arc(cx + ox, cy + oy, rr, 0, Math.PI * 2);
            ctx.fill();
            strokeContour(ctx, 'rgba(12, 28, 56, 0.52)', 1);
          }

          // Soaring central keep stone core + arched golden stained-glass windows
          ctx.fillStyle = z % 3 === 0 ? stoneMid : stone;
          drawRoundedRect(ctx, cx - 18, cy - 18, 36, 36, 4);
          ctx.fill();
          strokeContour(ctx, 'rgba(30, 24, 18, 0.56)', 1.15);
          if (z >= 23 && z <= 26) {
            ctx.fillStyle = '#ffd166';
            ctx.fillRect(cx - 18.8, cy - 3.6, 3, 7.2);
            ctx.fillRect(cx + 15.8, cy - 3.6, 3, 7.2);
            ctx.fillRect(cx - 3.6, cy + 15.8, 7.2, 3);
            ctx.fillRect(cx - 3.6, cy - 18.8, 7.2, 3);
          }
        } else if (z <= 35) {
          // Pointed corner turret spires + gilded corner finials
          for (const [ox, oy] of corners) {
            const rr = Math.max(1.5, 9.2 - (z - 26) * 0.96);
            if (rr > 2.2) {
              ctx.fillStyle = z % 2 === 0 ? slateLight : slate;
              ctx.beginPath();
              ctx.arc(cx + ox, cy + oy, rr, 0, Math.PI * 2);
              ctx.fill();
              strokeContour(ctx, 'rgba(12, 28, 56, 0.45)', 0.85);
            } else if (z === 33 || z === 34) {
              ctx.fillStyle = z === 34 ? '#fff3a1' : gold;
              drawStar(ctx, cx + ox, cy + oy, z === 34 ? 2.8 : 3.6, 1.5, 4);
              ctx.fill();
            }
          }
          // Upper central keep with gilded cornice band & glowing watch windows
          ctx.fillStyle = z === 35 ? gold : z === 34 ? '#5e3b1f' : stoneMid;
          drawRoundedRect(ctx, cx - 17, cy - 17, 34, 34, 3.5);
          ctx.fill();
          strokeContour(ctx, 'rgba(30, 22, 16, 0.55)', 1.1);
          if (z >= 29 && z <= 32) {
            ctx.fillStyle = '#ffe078';
            ctx.fillRect(cx - 17.8, cy - 3, 2.8, 6);
            ctx.fillRect(cx + 15, cy - 3, 2.8, 6);
            ctx.fillRect(cx - 3, cy + 15, 6, 2.8);
          }
        } else {
          // Layered royal-blue shingled pyramid hip roof + gleaming gilded spire finial
          const rt = (z - 36) / 7;
          const rr = Math.max(1.6, 19.5 * (1 - rt * 0.88));
          ctx.fillStyle = z === 36 ? gold : z % 2 === 0 ? slateLight : slate;
          drawRoundedRect(ctx, cx - rr, cy - rr, rr * 2, rr * 2, Math.max(1, rr * 0.16));
          ctx.fill();
          strokeContour(ctx, 'rgba(10, 26, 52, 0.5)', 0.95);
          // Gleaming diagonal roof ridge seams
          if (z >= 37 && z <= 40) {
            ctx.strokeStyle = 'rgba(246, 197, 77, 0.5)';
            ctx.lineWidth = 1.2;
            ctx.beginPath();
            ctx.moveTo(cx - rr, cy - rr);
            ctx.lineTo(cx + rr, cy + rr);
            ctx.moveTo(cx + rr, cy - rr);
            ctx.lineTo(cx - rr, cy + rr);
            ctx.stroke();
          }
          if (z >= 41) {
            ctx.fillStyle = z === 43 ? '#fff6bd' : gold;
            drawStar(ctx, cx, cy, z === 43 ? 5.2 : 4, 2, 4);
            ctx.fill();
          }
        }
      },
      { grain: 22, ao: 0.34 },
    );

    // ── SPAWN PORTAL ARCH (sculpted obsidian rift gate framing a wide blazing violet-amber-white vortex) ──
    this.assets['spawn_portal'] = buildStack(
      'spawn_portal',
      94,
      94,
      36,
      1.3,
      (ctx, z, _t, w, h) => {
        const cx = w / 2;
        const cy = h / 2;
        if (z <= 5) {
          // Craggy volcanic basalt dais with glowing molten magma fissures & warm rim
          const dr = 37 - z * 0.9;
          ctx.fillStyle = '#332840';
          drawOctagon(ctx, cx, cy, dr);
          ctx.fill();
          strokeContour(ctx, 'rgba(18, 12, 26, 0.36)', 1.0);
          ctx.fillStyle = z === 5 ? '#645478' : '#4a3d5c';
          drawOctagon(ctx, cx, cy, dr - 5);
          ctx.fill();

          if (z <= 3) {
            // Glowing magma cracks fanning out across dais apron
            ctx.strokeStyle = z === 3 ? '#fb923c' : '#f97316';
            ctx.lineWidth = 2.0;
            ctx.beginPath();
            ctx.moveTo(cx + 2, cy - 16);
            ctx.lineTo(cx + 15, cy - 23);
            ctx.moveTo(cx + 2, cy + 16);
            ctx.lineTo(cx + 16, cy + 22);
            ctx.stroke();

            // Scorched flagstone exit bridge leading East into valley
            ctx.fillStyle = '#827166';
            drawRoundedRect(ctx, cx + 2, cy - 13, 30, 26, 3);
            ctx.fill();
            strokeContour(ctx, 'rgba(34, 24, 20, 0.34)', 0.85);
            // Blazing rift threshold seam spilling onto bridge
            ctx.fillStyle = '#d946ef';
            ctx.fillRect(cx - 4, cy - 17, 10, 34);
            ctx.fillStyle = '#fb923c';
            ctx.fillRect(cx - 2, cy - 15, 7, 30);
            ctx.fillStyle = '#fef08a';
            ctx.fillRect(cx, cy - 12, 4, 24);
          }
          // Flanking slate-obsidian crags + vibrant emerald moss tufts
          if (z <= 4) {
            ctx.fillStyle = '#473957';
            ctx.beginPath();
            ctx.arc(cx - 10, cy - 32, 9.2 - z * 0.85, 0, Math.PI * 2);
            ctx.arc(cx - 10, cy + 32, 9.2 - z * 0.85, 0, Math.PI * 2);
            ctx.fill();
            if (z <= 2) {
              ctx.fillStyle = '#5e9640';
              ctx.beginPath();
              ctx.arc(cx - 14, cy - 27, 4.4, 0, Math.PI * 2);
              ctx.arc(cx - 14, cy + 27, 4.4, 0, Math.PI * 2);
              ctx.fill();
            }
          }
        } else if (z <= 23) {
          const pt = (z - 5) / 18;
          const curve = pt * 6.0;
          // Wide blazing swirling violet-magenta-amber-white vortex core pushed forward so overhead view sees it!
          const rx = cx + 4.5;
          const ryOpen = Math.max(11, 21 - curve * 0.55);
          ctx.fillStyle = z % 2 === 0 ? '#a855f7' : '#d946ef';
          ctx.beginPath();
          ctx.ellipse(rx, cy, 11.2, ryOpen, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#f97316';
          ctx.beginPath();
          ctx.ellipse(rx + 2.4, cy, 7.6, ryOpen * 0.78, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#fde047';
          ctx.beginPath();
          ctx.ellipse(rx + 3.8, cy, 4.4, ryOpen * 0.52, 0, 0, Math.PI * 2);
          ctx.fill();
          if (z >= 10 && z <= 19) {
            ctx.fillStyle = '#fffbeb';
            ctx.beginPath();
            ctx.ellipse(rx + 4.5, cy, 2.2, ryOpen * 0.3, 0, 0, Math.PI * 2);
            ctx.fill();
          }

          // Sculpted obsidian-slate monolith pillars framing N/S edges with gilded brass bands
          const stone = z % 3 === 0 ? '#4d3d61' : '#6c5882';
          const trim = z % 5 === 0 ? '#f0be4a' : '#7e6896';
          ctx.fillStyle = z % 5 === 0 ? trim : stone;
          drawRoundedRect(ctx, cx - 14, cy - 34 + curve, 19, 14, 4);
          ctx.fill();
          strokeContour(ctx, 'rgba(20, 14, 28, 0.35)', 0.9);
          drawRoundedRect(ctx, cx - 14, cy + 20 - curve, 19, 14, 4);
          ctx.fill();
          strokeContour(ctx, 'rgba(20, 14, 28, 0.35)', 0.9);

          // Bright carved glowing rune glyphs marching up both pillars' east faces
          if (z % 3 === 1) {
            ctx.fillStyle = '#ff922b';
            ctx.fillRect(cx + 2.4, cy - 29 + curve, 4.0, 5.0);
            ctx.fillRect(cx + 2.4, cy + 24 - curve, 4.0, 5.0);
            ctx.fillStyle = '#fef08a';
            ctx.fillRect(cx + 3.4, cy - 27.8 + curve, 2.0, 2.6);
            ctx.fillRect(cx + 3.4, cy + 25.2 - curve, 2.0, 2.6);
          }

          // Twin protruding gilded iron fire braziers flanking east entrance
          if (z >= 10 && z <= 14) {
            const br = z >= 13 ? 3.5 : 5.6;
            for (const by of [cy - 34 + curve, cy + 34 - curve]) {
              ctx.fillStyle = z >= 12 ? '#fb923c' : '#3a2f45';
              ctx.beginPath();
              ctx.arc(cx + 11, by, br, 0, Math.PI * 2);
              ctx.fill();
              if (z >= 13) {
                ctx.fillStyle = '#fef9c3';
                ctx.beginPath();
                ctx.arc(cx + 11, by, 2.0, 0, Math.PI * 2);
                ctx.fill();
              }
            }
          }
        } else if (z <= 29) {
          // Graceful narrow rear arch lintel so the blazing rift stays vibrantly exposed beneath & forward!
          const ht = (z - 23) / 6;
          ctx.fillStyle = z === 29 ? '#8a72a6' : z === 24 ? '#f0be4a' : '#5e4b75';
          drawRoundedRect(ctx, cx - 14, cy - 25 + ht * 5, 14, 50 - ht * 10, 5);
          ctx.fill();
          strokeContour(ctx, 'rgba(20, 14, 28, 0.36)', 0.9);

          // Twin curved obsidian-to-magenta horns sweeping wide & bright
          ctx.fillStyle = ht > 0.65 ? '#f5d0fe' : ht > 0.35 ? '#c026d3' : '#581c87';
          for (const sy of [-1, 1]) {
            const hx = cx - 4 + ht * 8;
            const hy = cy + sy * (26 + ht * 8);
            const hr = Math.max(2.2, 6.0 - ht * 3.1);
            ctx.beginPath();
            ctx.arc(hx, hy, hr, 0, Math.PI * 2);
            ctx.fill();
            strokeContour(ctx, 'rgba(30, 10, 42, 0.28)', 0.75);
          }
          // Glowing central golden lintel star crest
          if (z >= 25 && z <= 28) {
            ctx.fillStyle = '#fde047';
            drawStar(ctx, cx + 1, cy, 5.2, 2.2, 4);
            ctx.fill();
          }
        } else {
          // Radiant floating golden-magenta diamond rift keystone hovering above the horned crown!
          const kt = (z - 29) / 6;
          const kr = Math.sin(kt * Math.PI) * 8.4 + 1.8;
          ctx.fillStyle = kt > 0.65 ? '#fffbeb' : kt > 0.3 ? '#fb923c' : '#e879f9';
          drawStar(ctx, cx + 2, cy, kr, kr * 0.5, 4);
          ctx.fill();
          strokeContour(ctx, 'rgba(134, 25, 143, 0.38)', 0.8);
        }
      },
      { grain: 14, ao: 0.24 },
    );

    // ── ENEMY: SWARMER (sculpted glossy crimson scarab with jointed legs, split elytra & bronze pincers) ──
    this.assets['enemy_swarmer'] = buildStack(
      'enemy_swarmer',
      40,
      40,
      14,
      1.18,
      (ctx, z, _t, w, h) => {
        const cx = w / 2;
        const cy = h / 2;
        if (z <= 3) {
          // 6 angled jointed chitin legs splaying out naturally
          ctx.strokeStyle = '#1f0e0c';
          ctx.lineWidth = 2.4;
          ctx.lineCap = 'round';
          for (const [ox, sweep] of [[-5, -2.5], [0.5, 0], [5.5, 2.8]] as const) {
            for (const sy of [-1, 1]) {
              ctx.beginPath();
              ctx.moveTo(cx + ox, cy + sy * 4);
              ctx.lineTo(cx + ox + sweep * 0.7, cy + sy * 9);
              ctx.lineTo(cx + ox + sweep * 1.4, cy + sy * 13);
              ctx.stroke();
            }
          }
        }
        if (z >= 2 && z <= 10) {
          const zt = (z - 2) / 8;
          const dome = Math.sin(zt * Math.PI * 0.78 + 0.25);
          // Glossy domed segmented abdomen carapace
          ctx.fillStyle = z >= 8 ? '#e54d39' : z >= 5 ? '#c43225' : '#851b14';
          ctx.beginPath();
          ctx.ellipse(cx - 2.5, cy, 10.6 * (0.8 + dome * 0.2), 8.2 * (0.8 + dome * 0.2), 0, 0, Math.PI * 2);
          ctx.fill();
          strokeContour(ctx, 'rgba(28, 8, 6, 0.65)', 1.15);
          // Wing-case center split groove + specular glint
          if (z >= 6) {
            ctx.strokeStyle = '#47100c';
            ctx.lineWidth = 1.2;
            ctx.beginPath();
            ctx.moveTo(cx - 11.5, cy);
            ctx.lineTo(cx + 3.5, cy);
            ctx.stroke();
            ctx.fillStyle = 'rgba(255, 224, 210, 0.42)';
            ctx.beginPath();
            ctx.ellipse(cx - 4.5, cy - 3.2, 3.2, 1.5, -0.25, 0, Math.PI * 2);
            ctx.fill();
          }
          // Armored dark-crimson thorax head plate forward (+X)
          ctx.fillStyle = z >= 7 ? '#751f18' : '#4a120e';
          ctx.beginPath();
          ctx.arc(cx + 6.5, cy, 5.4, 0, Math.PI * 2);
          ctx.fill();
          strokeContour(ctx, 'rgba(24, 6, 4, 0.65)', 1.05);
          // Curved ivory-bronze mandibles & glowing amber compound eyes
          if (z >= 4 && z <= 7) {
            ctx.strokeStyle = '#f2d399';
            ctx.lineWidth = 2.1;
            ctx.lineCap = 'round';
            for (const sy of [-1, 1]) {
              ctx.beginPath();
              ctx.moveTo(cx + 9.5, cy + sy * 3.4);
              ctx.quadraticCurveTo(cx + 15.5, cy + sy * 5.2, cx + 16.5, cy + sy * 1.4);
              ctx.stroke();
            }
            ctx.fillStyle = '#fde047';
            ctx.beginPath();
            ctx.arc(cx + 8.6, cy - 3.2, 1.45, 0, Math.PI * 2);
            ctx.arc(cx + 8.6, cy + 3.2, 1.45, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        if (z >= 11) {
          // Gleaming gilded dorsal horn-ridge
          ctx.fillStyle = z === 13 ? '#fef08a' : '#f5b841';
          drawRoundedRect(ctx, cx - 7, cy - 1.8, 12, 3.6, 1.6);
          ctx.fill();
          strokeContour(ctx, 'rgba(42, 22, 4, 0.5)', 0.85);
        }
      },
      { grain: 6, ao: 0.3 },
    );

    // ── ENEMY: RAIDER (heroic armored footman with heraldic heater shield, flowing cape, spear & plumed sallet helm) ──
    this.assets['enemy_raider'] = buildStack(
      'enemy_raider',
      46,
      46,
      20,
      1.2,
      (ctx, z, _t, w, h) => {
        const cx = w / 2;
        const cy = h / 2;
        if (z <= 4) {
          // Sturdy cuffed leather boots
          ctx.fillStyle = '#332218';
          drawRoundedRect(ctx, cx - 4, cy - 8, 8.5, 5.4, 2);
          ctx.fill();
          drawRoundedRect(ctx, cx - 3, cy + 2.6, 8.5, 5.4, 2);
          ctx.fill();
          strokeContour(ctx, 'rgba(20, 12, 8, 0.55)', 0.9);
        } else if (z <= 12) {
          // Flowing scalloped crimson cloak with gold trim hem (-X)
          const cape = (12 - z) * 0.45;
          ctx.fillStyle = z % 2 === 0 ? '#9e261f' : '#801c16';
          drawRoundedRect(ctx, cx - 12.5 - cape * 0.5, cy - 8.2, 10, 16.4, 4);
          ctx.fill();
          strokeContour(ctx, 'rgba(32, 8, 6, 0.55)', 0.95);
          if (z === 5) {
            ctx.fillStyle = '#f5c249';
            ctx.fillRect(cx - 13.5, cy - 7.5, 2, 15);
          }
          // Steel chainmail & crimson tabard torso
          ctx.fillStyle = z >= 10 ? '#778594' : '#586470';
          ctx.beginPath();
          ctx.ellipse(cx, cy, 7.6, 8.6, 0, 0, Math.PI * 2);
          ctx.fill();
          strokeContour(ctx, 'rgba(18, 22, 28, 0.6)', 1.1);
          // Rounded layered steel pauldrons with brass rivets
          if (z >= 9) {
            ctx.fillStyle = '#9aa8b8';
            ctx.beginPath();
            ctx.arc(cx - 0.5, cy - 8.6, 4.4, 0, Math.PI * 2);
            ctx.arc(cx - 0.5, cy + 8.6, 4.4, 0, Math.PI * 2);
            ctx.fill();
            strokeContour(ctx, 'rgba(18, 22, 28, 0.55)', 0.95);
            if (z === 11) {
              ctx.fillStyle = '#f5c249';
              ctx.beginPath();
              ctx.arc(cx - 0.5, cy - 8.6, 1.5, 0, Math.PI * 2);
              ctx.arc(cx - 0.5, cy + 8.6, 1.5, 0, Math.PI * 2);
              ctx.fill();
            }
          }
          // Curved gilded heater shield forward (+X) with painted cross stripe
          ctx.fillStyle = '#2d241c';
          drawRoundedRect(ctx, cx + 6, cy - 8.8, 4.8, 17.6, 2.2);
          ctx.fill();
          ctx.fillStyle = '#e09d38';
          drawRoundedRect(ctx, cx + 7, cy - 7.6, 3.2, 15.2, 1.6);
          ctx.fill();
          if (z >= 7 && z <= 10) {
            ctx.fillStyle = '#b91c1c';
            ctx.fillRect(cx + 8, cy - 2.2, 2.6, 4.4);
          }
          // Gleaming steel spear with fluttering red pennant along right flank
          ctx.fillStyle = '#5c3a1f';
          ctx.fillRect(cx - 5, cy + 9.6, 19, 2.1);
          ctx.fillStyle = '#e2edf7';
          ctx.beginPath();
          ctx.moveTo(cx + 19.5, cy + 10.6);
          ctx.lineTo(cx + 13.5, cy + 8.2);
          ctx.lineTo(cx + 13.5, cy + 13.1);
          ctx.closePath();
          ctx.fill();
          strokeContour(ctx, 'rgba(20, 26, 34, 0.45)', 0.8);
          if (z === 9) {
            ctx.fillStyle = '#ef4444';
            ctx.fillRect(cx + 8.5, cy + 11.4, 4.5, 2.6);
          }
        } else if (z <= 16) {
          // Pointed steel sallet helm with glowing visor eyes
          ctx.fillStyle = z === 16 ? '#c8d4e0' : '#8e9dab';
          ctx.beginPath();
          ctx.arc(cx + 0.5, cy, 6.6 - (z - 13) * 0.4, 0, Math.PI * 2);
          ctx.fill();
          strokeContour(ctx, 'rgba(18, 22, 28, 0.6)', 1.05);
          if (z === 14) {
            ctx.fillStyle = '#181d24';
            ctx.fillRect(cx + 3.8, cy - 4.2, 2.8, 8.4);
            ctx.fillStyle = '#fde047';
            ctx.fillRect(cx + 5, cy - 2.8, 1.3, 1.6);
            ctx.fillRect(cx + 5, cy + 1.2, 1.3, 1.6);
          }
        } else {
          // Dramatic sweeping crimson horsehair plume crest
          const pt = (z - 16) / 3;
          ctx.fillStyle = z >= 19 ? '#ff6454' : '#dc2626';
          drawRoundedRect(ctx, cx - 10.5 - pt * 1.5, cy - 2.2, 13.5, 4.4, 2.2);
          ctx.fill();
          strokeContour(ctx, 'rgba(42, 10, 8, 0.5)', 0.85);
        }
      },
      { grain: 8, ao: 0.3 },
    );

    // ── ENEMY: IRON TANK (heavy miniature ironclad with rounded multi-roller treads, cowcatcher & ringed siege cannon) ──
    this.assets['enemy_tank'] = buildStack(
      'enemy_tank',
      62,
      62,
      24,
      1.28,
      (ctx, z, _t, w, h) => {
        const cx = w / 2;
        const cy = h / 2;
        if (z <= 5) {
          // Rounded heavy multi-roller caterpillar tracks with exposed steel sprockets
          for (const ty of [cy - 17.5, cy + 8.5]) {
            ctx.fillStyle = '#1f2329';
            drawRoundedRect(ctx, cx - 21, ty, 42, 9, 3.8);
            ctx.fill();
            strokeContour(ctx, 'rgba(10, 12, 16, 0.7)', 1.1);
            ctx.fillStyle = z === 3 ? '#6b7280' : '#3f4652';
            for (let tx = -17; tx <= 17; tx += 6.5) {
              ctx.fillRect(cx + tx, ty, 2.2, 9);
            }
            if (z === 2) {
              // Gleaming brass end drive sprockets
              ctx.fillStyle = '#d9a441';
              ctx.beginPath();
              ctx.arc(cx - 17, ty + 4.5, 2.3, 0, Math.PI * 2);
              ctx.arc(cx + 17, ty + 4.5, 2.3, 0, Math.PI * 2);
              ctx.fill();
            }
          }
        } else if (z <= 14) {
          // Sloped riveted ironclad hull with bolted armor skirts
          const ht = (z - 5) / 9;
          ctx.fillStyle = z === 14 ? '#8894a3' : z % 3 === 0 ? '#424b57' : '#535d6b';
          drawRoundedRect(ctx, cx - 19.5, cy - 14.5 + ht * 0.8, 39, 29 - ht * 1.6, 5);
          ctx.fill();
          strokeContour(ctx, 'rgba(14, 18, 24, 0.68)', 1.25);

          // Heavy brass wedge ramming cowcatcher prow (+X)
          ctx.fillStyle = z % 2 === 0 ? '#d9a441' : '#b8832c';
          ctx.beginPath();
          ctx.moveTo(cx + 17, cy - 12);
          ctx.lineTo(cx + 23.5, cy);
          ctx.lineTo(cx + 17, cy + 12);
          ctx.closePath();
          ctx.fill();
          strokeContour(ctx, 'rgba(32, 20, 6, 0.6)', 1);

          // Glowing amber armored driver viewport slit
          if (z >= 10 && z <= 12) {
            ctx.fillStyle = '#fb923c';
            ctx.fillRect(cx + 15.5, cy - 6.2, 3.6, 12.4);
            ctx.fillStyle = '#fef08a';
            ctx.fillRect(cx + 16.5, cy - 4, 1.8, 8);
          }

          // Twin rear copper-banded exhaust stacks & fuel drums (-X)
          ctx.fillStyle = '#2d333b';
          for (const ey of [cy - 9, cy + 9]) {
            ctx.beginPath();
            ctx.arc(cx - 19.5, ey, 3.4, 0, Math.PI * 2);
            ctx.fill();
            strokeContour(ctx, 'rgba(10, 12, 16, 0.6)', 0.9);
            if (z >= 13) {
              ctx.fillStyle = '#181a1f';
              ctx.beginPath();
              ctx.arc(cx - 19.5, ey, 1.8, 0, Math.PI * 2);
              ctx.fill();
              ctx.fillStyle = '#2d333b';
            }
          }
          // Subtle hull corner rivets
          if (z === 14) {
            ctx.fillStyle = '#cbd5e1';
            for (const [rx, ry] of [[-14, -10.5], [-14, 10.5], [11, -10.5], [11, 10.5]]) {
              ctx.beginPath();
              ctx.arc(cx + rx, cy + ry, 1.2, 0, Math.PI * 2);
              ctx.fill();
            }
          }
        } else {
          // Beveled octagonal cast-iron turret cupola + ringed brass-muzzle siege cannon
          const tt = (z - 15) / 8;
          const tr = 12 - tt * 2.4;
          ctx.fillStyle = z >= 21 ? '#a8b6c7' : z % 2 === 0 ? '#3f4854' : '#4e5968';
          drawOctagon(ctx, cx - 2.5, cy, tr);
          ctx.fill();
          strokeContour(ctx, 'rgba(14, 18, 24, 0.68)', 1.15);

          // Heavy tapered siege cannon barrel with gleaming brass muzzle collar
          if (z >= 16 && z <= 19) {
            ctx.fillStyle = '#262b33';
            drawRoundedRect(ctx, cx + 4, cy - 3.2, 19, 6.4, 1.8);
            ctx.fill();
            strokeContour(ctx, 'rgba(10, 12, 16, 0.65)', 1);
            ctx.fillStyle = '#e0a93e';
            ctx.fillRect(cx + 12, cy - 3.6, 2.5, 7.2);
            ctx.fillRect(cx + 20.2, cy - 4, 3.2, 8);
          }
          // Commander brass hatch rim
          if (z >= 22) {
            ctx.fillStyle = '#d9a441';
            ctx.beginPath();
            ctx.arc(cx - 2.5, cy, 4.4, 0, Math.PI * 2);
            ctx.fill();
            strokeContour(ctx, 'rgba(30, 18, 6, 0.55)', 0.9);
          }
        }
      },
      { grain: 18, ao: 0.34 },
    );

    // ── ENEMY: BOSS DREADNOUGHT (colossal gothic dark-iron war-golem with furnace chest, spiked pauldrons & horned crown) ──
    this.assets['enemy_boss'] = buildStack(
      'enemy_boss',
      84,
      84,
      35,
      1.34,
      (ctx, z, _t, w, h) => {
        const cx = w / 2;
        const cy = h / 2;
        if (z <= 6) {
          // Heavy armored gothic iron greaves with brass knee-trim
          ctx.fillStyle = '#261c29';
          drawRoundedRect(ctx, cx - 12, cy - 19, 18, 12, 4.5);
          ctx.fill();
          strokeContour(ctx, 'rgba(12, 8, 16, 0.72)', 1.2);
          drawRoundedRect(ctx, cx - 12, cy + 7, 18, 12, 4.5);
          ctx.fill();
          strokeContour(ctx, 'rgba(12, 8, 16, 0.72)', 1.2);
          if (z === 5) {
            ctx.fillStyle = '#d9a441';
            ctx.fillRect(cx + 3, cy - 17, 3, 8);
            ctx.fillRect(cx + 3, cy + 9, 3, 8);
          }
        } else if (z <= 22) {
          // Massive segmented royal-plum & gunmetal cuirass with gold rib belt
          ctx.fillStyle = z % 4 === 0 ? '#692a4c' : '#3a2d40';
          drawOctagon(ctx, cx - 1, cy, 22 + (z > 15 ? 2 : 0));
          ctx.fill();
          strokeContour(ctx, 'rgba(16, 8, 22, 0.72)', 1.35);

          // Glowing ribbed molten furnace chest core (+X)
          if (z >= 10 && z <= 19) {
            ctx.fillStyle = '#991b1b';
            ctx.beginPath();
            ctx.arc(cx + 15, cy, 8.6, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#ea580c';
            ctx.beginPath();
            ctx.arc(cx + 16, cy, 6.2, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#fef08a';
            ctx.beginPath();
            ctx.arc(cx + 16.8, cy, 3.2, 0, Math.PI * 2);
            ctx.fill();
          }

          // Twin massive tiered gilded spiked pauldrons
          if (z >= 14) {
            for (const sy of [-1, 1]) {
              const py = cy + sy * 24.5;
              ctx.fillStyle = '#e5a93c';
              ctx.beginPath();
              ctx.arc(cx - 1, py, 10.6, 0, Math.PI * 2);
              ctx.fill();
              strokeContour(ctx, 'rgba(30, 14, 6, 0.65)', 1.15);
              ctx.fillStyle = '#4e3554';
              ctx.beginPath();
              ctx.arc(cx - 1, py, 7.2, 0, Math.PI * 2);
              ctx.fill();
              if (z >= 19) {
                ctx.fillStyle = '#fde047';
                ctx.beginPath();
                ctx.arc(cx - 1, py, 3, 0, Math.PI * 2);
                ctx.fill();
              }
            }
          }

          // Heavy gauntleted war-fists with glowing ember knuckles extended forward
          if (z >= 10 && z <= 16) {
            for (const sy of [-1, 1]) {
              ctx.fillStyle = '#46384d';
              ctx.beginPath();
              ctx.arc(cx + 15, cy + sy * 22, 7.8, 0, Math.PI * 2);
              ctx.fill();
              strokeContour(ctx, 'rgba(14, 8, 20, 0.68)', 1.1);
              ctx.fillStyle = '#f97316';
              ctx.beginPath();
              ctx.arc(cx + 19.5, cy + sy * 22, 2.4, 0, Math.PI * 2);
              ctx.fill();
            }
          }
        } else if (z <= 30) {
          // Horned gothic dread helm with blazing furnace eyes
          ctx.fillStyle = z >= 29 ? '#6b5678' : '#43334d';
          ctx.beginPath();
          ctx.arc(cx + 2, cy, 13.2, 0, Math.PI * 2);
          ctx.fill();
          strokeContour(ctx, 'rgba(14, 8, 22, 0.7)', 1.2);
          if (z >= 25 && z <= 27) {
            ctx.fillStyle = '#18101c';
            ctx.fillRect(cx + 10.5, cy - 7.5, 4.5, 15);
            ctx.fillStyle = '#fde047';
            ctx.fillRect(cx + 11.8, cy - 6, 3.2, 3.4);
            ctx.fillRect(cx + 11.8, cy + 2.6, 3.2, 3.4);
          }
          // Sweeping ridged ivory-to-obsidian bull horns
          const ht = (z - 22) / 8;
          ctx.fillStyle = ht > 0.72 ? '#3d3028' : '#f2e0b6';
          for (const sy of [-1, 1]) {
            ctx.beginPath();
            ctx.arc(cx + 6 + ht * 9.5, cy + sy * (14 + ht * 12), Math.max(1.8, 4.4 * (1 - ht * 0.48)), 0, Math.PI * 2);
            ctx.fill();
            strokeContour(ctx, 'rgba(28, 16, 10, 0.55)', 0.9);
          }
        } else {
          // Gleaming spiked royal war-crown
          const cr = Math.max(2.5, 11.5 - (z - 30) * 1.9);
          ctx.fillStyle = z >= 34 ? '#fff3a1' : '#f5c249';
          drawStar(ctx, cx + 2, cy, cr, cr * 0.55, 6);
          ctx.fill();
          strokeContour(ctx, 'rgba(48, 24, 4, 0.55)', 0.9);
        }
      },
      { grain: 26, ao: 0.38 },
    );

    // ── ENEMY: WINDRUNNER / SPRINTER (dynamic emerald hooded scout with twin scarf tails & glowing jade blades) ──
    this.assets['enemy_sprinter'] = buildStack(
      'enemy_sprinter',
      48,
      48,
      19,
      1.2,
      (ctx, z, _t, w, h) => {
        const cx = w / 2;
        const cy = h / 2;
        if (z <= 4) {
          // Forward-lunging speed boots with gleaming gold winglet trims
          ctx.fillStyle = '#142b24';
          drawRoundedRect(ctx, cx - 6, cy - 7.2, 9.5, 4.8, 2);
          ctx.fill();
          drawRoundedRect(ctx, cx - 1, cy + 2.4, 9.5, 4.8, 2);
          ctx.fill();
          strokeContour(ctx, 'rgba(6, 22, 18, 0.55)', 0.9);
          ctx.fillStyle = '#f5c249';
          ctx.fillRect(cx + 1.5, cy - 6.8, 2.2, 4);
          ctx.fillRect(cx + 6.5, cy + 2.8, 2.2, 4);
        } else if (z <= 11) {
          // Whipping twin-tail emerald scarf billowing backward (-X)
          const sway = (z - 4) * 0.85;
          ctx.fillStyle = z % 2 === 0 ? '#10b981' : '#059669';
          drawRoundedRect(ctx, cx - 18.5 - sway * 0.45, cy - 5.2, 13.5, 4.2, 2);
          ctx.fill();
          drawRoundedRect(ctx, cx - 16 - sway * 0.55, cy + 1, 12.5, 4.2, 2);
          ctx.fill();
          strokeContour(ctx, 'rgba(6, 36, 28, 0.5)', 0.85);
          // Lean dark-teal ranger torso with gold belt sash
          ctx.fillStyle = z >= 9 ? '#0f766e' : '#134e4a';
          ctx.beginPath();
          ctx.ellipse(cx + 1.5, cy, 8.4, 6.8, 0, 0, Math.PI * 2);
          ctx.fill();
          strokeContour(ctx, 'rgba(6, 28, 24, 0.6)', 1.1);
          if (z === 8) {
            ctx.fillStyle = '#f5c249';
            ctx.fillRect(cx - 2, cy - 6.4, 2.4, 12.8);
          }
          // Twin curved glowing jade crescent daggers swept along flanks
          if (z >= 6 && z <= 9) {
            ctx.fillStyle = '#a7f3d0';
            for (const sy of [-1, 1]) {
              ctx.beginPath();
              ctx.moveTo(cx + 8, cy + sy * 7.8);
              ctx.lineTo(cx - 7, cy + sy * 10.6);
              ctx.lineTo(cx - 2, cy + sy * 7.2);
              ctx.closePath();
              ctx.fill();
              strokeContour(ctx, 'rgba(6, 48, 36, 0.55)', 0.8);
            }
            ctx.fillStyle = '#f5c249';
            ctx.fillRect(cx + 6.5, cy - 9.2, 2.6, 2.8);
            ctx.fillRect(cx + 6.5, cy + 6.4, 2.6, 2.8);
          }
        } else if (z <= 16) {
          // Sleek swept-back emerald hood with glowing amber speed goggles
          const ht = (z - 11) / 5;
          ctx.fillStyle = z >= 15 ? '#34d399' : '#059669';
          ctx.beginPath();
          ctx.ellipse(cx + 1.5 - ht * 4.5, cy, 7.2 - ht * 2.2, 5.8 - ht * 1.9, 0, 0, Math.PI * 2);
          ctx.fill();
          strokeContour(ctx, 'rgba(6, 32, 26, 0.58)', 0.95);
          if (z === 13) {
            ctx.fillStyle = '#0c211c';
            ctx.fillRect(cx + 4.5, cy - 4, 3.2, 8);
            ctx.fillStyle = '#fef08a';
            ctx.fillRect(cx + 5.2, cy - 3.2, 2.8, 2.4);
            ctx.fillRect(cx + 5.2, cy + 0.8, 2.8, 2.4);
          }
        } else {
          // Bright sweeping golden crest feather
          ctx.fillStyle = z === 18 ? '#fef08a' : '#f59e0b';
          drawRoundedRect(ctx, cx - 12, cy - 1.8, 10.5, 3.6, 1.8);
          ctx.fill();
        }
      },
      { grain: 6, ao: 0.28 },
    );

    // ── ENEMY: WAR BRUTE (hulking bronze-armored shieldbearer with shaggy wolf pelt, spiked shield & notched battle-axe) ──
    this.assets['enemy_brute'] = buildStack(
      'enemy_brute',
      54,
      54,
      23,
      1.26,
      (ctx, z, _t, w, h) => {
        const cx = w / 2;
        const cy = h / 2;
        if (z <= 5) {
          // Heavy iron-shod war boots
          ctx.fillStyle = '#2b1c12';
          drawRoundedRect(ctx, cx - 5.5, cy - 11, 11.5, 7.8, 2.8);
          ctx.fill();
          strokeContour(ctx, 'rgba(18, 10, 6, 0.65)', 1);
          drawRoundedRect(ctx, cx - 5.5, cy + 3.2, 11.5, 7.8, 2.8);
          ctx.fill();
          strokeContour(ctx, 'rgba(18, 10, 6, 0.65)', 1);
        } else if (z <= 14) {
          // Thick shaggy crimson-and-brown wolf pelt cape draped across shoulders (-X)
          ctx.fillStyle = z % 2 === 0 ? '#7f1d1d' : '#5e1717';
          drawRoundedRect(ctx, cx - 14.5, cy - 13, 12.5, 26, 5.5);
          ctx.fill();
          strokeContour(ctx, 'rgba(32, 8, 6, 0.62)', 1.1);
          // Broad hammered-bronze cuirass
          ctx.fillStyle = z >= 12 ? '#d97706' : z % 2 === 0 ? '#92400e' : '#b45309';
          ctx.beginPath();
          ctx.ellipse(cx - 0.5, cy, 11.2, 13.4, 0, 0, Math.PI * 2);
          ctx.fill();
          strokeContour(ctx, 'rgba(32, 14, 4, 0.68)', 1.25);

          // Heavy horned bronze shoulder pauldrons
          if (z >= 10) {
            for (const sy of [-1, 1]) {
              ctx.fillStyle = '#f59e0b';
              ctx.beginPath();
              ctx.arc(cx - 1, cy + sy * 13.2, 6, 0, Math.PI * 2);
              ctx.fill();
              strokeContour(ctx, 'rgba(32, 14, 4, 0.6)', 1);
              ctx.fillStyle = '#78350f';
              ctx.beginPath();
              ctx.arc(cx - 1, cy + sy * 13.2, 3.2, 0, Math.PI * 2);
              ctx.fill();
            }
          }
          // Huge riveted spiked oak-and-bronze war shield forward (+X)
          ctx.fillStyle = '#451a03';
          drawRoundedRect(ctx, cx + 8.5, cy - 12.2, 6.2, 24.4, 2.8);
          ctx.fill();
          ctx.fillStyle = '#f59e0b';
          drawRoundedRect(ctx, cx + 9.6, cy - 10.2, 4.2, 20.4, 2.2);
          ctx.fill();
          strokeContour(ctx, 'rgba(32, 14, 4, 0.6)', 1);
          if (z >= 8 && z <= 12) {
            ctx.fillStyle = '#e2e8f0';
            ctx.beginPath();
            ctx.moveTo(cx + 18, cy);
            ctx.lineTo(cx + 13.5, cy - 3);
            ctx.lineTo(cx + 13.5, cy + 3);
            ctx.closePath();
            ctx.fill();
          }
          // Heavy steel double-bladed battle axe on right flank
          ctx.fillStyle = '#5c3418';
          ctx.fillRect(cx - 5, cy + 13.8, 18.5, 2.6);
          ctx.fillStyle = '#dbe4ee';
          drawRoundedRect(ctx, cx + 9.5, cy + 12, 6.5, 7.2, 1.8);
          ctx.fill();
          strokeContour(ctx, 'rgba(20, 26, 34, 0.55)', 0.9);
        } else if (z <= 19) {
          // Bronze war-helm with twin curved ivory bull horns
          ctx.fillStyle = z >= 18 ? '#f59e0b' : '#b45309';
          ctx.beginPath();
          ctx.arc(cx, cy, 8.2, 0, Math.PI * 2);
          ctx.fill();
          strokeContour(ctx, 'rgba(32, 14, 4, 0.62)', 1.1);
          if (z === 17) {
            ctx.fillStyle = '#1f1005';
            ctx.fillRect(cx + 5, cy - 4.8, 3.2, 9.6);
            ctx.fillStyle = '#fef08a';
            ctx.fillRect(cx + 6, cy - 3.2, 1.8, 2);
            ctx.fillRect(cx + 6, cy + 1.2, 1.8, 2);
          }
          const ht = (z - 14) / 5;
          ctx.fillStyle = ht > 0.7 ? '#3d2814' : '#fef3c7';
          for (const sy of [-1, 1]) {
            ctx.beginPath();
            ctx.arc(cx + ht * 4, cy + sy * (8.5 + ht * 6), Math.max(1.6, 3.2 - ht * 1.4), 0, Math.PI * 2);
            ctx.fill();
            strokeContour(ctx, 'rgba(28, 16, 6, 0.5)', 0.8);
          }
        } else {
          // Bold amber horsehair war-crest
          ctx.fillStyle = z === 22 ? '#fde047' : '#f59e0b';
          drawRoundedRect(ctx, cx - 10, cy - 2.4, 15, 4.8, 2.2);
          ctx.fill();
          strokeContour(ctx, 'rgba(42, 20, 4, 0.5)', 0.85);
        }
      },
      { grain: 14, ao: 0.34 },
    );

    // ── ENEMY: RUNEPRIEST SHAMAN (teal-robed mystic healer with gold mantle & floating luminous emerald orb staff) ──
    this.assets['enemy_shaman'] = buildStack(
      'enemy_shaman',
      50,
      50,
      22,
      1.22,
      (ctx, z, _t, w, h) => {
        const cx = w / 2;
        const cy = h / 2;
        if (z <= 5) {
          // Flowing layered dark-teal robe hem inscribed with gleaming golden rune border
          const r = 12.6 - z * 0.45;
          ctx.fillStyle = z % 2 === 0 ? '#0d3b3c' : '#115e59';
          ctx.beginPath();
          ctx.arc(cx - 1, cy, r, 0, Math.PI * 2);
          ctx.fill();
          strokeContour(ctx, 'rgba(6, 32, 30, 0.6)', 1.1);
          if (z === 2 || z === 3) {
            ctx.strokeStyle = z === 3 ? '#6ee7b7' : '#f5c249';
            ctx.lineWidth = 1.6;
            ctx.stroke();
          }
        } else if (z <= 14) {
          // Tapered mystic mantle + embroidered gilded shoulder stole
          const r = 10.2 - (z - 5) * 0.28;
          ctx.fillStyle = z % 2 === 0 ? '#0d9488' : '#0f766e';
          ctx.beginPath();
          ctx.ellipse(cx - 1, cy, r * 0.94, r * 1.06, 0, 0, Math.PI * 2);
          ctx.fill();
          strokeContour(ctx, 'rgba(6, 36, 34, 0.58)', 1.1);
          if (z >= 11 && z <= 13) {
            ctx.fillStyle = '#f5c249';
            drawRoundedRect(ctx, cx - 5.5, cy - 9.2, 9, 18.4, 3);
            ctx.fill();
            strokeContour(ctx, 'rgba(42, 26, 6, 0.5)', 0.9);
          }
          // Gnarled carved oak healing staff forward-right
          ctx.fillStyle = '#713f12';
          ctx.beginPath();
          ctx.arc(cx + 10, cy + 7.2, 2.2, 0, Math.PI * 2);
          ctx.fill();
          strokeContour(ctx, 'rgba(32, 18, 6, 0.55)', 0.8);
        } else if (z <= 18) {
          // Swept pointed emerald cowl hood with glowing jade mystic eyes
          const ht = (z - 14) / 4;
          ctx.fillStyle = z >= 17 ? '#2dd4bf' : '#0f766e';
          ctx.beginPath();
          ctx.arc(cx - 1 - ht * 3.5, cy, 7.2 - ht * 2.2, 0, Math.PI * 2);
          ctx.fill();
          strokeContour(ctx, 'rgba(6, 34, 32, 0.58)', 1);
          if (z === 15) {
            ctx.fillStyle = '#0d2624';
            ctx.fillRect(cx + 2.8, cy - 4.4, 3.2, 8.8);
            ctx.fillStyle = '#a7f3d0';
            ctx.beginPath();
            ctx.arc(cx + 4.8, cy - 2.2, 1.3, 0, Math.PI * 2);
            ctx.arc(cx + 4.8, cy + 2.2, 1.3, 0, Math.PI * 2);
            ctx.fill();
          }
          // Brass staff cradle ring below orb
          if (z === 16) {
            ctx.strokeStyle = '#fde047';
            ctx.lineWidth = 1.6;
            ctx.beginPath();
            ctx.arc(cx + 10, cy + 7.2, 4.4, 0, Math.PI * 2);
            ctx.stroke();
          }
        } else {
          // Floating luminous faceted emerald crystal orb atop staff
          const ot = (z - 18) / 3;
          const or = Math.sin(ot * Math.PI) * 5.2 + 1.8;
          ctx.fillStyle = z >= 21 ? '#ecfdf5' : z === 20 ? '#6ee7b7' : '#10b981';
          drawPolygon(ctx, cx + 10, cy + 7.2, or, 6);
          ctx.fill();
          strokeContour(ctx, 'rgba(6, 78, 59, 0.65)', 0.9);
        }
      },
      { grain: 8, ao: 0.28 },
    );

    // ── ENEMY: TITAN SIEGE COLOSSUS (colossal volcanic obsidian super-boss with lava seams, fortress pauldrons & solar halo) ──
    this.assets['enemy_titan'] = buildStack(
      'enemy_titan',
      96,
      96,
      40,
      1.4,
      (ctx, z, _t, w, h) => {
        const cx = w / 2;
        const cy = h / 2;
        if (z <= 7) {
          // Colossal basalt stomping boots ringed with glowing molten magma seams
          for (const sy of [-1, 1]) {
            ctx.fillStyle = '#1c1917';
            drawRoundedRect(ctx, cx - 14, cy + sy * 15 - 7, 23, 14, 5);
            ctx.fill();
            strokeContour(ctx, 'rgba(10, 6, 6, 0.78)', 1.3);
            if (z <= 3) {
              ctx.strokeStyle = z === 3 ? '#fef08a' : '#f97316';
              ctx.lineWidth = 2;
              ctx.strokeRect(cx - 11.5, cy + sy * 15 - 4.5, 18, 9);
            }
          }
        } else if (z <= 25) {
          // Towering flared volcanic-basalt armor chassis with glowing magma vein fissures
          const flare = z > 16 ? 3.5 : 0;
          ctx.fillStyle = z % 4 === 0 ? '#4d2213' : '#262023';
          drawOctagon(ctx, cx - 1, cy, 24.5 + flare);
          ctx.fill();
          strokeContour(ctx, 'rgba(12, 8, 8, 0.78)', 1.6);

          // Glowing lava ribcage fissures around rear & sides
          if (z % 5 === 0) {
            ctx.strokeStyle = '#f97316';
            ctx.lineWidth = 2.2;
            ctx.beginPath();
            ctx.moveTo(cx - 24, cy - 8);
            ctx.lineTo(cx - 14, cy);
            ctx.lineTo(cx - 24, cy + 8);
            ctx.stroke();
          }

          // Blazing layered solar furnace core front (+X)
          if (z >= 11 && z <= 22) {
            ctx.fillStyle = '#b91c1c';
            ctx.beginPath();
            ctx.arc(cx + 16.5, cy, 10.6, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#f97316';
            ctx.beginPath();
            ctx.arc(cx + 18, cy, 7.4, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#fef08a';
            ctx.beginPath();
            ctx.arc(cx + 19, cy, 3.8, 0, Math.PI * 2);
            ctx.fill();
          }

          // Twin fortress-sized gilded shoulder bastions
          if (z >= 15) {
            for (const sy of [-1, 1]) {
              const py = cy + sy * 29;
              ctx.fillStyle = '#f59e0b';
              ctx.beginPath();
              ctx.arc(cx - 2, py, 12.8, 0, Math.PI * 2);
              ctx.fill();
              strokeContour(ctx, 'rgba(38, 18, 4, 0.72)', 1.3);
              ctx.fillStyle = '#292524';
              ctx.beginPath();
              ctx.arc(cx - 2, py, 8.6, 0, Math.PI * 2);
              ctx.fill();
              ctx.fillStyle = z >= 22 ? '#fef08a' : '#f97316';
              ctx.beginPath();
              ctx.arc(cx - 2, py, 3.6, 0, Math.PI * 2);
              ctx.fill();
            }
          }

          // Colossal magma-edged war-gauntlets extended forward
          if (z >= 11 && z <= 19) {
            for (const sy of [-1, 1]) {
              ctx.fillStyle = '#3b2b27';
              ctx.beginPath();
              ctx.arc(cx + 19, cy + sy * 27, 9.2, 0, Math.PI * 2);
              ctx.fill();
              strokeContour(ctx, 'rgba(12, 8, 8, 0.72)', 1.2);
              ctx.fillStyle = '#fde047';
              ctx.beginPath();
              ctx.arc(cx + 24, cy + sy * 27, 2.8, 0, Math.PI * 2);
              ctx.fill();
            }
          }
        } else if (z <= 33) {
          // Crowned obsidian war-mask helm with blazing visor eyes
          ctx.fillStyle = z >= 31 ? '#44363c' : '#292225';
          ctx.beginPath();
          ctx.arc(cx + 2, cy, 15.2, 0, Math.PI * 2);
          ctx.fill();
          strokeContour(ctx, 'rgba(12, 8, 8, 0.75)', 1.3);
          if (z >= 28 && z <= 30) {
            ctx.fillStyle = '#140c0a';
            ctx.fillRect(cx + 11.5, cy - 8.5, 5.2, 17);
            ctx.fillStyle = '#fef08a';
            ctx.fillRect(cx + 13, cy - 7, 4, 4.2);
            ctx.fillRect(cx + 13, cy + 2.8, 4, 4.2);
          }
          // Huge sweeping gilded-obsidian bull horns
          const ht = (z - 25) / 8;
          ctx.fillStyle = ht > 0.65 ? '#fef08a' : ht > 0.3 ? '#f59e0b' : '#78350f';
          for (const sy of [-1, 1]) {
            ctx.beginPath();
            ctx.arc(cx + 6 + ht * 11, cy + sy * (17 + ht * 15), Math.max(2, 5.2 * (1 - ht * 0.42)), 0, Math.PI * 2);
            ctx.fill();
            strokeContour(ctx, 'rgba(30, 14, 4, 0.6)', 0.95);
          }
        } else {
          // Radiant floating 8-point gilded solar halo crest at apex
          const ht = (z - 33) / 6;
          const cr = Math.max(3, 15.5 * (1 - ht * 0.72));
          ctx.fillStyle = z >= 37 ? '#fffbeb' : z >= 35 ? '#fde047' : '#f59e0b';
          drawStar(ctx, cx + 2, cy, cr, cr * 0.56, 8);
          ctx.fill();
          strokeContour(ctx, 'rgba(66, 32, 4, 0.55)', 0.9);
        }
      },
      { grain: 30, ao: 0.4 },
    );

    // ── ENEMY: BROODMOTHER SPLITTER (plum-armored beetle queen carrying glowing violet egg pods) ──
    this.assets['enemy_splitter'] = buildStack(
      'enemy_splitter',
      54,
      54,
      20,
      1.2,
      (ctx, z, _t, w, h) => {
        const cx = w / 2;
        const cy = h / 2;
        if (z <= 4) {
          ctx.strokeStyle = '#3b0764';
          ctx.lineWidth = 2.6;
          ctx.lineCap = 'round';
          for (const ox of [-7, 0, 7]) {
            for (const sy of [-1, 1]) {
              ctx.beginPath();
              ctx.moveTo(cx + ox, cy + sy * 8);
              ctx.lineTo(cx + ox + (ox === 0 ? 0 : ox > 0 ? 2 : -2), cy + sy * 15);
              ctx.stroke();
            }
          }
        } else if (z <= 13) {
          const flare = z < 9 ? 1.5 : 0;
          ctx.fillStyle = z >= 11 ? '#9333ea' : z % 2 === 0 ? '#581c87' : '#6b21a8';
          ctx.beginPath();
          ctx.ellipse(cx - 1.5, cy, 13.5 + flare * 0.6, 12.2 + flare * 0.6, 0, 0, Math.PI * 2);
          ctx.fill();
          strokeContour(ctx, 'rgba(28, 6, 44, 0.66)', 1.2);
          if (z >= 6 && z <= 9) {
            ctx.fillStyle = '#f59e0b';
            for (const sy of [-1, 1]) {
              ctx.beginPath();
              ctx.moveTo(cx + 11, cy + sy * 5.2);
              ctx.lineTo(cx + 17.5, cy + sy * 2.2);
              ctx.lineTo(cx + 11, cy + sy * 1.4);
              ctx.closePath();
              ctx.fill();
            }
          }
          if (z === 10) {
            ctx.fillStyle = '#fef08a';
            ctx.beginPath();
            ctx.arc(cx + 10.5, cy - 3.6, 1.8, 0, Math.PI * 2);
            ctx.arc(cx + 10.5, cy + 3.6, 1.8, 0, Math.PI * 2);
            ctx.fill();
          }
        } else {
          const et = (z - 13) / 6;
          const pr = Math.max(1.6, Math.sin(et * Math.PI) * 5.2 + 1.4);
          const pods = [
            { ox: -5.5, oy: -4.2 },
            { ox: -5.5, oy: 4.2 },
            { ox: 1.5, oy: 0 },
          ];
          for (const p of pods) {
            ctx.fillStyle = z >= 18 ? '#fae8ff' : z >= 16 ? '#f0abfc' : '#d946ef';
            ctx.beginPath();
            ctx.arc(cx + p.ox, cy + p.oy, pr, 0, Math.PI * 2);
            ctx.fill();
            strokeContour(ctx, 'rgba(64, 12, 74, 0.5)', 0.85);
          }
        }
      },
      { grain: 10, ao: 0.28 },
    );

    // ── ENEMY: PHANTOM WRAITH (hovering ethereal indigo-cyan spirit flanker with trailing cloak wisps) ──
    this.assets['enemy_wraith'] = buildStack(
      'enemy_wraith',
      48,
      48,
      24,
      1.18,
      (ctx, z, _t, w, h) => {
        const cx = w / 2;
        const cy = h / 2;
        if (z <= 5) {
          ctx.fillStyle = z % 2 === 0 ? 'rgba(56, 189, 248, 0.62)' : 'rgba(99, 102, 241, 0.68)';
          ctx.beginPath();
          ctx.ellipse(cx - 5 - (5 - z) * 1.1, cy, 8.5, 6.2 - z * 0.2, 0, 0, Math.PI * 2);
          ctx.fill();
        } else if (z <= 15) {
          const r = 9.5 - (z - 5) * 0.25;
          ctx.fillStyle = z >= 13 ? '#4338ca' : z % 2 === 0 ? '#1e1b4b' : '#312e81';
          ctx.beginPath();
          ctx.ellipse(cx - 1, cy, r * 1.08, r * 0.96, 0, 0, Math.PI * 2);
          ctx.fill();
          strokeContour(ctx, 'rgba(56, 189, 248, 0.52)', 1.05);
          if (z >= 10 && z <= 13) {
            for (const sy of [-1, 1]) {
              ctx.fillStyle = '#38bdf8';
              drawRoundedRect(ctx, cx - 2, cy + sy * 9 - 2, 13, 3.8, 1.8);
              ctx.fill();
            }
          }
        } else if (z <= 21) {
          const ht = (z - 15) / 6;
          ctx.fillStyle = z >= 19 ? '#67e8f9' : '#3730a3';
          ctx.beginPath();
          ctx.arc(cx - ht * 4, cy, Math.max(2.2, 7.2 - ht * 3.4), 0, Math.PI * 2);
          ctx.fill();
          strokeContour(ctx, 'rgba(14, 165, 233, 0.55)', 0.9);
          if (z === 17) {
            ctx.fillStyle = '#e0f2fe';
            ctx.beginPath();
            ctx.arc(cx + 4.4, cy, 4.2, -Math.PI * 0.45, Math.PI * 0.45);
            ctx.fill();
            ctx.fillStyle = '#0891b2';
            ctx.beginPath();
            ctx.arc(cx + 5.6, cy - 1.8, 1.3, 0, Math.PI * 2);
            ctx.arc(cx + 5.6, cy + 1.8, 1.3, 0, Math.PI * 2);
            ctx.fill();
          }
        } else {
          ctx.fillStyle = z === 23 ? '#ecfeff' : '#38bdf8';
          ctx.beginPath();
          ctx.arc(cx - 2, cy, 3.2, 0, Math.PI * 2);
          ctx.fill();
        }
      },
      { grain: 6, ao: 0.16 },
    );

    // ── ENEMY: SHIELDBEARER BULWARK (steel bastion knight wielding a wide curved cyan energy kite shield) ──
    this.assets['enemy_bulwark'] = buildStack(
      'enemy_bulwark',
      54,
      54,
      23,
      1.24,
      (ctx, z, _t, w, h) => {
        const cx = w / 2;
        const cy = h / 2;
        if (z <= 5) {
          ctx.fillStyle = '#1e293b';
          drawRoundedRect(ctx, cx - 5, cy - 10, 10, 7, 2.5);
          ctx.fill();
          drawRoundedRect(ctx, cx - 5, cy + 3, 10, 7, 2.5);
          ctx.fill();
        } else if (z <= 15) {
          ctx.fillStyle = z >= 13 ? '#64748b' : z % 2 === 0 ? '#334155' : '#475569';
          ctx.beginPath();
          ctx.ellipse(cx - 2, cy, 10.6, 12.6, 0, 0, Math.PI * 2);
          ctx.fill();
          strokeContour(ctx, 'rgba(15, 23, 42, 0.72)', 1.2);
          if (z >= 10) {
            for (const sy of [-1, 1]) {
              ctx.fillStyle = '#94a3b8';
              ctx.beginPath();
              ctx.arc(cx - 2, cy + sy * 12.2, 5.2, 0, Math.PI * 2);
              ctx.fill();
              ctx.fillStyle = '#22d3ee';
              ctx.beginPath();
              ctx.arc(cx - 2, cy + sy * 12.2, 2.4, 0, Math.PI * 2);
              ctx.fill();
            }
          }
          ctx.fillStyle = '#0e7490';
          drawRoundedRect(ctx, cx + 8, cy - 14.5, 6.2, 29, 3.2);
          ctx.fill();
          ctx.fillStyle = z >= 12 ? '#67e8f9' : '#06b6d4';
          drawRoundedRect(ctx, cx + 9.2, cy - 12.5, 4.2, 25, 2.4);
          ctx.fill();
          strokeContour(ctx, 'rgba(8, 51, 68, 0.7)', 1.0);
          if (z >= 9 && z <= 12) {
            ctx.fillStyle = '#ecfeff';
            ctx.fillRect(cx + 12.2, cy - 3.5, 2.4, 7);
          }
        } else if (z <= 20) {
          ctx.fillStyle = z >= 19 ? '#cbd5e1' : '#64748b';
          ctx.beginPath();
          ctx.arc(cx - 1, cy, 7.6, 0, Math.PI * 2);
          ctx.fill();
          strokeContour(ctx, 'rgba(15, 23, 42, 0.65)', 1.1);
          if (z === 17) {
            ctx.fillStyle = '#0f172a';
            ctx.fillRect(cx + 3.5, cy - 4.4, 3.2, 8.8);
            ctx.fillStyle = '#67e8f9';
            ctx.fillRect(cx + 4.8, cy - 3.6, 1.8, 7.2);
          }
        } else {
          ctx.fillStyle = z === 22 ? '#cffafe' : '#06b6d4';
          drawRoundedRect(ctx, cx - 7, cy - 2, 12, 4, 2);
          ctx.fill();
        }
      },
      { grain: 10, ao: 0.3 },
    );

    // ── ENEMY: WARLORD BANNERMAN (crimson-and-gold champion bearing a tall fluttering scarlet war standard) ──
    this.assets['enemy_warlord'] = buildStack(
      'enemy_warlord',
      58,
      58,
      28,
      1.28,
      (ctx, z, _t, w, h) => {
        const cx = w / 2;
        const cy = h / 2;
        if (z <= 5) {
          ctx.fillStyle = '#450a0a';
          drawRoundedRect(ctx, cx - 5.5, cy - 11.5, 11.5, 7.8, 2.6);
          ctx.fill();
          drawRoundedRect(ctx, cx - 5.5, cy + 3.7, 11.5, 7.8, 2.6);
          ctx.fill();
        } else if (z <= 16) {
          ctx.fillStyle = z % 2 === 0 ? '#991b1b' : '#b91c1c';
          drawRoundedRect(ctx, cx - 15, cy - 13.5, 12, 27, 4.5);
          ctx.fill();
          ctx.fillStyle = z >= 14 ? '#f59e0b' : z % 2 === 0 ? '#7f1d1d' : '#dc2626';
          ctx.beginPath();
          ctx.ellipse(cx, cy, 11.6, 13.8, 0, 0, Math.PI * 2);
          ctx.fill();
          strokeContour(ctx, 'rgba(42, 8, 8, 0.7)', 1.25);
          if (z >= 11) {
            for (const sy of [-1, 1]) {
              ctx.fillStyle = '#fbbf24';
              ctx.beginPath();
              ctx.arc(cx - 1, cy + sy * 14, 6.2, 0, Math.PI * 2);
              ctx.fill();
              strokeContour(ctx, 'rgba(48, 22, 4, 0.65)', 1.0);
            }
          }
          ctx.fillStyle = '#d4a147';
          ctx.beginPath();
          ctx.arc(cx - 9.5, cy + 10.5, 2.4, 0, Math.PI * 2);
          ctx.fill();
        } else if (z <= 21) {
          ctx.fillStyle = z >= 20 ? '#fde047' : '#d97706';
          ctx.beginPath();
          ctx.arc(cx + 0.5, cy, 8.2, 0, Math.PI * 2);
          ctx.fill();
          strokeContour(ctx, 'rgba(42, 18, 4, 0.65)', 1.1);
          if (z === 18) {
            ctx.fillStyle = '#1f0b08';
            ctx.fillRect(cx + 5, cy - 4.8, 3.2, 9.6);
            ctx.fillStyle = '#fde047';
            ctx.fillRect(cx + 6, cy - 3.2, 1.8, 2);
            ctx.fillRect(cx + 6, cy + 1.2, 1.8, 2);
          }
          ctx.fillStyle = '#eab308';
          ctx.beginPath();
          ctx.arc(cx - 9.5, cy + 10.5, 2.1, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillStyle = '#fde047';
          ctx.beginPath();
          ctx.arc(cx - 9.5, cy + 10.5, 2.4, 0, Math.PI * 2);
          ctx.fill();
          if (z >= 22 && z <= 26) {
            ctx.fillStyle = z === 24 ? '#fde047' : '#ef4444';
            drawRoundedRect(ctx, cx - 22, cy + 8.5, 13, 4.2, 1.6);
            ctx.fill();
            strokeContour(ctx, 'rgba(64, 12, 8, 0.55)', 0.85);
          }
        }
      },
      { grain: 12, ao: 0.34 },
    );

    // ── SCENERY: REALISTIC CONIFER PINES (bright sunlit serrated needle boughs + bark trunk) ──
    const makePine = (name: string, darkHex: string, midHex: string, tipHex: string, hSlices: number) =>
      buildStack(
        name,
        56,
        56,
        hSlices,
        1.32,
        (ctx, z, t, w, h) => {
          const cx = w / 2;
          const cy = h / 2;
          if (z <= 5) {
            // Textured flared bark trunk + needle litter ring & tiny fallen cones
            if (z === 0) {
              ctx.fillStyle = 'rgba(54, 44, 24, 0.36)';
              ctx.beginPath();
              ctx.arc(cx, cy, 13, 0, Math.PI * 2);
              ctx.fill();
              ctx.fillStyle = '#755031';
              ctx.beginPath();
              ctx.arc(cx + 8.5, cy + 5.5, 1.9, 0, Math.PI * 2);
              ctx.arc(cx - 8, cy + 6, 1.6, 0, Math.PI * 2);
              ctx.fill();
            }
            ctx.fillStyle = z % 2 === 0 ? '#694429' : '#53351f';
            ctx.beginPath();
            ctx.arc(cx, cy, 5.8 - z * 0.3, 0, Math.PI * 2);
            ctx.fill();
          } else {
            const bt = (z - 5) / Math.max(1, hSlices - 6);
            // Natural tiered alpine pine silhouette (wavy bough shelves tapering to a crisp crown)
            const shelf = Math.sin(bt * Math.PI * 5.4) * 2.4;
            const r = Math.max(2.1, (1 - bt * 0.88) * 20.5 + shelf);
            const col = bt > 0.72 ? tipHex : bt > 0.32 ? midHex : darkHex;
            ctx.fillStyle = adjustHexBrightness(col, 0.92 + (z % 3) * 0.06);
            ctx.beginPath();
            const spikes = 11;
            for (let i = 0; i < spikes * 2; i++) {
              const a = (i * Math.PI) / spikes + z * 0.38;
              const pr = r * (i % 2 === 0 ? 1.06 : 0.66);
              const px = cx + Math.cos(a) * pr;
              const py = cy + Math.sin(a) * pr;
              if (i === 0) ctx.moveTo(px, py);
              else ctx.lineTo(px, py);
            }
            ctx.closePath();
            ctx.fill();
            // Subtle sunlit edge rim (no heavy dark crust!)
            if (bt > 0.2 && z % 2 === 0) {
              strokeContour(ctx, 'rgba(16, 40, 22, 0.16)', 0.75);
            }
            // Inner soft bough occlusion core
            if (t < 0.85) {
              ctx.fillStyle = 'rgba(16, 38, 22, 0.2)';
              ctx.beginPath();
              ctx.arc(cx, cy, r * 0.42, 0, Math.PI * 2);
              ctx.fill();
            }
            // Sunlit northwest needle crest highlight
            if (bt > 0.2) {
              ctx.fillStyle = adjustHexBrightness(tipHex, 1.18);
              ctx.beginPath();
              ctx.arc(cx - r * 0.22, cy - r * 0.2, Math.max(1.3, r * 0.26), 0, Math.PI * 2);
              ctx.fill();
            }
          }
        },
        { grain: 12, ao: 0.3 },
      );

    this.assets['pineA'] = makePine('pineA', '#215230', '#367c46', '#6ec05e', 29);
    this.assets['pineB'] = makePine('pineB', '#1c4736', '#2e694f', '#58a876', 26);

    // ── SCENERY: REALISTIC BROAD OAK (buttress roots, vibrant sunlit multi-lobe canopy) ──
    this.assets['oak'] = buildStack(
      'oak',
      62,
      62,
      27,
      1.3,
      (ctx, z, _t, w, h) => {
        const cx = w / 2;
        const cy = h / 2;
        if (z <= 7) {
          if (z === 0) {
            ctx.fillStyle = 'rgba(54, 78, 32, 0.34)';
            ctx.beginPath();
            ctx.arc(cx, cy, 13.5, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.fillStyle = z % 2 === 0 ? '#704a2d' : '#593922';
          if (z <= 2) {
            const rf = 10.6 - z * 1.5;
            for (let i = 0; i < 4; i++) {
              const a = (i * Math.PI) / 2 + 0.4;
              ctx.beginPath();
              ctx.ellipse(cx + Math.cos(a) * 4.2, cy + Math.sin(a) * 4.2, rf * 0.88, 3.8, a, 0, Math.PI * 2);
              ctx.fill();
            }
          }
          ctx.beginPath();
          ctx.arc(cx, cy, 6.4 - z * 0.22, 0, Math.PI * 2);
          ctx.fill();
        } else {
          const ct = (z - 7) / 19;
          const r = Math.sin(ct * Math.PI) * 17.2 + 4.1;
          const col = ct > 0.68 ? '#94cc4f' : ct > 0.34 ? '#55943c' : '#356a29';
          ctx.fillStyle = adjustHexBrightness(col, 0.94 + (z % 2) * 0.08);
          ctx.beginPath();
          ctx.arc(cx, cy, r * 0.88, 0, Math.PI * 2);
          ctx.arc(cx - r * 0.52, cy - r * 0.26, r * 0.66, 0, Math.PI * 2);
          ctx.arc(cx + r * 0.48, cy + r * 0.22, r * 0.62, 0, Math.PI * 2);
          ctx.arc(cx + r * 0.22, cy - r * 0.48, r * 0.58, 0, Math.PI * 2);
          ctx.arc(cx - r * 0.28, cy + r * 0.46, r * 0.56, 0, Math.PI * 2);
          ctx.fill();
          if (ct > 0.56) {
            ctx.fillStyle = ct > 0.78 ? '#ccf084' : '#add962';
            ctx.beginPath();
            ctx.arc(cx - r * 0.28, cy - r * 0.26, r * 0.42, 0, Math.PI * 2);
            ctx.arc(cx + r * 0.22, cy - r * 0.32, r * 0.26, 0, Math.PI * 2);
            ctx.fill();
          }
          if (ct < 0.28) {
            ctx.fillStyle = 'rgba(20, 44, 18, 0.22)';
            ctx.beginPath();
            ctx.arc(cx + r * 0.24, cy + r * 0.28, r * 0.42, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      },
      { grain: 14, ao: 0.3 },
    );

    // ── SCENERY: STRATIFIED LIMESTONE BOULDER (bright sunlit facets, moss cushions & scree pebbles) ──
    this.assets['boulder'] = buildStack(
      'boulder',
      60,
      60,
      20,
      1.3,
      (ctx, z, t, w, h) => {
        const cx = w / 2;
        const cy = h / 2;
        if (z <= 1) {
          ctx.fillStyle = '#8b8377';
          for (const [px, py, pr] of [
            [cx + 21.5, cy + 12.5, 3.6],
            [cx - 20.5, cy + 14.5, 3.1],
            [cx - 17.5, cy - 15.5, 2.7],
            [cx + 15, cy - 17, 2.3],
          ] as const) {
            ctx.beginPath();
            ctx.arc(px, py, pr, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        const r = (1 - t * 0.42) * 23.5;
        const stepOffset = Math.floor(z / 4) * 1.1;
        // Clean warm sunlit limestone tones (high readability against green meadow!)
        ctx.fillStyle = t > 0.82 ? '#7ea850' : t > 0.54 ? '#cbc3b4' : t > 0.24 ? '#a8a092' : '#7b7469';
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
        if (z === 0 || z % 4 === 0) {
          strokeContour(ctx, 'rgba(42, 38, 32, 0.22)', 0.9);
        }
        // Crisp sunlit top-left limestone bevel
        if (t > 0.36 && t <= 0.82) {
          ctx.fillStyle = 'rgba(255, 248, 232, 0.34)';
          ctx.beginPath();
          ctx.arc(cx - r * 0.28, cy - r * 0.26, r * 0.4, 0, Math.PI * 2);
          ctx.fill();
        }
        // Subtle rock strata fracture line
        if (z >= 4 && z <= 13 && z % 3 === 0) {
          ctx.strokeStyle = 'rgba(48, 42, 36, 0.3)';
          ctx.lineWidth = 1.1;
          ctx.beginPath();
          ctx.moveTo(cx - r * 0.5, cy - 2);
          ctx.lineTo(cx - 1, cy + 2);
          ctx.lineTo(cx + r * 0.4, cy + 5);
          ctx.stroke();
        }
        // Asymmetrical lush moss cushion clinging to north edge
        if (z >= 14 && z <= 18) {
          ctx.fillStyle = z >= 17 ? '#92c752' : '#65963c';
          ctx.beginPath();
          ctx.arc(cx - r * 0.34, cy - r * 0.38, Math.max(2, r * 0.34), 0, Math.PI * 2);
          ctx.arc(cx + r * 0.08, cy - r * 0.44, Math.max(1.5, r * 0.24), 0, Math.PI * 2);
          ctx.fill();
        }
      },
      { grain: 20, ao: 0.28 },
    );

    // ── SCENERY: WROUGHT-IRON LANTERN POST (stone plinth, flanged hood, warm brass cage) ──
    this.assets['lantern'] = buildStack(
      'lantern',
      30,
      30,
      19,
      1.18,
      (ctx, z, _t, w, h) => {
        const cx = w / 2;
        const cy = h / 2;
        if (z <= 2) {
          ctx.fillStyle = z === 2 ? '#9c9385' : '#7d7569';
          drawOctagon(ctx, cx, cy, 5.8 - z * 0.8);
          ctx.fill();
        } else if (z <= 11) {
          ctx.fillStyle = z === 7 ? '#d4a644' : '#3d332c';
          ctx.beginPath();
          ctx.arc(cx, cy, z === 7 ? 3.2 : 2.5, 0, Math.PI * 2);
          ctx.fill();
        } else if (z <= 15) {
          ctx.fillStyle = '#f59e0b';
          ctx.beginPath();
          ctx.arc(cx, cy, 4.9, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#fef9c3';
          ctx.beginPath();
          ctx.arc(cx, cy, 3.2, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillStyle = z === 18 ? '#e5b84b' : '#2e2925';
          drawOctagon(ctx, cx, cy, Math.max(1.6, 6.2 - (z - 16) * 1.9));
          ctx.fill();
        }
      },
      { directional: false, ao: 0.22 },
    );

    // ── SCENERY: RIVERBANK REEDS & CATTAILS ──
    this.assets['reeds'] = buildStack(
      'reeds',
      36,
      36,
      13,
      1.22,
      (ctx, z, t, w, h) => {
        const cx = w / 2;
        const cy = h / 2;
        const sway = t * 2.4;
        const stalks = [
          [-6.5, -2, true],
          [5.5, 3.5, true],
          [1.5, -7.5, false],
          [-2.5, 6.5, false],
          [7, -4.5, false],
        ] as const;
        for (const [ox, oy, head] of stalks) {
          const sx = cx + ox + sway * (ox > 0 ? 0.6 : 1);
          const sy = cy + oy;
          const isHead = head && z >= 8 && z <= 11;
          ctx.fillStyle = isHead ? (z === 11 ? '#8c5a32' : '#633c1f') : t > 0.55 ? '#78b856' : '#457c35';
          ctx.beginPath();
          ctx.arc(sx, sy, isHead ? 2.6 : 1.6, 0, Math.PI * 2);
          ctx.fill();
        }
      },
      { directional: true, ao: 0.22 },
    );

    // ── SCENERY: WOODEN STUMP (bark ridges + concentric growth rings + moss tuft & split crack) ──
    this.assets['stump'] = buildStack(
      'stump',
      36,
      36,
      9,
      1.25,
      (ctx, z, _t, w, h) => {
        const cx = w / 2;
        const cy = h / 2;
        if (z < 7) {
          ctx.fillStyle = z % 2 === 0 ? '#734d2e' : '#5c3c24';
          drawPolygon(ctx, cx, cy, 9.8 - z * 0.44, 9);
          ctx.fill();
          if (z <= 2) {
            ctx.fillStyle = '#6da345';
            ctx.beginPath();
            ctx.arc(cx - 7.5, cy + 4.5, 2.8, 0, Math.PI * 2);
            ctx.fill();
          }
        } else {
          ctx.fillStyle = '#e0be8e';
          ctx.beginPath();
          ctx.arc(cx, cy, 7.2, 0, Math.PI * 2);
          ctx.fill();
          strokeContour(ctx, 'rgba(62, 38, 18, 0.36)', 0.85);
          ctx.strokeStyle = '#a87d4b';
          ctx.lineWidth = 0.95;
          ctx.beginPath();
          ctx.arc(cx, cy, 4.7, 0, Math.PI * 2);
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(cx, cy, 2.3, 0, Math.PI * 2);
          ctx.stroke();
          ctx.strokeStyle = 'rgba(72, 44, 20, 0.48)';
          ctx.beginPath();
          ctx.moveTo(cx, cy);
          ctx.lineTo(cx + 5.2, cy + 2.6);
          ctx.stroke();
        }
      },
      { grain: 8, ao: 0.28 },
    );

    // ── SCENERY: COOL BLUE-SPRUCE PINE (River Gorge) ──
    this.assets['pineSpruce'] = makePine('pineSpruce', '#194549', '#276d70', '#5eb8aa', 30);

    // ── SCENERY: GOLDEN AUTUMN BIRCH/MAPLE (Twin Bastions) ──
    this.assets['autumn_tree'] = buildStack(
      'autumn_tree',
      62,
      62,
      27,
      1.3,
      (ctx, z, _t, w, h) => {
        const cx = w / 2;
        const cy = h / 2;
        if (z <= 7) {
          if (z === 0) {
            ctx.fillStyle = 'rgba(194, 98, 28, 0.38)';
            ctx.beginPath();
            ctx.arc(cx, cy, 14, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.fillStyle = z % 2 === 0 ? '#ede6d8' : '#d9cfc0';
          if (z <= 2) {
            for (let i = 0; i < 4; i++) {
              const a = (i * Math.PI) / 2 + 0.35;
              ctx.beginPath();
              ctx.ellipse(cx + Math.cos(a) * 4.2, cy + Math.sin(a) * 4.2, 8.6 - z * 1.4, 3.4, a, 0, Math.PI * 2);
              ctx.fill();
            }
          }
          ctx.beginPath();
          ctx.arc(cx, cy, 5.6 - z * 0.2, 0, Math.PI * 2);
          ctx.fill();
          if (z % 2 === 1) {
            ctx.fillStyle = '#52473a';
            ctx.fillRect(cx - 2.4, cy - 1, 3.4, 1.4);
          }
        } else {
          const ct = (z - 7) / 19;
          const r = Math.sin(ct * Math.PI) * 17 + 3.9;
          const col = ct > 0.7 ? '#facc15' : ct > 0.4 ? '#f97316' : '#c2410c';
          ctx.fillStyle = adjustHexBrightness(col, 0.94 + (z % 2) * 0.08);
          ctx.beginPath();
          ctx.arc(cx, cy, r * 0.86, 0, Math.PI * 2);
          ctx.arc(cx - r * 0.52, cy - r * 0.24, r * 0.64, 0, Math.PI * 2);
          ctx.arc(cx + r * 0.46, cy + r * 0.26, r * 0.6, 0, Math.PI * 2);
          ctx.arc(cx + r * 0.2, cy - r * 0.46, r * 0.56, 0, Math.PI * 2);
          ctx.arc(cx - r * 0.26, cy + r * 0.44, r * 0.54, 0, Math.PI * 2);
          ctx.fill();
          if (ct > 0.6) {
            ctx.fillStyle = ct > 0.8 ? '#fef08a' : '#fde047';
            ctx.beginPath();
            ctx.arc(cx - r * 0.24, cy - r * 0.24, r * 0.46, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      },
      { grain: 14, ao: 0.28 },
    );

    // ── SCENERY: SLENDER HIGHLAND CYPRESS (Twin Bastions) ──
    this.assets['cypress'] = buildStack(
      'cypress',
      42,
      42,
      31,
      1.25,
      (ctx, z, _t, w, h) => {
        const cx = w / 2;
        const cy = h / 2;
        if (z <= 4) {
          ctx.fillStyle = z % 2 === 0 ? '#6e4c2e' : '#573b24';
          ctx.beginPath();
          ctx.arc(cx, cy, 4.1 - z * 0.2, 0, Math.PI * 2);
          ctx.fill();
        } else {
          const ct = (z - 4) / 26;
          const r = Math.max(1.6, Math.sin(Math.pow(ct, 0.72) * Math.PI) * 10 + (1 - ct) * 2.3);
          ctx.fillStyle = ct > 0.7 ? '#7cb854' : ct > 0.34 ? '#44783b' : '#284d26';
          ctx.beginPath();
          const lobes = 7;
          for (let i = 0; i < lobes * 2; i++) {
            const a = (i * Math.PI) / lobes + z * 0.35;
            const pr = r * (i % 2 === 0 ? 1.06 : 0.78);
            const px = cx + Math.cos(a) * pr;
            const py = cy + Math.sin(a) * pr;
            if (i === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.closePath();
          ctx.fill();
          if (ct > 0.42) {
            ctx.fillStyle = 'rgba(200, 238, 144, 0.38)';
            ctx.beginPath();
            ctx.arc(cx - r * 0.26, cy - r * 0.24, Math.max(1.2, r * 0.3), 0, Math.PI * 2);
            ctx.fill();
          }
        }
      },
      { grain: 10, ao: 0.3 },
    );

    // ── SCENERY: CARVED SANDSTONE RUIN PILLAR (Twin Bastions anchor) ──
    this.assets['pillar'] = buildStack(
      'pillar',
      62,
      62,
      27,
      1.35,
      (ctx, z, _t, w, h) => {
        const cx = w / 2;
        const cy = h / 2;
        if (z <= 3) {
          if (z <= 1) {
            ctx.fillStyle = '#a8926e';
            for (const [rx, ry, rr] of [
              [cx + 21.5, cy + 13.5, 3.8],
              [cx - 21.5, cy - 11.5, 3.1],
              [cx - 18.5, cy + 16.5, 2.7],
            ] as const) {
              ctx.beginPath();
              ctx.arc(rx, ry, rr, 0, Math.PI * 2);
              ctx.fill();
            }
          }
          const s = 21.5 - z * 1.4;
          ctx.fillStyle = z === 3 ? '#e3cea6' : '#c0a87e';
          ctx.beginPath();
          ctx.roundRect(cx - s, cy - s, s * 2, s * 2, 3);
          ctx.fill();
          strokeContour(ctx, 'rgba(72, 50, 26, 0.28)', 0.9);
          ctx.strokeStyle = 'rgba(72, 52, 28, 0.26)';
          ctx.lineWidth = 1.2;
          ctx.strokeRect(cx - s + 3, cy - s + 3, (s - 3) * 2, (s - 3) * 2);
        } else if (z <= 20) {
          const isGoldBand = z === 6 || z === 18;
          const r = isGoldBand ? 14.6 : 12.8 + (z === 4 ? 1.8 : 0);
          ctx.fillStyle = isGoldBand
            ? '#f0bc48'
            : z % 4 === 0
              ? '#c9b186'
              : '#e8d4ac';
          drawOctagon(ctx, cx, cy, r);
          ctx.fill();
          if (isGoldBand || z % 4 === 0) {
            strokeContour(ctx, 'rgba(68, 46, 22, 0.26)', 0.85);
          }
          if (!isGoldBand) {
            ctx.fillStyle = 'rgba(84, 62, 36, 0.22)';
            for (let i = 0; i < 8; i++) {
              const a = (i * Math.PI) / 4;
              ctx.beginPath();
              ctx.arc(cx + Math.cos(a) * (r - 0.9), cy + Math.sin(a) * (r - 0.9), 1.45, 0, Math.PI * 2);
              ctx.fill();
            }
          }
          if (z >= 10 && z <= 14) {
            ctx.strokeStyle = 'rgba(68, 48, 26, 0.32)';
            ctx.lineWidth = 1.1;
            ctx.beginPath();
            ctx.moveTo(cx - 8, cy + 4);
            ctx.lineTo(cx + 6, cy - 3);
            ctx.stroke();
          }
        } else {
          const ct = (z - 21) / 5;
          const s = 14.5 + Math.min(3.2, z - 21);
          ctx.fillStyle = z >= 25 ? '#f7ebd0' : z >= 23 ? '#e8d1a4' : '#d2b482';
          ctx.beginPath();
          ctx.roundRect(cx - s, cy - s, s * 2, s * 2, 2.8);
          ctx.fill();
          strokeContour(ctx, 'rgba(72, 48, 24, 0.28)', 0.9);
          ctx.strokeStyle = 'rgba(82, 56, 28, 0.28)';
          ctx.lineWidth = 1.1;
          ctx.strokeRect(cx - s + 2.4, cy - s + 2.4, (s - 2.4) * 2, (s - 2.4) * 2);
          if (ct >= 0.55) {
            ctx.fillStyle = '#6ea046';
            ctx.beginPath();
            ctx.arc(cx - s + 4.5, cy - s + 4.5, 4.4, 0, Math.PI * 2);
            ctx.arc(cx - s + 8.8, cy - s + 3.2, 2.8, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#b57b28';
            ctx.beginPath();
            ctx.arc(cx, cy, 7.6, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#facc15';
            ctx.beginPath();
            ctx.arc(cx, cy, 5.9, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#fef9c3';
            ctx.beginPath();
            ctx.arc(cx - 1.5, cy - 1.5, 2.6, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      },
      { grain: 14, ao: 0.28 },
    );

    // ── SCENERY: STRATIFIED SLATE CRAG (River Gorge anchor — crisp sunlit blue-slate planes) ──
    this.assets['canyon_rock'] = buildStack(
      'canyon_rock',
      62,
      62,
      24,
      1.32,
      (ctx, z, t, w, h) => {
        const cx = w / 2;
        const cy = h / 2;
        if (z <= 1) {
          ctx.fillStyle = '#536873';
          for (const [rx, ry, rr] of [
            [cx + 22.5, cy + 12.5, 4.0],
            [cx - 21.5, cy + 11.5, 3.4],
            [cx - 16.5, cy - 16.5, 2.9],
          ] as const) {
            ctx.beginPath();
            ctx.arc(rx, ry, rr, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        const tier = Math.floor(z / 5);
        const r = (1 - t * 0.36) * 24 - (z % 5 === 0 ? 0.8 : 0);
        const col =
          t > 0.84
            ? '#52a386'
            : t > 0.62
              ? '#8ba1ad'
              : t > 0.32
                ? '#687e8a'
                : '#4a5a63';
        ctx.fillStyle = adjustHexBrightness(col, 0.94 + (z % 3) * 0.05);
        ctx.beginPath();
        const pts = 8;
        for (let i = 0; i < pts; i++) {
          const a = (i * Math.PI * 2) / pts + tier * 0.14;
          const crag = 0.78 + hash2(i + 5, tier + 2) * 0.38;
          const px = cx + Math.cos(a) * r * crag;
          const py = cy + Math.sin(a) * r * crag;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();
        if (z === 0 || z % 5 === 0) {
          strokeContour(ctx, 'rgba(20, 32, 38, 0.24)', 0.9);
        }
        if (t > 0.38 && t <= 0.84) {
          ctx.fillStyle = 'rgba(220, 238, 246, 0.28)';
          ctx.beginPath();
          ctx.arc(cx - r * 0.28, cy - r * 0.26, r * 0.38, 0, Math.PI * 2);
          ctx.fill();
        }
        if (z >= 4 && z <= 19 && z % 4 === 0) {
          ctx.strokeStyle = 'rgba(20, 32, 40, 0.32)';
          ctx.lineWidth = 1.15;
          ctx.beginPath();
          ctx.moveTo(cx - r * 0.6, cy - 1);
          ctx.lineTo(cx + r * 0.55, cy + 4);
          ctx.stroke();
        }
      },
      { grain: 16, ao: 0.3 },
    );

    // ── SCENERY: STONE & IRON FIRE BRAZIER (animated glow in renderer) ──
    this.assets['brazier'] = buildStack(
      'brazier',
      36,
      36,
      17,
      1.2,
      (ctx, z, _t, w, h) => {
        const cx = w / 2;
        const cy = h / 2;
        if (z <= 3) {
          ctx.fillStyle = z % 2 === 0 ? '#9c9385' : '#7d7569';
          drawOctagon(ctx, cx, cy, 10.1 - z * 0.9);
          ctx.fill();
        } else if (z <= 7) {
          ctx.fillStyle = z === 7 ? '#d4a644' : '#3d3632';
          ctx.beginPath();
          ctx.arc(cx, cy, z === 7 ? 6.2 : 5.4, 0, Math.PI * 2);
          ctx.fill();
        } else if (z <= 12) {
          ctx.fillStyle = '#2d2824';
          drawOctagon(ctx, cx, cy, 9.0 + (z - 8) * 0.55);
          ctx.fill();
          ctx.fillStyle = z >= 11 ? '#fb923c' : z >= 10 ? '#ea580c' : '#b91c1c';
          ctx.beginPath();
          ctx.arc(cx, cy, 6.6, 0, Math.PI * 2);
          ctx.fill();
        } else {
          const fr = Math.max(1.6, 5.9 - (z - 13) * 1.15);
          ctx.fillStyle = z >= 15 ? '#fef9c3' : '#fde047';
          ctx.beginPath();
          ctx.arc(cx, cy, fr, 0, Math.PI * 2);
          ctx.fill();
        }
      },
      { directional: false, ao: 0.2 },
    );

    // ── SCENERY: HERALDIC BANNER POST (animated fluttering pennant in renderer) ──
    const makeBannerPost = (name: string, trimColor: string) =>
      buildStack(
        name,
        26,
        26,
        22,
        1.25,
        (ctx, z, _t, w, h) => {
          const cx = w / 2;
          const cy = h / 2;
          if (z <= 2) {
            ctx.fillStyle = z === 2 ? '#a1988b' : '#7d7569';
            drawOctagon(ctx, cx, cy, 5.0 - z * 0.65);
            ctx.fill();
          } else if (z <= 19) {
            ctx.fillStyle = z === 11 ? '#e5b84b' : z % 2 === 0 ? '#754d2c' : '#59391f';
            ctx.beginPath();
            ctx.arc(cx, cy, z === 11 ? 2.6 : 2.1, 0, Math.PI * 2);
            ctx.fill();
          } else {
            ctx.fillStyle = trimColor;
            ctx.beginPath();
            ctx.arc(cx, cy, 3.2 - (z - 20) * 0.6, 0, Math.PI * 2);
            ctx.fill();
          }
        },
        { directional: false, ao: 0.22 },
      );

    this.assets['banner_blue'] = makeBannerPost('banner_blue', '#facc15');
    this.assets['banner_red'] = makeBannerPost('banner_red', '#fb923c');

    // ── SCENERY: FLOWERING BERRY SHRUB (bright sunlit foliage + berries/blossoms) ──
    this.assets['shrub'] = buildStack(
      'shrub',
      42,
      42,
      12,
      1.18,
      (ctx, z, t, w, h) => {
        const cx = w / 2;
        const cy = h / 2;
        const r = Math.sin(t * Math.PI * 0.86 + 0.14) * 12.4 + 2.5;
        ctx.fillStyle = t > 0.7 ? '#7ec454' : t > 0.34 ? '#478b37' : '#265420';
        ctx.beginPath();
        ctx.arc(cx - r * 0.55, cy + r * 0.12, r * 0.56, 0, Math.PI * 2);
        ctx.arc(cx + r * 0.52, cy + r * 0.16, r * 0.52, 0, Math.PI * 2);
        ctx.arc(cx + r * 0.12, cy - r * 0.48, r * 0.54, 0, Math.PI * 2);
        ctx.arc(cx - r * 0.22, cy - r * 0.22, r * 0.66, 0, Math.PI * 2);
        ctx.arc(cx + r * 0.18, cy + r * 0.36, r * 0.46, 0, Math.PI * 2);
        ctx.fill();
        if (z >= 6 && z <= 10) {
          ctx.fillStyle = z % 2 === 0 ? '#f43f5e' : '#fef08a';
          for (const [bx, by, br] of [
            [cx - 5.4, cy - 2.3, 1.7],
            [cx + 5.3, cy + 2.2, 1.6],
            [cx + 1.5, cy - 6.0, 1.6],
            [cx - 1.2, cy + 4.8, 1.4],
          ] as const) {
            ctx.beginPath();
            ctx.arc(bx, by, br, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      },
      { grain: 10, ao: 0.26 },
    );

    // ── SCENERY: MOSSY FALLEN LOG (warm cedar bark, heartwood end, golden shelf mushrooms) ──
    this.assets['log'] = buildStack(
      'log',
      50,
      32,
      10,
      1.15,
      (ctx, z, t, w, h) => {
        const cx = w / 2;
        const cy = h / 2;
        const bw = 34;
        const bh = Math.max(3, Math.sin(t * Math.PI * 0.92 + 0.12) * 11);
        ctx.fillStyle = t > 0.72 ? '#72ab4b' : z % 2 === 0 ? '#734d2e' : '#5b3b23';
        ctx.beginPath();
        ctx.roundRect(cx - bw * 0.5, cy - bh * 0.5, bw, bh, bh * 0.45);
        ctx.fill();
        if (z >= 2 && z <= 7) {
          ctx.fillStyle = '#e0bc8b';
          ctx.beginPath();
          ctx.ellipse(cx + bw * 0.46, cy, 2.4, bh * 0.38, 0, 0, Math.PI * 2);
          ctx.fill();
        }
        if (z >= 6 && z <= 9) {
          ctx.fillStyle = '#fef08a';
          ctx.beginPath();
          ctx.arc(cx - 5.2, cy - 2.1, 2.6, 0, Math.PI * 2);
          ctx.arc(cx - 1.5, cy + 1.6, 1.9, 0, Math.PI * 2);
          ctx.fill();
        }
      },
      { grain: 10, ao: 0.26 },
    );
  }
}
