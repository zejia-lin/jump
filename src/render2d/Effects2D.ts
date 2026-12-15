import type {
  Direction,
  GameEvent,
  GameSnapshot,
  PickupCategory,
  PickupKind,
  ProjectileKind,
  TankTeam,
} from '../core/types';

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

interface DeflectArc {
  x: number;
  y: number;
  angle: number;
  radius: number;
  age: number;
  lifetime: number;
}

interface GroundBlastFlash {
  x: number;
  y: number;
  maxHeight: number;
  maxWidth: number;
  age: number;
  lifetime: number;
}

interface WarpStreak {
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  color: string;
  age: number;
  lifetime: number;
}

/**
 * Upgraded HD 2D military particle & combat effects engine driven by Core GameEvent[].
 * Strictly ZERO screen shake for crisp, comfortable daylight readability.
 * Features multi-stage explosions (white core -> fiery orange shockwave -> dark smoke),
 * scaled explosive blasts & mine ground eruptions, warp teleport streaks, golden HQ guardian
 * waves, steel fortification shimmers, spider web silk pulses, grenade firework blasts,
 * fire-extinguisher foam mist clouds, mine-sweeper sonar sweeps, directional spark showers
 * on steel/energy ricochets & frontal armor clangs, tumbling brick chunks, and pickup flares.
 */
