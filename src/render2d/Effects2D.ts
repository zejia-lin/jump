import type { Direction, GameEvent } from '../core/types';

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  age: number;
  lifetime: number;
  drag: number;
}

interface RingEffect {
  x: number;
  y: number;
  startRadius: number;
  endRadius: number;
  color: string;
  lineWidth: number;
  age: number;
  lifetime: number;
  delay: number;
}

interface MuzzleFlash {
  x: number;
  y: number;
  direction: Direction;
  age: number;
  lifetime: number;
  color: string;
}

interface ExplosionCore {
  x: number;
  y: number;
  maxRadius: number;
  age: number;
  lifetime: number;
  delay: number;
  isBase: boolean;
}

interface SpawnStar {
  x: number;
  y: number;
  age: number;
  lifetime: number;
  color: string;
}

/**
 * Crisp 2D particle and arcade effect system driven directly by Core GameEvent[].
 * Handles muzzle flashes, brick/steel/energy impact sparks, shield ripples,
 * tank & base explosions, spawn teleport stars, and subtle impact screen shake.
 */
export class Effects2D {
  private particles: Particle[] = [];
  private rings: RingEffect[] = [];
  private muzzleFlashes: MuzzleFlash[] = [];
  private explosions: ExplosionCore[] = [];
  private spawnStars: SpawnStar[] = [];
  private shakeTimer = 0;
  private shakeIntensity = 0;
  private baseAlertTimer = 0;
  private seed = 1337;

  clear(): void {
    this.particles = [];
    this.rings = [];
    this.muzzleFlashes = [];
    this.explosions = [];
    this.spawnStars = [];
    this.shakeTimer = 0;
    this.shakeIntensity = 0;
    this.baseAlertTimer = 0;
  }

  /** Fast deterministic PRNG for crisp consistent particle sprays. */
  private rand(): number {
    this.seed = (Math.imul(this.seed, 1664525) + 1013904223) >>> 0;
    return this.seed / 4294967296;
  }

  isBaseUnderAttack(): boolean {
    return this.baseAlertTimer > 0;
  }

  getScreenShakeOffset(): { x: number; y: number } {
    if (this.shakeTimer <= 0 || this.shakeIntensity <= 0) {
      return { x: 0, y: 0 };
    }
    const mag = this.shakeIntensity * Math.min(1, this.shakeTimer * 4);
    return {
      x: Math.round((this.rand() * 2 - 1) * mag),
      y: Math.round((this.rand() * 2 - 1) * mag),
    };
  }

  ingestEvents(events: readonly GameEvent[]): void {
    for (const ev of events) {
      switch (ev.type) {
        case 'TANK_FIRED':
          this.spawnMuzzleFlash(ev.x, ev.y, ev.direction, ev.kind === 'AP_SHELL' ? '#38bdf8' : '#fde047');
          break;
        case 'TANK_SPAWNED':
          this.spawnTeleportStar(ev.x, ev.y, ev.team === 'PLAYER' ? '#fef08a' : '#f87171');
          break;
        case 'TANK_SHIELD_HIT':
          this.spawnShieldHit(ev.x, ev.y);
          break;
        case 'TANK_DESTROYED':
          this.spawnTankExplosion(ev.x, ev.y);
          break;
        case 'TILE_DAMAGED':
          this.spawnBrickSparks(ev.x, ev.y, false);
          break;
        case 'TILE_DESTROYED':
          this.spawnBrickSparks(ev.x, ev.y, true);
          break;
        case 'BULLET_BOUNCED':
          this.spawnBounceSparks(ev.x, ev.y, ev.tileType === 'ENERGY_WALL');
          break;
        case 'BULLET_CANCELLED':
          this.spawnBulletCancel(ev.x, ev.y);
          break;
        case 'BASE_UNDER_ATTACK':
          this.baseAlertTimer = Math.max(this.baseAlertTimer, 1.4);
          this.rings.push({
            x: ev.x,
            y: ev.y,
            startRadius: 10,
            endRadius: 42,
            color: '#ef4444',
            lineWidth: 2.5,
            age: 0,
            lifetime: 0.45,
            delay: 0,
          });
          break;
        case 'BASE_DESTROYED':
          this.spawnBaseExplosion(ev.x, ev.y);
          break;
        default:
          break;
      }
    }
  }

