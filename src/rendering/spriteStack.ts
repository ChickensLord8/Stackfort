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
        const stone = '#ddd4c0';
        const darkStone = '#524b40';
        const slate = '#2260a3';
        const slateLight = '#3a86d6';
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
          // Crisp royal-blue shingled pyramid hip roof + gleaming gold finial spire
          const rr = Math.max(1.8, 17 - (z - 32) * 2.8);
          ctx.fillStyle = z % 2 === 0 ? '#2b70bd' : '#1b4f8c';
          drawRoundedRect(ctx, cx - rr, cy - rr, rr * 2, rr * 2, 2);
          ctx.fill();
          strokeContour(ctx, 'rgba(12, 28, 56, 0.45)', 0.9);
          if (z >= 36) {
            ctx.fillStyle = '#f5c249';
            drawStar(ctx, cx, cy, z === 37 ? 4.2 : 3.2, 1.5, 4);
            ctx.fill();
          }
        }
      },
      { grain: 22, ao: 0.36 },
    );

    // ── SPAWN PORTAL ARCH (horned obsidian monster gate framing a wide blazing vortex rift) ──
    this.assets['spawn_portal'] = buildStack(
      'spawn_portal',
      80,
      80,
      32,
      1.32,
      (ctx, z, _t, w, h) => {
        const cx = w / 2;
        const cy = h / 2;
        if (z <= 4) {
          // Wide craggy basalt dais + mossy boulders framing the gate flanks
          ctx.fillStyle = '#241c2c';
          drawOctagon(ctx, cx, cy, 32 - z * 0.9);
          ctx.fill();
          strokeContour(ctx, 'rgba(14, 8, 22, 0.65)', 1.2);
          ctx.fillStyle = '#40344c';
          drawOctagon(ctx, cx, cy, 26 - z * 0.7);
          ctx.fill();
          // Scorched stone stepping path leading East out of portal
          if (z <= 2) {
            ctx.fillStyle = '#5c4b42';
            ctx.fillRect(cx + 2, cy - 11, 24, 22);
            ctx.fillStyle = '#ff6a1a';
            ctx.fillRect(cx - 3, cy - 13, 6, 26);
          }
          // Flanking dark basalt rock outcrops
          if (z <= 3) {
            ctx.fillStyle = '#33293d';
            ctx.beginPath();
            ctx.arc(cx - 6, cy - 28, 7.5 - z, 0, Math.PI * 2);
            ctx.arc(cx - 6, cy + 28, 7.5 - z, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#527a39';
            ctx.beginPath();
            ctx.arc(cx - 10, cy - 25, 3.8, 0, Math.PI * 2);
            ctx.arc(cx - 10, cy + 25, 3.8, 0, Math.PI * 2);
            ctx.fill();
          }
        } else if (z <= 20) {
          const pt = (z - 4) / 16;
          const curve = pt * 6;
          // Twin heavy sculpted obsidian gate pillars curving slightly inward
          const stone = z % 3 === 0 ? '#32283d' : '#463854';
          ctx.fillStyle = stone;
          drawRoundedRect(ctx, cx - 10, cy - 29 + curve, 19, 13, 3.5);
          ctx.fill();
          strokeContour(ctx, 'rgba(14, 8, 22, 0.65)', 1.1);
          drawRoundedRect(ctx, cx - 10, cy + 16 - curve, 19, 13, 3.5);
          ctx.fill();
          strokeContour(ctx, 'rgba(14, 8, 22, 0.65)', 1.1);

          // Bright glowing rune glyphs along front & side faces of both pillars
          if (z % 3 === 1) {
            ctx.fillStyle = '#ff8b26';
            ctx.fillRect(cx + 6.5, cy - 24 + curve, 3.2, 4);
            ctx.fillRect(cx + 6.5, cy + 20 - curve, 3.2, 4);
          }

          // Wide blazing swirling fiery-magenta rift clearly exposed in the archway!
          const rx = cx + 1;
          const ryOpen = Math.max(8, 17 - curve * 0.7);
          ctx.fillStyle = z % 2 === 0 ? '#9333ea' : '#db2777';
          ctx.beginPath();
          ctx.ellipse(rx, cy, 7.5, ryOpen, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#f97316';
          ctx.beginPath();
          ctx.ellipse(rx + 1.5, cy, 5.2, ryOpen * 0.76, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#fef08a';
          ctx.beginPath();
          ctx.ellipse(rx + 2, cy, 2.8, ryOpen * 0.48, 0, 0, Math.PI * 2);
          ctx.fill();
        } else if (z <= 26) {
          // Sculpted curved arched horns flaring outward from both sides of the crown
          const ht = (z - 20) / 6;
          ctx.fillStyle = z === 26 ? '#5e4b70' : '#3a2e47';
          drawRoundedRect(ctx, cx - 9, cy - 21 + ht * 5, 17, 42 - ht * 10, 5);
          ctx.fill();
          strokeContour(ctx, 'rgba(14, 8, 22, 0.6)', 1.1);
          // Dramatic jagged obsidian horn tips sweeping up & outward
          ctx.fillStyle = ht > 0.6 ? '#e879f9' : '#261d30';
          ctx.beginPath();
          ctx.arc(cx - 2 + ht * 5, cy - 22 - ht * 5, Math.max(2, 5.5 - ht * 2.8), 0, Math.PI * 2);
          ctx.arc(cx - 2 + ht * 5, cy + 22 + ht * 5, Math.max(2, 5.5 - ht * 2.8), 0, Math.PI * 2);
          ctx.fill();
        } else {
          // Floating luminous diamond rift keystone hovering above the horned arch!
          const kt = (z - 26) / 5;
          const kr = Math.sin(kt * Math.PI) * 6.5 + 1.2;
          ctx.fillStyle = kt > 0.6 ? '#fef08a' : '#ff7b1a';
          drawStar(ctx, cx + 1, cy, kr, kr * 0.48, 4);
          ctx.fill();
          strokeContour(ctx, 'rgba(120, 20, 100, 0.65)', 1);
        }
      },
      { grain: 16, ao: 0.34 },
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

    // ── ENEMY: WINDRUNNER / SPRINTER (sleek emerald hooded scout with swept cloak & amber goggles) ──
    this.assets['enemy_sprinter'] = buildStack(
      'enemy_sprinter',
      44,
      44,
      15,
      1.2,
      (ctx, z, _t, w, h) => {
        const cx = w / 2;
        const cy = h / 2;
        if (z <= 3) {
          // Striding boots with gold speed trim
          ctx.fillStyle = '#1c3029';
          ctx.fillRect(cx - 5, cy - 6.5, 8, 4.2);
          ctx.fillRect(cx - 2, cy + 2.3, 8, 4.2);
          ctx.fillStyle = '#f5c249';
          ctx.fillRect(cx + 1.5, cy - 6.2, 2, 3.6);
          ctx.fillRect(cx + 4.5, cy + 2.6, 2, 3.6);
        } else if (z <= 9) {
          // Long windswept emerald scarf trailing behind (-X)
          const sway = (z - 3) * 0.9;
          ctx.fillStyle = z % 2 === 0 ? '#10b981' : '#059669';
          drawRoundedRect(ctx, cx - 17 - sway * 0.5, cy - 3.6, 13, 7.2, 3);
          ctx.fill();
          // Gold-trimmed dark leather runner torso
          ctx.fillStyle = '#134e4a';
          ctx.beginPath();
          ctx.ellipse(cx + 1, cy, 8, 6.2, 0, 0, Math.PI * 2);
          ctx.fill();
          strokeContour(ctx, 'rgba(6, 28, 24, 0.55)', 1.1);
          // Twin curved jade daggers angled back along flanks
          if (z >= 5 && z <= 7) {
            ctx.fillStyle = '#a7f3d0';
            ctx.fillRect(cx - 4, cy - 9.2, 13, 2.2);
            ctx.fillRect(cx - 4, cy + 7, 13, 2.2);
            ctx.fillStyle = '#f5c249';
            ctx.fillRect(cx + 6, cy - 9.6, 2.5, 3);
            ctx.fillRect(cx + 6, cy + 6.6, 2.5, 3);
          }
        } else if (z <= 13) {
          // Pointed aerodynamic emerald ranger hood
          ctx.fillStyle = z >= 12 ? '#34d399' : '#047857';
          ctx.beginPath();
          ctx.ellipse(cx + 1 - (z - 9) * 0.8, cy, 6.4 - (z - 9) * 0.4, 5.2 - (z - 9) * 0.35, 0, 0, Math.PI * 2);
          ctx.fill();
          strokeContour(ctx, 'rgba(6, 28, 24, 0.5)', 0.9);
          // Glowing lime visor goggles forward (+X)
          if (z === 11) {
            ctx.fillStyle = '#fef08a';
            ctx.fillRect(cx + 4.5, cy - 3.4, 2.8, 2.2);
            ctx.fillRect(cx + 4.5, cy + 1.2, 2.8, 2.2);
          }
        } else {
          // Swept gold feather plume
          ctx.fillStyle = '#fde047';
          ctx.fillRect(cx - 10, cy - 1.6, 9, 3.2);
        }
      },
      { grain: 6 },
    );

    // ── ENEMY: WAR BRUTE (broad bronze-armored shieldbearer with spiked round shield & crested helm) ──
    this.assets['enemy_brute'] = buildStack(
      'enemy_brute',
      50,
      50,
      19,
      1.25,
      (ctx, z, _t, w, h) => {
        const cx = w / 2;
        const cy = h / 2;
        if (z <= 4) {
          // Heavy iron-shod boots
          ctx.fillStyle = '#332216';
          drawRoundedRect(ctx, cx - 5, cy - 10, 10, 7, 2.5);
          ctx.fill();
          drawRoundedRect(ctx, cx - 5, cy + 3, 10, 7, 2.5);
          ctx.fill();
        } else if (z <= 12) {
          // Thick crimson fur mantle (-X)
          ctx.fillStyle = '#7f1d1d';
          drawRoundedRect(ctx, cx - 12, cy - 11.5, 11, 23, 5);
          ctx.fill();
          // Broad hammered-bronze cuirass
          ctx.fillStyle = z >= 10 ? '#b45309' : '#78350f';
          ctx.beginPath();
          ctx.ellipse(cx - 1, cy, 10.5, 12.2, 0, 0, Math.PI * 2);
          ctx.fill();
          strokeContour(ctx, 'rgba(32, 16, 6, 0.6)', 1.2);
          // Heavy horned shoulder pauldrons
          if (z >= 9) {
            ctx.fillStyle = '#d97706';
            ctx.beginPath();
            ctx.arc(cx - 1, cy - 12, 5.5, 0, Math.PI * 2);
            ctx.arc(cx - 1, cy + 12, 5.5, 0, Math.PI * 2);
            ctx.fill();
            strokeContour(ctx, 'rgba(32, 16, 6, 0.5)', 1);
          }
          // Wide riveted bronze war-shield in front (+X)
          ctx.fillStyle = '#451a03';
          drawRoundedRect(ctx, cx + 8, cy - 11, 5.5, 22, 2.5);
          ctx.fill();
          ctx.fillStyle = '#f59e0b';
          drawRoundedRect(ctx, cx + 9, cy - 9.2, 3.8, 18.4, 2);
          ctx.fill();
          // Center boss spike
          if (z >= 7 && z <= 10) {
            ctx.fillStyle = '#e2e8f0';
            ctx.fillRect(cx + 12.5, cy - 2, 4, 4);
          }
          // Battle axe shaft on right flank
          ctx.fillStyle = '#5c3418';
          ctx.fillRect(cx - 4, cy + 12.5, 17, 2.4);
          ctx.fillStyle = '#cbd5e1';
          ctx.fillRect(cx + 9, cy + 11.5, 5.5, 6);
        } else if (z <= 16) {
          // Bronze war-helm with twin stubby horns
          ctx.fillStyle = z >= 15 ? '#d97706' : '#92400e';
          ctx.beginPath();
          ctx.arc(cx, cy, 7.6, 0, Math.PI * 2);
          ctx.fill();
          strokeContour(ctx, 'rgba(32, 16, 6, 0.5)', 1);
          if (z === 14) {
            ctx.fillStyle = '#fef3c7';
            ctx.fillRect(cx + 5, cy - 4.2, 2.5, 8.4);
            // Side horns
            ctx.fillRect(cx - 1, cy - 11, 4, 4);
            ctx.fillRect(cx - 1, cy + 7, 4, 4);
          }
        } else {
          // Bold amber horsehair crest
          ctx.fillStyle = '#f59e0b';
          ctx.fillRect(cx - 9, cy - 2.2, 13, 4.4);
        }
      },
      { grain: 12 },
    );

    // ── ENEMY: RUNEPRIEST SHAMAN (teal-robed healer carrying a glowing emerald rune staff) ──
    this.assets['enemy_shaman'] = buildStack(
      'enemy_shaman',
      46,
      46,
      19,
      1.22,
      (ctx, z, _t, w, h) => {
        const cx = w / 2;
        const cy = h / 2;
        if (z <= 4) {
          // Flowing dark-teal robe hem with gold runes
          const r = 11.5 - z * 0.4;
          ctx.fillStyle = '#0f3d3e';
          ctx.beginPath();
          ctx.arc(cx - 1, cy, r, 0, Math.PI * 2);
          ctx.fill();
          if (z === 2) {
            ctx.strokeStyle = '#f5c249';
            ctx.lineWidth = 1.6;
            ctx.stroke();
          }
        } else if (z <= 12) {
          // Tapered mystic mantle & gold shoulder stole
          const r = 9.5 - (z - 4) * 0.3;
          ctx.fillStyle = z % 2 === 0 ? '#0d9488' : '#115e59';
          ctx.beginPath();
          ctx.ellipse(cx - 1, cy, r * 0.92, r * 1.04, 0, 0, Math.PI * 2);
          ctx.fill();
          strokeContour(ctx, 'rgba(6, 36, 34, 0.5)', 1.1);
          // Gold shoulder collar
          if (z >= 10) {
            ctx.fillStyle = '#f2c155';
            ctx.fillRect(cx - 5, cy - 8.5, 8, 17);
          }
          // Glowing carved oak healing staff forward-right
          ctx.fillStyle = '#713f12';
          ctx.fillRect(cx + 8, cy + 5.5, 3, 3);
          ctx.fillRect(cx + 6, cy + 5.5, 6.5, 2.6);
        } else if (z <= 16) {
          // Tall pointed emerald cowl hood
          const ht = (z - 12) / 4;
          ctx.fillStyle = z >= 15 ? '#2dd4bf' : '#0f766e';
          ctx.beginPath();
          ctx.arc(cx - 1 - ht * 3, cy, 6.6 - ht * 2.2, 0, Math.PI * 2);
          ctx.fill();
          strokeContour(ctx, 'rgba(6, 36, 34, 0.5)', 0.9);
          // Glowing cyan eyes inside hood shadow
          if (z === 13) {
            ctx.fillStyle = '#132a29';
            ctx.fillRect(cx + 2.5, cy - 4, 3, 8);
            ctx.fillStyle = '#6ee7b7';
            ctx.fillRect(cx + 3.6, cy - 2.8, 1.8, 1.8);
            ctx.fillRect(cx + 3.6, cy + 1, 1.8, 1.8);
          }
        } else {
          // Floating luminous emerald rune orb atop staff
          ctx.fillStyle = z === 18 ? '#d1fae5' : '#34d399';
          ctx.beginPath();
          ctx.arc(cx + 9.5, cy + 6.5, z === 18 ? 3.2 : 4.8, 0, Math.PI * 2);
          ctx.fill();
          // Gold crown ring around orb
          if (z === 17) {
            ctx.strokeStyle = '#fde047';
            ctx.lineWidth = 1.4;
            ctx.stroke();
          }
        }
      },
      { grain: 8 },
    );

    // ── ENEMY: TITAN SIEGE COLOSSUS (colossal volcanic obsidian giant with molten core & solar halo) ──
    this.assets['enemy_titan'] = buildStack(
      'enemy_titan',
      84,
      84,
      34,
      1.42,
      (ctx, z, _t, w, h) => {
        const cx = w / 2;
        const cy = h / 2;
        if (z <= 6) {
          // Colossal obsidian stomping boots with magma rims
          ctx.fillStyle = '#1c1917';
          drawRoundedRect(ctx, cx - 12, cy - 20, 20, 13, 4.5);
          ctx.fill();
          drawRoundedRect(ctx, cx - 12, cy + 7, 20, 13, 4.5);
          ctx.fill();
          if (z <= 2) {
            ctx.strokeStyle = '#f97316';
            ctx.lineWidth = 1.8;
            ctx.strokeRect(cx - 10, cy - 18, 16, 9);
            ctx.strokeRect(cx - 10, cy + 9, 16, 9);
          }
        } else if (z <= 22) {
          // Massive flared volcanic-basalt armor torso
          ctx.fillStyle = z % 3 === 0 ? '#442014' : '#262124';
          drawOctagon(ctx, cx - 1, cy, 22 + (z > 14 ? 3 : 0));
          ctx.fill();
          strokeContour(ctx, 'rgba(14, 10, 10, 0.72)', 1.5);

          // Glowing molten magma ribcage vents front (+X)
          if (z >= 10 && z <= 19) {
            ctx.fillStyle = '#dc2626';
            ctx.beginPath();
            ctx.arc(cx + 15, cy, 9.2, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#f97316';
            ctx.beginPath();
            ctx.arc(cx + 16.5, cy, 6.2, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#fef08a';
            ctx.beginPath();
            ctx.arc(cx + 17.5, cy, 3.2, 0, Math.PI * 2);
            ctx.fill();
          }

          // Twin towering gold-plated spiked fortress pauldrons
          if (z >= 14) {
            ctx.fillStyle = '#f59e0b';
            ctx.beginPath();
            ctx.arc(cx - 2, cy - 26, 11.5, 0, Math.PI * 2);
            ctx.arc(cx - 2, cy + 26, 11.5, 0, Math.PI * 2);
            ctx.fill();
            strokeContour(ctx, 'rgba(40, 20, 6, 0.65)', 1.2);
            ctx.fillStyle = '#292524';
            ctx.beginPath();
            ctx.arc(cx - 2, cy - 26, 7.6, 0, Math.PI * 2);
            ctx.arc(cx - 2, cy + 26, 7.6, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#fb923c';
            ctx.beginPath();
            ctx.arc(cx - 2, cy - 26, 3.2, 0, Math.PI * 2);
            ctx.arc(cx - 2, cy + 26, 3.2, 0, Math.PI * 2);
            ctx.fill();
          }

          // Heavy volcanic gauntlets extended forward
          if (z >= 10 && z <= 16) {
            ctx.fillStyle = '#3f2e2b';
            ctx.beginPath();
            ctx.arc(cx + 17, cy - 24, 8.2, 0, Math.PI * 2);
            ctx.arc(cx + 17, cy + 24, 8.2, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#fde047';
            ctx.beginPath();
            ctx.arc(cx + 21, cy - 24, 2.5, 0, Math.PI * 2);
            ctx.arc(cx + 21, cy + 24, 2.5, 0, Math.PI * 2);
            ctx.fill();
          }
        } else if (z <= 29) {
          // Crowned obsidian war-mask helm
          ctx.fillStyle = '#2c2529';
          ctx.beginPath();
          ctx.arc(cx + 2, cy, 13.8, 0, Math.PI * 2);
          ctx.fill();
          strokeContour(ctx, 'rgba(15, 10, 10, 0.65)', 1.2);
          // Blazing furnace visor eyes
          if (z >= 25 && z <= 27) {
            ctx.fillStyle = '#fde047';
            ctx.fillRect(cx + 11.5, cy - 7, 4.2, 3.8);
            ctx.fillRect(cx + 11.5, cy + 3.2, 4.2, 3.8);
          }
          // Huge sweeping obsidian-and-gold bull horns
          const ht = (z - 22) / 7;
          ctx.fillStyle = ht > 0.65 ? '#fde047' : '#d97706';
          ctx.beginPath();
          ctx.arc(cx + 6 + ht * 10, cy - 16 - ht * 13, 4.5 * (1 - ht * 0.4), 0, Math.PI * 2);
          ctx.arc(cx + 6 + ht * 10, cy + 16 + ht * 13, 4.5 * (1 - ht * 0.4), 0, Math.PI * 2);
          ctx.fill();
        } else {
          // Radiant gilded solar halo crest at apex
          const crownR = Math.max(2.5, 13.5 - (z - 29) * 2.1);
          ctx.fillStyle = z >= 32 ? '#fef08a' : '#f59e0b';
          drawStar(ctx, cx + 2, cy, crownR, crownR * 0.58, 6, 0);
          ctx.fill();
        }
      },
      { grain: 30, ao: 0.42 },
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

    // ── SCENERY: COOL BLUE-SPRUCE PINE (River Gorge) ──
    this.assets['pineSpruce'] = makePine('pineSpruce', '#15393a', '#215858', '#468c82', 29);

    // ── SCENERY: GOLDEN AUTUMN BIRCH/MAPLE (Twin Bastions) ──
    this.assets['autumn_tree'] = buildStack(
      'autumn_tree',
      60,
      60,
      26,
      1.3,
      (ctx, z, _t, w, h) => {
        const cx = w / 2;
        const cy = h / 2;
        if (z <= 7) {
          // Pale silver-birch bark trunk with subtle dark lenticels
          ctx.fillStyle = z % 2 === 0 ? '#dfd6c7' : '#cfc4b2';
          if (z <= 2) {
            for (let i = 0; i < 4; i++) {
              const a = (i * Math.PI) / 2 + 0.35;
              ctx.beginPath();
              ctx.ellipse(cx + Math.cos(a) * 4, cy + Math.sin(a) * 4, 8 - z * 1.4, 3.2, a, 0, Math.PI * 2);
              ctx.fill();
            }
          }
          ctx.beginPath();
          ctx.arc(cx, cy, 5.4 - z * 0.2, 0, Math.PI * 2);
          ctx.fill();
          if (z % 2 === 1) {
            ctx.fillStyle = '#4a4035';
            ctx.fillRect(cx - 2.2, cy - 1, 3.2, 1.3);
          }
        } else {
          const ct = (z - 7) / 18;
          const r = Math.sin(ct * Math.PI) * 16.2 + 3.8;
          const col = ct > 0.72 ? '#facc15' : ct > 0.42 ? '#ea7d1e' : '#b53f1e';
          ctx.fillStyle = adjustHexBrightness(col, 0.94 + (z % 2) * 0.08);
          ctx.beginPath();
          ctx.arc(cx, cy, r * 0.86, 0, Math.PI * 2);
          ctx.arc(cx - r * 0.5, cy - r * 0.24, r * 0.64, 0, Math.PI * 2);
          ctx.arc(cx + r * 0.46, cy + r * 0.26, r * 0.6, 0, Math.PI * 2);
          ctx.arc(cx + r * 0.2, cy - r * 0.44, r * 0.56, 0, Math.PI * 2);
          ctx.arc(cx - r * 0.26, cy + r * 0.42, r * 0.54, 0, Math.PI * 2);
          ctx.fill();
          if (ct > 0.78) {
            ctx.fillStyle = '#fef08a';
            ctx.beginPath();
            ctx.arc(cx - 3.2, cy - 3.2, r * 0.46, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      },
      { grain: 16, ao: 0.4 },
    );

    // ── SCENERY: SLENDER HIGHLAND CYPRESS (Twin Bastions) ──
    this.assets['cypress'] = buildStack(
      'cypress',
      40,
      40,
      30,
      1.25,
      (ctx, z, _t, w, h) => {
        const cx = w / 2;
        const cy = h / 2;
        if (z <= 4) {
          ctx.fillStyle = '#573c26';
          ctx.beginPath();
          ctx.arc(cx, cy, 3.8 - z * 0.2, 0, Math.PI * 2);
          ctx.fill();
        } else {
          const ct = (z - 4) / 25;
          // Elegant flame/candle silhouette tapering smoothly to a fine tip
          const r = Math.max(1.6, Math.sin(Math.pow(ct, 0.72) * Math.PI) * 9.5 + (1 - ct) * 2.2);
          ctx.fillStyle = ct > 0.72 ? '#618f43' : ct > 0.35 ? '#3a6232' : '#244222';
          ctx.beginPath();
          const lobes = 7;
          for (let i = 0; i < lobes * 2; i++) {
            const a = (i * Math.PI) / lobes + z * 0.35;
            const pr = r * (i % 2 === 0 ? 1.05 : 0.8);
            const px = cx + Math.cos(a) * pr;
            const py = cy + Math.sin(a) * pr;
            if (i === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.closePath();
          ctx.fill();
        }
      },
      { grain: 12, ao: 0.42 },
    );

    // ── SCENERY: CARVED SANDSTONE RUIN PILLAR (Twin Bastions anchor) ──
    this.assets['pillar'] = buildStack(
      'pillar',
      60,
      60,
      26,
      1.35,
      (ctx, z, t, w, h) => {
        const cx = w / 2;
        const cy = h / 2;
        if (z <= 3) {
          // Wide stepped sandstone plinth + tumbled rubble chips
          if (z <= 1) {
            ctx.fillStyle = '#8b7756';
            ctx.beginPath();
            ctx.arc(cx + 21, cy + 13, 3.6, 0, Math.PI * 2);
            ctx.arc(cx - 21, cy - 11, 3.0, 0, Math.PI * 2);
            ctx.arc(cx - 18, cy + 16, 2.6, 0, Math.PI * 2);
            ctx.fill();
          }
          const s = 21 - z * 1.4;
          ctx.fillStyle = z === 3 ? '#c9b086' : '#a89068';
          ctx.beginPath();
          ctx.roundRect(cx - s, cy - s, s * 2, s * 2, 3);
          ctx.fill();
          // Recessed carve groove
          ctx.strokeStyle = 'rgba(66, 48, 28, 0.35)';
          ctx.lineWidth = 1.4;
          ctx.strokeRect(cx - s + 3, cy - s + 3, (s - 3) * 2, (s - 3) * 2);
        } else if (z <= 19) {
          // Fluted octagonal shaft with weathered diagonal bevel & brass band
          const isGoldBand = z === 6 || z === 17;
          const r = isGoldBand ? 14.2 : 12.6 + (z === 4 ? 1.8 : 0);
          ctx.fillStyle = isGoldBand
            ? '#d9a441'
            : z % 4 === 0
              ? '#b99f75'
              : '#d5be94';
          drawOctagon(ctx, cx, cy, r);
          ctx.fill();
          if (!isGoldBand) {
            // Subtle flute notches around shaft
            ctx.fillStyle = 'rgba(72, 54, 34, 0.28)';
            for (let i = 0; i < 8; i++) {
              const a = (i * Math.PI) / 4;
              ctx.beginPath();
              ctx.arc(cx + Math.cos(a) * (r - 0.8), cy + Math.sin(a) * (r - 0.8), 1.4, 0, Math.PI * 2);
              ctx.fill();
            }
          }
          // Subtle diagonal chisel crack
          if (z >= 10 && z <= 14) {
            ctx.strokeStyle = 'rgba(62, 46, 26, 0.42)';
            ctx.lineWidth = 1.1;
            ctx.beginPath();
            ctx.moveTo(cx - 8, cy + 4);
            ctx.lineTo(cx + 6, cy - 3);
            ctx.stroke();
          }
        } else {
          // Stepped carved sandstone capital crown with warm golden sun-crest & corner moss tuft
          const ct = (z - 20) / 5;
          const s = 14 + Math.min(3, z - 20);
          ctx.fillStyle = z >= 24 ? '#ead9b3' : z >= 22 ? '#d8c092' : '#c0a272';
          ctx.beginPath();
          ctx.roundRect(cx - s, cy - s, s * 2, s * 2, 2.6);
          ctx.fill();
          ctx.strokeStyle = 'rgba(78, 54, 28, 0.34)';
          ctx.lineWidth = 1.2;
          ctx.strokeRect(cx - s + 2.2, cy - s + 2.2, (s - 2.2) * 2, (s - 2.2) * 2);
          if (ct >= 0.6) {
            // Subtle asymmetrical moss patch clinging to the northwest corner
            ctx.fillStyle = '#5c7f3e';
            ctx.beginPath();
            ctx.arc(cx - s + 4.5, cy - s + 4.5, 4.2, 0, Math.PI * 2);
            ctx.arc(cx - s + 8.5, cy - s + 3.2, 2.6, 0, Math.PI * 2);
            ctx.fill();
            // Raised gilded bronze sun-crest medallion
            ctx.fillStyle = '#9c6a24';
            ctx.beginPath();
            ctx.arc(cx, cy, 7.2, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#f0bc42';
            ctx.beginPath();
            ctx.arc(cx, cy, 5.6, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#fef3c7';
            ctx.beginPath();
            ctx.arc(cx - 1.4, cy - 1.4, 2.4, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      },
      { grain: 16, ao: 0.42 },
    );

    // ── SCENERY: STRATIFIED SLATE CRAG (River Gorge anchor) ──
    this.assets['canyon_rock'] = buildStack(
      'canyon_rock',
      60,
      60,
      23,
      1.32,
      (ctx, z, t, w, h) => {
        const cx = w / 2;
        const cy = h / 2;
        if (z <= 1) {
          ctx.fillStyle = '#38464d';
          ctx.beginPath();
          ctx.arc(cx + 22, cy + 12, 3.8, 0, Math.PI * 2);
          ctx.arc(cx - 21, cy + 11, 3.2, 0, Math.PI * 2);
          ctx.arc(cx - 16, cy - 16, 2.8, 0, Math.PI * 2);
          ctx.fill();
        }
        const tier = Math.floor(z / 5);
        const r = (1 - t * 0.36) * 23.5 - (z % 5 === 0 ? 0.8 : 0);
        const col =
          t > 0.84
            ? '#3e7b68' // teal-moss cap
            : t > 0.62
              ? '#64767f'
              : t > 0.32
                ? '#4c5b63'
                : '#364147';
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
        // Horizontal sedimentary slate banding
        if (z >= 4 && z <= 18 && z % 3 === 0) {
          ctx.strokeStyle = 'rgba(20, 30, 36, 0.42)';
          ctx.lineWidth = 1.3;
          ctx.beginPath();
          ctx.moveTo(cx - r * 0.6, cy - 1);
          ctx.lineTo(cx + r * 0.55, cy + 4);
          ctx.stroke();
        }
      },
      { grain: 22, ao: 0.44 },
    );

    // ── SCENERY: STONE & IRON FIRE BRAZIER (animated glow in renderer) ──
    this.assets['brazier'] = buildStack(
      'brazier',
      34,
      34,
      16,
      1.2,
      (ctx, z, _t, w, h) => {
        const cx = w / 2;
        const cy = h / 2;
        if (z <= 3) {
          ctx.fillStyle = z % 2 === 0 ? '#787166' : '#635d54';
          drawOctagon(ctx, cx, cy, 9.6 - z * 0.9);
          ctx.fill();
        } else if (z <= 7) {
          ctx.fillStyle = '#332e2a';
          ctx.beginPath();
          ctx.arc(cx, cy, 5.2, 0, Math.PI * 2);
          ctx.fill();
        } else if (z <= 11) {
          // Iron fire bowl rim
          ctx.fillStyle = '#262320';
          drawOctagon(ctx, cx, cy, 8.6 + (z - 8) * 0.6);
          ctx.fill();
          ctx.fillStyle = z >= 10 ? '#f97316' : '#991b1b';
          ctx.beginPath();
          ctx.arc(cx, cy, 6.2, 0, Math.PI * 2);
          ctx.fill();
        } else {
          // Flickering bright flame tongue peak
          const fr = Math.max(1.5, 5.6 - (z - 12) * 1.15);
          ctx.fillStyle = z >= 14 ? '#fef08a' : '#fb923c';
          ctx.beginPath();
          ctx.arc(cx, cy, fr, 0, Math.PI * 2);
          ctx.fill();
        }
      },
      { directional: false, ao: 0.25 },
    );

    // ── SCENERY: HERALDIC BANNER POST (animated fluttering pennant in renderer) ──
    const makeBannerPost = (name: string, trimColor: string) =>
      buildStack(
        name,
        24,
        24,
        22,
        1.25,
        (ctx, z, _t, w, h) => {
          const cx = w / 2;
          const cy = h / 2;
          if (z <= 2) {
            ctx.fillStyle = '#6f695f';
            ctx.beginPath();
            ctx.arc(cx, cy, 4.6 - z * 0.6, 0, Math.PI * 2);
            ctx.fill();
          } else if (z <= 19) {
            ctx.fillStyle = z % 2 === 0 ? '#5c3c22' : '#4a2f19';
            ctx.beginPath();
            ctx.arc(cx, cy, 2.0, 0, Math.PI * 2);
            ctx.fill();
          } else {
            ctx.fillStyle = trimColor;
            ctx.beginPath();
            ctx.arc(cx, cy, 3.0 - (z - 20) * 0.6, 0, Math.PI * 2);
            ctx.fill();
          }
        },
        { directional: false, ao: 0.28 },
      );

    this.assets['banner_blue'] = makeBannerPost('banner_blue', '#facc15');
    this.assets['banner_red'] = makeBannerPost('banner_red', '#fb923c');

    // ── SCENERY: FLOWERING BERRY SHRUB ──
    this.assets['shrub'] = buildStack(
      'shrub',
      40,
      40,
      11,
      1.18,
      (ctx, z, t, w, h) => {
        const cx = w / 2;
        const cy = h / 2;
        const r = Math.sin(t * Math.PI * 0.85 + 0.15) * 11.8 + 2.4;
        ctx.fillStyle = t > 0.72 ? '#68a846' : t > 0.35 ? '#3d7430' : '#21451b';
        ctx.beginPath();
        ctx.arc(cx - r * 0.55, cy + r * 0.12, r * 0.56, 0, Math.PI * 2);
        ctx.arc(cx + r * 0.52, cy + r * 0.16, r * 0.52, 0, Math.PI * 2);
        ctx.arc(cx + r * 0.12, cy - r * 0.48, r * 0.54, 0, Math.PI * 2);
        ctx.arc(cx - r * 0.22, cy - r * 0.22, r * 0.66, 0, Math.PI * 2);
        ctx.arc(cx + r * 0.18, cy + r * 0.36, r * 0.46, 0, Math.PI * 2);
        ctx.fill();
        if (z >= 6 && z <= 9) {
          ctx.fillStyle = z % 2 === 0 ? '#f43f5e' : '#fef08a';
          ctx.beginPath();
          ctx.arc(cx - 5.2, cy - 2.2, 1.5, 0, Math.PI * 2);
          ctx.arc(cx + 5.1, cy + 2.1, 1.4, 0, Math.PI * 2);
          ctx.arc(cx + 1.4, cy - 5.8, 1.4, 0, Math.PI * 2);
          ctx.fill();
        }
      },
      { grain: 14, ao: 0.36 },
    );

    // ── SCENERY: MOSSY FALLEN LOG ──
    this.assets['log'] = buildStack(
      'log',
      48,
      30,
      9,
      1.15,
      (ctx, z, t, w, h) => {
        const cx = w / 2;
        const cy = h / 2;
        const bw = 32;
        const bh = Math.max(3, Math.sin(t * Math.PI * 0.92 + 0.12) * 10.5);
        ctx.fillStyle = t > 0.72 ? '#59883e' : z % 2 === 0 ? '#5c3c24' : '#4a2f1c';
        ctx.beginPath();
        ctx.roundRect(cx - bw * 0.5, cy - bh * 0.5, bw, bh, bh * 0.45);
        ctx.fill();
        // Cut end heartwood grain
        if (z >= 2 && z <= 6) {
          ctx.fillStyle = '#c8a376';
          ctx.beginPath();
          ctx.ellipse(cx + bw * 0.46, cy, 2.2, bh * 0.36, 0, 0, Math.PI * 2);
          ctx.fill();
        }
        // Tiny shelf mushrooms hugging the mossy ridge
        if (z >= 6 && z <= 8) {
          ctx.fillStyle = '#fde68a';
          ctx.beginPath();
          ctx.arc(cx - 5, cy - 2, 2.3, 0, Math.PI * 2);
          ctx.arc(cx - 1.5, cy + 1.5, 1.7, 0, Math.PI * 2);
          ctx.fill();
        }
      },
      { grain: 12, ao: 0.38 },
    );
  }
}