export class Effects2D {
  private debris: DebrisParticle[] = [];
  private sparks: SparkStreak[] = [];
  private smoke: SmokePuff[] = [];
  private rings: RingEffect[] = [];
  private muzzleFlashes: MuzzleFlash[] = [];
  private explosions: ExplosionCore[] = [];
  private spawnStars: SpawnStar[] = [];
  private deflectArcs: DeflectArc[] = [];
  private groundBlasts: GroundBlastFlash[] = [];
  private warpStreaks: WarpStreak[] = [];
  private lastFireZonePositions: Array<{ x: number; y: number }> = [];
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
    this.deflectArcs = [];
    this.groundBlasts = [];
    this.warpStreaks = [];
    this.lastFireZonePositions = [];
    this.baseAlertTimer = 0;
  }

  private rand(): number {
    this.seed = (Math.imul(this.seed, 1664525) + 1013904223) >>> 0;
    return this.seed / 4294967296;
  }

  isBaseUnderAttack(): boolean {
    return this.baseAlertTimer > 0;
  }

  /** Strictly disabled per GDD v1.3 — zero canvas jitter. */
  getScreenShakeOffset(): { x: number; y: number } {
    return { x: 0, y: 0 };
  }

  ingestEvents(events: readonly GameEvent[], snapshot?: GameSnapshot): void {
    // Capture collector origins for global powerup events emitted in the same tick
    const pickupOrigins = new Map<PickupKind, { x: number; y: number }>();
    for (const ev of events) {
      if (ev.type === 'PICKUP_COLLECTED') {
        pickupOrigins.set(ev.kind, { x: ev.x, y: ev.y });
      }
    }

    const fallbackX = snapshot ? snapshot.map.width * 0.5 : 208;
    const fallbackY = snapshot ? snapshot.map.height * 0.5 : 208;

    for (const ev of events) {
      switch (ev.type) {
        case 'TANK_FIRED':
          this.spawnMuzzleFlash(
            ev.x,
            ev.y,
            ev.direction,
            this.getMuzzleColor(ev.kind),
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
        case 'TANK_TELEPORTED':
          this.spawnTankTeleported(ev.fromX, ev.fromY, ev.toX, ev.toY, ev.team);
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
        case 'BASE_LIFE_LOST':
          this.spawnBaseLifeLost(ev.x, ev.y);
          break;
        case 'BASE_LIFE_GAINED':
          this.spawnBaseLifeGained(ev.x, ev.y);
          break;
        case 'BASE_DESTROYED':
          this.spawnBaseExplosion(ev.x, ev.y);
          break;
        case 'BASE_FORTIFIED':
          this.spawnBaseFortified(ev.x, ev.y);
          break;
        case 'EXPLOSION':
          this.spawnScaledExplosion(ev.x, ev.y, ev.radiusPx, ev.kind);
          break;
        case 'MINE_PLACED':
          this.spawnMinePlaced(ev.x, ev.y, ev.ownerTeam);
          break;
        case 'MINE_DETECTED':
          this.spawnMineDetected(ev.x, ev.y);
          break;
        case 'MINE_DETONATED':
          this.spawnMineDetonated(ev.x, ev.y, ev.radiusPx);
          break;
        case 'FOREST_IGNITED':
          this.spawnForestIgnited(ev.x, ev.y);
          break;
        case 'FOREST_SCORCHED':
          this.spawnForestScorched(ev.x, ev.y);
          break;
        case 'ARMOR_BLOCKED':
          this.spawnArmorBlocked(ev.x, ev.y);
          break;
        case 'EQUIPMENT_DROPPED':
          this.spawnEquipmentDropped(ev.x, ev.y);
          break;
        case 'PICKUP_SPAWNED':
          this.spawnPickupSpawned(ev.x, ev.y, ev.category, ev.kind);
          break;
        case 'PICKUP_COLLECTED':
          this.spawnPickupCollected(ev.x, ev.y, ev.kind, ev.category);
          break;
        case 'SPIDER_WEB_CAST': {
          const origin = pickupOrigins.get('SPIDER_WEB');
          this.spawnSpiderWebCast(
            origin ? origin.x : fallbackX,
            origin ? origin.y : fallbackY,
            snapshot,
          );
          break;
        }
        case 'GRENADE_BLAST':
          this.spawnGrenadeBlast(ev.x, ev.y, ev.destroyedCount);
          break;
        case 'FIRE_EXTINGUISHED': {
          const origin = pickupOrigins.get('FIRE_EXTINGUISHER');
          this.spawnFireExtinguished(
            origin ? origin.x : fallbackX,
            origin ? origin.y : fallbackY,
            snapshot,
          );
          break;
        }
        case 'MINE_SWEEPER_ACTIVATED': {
          const origin = pickupOrigins.get('MINE_SWEEPER');
          this.spawnMineSweeperActivated(
            origin ? origin.x : fallbackX,
            origin ? origin.y : fallbackY,
            snapshot,
          );
          break;
        }
        default:
          break;
      }
    }
  }

  syncFireZones(snapshot: GameSnapshot): void {
    this.lastFireZonePositions = snapshot.fireZones.map((f) => ({
      x: f.x,
      y: f.y,
    }));
  }

  /**
   * Emits distinct live flight trails per special projectile so every ammo type
   * has unmistakable visual identity in motion:
   * - AP_SHELL: crackling electric-cyan plasma streaks & ionized sparks
   * - HE_SHELL: billowing grey-white rocket smoke puffs & orange tail embers
   * - FLAME_SHELL: swirling orange fire wisps & floating bright embers
   */
  emitProjectileTrails(snapshot: GameSnapshot, dt: number): void {
    if (dt <= 0 || snapshot.projectiles.length === 0) return;

    for (const p of snapshot.projectiles) {
      if (p.kind === 'PRIMARY' || p.kind === 'MACHINE_GUN') continue;

      const speed = Math.hypot(p.vx, p.vy) || 1;
      const nx = p.vx / speed;
      const ny = p.vy / speed;
      const tailX = p.x - nx * 8;
      const tailY = p.y - ny * 8;

      if (p.kind === 'AP_SHELL') {
        // Electric cyan ionized railgun sparks & short streak behind the lance
        if (this.rand() < 0.78) {
          const spread = (this.rand() - 0.5) * 60;
          this.sparks.push({
            x: tailX + (this.rand() - 0.5) * 3,
            y: tailY + (this.rand() - 0.5) * 3,
            vx: -nx * (30 + this.rand() * 35) - ny * spread,
            vy: -ny * (30 + this.rand() * 35) + nx * spread,
            length: 4 + this.rand() * 5,
            width: 1.5,
            color: this.rand() < 0.45 ? '#e0f2fe' : '#38bdf8',
            age: 0,
            lifetime: 0.12 + this.rand() * 0.08,
            drag: 0.9,
          });
        }
      } else if (p.kind === 'HE_SHELL') {
        // Billowing grey-white rocket exhaust smoke puffs behind heavy mortar!
        if (this.rand() < 0.72) {
          this.smoke.push({
            x: tailX + (this.rand() - 0.5) * 3,
            y: tailY + (this.rand() - 0.5) * 3,
            vx: -nx * (14 + this.rand() * 14) + (this.rand() - 0.5) * 14,
            vy: -ny * (14 + this.rand() * 14) + (this.rand() - 0.5) * 14,
            startRadius: 2.6,
            endRadius: 7.4 + this.rand() * 2.5,
            color: this.rand() < 0.5 ? '#64748b' : '#cbd5e1',
            maxAlpha: 0.52,
            age: 0,
            lifetime: 0.28 + this.rand() * 0.14,
            delay: 0,
          });
        }
      } else if (p.kind === 'FLAME_SHELL') {
        // Swirling fiery orange smoke wisp + bright trailing napalm embers!
        if (this.rand() < 0.85) {
          this.smoke.push({
            x: tailX + (this.rand() - 0.5) * 5,
            y: tailY + (this.rand() - 0.5) * 5,
            vx: -nx * (16 + this.rand() * 16) + (this.rand() - 0.5) * 26,
            vy: -ny * (16 + this.rand() * 16) + (this.rand() - 0.5) * 26,
            startRadius: 3.4,
            endRadius: 8.5,
            color: this.rand() < 0.55 ? '#f97316' : '#dc2626',
            maxAlpha: 0.58,
            age: 0,
            lifetime: 0.22 + this.rand() * 0.12,
            delay: 0,
          });
          this.sparks.push({
            x: tailX + (this.rand() - 0.5) * 6,
            y: tailY + (this.rand() - 0.5) * 6,
            vx: -nx * (18 + this.rand() * 28) + (this.rand() - 0.5) * 48,
            vy: -ny * (18 + this.rand() * 28) + (this.rand() - 0.5) * 48,
            length: 3 + this.rand() * 3,
            width: 1.8,
            color: this.rand() < 0.5 ? '#fef08a' : '#fb923c',
            age: 0,
            lifetime: 0.18 + this.rand() * 0.12,
            drag: 0.92,
          });
        }
      }
    }
  }

  update(dt: number): void {
    const clampedDt = Math.min(Math.max(dt, 0), 0.1);
    if (clampedDt <= 0) return;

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

    for (let i = this.deflectArcs.length - 1; i >= 0; i--) {
      const arc = this.deflectArcs[i];
      arc.age += clampedDt;
      if (arc.age >= arc.lifetime) {
        this.deflectArcs.splice(i, 1);
      }
    }

    for (let i = this.groundBlasts.length - 1; i >= 0; i--) {
      const gb = this.groundBlasts[i];
      gb.age += clampedDt;
      if (gb.age >= gb.lifetime) {
        this.groundBlasts.splice(i, 1);
      }
    }

    for (let i = this.warpStreaks.length - 1; i >= 0; i--) {
      const ws = this.warpStreaks[i];
      ws.age += clampedDt;
      if (ws.age >= ws.lifetime) {
        this.warpStreaks.splice(i, 1);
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

    // 4.5 Golden-cyan warp teleport streaks (TANK_TELEPORTED)
    for (const ws of this.warpStreaks) {
      const t = ws.age / ws.lifetime;
      const alpha = Math.max(0, 1 - t * t);
      const dx = ws.toX - ws.fromX;
      const dy = ws.toY - ws.fromY;
      const midX = (ws.fromX + ws.toX) * 0.5 - dy * 0.12;
      const midY = (ws.fromY + ws.toY) * 0.5 + dx * 0.12;

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.lineCap = 'round';

      // Outer golden-cyan warp beam glow
      const beamGrad = ctx.createLinearGradient(ws.fromX, ws.fromY, ws.toX, ws.toY);
      beamGrad.addColorStop(0, '#facc15');
      beamGrad.addColorStop(0.5, ws.color);
      beamGrad.addColorStop(1, '#38bdf8');

      ctx.strokeStyle = beamGrad;
      ctx.lineWidth = Math.max(1.2, 6.2 * (1 - t * 0.72));
      ctx.beginPath();
      ctx.moveTo(ws.fromX, ws.fromY);
      ctx.quadraticCurveTo(midX, midY, ws.toX, ws.toY);
      ctx.stroke();

      // Blinding white core energy thread
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = Math.max(0.8, 2.4 * (1 - t * 0.78));
      ctx.beginPath();
      ctx.moveTo(ws.fromX, ws.fromY);
      ctx.quadraticCurveTo(midX, midY, ws.toX, ws.toY);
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

    // 5.5 Upward mine ground-blast eruption flashes
    for (const gb of this.groundBlasts) {
      const t = gb.age / gb.lifetime;
      const rise = t < 0.25 ? t / 0.25 : 1 - (t - 0.25) * 0.45;
      const h = gb.maxHeight * rise;
      const w = gb.maxWidth * (0.65 + 0.35 * rise);
      const alpha = Math.max(0, 1 - t * t);

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(gb.x, gb.y);

      const grad = ctx.createRadialGradient(0, -h * 0.35, 1, 0, -h * 0.35, h * 0.85);
      grad.addColorStop(0, '#ffffff');
      grad.addColorStop(0.32, '#fef08a');
      grad.addColorStop(0.68, 'rgba(249, 115, 22, 0.85)');
      grad.addColorStop(1, 'rgba(220, 38, 38, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(-w * 0.48, 2);
      ctx.quadraticCurveTo(-w * 0.65, -h * 0.55, 0, -h);
      ctx.quadraticCurveTo(w * 0.65, -h * 0.55, w * 0.48, 2);
      ctx.closePath();
      ctx.fill();

      // Bright blinding ground flash disc
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.ellipse(0, 0, w * 0.55, w * 0.22, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 5.7 Directional metallic armor-deflect arcs
    for (const arc of this.deflectArcs) {
      const t = arc.age / arc.lifetime;
      const r = arc.radius * (0.75 + 0.5 * t);
      const alpha = Math.max(0, 1 - t);

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(arc.x, arc.y);
      ctx.rotate(arc.angle);
      ctx.lineCap = 'round';

      // Dark ink backing arc for daylight readability
      ctx.strokeStyle = '#1c2331';
      ctx.lineWidth = 5.0 * (1 - t * 0.4);
      ctx.beginPath();
      ctx.arc(0, 0, r, -0.78, 0.78);
      ctx.stroke();

      // Bright gold deflect arc
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 3.2 * (1 - t * 0.4);
      ctx.beginPath();
      ctx.arc(0, 0, r, -0.75, 0.75);
      ctx.stroke();

      // Blinding white inner highlight
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.5 * (1 - t * 0.4);
      ctx.beginPath();
      ctx.arc(0, 0, r - 0.8, -0.52, 0.52);
      ctx.stroke();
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
      color: isEnergy ? '#0ea5e9' : '#d97706',
      lineWidth: 2.4,
      age: 0,
      lifetime: 0.2,
      delay: 0,
    });

    const colors = isEnergy
      ? ['#ffffff', '#7dd3fc', '#0284c7']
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

  /* ============================================================================
   * M2 COMBAT PARTICLES & TACTICAL FEEDBACK SPAWNERS
   * ============================================================================ */

  private getMuzzleColor(kind: ProjectileKind): string {
    switch (kind) {
      case 'AP_SHELL':
        return '#38bdf8';
      case 'HE_SHELL':
        return '#f97316';
      case 'FLAME_SHELL':
        return '#fb923c';
      case 'MACHINE_GUN':
        return '#fef08a';
      case 'PRIMARY':
      default:
        return '#fde047';
    }
  }

  /**
   * Scaled explosion for HE_SHELL, MINE, FLAME_IMPACT, and GRENADE.
   * Scales shockwaves, fireballs, dark military smoke plumes, and debris chunks
   * directly from `radiusPx` with ZERO screen shake!
   */
  private spawnScaledExplosion(
    x: number,
    y: number,
    radiusPx: number,
    kind: 'HE_SHELL' | 'MINE' | 'FLAME_IMPACT' | 'GRENADE',
  ): void {
    const safeR = Math.max(12, radiusPx);
    const power = Math.max(0.65, Math.min(2.6, safeR / 22));
    const isGrenade = kind === 'GRENADE';
    const isFlame = kind === 'FLAME_IMPACT';
    const isMine = kind === 'MINE';

    // 1. Scaled multi-ring shockwave
    this.rings.push({
      x,
      y,
      startRadius: Math.max(4, safeR * 0.22),
      endRadius: safeR * 1.22,
      color: isGrenade ? '#facc15' : isMine ? '#ef4444' : isFlame ? '#fb923c' : '#f97316',
      lineWidth: 2.2 + power * 1.4,
      age: 0,
      lifetime: 0.28 + power * 0.14,
      delay: 0,
    });
    this.rings.push({
      x,
      y,
      startRadius: Math.max(3, safeR * 0.15),
      endRadius: safeR * 0.92,
      color: '#fef08a',
      lineWidth: 1.5 + power * 0.9,
      age: 0,
      lifetime: 0.24 + power * 0.1,
      delay: 0.045,
    });
    if (isGrenade || safeR >= 36) {
      this.rings.push({
        x,
        y,
        startRadius: safeR * 0.18,
        endRadius: safeR * 1.42,
        color: isGrenade ? '#ffffff' : '#dc2626',
        lineWidth: 2.8,
        age: 0,
        lifetime: 0.42,
        delay: 0.08,
      });
    }

    // 2. Bright fiery fireball (+ clustered satellite fireballs for large blasts)
    this.explosions.push({
      x,
      y,
      maxRadius: Math.max(13, safeR * 0.72),
      age: 0,
      lifetime: 0.34 + power * 0.14,
      delay: 0,
      isBase: isGrenade,
    });

    const satCount = isGrenade ? 3 : safeR >= 30 ? 2 : 0;
    for (let i = 0; i < satCount; i++) {
      const a = (Math.PI * 2 * i) / satCount + this.rand() * 0.55;
      const dist = safeR * (0.28 + this.rand() * 0.24);
      this.explosions.push({
        x: x + Math.cos(a) * dist,
        y: y + Math.sin(a) * dist,
        maxRadius: safeR * (0.38 + this.rand() * 0.14),
        age: 0,
        lifetime: 0.32 + this.rand() * 0.16,
        delay: 0.045 + i * 0.035,
        isBase: false,
      });
    }

    // 3. Dense military dark-gray smoke plumes
    const smokeCount = Math.round(5 + power * 4.5);
    for (let i = 0; i < smokeCount; i++) {
      const a = (Math.PI * 2 * i) / smokeCount + (this.rand() - 0.5) * 0.5;
      const spd = (10 + this.rand() * 24) * (0.7 + power * 0.45);
      this.smoke.push({
        x: x + Math.cos(a) * safeR * 0.24,
        y: y + Math.sin(a) * safeR * 0.24,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 7,
        startRadius: 4 + power * 2.5,
        endRadius: 12 + power * 9 + this.rand() * 6,
        color: i % 3 === 0 ? '#374151' : i % 3 === 1 ? '#4b5563' : '#1f2937',
        maxAlpha: isFlame ? 0.45 : 0.62,
        age: 0,
        lifetime: 0.52 + power * 0.24 + this.rand() * 0.24,
        delay: 0.06 + this.rand() * 0.1,
      });
    }

    // 4. Flying debris chunks
    const debrisCount = isFlame ? 4 : Math.round(6 + power * 6);
    const debrisPalette = ['#374151', '#1f2937', '#78563a', '#9a4626', '#6b7280'];
    for (let i = 0; i < debrisCount; i++) {
      const a = this.rand() * Math.PI * 2;
      const spd = (35 + this.rand() * 80) * (0.75 + power * 0.45);
      this.debris.push({
        x: x + (this.rand() - 0.5) * safeR * 0.25,
        y: y + (this.rand() - 0.5) * safeR * 0.25,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        size: 2.2 + power * 1.1 + this.rand() * 1.6,
        rot: this.rand() * Math.PI,
        vrot: (this.rand() - 0.5) * 16,
        color: debrisPalette[i % debrisPalette.length],
        age: 0,
        lifetime: 0.28 + power * 0.16 + this.rand() * 0.2,
        drag: 2.9,
      });
    }

    // 5. High-velocity incandescent blast sparks
    const sparkCount = Math.round((isFlame ? 14 : 10) + power * 7);
    for (let i = 0; i < sparkCount; i++) {
      const a = this.rand() * Math.PI * 2;
      const spd = (60 + this.rand() * 120) * (0.75 + power * 0.4);
      this.sparks.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        length: 6 + power * 3 + this.rand() * 4,
        width: 1.5 + power * 0.35,
        color: i % 3 === 0 ? '#ffffff' : i % 3 === 1 ? '#fde047' : '#f97316',
        age: 0,
        lifetime: 0.2 + power * 0.1 + this.rand() * 0.14,
        drag: 3.1,
      });
    }
  }

  /** Crisp expanding red-amber radar ping ring when a concealed enemy mine reveals itself! */
  private spawnMineDetected(x: number, y: number): void {
    this.rings.push({
      x,
      y,
      startRadius: 3.5,
      endRadius: 21,
      color: '#ef4444',
      lineWidth: 2.2,
      age: 0,
      lifetime: 0.38,
      delay: 0,
    });
    this.rings.push({
      x,
      y,
      startRadius: 2.5,
      endRadius: 15,
      color: '#f59e0b',
      lineWidth: 1.5,
      age: 0,
      lifetime: 0.32,
      delay: 0.07,
    });

    // Brief sharp crimson-amber radar alert glint
    this.spawnStars.push({
      x,
      y,
      age: 0,
      lifetime: 0.24,
      color: '#ef4444',
    });
  }

  /** Bright upward ground-blast eruption flash + dirt & spark burst when a mine detonates! */
  private spawnMineDetonated(x: number, y: number, radiusPx: number): void {
    const scale = Math.max(0.85, Math.min(1.45, radiusPx / 24));

    this.groundBlasts.push({
      x,
      y,
      maxHeight: 26 * scale,
      maxWidth: 20 * scale,
      age: 0,
      lifetime: 0.26,
    });

    // Sharp ground flash ring
    this.rings.push({
      x,
      y,
      startRadius: 3,
      endRadius: Math.max(16, radiusPx * 0.7),
      color: '#ffffff',
      lineWidth: 2.4,
      age: 0,
      lifetime: 0.22,
      delay: 0,
    });

    // Upward-biased earth & dirt clods spraying from crater
    const dirtPalette = ['#78563a', '#5c432d', '#3f352f', '#a68a64'];
    const dirtCount = Math.round(7 * scale);
    for (let i = 0; i < dirtCount; i++) {
      const a = -Math.PI * 0.5 + (this.rand() - 0.5) * 1.9;
      const spd = (55 + this.rand() * 85) * scale;
      this.debris.push({
        x: x + (this.rand() - 0.5) * 6,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        size: 2.4 + this.rand() * 2.2,
        rot: this.rand() * Math.PI,
        vrot: (this.rand() - 0.5) * 15,
        color: dirtPalette[i % dirtPalette.length],
        age: 0,
        lifetime: 0.28 + this.rand() * 0.22,
        drag: 3.4,
      });
    }

    // Hot upward spark fountain
    const sparkCount = Math.round(9 * scale);
    for (let i = 0; i < sparkCount; i++) {
      const a = -Math.PI * 0.5 + (this.rand() - 0.5) * 2.2;
      const spd = (75 + this.rand() * 110) * scale;
      this.sparks.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        length: 6 + this.rand() * 5,
        width: 1.6,
        color: i % 2 === 0 ? '#ffffff' : '#facc15',
        age: 0,
        lifetime: 0.18 + this.rand() * 0.14,
        drag: 3.8,
      });
    }
  }

  /** Subtle mechanical dust puff ring when a mine is laid. */
  private spawnMinePlaced(x: number, y: number, ownerTeam: TankTeam): void {
    this.rings.push({
      x,
      y,
      startRadius: 3.5,
      endRadius: 13.5,
      color: ownerTeam === 'PLAYER' ? '#10b981' : '#b8a682',
      lineWidth: 1.6,
      age: 0,
      lifetime: 0.28,
      delay: 0,
    });

    for (let i = 0; i < 4; i++) {
      const a = (Math.PI * 2 * i) / 4 + this.rand() * 0.5;
      const spd = 12 + this.rand() * 14;
      this.smoke.push({
        x: x + Math.cos(a) * 2.5,
        y: y + Math.sin(a) * 2.5,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        startRadius: 2.0,
        endRadius: 6.2 + this.rand() * 2.0,
        color: '#cbb992',
        maxAlpha: 0.36,
        age: 0,
        lifetime: 0.28 + this.rand() * 0.1,
        delay: 0,
      });
    }
  }

  /** Burst of crackling orange embers when a forest tile catches fire! */
  private spawnForestIgnited(x: number, y: number): void {
    this.rings.push({
      x,
      y,
      startRadius: 2.5,
      endRadius: 13,
      color: '#f97316',
      lineWidth: 1.8,
      age: 0,
      lifetime: 0.26,
      delay: 0,
    });

    for (let i = 0; i < 9; i++) {
      const a = this.rand() * Math.PI * 2;
      const spd = 28 + this.rand() * 58;
      this.sparks.push({
        x: x + (this.rand() - 0.5) * 6,
        y: y + (this.rand() - 0.5) * 6,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 16,
        length: 4 + this.rand() * 3.5,
        width: 1.5,
        color: i % 3 === 0 ? '#fef08a' : i % 3 === 1 ? '#fb923c' : '#ef4444',
        age: 0,
        lifetime: 0.22 + this.rand() * 0.18,
        drag: 3.6,
      });
    }
  }

  /** Rising puff of dark ash & smoke as a burned forest transitions to SCORCHED_FOREST. */
  private spawnForestScorched(x: number, y: number): void {
    for (let i = 0; i < 4; i++) {
      const ox = (this.rand() - 0.5) * 8;
      const oy = (this.rand() - 0.5) * 6;
      this.smoke.push({
        x: x + ox,
        y: y + oy,
        vx: (this.rand() - 0.5) * 10,
        vy: -(14 + this.rand() * 14),
        startRadius: 3.2,
        endRadius: 10.5 + this.rand() * 4.5,
        color: i % 2 === 0 ? '#3f3a36' : '#57534e',
        maxAlpha: 0.52,
        age: 0,
        lifetime: 0.55 + this.rand() * 0.28,
        delay: i * 0.04,
      });
    }

    // Tiny tumbling charcoal ash flakes
    for (let i = 0; i < 4; i++) {
      const a = -Math.PI * 0.5 + (this.rand() - 0.5) * 1.4;
      const spd = 16 + this.rand() * 24;
      this.debris.push({
        x: x + (this.rand() - 0.5) * 8,
        y: y + (this.rand() - 0.5) * 6,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        size: 1.8 + this.rand() * 1.4,
        rot: this.rand() * Math.PI,
        vrot: (this.rand() - 0.5) * 10,
        color: i % 2 === 0 ? '#292524' : '#57534e',
        age: 0,
        lifetime: 0.35 + this.rand() * 0.22,
        drag: 2.5,
      });
    }
  }

  /** Directional bright white-gold metallic clang spark shower + tiny shield-deflect arc! */
  private spawnArmorBlocked(x: number, y: number): void {
    const dirAngle = this.rand() * Math.PI * 2;

    // Tiny crisp metallic armor-deflect arc
    this.deflectArcs.push({
      x,
      y,
      angle: dirAngle,
      radius: 9.5,
      age: 0,
      lifetime: 0.24,
    });

    // Crisp bright gold clang ring
    this.rings.push({
      x,
      y,
      startRadius: 2.5,
      endRadius: 14,
      color: '#facc15',
      lineWidth: 2.1,
      age: 0,
      lifetime: 0.2,
      delay: 0,
    });

    // Directional bright white-gold metallic spark shower fanning off the plate
    for (let i = 0; i < 12; i++) {
      const a = dirAngle + (this.rand() - 0.5) * 1.45;
      const spd = 75 + this.rand() * 110;
      this.sparks.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        length: 6 + this.rand() * 5,
        width: 1.65,
        color: i < 5 ? '#ffffff' : i < 9 ? '#fef08a' : '#f59e0b',
        age: 0,
        lifetime: 0.16 + this.rand() * 0.12,
        drag: 4.4,
      });
    }
  }

  /** Radiant celebration sparkle ring on any weapon, powerup, or equipment pickup! */
  private spawnPickupCollected(
    x: number,
    y: number,
    kind: PickupKind,
    category: PickupCategory,
  ): void {
    const primaryRing =
      kind === 'GOLDEN_EAGLE'
        ? '#facc15'
        : kind === 'RAINBOW_FRAME'
          ? '#f472b6'
          : category === 'EQUIPMENT'
            ? '#10b981'
            : category === 'POWERUP'
              ? '#38bdf8'
              : '#facc15';

    const accent =
      kind === 'RAINBOW_FRAME'
        ? '#38bdf8'
        : kind === 'AP_SHELL' || kind === 'ARMOR_UP' || kind === 'AMPHIBIOUS'
          ? '#38bdf8'
          : kind === 'HE_SHELL' || kind === 'FLAME_SHELL' || kind === 'GRENADE' || kind === 'FIRE_EXTINGUISHER'
            ? '#f97316'
            : kind === 'MINE' || kind === 'MINE_SWEEPER' || kind === 'CAMOUFLAGE' || kind === 'UPGRADE_SPEED'
              ? '#10b981'
              : kind === 'SPIDER_WEB'
                ? '#e2e8f0'
                : '#facc15';

    this.rings.push({
      x,
      y,
      startRadius: 5,
      endRadius: kind === 'GOLDEN_EAGLE' ? 38 : 28,
      color: primaryRing,
      lineWidth: kind === 'GOLDEN_EAGLE' ? 3.4 : 2.8,
      age: 0,
      lifetime: 0.38,
      delay: 0,
    });
    this.rings.push({
      x,
      y,
      startRadius: 4,
      endRadius: 22,
      color: accent,
      lineWidth: 2.0,
      age: 0,
      lifetime: 0.32,
      delay: 0.06,
    });

    // Radiant 4-point celebration star flare
    this.spawnStars.push({
      x,
      y,
      age: 0,
      lifetime: kind === 'GOLDEN_EAGLE' ? 0.56 : 0.42,
      color: accent,
    });

    // Radial sparkle burst
    const count = kind === 'GOLDEN_EAGLE' ? 16 : 12;
    for (let i = 0; i < count; i++) {
      const a = (Math.PI * 2 * i) / count + (this.rand() - 0.5) * 0.25;
      const spd = 48 + this.rand() * 68;
      this.sparks.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        length: 5.5 + this.rand() * 3.5,
        width: 1.6,
        color: i % 3 === 0 ? '#ffffff' : i % 3 === 1 ? primaryRing : accent,
        age: 0,
        lifetime: 0.24 + this.rand() * 0.14,
        drag: 4.0,
      });
    }
  }

  /* ============================================================================
   * M3 NON-SHAKING TACTICAL & POWERUP EFFECTS SPAWNERS
   * ============================================================================ */

  /** Explosive launch blast ring + golden-cyan warp streak + landing shockwave & dust! */
  private spawnTankTeleported(
    fromX: number,
    fromY: number,
    toX: number,
    toY: number,
    team: TankTeam,
  ): void {
    // 1. Explosive launch blast ring & flare at origin
    this.rings.push({
      x: fromX,
      y: fromY,
      startRadius: 4,
      endRadius: 30,
      color: '#f97316',
      lineWidth: 3.0,
      age: 0,
      lifetime: 0.34,
      delay: 0,
    });
    this.rings.push({
      x: fromX,
      y: fromY,
      startRadius: 3,
      endRadius: 22,
      color: '#fef08a',
      lineWidth: 2.0,
      age: 0,
      lifetime: 0.26,
      delay: 0.04,
    });
    this.spawnStars.push({
      x: fromX,
      y: fromY,
      age: 0,
      lifetime: 0.36,
      color: '#facc15',
    });

    // Launch smoke puffs
    for (let i = 0; i < 4; i++) {
      const a = (Math.PI * 2 * i) / 4 + this.rand() * 0.5;
      const spd = 16 + this.rand() * 20;
      this.smoke.push({
        x: fromX,
        y: fromY,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        startRadius: 3.5,
        endRadius: 11 + this.rand() * 4,
        color: '#d6cfc0',
        maxAlpha: 0.45,
        age: 0,
        lifetime: 0.36 + this.rand() * 0.14,
        delay: 0,
      });
    }

    // 2. Golden-cyan warp streak connecting origin -> destination
    this.warpStreaks.push({
      fromX,
      fromY,
      toX,
      toY,
      color: team === 'PLAYER' ? '#38bdf8' : '#fbbf24',
      age: 0,
      lifetime: 0.36,
    });

    // Sparkles scattered along the warp path
    const trailSteps = 6;
    for (let i = 1; i < trailSteps; i++) {
      const frac = i / trailSteps;
      const px = fromX + (toX - fromX) * frac + (this.rand() - 0.5) * 6;
      const py = fromY + (toY - fromY) * frac + (this.rand() - 0.5) * 6;
      const a = this.rand() * Math.PI * 2;
      const spd = 24 + this.rand() * 38;
      this.sparks.push({
        x: px,
        y: py,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        length: 5.5 + this.rand() * 3,
        width: 1.5,
        color: i % 2 === 0 ? '#facc15' : '#38bdf8',
        age: 0,
        lifetime: 0.22 + this.rand() * 0.12,
        drag: 4.0,
      });
    }

    // 3. Landing shockwave ring & dust burst at destination
    this.rings.push({
      x: toX,
      y: toY,
      startRadius: 5,
      endRadius: 32,
      color: '#38bdf8',
      lineWidth: 2.8,
      age: 0,
      lifetime: 0.38,
      delay: 0.05,
    });
    this.rings.push({
      x: toX,
      y: toY,
      startRadius: 3,
      endRadius: 20,
      color: '#ffffff',
      lineWidth: 1.8,
      age: 0,
      lifetime: 0.28,
      delay: 0.08,
    });
    this.spawnStars.push({
      x: toX,
      y: toY,
      age: 0,
      lifetime: 0.44,
      color: '#38bdf8',
    });

    for (let i = 0; i < 6; i++) {
      const a = (Math.PI * 2 * i) / 6 + this.rand() * 0.4;
      const spd = 22 + this.rand() * 26;
      this.smoke.push({
        x: toX + Math.cos(a) * 4,
        y: toY + Math.sin(a) * 4,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        startRadius: 3.0,
        endRadius: 10 + this.rand() * 4,
        color: '#cbb992',
        maxAlpha: 0.48,
        age: 0,
        lifetime: 0.38 + this.rand() * 0.16,
        delay: 0.05,
      });
    }
  }

  /** Dramatic golden guardian shockwave burst around HQ when Eagle loses a life! */
  private spawnBaseLifeLost(x: number, y: number): void {
    this.baseAlertTimer = Math.max(this.baseAlertTimer, 1.8);

    this.rings.push({
      x,
      y,
      startRadius: 10,
      endRadius: 72,
      color: '#facc15',
      lineWidth: 4.0,
      age: 0,
      lifetime: 0.56,
      delay: 0,
    });
    this.rings.push({
      x,
      y,
      startRadius: 8,
      endRadius: 56,
      color: '#ffffff',
      lineWidth: 2.6,
      age: 0,
      lifetime: 0.44,
      delay: 0.05,
    });
    this.rings.push({
      x,
      y,
      startRadius: 12,
      endRadius: 48,
      color: '#f59e0b',
      lineWidth: 2.4,
      age: 0,
      lifetime: 0.52,
      delay: 0.12,
    });

    this.spawnStars.push({
      x,
      y,
      age: 0,
      lifetime: 0.62,
      color: '#facc15',
    });

    for (let i = 0; i < 18; i++) {
      const a = (Math.PI * 2 * i) / 18 + (this.rand() - 0.5) * 0.2;
      const spd = 70 + this.rand() * 110;
      this.sparks.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        length: 8 + this.rand() * 5,
        width: 1.9,
        color: i % 3 === 0 ? '#ffffff' : i % 3 === 1 ? '#fef08a' : '#f59e0b',
        age: 0,
        lifetime: 0.34 + this.rand() * 0.2,
        drag: 3.0,
      });
    }
  }

  /** Radiant golden star-flare halo around HQ when Golden Eagle adds +1 base life! */
  private spawnBaseLifeGained(x: number, y: number): void {
    this.rings.push({
      x,
      y,
      startRadius: 8,
      endRadius: 54,
      color: '#facc15',
      lineWidth: 3.2,
      age: 0,
      lifetime: 0.54,
      delay: 0,
    });
    this.rings.push({
      x,
      y,
      startRadius: 6,
      endRadius: 40,
      color: '#fef9c3',
      lineWidth: 2.2,
      age: 0,
      lifetime: 0.46,
      delay: 0.09,
    });
    this.spawnStars.push({
      x,
      y,
      age: 0,
      lifetime: 0.72,
      color: '#facc15',
    });

    for (let i = 0; i < 14; i++) {
      const a = (Math.PI * 2 * i) / 14;
      const spd = 42 + this.rand() * 64;
      this.sparks.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 12,
        length: 6.5 + this.rand() * 4,
        width: 1.7,
        color: i % 2 === 0 ? '#ffffff' : '#fde047',
        age: 0,
        lifetime: 0.36 + this.rand() * 0.2,
        drag: 3.2,
      });
    }
  }

  /** Metallic steel shimmer ring around HQ when Shovel fortifies the fortress! */
  private spawnBaseFortified(x: number, y: number): void {
    this.rings.push({
      x,
      y,
      startRadius: 14,
      endRadius: 56,
      color: '#e2e8f0',
      lineWidth: 3.4,
      age: 0,
      lifetime: 0.48,
      delay: 0,
    });
    this.rings.push({
      x,
      y,
      startRadius: 10,
      endRadius: 44,
      color: '#38bdf8',
      lineWidth: 2.0,
      age: 0,
      lifetime: 0.42,
      delay: 0.07,
    });
    this.spawnStars.push({
      x,
      y,
      age: 0,
      lifetime: 0.45,
      color: '#e2e8f0',
    });

    for (let i = 0; i < 12; i++) {
      const a = (Math.PI * 2 * i) / 12;
      const px = x + Math.cos(a) * 24;
      const py = y + Math.sin(a) * 24;
      const spd = 34 + this.rand() * 42;
      this.sparks.push({
        x: px,
        y: py,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        length: 6 + this.rand() * 3,
        width: 1.6,
        color: i % 2 === 0 ? '#ffffff' : '#94a3b8',
        age: 0,
        lifetime: 0.26 + this.rand() * 0.14,
        drag: 3.8,
      });
    }
  }

  /** Crisp metallic pop + sparkle burst where equipment was knocked off! */
  private spawnEquipmentDropped(x: number, y: number): void {
    this.rings.push({
      x,
      y,
      startRadius: 4,
      endRadius: 22,
      color: '#10b981',
      lineWidth: 2.4,
      age: 0,
      lifetime: 0.32,
      delay: 0,
    });
    this.rings.push({
      x,
      y,
      startRadius: 3,
      endRadius: 15,
      color: '#e2e8f0',
      lineWidth: 1.6,
      age: 0,
      lifetime: 0.24,
      delay: 0.04,
    });

    for (let i = 0; i < 10; i++) {
      const a = (Math.PI * 2 * i) / 10 + (this.rand() - 0.5) * 0.3;
      const spd = 46 + this.rand() * 62;
      this.sparks.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        length: 5 + this.rand() * 3.5,
        width: 1.5,
        color: i % 3 === 0 ? '#ffffff' : i % 3 === 1 ? '#34d399' : '#cbd5e1',
        age: 0,
        lifetime: 0.22 + this.rand() * 0.12,
        drag: 4.0,
      });
    }

    const metalBits = ['#cbd5e1', '#64748b', '#10b981'];
    for (let i = 0; i < 4; i++) {
      const a = this.rand() * Math.PI * 2;
      const spd = 30 + this.rand() * 48;
      this.debris.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        size: 2.0 + this.rand() * 1.4,
        rot: this.rand() * Math.PI,
        vrot: (this.rand() - 0.5) * 14,
        color: metalBits[i % metalBits.length],
        age: 0,
        lifetime: 0.28 + this.rand() * 0.16,
        drag: 3.6,
      });
    }
  }

  /** Bright subtle drop-in landing ring when a pickup spawns! */
  private spawnPickupSpawned(
    x: number,
    y: number,
    category: PickupCategory,
    kind: PickupKind,
  ): void {
    const color =
      kind === 'GOLDEN_EAGLE'
        ? '#facc15'
        : category === 'EQUIPMENT'
          ? '#10b981'
          : category === 'POWERUP'
            ? '#38bdf8'
            : '#f59e0b';

    this.rings.push({
      x,
      y,
      startRadius: 22,
      endRadius: 8,
      color,
      lineWidth: 2.2,
      age: 0,
      lifetime: 0.34,
      delay: 0,
    });
    this.rings.push({
      x,
      y,
      startRadius: 6,
      endRadius: 20,
      color: '#ffffff',
      lineWidth: 1.4,
      age: 0,
      lifetime: 0.28,
      delay: 0.12,
    });
    this.spawnStars.push({
      x,
      y,
      age: 0,
      lifetime: 0.34,
      color,
    });
  }

  /** Expanding white silk web pulse rings across the arena when Spider Web is cast! */
  private spawnSpiderWebCast(
    originX: number,
    originY: number,
    snapshot?: GameSnapshot,
  ): void {
    const arenaR = snapshot
      ? Math.hypot(snapshot.map.width, snapshot.map.height) * 0.65
      : 360;

    this.rings.push({
      x: originX,
      y: originY,
      startRadius: 10,
      endRadius: arenaR,
      color: '#ffffff',
      lineWidth: 3.2,
      age: 0,
      lifetime: 0.62,
      delay: 0,
    });
    this.rings.push({
      x: originX,
      y: originY,
      startRadius: 6,
      endRadius: arenaR * 0.78,
      color: '#cbd5e1',
      lineWidth: 2.0,
      age: 0,
      lifetime: 0.56,
      delay: 0.08,
    });
    this.rings.push({
      x: originX,
      y: originY,
      startRadius: 4,
      endRadius: arenaR * 0.52,
      color: '#e0e7ff',
      lineWidth: 1.6,
      age: 0,
      lifetime: 0.48,
      delay: 0.16,
    });

    // Crisp silk snare rings tightening around every alive enemy tank
    if (snapshot) {
      for (const enemy of snapshot.enemies) {
        if (!enemy.alive) continue;
        const ex = enemy.x + enemy.width * 0.5;
        const ey = enemy.y + enemy.height * 0.5;
        this.rings.push({
          x: ex,
          y: ey,
          startRadius: 26,
          endRadius: 12,
          color: '#ffffff',
          lineWidth: 2.2,
          age: 0,
          lifetime: 0.36,
          delay: 0.08,
        });
      }
    }
  }

  /** Bright golden-white flash ring + celebratory firework explosion particles (ZERO shake!). */
  private spawnGrenadeBlast(x: number, y: number, destroyedCount: number): void {
    const scale = Math.min(1.4, 0.95 + destroyedCount * 0.1);

    this.rings.push({
      x,
      y,
      startRadius: 8,
      endRadius: 96 * scale,
      color: '#ffffff',
      lineWidth: 4.2,
      age: 0,
      lifetime: 0.46,
      delay: 0,
    });
    this.rings.push({
      x,
      y,
      startRadius: 6,
      endRadius: 72 * scale,
      color: '#facc15',
      lineWidth: 3.2,
      age: 0,
      lifetime: 0.52,
      delay: 0.05,
    });
    this.rings.push({
      x,
      y,
      startRadius: 10,
      endRadius: 52 * scale,
      color: '#f97316',
      lineWidth: 2.4,
      age: 0,
      lifetime: 0.44,
      delay: 0.1,
    });

    this.explosions.push({
      x,
      y,
      maxRadius: 32 * scale,
      age: 0,
      lifetime: 0.48,
      delay: 0,
      isBase: true,
    });
    this.spawnStars.push({
      x,
      y,
      age: 0,
      lifetime: 0.55,
      color: '#fef08a',
    });

    // Big radial firework explosion sparks (zero screen shake)
    const sparkCount = 24;
    const fireworkColors = ['#ffffff', '#fef08a', '#facc15', '#fb923c', '#ef4444'];
    for (let i = 0; i < sparkCount; i++) {
      const a = (Math.PI * 2 * i) / sparkCount + (this.rand() - 0.5) * 0.18;
      const spd = (80 + this.rand() * 145) * scale;
      this.sparks.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        length: 8 + this.rand() * 6,
        width: 2.0,
        color: fireworkColors[i % fireworkColors.length],
        age: 0,
        lifetime: 0.34 + this.rand() * 0.24,
        drag: 2.6,
      });
    }
  }

  /** Cool icy-blue mist wave + refreshing foam cloud bursts over extinguished flames! */
  private spawnFireExtinguished(
    originX: number,
    originY: number,
    snapshot?: GameSnapshot,
  ): void {
    const arenaR = snapshot
      ? Math.hypot(snapshot.map.width, snapshot.map.height) * 0.55
      : 320;

    this.rings.push({
      x: originX,
      y: originY,
      startRadius: 8,
      endRadius: arenaR,
      color: '#7dd3fc',
      lineWidth: 3.4,
      age: 0,
      lifetime: 0.56,
      delay: 0,
    });
    this.rings.push({
      x: originX,
      y: originY,
      startRadius: 5,
      endRadius: arenaR * 0.72,
      color: '#e0f2fe',
      lineWidth: 2.2,
      age: 0,
      lifetime: 0.48,
      delay: 0.08,
    });

    // Foam bursts at origin
    this.emitFoamBurst(originX, originY, 6);

    // Cool icy-blue foam clouds directly over every recently burning fire zone!
    const targets = this.lastFireZonePositions;
    const maxBursts = Math.min(targets.length, 24);
    for (let i = 0; i < maxBursts; i++) {
      const pt = targets[i];
      this.emitFoamBurst(pt.x, pt.y, 3);
      this.rings.push({
        x: pt.x,
        y: pt.y,
        startRadius: 3,
        endRadius: 16,
        color: '#bae6fd',
        lineWidth: 1.8,
        age: 0,
        lifetime: 0.36,
        delay: 0.03 * (i % 5),
      });
    }
  }

  private emitFoamBurst(x: number, y: number, count: number): void {
    const mistColors = ['#e0f2fe', '#bae6fd', '#7dd3fc', '#ffffff'];
    for (let i = 0; i < count; i++) {
      const a = (Math.PI * 2 * i) / count + this.rand() * 0.6;
      const spd = 14 + this.rand() * 28;
      this.smoke.push({
        x: x + (this.rand() - 0.5) * 6,
        y: y + (this.rand() - 0.5) * 6,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 8,
        startRadius: 4.5,
        endRadius: 13 + this.rand() * 6,
        color: mistColors[i % mistColors.length],
        maxAlpha: 0.66,
        age: 0,
        lifetime: 0.48 + this.rand() * 0.24,
        delay: 0.02 * (i % 3),
      });
    }
  }

  /** Expanding green-cyan sonar sweep rings + radar lock pings on revealed enemy mines! */
  private spawnMineSweeperActivated(
    originX: number,
    originY: number,
    snapshot?: GameSnapshot,
  ): void {
    const arenaR = snapshot
      ? Math.hypot(snapshot.map.width, snapshot.map.height) * 0.72
      : 380;

    this.rings.push({
      x: originX,
      y: originY,
      startRadius: 8,
      endRadius: arenaR,
      color: '#10b981',
      lineWidth: 3.4,
      age: 0,
      lifetime: 0.72,
      delay: 0,
    });
    this.rings.push({
      x: originX,
      y: originY,
      startRadius: 6,
      endRadius: arenaR * 0.85,
      color: '#22d3ee',
      lineWidth: 2.2,
      age: 0,
      lifetime: 0.68,
      delay: 0.1,
    });
    this.rings.push({
      x: originX,
      y: originY,
      startRadius: 4,
      endRadius: arenaR * 0.62,
      color: '#a7f3d0',
      lineWidth: 1.6,
      age: 0,
      lifetime: 0.58,
      delay: 0.2,
    });

    // Crisp green-cyan sonar pings on every detected enemy mine
    if (snapshot) {
      for (const mine of snapshot.mines) {
        if (mine.ownerTeam === 'ENEMY' && mine.detected) {
          this.rings.push({
            x: mine.x,
            y: mine.y,
            startRadius: 3,
            endRadius: 18,
            color: '#34d399',
            lineWidth: 2.0,
            age: 0,
            lifetime: 0.42,
            delay: 0.12,
          });
        }
      }
    }
  }
}