  update(dt: number): void {
    const clampedDt = Math.min(Math.max(dt, 0), 0.1);
    if (clampedDt <= 0) return;

    if (this.shakeTimer > 0) {
      this.shakeTimer = Math.max(0, this.shakeTimer - clampedDt);
    }
    if (this.baseAlertTimer > 0) {
      this.baseAlertTimer = Math.max(0, this.baseAlertTimer - clampedDt);
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.age += clampedDt;
      if (p.age >= p.lifetime) {
        this.particles.splice(i, 1);
        continue;
      }
      const damp = Math.max(0, 1 - p.drag * clampedDt);
      p.vx *= damp;
      p.vy *= damp;
      p.x += p.vx * clampedDt;
      p.y += p.vy * clampedDt;
    }

    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      if (r.delay > 0) {
        r.delay -= clampedDt;
        continue;
      }
      r.age += clampedDt;
      if (r.age >= r.lifetime) {
        this.rings.splice(i, 1);
      }
    }

    for (let i = this.muzzleFlashes.length - 1; i >= 0; i--) {
      const m = this.muzzleFlashes[i];
      m.age += clampedDt;
      if (m.age >= m.lifetime) {
        this.muzzleFlashes.splice(i, 1);
      }
    }

    for (let i = this.explosions.length - 1; i >= 0; i--) {
      const e = this.explosions[i];
      if (e.delay > 0) {
        e.delay -= clampedDt;
        continue;
      }
      e.age += clampedDt;
      if (e.age >= e.lifetime) {
        this.explosions.splice(i, 1);
      }
    }

