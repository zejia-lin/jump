import type {
  Direction,
  EnemyType,
  EquipmentType,
  ProjectileState,
  TankState,
} from '../core/types';
import type { AssetKey, HDAssetStore } from './AssetLoader';

function getTankAssetKey(tank: TankState): AssetKey {
  if (tank.team === 'PLAYER') {
    return tank.playerId === 2 ? 'tank_p2' : 'tank_p1';
  }
  switch (tank.enemyType) {
    case 'RAPID':
      return 'tank_enemy_rapid';
    case 'ASSAULT':
      return 'tank_enemy_assault';
    case 'FLAME':
      return 'tank_enemy_flame';
    case 'DEMOLITION':
      return 'tank_enemy_demo';
    case 'ARMOR_PIERCING':
      return 'tank_enemy_ap';
    case 'MINELAYER':
      return 'tank_enemy_mine';
    case 'STANDARD':
    default:
      return 'tank_enemy_standard';
  }
}

/** Per-class visual render span so tiny grunts, sleek rushers, and massive heavy juggernauts are unmistakable at a glance. */
function getTankSpriteSpan(tank: TankState): number {
  if (tank.team === 'PLAYER') {
    return 70;
  }
  switch (tank.enemyType) {
    case 'STANDARD':
      return 54; // Noticeably smaller, simpler plain grunt
    case 'RAPID':
      return 63; // Sleek nimble needle-nose speed racer
    case 'MINELAYER':
      return 66; // Industrial yellow/black minelayer
    case 'ASSAULT':
      return 70; // Broad fierce twin-cannon armored rapid striker
    case 'FLAME':
      return 74; // Prominent oversized twin pressurized fuel canisters
    case 'ARMOR_PIERCING':
      return 82; // Massive super-heavy twin-railgun juggernaut (matches Demolition stature!)
    case 'DEMOLITION':
      return 82; // Massive widest heavy siege juggernaut
    default:
      return 56;
  }
}

const INK = '#1c2331';

