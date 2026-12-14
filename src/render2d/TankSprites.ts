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
  outline: string;
  accent: string;
}

/** 1P: Bright Heroic Gold / Amber */
const PALETTE_1P: TankPalette = {
  armorLight: '#ffe078',
  armorMid: '#f5a623',
  armorDark: '#b86d0a',
  turretLight: '#ffea99',
  turretMid: '#f7b733',
  turretDark: '#c4780e',
  barrelLight: '#f5e1a4',
  barrelDark: '#7a5a1c',
  outline: '#2b2010',
  accent: '#fffbeb',
};

/** 2P: Bright Tactical Teal-Emerald */
const PALETTE_2P: TankPalette = {
  armorLight: '#6bf0be',
  armorMid: '#10b981',
  armorDark: '#0a7352',
  turretLight: '#96f7d2',
  turretMid: '#22c991',
  turretDark: '#0d805c',
  barrelLight: '#b5e8d6',
  barrelDark: '#1b5e47',
  outline: '#102a22',
  accent: '#ecfdf5',
};

/** Distinct crisp military daylight palettes for all 6 enemy classes */
const ENEMY_PALETTES: Record<EnemyType, TankPalette> = {
  STANDARD: {
    armorLight: '#c8d3de',
    armorMid: '#7d8c9c',
    armorDark: '#475461',
    turretLight: '#dbe4ed',
    turretMid: '#91a0b0',
    turretDark: '#52606e',
    barrelLight: '#dce5ee',
    barrelDark: '#475563',
    outline: '#1e262e',
    accent: '#ef4444',
  },
  RAPID: {
    armorLight: '#ffb56e',
    armorMid: '#f06a24',
    armorDark: '#a33b0c',
    turretLight: '#ffc891',
    turretMid: '#f57b33',
    turretDark: '#b34310',
    barrelLight: '#e8d0b8',
    barrelDark: '#693418',
    outline: '#331508',
    accent: '#fef08a',
  },
  FLAME: {
    armorLight: '#ff857a',
    armorMid: '#dc2626',
    armorDark: '#851414',
    turretLight: '#ffa099',
    turretMid: '#e83535',
    turretDark: '#991818',
    barrelLight: '#cfd6de',
    barrelDark: '#4e555e',
    outline: '#2e0b0b',
    accent: '#fde047',
  },
  DEMOLITION: {
    armorLight: '#b8cf7e',
    armorMid: '#6f8a3c',
    armorDark: '#3f521e',
    turretLight: '#c9de92',
    turretMid: '#7d9946',
    turretDark: '#4a6124',
    barrelLight: '#c8d2dc',
    barrelDark: '#47525c',
    outline: '#1e2910',
    accent: '#f59e0b',
  },
  ARMOR_PIERCING: {
    armorLight: '#85c2ff',
    armorMid: '#2563eb',
    armorDark: '#173e96',
    turretLight: '#a6d2ff',
    turretMid: '#3b76f5',
    turretDark: '#1d49ab',
    barrelLight: '#d9ecff',
    barrelDark: '#264d87',
    outline: '#0f224d',
    accent: '#7dd3fc',
  },
  MINELAYER: {
    armorLight: '#bda6ff',
    armorMid: '#6d48d6',
    armorDark: '#3e238c',
    turretLight: '#d0bfff',
    turretMid: '#7d59e3',
    turretDark: '#4b2ca3',
    barrelLight: '#dcd6eb',
    barrelDark: '#4c3e73',
    outline: '#1f1247',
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
 * High-detail 64x64-precision daylight military tank renderer with crisp dark outline
 * definition so every vehicle pops cleanly against sunlit meadow, snow, and river terrain.
 */
export function drawTank(
  ctx: CanvasRenderingContext2D,
  tank: TankState,
  timeSec: number,
): void {
  if (!tank.alive) return;

  const cx = tank.x + tank.width * 0.5;
  const cy = tank.y + tank.height * 0.5;
  const scale = tank.width / 64;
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

  // 1. Soft cool-tinted daylight Southeast ground shadow
  ctx.save();
  ctx.translate(4.2, 5.0);
  ctx.rotate(rot);
  const shW = tank.equipment === 'AMPHIBIOUS' ? 66 : 56;
  ctx.fillStyle = 'rgba(28, 44, 38, 0.28)';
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

    // Crisp dark armored track casing
    ctx.fillStyle = '#252c34';
    traceRoundedRect(ctx, tx, -27, trackW, 54, 3);
    ctx.fill();
    ctx.strokeStyle = '#151a20';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // Brushed steel track bed
    const bedGrad = ctx.createLinearGradient(tx, 0, tx + trackW, 0);
    bedGrad.addColorStop(0, '#5a6673');
    bedGrad.addColorStop(0.5, '#3e4752');
    bedGrad.addColorStop(1, '#262d34');
    ctx.fillStyle = bedGrad;
    ctx.fillRect(tx + 1.2, -25.5, trackW - 2.4, 51);

    // Road wheel hubs
    ctx.fillStyle = '#6c7a89';
    for (const wy of [-18, -6, 6, 18]) {
      ctx.fillRect(tx + 3.2, wy - 2, trackW - 6.4, 4);
    }

    // Animated steel track cleats
    const phase = ((treadFrame * 5.5) % 6 + 6) % 6;
    for (let y = -25 + phase; y < 25; y += 6) {
      ctx.fillStyle = hasSnowTreads ? '#e2eaf2' : '#7c8996';
      ctx.fillRect(tx + 0.8, y, trackW - 1.6, 2.2);
      ctx.fillStyle = '#1a2026';
      ctx.fillRect(tx + 0.8, y + 2.2, trackW - 1.6, 1.4);

      if (hasSnowTreads) {
        ctx.fillStyle = '#f8fafc';
        ctx.strokeStyle = '#1f2937';
        ctx.lineWidth = 0.8;
        const spikeX = side < 0 ? tx - 2.8 : tx + trackW;
        ctx.fillRect(spikeX, y, 2.8, 2.4);
        ctx.strokeRect(spikeX, y, 2.8, 2.4);
      }
    }

    // Armored track fenders
    ctx.fillStyle = '#3b4550';
    ctx.fillRect(tx - 0.5, -27.5, trackW + 1, 3.2);
    ctx.fillRect(tx - 0.5, 24.3, trackW + 1, 3.2);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
    ctx.fillRect(tx, -27, trackW, 1.2);
  }

  // Subtle ice-skid trails behind treads when sliding on snow
  if (sliding) {
    ctx.fillStyle = 'rgba(125, 185, 232, 0.55)';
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

  // Sunlit metallic beveled chassis
  const hullGrad = ctx.createLinearGradient(-hw, -25, hw, 25);
  hullGrad.addColorStop(0, palette.armorLight);
  hullGrad.addColorStop(0.42, palette.armorMid);
  hullGrad.addColorStop(1, palette.armorDark);

  ctx.fillStyle = hullGrad;
  traceRoundedRect(ctx, -hw, -25, hullW, 50, 4);
  ctx.fill();

  // Crisp dark daylight ink outline around hull
  ctx.strokeStyle = palette.outline;
  ctx.lineWidth = 2.0;
  ctx.stroke();

  // Sloped upper glacis armor plate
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

  // Sunlit front deck specular line
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(-hw + 3, -22.2);
  ctx.lineTo(hw - 3, -22.2);
  ctx.stroke();

  // Armored rear engine louvers
  ctx.fillStyle = palette.outline;
  traceRoundedRect(ctx, -13, 12, 26, 10, 2);
  ctx.fill();

  ctx.fillStyle = '#475569';
  for (let ly = 13.8; ly <= 19.8; ly += 2.8) {
    ctx.fillRect(-11, ly, 10, 1.5);
    ctx.fillRect(1, ly, 10, 1.5);
  }

  // Twin exhaust ports
  ctx.fillStyle = '#4b5563';
  ctx.fillRect(-10, 23.5, 4, 3);
  ctx.fillRect(6, 23.5, 4, 3);

  // Front headlights (Players) or optical sensor bar (Enemies)
  if (tank.team === 'PLAYER') {
    for (const lx of [-13, 9]) {
      ctx.fillStyle = palette.outline;
      ctx.fillRect(lx, -24.8, 4.6, 3.2);
      ctx.fillStyle = palette.accent;
      ctx.fillRect(lx + 0.8, -24.2, 3.0, 1.8);
    }
  } else {
    ctx.fillStyle = palette.outline;
    ctx.fillRect(-9.5, -22.8, 19, 4);
    ctx.fillStyle = palette.accent;
    ctx.fillRect(-7.5, -21.8, 15, 2.0);
  }

  // Class-specific rear fittings
  if (tank.enemyType === 'FLAME') {
    for (const cx of [-13, 6]) {
      const cg = ctx.createLinearGradient(cx, 10, cx + 7, 10);
      cg.addColorStop(0, '#fde047');
      cg.addColorStop(0.5, '#f97316');
      cg.addColorStop(1, '#9a3412');
      ctx.fillStyle = cg;
      traceRoundedRect(ctx, cx, 10, 7, 13, 3);
      ctx.fill();
      ctx.strokeStyle = '#2e0b0b';
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }
  } else if (tank.enemyType === 'MINELAYER') {
    ctx.fillStyle = '#facc15';
    ctx.fillRect(-14, 19, 28, 5);
    ctx.fillStyle = '#1f1247';
    for (let sx = -12; sx <= 10; sx += 6) {
      ctx.beginPath();
      ctx.moveTo(sx, 19);
      ctx.lineTo(sx + 3, 19);
      ctx.lineTo(sx + 1, 24);
      ctx.lineTo(sx - 2, 24);
      ctx.closePath();
      ctx.fill();
    }
    ctx.strokeStyle = '#1f1247';
    ctx.lineWidth = 1.2;
    ctx.strokeRect(-14, 19, 28, 5);
  }
}

function drawTurretAndBarrel(
  ctx: CanvasRenderingContext2D,
  tank: TankState,
  palette: TankPalette,
): void {
  const lvl =
    tank.team === 'PLAYER' ? Math.max(0, Math.min(3, tank.primaryLevel)) : 0;

  // Barrel cast shadow onto front hull
  ctx.fillStyle = 'rgba(20, 28, 26, 0.24)';
  ctx.fillRect(-1.5, -31, 6, 20);

  // Class-specific barrels with crisp dark outlines
  if (tank.enemyType === 'RAPID') {
    for (const bx of [-5.8, 2.4]) {
      const bg = ctx.createLinearGradient(bx, 0, bx + 3.4, 0);
      bg.addColorStop(0, palette.barrelDark);
      bg.addColorStop(0.45, '#ffffff');
      bg.addColorStop(1, palette.barrelDark);
      ctx.fillStyle = bg;
      ctx.fillRect(bx, -32, 3.4, 22);
      ctx.strokeStyle = palette.outline;
      ctx.lineWidth = 1.3;
      ctx.strokeRect(bx, -32, 3.4, 22);
      ctx.fillStyle = '#262c34';
      ctx.fillRect(bx - 0.6, -33.5, 4.6, 3);
    }
  } else if (tank.enemyType === 'DEMOLITION') {
    const bg = ctx.createLinearGradient(-6, 0, 6, 0);
    bg.addColorStop(0, '#47525c');
    bg.addColorStop(0.4, '#e2eaf0');
    bg.addColorStop(1, '#3b454f');
    ctx.fillStyle = bg;
    ctx.fillRect(-5.6, -30, 11.2, 20);
    ctx.strokeStyle = palette.outline;
    ctx.lineWidth = 1.6;
    ctx.strokeRect(-5.6, -30, 11.2, 20);
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(-5.8, -26, 11.6, 3.5);
    ctx.fillStyle = '#1e242a';
    ctx.fillRect(-6.8, -32.2, 13.6, 3.8);
  } else if (tank.enemyType === 'ARMOR_PIERCING') {
    const bg = ctx.createLinearGradient(-3, 0, 3, 0);
    bg.addColorStop(0, palette.barrelDark);
    bg.addColorStop(0.45, '#ffffff');
    bg.addColorStop(1, palette.barrelDark);
    ctx.fillStyle = bg;
    ctx.fillRect(-3.0, -36, 6.0, 27);
    ctx.strokeStyle = palette.outline;
    ctx.lineWidth = 1.4;
    ctx.strokeRect(-3.0, -36, 6.0, 27);
    ctx.fillStyle = '#2563eb';
    ctx.fillRect(-4.6, -24, 9.2, 5);
    ctx.fillStyle = '#7dd3fc';
    ctx.fillRect(-4.0, -31.5, 8.0, 2.4);
  } else if (tank.enemyType === 'FLAME') {
    const bg = ctx.createLinearGradient(-4.5, 0, 4.5, 0);
    bg.addColorStop(0, '#4b5563');
    bg.addColorStop(0.45, '#e5ebf2');
    bg.addColorStop(1, '#374151');
    ctx.fillStyle = bg;
    ctx.fillRect(-4.2, -31, 8.4, 21);
    ctx.strokeStyle = palette.outline;
    ctx.lineWidth = 1.4;
    ctx.strokeRect(-4.2, -31, 8.4, 21);
    ctx.fillStyle = '#f97316';
    ctx.fillRect(-5.4, -33.2, 10.8, 4.2);
    ctx.strokeRect(-5.4, -33.2, 10.8, 4.2);
  } else {
    const barrelLen = 28 + lvl * 2.2;
    const bw = 6.4;
    const bg = ctx.createLinearGradient(-bw * 0.5, 0, bw * 0.5, 0);
    bg.addColorStop(0, palette.barrelDark);
    bg.addColorStop(0.36, palette.barrelLight);
    bg.addColorStop(0.62, '#ffffff');
    bg.addColorStop(1, palette.barrelDark);
    ctx.fillStyle = bg;
    ctx.fillRect(-bw * 0.5, -barrelLen, bw, barrelLen - 7);
    ctx.strokeStyle = palette.outline;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(-bw * 0.5, -barrelLen, bw, barrelLen - 7);

    // Bore evacuator
    ctx.fillStyle = palette.turretDark;
    traceRoundedRect(ctx, -4.6, -barrelLen * 0.68, 9.2, 5.5, 1.5);
    ctx.fill();
    ctx.strokeStyle = palette.outline;
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // Machined muzzle brake
    const brakeW = lvl >= 2 ? 10.4 : 8.8;
    const brakeH = lvl >= 2 ? 5.2 : 4.0;
    ctx.fillStyle = '#2d3748';
    traceRoundedRect(ctx, -brakeW * 0.5, -barrelLen - 1.5, brakeW, brakeH, 1.2);
    ctx.fill();
    ctx.strokeStyle = palette.outline;
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.fillStyle = palette.barrelLight;
    ctx.fillRect(-brakeW * 0.5 + 1.2, -barrelLen - 0.4, brakeW - 2.4, 1.4);
    if (lvl >= 3) {
      ctx.fillStyle = palette.accent;
      ctx.fillRect(-3.6, -barrelLen + 5.5, 7.2, 1.8);
    }
  }

  // Soft turret shadow on deck
  ctx.fillStyle = 'rgba(20, 28, 26, 0.28)';
  traceTurretPolygon(ctx, 2, 2.5, 15.5, 15);
  ctx.fill();

  // Sculpted beveled polygonal turret
  const tGrad = ctx.createLinearGradient(-14, -14, 14, 14);
  tGrad.addColorStop(0, palette.turretLight);
  tGrad.addColorStop(0.48, palette.turretMid);
  tGrad.addColorStop(1, palette.turretDark);
  ctx.fillStyle = tGrad;
  traceTurretPolygon(ctx, 0, 0, 15, 14.5);
  ctx.fill();

  // Crisp dark daylight ink outline around turret
  ctx.strokeStyle = palette.outline;
  ctx.lineWidth = 2.0;
  ctx.stroke();

  // Upper turret sunlight bevel
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.48)';
  ctx.lineWidth = 1.3;
  traceTurretPolygon(ctx, -0.5, -0.5, 11.6, 11.0);
  ctx.stroke();

  // Commander cupola hatch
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
  ctx.strokeStyle = palette.outline;
  ctx.lineWidth = 1.3;
  ctx.stroke();

  // Hatch visor & player upgrade pips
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

/** Equipment 1: Amphibious Gear — streamlined bright ocean-blue flotation pontoons. */
function drawAmphibiousPontoons(ctx: CanvasRenderingContext2D): void {
  for (const side of [-1, 1]) {
    const px = side < 0 ? -34 : 26.5;
    const pw = 7.5;

    const pGrad = ctx.createLinearGradient(px, 0, px + pw, 0);
    pGrad.addColorStop(0, '#0369a1');
    pGrad.addColorStop(0.45, '#7dd3fc');
    pGrad.addColorStop(1, '#0c4a6e');
    ctx.fillStyle = pGrad;

    ctx.beginPath();
    ctx.moveTo(px + pw * 0.5, -28);
    ctx.lineTo(px + pw, -22);
    ctx.lineTo(px + pw, 22);
    ctx.lineTo(px + pw * 0.5, 27);
    ctx.lineTo(px, 22);
    ctx.lineTo(px, -22);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = '#0f2940';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    ctx.fillStyle = '#f1f5f9';
    ctx.fillRect(px, -11, pw, 2.5);
    ctx.fillRect(px, 8.5, pw, 2.5);
  }
}

/** Equipment 2: Snow & Mine Treads — angled bright silver V-plow / mine-safe bar. */
function drawSnowMinePlow(ctx: CanvasRenderingContext2D): void {
  ctx.fillStyle = '#475569';
  ctx.fillRect(-15, -28, 3.5, 6);
  ctx.fillRect(11.5, -28, 3.5, 6);

  const plowGrad = ctx.createLinearGradient(0, -33, 0, -26);
  plowGrad.addColorStop(0, '#ffffff');
  plowGrad.addColorStop(0.55, '#cbd5e1');
  plowGrad.addColorStop(1, '#64748b');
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

  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 1.6;
  ctx.stroke();
}

/** Equipment 3: Frontal Armor — heavy sloped silver-steel ERA shield on facing bow. */
function drawFrontalArmorPlate(ctx: CanvasRenderingContext2D): void {
  const plateGrad = ctx.createLinearGradient(0, -33, 0, -22);
  plateGrad.addColorStop(0, '#f8fafc');
  plateGrad.addColorStop(0.38, '#cbd5e1');
  plateGrad.addColorStop(1, '#64748b');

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

  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 1.8;
  ctx.stroke();

  ctx.strokeStyle = '#475569';
  ctx.lineWidth = 1.3;
  for (const dx of [-12, 0, 12]) {
    ctx.beginPath();
    ctx.moveTo(dx, -31);
    ctx.lineTo(dx, -22.5);
    ctx.stroke();
  }

  ctx.fillStyle = '#f59e0b';
  for (const bx of [-18, -6, 6, 18]) {
    ctx.beginPath();
    ctx.arc(bx, -26.8, 1.9, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** Equipment 4: Camouflage Gear — woodland green/olive camo netting & foliage sprigs. */
function drawCamouflageNetting(ctx: CanvasRenderingContext2D): void {
  const patches: Array<[number, number, number, number, string]> = [
    [-15, -18, 11, 8, 'rgba(34, 96, 46, 0.9)'],
    [5, -17, 11, 9, 'rgba(56, 124, 54, 0.88)'],
    [-14, 5, 13, 10, 'rgba(78, 114, 48, 0.88)'],
    [4, 6, 12, 9, 'rgba(30, 88, 42, 0.9)'],
    [-7, -7, 9, 8, 'rgba(116, 94, 52, 0.82)'],
    [2, -5, 8, 8, 'rgba(46, 108, 48, 0.85)'],
  ];

  for (const [x, y, rx, ry, col] of patches) {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.ellipse(x + rx * 0.5, y + ry * 0.5, rx * 0.58, ry * 0.52, 0.3, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.strokeStyle = 'rgba(20, 48, 24, 0.55)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(-14, -14);
  ctx.lineTo(14, 14);
  ctx.moveTo(14, -14);
  ctx.lineTo(-14, 14);
  ctx.stroke();

  ctx.fillStyle = 'rgba(166, 224, 116, 0.82)';
  ctx.beginPath();
  ctx.arc(-10, -14, 2.2, 0, Math.PI * 2);
  ctx.arc(11, -12, 2.1, 0, Math.PI * 2);
  ctx.arc(-9, 10, 2.3, 0, Math.PI * 2);
  ctx.arc(10, 9, 2.0, 0, Math.PI * 2);
  ctx.fill();
}

/** High-contrast daylight cyan energy shield ring showing 1..3 active shield layers. */
function drawShieldRing(
  ctx: CanvasRenderingContext2D,
  shield: number,
  maxShield: number,
  timeSec: number,
): void {
  const layers = Math.max(1, Math.min(3, shield));
  const cap = Math.max(layers, maxShield, 3);
  const pulse = 0.78 + 0.22 * Math.sin(timeSec * 5.8);
  const r = 35;
  const spin = timeSec * 1.25;

  ctx.save();
  const span = (Math.PI * 2) / cap;
  const gap = 0.24;

  for (let i = 0; i < cap; i++) {
    const start = spin + i * span + gap * 0.5;
    const end = spin + (i + 1) * span - gap * 0.5;

    if (i < layers) {
      // Crisp deep-sky under-stroke so cyan arcs remain vivid on bright snow
      ctx.beginPath();
      ctx.arc(0, 0, r, start, end);
      ctx.strokeStyle = 'rgba(3, 105, 161, 0.75)';
      ctx.lineWidth = 5.4;
      ctx.lineCap = 'round';
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(0, 0, r, start, end);
      ctx.strokeStyle = `rgba(125, 224, 255, ${pulse.toFixed(2)})`;
      ctx.lineWidth = 3.2;
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.arc(0, 0, r, start, end);
      ctx.strokeStyle = 'rgba(14, 116, 144, 0.22)';
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }
  }
  ctx.restore();
}

/** Daylight-crisp flashing golden-white hexagonal invulnerability halo. */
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
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = rot + (i * Math.PI) / 3;
    const px = Math.cos(a) * r;
    const py = Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();

  // Warm amber contrast backing so white-gold ring reads crisply over snow
  ctx.strokeStyle = 'rgba(180, 83, 9, 0.72)';
  ctx.lineWidth = blink ? 5.2 : 3.8;
  ctx.stroke();

  ctx.strokeStyle = blink ? '#fef08a' : '#ffffff';
  ctx.lineWidth = blink ? 2.8 : 1.8;
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  for (let i = 0; i < 6; i++) {
    const a = rot + (i * Math.PI) / 3;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * r, Math.sin(a) * r, 2.3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/** High-contrast daylight aerodynamic military projectile rendering. */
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
      ctx.fillStyle = 'rgba(146, 64, 14, 0.7)';
      ctx.fillRect(-1.8, -4.5, 3.6, 10.5);
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(-1.0, -4, 2.0, 9);
      break;
    }
    case 'AP_SHELL': {
      ctx.fillStyle = '#0c4a6e';
      ctx.beginPath();
      ctx.moveTo(0, -8.2);
      ctx.lineTo(3.2, -1);
      ctx.lineTo(2.2, 9);
      ctx.lineTo(-2.2, 9);
      ctx.lineTo(-3.2, -1);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#7dd3fc';
      ctx.beginPath();
      ctx.moveTo(0, -6.8);
      ctx.lineTo(1.8, -1);
      ctx.lineTo(1.1, 7.5);
      ctx.lineTo(-1.1, 7.5);
      ctx.lineTo(-1.8, -1);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'HE_SHELL': {
      ctx.fillStyle = '#7f1d1d';
      ctx.beginPath();
      ctx.moveTo(0, -6.8);
      ctx.lineTo(3.8, -1);
      ctx.lineTo(3.2, 5.5);
      ctx.lineTo(-3.2, 5.5);
      ctx.lineTo(-3.8, -1);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.moveTo(0, -5.5);
      ctx.lineTo(2.6, -1);
      ctx.lineTo(2.2, 4.2);
      ctx.lineTo(-2.2, 4.2);
      ctx.lineTo(-2.6, -1);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(0, -2.4, 1.5, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'FLAME_SHELL': {
      const flick = 0.86 + 0.24 * Math.sin(timeSec * 36);
      const grad = ctx.createRadialGradient(0, 0, 0.5, 0, 0, 6.5 * flick);
      grad.addColorStop(0, '#fffbeb');
      grad.addColorStop(0.42, '#f97316');
      grad.addColorStop(0.8, 'rgba(185, 28, 28, 0.85)');
      grad.addColorStop(1, 'rgba(185, 28, 28, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, 6.5 * flick, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'PRIMARY':
    default: {
      const isPlayer = proj.ownerTeam === 'PLAYER';
      // Crisp dark contrast outline shell casing so it pops even on bright white snow
      ctx.fillStyle = isPlayer ? '#78350f' : '#7f1d1d';
      ctx.beginPath();
      ctx.moveTo(0, -6.2);
      ctx.lineTo(3.2, -1);
      ctx.lineTo(2.4, 7.5);
      ctx.lineTo(-2.4, 7.5);
      ctx.lineTo(-3.2, -1);
      ctx.closePath();
      ctx.fill();

      // Luminous inner shell & tracer tail
      const tail = ctx.createLinearGradient(0, -5, 0, 7);
      tail.addColorStop(0, '#ffffff');
      tail.addColorStop(0.35, isPlayer ? '#fbbf24' : '#f87171');
      tail.addColorStop(1, isPlayer ? '#d97706' : '#dc2626');
      ctx.fillStyle = tail;
      ctx.beginPath();
      ctx.moveTo(0, -4.8);
      ctx.lineTo(2.0, -1);
      ctx.lineTo(1.4, 6);
      ctx.lineTo(-1.4, 6);
      ctx.lineTo(-2.0, -1);
      ctx.closePath();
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
  CAMOUFLAGE: '#15803d',
};
