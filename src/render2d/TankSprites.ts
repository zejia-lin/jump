import type {
  Direction,
  EnemyType,
  EquipmentType,
  ProjectileState,
  TankState,
} from '../core/types';

interface TankPalette {
  bodyDark: string;
  bodyMid: string;
  bodyLight: string;
  turretMid: string;
  turretLight: string;
  barrel: string;
  accent: string;
}

const PALETTE_1P: TankPalette = {
  bodyDark: '#854d0e',
  bodyMid: '#d97706',
  bodyLight: '#fbbf24',
  turretMid: '#f59e0b',
  turretLight: '#fef08a',
  barrel: '#fde047',
  accent: '#fffbeb',
};

const PALETTE_2P: TankPalette = {
  bodyDark: '#065f46',
  bodyMid: '#059669',
  bodyLight: '#34d399',
  turretMid: '#10b981',
  turretLight: '#a7f3d0',
  barrel: '#6ee7b7',
  accent: '#ecfdf5',
};

const ENEMY_PALETTES: Record<EnemyType, TankPalette> = {
  STANDARD: {
    bodyDark: '#334155',
    bodyMid: '#64748b',
    bodyLight: '#cbd5e1',
    turretMid: '#94a3b8',
    turretLight: '#e2e8f0',
    barrel: '#cbd5e1',
    accent: '#ef4444',
  },
  RAPID: {
    bodyDark: '#7c2d12',
    bodyMid: '#ea580c',
    bodyLight: '#fb923c',
    turretMid: '#f97316',
    turretLight: '#fed7aa',
    barrel: '#fdba74',
    accent: '#fef08a',
  },
  FLAME: {
    bodyDark: '#450a0a',
    bodyMid: '#b91c1c',
    bodyLight: '#ef4444',
    turretMid: '#dc2626',
    turretLight: '#fca5a5',
    barrel: '#f97316',
    accent: '#fde047',
  },
  DEMOLITION: {
    bodyDark: '#4c0519',
    bodyMid: '#9f1239',
    bodyLight: '#f43f5e',
    turretMid: '#be123c',
    turretLight: '#fda4af',
    barrel: '#e2e8f0',
    accent: '#fbbf24',
  },
  ARMOR_PIERCING: {
    bodyDark: '#172554',
    bodyMid: '#1d4ed8',
    bodyLight: '#60a5fa',
    turretMid: '#2563eb',
    turretLight: '#bfdbfe',
    barrel: '#93c5fd',
    accent: '#38bdf8',
  },
  MINELAYER: {
    bodyDark: '#3b0764',
    bodyMid: '#6d28d9',
    bodyLight: '#a78bfa',
    turretMid: '#7c3aed',
    turretLight: '#ddd6fe',
    barrel: '#c4b5fd',
    accent: '#facc15',
  },
};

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

function getTankPalette(tank: TankState): TankPalette {
  if (tank.team === 'PLAYER') {
    return tank.playerId === 2 ? PALETTE_2P : PALETTE_1P;
  }
  return ENEMY_PALETTES[tank.enemyType ?? 'STANDARD'];
}

/**
 * Procedural Canvas 2D renderer for player & enemy tanks with:
 * - 4-direction rotation & animated treads
 * - Distinct 1P (gold/amber), 2P (emerald/teal), and 6 enemy silhouettes
 * - Visual attachments for all 4 GDD equipment types
 * - Shield layer ring & invulnerability flashing halo
 */
