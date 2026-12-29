/**
 * Zero-GC fixed-capacity pooled particle system & floating text popups.
 */

interface Particle {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  size: number;
  life: number;
  maxLife: number;
  color: string;
  gravity: number;
  ring: boolean;
}

export interface FloatingText {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vz: number;
  life: number;
  maxLife: number;
  text: string;
  color: string;
  scale: number;
}

const MAX_PARTICLES = 420;
const MAX_POPUPS = 64;

export class ParticleSystem {
  private pool: Particle[];
  private cursor = 0;
  private popups: FloatingText[];
  private popupCursor = 0;

  constructor() {
    this.pool = Array.from({ length: MAX_PARTICLES }, () => ({
      active: false,
      x: 0,
      y: 0,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      size: 2,
      life: 0,
      maxLife: 1,
      color: '#ffffff',
      gravity: 0,
      ring: false,
    }));

    this.popups = Array.from({ length: MAX_POPUPS }, () => ({
      active: false,
      x: 0,
      y: 0,
      z: 0,
      vz: 36,
      life: 0,
      maxLife: 0.9,
      text: '',
      color: '#ffe07d',
      scale: 1,
    }));
  }

  public clear(): void {
    for (let i = 0; i < MAX_PARTICLES; i++) this.pool[i].active = false;
    for (let i = 0; i < MAX_POPUPS; i++) this.popups[i].active = false;
  }

  public spawn(opts: {
    x: number;
    y: number;
    z?: number;
    vx?: number;
    vy?: number;
    vz?: number;
    size?: number;
    life?: number;
    color: string;
    gravity?: number;
    ring?: boolean;
  }): void {
    const p = this.pool[this.cursor];
    this.cursor = (this.cursor + 1) % MAX_PARTICLES;
    p.active = true;
    p.x = opts.x;
    p.y = opts.y;
    p.z = opts.z ?? 6;
    p.vx = opts.vx ?? 0;
    p.vy = opts.vy ?? 0;
    p.vz = opts.vz ?? 0;
    p.size = opts.size ?? 3;
    p.life = opts.life ?? 0.45;
    p.maxLife = p.life;
    p.color = opts.color;
    p.gravity = opts.gravity ?? 0;
    p.ring = opts.ring ?? false;
  }

  public burst(
    x: number,
    y: number,
    z: number,
    count: number,
    colors: string[],
    speed: number,
    gravity = 160,
    size = 3.5,
  ): void {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = speed * (0.35 + Math.random() * 0.85);
      this.spawn({
        x,
        y,
        z,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        vz: 40 + Math.random() * speed * 0.9,
        size: size * (0.7 + Math.random() * 0.6),
        life: 0.28 + Math.random() * 0.36,
        color: colors[i % colors.length],
        gravity,
      });
    }
  }

  public spawnShockwave(x: number, y: number, radius: number, color: string, life = 0.34): void {
    this.spawn({
      x,
      y,
      z: 2,
      size: radius,
      life,
      color,
      ring: true,
    });
  }

  public spawnPopup(x: number, y: number, text: string, color: string, scale = 1): void {
    const f = this.popups[this.popupCursor];
    this.popupCursor = (this.popupCursor + 1) % MAX_POPUPS;
    f.active = true;
    f.x = x + (Math.random() - 0.5) * 14;
    f.y = y;
    f.z = 26;
    f.vz = 38;
    f.life = 0.85;
    f.maxLife = 0.85;
    f.text = text;
    f.color = color;
    f.scale = scale;
  }

  public update(dt: number): void {
    for (let i = 0; i < MAX_PARTICLES; i++) {
      const p = this.pool[i];
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        continue;
      }
      if (!p.ring) {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.z += p.vz * dt;
        p.vz -= p.gravity * dt;
        if (p.z < 0) {
          p.z = 0;
          p.vz *= -0.3;
          p.vx *= 0.65;
          p.vy *= 0.65;
        }
      }
    }

    for (let i = 0; i < MAX_POPUPS; i++) {
      const f = this.popups[i];
      if (!f.active) continue;
      f.life -= dt;
      if (f.life <= 0) {
        f.active = false;
        continue;
      }
      f.z += f.vz * dt;
      f.vz *= 0.92;
    }
  }

  public renderGroundRings(ctx: CanvasRenderingContext2D): void {
    ctx.save();
    for (let i = 0; i < MAX_PARTICLES; i++) {
      const p = this.pool[i];
      if (!p.active || !p.ring) continue;
      const t = 1 - p.life / p.maxLife;
      const r = p.size * (0.25 + t * 0.8);
      ctx.globalAlpha = (1 - t) * 0.72;
      ctx.strokeStyle = p.color;
      ctx.lineWidth = Math.max(1, 5 * (1 - t));
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, r, r * 0.88, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  public renderParticles(ctx: CanvasRenderingContext2D): void {
    ctx.save();
    for (let i = 0; i < MAX_PARTICLES; i++) {
      const p = this.pool[i];
      if (!p.active || p.ring) continue;
      const t = p.life / p.maxLife;
      ctx.globalAlpha = Math.min(1, t * 1.4);
      ctx.fillStyle = p.color;
      const s = p.size * (0.45 + 0.55 * t);
      ctx.fillRect(p.x - s * 0.5, p.y - p.z - s * 0.5, s, s);
    }
    ctx.restore();
  }

  public renderPopups(ctx: CanvasRenderingContext2D): void {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let i = 0; i < MAX_POPUPS; i++) {
      const f = this.popups[i];
      if (!f.active) continue;
      const t = f.life / f.maxLife;
      ctx.globalAlpha = Math.min(1, t * 1.6);
      const px = Math.round(13 * f.scale);
      ctx.font = `700 ${px}px "Barlow Condensed", system-ui, sans-serif`;
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = 'rgba(20, 16, 12, 0.9)';
      ctx.strokeText(f.text, f.x, f.y - f.z);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, f.y - f.z);
    }
    ctx.restore();
  }
}
