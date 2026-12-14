import type { Direction, GameEvent } from '../core/types';

interface DebrisParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  rot: number;
  vrot: number;
  color: string;
  age: number;
  lifetime: number;
  drag: number;
}

interface SparkStreak {
  x: number;
  y: number;
  vx: number;
  vy: number;
  length: number;
  width: number;
  color: string;
  age: number;
  lifetime: number;
  drag: number;
}

interface SmokePuff {
  x: number;
  y: number;
  vx: number;
  vy: number;
  startRadius: number;
  endRadius: number;
  color: string;
  maxAlpha: number;
  age: number;
  lifetime: number;
  delay: number;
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
 * Upgraded HD 2D military particle & combat effects engine driven by Core GameEvent[].
 * Features multi-stage explosions (white core -> fiery orange shockwave -> dark smoke),
 * directional spark showers on steel/energy ricochets, tumbling brick chunks,
 * muzzle flash + gunsmoke puffs, glowing shield rings, and tactical spawn flares.
 */
export class Effects2D {
  private debris: DebrisParticle[] = [];
  private sparks: SparkStreak[] = [];
  private smoke: SmokePuff[] = [];
  private rings: RingEffect[] = [];
  private muzzleFlashes: MuzzleFlash[] = [];
  private explosions: ExplosionCore[] = [];
  private spawnStars: SpawnStar[] = [];
  private shakeTimer = 0;
  private shakeIntensity = 0;
  private baseAlertTimer = 0;
  private seed = 2004;