export function drawTank(
  ctx: CanvasRenderingContext2D,
  tank: TankState,
  timeSec: number,
): void {
  if (!tank.alive) return;

  const cx = tank.x + tank.width * 0.5;
  const cy = tank.y + tank.height * 0.5;
  const scale = tank.width / 32;
  const palette = getTankPalette(tank);

  // Camouflage gear deep stealth inside dense forest (unless recently fired)
  const isCamoStealth =
    tank.equipment === 'CAMOUFLAGE' &&
    tank.inForest &&
    tank.fireExposeTimer <= 0;

  ctx.save();
  if (isCamoStealth) {
    ctx.globalAlpha = tank.team === 'PLAYER' ? 0.42 : 0.22;
  }

  ctx.translate(Math.round(cx), Math.round(cy));
  ctx.scale(scale, scale);

  // Subtle ground drop shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
  ctx.fillRect(-13, -12, 27, 27);

  ctx.save();
  ctx.rotate(directionToAngle(tank.direction));

  // 1. Optional Amphibious side pontoons (behind/flanking treads)
  if (tank.equipment === 'AMPHIBIOUS') {
    drawAmphibiousPontoons(ctx);
  }

  // 2. Animated treads (left & right tracks)
  drawTreads(ctx, tank.treadFrame, tank.equipment === 'SNOW_TREADS', tank.sliding);

  // 3. Hull body
  drawHull(ctx, tank, palette);

  // 4. Turret & weapon barrel
  drawTurretAndBarrel(ctx, tank, palette);

  // 5. Equipment attachments mounted over hull/front
  if (tank.equipment === 'CAMOUFLAGE') {
    drawCamouflageNetting(ctx);
  }
  if (tank.equipment === 'SNOW_TREADS') {
    drawSnowMinePlow(ctx);
  }
  if (tank.equipment === 'FRONTAL_ARMOR') {
    drawFrontalArmorPlate(ctx);
  }

  ctx.restore(); // undo rotation for upright overlays

  // 6. Shield outer energy ring (layers 1..3)
  if (tank.shield > 0) {
    drawShieldRing(ctx, tank.shield, tank.maxShield, timeSec);
  }

  // 7. Invulnerability flashing halo
  if (tank.invulnerableTimer > 0) {
    drawInvulnerabilityHalo(ctx, tank.invulnerableTimer, timeSec);
  }

  ctx.restore();
}

function drawTreads(
  ctx: CanvasRenderingContext2D,
  treadFrame: number,
  hasSnowTreads: boolean,
  sliding: boolean,
): void {
  const trackOuterX = 14;
  const trackW = 6;

  // Track base casing (left: -14..-8, right: +8..+14)
  ctx.fillStyle = '#1e242c';
  ctx.fillRect(-trackOuterX, -14, trackW, 28);
  ctx.fillRect(trackOuterX - trackW, -14, trackW, 28);

  // Metallic track rim
  ctx.fillStyle = '#3c4654';
  ctx.fillRect(-trackOuterX + 1, -13, trackW - 2, 26);
  ctx.fillRect(trackOuterX - trackW + 1, -13, trackW - 2, 26);

  // Animated tread cleats scrolling by treadFrame
  const phase = ((Math.floor(treadFrame * 2) % 4) + 4) % 4;
  ctx.fillStyle = hasSnowTreads ? '#cbd5e1' : '#11161c';
  for (let y = -13 + phase; y < 13; y += 4) {
    ctx.fillRect(-trackOuterX, y, trackW, 2);
    ctx.fillRect(trackOuterX - trackW, y, trackW, 2);
  }

  // Snow/Mine treads: spiked outer grip teeth on both sides
  if (hasSnowTreads) {
    ctx.fillStyle = '#f8fafc';
    for (let y = -12 + phase; y < 12; y += 4) {
      ctx.fillRect(-trackOuterX - 2, y, 2, 2);
      ctx.fillRect(trackOuterX, y, 2, 2);
    }
  }

  // Subtle ice slip trail behind treads when sliding on snow
  if (sliding) {
    ctx.fillStyle = 'rgba(186, 230, 253, 0.55)';
    ctx.fillRect(-13, 14, 4, 3);
    ctx.fillRect(9, 14, 4, 3);
  }
}

