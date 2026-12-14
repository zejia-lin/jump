import type {
  Direction,
  EnemyType,
  EquipmentType,
  ProjectileState,
  TankState,
} from '../core/types';

interface TankPalette {
  armorLight: string;
  armorMid: string;
  armorDark: string;
  turretLight: string;
  turretMid: string;
  turretDark: string;
  barrelLight: string;
  barrelDark: string;
  trim: string;
  accent: string;
}

/** 1P: Desert Gold / Olive-Amber Elite Tank */
const PALETTE_1P: TankPalette = {
  armorLight: '#e6c064',
  armorMid: '#b5842a',
  armorDark: '#634614',
  turretLight: '#f0cf7b',
  turretMid: '#c79535',
  turretDark: '#735218',
  barrelLight: '#d9c48d',
  barrelDark: '#5b4c28',
  trim: '#3a3322',
  accent: '#fff3c4',
};

/** 2P: Woodland Emerald / Tactical Teal Elite Tank */
const PALETTE_2P: TankPalette = {
  armorLight: '#72c7a4',
  armorMid: '#318061',
  armorDark: '#174433',
  turretLight: '#8bd6b6',
  turretMid: '#3d9471',
  turretDark: '#1d543f',
  barrelLight: '#a6c9bc',
  barrelDark: '#264a3d',
  trim: '#1c2b25',
  accent: '#d8fff0',
};