  clear(): void {
    this.debris = [];
    this.sparks = [];
    this.smoke = [];
    this.rings = [];
    this.muzzleFlashes = [];
    this.explosions = [];
    this.spawnStars = [];
    this.shakeTimer = 0;
    this.shakeIntensity = 0;
    this.baseAlertTimer = 0;
  }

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
      x: (this.rand() * 2 - 1) * mag,
      y: (this.rand() * 2 - 1) * mag,
    };
  }

  ingestEvents(events: readonly GameEvent[]): void {
    for (const ev of events) {
      switch (ev.type) {
        case 'TANK_FIRED':
          this.spawnMuzzleFlash(
            ev.x,
            ev.y,
            ev.direction,
            ev.kind === 'AP_SHELL' ? '#38bdf8' : '#fde047',
          );
          break;
        case 'TANK_SPAWNED':
          this.spawnTeleportFlare(
            ev.x,
            ev.y,
            ev.team === 'PLAYER' ? '#f59e0b' : '#dc2626',
          );
          break;
        case 'TANK_SHIELD_HIT':
          this.spawnShieldHit(ev.x, ev.y);
          break;
        case 'TANK_DESTROYED':
          this.spawnTankExplosion(ev.x, ev.y);
          break;
        case 'TILE_DAMAGED':
          this.spawnBrickImpact(ev.x, ev.y, false);
          break;
        case 'TILE_DESTROYED':
          this.spawnBrickImpact(ev.x, ev.y, true);
          break;
        case 'BULLET_BOUNCED':
          this.spawnRicochetSparks(ev.x, ev.y, ev.tileType === 'ENERGY_WALL');
          break;
        case 'BULLET_CANCELLED':
          this.spawnBulletCancel(ev.x, ev.y);
          break;
        case 'BASE_UNDER_ATTACK':
          this.baseAlertTimer = Math.max(this.baseAlertTimer, 1.5);
          this.rings.push({
            x: ev.x,
            y: ev.y,
            startRadius: 12,
            endRadius: 46,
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

    for (let i = this.debris.length - 1; i >= 0; i--) {
      const p = this.debris[i];
      p.age += clampedDt;
      if (p.age >= p.lifetime) {
        this.debris.splice(i, 1);
        continue;
      }
      const damp = Math.max(0, 1 - p.drag * clampedDt);
      p.vx *= damp;
      p.vy *= damp;
      p.x += p.vx * clampedDt;
      p.y += p.vy * clampedDt;
      p.rot += p.vrot * clampedDt;
    }

    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const s = this.sparks[i];
      s.age += clampedDt;
      if (s.age >= s.lifetime) {
        this.sparks.splice(i, 1);
        continue;
      }
      const damp = Math.max(0, 1 - s.drag * clampedDt);
      s.vx *= damp;
      s.vy *= damp;
      s.x += s.vx * clampedDt;
      s.y += s.vy * clampedDt;
    }

    for (let i = this.smoke.length - 1; i >= 0; i--) {
      const sm = this.smoke[i];
      if (sm.delay > 0) {
        sm.delay -= clampedDt;
        continue;
      }
      sm.age += clampedDt;
      if (sm.age >= sm.lifetime) {
        this.smoke.splice(i, 1);
        continue;
      }
      sm.x += sm.vx * clampedDt;
      sm.y += sm.vy * clampedDt;
      sm.vx *= Math.max(0, 1 - 1.6 * clampedDt);
      sm.vy *= Math.max(0, 1 - 1.6 * clampedDt);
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
      const st = this.spawnStars[i];
      st.age += clampedDt;
      if (st.age >= st.lifetime) {
        this.spawnStars.splice(i, 1);
      }
    }
  }

  render(ctx: CanvasRenderingContext2D): void {
    // 1. Clean stylized cel-shaded smoke & dust puffs
    for (const sm of this.smoke) {
      if (sm.delay > 0) continue;
      const t = sm.age / sm.lifetime;
      const eased = 1 - (1 - t) * (1 - t);
      const r = sm.startRadius + (sm.endRadius - sm.startRadius) * eased;
      const alpha = sm.maxAlpha * Math.sin(Math.min(1, t * 2.5) * Math.PI * 0.5) * (1 - t);

      if (alpha <= 0.01) continue;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = sm.color;
      ctx.beginPath();
      ctx.arc(sm.x, sm.y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(28, 35, 49, 0.45)';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.restore();
    }

    // 2. Spawn teleport flares
    for (const s of this.spawnStars) {
      const t = s.age / s.lifetime;
      const pulse = Math.abs(Math.sin(t * Math.PI * 3));
      const arm = 7 + pulse * 11;
      const alpha = Math.max(0, 1 - t * 0.72);

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(s.x, s.y);

      const glow = ctx.createRadialGradient(0, 0, 1, 0, 0, arm * 1.1);
      glow.addColorStop(0, '#ffffff');
      glow.addColorStop(0.35, s.color);
      glow.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, 0, arm * 1.1, 0, Math.PI * 2);
      ctx.fill();

      // Sharp 4-point tactical beacon flare
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(0, -arm);
      ctx.lineTo(2.4, -2.4);
      ctx.lineTo(arm, 0);
      ctx.lineTo(2.4, 2.4);
      ctx.lineTo(0, arm);
      ctx.lineTo(-2.4, 2.4);
      ctx.lineTo(-arm, 0);
      ctx.lineTo(-2.4, -2.4);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // 3. Muzzle flashes (directional blast cone)
    for (const m of this.muzzleFlashes) {
      const t = m.age / m.lifetime;
      const scale = 1 - t * 0.35;
      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - t);
      ctx.translate(m.x, m.y);
      ctx.rotate(this.dirToAngle(m.direction));

      const grad = ctx.createRadialGradient(0, -4 * scale, 1, 0, -5 * scale, 11 * scale);
      grad.addColorStop(0, '#ffffff');
      grad.addColorStop(0.38, m.color);
      grad.addColorStop(0.75, 'rgba(249, 115, 22, 0.55)');
      grad.addColorStop(1, 'rgba(249, 115, 22, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(0, -5 * scale, 5.5 * scale, 10.5 * scale, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 4. Shockwave & shield impact rings
    for (const r of this.rings) {
      if (r.delay > 0) continue;
      const t = r.age / r.lifetime;
      const eased = 1 - (1 - t) * (1 - t);
      const radius = r.startRadius + (r.endRadius - r.startRadius) * eased;

      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - t);
      ctx.strokeStyle = r.color;
      ctx.lineWidth = Math.max(0.8, r.lineWidth * (1 - t * 0.55));
      ctx.beginPath();
      ctx.arc(r.x, r.y, radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 5. Punchy cel-shaded comic/arcade explosion fireballs (layered rings + crisp ink outline)
    for (const e of this.explosions) {
      if (e.delay > 0) continue;
      const t = e.age / e.lifetime;
      const growth = t < 0.28 ? t / 0.28 : 1 - (t - 0.28) * 0.35;
      const radius = Math.max(2, e.maxRadius * growth);

      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - t * t);

      // Outer crimson-orange cel burst with crisp comic ink contour
      ctx.fillStyle = t < 0.45 ? '#f97316' : '#dc2626';
      ctx.beginPath();
      ctx.arc(e.x, e.y, radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#1c2331';
      ctx.lineWidth = 1.6;
      ctx.stroke();

      // Mid vibrant gold-yellow cel core
      ctx.fillStyle = t < 0.35 ? '#fef08a' : '#fb923c';
      ctx.beginPath();
      ctx.arc(e.x - radius * 0.1, e.y - radius * 0.1, radius * 0.66, 0, Math.PI * 2);
      ctx.fill();

      // Blinding white inner flash center
      if (t < 0.42) {
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(e.x - radius * 0.14, e.y - radius * 0.14, radius * 0.36, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 6. Crisp cel-outlined tumbling brick chunks & shrapnel debris
    for (const p of this.debris) {
      const t = p.age / p.lifetime;
      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - t * t);
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.color;
      const sz = p.size * (1 - t * 0.25);
      ctx.fillRect(-sz * 0.5, -sz * 0.4, sz, sz * 0.8);
      ctx.strokeStyle = '#1c2331';
      ctx.lineWidth = 0.9;
      ctx.strokeRect(-sz * 0.5, -sz * 0.4, sz, sz * 0.8);
      ctx.restore();
    }

    // 7. Directional luminous metallic spark streaks
    ctx.save();
    ctx.lineCap = 'round';
    for (const s of this.sparks) {
      const t = s.age / s.lifetime;
      const speed = Math.hypot(s.vx, s.vy);
      if (speed < 1) continue;
      const nx = s.vx / speed;
      const ny = s.vy / speed;
      const len = s.length * (1 - t * 0.5);

      ctx.globalAlpha = Math.max(0, 1 - t);
      ctx.strokeStyle = s.color;
      ctx.lineWidth = s.width * (1 - t * 0.35);
      ctx.beginPath();
      ctx.moveTo(s.x, s.y);
      ctx.lineTo(s.x - nx * len, s.y - ny * len);
      ctx.stroke();
    }
    ctx.restore();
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

  private spawnMuzzleFlash(
    x: number,
    y: number,
    direction: Direction,
    color: string,
  ): void {
    this.muzzleFlashes.push({
      x,
      y,
      direction,
      age: 0,
      lifetime: 0.095,
      color,
    });

    const baseAngle = this.dirToAngle(direction) - Math.PI / 2;

    // Subtle puff of pale gunsmoke drifting forward
    for (let i = 0; i < 2; i++) {
      const a = baseAngle + (this.rand() - 0.5) * 0.5;
      const spd = 16 + this.rand() * 20;
      this.smoke.push({
        x: x + Math.cos(baseAngle) * 3,
        y: y + Math.sin(baseAngle) * 3,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        startRadius: 2.5,
        endRadius: 8 + this.rand() * 3,
        color: '#e5e7eb',
        maxAlpha: 0.42,
        age: 0,
        lifetime: 0.28 + this.rand() * 0.12,
        delay: 0.02,
      });
    }

    // 3 snappy directional barrel sparks
    for (let i = 0; i < 3; i++) {
      const a = baseAngle + (this.rand() - 0.5) * 0.7;
      const spd = 55 + this.rand() * 55;
      this.sparks.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        length: 5 + this.rand() * 3,
        width: 1.4,
        color: i === 0 ? '#ffffff' : color,
        age: 0,
        lifetime: 0.12 + this.rand() * 0.06,
        drag: 5,
      });
    }
  }

  private spawnTeleportFlare(x: number, y: number, color: string): void {
    this.spawnStars.push({
      x,
      y,
      age: 0,
      lifetime: 0.58,
      color,
    });
    this.rings.push({
      x,
      y,
      startRadius: 20,
      endRadius: 5,
      color,
      lineWidth: 2.2,
      age: 0,
      lifetime: 0.36,
      delay: 0,
    });
  }

  private spawnShieldHit(x: number, y: number): void {
    this.rings.push({
      x,
      y,
      startRadius: 12,
      endRadius: 30,
      color: '#38bdf8',
      lineWidth: 3.2,
      age: 0,
      lifetime: 0.3,
      delay: 0,
    });
    this.rings.push({
      x,
      y,
      startRadius: 9,
      endRadius: 24,
      color: '#e0f2fe',
      lineWidth: 1.6,
      age: 0,
      lifetime: 0.24,
      delay: 0.03,
    });

    for (let i = 0; i < 10; i++) {
      const a = (Math.PI * 2 * i) / 10 + (this.rand() - 0.5) * 0.3;
      const spd = 60 + this.rand() * 75;
      this.sparks.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        length: 7 + this.rand() * 4,
        width: 1.6,
        color: i % 2 === 0 ? '#e0f2fe' : '#38bdf8',
        age: 0,
        lifetime: 0.22 + this.rand() * 0.1,
        drag: 4,
      });
    }
  }

  private spawnBrickImpact(x: number, y: number, destroyed: boolean): void {
    // Brick dust puff
    this.smoke.push({
      x,
      y,
      vx: (this.rand() - 0.5) * 14,
      vy: (this.rand() - 0.5) * 14,
      startRadius: destroyed ? 4 : 3,
      endRadius: destroyed ? 13 : 9,
      color: '#8c6954',
      maxAlpha: destroyed ? 0.5 : 0.34,
      age: 0,
      lifetime: destroyed ? 0.38 : 0.26,
      delay: 0,
    });

    if (destroyed) {
      this.explosions.push({
        x,
        y,
        maxRadius: 10,
        age: 0,
        lifetime: 0.19,
        delay: 0,
        isBase: false,
      });
    }

    // Tumbling terracotta brick chunks
    const chunks = destroyed ? 10 : 6;
    const palette = ['#b8502e', '#8e371d', '#6e5c50', '#d4744c'];
    for (let i = 0; i < chunks; i++) {
      const a = this.rand() * Math.PI * 2;
      const spd = (destroyed ? 38 : 26) + this.rand() * 68;
      this.debris.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        size: destroyed ? 2.6 + this.rand() * 2.2 : 2 + this.rand() * 1.4,
        rot: this.rand() * Math.PI,
        vrot: (this.rand() - 0.5) * 14,
        color: palette[i % palette.length],
        age: 0,
        lifetime: 0.24 + this.rand() * 0.2,
        drag: 4.2,
      });
    }

    // Small hot orange impact sparks
    for (let i = 0; i < 4; i++) {
      const a = this.rand() * Math.PI * 2;
      const spd = 65 + this.rand() * 65;
      this.sparks.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        length: 5,
        width: 1.3,
        color: '#fde047',
        age: 0,
        lifetime: 0.14 + this.rand() * 0.08,
        drag: 5,
      });
    }
  }

  private spawnRicochetSparks(x: number, y: number, isEnergy: boolean): void {
    this.rings.push({
      x,
      y,
      startRadius: 2,
      endRadius: isEnergy ? 16 : 10,
      color: isEnergy ? '#c026d3' : '#d97706',
      lineWidth: 2.4,
      age: 0,
      lifetime: 0.2,
      delay: 0,
    });

    const colors = isEnergy
      ? ['#ffffff', '#f0abfc', '#c026d3']
      : ['#ffffff', '#f59e0b', '#ea580c'];

    // Crisp metallic ricochet spark shower
    for (let i = 0; i < 11; i++) {
      const a = this.rand() * Math.PI * 2;
      const spd = 70 + this.rand() * 110;
      this.sparks.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        length: 6 + this.rand() * 5,
        width: 1.5,
        color: colors[i % colors.length],
        age: 0,
        lifetime: 0.16 + this.rand() * 0.12,
        drag: 4.5,
      });
    }
  }

  private spawnBulletCancel(x: number, y: number): void {
    this.rings.push({
      x,
      y,
      startRadius: 2,
      endRadius: 10,
      color: '#fde047',
      lineWidth: 1.8,
      age: 0,
      lifetime: 0.16,
      delay: 0,
    });
    for (let i = 0; i < 6; i++) {
      const a = this.rand() * Math.PI * 2;
      const spd = 45 + this.rand() * 65;
      this.sparks.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        length: 5,
        width: 1.4,
        color: i % 2 === 0 ? '#ffffff' : '#fb923c',
        age: 0,
        lifetime: 0.14 + this.rand() * 0.08,
        drag: 5,
      });
    }
  }

  private spawnTankExplosion(x: number, y: number): void {
    this.shakeTimer = Math.max(this.shakeTimer, 0.22);
    this.shakeIntensity = Math.max(this.shakeIntensity, 3.2);

    // Stage 1 & 2: Blinding white core -> fiery orange blast
    this.explosions.push({
      x,
      y,
      maxRadius: 24,
      age: 0,
      lifetime: 0.44,
      delay: 0,
      isBase: false,
    });

    this.rings.push({
      x,
      y,
      startRadius: 6,
      endRadius: 38,
      color: '#fb923c',
      lineWidth: 3,
      age: 0,
      lifetime: 0.36,
      delay: 0,
    });

    // Stage 3: Expanding dark military smoke puffs
    for (let i = 0; i < 6; i++) {
      const a = (Math.PI * 2 * i) / 6 + this.rand() * 0.5;
      const spd = 12 + this.rand() * 24;
      this.smoke.push({
        x: x + Math.cos(a) * 5,
        y: y + Math.sin(a) * 5,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 6,
        startRadius: 5,
        endRadius: 16 + this.rand() * 8,
        color: i % 2 === 0 ? '#474c52' : '#646b73',
        maxAlpha: 0.56,
        age: 0,
        lifetime: 0.65 + this.rand() * 0.32,
        delay: 0.08 + this.rand() * 0.08,
      });
    }

    // Hot flying shrapnel & sparks
    for (let i = 0; i < 14; i++) {
      const a = this.rand() * Math.PI * 2;
      const spd = 65 + this.rand() * 125;
      this.sparks.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        length: 7 + this.rand() * 6,
        width: 1.7,
        color: i < 5 ? '#ffffff' : i < 10 ? '#fde047' : '#f97316',
        age: 0,
        lifetime: 0.24 + this.rand() * 0.2,
        drag: 3.4,
      });
    }

    const metalColors = ['#47505a', '#2b3138', '#9a4626', '#6b7280'];
    for (let i = 0; i < 10; i++) {
      const a = this.rand() * Math.PI * 2;
      const spd = 35 + this.rand() * 85;
      this.debris.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        size: 2.5 + this.rand() * 2.5,
        rot: this.rand() * Math.PI,
        vrot: (this.rand() - 0.5) * 16,
        color: metalColors[i % metalColors.length],
        age: 0,
        lifetime: 0.35 + this.rand() * 0.3,
        drag: 3.2,
      });
    }
  }

  private spawnBaseExplosion(x: number, y: number): void {
    this.shakeTimer = Math.max(this.shakeTimer, 0.55);
    this.shakeIntensity = Math.max(this.shakeIntensity, 7.5);
    this.baseAlertTimer = 0;

    const bursts: Array<[number, number, number, number]> = [
      [0, 0, 38, 0],
      [-12, -9, 24, 0.09],
      [13, 7, 26, 0.16],
      [-7, 11, 22, 0.23],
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
      endRadius: 72,
      color: '#fde047',
      lineWidth: 4,
      age: 0,
      lifetime: 0.58,
      delay: 0,
    });
    this.rings.push({
      x,
      y,
      startRadius: 6,
      endRadius: 54,
      color: '#ef4444',
      lineWidth: 3,
      age: 0,
      lifetime: 0.5,
      delay: 0.1,
    });

    // Billowing dark smoke plumes
    for (let i = 0; i < 12; i++) {
      const a = this.rand() * Math.PI * 2;
      const spd = 14 + this.rand() * 34;
      this.smoke.push({
        x: x + (this.rand() - 0.5) * 18,
        y: y + (this.rand() - 0.5) * 18,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 8,
        startRadius: 7,
        endRadius: 24 + this.rand() * 12,
        color: i % 2 === 0 ? '#1d1a18' : '#36302b',
        maxAlpha: 0.72,
        age: 0,
        lifetime: 0.85 + this.rand() * 0.45,
        delay: 0.08 + this.rand() * 0.2,
      });
    }

    // Gold/stone rubble & intense spark shower
    for (let i = 0; i < 24; i++) {
      const a = this.rand() * Math.PI * 2;
      const spd = 70 + this.rand() * 165;
      this.sparks.push({
        x: x + (this.rand() - 0.5) * 10,
        y: y + (this.rand() - 0.5) * 10,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        length: 8 + this.rand() * 7,
        width: 1.9,
        color: i % 3 === 0 ? '#ffffff' : i % 3 === 1 ? '#fde047' : '#f97316',
        age: 0,
        lifetime: 0.3 + this.rand() * 0.28,
        drag: 2.6,
      });
    }

    const rubble = ['#d9a432', '#926722', '#4a433d', '#2b2624', '#8f2230'];
    for (let i = 0; i < 18; i++) {
      const a = this.rand() * Math.PI * 2;
      const spd = 40 + this.rand() * 120;
      this.debris.push({
        x: x + (this.rand() - 0.5) * 14,
        y: y + (this.rand() - 0.5) * 14,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        size: 3 + this.rand() * 3.5,
        rot: this.rand() * Math.PI,
        vrot: (this.rand() - 0.5) * 14,
        color: rubble[i % rubble.length],
        age: 0,
        lifetime: 0.45 + this.rand() * 0.4,
        drag: 2.4,
      });
    }
  }
}