    for (let i = this.spawnStars.length - 1; i >= 0; i--) {
      const s = this.spawnStars[i];
      s.age += clampedDt;
      if (s.age >= s.lifetime) {
        this.spawnStars.splice(i, 1);
      }
    }
  }

  render(ctx: CanvasRenderingContext2D): void {
    // 1. Spawn teleport stars
    for (const s of this.spawnStars) {
      const t = s.age / s.lifetime;
      const pulse = Math.abs(Math.sin(t * Math.PI * 3));
      const arm = Math.round(5 + pulse * 12);
      const thick = Math.max(2, Math.round(2 + pulse * 2));
      const alpha = Math.max(0, 1 - t * 0.65);

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(Math.round(s.x), Math.round(s.y));

      // Outer 4-point classic star
      ctx.fillStyle = s.color;
      ctx.fillRect(-arm, -Math.floor(thick / 2), arm * 2, thick);
      ctx.fillRect(-Math.floor(thick / 2), -arm, thick, arm * 2);

      // Diagonal short rays
      const diag = Math.round(arm * 0.55);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-diag, -diag, 3, 3);
      ctx.fillRect(diag - 3, -diag, 3, 3);
      ctx.fillRect(-diag, diag - 3, 3, 3);
      ctx.fillRect(diag - 3, diag - 3, 3, 3);

      // Center core
      ctx.fillRect(-3, -3, 6, 6);
      ctx.restore();
    }

    // 2. Muzzle flashes
    for (const m of this.muzzleFlashes) {
      const t = m.age / m.lifetime;
      const scale = 1 - t * 0.4;
      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - t);
      ctx.translate(Math.round(m.x), Math.round(m.y));
      ctx.rotate(this.dirToAngle(m.direction));

      const w = Math.max(2, Math.round(8 * scale));
      const h = Math.max(3, Math.round(10 * scale));
      ctx.fillStyle = '#f97316';
      ctx.fillRect(-Math.floor(w / 2), -h, w, h);
      ctx.fillStyle = m.color;
      ctx.fillRect(-Math.floor(w / 3), -Math.round(h * 0.8), Math.max(2, Math.round(w * 0.66)), Math.round(h * 0.75));
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-2, -4, 4, 4);
      ctx.restore();
    }

    // 3. Expanding shockwave / shield rings
    for (const r of this.rings) {
      if (r.delay > 0) continue;
      const t = r.age / r.lifetime;
      const eased = 1 - (1 - t) * (1 - t);
      const radius = r.startRadius + (r.endRadius - r.startRadius) * eased;

      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - t);
      ctx.strokeStyle = r.color;
      ctx.lineWidth = Math.max(1, r.lineWidth * (1 - t * 0.5));
      ctx.beginPath();
      ctx.arc(Math.round(r.x), Math.round(r.y), radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 4. Pixelated explosion fireballs
    for (const e of this.explosions) {
      if (e.delay > 0) continue;
      const t = e.age / e.lifetime;
      const radius = e.maxRadius * (t < 0.35 ? t / 0.35 : 1 - (t - 0.35) * 0.45);
      const cx = Math.round(e.x);
      const cy = Math.round(e.y);

      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - t * 0.92);

      // Outer crimson/orange starburst blocks
      const rOuter = Math.max(2, Math.round(radius));
      ctx.fillStyle = t < 0.5 ? '#ef4444' : '#7f1d1d';
      ctx.fillRect(cx - rOuter, cy - Math.round(rOuter * 0.65), rOuter * 2, Math.round(rOuter * 1.3));
      ctx.fillRect(cx - Math.round(rOuter * 0.65), cy - rOuter, Math.round(rOuter * 1.3), rOuter * 2);

      // Mid orange fire layer
      const rMid = Math.max(2, Math.round(radius * 0.72));
      ctx.fillStyle = e.isBase ? '#f59e0b' : '#f97316';
      ctx.fillRect(cx - rMid, cy - rMid, rMid * 2, rMid * 2);

      // Inner bright yellow-white flash core
      if (t < 0.65) {
        const rInner = Math.max(2, Math.round(radius * 0.44 * (1 - t * 0.7)));
        ctx.fillStyle = t < 0.25 ? '#ffffff' : '#fef08a';
        ctx.fillRect(cx - rInner, cy - rInner, rInner * 2, rInner * 2);
      }
      ctx.restore();
    }

    // 5. Crisp pixel sparks & rubble particles
    for (const p of this.particles) {
      const t = p.age / p.lifetime;
      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - t * t);
      ctx.fillStyle = p.color;
      const sz = Math.max(1, Math.round(p.size * (1 - t * 0.35)));
      ctx.fillRect(Math.round(p.x - sz * 0.5), Math.round(p.y - sz * 0.5), sz, sz);
      ctx.restore();
    }
  }

  private dirToAngle(dir: Direction): number {
    switch (dir) {
      case 'UP':
        return 0;
      case 'RIGHT':
        return Math.PI / 2;
      case 'DOWN':
        return Math.PI;
      case 'LEFT':
        return -Math.PI / 2;
    }
  }

  private spawnMuzzleFlash(x: number, y: number, direction: Direction, color: string): void {
    this.muzzleFlashes.push({
      x,
      y,
      direction,
      age: 0,
      lifetime: 0.09,
      color,
    });
    // Tiny puff of 3 hot sparks
    for (let i = 0; i < 3; i++) {
      const angle = this.dirToAngle(direction) - Math.PI / 2 + (this.rand() - 0.5) * 0.9;
      const speed = 35 + this.rand() * 45;
      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        size: 2,
        color: i === 0 ? '#ffffff' : color,
        age: 0,
        lifetime: 0.14 + this.rand() * 0.08,
        drag: 5,
      });
    }
  }

  private spawnTeleportStar(x: number, y: number, color: string): void {
    this.spawnStars.push({
      x,
      y,
      age: 0,
      lifetime: 0.6,
      color,
    });
    this.rings.push({
      x,
      y,
      startRadius: 18,
      endRadius: 4,
      color,
      lineWidth: 2,
      age: 0,
      lifetime: 0.35,
      delay: 0,
    });
  }

  private spawnShieldHit(x: number, y: number): void {
    this.rings.push({
      x,
      y,
      startRadius: 12,
      endRadius: 28,
      color: '#38bdf8',
      lineWidth: 3,
      age: 0,
      lifetime: 0.28,
      delay: 0,
    });
    for (let i = 0; i < 10; i++) {
      const a = (Math.PI * 2 * i) / 10 + this.rand() * 0.3;
      const spd = 45 + this.rand() * 65;
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        size: 3,
        color: i % 2 === 0 ? '#e0f2fe' : '#38bdf8',
        age: 0,
        lifetime: 0.22 + this.rand() * 0.12,
        drag: 4,
      });
    }
  }

  private spawnBrickSparks(x: number, y: number, destroyed: boolean): void {
    const count = destroyed ? 11 : 7;
    const palette = destroyed
      ? ['#d86239', '#b94824', '#8b8075', '#fbbf24']
      : ['#fbbf24', '#d86239', '#a8553a', '#e2b5a2'];

    if (destroyed) {
      this.explosions.push({
        x,
        y,
        maxRadius: 9,
        age: 0,
        lifetime: 0.18,
        delay: 0,
        isBase: false,
      });
    }

    for (let i = 0; i < count; i++) {
      const a = this.rand() * Math.PI * 2;
      const spd = (destroyed ? 40 : 28) + this.rand() * 70;
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        size: destroyed ? 3 + Math.floor(this.rand() * 2) : 2.5,
        color: palette[i % palette.length],
        age: 0,
        lifetime: 0.2 + this.rand() * 0.18,
        drag: 4.5,
      });
    }
  }

  private spawnBounceSparks(x: number, y: number, isEnergy: boolean): void {
    this.rings.push({
      x,
      y,
      startRadius: 2,
      endRadius: isEnergy ? 14 : 10,
      color: isEnergy ? '#22d3ee' : '#e2e8f0',
      lineWidth: 2,
      age: 0,
      lifetime: 0.2,
      delay: 0,
    });

    const colors = isEnergy
      ? ['#ecfeff', '#22d3ee', '#a78bfa']
      : ['#ffffff', '#fef08a', '#cbd5e1'];

    for (let i = 0; i < 9; i++) {
      const a = this.rand() * Math.PI * 2;
      const spd = 55 + this.rand() * 85;
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        size: 2.5,
        color: colors[i % colors.length],
        age: 0,
        lifetime: 0.16 + this.rand() * 0.12,
        drag: 5,
      });
    }
  }

  private spawnBulletCancel(x: number, y: number): void {
    this.rings.push({
      x,
      y,
      startRadius: 2,
      endRadius: 9,
      color: '#fde047',
      lineWidth: 2,
      age: 0,
      lifetime: 0.16,
      delay: 0,
    });
    for (let i = 0; i < 6; i++) {
      const a = this.rand() * Math.PI * 2;
      const spd = 35 + this.rand() * 55;
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        size: 2,
        color: i % 2 === 0 ? '#ffffff' : '#f97316',
        age: 0,
        lifetime: 0.15 + this.rand() * 0.08,
        drag: 5,
      });
    }
  }

  private spawnTankExplosion(x: number, y: number): void {
    this.shakeTimer = Math.max(this.shakeTimer, 0.2);
    this.shakeIntensity = Math.max(this.shakeIntensity, 3.5);

    this.explosions.push({
      x,
      y,
      maxRadius: 20,
      age: 0,
      lifetime: 0.42,
      delay: 0,
      isBase: false,
    });
    this.rings.push({
      x,
      y,
      startRadius: 6,
      endRadius: 34,
      color: '#fb923c',
      lineWidth: 3,
      age: 0,
      lifetime: 0.36,
      delay: 0,
    });

    const colors = ['#ffffff', '#fef08a', '#f97316', '#ef4444', '#475569'];
    for (let i = 0; i < 20; i++) {
      const a = this.rand() * Math.PI * 2;
      const spd = 35 + this.rand() * 110;
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        size: i < 12 ? 3.5 : 4.5,
        color: colors[i % colors.length],
        age: 0,
        lifetime: 0.32 + this.rand() * 0.28,
        drag: 3.2,
      });
    }
  }

  private spawnBaseExplosion(x: number, y: number): void {
    this.shakeTimer = Math.max(this.shakeTimer, 0.55);
    this.shakeIntensity = Math.max(this.shakeIntensity, 8.5);
    this.baseAlertTimer = 0;

    // Staggered multi-wave headquarters blast
    const bursts: Array<[number, number, number, number]> = [
      [0, 0, 34, 0],
      [-10, -8, 22, 0.08],
      [11, 6, 24, 0.14],
      [-6, 10, 20, 0.2],
    ];
    for (const [ox, oy, rad, delay] of bursts) {
      this.explosions.push({
        x: x + ox,
        y: y + oy,
        maxRadius: rad,
        age: 0,
        lifetime: 0.62,
        delay,
        isBase: true,
      });
    }

    this.rings.push({
      x,
      y,
      startRadius: 8,
      endRadius: 64,
      color: '#fde047',
      lineWidth: 4,
      age: 0,
      lifetime: 0.55,
      delay: 0,
    });
    this.rings.push({
      x,
      y,
      startRadius: 6,
      endRadius: 48,
      color: '#ef4444',
      lineWidth: 3,
      age: 0,
      lifetime: 0.5,
      delay: 0.1,
    });

    const colors = ['#ffffff', '#fef08a', '#f59e0b', '#ef4444', '#92400e', '#57534e'];
    for (let i = 0; i < 42; i++) {
      const a = this.rand() * Math.PI * 2;
      const spd = 45 + this.rand() * 165;
      this.particles.push({
        x: x + (this.rand() - 0.5) * 14,
        y: y + (this.rand() - 0.5) * 14,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        size: 3 + Math.floor(this.rand() * 3),
        color: colors[i % colors.length],
        age: 0,
        lifetime: 0.45 + this.rand() * 0.45,
        drag: 2.4,
      });
    }
  }
}