function drawHull(
  ctx: CanvasRenderingContext2D,
  tank: TankState,
  palette: TankPalette,
): void {
  const isHeavy = tank.enemyType === 'DEMOLITION' || tank.enemyType === 'ARMOR_PIERCING';
  const hullW = isHeavy ? 20 : 18;
  const halfW = hullW / 2;

  // Main chassis shadow & mid plate
  ctx.fillStyle = palette.bodyDark;
  ctx.fillRect(-halfW, -13, hullW, 26);

  ctx.fillStyle = palette.bodyMid;
  ctx.fillRect(-halfW + 1, -12, hullW - 2, 24);

  // Top beveled armor highlight
  ctx.fillStyle = palette.bodyLight;
  ctx.fillRect(-halfW + 2, -11, hullW - 4, 4);
  ctx.fillRect(-halfW + 1, -12, 2, 22);

  // Rear engine deck & exhaust vents
  ctx.fillStyle = '#181d25';
  ctx.fillRect(-6, 7, 12, 4);
  ctx.fillStyle = palette.bodyDark;
  ctx.fillRect(-5, 8, 2, 2);
  ctx.fillRect(-1, 8, 2, 2);
  ctx.fillRect(3, 8, 2, 2);

  // Front glacis / headlights or visor slit
  ctx.fillStyle = palette.accent;
  if (tank.team === 'PLAYER') {
    // Headlights on front corners
    ctx.fillRect(-7, -12, 3, 2);
    ctx.fillRect(4, -12, 3, 2);
  } else {
    // Enemy glowing front sensor bar
    ctx.fillRect(-4, -11, 8, 2);
  }

  // Special rear fittings for specialized enemy variants
  if (tank.enemyType === 'FLAME') {
    // Twin pressurized flame fuel canisters
    ctx.fillStyle = '#f97316';
    ctx.fillRect(-7, 6, 4, 6);
    ctx.fillRect(3, 6, 4, 6);
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(-6, 7, 2, 4);
    ctx.fillRect(4, 7, 2, 4);
  } else if (tank.enemyType === 'MINELAYER') {
    // Rear mine rack indicator
    ctx.fillStyle = '#facc15';
    ctx.fillRect(-5, 9, 10, 3);
    ctx.fillStyle = '#1e1b4b';
    ctx.fillRect(-3, 10, 2, 1);
    ctx.fillRect(1, 10, 2, 1);
  }
}

function drawTurretAndBarrel(
  ctx: CanvasRenderingContext2D,
  tank: TankState,
  palette: TankPalette,
): void {
  // Barrel geometry tailored to tank class and primaryLevel
  const lvl = tank.team === 'PLAYER' ? Math.max(0, Math.min(3, tank.primaryLevel)) : 0;

  if (tank.enemyType === 'RAPID') {
    // Twin rapid-fire machine gun barrels
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(-4, -16, 3, 12);
    ctx.fillRect(1, -16, 3, 12);
    ctx.fillStyle = palette.barrel;
    ctx.fillRect(-3, -16, 2, 11);
    ctx.fillRect(1, -16, 2, 11);
  } else if (tank.enemyType === 'DEMOLITION') {
    // Short wide demolition howitzer cannon
    ctx.fillStyle = '#1f2937';
    ctx.fillRect(-4, -15, 8, 12);
    ctx.fillStyle = palette.barrel;
    ctx.fillRect(-3, -15, 6, 11);
    ctx.fillStyle = '#f43f5e';
    ctx.fillRect(-4, -16, 8, 3);
  } else if (tank.enemyType === 'ARMOR_PIERCING') {
    // Long slim high-velocity AP rail cannon
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(-2, -18, 4, 16);
    ctx.fillStyle = palette.barrel;
    ctx.fillRect(-1, -18, 2, 15);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(-3, -14, 6, 2);
  } else if (tank.enemyType === 'FLAME') {
    // Wide flamethrower projector nozzle
    ctx.fillStyle = '#27272a';
    ctx.fillRect(-3, -16, 6, 12);
    ctx.fillStyle = palette.barrel;
    ctx.fillRect(-2, -15, 4, 10);
    ctx.fillStyle = '#fde047';
    ctx.fillRect(-3, -17, 6, 2);
  } else {
    // Standard / Player main cannon scaling with primaryLevel (Lv 0..3)
    const barrelLen = 14 + lvl; // 14..17
    const barrelW = 4;
    ctx.fillStyle = '#1e242c';
    ctx.fillRect(-barrelW / 2 - 1, -barrelLen - 1, barrelW + 2, barrelLen);
    ctx.fillStyle = palette.barrel;
    ctx.fillRect(-barrelW / 2, -barrelLen, barrelW, barrelLen - 1);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(-1, -barrelLen, 1, barrelLen - 3);

    // Muzzle brake at Lv 2+ and dual gold stripes at Lv 3
    if (lvl >= 2) {
      ctx.fillStyle = palette.bodyDark;
      ctx.fillRect(-3, -barrelLen - 1, 6, 3);
      ctx.fillStyle = palette.turretLight;
      ctx.fillRect(-2, -barrelLen - 1, 4, 2);
    }
    if (lvl >= 3) {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-3, -barrelLen + 3, 6, 1);
    }
  }

  // Octagonal turret base
  ctx.fillStyle = palette.bodyDark;
  ctx.fillRect(-7, -6, 14, 12);
  ctx.fillRect(-6, -7, 12, 14);

  ctx.fillStyle = palette.turretMid;
  ctx.fillRect(-6, -5, 12, 10);
  ctx.fillRect(-5, -6, 10, 12);

  // Turret top bevel & hatch
  ctx.fillStyle = palette.turretLight;
  ctx.fillRect(-4, -4, 8, 6);

  ctx.fillStyle = palette.bodyDark;
  ctx.fillRect(-3, -1, 6, 5);
  ctx.fillStyle = palette.accent;
  ctx.fillRect(-2, 0, 4, 3);

  // Small chevron badge on turret for player primary level
  if (tank.team === 'PLAYER' && lvl > 0) {
    ctx.fillStyle = '#ffffff';
    for (let i = 0; i < lvl; i++) {
      ctx.fillRect(-4 + i * 3, 4, 2, 1);
    }
  }
}