/** Refined military-grade palettes for all 6 enemy classes */
const ENEMY_PALETTES: Record<EnemyType, TankPalette> = {
  STANDARD: {
    armorLight: '#a4afb9',
    armorMid: '#68727d',
    armorDark: '#363d45',
    turretLight: '#b8c2cc',
    turretMid: '#788390',
    turretDark: '#414952',
    barrelLight: '#c2cbd4',
    barrelDark: '#3d454e',
    trim: '#24292f',
    accent: '#d64545',
  },
  RAPID: {
    armorLight: '#dcc185',
    armorMid: '#a68242',
    armorDark: '#5c441c',
    turretLight: '#e8d09a',
    turretMid: '#b8924d',
    turretDark: '#6b5022',
    barrelLight: '#cbb992',
    barrelDark: '#4a3d24',
    trim: '#332a1a',
    accent: '#f2b84b',
  },
  FLAME: {
    armorLight: '#c45b52',
    armorMid: '#85312b',
    armorDark: '#451816',
    turretLight: '#d46d63',
    turretMid: '#963a33',
    turretDark: '#541e1b',
    barrelLight: '#a3958e',
    barrelDark: '#3b322e',
    trim: '#241a1a',
    accent: '#f28c38',
  },
  DEMOLITION: {
    armorLight: '#899978',
    armorMid: '#556347',
    armorDark: '#2c3624',
    turretLight: '#9aab88',
    turretMid: '#637353',
    turretDark: '#36422b',
    barrelLight: '#9aa4ad',
    barrelDark: '#384047',
    trim: '#20261c',
    accent: '#d98c2b',
  },
  ARMOR_PIERCING: {
    armorLight: '#82a4c7',
    armorMid: '#46678a',
    armorDark: '#22364d',
    turretLight: '#96b7d9',
    turretMid: '#53779e',
    turretDark: '#2a425e',
    barrelLight: '#b9cde0',
    barrelDark: '#2c4157',
    trim: '#192433',
    accent: '#63c5f2',
  },
  MINELAYER: {
    armorLight: '#8c90a6',
    armorMid: '#565a6e',
    armorDark: '#2d303d',
    turretLight: '#9da1b8',
    turretMid: '#656a80',
    turretDark: '#383b4a',
    barrelLight: '#b4b8c7',
    barrelDark: '#3c3f4d',
    trim: '#1f2129',
    accent: '#e3b838',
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

/**
 * High-detail 64x64-precision vector/gradient Canvas 2D military tank renderer.
 * Features directional SE ground shadows, segmented treads & road wheels,
 * sloped metallic hull armor, beveled turrets, muzzle brakes, all 4 GDD equipment
 * attachments, glowing shield rings, and invulnerability forcefields.
 */
export function drawTank(
  ctx: CanvasRenderingContext2D,
  tank: TankState,
  timeSec: number,
): void {
  if (!tank.alive) return;

  const cx = tank.x + tank.width * 0.5;
  const cy = tank.y + tank.height * 0.5;
  const scale = tank.width / 64; // Draw in crisp 64x64 local precision space
  const palette = getTankPalette(tank);
  const rot = directionToAngle(tank.direction);

  // Camouflage stealth translucency inside dense forest (unless recently fired)
  const isCamoStealth =
    tank.equipment === 'CAMOUFLAGE' &&
    tank.inForest &&
    tank.fireExposeTimer <= 0;

  ctx.save();
  if (isCamoStealth) {
    ctx.globalAlpha = tank.team === 'PLAYER' ? 0.44 : 0.22;
  }

  ctx.translate(cx, cy);
  ctx.scale(scale, scale);

  // 1. Directional Southeast ground shadow (unrotated world light offset!)
  ctx.save();
  ctx.translate(4.5, 5.5);
  ctx.rotate(rot);
  const shW = tank.equipment === 'AMPHIBIOUS' ? 66 : 56;
  ctx.fillStyle = 'rgba(8, 10, 8, 0.44)';
  traceRoundedRect(ctx, -shW * 0.5, -27, shW, 55, 6);
  ctx.fill();
  ctx.restore();

  // 2. Oriented vehicle chassis, tracks, turret, and equipment
  ctx.save();
  ctx.rotate(rot);

  if (tank.equipment === 'AMPHIBIOUS') {
    drawAmphibiousPontoons(ctx);
  }

  drawTreads(ctx, tank.treadFrame, tank.equipment === 'SNOW_TREADS', tank.sliding);
  drawHull(ctx, tank, palette);
  drawTurretAndBarrel(ctx, tank, palette);

  if (tank.equipment === 'CAMOUFLAGE') {
    drawCamouflageNetting(ctx);
  }
  if (tank.equipment === 'SNOW_TREADS') {
    drawSnowMinePlow(ctx);
  }
  if (tank.equipment === 'FRONTAL_ARMOR') {
    drawFrontalArmorPlate(ctx);
  }

  ctx.restore();

  // 3. Shield outer energy ring (layers 1..3)
  if (tank.shield > 0) {
    drawShieldRing(ctx, tank.shield, tank.maxShield, timeSec);
  }

  // 4. Invulnerability flashing hexagonal energy halo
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
  const outer = 28;
  const trackW = 11.5;

  for (const side of [-1, 1]) {
    const tx = side < 0 ? -outer : outer - trackW;

    // Armored track casing
    ctx.fillStyle = '#1b1f24';
    traceRoundedRect(ctx, tx, -27, trackW, 54, 3);
    ctx.fill();

    // Inner metallic track bed
    const bedGrad = ctx.createLinearGradient(tx, 0, tx + trackW, 0);
    bedGrad.addColorStop(0, '#38404a');
    bedGrad.addColorStop(0.5, '#272d34');
    bedGrad.addColorStop(1, '#181c21');
    ctx.fillStyle = bedGrad;
    ctx.fillRect(tx + 1.2, -25.5, trackW - 2.4, 51);

    // Subtle road wheel hubs peeking under track guide
    ctx.fillStyle = '#47515c';
    for (const wy of [-18, -6, 6, 18]) {
      ctx.fillRect(tx + 3.2, wy - 2, trackW - 6.4, 4);
    }

    // Animated interlocking steel track pads / cleats
    const phase = ((treadFrame * 5.5) % 6 + 6) % 6;
    for (let y = -25 + phase; y < 25; y += 6) {
      ctx.fillStyle = hasSnowTreads ? '#a8b4c0' : '#4a535e';
      ctx.fillRect(tx + 0.8, y, trackW - 1.6, 2.2);
      ctx.fillStyle = '#111418';
      ctx.fillRect(tx + 0.8, y + 2.2, trackW - 1.6, 1.4);

      // Snow/mine treads: forged metallic outer ice-grip cleats
      if (hasSnowTreads) {
        ctx.fillStyle = '#dce4ec';
        const spikeX = side < 0 ? tx - 2.6 : tx + trackW;
        ctx.fillRect(spikeX, y, 2.6, 2.4);
      }
    }

    // Front & rear armored track fenders
    ctx.fillStyle = '#2d343c';
    ctx.fillRect(tx - 0.5, -27.5, trackW + 1, 3.2);
    ctx.fillRect(tx - 0.5, 24.3, trackW + 1, 3.2);
    ctx.fillStyle = 'rgba(210, 222, 235, 0.28)';
    ctx.fillRect(tx, -27, trackW, 1.2);
  }

  // Subtle ice-skid trails behind treads when sliding on snow
  if (sliding) {
    ctx.fillStyle = 'rgba(210, 234, 250, 0.55)';
    ctx.fillRect(-26, 28, 8, 5);
    ctx.fillRect(18, 28, 8, 5);
  }
}

function drawHull(
  ctx: CanvasRenderingContext2D,
  tank: TankState,
  palette: TankPalette,
): void {
  const isHeavy =
    tank.enemyType === 'DEMOLITION' || tank.enemyType === 'ARMOR_PIERCING';
  const hullW = isHeavy ? 40 : 36;
  const hw = hullW * 0.5;

  // Outer hull beveled base
  const hullGrad = ctx.createLinearGradient(-hw, -25, hw, 25);
  hullGrad.addColorStop(0, palette.armorLight);
  hullGrad.addColorStop(0.42, palette.armorMid);
  hullGrad.addColorStop(1, palette.armorDark);

  ctx.fillStyle = hullGrad;
  traceRoundedRect(ctx, -hw, -25, hullW, 50, 4);
  ctx.fill();

  // Crisp hull perimeter armor seam
  ctx.strokeStyle = palette.trim;
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // Sloped upper glacis armor plate (front)
  const glacisGrad = ctx.createLinearGradient(0, -24, 0, -12);
  glacisGrad.addColorStop(0, palette.armorLight);
  glacisGrad.addColorStop(1, palette.armorMid);
  ctx.fillStyle = glacisGrad;
  ctx.beginPath();
  ctx.moveTo(-hw + 3, -23.5);
  ctx.lineTo(hw - 3, -23.5);
  ctx.lineTo(hw - 5, -13);
  ctx.lineTo(-hw + 5, -13);
  ctx.closePath();
  ctx.fill();

  // Central deck top highlight
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(-hw + 3, -22.5);
  ctx.lineTo(hw - 3, -22.5);
  ctx.stroke();

  // Armored rear engine louvers & exhaust deck
  ctx.fillStyle = palette.trim;
  traceRoundedRect(ctx, -13, 12, 26, 10, 2);
  ctx.fill();

  ctx.fillStyle = '#121519';
  for (let ly = 13.8; ly <= 19.8; ly += 2.8) {
    ctx.fillRect(-11, ly, 10, 1.5);
    ctx.fillRect(1, ly, 10, 1.5);
  }

  // Twin subtle exhaust pipes at rear skirt
  ctx.fillStyle = '#383e46';
  ctx.fillRect(-10, 23.5, 4, 3);
  ctx.fillRect(6, 23.5, 4, 3);

  // Front headlights (Players) or armored optical sensor slit (Enemies)
  if (tank.team === 'PLAYER') {
    for (const lx of [-13, 9]) {
      ctx.fillStyle = '#252a30';
      ctx.fillRect(lx, -24.5, 4.5, 3);
      ctx.fillStyle = palette.accent;
      ctx.fillRect(lx + 0.7, -24.2, 3.1, 1.8);
    }
  } else {
    ctx.fillStyle = '#1b1f24';
    ctx.fillRect(-9, -22.5, 18, 3.5);
    ctx.fillStyle = palette.accent;
    ctx.fillRect(-7, -21.7, 14, 1.8);
  }

  // Class-specific hull hardware
  if (tank.enemyType === 'FLAME') {
    // Twin pressurized napalm fuel canisters on rear deck
    for (const cx of [-13, 6]) {
      const cg = ctx.createLinearGradient(cx, 10, cx + 7, 10);
      cg.addColorStop(0, '#f28c38');
      cg.addColorStop(0.5, '#b83c24');
      cg.addColorStop(1, '#5e1a12');
      ctx.fillStyle = cg;
      traceRoundedRect(ctx, cx, 10, 7, 13, 3);
      ctx.fill();
      ctx.fillStyle = '#e2d8ce';
      ctx.fillRect(cx + 1, 13, 5, 1.5);
      ctx.fillRect(cx + 1, 18, 5, 1.5);
    }
  } else if (tank.enemyType === 'MINELAYER') {
    // Yellow/black industrial hazard stripe rear mine chute
    ctx.fillStyle = '#e3b838';
    ctx.fillRect(-14, 19, 28, 5);
    ctx.fillStyle = '#1d1f26';
    for (let sx = -12; sx <= 10; sx += 6) {
      ctx.beginPath();
      ctx.moveTo(sx, 19);
      ctx.lineTo(sx + 3, 19);
      ctx.lineTo(sx + 1, 24);
      ctx.lineTo(sx - 2, 24);
      ctx.closePath();
      ctx.fill();
    }
  }
}

function drawTurretAndBarrel(
  ctx: CanvasRenderingContext2D,
  tank: TankState,
  palette: TankPalette,
): void {
  const lvl =
    tank.team === 'PLAYER' ? Math.max(0, Math.min(3, tank.primaryLevel)) : 0;

  // Barrel drop shadow onto glacis
  ctx.fillStyle = 'rgba(0, 0, 0, 0.32)';
  ctx.fillRect(-2, -31, 6, 20);

  // Class-specific barrels with cylindrical metallic gradients & muzzle brakes
  if (tank.enemyType === 'RAPID') {
    // Twin rapid autocannons
    for (const bx of [-5.5, 2.5]) {
      const bg = ctx.createLinearGradient(bx, 0, bx + 3.2, 0);
      bg.addColorStop(0, palette.barrelDark);
      bg.addColorStop(0.45, palette.barrelLight);
      bg.addColorStop(1, palette.barrelDark);
      ctx.fillStyle = bg;
      ctx.fillRect(bx, -32, 3.2, 22);
      ctx.fillStyle = '#252930';
      ctx.fillRect(bx - 0.5, -33, 4.2, 3);
    }
  } else if (tank.enemyType === 'DEMOLITION') {
    // Wide heavy siege mortar barrel with amber band
    const bg = ctx.createLinearGradient(-6, 0, 6, 0);
    bg.addColorStop(0, '#2a3036');
    bg.addColorStop(0.4, palette.barrelLight);
    bg.addColorStop(1, '#252a30');
    ctx.fillStyle = bg;
    ctx.fillRect(-5.5, -30, 11, 20);
    ctx.fillStyle = '#d98c2b';
    ctx.fillRect(-5.8, -26, 11.6, 3.5);
    ctx.fillStyle = '#181c20';
    ctx.fillRect(-6.5, -32, 13, 3.5);
  } else if (tank.enemyType === 'ARMOR_PIERCING') {
    // Extra-long high-velocity AP rail cannon with bore evacuator
    const bg = ctx.createLinearGradient(-3, 0, 3, 0);
    bg.addColorStop(0, palette.barrelDark);
    bg.addColorStop(0.45, '#d6e6f5');
    bg.addColorStop(1, palette.barrelDark);
    ctx.fillStyle = bg;
    ctx.fillRect(-2.8, -36, 5.6, 27);
    // Bore evacuator & cyan rail collar
    ctx.fillStyle = '#38577a';
    ctx.fillRect(-4.5, -24, 9, 5);
    ctx.fillStyle = '#63c5f2';
    ctx.fillRect(-3.8, -31, 7.6, 2.2);
  } else if (tank.enemyType === 'FLAME') {
    // Heavy flame projector tube + igniter nozzle
    const bg = ctx.createLinearGradient(-4.5, 0, 4.5, 0);
    bg.addColorStop(0, '#2b2422');
    bg.addColorStop(0.45, '#b5a69e');
    bg.addColorStop(1, '#2b2422');
    ctx.fillStyle = bg;
    ctx.fillRect(-4.2, -31, 8.4, 21);
    ctx.fillStyle = '#f28c38';
    ctx.fillRect(-5.2, -33, 10.4, 4);
    ctx.fillStyle = '#3a2a24';
    ctx.fillRect(-3.2, -33.5, 6.4, 1.6);
  } else {
    // Main battle cannon (scales cleanly with player primaryLevel 0..3)
    const barrelLen = 28 + lvl * 2.2; // 28..34.6
    const bw = 6.2;
    const bg = ctx.createLinearGradient(-bw * 0.5, 0, bw * 0.5, 0);
    bg.addColorStop(0, palette.barrelDark);
    bg.addColorStop(0.38, palette.barrelLight);
    bg.addColorStop(0.62, '#ffffff');
    bg.addColorStop(1, palette.barrelDark);
    ctx.fillStyle = bg;
    ctx.fillRect(-bw * 0.5, -barrelLen, bw, barrelLen - 7);

    // Bore evacuator mid-barrel
    ctx.fillStyle = palette.turretDark;
    traceRoundedRect(ctx, -4.4, -barrelLen * 0.68, 8.8, 5.5, 1.5);
    ctx.fill();

    // Machined muzzle brake (grows more authoritative at Lv2 / Lv3)
    const brakeW = lvl >= 2 ? 10 : 8.4;
    const brakeH = lvl >= 2 ? 5.2 : 3.8;
    ctx.fillStyle = '#252a30';
    traceRoundedRect(ctx, -brakeW * 0.5, -barrelLen - 1.5, brakeW, brakeH, 1.2);
    ctx.fill();
    ctx.fillStyle = palette.barrelLight;
    ctx.fillRect(-brakeW * 0.5 + 1, -barrelLen - 0.5, brakeW - 2, 1.4);
    if (lvl >= 3) {
      ctx.fillStyle = palette.accent;
      ctx.fillRect(-3.6, -barrelLen + 5.5, 7.2, 1.6);
    }
  }

  // Turret shadow onto hull deck
  ctx.fillStyle = 'rgba(0, 0, 0, 0.36)';
  traceTurretPolygon(ctx, 2, 2.5, 15.5, 15);
  ctx.fill();

  // Sculpted polygonal beveled turret
  const tGrad = ctx.createLinearGradient(-14, -14, 14, 14);
  tGrad.addColorStop(0, palette.turretLight);
  tGrad.addColorStop(0.48, palette.turretMid);
  tGrad.addColorStop(1, palette.turretDark);
  ctx.fillStyle = tGrad;
  traceTurretPolygon(ctx, 0, 0, 15, 14.5);
  ctx.fill();

  ctx.strokeStyle = palette.trim;
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Turret upper bevel plate
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
  ctx.lineWidth = 1.1;
  traceTurretPolygon(ctx, -0.5, -0.5, 11.8, 11.2);
  ctx.stroke();

  // Commander circular cupola hatch
  ctx.fillStyle = palette.turretDark;
  ctx.beginPath();
  ctx.arc(0, 1.5, 6.2, 0, Math.PI * 2);
  ctx.fill();

  const hatchGrad = ctx.createRadialGradient(-1.5, 0, 0.8, 0, 1.5, 5.4);
  hatchGrad.addColorStop(0, palette.turretLight);
  hatchGrad.addColorStop(1, palette.turretDark);
  ctx.fillStyle = hatchGrad;
  ctx.beginPath();
  ctx.arc(0, 1.5, 5.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = palette.trim;
  ctx.lineWidth = 1;
  ctx.stroke();

  // Hatch hinge & tactical emblem chevron pips for player Lv 1..3
  ctx.fillStyle = palette.accent;
  ctx.fillRect(-2.4, 0.8, 4.8, 1.6);
  if (tank.team === 'PLAYER' && lvl > 0) {
    for (let i = 0; i < lvl; i++) {
      ctx.fillRect(-6 + i * 5, 9.2, 3.2, 1.8);
    }
  }
}

function traceTurretPolygon(
  ctx: CanvasRenderingContext2D,
  ox: number,
  oy: number,
  rx: number,
  ry: number,
): void {
  ctx.beginPath();
  ctx.moveTo(ox - rx * 0.56, oy - ry);
  ctx.lineTo(ox + rx * 0.56, oy - ry);
  ctx.lineTo(ox + rx, oy - ry * 0.35);
  ctx.lineTo(ox + rx * 0.9, oy + ry * 0.72);
  ctx.lineTo(ox + rx * 0.52, oy + ry);
  ctx.lineTo(ox - rx * 0.52, oy + ry);
  ctx.lineTo(ox - rx * 0.9, oy + ry * 0.72);
  ctx.lineTo(ox - rx, oy - ry * 0.35);
  ctx.closePath();
}

/** Equipment 1: Amphibious Gear — streamlined naval flotation pontoons on both flanks. */
function drawAmphibiousPontoons(ctx: CanvasRenderingContext2D): void {
  for (const side of [-1, 1]) {
    const px = side < 0 ? -34 : 26.5;
    const pw = 7.5;

    const pGrad = ctx.createLinearGradient(px, 0, px + pw, 0);
    pGrad.addColorStop(0, '#1d5478');
    pGrad.addColorStop(0.45, '#59b1db');
    pGrad.addColorStop(1, '#183d59');
    ctx.fillStyle = pGrad;

    // Streamlined tapered pontoon cylinder
    ctx.beginPath();
    ctx.moveTo(px + pw * 0.5, -28);
    ctx.lineTo(px + pw, -22);
    ctx.lineTo(px + pw, 22);
    ctx.lineTo(px + pw * 0.5, 27);
    ctx.lineTo(px, 22);
    ctx.lineTo(px, -22);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = '#10283b';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // Steel mounting straps
    ctx.fillStyle = '#c4cfd9';
    ctx.fillRect(px, -11, pw, 2.5);
    ctx.fillRect(px, 8.5, pw, 2.5);
  }
}

/** Equipment 2: Snow & Mine Treads — angled front V-plow / mine-safe bar on struts. */
function drawSnowMinePlow(ctx: CanvasRenderingContext2D): void {
  // Twin hydraulic mounting struts
  ctx.fillStyle = '#4e5863';
  ctx.fillRect(-15, -28, 3.5, 6);
  ctx.fillRect(11.5, -28, 3.5, 6);

  // Angled steel V-deflector plow blade
  const plowGrad = ctx.createLinearGradient(0, -33, 0, -26);
  plowGrad.addColorStop(0, '#d8e2eb');
  plowGrad.addColorStop(0.55, '#8694a3');
  plowGrad.addColorStop(1, '#3d4650');
  ctx.fillStyle = plowGrad;
  ctx.beginPath();
  ctx.moveTo(0, -33.5);
  ctx.lineTo(25, -29);
  ctx.lineTo(24, -25.5);
  ctx.lineTo(0, -29.5);
  ctx.lineTo(-24, -25.5);
  ctx.lineTo(-25, -29);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = '#1f252b';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  // Tactile ice-blue steel edge accent
  ctx.strokeStyle = '#a9d6f0';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(-23, -29);
  ctx.lineTo(0, -33);
  ctx.lineTo(23, -29);
  ctx.stroke();
}

/** Equipment 3: Frontal Armor — heavy sloped ERA reactive-armor shield on facing bow. */
function drawFrontalArmorPlate(ctx: CanvasRenderingContext2D): void {
  // Heavy sloped armored shield bar spanning the tank's front arc
  const plateGrad = ctx.createLinearGradient(0, -33, 0, -22);
  plateGrad.addColorStop(0, '#d9e2ec');
  plateGrad.addColorStop(0.35, '#8a96a3');
  plateGrad.addColorStop(1, '#38414b');

  ctx.fillStyle = plateGrad;
  ctx.beginPath();
  ctx.moveTo(-24, -31.5);
  ctx.lineTo(24, -31.5);
  ctx.lineTo(26, -24.5);
  ctx.lineTo(21, -22);
  ctx.lineTo(-21, -22);
  ctx.lineTo(-26, -24.5);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = '#1a2026';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Reactive armor ERA block dividers
  ctx.strokeStyle = '#2d353e';
  ctx.lineWidth = 1.3;
  for (const dx of [-12, 0, 12]) {
    ctx.beginPath();
    ctx.moveTo(dx, -31);
    ctx.lineTo(dx, -22.5);
    ctx.stroke();
  }

  // Brass-amber armored locking bolts
  ctx.fillStyle = '#e0b443';
  for (const bx of [-18, -6, 6, 18]) {
    ctx.beginPath();
    ctx.arc(bx, -26.8, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** Equipment 4: Camouflage Gear — organic woodland netting & foliage sprigs. */
function drawCamouflageNetting(ctx: CanvasRenderingContext2D): void {
  const patches: Array<[number, number, number, number, string]> = [
    [-15, -18, 11, 8, 'rgba(34, 68, 36, 0.88)'],
    [5, -17, 11, 9, 'rgba(54, 88, 42, 0.86)'],
    [-14, 5, 13, 10, 'rgba(66, 78, 38, 0.85)'],
    [4, 6, 12, 9, 'rgba(30, 60, 32, 0.88)'],
    [-7, -7, 9, 8, 'rgba(92, 74, 42, 0.78)'],
    [2, -5, 8, 8, 'rgba(42, 78, 38, 0.82)'],
  ];

  for (const [x, y, rx, ry, col] of patches) {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.ellipse(x + rx * 0.5, y + ry * 0.5, rx * 0.58, ry * 0.52, 0.3, 0, Math.PI * 2);
    ctx.fill();
  }

  // Fine dark tactical camouflage netting crisscross
  ctx.strokeStyle = 'rgba(20, 34, 18, 0.5)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(-14, -14);
  ctx.lineTo(14, 14);
  ctx.moveTo(14, -14);
  ctx.lineTo(-14, 14);
  ctx.stroke();

  // Sunlit olive leaf highlights
  ctx.fillStyle = 'rgba(136, 178, 92, 0.72)';
  ctx.beginPath();
  ctx.arc(-10, -14, 2.2, 0, Math.PI * 2);
  ctx.arc(11, -12, 2.1, 0, Math.PI * 2);
  ctx.arc(-9, 10, 2.3, 0, Math.PI * 2);
  ctx.arc(10, 9, 2.0, 0, Math.PI * 2);
  ctx.fill();
}

/** Clean luminous cyan energy shield ring showing 1..3 active shield layers. */
function drawShieldRing(
  ctx: CanvasRenderingContext2D,
  shield: number,
  maxShield: number,
  timeSec: number,
): void {
  const layers = Math.max(1, Math.min(3, shield));
  const cap = Math.max(layers, maxShield, 3);
  const pulse = 0.74 + 0.26 * Math.sin(timeSec * 5.8);
  const r = 35;
  const spin = timeSec * 1.25;

  ctx.save();

  // Soft translucent azure shield aura
  const aura = ctx.createRadialGradient(0, 0, r * 0.65, 0, 0, r + 5);
  aura.addColorStop(0, 'rgba(56, 189, 248, 0)');
  aura.addColorStop(0.78, `rgba(56, 189, 248, ${(0.12 + 0.05 * layers).toFixed(2)})`);
  aura.addColorStop(1, 'rgba(56, 189, 248, 0)');
  ctx.fillStyle = aura;
  ctx.beginPath();
  ctx.arc(0, 0, r + 5, 0, Math.PI * 2);
  ctx.fill();

  const span = (Math.PI * 2) / cap;
  const gap = 0.24;

  for (let i = 0; i < cap; i++) {
    const start = spin + i * span + gap * 0.5;
    const end = spin + (i + 1) * span - gap * 0.5;
    ctx.beginPath();
    ctx.arc(0, 0, r, start, end);
    if (i < layers) {
      ctx.strokeStyle = `rgba(110, 214, 255, ${pulse.toFixed(2)})`;
      ctx.lineWidth = 3.6;
      ctx.lineCap = 'round';
    } else {
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.16)';
      ctx.lineWidth = 1.6;
    }
    ctx.stroke();
  }

  ctx.restore();
}

/** Crisp rotating golden-white hexagonal energy field for spawn/helmet invulnerability. */
function drawInvulnerabilityHalo(
  ctx: CanvasRenderingContext2D,
  remainingSec: number,
  timeSec: number,
): void {
  const freq = remainingSec < 1.0 ? 20 : 10;
  const blink = Math.sin(timeSec * freq) >= 0;
  const r = 38;
  const rot = timeSec * 3.4;

  ctx.save();
  ctx.strokeStyle = blink ? 'rgba(255, 243, 176, 0.92)' : 'rgba(255, 255, 255, 0.72)';
  ctx.lineWidth = blink ? 3 : 2;
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = rot + (i * Math.PI) / 3;
    const px = Math.cos(a) * r;
    const py = Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.stroke();

  // Subtle corner nodes
  ctx.fillStyle = '#ffffff';
  for (let i = 0; i < 6; i++) {
    const a = rot + (i * Math.PI) / 3;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * r, Math.sin(a) * r, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/** Sleek aerodynamic military projectile rendering with glowing tracer streaks. */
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
      const tail = ctx.createLinearGradient(0, -4, 0, 8);
      tail.addColorStop(0, '#fffbeb');
      tail.addColorStop(0.5, '#f5c542');
      tail.addColorStop(1, 'rgba(245, 197, 66, 0)');
      ctx.fillStyle = tail;
      ctx.fillRect(-1.2, -4, 2.4, 12);
      break;
    }
    case 'AP_SHELL': {
      const tail = ctx.createLinearGradient(0, -7, 0, 10);
      tail.addColorStop(0, '#ffffff');
      tail.addColorStop(0.4, '#38bdf8');
      tail.addColorStop(1, 'rgba(14, 165, 233, 0)');
      ctx.fillStyle = tail;
      ctx.beginPath();
      ctx.moveTo(0, -7.5);
      ctx.lineTo(2.4, -1);
      ctx.lineTo(1.5, 10);
      ctx.lineTo(-1.5, 10);
      ctx.lineTo(-2.4, -1);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'HE_SHELL': {
      const glow = ctx.createRadialGradient(0, 0, 1, 0, 0, 7);
      glow.addColorStop(0, 'rgba(255, 190, 90, 0.8)');
      glow.addColorStop(1, 'rgba(239, 68, 68, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, 0, 7, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#dc2626';
      ctx.beginPath();
      ctx.moveTo(0, -6);
      ctx.lineTo(3.2, -1);
      ctx.lineTo(2.6, 5);
      ctx.lineTo(-2.6, 5);
      ctx.lineTo(-3.2, -1);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(0, -2.5, 1.5, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'FLAME_SHELL': {
      const flick = 0.85 + 0.25 * Math.sin(timeSec * 36);
      const grad = ctx.createRadialGradient(0, 0, 0.5, 0, 0, 6.5 * flick);
      grad.addColorStop(0, '#fffbeb');
      grad.addColorStop(0.4, '#f97316');
      grad.addColorStop(0.8, 'rgba(220, 38, 38, 0.65)');
      grad.addColorStop(1, 'rgba(220, 38, 38, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, 6.5 * flick, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'PRIMARY':
    default: {
      const isPlayer = proj.ownerTeam === 'PLAYER';
      // Glowing tracer tail
      const tail = ctx.createLinearGradient(0, -5, 0, 9);
      tail.addColorStop(0, isPlayer ? '#fff8d6' : '#ffd8d8');
      tail.addColorStop(0.35, isPlayer ? '#f0b940' : '#e04f4f');
      tail.addColorStop(1, isPlayer ? 'rgba(240, 185, 64, 0)' : 'rgba(224, 79, 79, 0)');
      ctx.fillStyle = tail;
      ctx.beginPath();
      ctx.moveTo(0, -5.5);
      ctx.lineTo(2.4, -1);
      ctx.lineTo(1.8, 9);
      ctx.lineTo(-1.8, 9);
      ctx.lineTo(-2.4, -1);
      ctx.closePath();
      ctx.fill();

      // Hot pointed shell tip
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.ellipse(0, -2.5, 1.4, 2.5, 0, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
  }

  ctx.restore();
}

export const EQUIPMENT_COLORS: Record<EquipmentType, string> = {
  AMPHIBIOUS: '#59b1db',
  SNOW_TREADS: '#cbd5e1',
  FRONTAL_ARMOR: '#e0b443',
  CAMOUFLAGE: '#568d49',
};