function directionToAngle(dir: Direction): number {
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

function traceRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const rad = Math.min(r, w * 0.5, h * 0.5);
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

function drawHazardStripes(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  stripeStep = 6,
): void {
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();

  ctx.fillStyle = '#facc15';
  ctx.fillRect(x, y, w, h);

  ctx.fillStyle = INK;
  for (let sx = x - h; sx < x + w + h; sx += stripeStep) {
    ctx.beginPath();
    ctx.moveTo(sx, y);
    ctx.lineTo(sx + stripeStep * 0.48, y);
    ctx.lineTo(sx + stripeStep * 0.48 - h * 0.6, y + h);
    ctx.lineTo(sx - h * 0.6, y + h);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

interface ChassisMetrics {
  trackOuter: number;
  trackW: number;
  trackLen: number;
  shadowW: number;
  shadowH: number;
}

function getChassisMetrics(tank: TankState): ChassisMetrics {
  if (tank.team === 'PLAYER') {
    return { trackOuter: 30, trackW: 11, trackLen: 56, shadowW: 54, shadowH: 58 };
  }
  switch (tank.enemyType) {
    case 'RAPID':
      return { trackOuter: 21, trackW: 8, trackLen: 52, shadowW: 36, shadowH: 54 };
    case 'ASSAULT':
      return { trackOuter: 27, trackW: 10, trackLen: 56, shadowW: 48, shadowH: 60 };
    case 'FLAME':
      return { trackOuter: 30, trackW: 10.5, trackLen: 56, shadowW: 62, shadowH: 56 };
    case 'DEMOLITION':
      return { trackOuter: 35, trackW: 14, trackLen: 64, shadowW: 70, shadowH: 66 };
    case 'ARMOR_PIERCING':
      return { trackOuter: 35, trackW: 14, trackLen: 64, shadowW: 70, shadowH: 66 };
    case 'MINELAYER':
      return { trackOuter: 28, trackW: 10, trackLen: 52, shadowW: 50, shadowH: 54 };
    case 'STANDARD':
    default:
      return { trackOuter: 21, trackW: 8.5, trackLen: 42, shadowW: 38, shadowH: 44 };
  }
}

/**
 * Cel-Shaded Illustrated 64x64-precision daylight vehicle renderer.
 * Features crisp ink outlines (#1c2331), 2-tone cel shading, specular shines,
 * gorgeous Pearl-White Heroic Ace Vanguard Player Tanks (1P Gold / 2P Emerald),
 * and 6 enemy classes with completely exclusive color identities + exaggerated iconic props.
 */
export function drawTank(
  ctx: CanvasRenderingContext2D,
  tank: TankState,
  timeSec: number,
  assets?: HDAssetStore,
  players?: readonly TankState[],
): void {
  if (!tank.alive) return;

  const cx = tank.x + tank.width * 0.5;
  const cy = tank.y + tank.height * 0.5;
  const scale = tank.width / 64;
  const rot = directionToAngle(tank.direction);
  const metrics = getChassisMetrics(tank);
  const spriteSpan = getTankSpriteSpan(tank);
  const assetKey = getTankAssetKey(tank);
  const hdSprite = assets
    ? tank.team === 'ENEMY'
      ? assets.getTankVariant(assetKey, tank.colorVariant)
      : assets.get(assetKey)
    : null;

  // Camouflage stealth translucency inside dense forest (unless recently fired)
  const isCamoStealth =
    tank.equipment === 'CAMOUFLAGE' &&
    tank.inForest &&
    tank.fireExposeTimer <= 0;

  let stealthAlpha = 1.0;
  if (isCamoStealth) {
    if (tank.team === 'PLAYER') {
      stealthAlpha = 0.44;
    } else {
      let playerNearby = false;
      if (players) {
        for (const p of players) {
          if (!p.alive) continue;
          const pcx = p.x + p.width * 0.5;
          const pcy = p.y + p.height * 0.5;
          if (Math.hypot(pcx - cx, pcy - cy) <= 80) {
            playerNearby = true;
            break;
          }
        }
      }
      stealthAlpha = playerNearby ? 0.42 : 0.08;
    }
  }

  ctx.save();
  if (stealthAlpha < 1.0) {
    ctx.globalAlpha = stealthAlpha;
  }

  ctx.translate(cx, cy);
  ctx.scale(scale, scale);

  // 1. Clean soft daylight SE drop shadow
  ctx.save();
  ctx.translate(4.0, 4.6);
  ctx.rotate(rot);
  const shW =
    tank.equipment === 'SNOW_TREADS' ? metrics.shadowW + 14 : metrics.shadowW;
  ctx.fillStyle = 'rgba(24, 30, 38, 0.30)';
  traceRoundedRect(ctx, -shW * 0.5, -metrics.shadowH * 0.5, shW, metrics.shadowH, 8);
  ctx.fill();
  ctx.restore();

  // Subtle hero rim glow under Player Vanguard tanks so they stand out unmistakably
  if (tank.team === 'PLAYER' && !isCamoStealth) {
    const heroGlow = ctx.createRadialGradient(0, 0, 14, 0, 0, 38);
    if (tank.playerId === 2) {
      heroGlow.addColorStop(0, 'rgba(16, 185, 129, 0.26)');
      heroGlow.addColorStop(1, 'rgba(16, 185, 129, 0)');
    } else {
      heroGlow.addColorStop(0, 'rgba(245, 158, 11, 0.28)');
      heroGlow.addColorStop(1, 'rgba(245, 158, 11, 0)');
    }
    ctx.fillStyle = heroGlow;
    ctx.beginPath();
    ctx.arc(0, 0, 38, 0, Math.PI * 2);
    ctx.fill();
  }

  // Red-Flashing Elite Enemy crimson-gold glowing beacon aura (suppressed if deeply stealthed)
  if (tank.isElite && tank.team === 'ENEMY' && stealthAlpha > 0.15) {
    drawEliteBeaconUnderGlow(ctx, timeSec, spriteSpan * 0.54);
  }

  // 2. Oriented HD pre-rendered vehicle sprite + equipment attachments
  ctx.save();
  ctx.rotate(rot);

  if (hdSprite) {
    // Subtle engine vibration & sliding ice-skid feedback
    const rumbleY = tank.moving ? Math.sin(tank.treadFrame * 3.8) * 0.55 : 0;
    ctx.drawImage(
      hdSprite,
      -spriteSpan * 0.5,
      -spriteSpan * 0.5 + rumbleY,
      spriteSpan,
      spriteSpan,
    );

    // Subtle live class motion accents so key roles pop immediately in action
    if (tank.team === 'ENEMY') {
      if (tank.enemyType === 'FLAME') {
        // Live flickering pilot flame at the flamethrower nozzle tip
        const flick = 0.8 + 0.35 * Math.sin(timeSec * 22 + tank.x);
        const ny = -spriteSpan * 0.44 + rumbleY;
        const g = ctx.createRadialGradient(0, ny, 0.5, 0, ny, 7.5 * flick);
        g.addColorStop(0, 'rgba(255, 254, 210, 0.95)');
        g.addColorStop(0.45, 'rgba(249, 115, 22, 0.82)');
        g.addColorStop(1, 'rgba(220, 38, 38, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(0, ny, 7.5 * flick, 0, Math.PI * 2);
        ctx.fill();
      } else if (tank.enemyType === 'RAPID' && tank.moving) {
        // Twin bright blue speed-thruster plumes behind the fast needle-nose rusher
        const jet = 0.75 + 0.3 * Math.sin(timeSec * 28);
        const ty = spriteSpan * 0.45 + rumbleY;
        ctx.fillStyle = 'rgba(56, 189, 248, 0.78)';
        for (const jx of [-5.5, 5.5]) {
          ctx.beginPath();
          ctx.moveTo(jx - 2.4, ty);
          ctx.lineTo(jx + 2.4, ty);
          ctx.lineTo(jx, ty + 8.5 * jet);
          ctx.closePath();
          ctx.fill();
        }
      } else if (tank.enemyType === 'ARMOR_PIERCING') {
        // Subtle pulsing cyan electromagnetic rail charge along the long sniper barrel
        const charge = 0.35 + 0.35 * Math.sin(timeSec * 5.2);
        ctx.fillStyle = `rgba(125, 211, 252, ${charge.toFixed(2)})`;
        ctx.fillRect(-2.2, -spriteSpan * 0.45 + rumbleY, 4.4, spriteSpan * 0.32);
      }
    }

    if (tank.sliding) {
      ctx.fillStyle = 'rgba(125, 211, 252, 0.65)';
      ctx.fillRect(-24, 29, 10, 5);
      ctx.fillRect(14, 29, 10, 5);
    }

    // Subtle upgraded primary-level chevron indicator on player tanks (Lv1+)
    if (tank.team === 'PLAYER' && tank.primaryLevel >= 1) {
      ctx.save();
      ctx.strokeStyle = tank.playerId === 2 ? '#a7f3d0' : '#fef08a';
      ctx.lineWidth = 1.6;
      const chevrons = Math.min(3, tank.primaryLevel);
      for (let i = 0; i < chevrons; i++) {
        const cyOff = 24 - i * 3.5;
        ctx.beginPath();
        ctx.moveTo(-5, cyOff + 2);
        ctx.lineTo(0, cyOff - 1.5);
        ctx.lineTo(5, cyOff + 2);
        ctx.stroke();
      }
      ctx.restore();
    }
  } else {
    drawTreads(
      ctx,
      tank.treadFrame,
      metrics,
      tank.equipment === 'SNOW_TREADS',
      tank.sliding,
      tank.team === 'PLAYER',
    );

    if (tank.team === 'PLAYER') {
      drawPlayerVanguard(ctx, tank, timeSec);
    } else {
      drawEnemyVehicle(ctx, tank, timeSec);
    }
  }

  if (tank.equipment === 'CAMOUFLAGE') {
    drawCamouflageNetting(ctx);
  }
  if (tank.equipment === 'SNOW_TREADS') {
    drawSnowWings(ctx, metrics, spriteSpan);
  }
  if (tank.equipment === 'FRONTAL_ARMOR') {
    drawFrontalArmorCrescent(ctx, metrics, spriteSpan, timeSec);
  }
  if (tank.equipment === 'AMPHIBIOUS') {
    drawAmphibiousBorderFrame(ctx, metrics, spriteSpan, timeSec);
  }
  if (tank.equipment === 'RAINBOW_FRAME') {
    drawRainbowBorderFrame(ctx, metrics, spriteSpan, timeSec);
  }

  ctx.restore();

  // 2.5 Red-Flashing Elite Enemy crisp pulsing crimson-gold beacon rim
  if (tank.isElite && tank.team === 'ENEMY' && stealthAlpha > 0.15) {
    drawEliteBeaconRim(ctx, timeSec, spriteSpan * 0.49);
  }

  // 2.8 Spider Web Snare translucent radial web draped across webbed tanks
  if (tank.webbedTimer > 0) {
    drawSpiderWebOverlay(ctx, tank.webbedTimer, timeSec, spriteSpan * 0.52);
  }

  // 2.9 HE_SHELL Damaged Chassis Slow visual (sputtering dark smoke puffs + orange track sparks)
  if (tank.slowedTimer > 0) {
    drawChassisDamagedOverlay(ctx, tank.slowedTimer, timeSec, spriteSpan * 0.52);
  }

  // 3. Shield outer energy ring (up to 5 layers + 0.5 half-segments!)
  if (tank.shield > 0) {
    drawShieldRing(ctx, tank.shield, tank.maxShield, timeSec, spriteSpan * 0.5 + 3.5);
  }

  // 4. Invulnerability flashing hexagonal energy halo
  if (tank.invulnerableTimer > 0) {
    drawInvulnerabilityHalo(ctx, tank.invulnerableTimer, timeSec);
  }

  ctx.restore();
}

function drawChassisDamagedOverlay(
  ctx: CanvasRenderingContext2D,
  slowedTimer: number,
  timeSec: number,
  radius: number,
): void {
  const fade = slowedTimer < 0.8 ? Math.max(0.25, slowedTimer / 0.8) : 1;
  const pulse = 0.5 + 0.5 * Math.sin(timeSec * 12);

  ctx.save();
  ctx.globalAlpha = fade;

  // Dashed amber-orange damaged-chassis ring around crippled treads
  ctx.strokeStyle = `rgba(249, 115, 22, ${(0.55 + pulse * 0.35).toFixed(2)})`;
  ctx.lineWidth = 1.6;
  ctx.setLineDash([4, 3]);
  ctx.lineDashOffset = -timeSec * 14;
  ctx.beginPath();
  ctx.arc(0, 0, radius + 1.5, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  // 3 rising dark chassis-damage smoke puffs
  for (let i = 0; i < 3; i++) {
    const cycle = ((timeSec * 1.35 + i * 0.33) % 1 + 1) % 1;
    const angle = i * 2.1 + 0.5;
    const sx = Math.cos(angle) * (radius * 0.45) + Math.sin(timeSec * 5 + i) * 2;
    const sy = Math.sin(angle) * (radius * 0.35) - cycle * 11;
    const sr = 2.2 + cycle * 3.8;
    const alpha = Math.sin(cycle * Math.PI) * 0.65 * fade;
    if (alpha > 0.03) {
      ctx.fillStyle = `rgba(45, 42, 40, ${alpha.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(sx, sy, sr, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Flickering orange-yellow damaged-gear sparks at opposite corners of the treads
  if (Math.sin(timeSec * 28) > -0.1) {
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(-radius * 0.65, radius * 0.35);
    ctx.lineTo(-radius * 0.92, radius * 0.52);
    ctx.moveTo(radius * 0.65, -radius * 0.35);
    ctx.lineTo(radius * 0.92, -radius * 0.52);
    ctx.stroke();
  }

  ctx.restore();
}

function drawTreads(
  ctx: CanvasRenderingContext2D,
  treadFrame: number,
  metrics: ChassisMetrics,
  hasSnowTreads: boolean,
  sliding: boolean,
  isPlayer: boolean,
): void {
  const { trackOuter, trackW, trackLen } = metrics;
  const halfLen = trackLen * 0.5;

  for (const side of [-1, 1]) {
    const tx = side < 0 ? -trackOuter : trackOuter - trackW;

    ctx.fillStyle = isPlayer ? '#334155' : '#262f3b';
    traceRoundedRect(ctx, tx, -halfLen, trackW, trackLen, 3);
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.0;
    ctx.stroke();

    // Animated crisp steel cleats
    const phase = ((treadFrame * 5.5) % 6 + 6) % 6;
    for (let y = -halfLen + 2 + phase; y < halfLen - 2; y += 6) {
      ctx.fillStyle = hasSnowTreads ? '#f1f5f9' : '#64748b';
      ctx.fillRect(tx + 1.2, y, trackW - 2.4, 2.5);
      ctx.fillStyle = '#18202a';
      ctx.fillRect(tx + 1.2, y + 2.5, trackW - 2.4, 1.4);

      if (hasSnowTreads) {
        ctx.fillStyle = '#ffffff';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 1.0;
        const spikeX = side < 0 ? tx - 3 : tx + trackW;
        ctx.fillRect(spikeX, y, 3, 2.6);
        ctx.strokeRect(spikeX, y, 3, 2.6);
      }
    }
  }

  if (sliding) {
    ctx.fillStyle = 'rgba(125, 211, 252, 0.65)';
    ctx.fillRect(-trackOuter + 1, halfLen + 1, trackW - 2, 5);
    ctx.fillRect(trackOuter - trackW + 1, halfLen + 1, trackW - 2, 5);
  }
}

/* ============================================================================
 * PLAYER TANKS (1P & 2P) — GORGEOUS ACE VANGUARD MECHA-TANKS!
 * 1P: Pearl-White + Royal Sunburst Gold + Cobalt Stripes + Cyan Visor + Gold Star
 * 2P: Ice-Pearl-White + Vibrant Jade-Emerald + Gold Chevrons + Amber Visor + Wings
 * ============================================================================ */
function drawPlayerVanguard(
  ctx: CanvasRenderingContext2D,
  tank: TankState,
  timeSec: number,
): void {
  const isP2 = tank.playerId === 2;
  const lvl = Math.max(0, Math.min(3, tank.primaryLevel));

  const hullBase = isP2 ? '#f4faf8' : '#ffffff';
  const hullShade = isP2 ? '#cde3dc' : '#d8e0eb';
  const accentMain = isP2 ? '#10b981' : '#f59e0b';
  const accentHi = isP2 ? '#5eead4' : '#fde047';
  const accentDark = isP2 ? '#047857' : '#b45309';
  const stripeCol = isP2 ? '#f59e0b' : '#2563eb';
  const visorCol = isP2 ? '#fbbf24' : '#38bdf8';
  const visorHi = isP2 ? '#fef9c3' : '#e0f2fe';

  // 1. Swept-Back Winged Armor Side Skirts (iconic Gundam / Ace Commander silhouette!)
  for (const side of [-1, 1]) {
    ctx.fillStyle = accentMain;
    ctx.beginPath();
    ctx.moveTo(side * 20, -21);
    ctx.lineTo(side * 31, -13);
    ctx.lineTo(side * 31, 19);
    ctx.lineTo(side * 24, 24);
    ctx.lineTo(side * 20, 21);
    ctx.closePath();
    ctx.fill();

    // Crisp sunlit cel highlight strip on outer wing
    ctx.fillStyle = accentHi;
    ctx.beginPath();
    ctx.moveTo(side * 22, -18);
    ctx.lineTo(side * 29.5, -12);
    ctx.lineTo(side * 29.5, 4);
    ctx.lineTo(side * 22, 0);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(side * 20, -21);
    ctx.lineTo(side * 31, -13);
    ctx.lineTo(side * 31, 19);
    ctx.lineTo(side * 24, 24);
    ctx.lineTo(side * 20, 21);
    ctx.closePath();
    ctx.stroke();
  }

  // 2. Gleaming Pearl-White Vanguard Mecha Hull
  ctx.fillStyle = hullBase;
  ctx.beginPath();
  ctx.moveTo(-13, -29); // Sharp heroic nose
  ctx.lineTo(13, -29);
  ctx.lineTo(22, -19);
  ctx.lineTo(22, 23);
  ctx.lineTo(17, 27);
  ctx.lineTo(-17, 27);
  ctx.lineTo(-22, 23);
  ctx.lineTo(-22, -19);
  ctx.closePath();
  ctx.fill();

  // Crisp 2-tone cel shading along right & bottom hull facets
  ctx.fillStyle = hullShade;
  ctx.beginPath();
  ctx.moveTo(6, -28);
  ctx.lineTo(13, -28);
  ctx.lineTo(21, -19);
  ctx.lineTo(21, 22);
  ctx.lineTo(16.5, 26);
  ctx.lineTo(-16.5, 26);
  ctx.lineTo(-12, 21);
  ctx.lineTo(13, 21);
  ctx.lineTo(13, -18);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(-13, -29);
  ctx.lineTo(13, -29);
  ctx.lineTo(22, -19);
  ctx.lineTo(22, 23);
  ctx.lineTo(17, 27);
  ctx.lineTo(-17, 27);
  ctx.lineTo(-22, 23);
  ctx.lineTo(-22, -19);
  ctx.closePath();
  ctx.stroke();

  // Bold Royal Cobalt (1P) / Sunburst Gold (2P) Hero Accent Stripes on front glacis
  ctx.fillStyle = stripeCol;
  ctx.fillRect(-15, -21, 5, 16);
  ctx.fillRect(10, -21, 5, 16);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.2;
  ctx.strokeRect(-15, -21, 5, 16);
  ctx.strokeRect(10, -21, 5, 16);

  // Glowing Front Cockpit Visor (Cyan for 1P, Warm Amber for 2P)
  ctx.fillStyle = visorCol;
  ctx.beginPath();
  ctx.moveTo(-8, -26.5);
  ctx.lineTo(8, -26.5);
  ctx.lineTo(10, -21.5);
  ctx.lineTo(-10, -21.5);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = visorHi;
  ctx.fillRect(-6, -25.6, 12, 1.8);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(-8, -26.5);
  ctx.lineTo(8, -26.5);
  ctx.lineTo(10, -21.5);
  ctx.lineTo(-10, -21.5);
  ctx.closePath();
  ctx.stroke();

  // Gleaming Twin Rear Thruster Vents
  const thrusterGlow = 0.65 + 0.35 * Math.sin(timeSec * 10);
  for (const vx of [-13.5, 3.5]) {
    ctx.fillStyle = '#334155';
    traceRoundedRect(ctx, vx, 16, 10, 9, 2);
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = isP2
      ? `rgba(94, 234, 212, ${thrusterGlow.toFixed(2)})`
      : `rgba(56, 189, 248, ${thrusterGlow.toFixed(2)})`;
    ctx.fillRect(vx + 2, 21.5, 6, 3);
  }

  // 3. Lv2+ Swept Hero Shoulder Stabilizer Fins flanking turret!
  if (lvl >= 2) {
    for (const side of [-1, 1]) {
      ctx.fillStyle = accentMain;
      ctx.beginPath();
      ctx.moveTo(side * 13, -7);
      ctx.lineTo(side * 21, -2);
      ctx.lineTo(side * 20, 12);
      ctx.lineTo(side * 12, 9);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = accentHi;
      ctx.fillRect(side > 0 ? 15 : -19, -2, 4, 7);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(side * 13, -7);
      ctx.lineTo(side * 21, -2);
      ctx.lineTo(side * 20, 12);
      ctx.lineTo(side * 12, 9);
      ctx.closePath();
      ctx.stroke();
    }
  }

  // 4. Hero Cannon with Luminous Muzzle Energy Ring (Lv3 deploys twin-linked cannons!)
  const barrelLen = 31 + lvl * 2.2;
  if (lvl >= 3) {
    // Awesome Twin-Linked Pearl-White & Gold/Emerald Hero Cannons!
    for (const bx of [-6.0, 1.8]) {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(bx, -barrelLen, 4.2, barrelLen - 8);
      ctx.fillStyle = hullShade;
      ctx.fillRect(bx + 2.4, -barrelLen, 1.8, barrelLen - 8);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.6;
      ctx.strokeRect(bx, -barrelLen, 4.2, barrelLen - 8);

      // Luminous energy collar near muzzle
      ctx.fillStyle = visorCol;
      ctx.fillRect(bx - 0.6, -barrelLen + 3, 5.4, 3);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.1;
      ctx.strokeRect(bx - 0.6, -barrelLen + 3, 5.4, 3);
    }
    // Unified armored twin breech shroud
    ctx.fillStyle = accentMain;
    traceRoundedRect(ctx, -7.5, -21, 15, 7, 2);
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.6;
    ctx.stroke();
  } else {
    const bw = lvl >= 2 ? 7.4 : 6.6;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(-bw * 0.5, -barrelLen, bw, barrelLen - 8);
    ctx.fillStyle = hullShade;
    ctx.fillRect(0.6, -barrelLen, bw * 0.5 - 0.6, barrelLen - 8);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.8;
    ctx.strokeRect(-bw * 0.5, -barrelLen, bw, barrelLen - 8);

    // Sculpted gold/emerald fume extractor sleeve
    ctx.fillStyle = accentMain;
    traceRoundedRect(ctx, -5.2, -barrelLen * 0.62, 10.4, 6.2, 1.8);
    ctx.fill();
    ctx.fillStyle = accentHi;
    ctx.fillRect(-4, -barrelLen * 0.62 + 1, 4, 4.2);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.5;
    traceRoundedRect(ctx, -5.2, -barrelLen * 0.62, 10.4, 6.2, 1.8);
    ctx.stroke();

    // Luminous muzzle energy ring & sleek brake
    ctx.fillStyle = '#1e293b';
    traceRoundedRect(ctx, -5.2, -barrelLen - 1.5, 10.4, 5.4, 1.4);
    ctx.fill();
    ctx.fillStyle = visorCol;
    ctx.fillRect(-4.4, -barrelLen + 0.5, 8.8, 2.0);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.4;
    traceRoundedRect(ctx, -5.2, -barrelLen - 1.5, 10.4, 5.4, 1.4);
    ctx.stroke();
  }

  // 5. Sleek Angled Vanguard Hero Turret (Pearl-White + Royal Gold / Emerald Crown!)
  ctx.fillStyle = 'rgba(28, 35, 49, 0.24)';
  traceVanguardTurret(ctx, 2, 2.5);
  ctx.fill();

  ctx.fillStyle = hullBase;
  traceVanguardTurret(ctx, 0, 0);
  ctx.fill();

  // Colored Ace crest cheeks on turret sides
  ctx.fillStyle = accentMain;
  ctx.beginPath();
  ctx.moveTo(-15.5, -3);
  ctx.lineTo(-9, -12);
  ctx.lineTo(-8, 12);
  ctx.lineTo(-14, 9);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(15.5, -3);
  ctx.lineTo(9, -12);
  ctx.lineTo(8, 12);
  ctx.lineTo(14, 9);
  ctx.closePath();
  ctx.fill();

  // Sharp white specular shine on turret nose
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(-5, -14.5);
  ctx.lineTo(5, -14.5);
  ctx.lineTo(8, -5);
  ctx.lineTo(-8, -5);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.2;
  traceVanguardTurret(ctx, 0, 0);
  ctx.stroke();

  // 6. Iconic Ace Commander Turret Emblem (1P = Golden 5-Point Star, 2P = Sleek Winged Ace)
  if (!isP2) {
    drawFivePointStar(ctx, 0, 0, 7.2, 3.2, '#facc15', INK);
    // Tiny specular twinkle inside star
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(-1.2, -1.6, 1.3, 0, Math.PI * 2);
    ctx.fill();
  } else {
    drawAceWingsEmblem(ctx, 0, 0, '#10b981', '#fde047', INK);
  }

  // Rear command fin / twin radio antennae
  ctx.fillStyle = accentDark;
  ctx.fillRect(-7, 11.5, 14, 3.6);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.2;
  ctx.strokeRect(-7, 11.5, 14, 3.6);

  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-10, 12);
  ctx.lineTo(-14.5, 28.5);
  ctx.stroke();
  ctx.fillStyle = visorCol;
  ctx.beginPath();
  ctx.arc(-14.5, 28.5, 2.1, 0, Math.PI * 2);
  ctx.fill();
}

function traceVanguardTurret(
  ctx: CanvasRenderingContext2D,
  ox: number,
  oy: number,
): void {
  ctx.beginPath();
  ctx.moveTo(ox - 5.5, oy - 17);
  ctx.lineTo(ox + 5.5, oy - 17);
  ctx.lineTo(ox + 16, oy - 3.5);
  ctx.lineTo(ox + 14, oy + 10);
  ctx.lineTo(ox + 9, oy + 15);
  ctx.lineTo(ox - 9, oy + 15);
  ctx.lineTo(ox - 14, oy + 10);
  ctx.lineTo(ox - 16, oy - 3.5);
  ctx.closePath();
}

function drawFivePointStar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  outerR: number,
  innerR: number,
  fill: string,
  stroke: string,
): void {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const r = i % 2 === 0 ? outerR : innerR;
    const px = cx + Math.cos(a) * r;
    const py = cy + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 1.4;
  ctx.stroke();
}

function drawAceWingsEmblem(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  wingFill: string,
  coreFill: string,
  stroke: string,
): void {
  ctx.fillStyle = wingFill;
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(cx, cy - 6.5);
  ctx.lineTo(cx + 8.5, cy + 1.5);
  ctx.lineTo(cx + 5.0, cy + 4.5);
  ctx.lineTo(cx, cy + 0.2);
  ctx.lineTo(cx - 5.0, cy + 4.5);
  ctx.lineTo(cx - 8.5, cy + 1.5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = coreFill;
  ctx.beginPath();
  ctx.moveTo(cx, cy - 3.5);
  ctx.lineTo(cx + 2.6, cy + 0.5);
  ctx.lineTo(cx, cy + 4.0);
  ctx.lineTo(cx - 2.6, cy + 0.5);
  ctx.closePath();
  ctx.fill();
}

/* ============================================================================
 * 6 ENEMY CLASSES — EXCLUSIVE BOLD COLORS + EXAGGERATED ICONIC PROPS!
 * ============================================================================ */
function drawEnemyVehicle(
  ctx: CanvasRenderingContext2D,
  tank: TankState,
  timeSec: number,
): void {
  switch (tank.enemyType) {
    case 'RAPID':
    case 'ASSAULT':
      drawRapidEnemy(ctx, timeSec);
      break;
    case 'FLAME':
      drawFlameEnemy(ctx, timeSec);
      break;
    case 'DEMOLITION':
      drawDemolitionEnemy(ctx);
      break;
    case 'ARMOR_PIERCING':
      drawArmorPiercingEnemy(ctx, timeSec);
      break;
    case 'MINELAYER':
      drawMinelayerEnemy(ctx, timeSec);
      break;
    case 'STANDARD':
    default:
      drawStandardEnemy(ctx);
      break;
  }
}

/**
 * 1. STANDARD (Grunt Tank) — Dark Gunmetal Slate (#475569 / #64748b)
 * Utilitarian boxy iron hull + square turret + menacing glowing RED CYCLOPS EYE!
 */
function drawStandardEnemy(ctx: CanvasRenderingContext2D): void {
  // Boxy dark gunmetal iron hull
  ctx.fillStyle = '#475569';
  traceRoundedRect(ctx, -17, -22, 34, 44, 2);
  ctx.fill();

  // Cel highlight left & top, dark shadow right & bottom
  ctx.fillStyle = '#64748b';
  ctx.fillRect(-15, -20, 14, 38);
  ctx.fillStyle = '#334155';
  ctx.fillRect(8, -20, 7, 40);
  ctx.fillRect(-15, 14, 30, 6);

  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.2;
  traceRoundedRect(ctx, -17, -22, 34, 44, 2);
  ctx.stroke();

  // Simple iron engine grate at rear
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(-10, 11, 20, 7);
  ctx.fillStyle = '#475569';
  ctx.fillRect(-8, 12.6, 16, 1.5);
  ctx.fillRect(-8, 15.2, 16, 1.5);

  // Simple straight iron barrel
  ctx.fillStyle = '#64748b';
  ctx.fillRect(-3.0, -30, 6.0, 20);
  ctx.fillStyle = '#94a3b8';
  ctx.fillRect(-2.2, -29, 2.2, 18);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.8;
  ctx.strokeRect(-3.0, -30, 6.0, 20);

  // Compact square gunmetal turret
  ctx.fillStyle = 'rgba(20, 28, 36, 0.3)';
  ctx.fillRect(-10, -8, 24, 22);

  ctx.fillStyle = '#64748b';
  traceRoundedRect(ctx, -12, -11, 24, 22, 3);
  ctx.fill();
  ctx.fillStyle = '#94a3b8';
  ctx.fillRect(-10, -9, 10, 18);
  ctx.fillStyle = '#334155';
  ctx.fillRect(5, -9, 5, 18);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.2;
  traceRoundedRect(ctx, -12, -11, 24, 22, 3);
  ctx.stroke();

  // MENACING GLOWING RED CYCLOPS SENSOR EYE on turret front!
  ctx.fillStyle = '#18181b';
  ctx.beginPath();
  ctx.arc(0, -3.5, 6.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ef4444';
  ctx.beginPath();
  ctx.arc(0, -3.5, 4.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fecaca';
  ctx.beginPath();
  ctx.arc(-1.4, -4.8, 1.6, 0, Math.PI * 2);
  ctx.fill();
}

/**
 * 2. RAPID (Blitz Striker) — Blazing Tangerine-Orange (#f97316 + #ffedd5 stripes)
 * Pointed spearhead racing hull + OVERSIZED parallel twin gatling barrels
 * + GLOWING BLUE TWIN REAR JET EXHAUST FLAMES!
 */
function drawRapidEnemy(ctx: CanvasRenderingContext2D, timeSec: number): void {
  const jetFlick = 0.8 + 0.35 * Math.sin(timeSec * 30);

  // Twin rear jet exhaust thrusters + LIVE GLOWING ELECTRIC-BLUE JET FLAMES!
  for (const tx of [-9.5, 3.5]) {
    // Blue afterburner flame cone
    ctx.fillStyle = '#0ea5e9';
    ctx.beginPath();
    ctx.moveTo(tx + 0.5, 25);
    ctx.lineTo(tx + 5.5, 25);
    ctx.lineTo(tx + 3, 25 + 10.5 * jetFlick);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#e0f2fe';
    ctx.beginPath();
    ctx.moveTo(tx + 1.6, 25);
    ctx.lineTo(tx + 4.4, 25);
    ctx.lineTo(tx + 3, 25 + 6.5 * jetFlick);
    ctx.closePath();
    ctx.fill();

    // Dark thruster nozzle
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(tx, 20, 6, 6.5);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.6;
    ctx.strokeRect(tx, 20, 6, 6.5);
  }

  // Sleek pointed spearhead tangerine-orange racing hull
  ctx.fillStyle = '#f97316';
  ctx.beginPath();
  ctx.moveTo(0, -30);
  ctx.lineTo(13.5, -14);
  ctx.lineTo(15.5, 19);
  ctx.lineTo(11, 24);
  ctx.lineTo(-11, 24);
  ctx.lineTo(-15.5, 19);
  ctx.lineTo(-13.5, -14);
  ctx.closePath();
  ctx.fill();

  // Sunlit orange cel highlight left & deep shadow right
  ctx.fillStyle = '#fb923c';
  ctx.beginPath();
  ctx.moveTo(0, -29);
  ctx.lineTo(-12.5, -14);
  ctx.lineTo(-14.5, 18);
  ctx.lineTo(-10, 23);
  ctx.lineTo(-2, 23);
  ctx.lineTo(-2, -26);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#c2410c';
  ctx.beginPath();
  ctx.moveTo(8, -19);
  ctx.lineTo(13, -14);
  ctx.lineTo(15, 18);
  ctx.lineTo(10.5, 23);
  ctx.lineTo(6, 23);
  ctx.closePath();
  ctx.fill();

  // Bold cream-white racing stripes (#ffedd5)
  ctx.fillStyle = '#ffedd5';
  ctx.fillRect(-4.2, -21, 2.8, 43);
  ctx.fillRect(1.4, -21, 2.8, 43);

  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(0, -30);
  ctx.lineTo(13.5, -14);
  ctx.lineTo(15.5, 19);
  ctx.lineTo(11, 24);
  ctx.lineTo(-11, 24);
  ctx.lineTo(-15.5, 19);
  ctx.lineTo(-13.5, -14);
  ctx.closePath();
  ctx.stroke();

  // OVERSIZED PARALLEL TWIN GATLING / AUTOCANNON BARRELS!
  for (const bx of [-8.2, 3.8]) {
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(bx, -37, 4.4, 26);
    ctx.fillStyle = '#64748b';
    ctx.fillRect(bx + 2.4, -37, 2.0, 26);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.6;
    ctx.strokeRect(bx, -37, 4.4, 26);

    // Gatling barrel bands & dark muzzle
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(bx - 0.8, -38, 6.0, 3.6);
    ctx.fillRect(bx - 0.5, -26, 5.4, 2.6);
  }

  // Forward low-profile wedge striker turret
  ctx.fillStyle = '#fb923c';
  ctx.beginPath();
  ctx.moveTo(-7, -13);
  ctx.lineTo(7, -13);
  ctx.lineTo(11.5, -1);
  ctx.lineTo(8.5, 8);
  ctx.lineTo(-8.5, 8);
  ctx.lineTo(-11.5, -1);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.0;
  ctx.stroke();

  // Crisp bright visor slit
  ctx.fillStyle = '#fef08a';
  ctx.fillRect(-5.5, -10, 11, 3);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.2;
  ctx.strokeRect(-5.5, -10, 11, 3);
}

/**
 * 3. FLAME (Pyro Tank) — Charred Obsidian-Black Hull (#1e242c)
 * + TWO HUGE Bright Crimson-Red & Bright-Yellow Pressurized Side Fuel Tanks
 * + Rounded Hazard Turret + Wide Flanged Nozzle with Live Flickering Pilot Flame!
 */
function drawFlameEnemy(ctx: CanvasRenderingContext2D, timeSec: number): void {
  // Charred Obsidian-Black armored hull
  ctx.fillStyle = '#1e242c';
  traceRoundedRect(ctx, -18, -23, 36, 46, 5);
  ctx.fill();
  ctx.fillStyle = '#334155';
  ctx.fillRect(-15, -20, 12, 40);
  ctx.strokeStyle = '#090d14';
  ctx.lineWidth = 2.2;
  traceRoundedRect(ctx, -18, -23, 36, 46, 5);
  ctx.stroke();

  // TWO HUGE BRIGHT CRIMSON-RED & BRIGHT-YELLOW PRESSURIZED SIDE FUEL TANKS!
  for (const side of [-1, 1]) {
    const fx = side < 0 ? -29 : 16;
    const fw = 13;

    // Bright crimson-red tank cylinder
    ctx.fillStyle = '#dc2626';
    traceRoundedRect(ctx, fx, -4, fw, 28, 6);
    ctx.fill();

    // Bright cel highlight stripe down left side of cylinder
    ctx.fillStyle = '#f87171';
    ctx.fillRect(fx + 2, 0, 3.6, 20);

    // Bold bright-yellow hazard belly band across tank!
    ctx.fillStyle = '#facc15';
    ctx.fillRect(fx + 0.8, 6, fw - 1.6, 8);
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(fx + 2, 6.5, 3.6, 7);

    // Crisp dark ink outline around huge fuel cylinder
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.0;
    traceRoundedRect(ctx, fx, -4, fw, 28, 6);
    ctx.stroke();

    // Steel clamp rings
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(fx, 4, fw, 2.2);
    ctx.fillRect(fx, 14, fw, 2.2);

    // Curved pressurized fuel hose feeding into turret
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3.8;
    ctx.beginPath();
    ctx.moveTo(fx + fw * 0.5, -2);
    ctx.quadraticCurveTo(side * 19, -11, side * 9, -7);
    ctx.stroke();
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 1.6;
    ctx.stroke();
  }

  // Wide flanged flamethrower nozzle
  ctx.fillStyle = '#64748b';
  traceRoundedRect(ctx, -7, -31, 14, 21, 2);
  ctx.fill();
  ctx.fillStyle = '#cbd5e1';
  ctx.fillRect(-5.5, -30, 4.5, 19);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.0;
  traceRoundedRect(ctx, -7, -31, 14, 21, 2);
  ctx.stroke();

  // Slotted heat vents
  ctx.fillStyle = INK;
  for (const ny of [-26.5, -22.5, -18.5]) {
    ctx.fillRect(-4.5, ny, 9, 2);
  }

  // Wide crimson-orange nozzle flange
  ctx.fillStyle = '#f97316';
  ctx.fillRect(-9, -33, 18, 4.2);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.6;
  ctx.strokeRect(-9, -33, 18, 4.2);

  // LIVE FLICKERING ORANGE-YELLOW PILOT FLAME dancing at nozzle tip!
  const flick = 0.85 + 0.35 * Math.sin(timeSec * 26);
  ctx.fillStyle = '#f97316';
  ctx.beginPath();
  ctx.moveTo(-4, -33.5);
  ctx.quadraticCurveTo(0, -43 * flick, 4, -33.5);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#9a3412';
  ctx.lineWidth = 1.1;
  ctx.stroke();

  ctx.fillStyle = '#fef08a';
  ctx.beginPath();
  ctx.moveTo(-2.2, -33.5);
  ctx.quadraticCurveTo(0, -39.5 * flick, 2.2, -33.5);
  ctx.closePath();
  ctx.fill();

  // Chunky rounded obsidian-crimson hazard dome turret
  ctx.fillStyle = '#272f3a';
  ctx.beginPath();
  ctx.arc(0, -2, 13.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#dc2626';
  ctx.beginPath();
  ctx.arc(0, -2, 10.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.arc(0, -2, 13.5, 0, Math.PI * 2);
  ctx.stroke();

  // Bold bright-yellow flame icon on turret dome
  ctx.fillStyle = '#fef08a';
  ctx.beginPath();
  ctx.moveTo(0, -9.5);
  ctx.quadraticCurveTo(6.5, -2, 3.8, 3.5);
  ctx.quadraticCurveTo(0, 6.2, -3.8, 3.5);
  ctx.quadraticCurveTo(-6.5, -2, 0, -9.5);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.3;
  ctx.stroke();
}

/**
 * 4. DEMOLITION (Siege Mortar) — Deep Military Olive-Green (#3f6212 / #65a30d)
 * + Bold Yellow-Black Hazard Chevron Plates + Extra-Wide Heavy Chassis
 * + Spiked Front Ram Bumper + HILARIOUSLY THICK MASSIVE STUBBY DARK MORTAR BARREL!
 */
function drawDemolitionEnemy(ctx: CanvasRenderingContext2D): void {
  // Spiked Heavy Steel Front Ram Bumper Blade
  ctx.fillStyle = '#94a3b8';
  ctx.beginPath();
  ctx.moveTo(-28, -29);
  ctx.lineTo(28, -29);
  ctx.lineTo(24, -22);
  ctx.lineTo(-24, -22);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(-25, -28, 50, 2.5);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.0;
  ctx.beginPath();
  ctx.moveTo(-28, -29);
  ctx.lineTo(28, -29);
  ctx.lineTo(24, -22);
  ctx.lineTo(-24, -22);
  ctx.closePath();
  ctx.stroke();

  // Sharp steel ram spikes along front bumper
  ctx.fillStyle = '#e2e8f0';
  for (const sx of [-22, -11, 0, 11, 22]) {
    ctx.beginPath();
    ctx.moveTo(sx - 3, -29);
    ctx.lineTo(sx, -34);
    ctx.lineTo(sx + 3, -29);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.4;
    ctx.stroke();
  }

  // Extra-wide heavy brutalist deep military olive-green hull
  ctx.fillStyle = '#4d7c0f';
  traceRoundedRect(ctx, -23, -23, 46, 48, 4);
  ctx.fill();
  ctx.fillStyle = '#65a30d';
  ctx.fillRect(-21, -21, 18, 44);
  ctx.fillStyle = '#365314';
  ctx.fillRect(10, -21, 11, 44);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.4;
  traceRoundedRect(ctx, -23, -23, 46, 48, 4);
  ctx.stroke();

  // HILARIOUSLY THICK, MASSIVE STUBBY DARK SIEGE MORTAR BARREL!
  ctx.fillStyle = '#334155';
  traceRoundedRect(ctx, -9.5, -33, 19, 23, 3);
  ctx.fill();
  ctx.fillStyle = '#64748b';
  ctx.fillRect(-7.5, -31.5, 6.5, 20);
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(3.5, -31.5, 4.5, 20);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.2;
  traceRoundedRect(ctx, -9.5, -33, 19, 23, 3);
  ctx.stroke();

  // Massive blast muzzle collar & deep pitch-black hollow mortar bore
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(-11.5, -35, 23, 6.5);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.8;
  ctx.strokeRect(-11.5, -35, 23, 6.5);
  ctx.fillStyle = '#090d14';
  ctx.fillRect(-6.5, -35, 13, 3);

  // Massive Brutalist Hexagonal Siege Turret with Bold Yellow-Black Hazard Plates
  ctx.fillStyle = '#65a30d';
  traceHeavyHexTurret(ctx, 0, 1, 19, 17);
  ctx.fill();
  ctx.fillStyle = '#84cc16';
  ctx.beginPath();
  ctx.moveTo(-11, -15);
  ctx.lineTo(11, -15);
  ctx.lineTo(16, -4);
  ctx.lineTo(-16, -4);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.4;
  traceHeavyHexTurret(ctx, 0, 1, 19, 17);
  ctx.stroke();

  // Bold Yellow-Black Blast Hazard Chevron Plates on both cheeks
  drawHazardStripes(ctx, -16, -4, 7, 15, 5);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.4;
  ctx.strokeRect(-16, -4, 7, 15);

  drawHazardStripes(ctx, 9, -4, 7, 15, 5);
  ctx.strokeRect(9, -4, 7, 15);

  // Center armored blast hatch
  ctx.fillStyle = '#334155';
  traceRoundedRect(ctx, -6, -3, 12, 12, 2);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.6;
  ctx.stroke();
}

function traceHeavyHexTurret(
  ctx: CanvasRenderingContext2D,
  ox: number,
  oy: number,
  rx: number,
  ry: number,
): void {
  ctx.beginPath();
  ctx.moveTo(ox - rx * 0.62, oy - ry);
  ctx.lineTo(ox + rx * 0.62, oy - ry);
  ctx.lineTo(ox + rx, oy - ry * 0.25);
  ctx.lineTo(ox + rx, oy + ry * 0.55);
  ctx.lineTo(ox + rx * 0.55, oy + ry);
  ctx.lineTo(ox - rx * 0.55, oy + ry);
  ctx.lineTo(ox - rx, oy + ry * 0.55);
  ctx.lineTo(ox - rx, oy - ry * 0.25);
  ctx.closePath();
}

/**
 * 5. ARMOR_PIERCING (Rail Destroyer) — Deep Electric Cobalt-Navy (#1d4ed8 / #3b82f6)
 * Sharp angular wedge TURRETLESS casemate destroyer + EXTRA-LONG sleek twin-rail
 * electromagnetic barrel extending far past the hull with glowing cyan energy coils!
 */
function drawArmorPiercingEnemy(
  ctx: CanvasRenderingContext2D,
  timeSec: number,
): void {
  const pulse = 0.65 + 0.35 * Math.sin(timeSec * 7);

  // Sharp angular faceted electric cobalt-navy hull
  ctx.fillStyle = '#1d4ed8';
  ctx.beginPath();
  ctx.moveTo(-11, -27);
  ctx.lineTo(11, -27);
  ctx.lineTo(20.5, -13);
  ctx.lineTo(20.5, 22);
  ctx.lineTo(13, 27);
  ctx.lineTo(-13, 27);
  ctx.lineTo(-20.5, 22);
  ctx.lineTo(-20.5, -13);
  ctx.closePath();
  ctx.fill();

  // Crisp cel highlight left wing & deep navy shadow right wing
  ctx.fillStyle = '#3b82f6';
  ctx.beginPath();
  ctx.moveTo(-11, -26);
  ctx.lineTo(0, -26);
  ctx.lineTo(0, 26);
  ctx.lineTo(-12.5, 26);
  ctx.lineTo(-19.5, 21);
  ctx.lineTo(-19.5, -13);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#1e3a8a';
  ctx.beginPath();
  ctx.moveTo(10, -26);
  ctx.lineTo(19.5, -13);
  ctx.lineTo(19.5, 21);
  ctx.lineTo(12.5, 26);
  ctx.lineTo(8, 26);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(-11, -27);
  ctx.lineTo(11, -27);
  ctx.lineTo(20.5, -13);
  ctx.lineTo(20.5, 22);
  ctx.lineTo(13, 27);
  ctx.lineTo(-13, 27);
  ctx.lineTo(-20.5, 22);
  ctx.lineTo(-20.5, -13);
  ctx.closePath();
  ctx.stroke();

  // EXTRA-LONG SLEEK TWIN-RAIL ELECTROMAGNETIC BARREL extending well past hull!
  const tipY = -42;
  // Twin outer metallic electromagnetic accelerator rails
  for (const rx of [-5.2, 2.2]) {
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(rx, tipY, 3.0, 34);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.4;
    ctx.strokeRect(rx, tipY, 3.0, 34);
  }
  // Glowing cyan plasma channel running right down the center between the twin rails!
  ctx.fillStyle = `rgba(56, 189, 248, ${(0.75 + pulse * 0.25).toFixed(2)})`;
  ctx.fillRect(-2.2, tipY + 1, 4.4, 32);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(-0.9, tipY + 1, 1.8, 30);

  // Glowing cyan electromagnetic accelerator coils spaced along the rail barrel
  for (const cy of [-37, -30.5, -24, -17.5]) {
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(-6.8, cy, 13.6, 2.6);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.1;
    ctx.strokeRect(-6.8, cy, 13.6, 2.6);
  }

  // Pulsing cyan energy charge spark at rail tip
  const gGrad = ctx.createRadialGradient(0, tipY, 0.5, 0, tipY, 6);
  gGrad.addColorStop(0, '#ffffff');
  gGrad.addColorStop(0.5, `rgba(56, 189, 248, ${(0.85 * pulse).toFixed(2)})`);
  gGrad.addColorStop(1, 'rgba(56, 189, 248, 0)');
  ctx.fillStyle = gGrad;
  ctx.beginPath();
  ctx.arc(0, tipY, 6, 0, Math.PI * 2);
  ctx.fill();

  // Fixed Faceted Wedge Casemate Superstructure (NO turret!)
  ctx.fillStyle = '#2563eb';
  ctx.beginPath();
  ctx.moveTo(-8, -14);
  ctx.lineTo(8, -14);
  ctx.lineTo(15.5, 5);
  ctx.lineTo(12, 19);
  ctx.lineTo(-12, 19);
  ctx.lineTo(-15.5, 5);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#60a5fa';
  ctx.beginPath();
  ctx.moveTo(-7, -13);
  ctx.lineTo(0, -13);
  ctx.lineTo(0, 18);
  ctx.lineTo(-11, 18);
  ctx.lineTo(-14.5, 5);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(-8, -14);
  ctx.lineTo(8, -14);
  ctx.lineTo(15.5, 5);
  ctx.lineTo(12, 19);
  ctx.lineTo(-12, 19);
  ctx.lineTo(-15.5, 5);
  ctx.closePath();
  ctx.stroke();

  // Glowing cyan energy capacitor vents on casemate flanks
  ctx.fillStyle = '#7dd3fc';
  ctx.fillRect(-13, 3, 3.2, 11);
  ctx.fillRect(9.8, 3, 3.2, 11);
}

/**
 * 6. MINELAYER (Hazard Engineer) — Bright Industrial Caution-Yellow (#eab308 / #fef08a)
 * + Bold Diagonal Black Warning Stripes + Offset Small Front Turret
 * + HUGE OPEN CIRCULAR REAR MINE DRUM visibly packed with armed blinking red-core mines!
 */
function drawMinelayerEnemy(ctx: CanvasRenderingContext2D, timeSec: number): void {
  const blink = Math.sin(timeSec * 8) > 0;

  // Bright Industrial Caution-Yellow flatbed engineer hull
  ctx.fillStyle = '#eab308';
  traceRoundedRect(ctx, -21, -24, 42, 50, 4);
  ctx.fill();

  // Sunlit bright yellow cel highlight left, warm ochre shadow right
  ctx.fillStyle = '#fef08a';
  ctx.fillRect(-19, -22, 14, 46);
  ctx.fillStyle = '#ca8a04';
  ctx.fillRect(10, -22, 9, 46);

  // Bold diagonal black warning stripes along front bumper & side rails!
  drawHazardStripes(ctx, -20, -23.5, 40, 5.5, 6);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.4;
  ctx.strokeRect(-20, -23.5, 40, 5.5);

  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.2;
  traceRoundedRect(ctx, -21, -24, 42, 50, 4);
  ctx.stroke();

  // HUGE OPEN CIRCULAR REAR MINE DRUM visibly packed with metallic armed mines!
  const drumY = 10.5;
  const drumR = 14.5;

  // Heavy industrial drum rim
  ctx.fillStyle = '#334155';
  ctx.beginPath();
  ctx.arc(0, drumY, drumR + 1.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.0;
  ctx.stroke();

  // Deep recessed circular mine bay well
  ctx.fillStyle = '#181f29';
  ctx.beginPath();
  ctx.arc(0, drumY, drumR - 1.5, 0, Math.PI * 2);
  ctx.fill();

  // 4 packed circular metallic disk mines with BRIGHT BLINKING RED ARMED CORES!
  const mines: Array<[number, number]> = [
    [-5.8, drumY - 4.8],
    [5.8, drumY - 4.8],
    [-5.8, drumY + 4.8],
    [5.8, drumY + 4.8],
  ];
  for (let i = 0; i < mines.length; i++) {
    const [mx, my] = mines[i];
    ctx.fillStyle = '#cbd5e1';
    ctx.beginPath();
    ctx.arc(mx, my, 4.9, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.3;
    ctx.stroke();

    // Armed blinking bright red mine fuse LED
    const lit = (i % 2 === 0) ? blink : !blink;
    ctx.fillStyle = lit ? '#ff2a2a' : '#991b1b';
    ctx.beginPath();
    ctx.arc(mx, my, 2.2, 0, Math.PI * 2);
    ctx.fill();
    if (lit) {
      ctx.fillStyle = '#fecaca';
      ctx.beginPath();
      ctx.arc(mx - 0.6, my - 0.6, 0.9, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Right-side armored engineering cockpit windshield
  ctx.fillStyle = '#ca8a04';
  traceRoundedRect(ctx, 4.5, -16, 13, 12, 2);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.fillStyle = '#38bdf8';
  ctx.fillRect(6.5, -14.5, 9, 4);
  ctx.fillStyle = '#e0f2fe';
  ctx.fillRect(7.5, -13.8, 5, 1.4);

  // Small OFFSET FRONT-LEFT self-defense turret & short stubby barrel
  ctx.fillStyle = '#cbd5e1';
  ctx.fillRect(-10.8, -29.5, 4.6, 14);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.6;
  ctx.strokeRect(-10.8, -29.5, 4.6, 14);

  ctx.fillStyle = '#facc15';
  ctx.beginPath();
  ctx.arc(-8.5, -11.5, 7.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fef9c3';
  ctx.beginPath();
  ctx.arc(-10.5, -13.5, 3.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.0;
  ctx.beginPath();
  ctx.arc(-8.5, -11.5, 7.8, 0, Math.PI * 2);
  ctx.stroke();
}

/* ============================================================================
 * 3. EQUIPMENT ATTACHMENTS (Cel-Shaded, Dynamically Fitted to All 7 Silhouettes)
 * ============================================================================ */

/** AMPHIBIOUS (渡水装): sleek glowing azure/electric-blue perimeter frame hugging the tank. */
function drawAmphibiousBorderFrame(
  ctx: CanvasRenderingContext2D,
  metrics: ChassisMetrics,
  spriteSpan: number,
  timeSec: number,
): void {
  const hw = Math.max(metrics.trackOuter + 3, spriteSpan * 0.45);
  const hh = Math.max(metrics.trackLen * 0.5 + 3.5, spriteSpan * 0.47);
  const r = 9.5;
  const shimmer = 0.78 + 0.22 * Math.sin(timeSec * 5.2);

  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // Soft electric-blue outer aquatic glow
  ctx.save();
  ctx.shadowColor = `rgba(14, 165, 233, ${(0.82 * shimmer).toFixed(3)})`;
  ctx.shadowBlur = 8;
  traceRoundedRect(ctx, -hw, -hh, hw * 2, hh * 2, r);
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.72)';
  ctx.lineWidth = 4.8;
  ctx.stroke();
  ctx.restore();

  // Crisp deep-navy contrast outline so the blue border pops on rivers, snow, and sand
  traceRoundedRect(ctx, -hw, -hh, hw * 2, hh * 2, r);
  ctx.strokeStyle = '#082f49';
  ctx.lineWidth = 6.8;
  ctx.stroke();

  // Rich electric azure-cobalt main perimeter frame
  const grad = ctx.createLinearGradient(-hw, -hh, hw, hh);
  grad.addColorStop(0, '#38bdf8');
  grad.addColorStop(0.35, '#0284c7');
  grad.addColorStop(0.7, '#0ea5e9');
  grad.addColorStop(1, '#7dd3fc');
  traceRoundedRect(ctx, -hw, -hh, hw * 2, hh * 2, r);
  ctx.strokeStyle = grad;
  ctx.lineWidth = 4.0;
  ctx.stroke();

  // Subtle aqua-white water-energy highlight inner thread
  traceRoundedRect(ctx, -hw + 1.0, -hh + 1.0, (hw - 1.0) * 2, (hh - 1.0) * 2, Math.max(4, r - 1));
  ctx.strokeStyle = `rgba(224, 242, 254, ${(0.62 + 0.3 * shimmer).toFixed(3)})`;
  ctx.lineWidth = 1.45;
  ctx.stroke();

  // 4 gleaming water-crystal corner beads
  const cxOff = hw - 2.2;
  const cyOff = hh - 2.2;
  const corners: Array<[number, number]> = [
    [-cxOff, -cyOff],
    [cxOff, -cyOff],
    [cxOff, cyOff],
    [-cxOff, cyOff],
  ];
  for (const [px, py] of corners) {
    ctx.fillStyle = '#e0f2fe';
    ctx.strokeStyle = '#0369a1';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(px, py, 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  ctx.restore();
}

/** SNOW_TREADS (雪地防滑装): crisp symmetrical white feathered aerodynamic wings on left & right flanks. */
function drawSnowWings(
  ctx: CanvasRenderingContext2D,
  metrics: ChassisMetrics,
  spriteSpan: number,
): void {
  const rootX = Math.max(metrics.trackOuter - 4.5, spriteSpan * 0.33);
  const span = Math.max(13.5, spriteSpan * 0.22);

  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  for (const side of [-1, 1]) {
    const x0 = side * rootX;
    const wingGrad = ctx.createLinearGradient(x0, -17, side * (rootX + span), 18);
    wingGrad.addColorStop(0, '#ffffff');
    wingGrad.addColorStop(0.55, '#f8fafc');
    wingGrad.addColorStop(1, '#dbeafe');

    const traceWing = () => {
      ctx.beginPath();
      // Swept aerodynamic leading edge + 3 distinct feathered stabilizer tips
      ctx.moveTo(x0, -16);
      ctx.quadraticCurveTo(
        side * (rootX + span * 0.65),
        -15.5,
        side * (rootX + span),
        -5.5,
      );
      // 1st primary feather tip notch
      ctx.lineTo(side * (rootX + span * 0.78), -0.5);
      ctx.lineTo(side * (rootX + span * 0.5), -1.0);
      // 2nd middle feather tip
      ctx.lineTo(side * (rootX + span * 0.92), 4.8);
      ctx.lineTo(side * (rootX + span * 0.68), 8.8);
      ctx.lineTo(side * (rootX + span * 0.42), 7.6);
      // 3rd lower trailing feather tip
      ctx.lineTo(side * (rootX + span * 0.74), 13.8);
      ctx.lineTo(side * (rootX + span * 0.44), 17.6);
      ctx.lineTo(x0, 12.5);
      ctx.closePath();
    };

    // Bold dark outline first so crisp white wings pop dramatically even on white snow!
    traceWing();
    ctx.fillStyle = wingGrad;
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.4;
    ctx.stroke();

    // Crisp slate-blue inner feather vein strokes for sculpted aerodynamic readability
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.moveTo(side * (rootX + 1.5), -6.5);
    ctx.lineTo(side * (rootX + span * 0.76), -1.5);
    ctx.moveTo(side * (rootX + 1.5), 1.5);
    ctx.lineTo(side * (rootX + span * 0.68), 6.2);
    ctx.moveTo(side * (rootX + 1.5), 8.2);
    ctx.lineTo(side * (rootX + span * 0.48), 13.5);
    ctx.stroke();

    // Pure-white sunlit leading edge specular highlight
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(side * (rootX + 2.0), -13.2);
    ctx.quadraticCurveTo(
      side * (rootX + span * 0.56),
      -12.8,
      side * (rootX + span * 0.86),
      -5.4,
    );
    ctx.stroke();

    // Compact metallic mount bracket clamping wing to tank side
    const clampW = 4.2;
    const clampX = side < 0 ? x0 - clampW * 0.45 : x0 - clampW * 0.55;
    ctx.fillStyle = '#cbd5e1';
    traceRoundedRect(ctx, clampX, -7.5, clampW, 15, 1.5);
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.6;
    ctx.stroke();
  }

  ctx.restore();
}

/** FRONTAL_ARMOR (正前方盔甲): gleaming golden-yellow curved crescent-moon shield across the tank's nose. */
function drawFrontalArmorCrescent(
  ctx: CanvasRenderingContext2D,
  metrics: ChassisMetrics,
  spriteSpan: number,
  timeSec: number,
): void {
  const baseY = -Math.max(metrics.trackLen * 0.5 + 1.5, spriteSpan * 0.39);
  const hw = Math.max(metrics.trackOuter + 4.5, spriteSpan * 0.48);
  const tipY = baseY + 11.5;
  const outerCtrlY = baseY - 14.0;
  const innerCtrlY = baseY + 0.5;
  const glint = 0.72 + 0.28 * Math.sin(timeSec * 4.5);

  const traceCrescent = () => {
    ctx.beginPath();
    ctx.moveTo(-hw, tipY);
    // Bold convex front arc curving like a golden crescent moon ahead of the tank nose
    ctx.bezierCurveTo(-hw * 0.58, outerCtrlY, hw * 0.58, outerCtrlY, hw, tipY);
    // Sweeping concave inner edge hugging the front of the hull back to left horn tip
    ctx.bezierCurveTo(hw * 0.46, innerCtrlY, -hw * 0.46, innerCtrlY, -hw, tipY);
    ctx.closePath();
  };

  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // Soft warm golden radiance behind the crescent shield
  ctx.save();
  ctx.shadowColor = `rgba(250, 204, 21, ${(0.68 * glint).toFixed(3)})`;
  ctx.shadowBlur = 7;
  traceCrescent();
  const goldGrad = ctx.createLinearGradient(0, baseY - 10, 0, tipY);
  goldGrad.addColorStop(0, '#fef9c3');
  goldGrad.addColorStop(0.28, '#fde047');
  goldGrad.addColorStop(0.68, '#facc15');
  goldGrad.addColorStop(1, '#d97706');
  ctx.fillStyle = goldGrad;
  ctx.fill();
  ctx.restore();

  // Crisp dark bronze-ink contour so the golden moon blade stands out over any terrain
  traceCrescent();
  ctx.strokeStyle = '#422006';
  ctx.lineWidth = 2.4;
  ctx.stroke();

  // Gleaming white-gold metallic specular ridge sweeping along the outer crescent curve
  ctx.save();
  traceCrescent();
  ctx.clip();
  ctx.beginPath();
  ctx.moveTo(-hw * 0.76, tipY - 3.6);
  ctx.bezierCurveTo(
    -hw * 0.4,
    outerCtrlY + 3.2,
    hw * 0.4,
    outerCtrlY + 3.2,
    hw * 0.76,
    tipY - 3.6,
  );
  ctx.strokeStyle = `rgba(255, 255, 255, ${(0.75 * glint).toFixed(3)})`;
  ctx.lineWidth = 2.3;
  ctx.stroke();
  ctx.restore();

  // Subtle central diamond highlight pip at crescent apex
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(0, baseY - 4.2, 1.8, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function sampleRoundedRectPerimeter(
  hw: number,
  hh: number,
  radius: number,
  segmentsPerCorner = 4,
): Array<[number, number]> {
  const r = Math.min(radius, hw * 0.5, hh * 0.5);
  const pts: Array<[number, number]> = [];
  const pushArc = (cx: number, cy: number, a0: number, a1: number) => {
    for (let i = 0; i <= segmentsPerCorner; i++) {
      const a = a0 + ((a1 - a0) * i) / segmentsPerCorner;
      pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
    }
  };
  const pushEdge = (x0: number, y0: number, x1: number, y1: number, steps = 4) => {
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      pts.push([x0 + (x1 - x0) * t, y0 + (y1 - y0) * t]);
    }
  };

  // Top-left corner -> top edge -> top-right -> right -> bottom-right -> bottom -> bottom-left -> left
  pushArc(-hw + r, -hh + r, Math.PI, Math.PI * 1.5);
  pushEdge(-hw + r, -hh, hw - r, -hh);
  pushArc(hw - r, -hh + r, Math.PI * 1.5, Math.PI * 2);
  pushEdge(hw, -hh + r, hw, hh - r);
  pushArc(hw - r, hh - r, 0, Math.PI * 0.5);
  pushEdge(hw - r, hh, -hw + r, hh);
  pushArc(-hw + r, hh - r, Math.PI * 0.5, Math.PI);
  pushEdge(-hw, hh - r, -hw, -hh + r);

  return pts;
}

/** RAINBOW_FRAME (彩框): vibrant animated prismatic spectrum perimeter frame wrapping around the tank. */
function drawRainbowBorderFrame(
  ctx: CanvasRenderingContext2D,
  metrics: ChassisMetrics,
  spriteSpan: number,
  timeSec: number,
): void {
  const hw = Math.max(metrics.trackOuter + 3.5, spriteSpan * 0.46);
  const hh = Math.max(metrics.trackLen * 0.5 + 4.0, spriteSpan * 0.48);
  const r = 9.5;
  const hueOffset = (timeSec * 165) % 360;
  const pts = sampleRoundedRectPerimeter(hw, hh, r, 4);
  const n = pts.length;

  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // 1. Soft cycling prismatic outer halo glow
  ctx.save();
  ctx.shadowColor = `hsl(${hueOffset.toFixed(1)}, 98%, 60%)`;
  ctx.shadowBlur = 9;
  traceRoundedRect(ctx, -hw, -hh, hw * 2, hh * 2, r);
  ctx.strokeStyle = `hsla(${((hueOffset + 120) % 360).toFixed(1)}, 96%, 62%, 0.58)`;
  ctx.lineWidth = 5.4;
  ctx.stroke();
  ctx.restore();

  // 2. Crisp dark obsidian backing contour so every rainbow hue pops vividly in daylight
  traceRoundedRect(ctx, -hw, -hh, hw * 2, hh * 2, r);
  ctx.strokeStyle = '#111827';
  ctx.lineWidth = 7.4;
  ctx.stroke();

  // 3. Smooth cycling 360-degree rainbow spectrum along the entire perimeter!
  ctx.lineWidth = 4.4;
  for (let i = 0; i < n; i++) {
    const p0 = pts[i];
    const p1 = pts[(i + 1) % n];
    const hue = (hueOffset + (i / n) * 360) % 360;
    ctx.strokeStyle = `hsl(${hue.toFixed(1)}, 96%, 58%)`;
    ctx.beginPath();
    ctx.moveTo(p0[0], p0[1]);
    ctx.lineTo(p1[0], p1[1]);
    ctx.stroke();
  }

  // 4. Delicate luminous white inner specular shimmer thread
  traceRoundedRect(ctx, -hw + 1.1, -hh + 1.1, (hw - 1.1) * 2, (hh - 1.1) * 2, Math.max(4, r - 1));
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
  ctx.lineWidth = 1.3;
  ctx.stroke();

  // 5. Four gleaming prismatic corner diamond stars
  const cxOff = hw - 2.0;
  const cyOff = hh - 2.0;
  const corners: Array<[number, number, number]> = [
    [-cxOff, -cyOff, 0],
    [cxOff, -cyOff, 90],
    [cxOff, cyOff, 180],
    [-cxOff, cyOff, 270],
  ];
  for (const [px, py, shift] of corners) {
    const ch = (hueOffset + shift) % 360;
    const pr = 2.7 + 0.5 * Math.sin(timeSec * 8 + shift);
    ctx.fillStyle = `hsl(${ch.toFixed(1)}, 100%, 78%)`;
    ctx.strokeStyle = '#111827';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(px, py - pr);
    ctx.lineTo(px + pr, py);
    ctx.lineTo(px, py + pr);
    ctx.lineTo(px - pr, py);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  ctx.restore();
}

function drawCamouflageNetting(ctx: CanvasRenderingContext2D): void {
  const patches: Array<[number, number, number, number, string]> = [
    [-14, -17, 10, 8, '#1f7a3e'],
    [5, -16, 10, 8, '#34a853'],
    [-13, 5, 12, 9, '#2e8b47'],
    [4, 6, 11, 9, '#1f7a3e'],
    [-6, -6, 8, 8, '#785a32'],
    [2, -4, 8, 8, '#34a853'],
  ];

  for (const [x, y, rx, ry, col] of patches) {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.ellipse(x + rx * 0.5, y + ry * 0.5, rx * 0.58, ry * 0.52, 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#133b22';
    ctx.lineWidth = 1.1;
    ctx.stroke();
  }

  ctx.fillStyle = '#7ce063';
  ctx.beginPath();
  ctx.arc(-9, -13, 2.2, 0, Math.PI * 2);
  ctx.arc(10, -11, 2.1, 0, Math.PI * 2);
  ctx.arc(-8, 10, 2.3, 0, Math.PI * 2);
  ctx.arc(9, 9, 2.0, 0, Math.PI * 2);
  ctx.fill();
}

/* ============================================================================
 * 4. ELITE BEACON, SPIDER WEB, 5-BAR+HALF SHIELD RINGS, INVULN HALO & PROJECTILES
 * ============================================================================ */

function drawEliteBeaconUnderGlow(
  ctx: CanvasRenderingContext2D,
  timeSec: number,
  radius: number,
): void {
  const pulse = 0.5 + 0.5 * Math.sin(timeSec * 11.5);
  const r = Math.max(32, Math.min(46, radius));
  const glow = ctx.createRadialGradient(0, 0, r * 0.35, 0, 0, r + 6);
  glow.addColorStop(0, `rgba(239, 68, 68, ${(0.34 + pulse * 0.24).toFixed(3)})`);
  glow.addColorStop(0.55, `rgba(250, 204, 21, ${(0.22 + pulse * 0.16).toFixed(3)})`);
  glow.addColorStop(1, 'rgba(239, 68, 68, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, 0, r + 6, 0, Math.PI * 2);
  ctx.fill();
}

function drawEliteBeaconRim(
  ctx: CanvasRenderingContext2D,
  timeSec: number,
  radius: number,
): void {
  const flash = 0.5 + 0.5 * Math.sin(timeSec * 12.5);
  const isCrimsonPhase = Math.sin(timeSec * 12.5) >= 0;
  const r = Math.max(29, Math.min(42, radius));
  const rot = timeSec * 1.4;

  ctx.save();
  // Subtle flashing crimson-gold glint wash over chassis so classic red-flash reads immediately
  const wash = ctx.createRadialGradient(0, 0, 4, 0, 0, r * 0.78);
  wash.addColorStop(0, `rgba(239, 68, 68, ${(0.12 + flash * 0.22).toFixed(3)})`);
  wash.addColorStop(0.7, `rgba(250, 204, 21, ${(0.05 + flash * 0.1).toFixed(3)})`);
  wash.addColorStop(1, 'rgba(239, 68, 68, 0)');
  ctx.fillStyle = wash;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.78, 0, Math.PI * 2);
  ctx.fill();

  // Crisp pulsing crimson-gold glowing beacon rim (4 sweeping arcs + diamond beacon pips)
  for (let i = 0; i < 4; i++) {
    const start = rot + (i * Math.PI) / 2 + 0.18;
    const end = rot + ((i + 1) * Math.PI) / 2 - 0.18;

    ctx.beginPath();
    ctx.arc(0, 0, r, start, end);
    ctx.strokeStyle = 'rgba(28, 35, 49, 0.72)';
    ctx.lineWidth = 4.6;
    ctx.lineCap = 'round';
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, 0, r, start, end);
    ctx.strokeStyle = isCrimsonPhase ? '#ef4444' : '#facc15';
    ctx.lineWidth = 2.6;
    ctx.stroke();
  }

  // 4 gleaming diamond corner pips alternating gold & crimson
  for (let i = 0; i < 4; i++) {
    const a = rot + (i * Math.PI) / 2;
    const px = Math.cos(a) * r;
    const py = Math.sin(a) * r;
    const pr = 2.6 + flash * 0.8;
    ctx.fillStyle = isCrimsonPhase ? '#fef08a' : '#ff4d4f';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(px, py - pr);
    ctx.lineTo(px + pr, py);
    ctx.lineTo(px, py + pr);
    ctx.lineTo(px - pr, py);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

function drawSpiderWebOverlay(
  ctx: CanvasRenderingContext2D,
  remainingSec: number,
  timeSec: number,
  radius: number,
): void {
  // Smoothly fade in the final 1.2s
  const fade = remainingSec < 1.2 ? Math.max(0, Math.min(1, remainingSec / 1.2)) : 1;
  if (fade <= 0.01) return;

  const r = Math.max(28, Math.min(41, radius));
  const shimmer = 0.88 + 0.12 * Math.sin(timeSec * 5.5);
  const spokes = 8;

  ctx.save();
  ctx.globalAlpha *= fade;

  // Soft translucent web veil tint over tank
  const veil = ctx.createRadialGradient(0, 0, 2, 0, 0, r);
  veil.addColorStop(0, 'rgba(255, 255, 255, 0.24)');
  veil.addColorStop(0.75, 'rgba(226, 232, 240, 0.14)');
  veil.addColorStop(1, 'rgba(226, 232, 240, 0)');
  ctx.fillStyle = veil;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();

  const traceWebPath = () => {
    ctx.beginPath();
    // 8 radial spokes
    for (let i = 0; i < spokes; i++) {
      const a = (i * Math.PI * 2) / spokes + 0.22;
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }

    // 3 concentric scalloped silk web rings
    const ringFracs = [0.34, 0.64, 0.94];
    for (const frac of ringFracs) {
      const rr = r * frac;
      const sag = rr * 0.8;
      for (let i = 0; i < spokes; i++) {
        const a0 = (i * Math.PI * 2) / spokes + 0.22;
        const a1 = ((i + 1) * Math.PI * 2) / spokes + 0.22;
        const aMid = (a0 + a1) * 0.5;
        const x0 = Math.cos(a0) * rr;
        const y0 = Math.sin(a0) * rr;
        const x1 = Math.cos(a1) * rr;
        const y1 = Math.sin(a1) * rr;
        const cx = Math.cos(aMid) * sag;
        const cy = Math.sin(aMid) * sag;
        ctx.moveTo(x0, y0);
        ctx.quadraticCurveTo(cx, cy, x1, y1);
      }
    }
  };

  // Subtle cool-indigo backing stroke so white silk pops vividly on sand & snow
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  traceWebPath();
  ctx.strokeStyle = 'rgba(30, 41, 59, 0.42)';
  ctx.lineWidth = 3.2;
  ctx.stroke();

  // Crisp pure-white translucent silk threads
  traceWebPath();
  ctx.strokeStyle = `rgba(255, 255, 255, ${(0.92 * shimmer).toFixed(3)})`;
  ctx.lineWidth = 1.65;
  ctx.stroke();

  // Center silk knot
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(0, 0, 2.4, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawShieldRing(
  ctx: CanvasRenderingContext2D,
  shield: number,
  maxShield: number,
  timeSec: number,
  radius = 36.5,
): void {
  const clampedShield = Math.max(0, Math.min(5, shield));
  if (clampedShield <= 0) return;

  const cap = Math.max(1, Math.min(5, Math.ceil(Math.max(clampedShield, maxShield, 1))));
  const pulse = 0.85 + 0.15 * Math.sin(timeSec * 4.5);
  const r = Math.max(30, Math.min(44, radius));
  const spin = timeSec * 1.05;

  // Color-coded cleanly per GDD v1.3:
  // 4-5 = radiant gold, 2.5-3.5 = bright electric cyan, 0.5-2 = crisp sky-amber
  const activeColor =
    clampedShield >= 4
      ? `rgba(250, 204, 21, ${pulse.toFixed(2)})`
      : clampedShield >= 2.5
        ? `rgba(56, 189, 248, ${pulse.toFixed(2)})`
        : clampedShield >= 1.5
          ? `rgba(125, 211, 252, ${(pulse * 0.96).toFixed(2)})`
          : `rgba(251, 146, 60, ${(pulse * 0.96).toFixed(2)})`;

  const halfGlowColor =
    clampedShield >= 4
      ? '#fef9c3'
      : clampedShield >= 2.5
        ? '#e0f2fe'
        : '#fed7aa';

  ctx.save();
  const span = (Math.PI * 2) / cap;
  const gap = cap >= 4 ? 0.22 : 0.28;

  for (let i = 0; i < cap; i++) {
    const start = spin + i * span + gap * 0.5;
    const end = spin + (i + 1) * span - gap * 0.5;
    const segLen = Math.max(0.08, end - start);
    const fillFrac = Math.max(0, Math.min(1, clampedShield - i));

    if (fillFrac >= 0.99) {
      // Full bright armor segment
      ctx.beginPath();
      ctx.arc(0, 0, r, start, end);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 6.2;
      ctx.lineCap = 'round';
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(0, 0, r, start, end);
      ctx.strokeStyle = activeColor;
      ctx.lineWidth = 3.6;
      ctx.stroke();
    } else if (fillFrac > 0.01) {
      // Fractional (e.g. 0.5) half-bar segment: show subtle empty remainder + crisp half-length bright arc!
      ctx.beginPath();
      ctx.arc(0, 0, r, start, end);
      ctx.strokeStyle = 'rgba(28, 35, 49, 0.20)';
      ctx.lineWidth = 1.8;
      ctx.lineCap = 'round';
      ctx.stroke();

      const partialEnd = start + segLen * fillFrac;
      ctx.beginPath();
      ctx.arc(0, 0, r, start, partialEnd);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 6.2;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(0, 0, r, start, partialEnd);
      ctx.strokeStyle = activeColor;
      ctx.lineWidth = 3.6;
      ctx.stroke();

      // Bright crisp tip pip marking the half-bar cut
      ctx.fillStyle = halfGlowColor;
      ctx.beginPath();
      ctx.arc(Math.cos(partialEnd) * r, Math.sin(partialEnd) * r, 1.8, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Empty segment slot
      ctx.beginPath();
      ctx.arc(0, 0, r, start, end);
      ctx.strokeStyle = 'rgba(28, 35, 49, 0.18)';
      ctx.lineWidth = 1.6;
      ctx.lineCap = 'round';
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawInvulnerabilityHalo(
  ctx: CanvasRenderingContext2D,
  remainingSec: number,
  timeSec: number,
): void {
  const freq = remainingSec < 1.0 ? 20 : 10;
  const blink = Math.sin(timeSec * freq) >= 0;
  const r = 39.5;
  const rot = timeSec * 3.4;

  ctx.save();
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = rot + (i * Math.PI) / 3;
    const px = Math.cos(a) * r;
    const py = Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();

  ctx.strokeStyle = INK;
  ctx.lineWidth = blink ? 5.6 : 4.2;
  ctx.stroke();

  ctx.strokeStyle = blink ? '#facc15' : '#ffffff';
  ctx.lineWidth = blink ? 3.0 : 2.0;
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  for (let i = 0; i < 6; i++) {
    const a = rot + (i * Math.PI) / 3;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * r, Math.sin(a) * r, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/**
 * Highly distinct, unmistakable arcade projectile rendering for all 5 ammunition classes:
 * - PRIMARY: Compact steel-silver classic cannon shell (clean baseline, no flashy aura)
 * - MACHINE_GUN: Razor-thin blazing golden-white tracer needle with long amber light streak
 * - AP_SHELL: Ultra-long electric cyan-blue railgun plasma lance + swept Mach shockwave cone + ionized contrail
 * - HE_SHELL: Heavy chunky dark-steel & crimson/yellow finned rocket mortar + roaring thruster plume
 * - FLAME_SHELL: Wide swirling turbulent molten fireball with 3 dancing flame tongues & glowing embers
 */
export function drawProjectile(
  ctx: CanvasRenderingContext2D,
  proj: ProjectileState,
  timeSec: number,
): void {
  ctx.save();
  ctx.translate(proj.x, proj.y);
  ctx.rotate(directionToAngle(proj.direction));

  switch (proj.kind) {
    case 'MACHINE_GUN': {
      // Razor-thin ultra-fast golden-yellow tracer needle + long glowing laser-like streak
      const flick = 0.88 + 0.12 * Math.sin(timeSec * 52 + proj.x * 0.2);

      // Long tapering golden-amber tracer streak (22px!)
      const tailGrad = ctx.createLinearGradient(0, -2, 0, 22);
      tailGrad.addColorStop(0, 'rgba(254, 240, 138, 0.95)');
      tailGrad.addColorStop(0.35, 'rgba(250, 204, 21, 0.72)');
      tailGrad.addColorStop(0.75, 'rgba(245, 158, 11, 0.28)');
      tailGrad.addColorStop(1, 'rgba(245, 158, 11, 0)');
      ctx.fillStyle = tailGrad;
      ctx.beginPath();
      ctx.moveTo(-1.7, 0);
      ctx.lineTo(1.7, 0);
      ctx.lineTo(0.6, 22);
      ctx.lineTo(-0.6, 22);
      ctx.closePath();
      ctx.fill();

      // Thin crisp dark outline around sharp needle slug
      ctx.fillStyle = '#451a03';
      ctx.beginPath();
      ctx.moveTo(0, -7.8 * flick);
      ctx.lineTo(1.7, -2.5);
      ctx.lineTo(1.4, 5.2);
      ctx.lineTo(-1.4, 5.2);
      ctx.lineTo(-1.7, -2.5);
      ctx.closePath();
      ctx.fill();

      // Blazing bright yellow-gold needle core
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.moveTo(0, -6.5 * flick);
      ctx.lineTo(1.05, -2.0);
      ctx.lineTo(0.9, 4.4);
      ctx.lineTo(-0.9, 4.4);
      ctx.lineTo(-1.05, -2.0);
      ctx.closePath();
      ctx.fill();

      // Pure white incandescent nose tip
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-0.55, -5.8, 1.1, 4.6);
      break;
    }

    case 'AP_SHELL': {
      // Blazing electric cyan-blue railgun sabot lance + Mach shockwave V-cone + ionized contrail
      const pulse = 0.9 + 0.14 * Math.sin(timeSec * 42 + proj.x * 0.12);
      const pierceRatio = Math.max(0.35, Math.min(1, (proj.armorPierceRemaining ?? 5) / 5));

      // Long glowing electric-cyan ionized wake contrail (26px behind!)
      const wake = ctx.createLinearGradient(0, 2, 0, 26);
      wake.addColorStop(0, `rgba(224, 242, 254, ${(0.92 * pierceRatio).toFixed(2)})`);
      wake.addColorStop(0.35, `rgba(56, 189, 248, ${(0.78 * pierceRatio).toFixed(2)})`);
      wake.addColorStop(0.75, `rgba(2, 132, 199, ${(0.34 * pierceRatio).toFixed(2)})`);
      wake.addColorStop(1, 'rgba(2, 132, 199, 0)');
      ctx.fillStyle = wake;
      ctx.beginPath();
      ctx.moveTo(-2.6, 2);
      ctx.lineTo(2.6, 2);
      ctx.lineTo(0.8, 26);
      ctx.lineTo(-0.8, 26);
      ctx.closePath();
      ctx.fill();

      // Electric-cyan plasma halo wrapping the spear
      const aura = ctx.createRadialGradient(0, -2, 1, 0, 0, 12.5 * pulse);
      aura.addColorStop(0, 'rgba(224, 242, 254, 0.85)');
      aura.addColorStop(0.42, 'rgba(14, 165, 233, 0.52)');
      aura.addColorStop(1, 'rgba(3, 105, 161, 0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.ellipse(0, 0, 7.2 * pulse, 13.5 * pulse, 0, 0, Math.PI * 2);
      ctx.fill();

      // Supersonic Mach shockwave chevron V-cone around nose!
      ctx.strokeStyle = 'rgba(186, 230, 253, 0.92)';
      ctx.lineWidth = 1.65;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-7.2 * pulse, 1.5);
      ctx.lineTo(0, -13.2);
      ctx.lineTo(7.2 * pulse, 1.5);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(14, 165, 233, 0.72)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(-5.8 * pulse, 6.2);
      ctx.lineTo(0, -7.2);
      ctx.lineTo(5.8 * pulse, 6.2);
      ctx.stroke();

      // Crisp dark-navy railgun dart silhouette with swept tail fins
      ctx.fillStyle = '#082f49';
      ctx.beginPath();
      ctx.moveTo(0, -13.4);
      ctx.lineTo(3.2, -3.5);
      ctx.lineTo(2.4, 5.8);
      ctx.lineTo(5.2, 10.6);
      ctx.lineTo(1.8, 9.2);
      ctx.lineTo(0, 11.0);
      ctx.lineTo(-1.8, 9.2);
      ctx.lineTo(-5.2, 10.6);
      ctx.lineTo(-2.4, 5.8);
      ctx.lineTo(-3.2, -3.5);
      ctx.closePath();
      ctx.fill();

      // Vivid electric-cyan sabot spear body
      ctx.fillStyle = '#0ea5e9';
      ctx.beginPath();
      ctx.moveTo(0, -11.6);
      ctx.lineTo(2.2, -3.0);
      ctx.lineTo(1.6, 5.8);
      ctx.lineTo(3.6, 9.0);
      ctx.lineTo(0, 7.8);
      ctx.lineTo(-3.6, 9.0);
      ctx.lineTo(-1.6, 5.8);
      ctx.lineTo(-2.2, -3.0);
      ctx.closePath();
      ctx.fill();

      // Blazing pure-white core lance rod
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(0, -10.2);
      ctx.lineTo(1.15, -2.2);
      ctx.lineTo(0.85, 7.2);
      ctx.lineTo(-0.85, 7.2);
      ctx.lineTo(-1.15, -2.2);
      ctx.closePath();
      ctx.fill();
      break;
    }

    case 'HE_SHELL': {
      // Huge, heavy chunky rocket-propelled mortar warhead (2.5x wider!) + roaring orange exhaust
      const thrust = 0.84 + 0.24 * Math.sin(timeSec * 40 + proj.y * 0.2);

      // Roaring bright rocket thruster flame plume behind fins
      const exhaust = ctx.createRadialGradient(0, 9.2, 0.6, 0, 10.5, 7.5 * thrust);
      exhaust.addColorStop(0, '#ffffff');
      exhaust.addColorStop(0.28, '#fef08a');
      exhaust.addColorStop(0.6, 'rgba(249, 115, 22, 0.92)');
      exhaust.addColorStop(1, 'rgba(220, 38, 38, 0)');
      ctx.fillStyle = exhaust;
      ctx.beginPath();
      ctx.ellipse(0, 10.5, 4.4 * thrust, 7.6 * thrust, 0, 0, Math.PI * 2);
      ctx.fill();

      // Heavy wide dark-ink bomb/mortar casing + flared cruciform tail fins
      ctx.fillStyle = '#111827';
      ctx.beginPath();
      ctx.moveTo(0, -9.8);
      ctx.quadraticCurveTo(5.6, -6.2, 5.4, 2.8);
      ctx.lineTo(7.4, 7.8);
      ctx.lineTo(3.6, 7.8);
      ctx.lineTo(3.0, 6.2);
      ctx.lineTo(-3.0, 6.2);
      ctx.lineTo(-3.6, 7.8);
      ctx.lineTo(-7.4, 7.8);
      ctx.lineTo(-5.4, 2.8);
      ctx.quadraticCurveTo(-5.6, -6.2, 0, -9.8);
      ctx.closePath();
      ctx.fill();

      // Heavy dark military olive-slate lower body
      ctx.fillStyle = '#334155';
      ctx.beginPath();
      ctx.moveTo(-4.0, -1.2);
      ctx.lineTo(4.0, -1.2);
      ctx.lineTo(3.9, 5.2);
      ctx.lineTo(-3.9, 5.2);
      ctx.closePath();
      ctx.fill();

      // Flared steel fins
      ctx.fillStyle = '#64748b';
      ctx.beginPath();
      ctx.moveTo(3.8, 2.2);
      ctx.lineTo(6.1, 6.8);
      ctx.lineTo(3.5, 6.6);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-3.8, 2.2);
      ctx.lineTo(-6.1, 6.8);
      ctx.lineTo(-3.5, 6.6);
      ctx.closePath();
      ctx.fill();

      // Bold hazard-crimson heavy explosive warhead dome
      ctx.fillStyle = '#dc2626';
      ctx.beginPath();
      ctx.moveTo(0, -8.4);
      ctx.quadraticCurveTo(4.3, -5.4, 4.1, -0.8);
      ctx.lineTo(-4.1, -0.8);
      ctx.quadraticCurveTo(-4.3, -5.4, 0, -8.4);
      ctx.closePath();
      ctx.fill();

      // High-contrast bright yellow explosive collar band
      ctx.fillStyle = '#facc15';
      ctx.fillRect(-4.0, -1.6, 8.0, 2.5);

      // Pulsing bright orange-white detonator fuse tip
      ctx.fillStyle = thrust > 0.96 ? '#ffffff' : '#fef08a';
      ctx.beginPath();
      ctx.arc(0, -5.2, 1.8, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'FLAME_SHELL': {
      // Wide swirling molten napalm fireball with 3 dynamic dancing flame tongues (NOT a rigid bullet!)
      const phase = timeSec * 42 + proj.x * 0.16 + proj.y * 0.16;
      const flick = 0.88 + 0.18 * Math.sin(phase);
      const sway1 = Math.sin(phase * 0.8) * 2.2;
      const sway2 = Math.cos(phase * 0.95) * 2.0;

      // Broad roaring crimson-orange thermal glow
      const aura = ctx.createRadialGradient(0, 0, 2, 0, 2, 14.5 * flick);
      aura.addColorStop(0, 'rgba(254, 240, 138, 0.85)');
      aura.addColorStop(0.45, 'rgba(249, 115, 22, 0.65)');
      aura.addColorStop(0.78, 'rgba(220, 38, 38, 0.34)');
      aura.addColorStop(1, 'rgba(185, 28, 28, 0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.ellipse(0, 2.5, 9.5 * flick, 14.5 * flick, 0, 0, Math.PI * 2);
      ctx.fill();

      // Left & right licking outer flame tongues
      ctx.fillStyle = '#dc2626';
      ctx.strokeStyle = '#7c1d12';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(0, -8.2 * flick);
      ctx.bezierCurveTo(7.4 * flick, -6.4 * flick, 9.2 * flick, 1.8, 4.8 + sway2 * 0.5, 12.2 * flick);
      ctx.quadraticCurveTo(3.0, 7.6, sway1, 16.5 * flick);
      ctx.quadraticCurveTo(-3.0, 7.6, -4.8 - sway2 * 0.5, 12.2 * flick);
      ctx.bezierCurveTo(-9.2 * flick, 1.8, -7.4 * flick, -6.4 * flick, 0, -8.2 * flick);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Mid blazing fiery orange vortex body
      ctx.fillStyle = '#f97316';
      ctx.beginPath();
      ctx.moveTo(0, -6.4 * flick);
      ctx.bezierCurveTo(5.6 * flick, -4.4 * flick, 6.2 * flick, 2.2, sway1 * 0.7, 11.4 * flick);
      ctx.bezierCurveTo(-6.2 * flick, 2.2, -5.6 * flick, -4.4 * flick, 0, -6.4 * flick);
      ctx.closePath();
      ctx.fill();

      // Incandescent yellow-white molten core
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(0, -1.2, 4.2 * flick, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(0, -1.8, 2.2 * flick, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'PRIMARY':
    default: {
      // Compact disciplined classic steel-silver cannon shell (clean baseline contrast vs special weapons!)
      const isPlayer = proj.ownerTeam === 'PLAYER';
      ctx.fillStyle = INK;
      ctx.beginPath();
      ctx.moveTo(0, -5.4);
      ctx.quadraticCurveTo(3.1, -2.5, 2.6, 5.2);
      ctx.lineTo(-2.6, 5.2);
      ctx.quadraticCurveTo(-3.1, -2.5, 0, -5.4);
      ctx.closePath();
      ctx.fill();

      // Matte silver-steel body
      ctx.fillStyle = isPlayer ? '#e2e8f0' : '#fca5a5';
      ctx.beginPath();
      ctx.moveTo(0, -4.0);
      ctx.quadraticCurveTo(1.9, -1.8, 1.6, 3.8);
      ctx.lineTo(-1.6, 3.8);
      ctx.quadraticCurveTo(-1.9, -1.8, 0, -4.0);
      ctx.closePath();
      ctx.fill();

      // Subtle brass / crimson nose cap
      ctx.fillStyle = isPlayer ? '#f59e0b' : '#dc2626';
      ctx.beginPath();
      ctx.arc(0, -2.2, 1.15, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
  }

  ctx.restore();
}

export const EQUIPMENT_COLORS: Record<EquipmentType, string> = {
  AMPHIBIOUS: '#0284c7',
  SNOW_TREADS: '#64748b',
  FRONTAL_ARMOR: '#d97706',
  CAMOUFLAGE: '#1f7a3e',
  RAINBOW_FRAME: '#ec4899',
};

export const ENEMY_CLASS_ORDER: readonly EnemyType[] = [
  'STANDARD',
  'RAPID',
  'ASSAULT',
  'FLAME',
  'DEMOLITION',
  'ARMOR_PIERCING',
  'MINELAYER',
];