/** Equipment 1: Amphibious Gear — blue & silver buoyant side pontoons. */
function drawAmphibiousPontoons(ctx: CanvasRenderingContext2D): void {
  // Outer blue flotation pontoons flanking both tracks
  ctx.fillStyle = '#0369a1';
  ctx.fillRect(-17, -12, 4, 24);
  ctx.fillRect(13, -12, 4, 24);

  // Bright cyan buoyant top ridge
  ctx.fillStyle = '#38bdf8';
  ctx.fillRect(-16, -11, 2, 22);
  ctx.fillRect(14, -11, 2, 22);

  // Tapered silver pontoon nose/tail caps & straps
  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(-16, -13, 3, 2);
  ctx.fillRect(13, -13, 3, 2);
  ctx.fillRect(-16, 11, 3, 2);
  ctx.fillRect(13, 11, 3, 2);
  ctx.fillRect(-17, -4, 4, 2);
  ctx.fillRect(13, -4, 4, 2);
  ctx.fillRect(-17, 4, 4, 2);
  ctx.fillRect(13, 4, 4, 2);
}

/** Equipment 2: Snow & Mine Treads — angled metallic front snowplow / mine-safe bar. */
function drawSnowMinePlow(ctx: CanvasRenderingContext2D): void {
  // V-shaped mine/snow deflector bar at front nose
  ctx.fillStyle = '#475569';
  ctx.fillRect(-13, -16, 26, 3);
  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(-12, -16, 24, 1);
  ctx.fillStyle = '#38bdf8';
  ctx.fillRect(-10, -15, 4, 1);
  ctx.fillRect(6, -15, 4, 1);
  // Support struts
  ctx.fillStyle = '#94a3b8';
  ctx.fillRect(-9, -14, 2, 2);
  ctx.fillRect(7, -14, 2, 2);
}

/** Equipment 3: Frontal Armor — thick beveled armored shield plate on the facing bow. */
function drawFrontalArmorPlate(ctx: CanvasRenderingContext2D): void {
  // Heavy dark-steel backing plate spanning front arc
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(-13, -16, 26, 5);

  // Sloped titanium armor face
  ctx.fillStyle = '#94a3b8';
  ctx.fillRect(-12, -15, 24, 3);

  // Bright specular top edge so frontal direction pops immediately
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(-11, -16, 22, 2);

  // Reinforced yellow-gold armor rivets
  ctx.fillStyle = '#facc15';
  ctx.fillRect(-11, -14, 2, 2);
  ctx.fillRect(-1, -14, 2, 2);
  ctx.fillRect(9, -14, 2, 2);
}

/** Equipment 4: Camouflage Gear — dappled green/earth camo netting & leaf sprigs. */
function drawCamouflageNetting(ctx: CanvasRenderingContext2D): void {
  const patches: Array<[number, number, number, number, string]> = [
    [-9, -10, 5, 4, '#14532d'],
    [4, -9, 5, 5, '#166534'],
    [-7, 2, 6, 5, '#3f6212'],
    [3, 3, 6, 5, '#14532d'],
    [-4, -5, 4, 4, '#4d7c0f'],
    [1, -3, 4, 4, '#713f12'],
    [-8, -3, 3, 3, '#15803d'],
    [6, -2, 3, 4, '#365314'],
    [-2, 5, 5, 3, '#713f12'],
  ];

  for (const [px, py, pw, ph, color] of patches) {
    ctx.fillStyle = color;
    ctx.fillRect(px, py, pw, ph);
  }

  // Crisp bright leaf tips
  ctx.fillStyle = '#84cc16';
  ctx.fillRect(-8, -9, 2, 1);
  ctx.fillRect(6, -8, 2, 1);
  ctx.fillRect(-5, 3, 2, 1);
  ctx.fillRect(5, 5, 2, 1);
}

/** Outer segmented cyan energy ring showing active shield layers (1..3). */
function drawShieldRing(
  ctx: CanvasRenderingContext2D,
  shield: number,
  maxShield: number,
  timeSec: number,
): void {
  const layers = Math.max(1, Math.min(3, shield));
  const cap = Math.max(layers, maxShield, 3);
  const pulse = 0.72 + 0.28 * Math.sin(timeSec * 6.5);
  const baseRadius = 17.5;
  const spin = timeSec * 1.4;

  ctx.save();
  // Subtle translucent energy bubble fill
  ctx.beginPath();
  ctx.arc(0, 0, baseRadius, 0, Math.PI * 2);
  ctx.fillStyle = `rgba(56, 189, 248, ${(0.08 + 0.04 * layers).toFixed(2)})`;
  ctx.fill();

  // Segmented arc per shield layer so count is immediately readable
  const segmentSpan = (Math.PI * 2) / cap;
  const gap = 0.26;

  for (let i = 0; i < cap; i++) {
    const start = spin + i * segmentSpan + gap * 0.5;
    const end = spin + (i + 1) * segmentSpan - gap * 0.5;
    ctx.beginPath();
    ctx.arc(0, 0, baseRadius, start, end);
    if (i < layers) {
      ctx.strokeStyle = `rgba(56, 189, 248, ${pulse.toFixed(2)})`;
      ctx.lineWidth = 2.2;
    } else {
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.16)';
      ctx.lineWidth = 1.2;
    }
    ctx.stroke();
  }

  // Extra inner crisp ring when shield >= 2
  if (layers >= 2) {
    ctx.beginPath();
    ctx.arc(0, 0, baseRadius - 2.2, 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(186, 230, 253, ${(0.3 + 0.15 * layers).toFixed(2)})`;
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  ctx.restore();
}

/** Flashing golden-white invulnerability halo (spawn protection or helmet pickup). */
function drawInvulnerabilityHalo(
  ctx: CanvasRenderingContext2D,
  remainingSec: number,
  timeSec: number,
): void {
  // Flash faster during final 1 second as warning
  const freq = remainingSec < 1.0 ? 22 : 12;
  const blink = Math.sin(timeSec * freq) >= 0;
  const r = 19.5;
  const rot = timeSec * 4.5;

  ctx.save();
  ctx.strokeStyle = blink ? '#fef08a' : '#ffffff';
  ctx.lineWidth = blink ? 2 : 1.4;

  // Rotating 8-point energy octagon
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = rot + (i * Math.PI) / 4;
    const rad = i % 2 === 0 ? r : r - 2.5;
    const px = Math.cos(a) * rad;
    const py = Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.stroke();

  // Four orbiting star glints
  ctx.fillStyle = blink ? '#ffffff' : '#fde047';
  for (let i = 0; i < 4; i++) {
    const a = -rot * 1.2 + (i * Math.PI) / 2;
    const gx = Math.round(Math.cos(a) * (r + 1));
    const gy = Math.round(Math.sin(a) * (r + 1));
    ctx.fillRect(gx - 1, gy - 1, 3, 3);
  }

  ctx.restore();
}

/** Crisp procedural projectile rendering for primary and all secondary weapon shells. */
export function drawProjectile(
  ctx: CanvasRenderingContext2D,
  proj: ProjectileState,
  timeSec: number,
): void {
  ctx.save();
  ctx.translate(Math.round(proj.x), Math.round(proj.y));
  ctx.rotate(directionToAngle(proj.direction));

  switch (proj.kind) {
    case 'MACHINE_GUN': {
      // Fast golden tracer dart
      ctx.fillStyle = 'rgba(253, 224, 71, 0.5)';
      ctx.fillRect(-1, 1, 2, 6);
      ctx.fillStyle = '#fef9c3';
      ctx.fillRect(-1, -4, 2, 6);
      break;
    }
    case 'AP_SHELL': {
      // Piercing electric-cyan armor-piercing bolt
      ctx.fillStyle = 'rgba(56, 189, 248, 0.45)';
      ctx.fillRect(-2, 1, 4, 7);
      ctx.fillStyle = '#0ea5e9';
      ctx.fillRect(-2, -5, 4, 8);
      ctx.fillStyle = '#e0f2fe';
      ctx.fillRect(-1, -7, 2, 8);
      break;
    }
    case 'HE_SHELL': {
      // Heavy crimson-orange explosive warhead
      ctx.fillStyle = 'rgba(249, 115, 22, 0.55)';
      ctx.fillRect(-2, 2, 4, 5);
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(-3, -4, 6, 7);
      ctx.fillStyle = '#fbbf24';
      ctx.fillRect(-2, -6, 4, 3);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-1, -5, 2, 2);
      break;
    }
    case 'FLAME_SHELL': {
      // Flickering incendiary fireball
      const flicker = Math.sin(timeSec * 36) > 0 ? 1 : 0;
      ctx.fillStyle = 'rgba(239, 68, 68, 0.75)';
      ctx.fillRect(-4 - flicker, -4, 8 + flicker * 2, 9);
      ctx.fillStyle = '#f97316';
      ctx.fillRect(-3, -4, 6, 7);
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(-2, -3, 4, 4);
      break;
    }
    case 'PRIMARY':
    default: {
      // Classic crisp pixel shell (golden-white for players, amber-red for enemies)
      const isPlayer = proj.ownerTeam === 'PLAYER';
      ctx.fillStyle = isPlayer ? 'rgba(251, 191, 36, 0.45)' : 'rgba(248, 113, 113, 0.45)';
      ctx.fillRect(-2, 2, 4, 4);

      ctx.fillStyle = isPlayer ? '#f59e0b' : '#ef4444';
      ctx.fillRect(-2, -3, 4, 6);

      ctx.fillStyle = isPlayer ? '#fef9c3' : '#fecaca';
      ctx.fillRect(-1, -5, 2, 6);

      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-1, -4, 2, 2);
      break;
    }
  }

  ctx.restore();
}

/** Helper export so other modules can reference equipment display colors if needed. */
export const EQUIPMENT_COLORS: Record<EquipmentType, string> = {
  AMPHIBIOUS: '#38bdf8',
  SNOW_TREADS: '#e2e8f0',
  FRONTAL_ARMOR: '#facc15',
  CAMOUFLAGE: '#4ade80',
};
