import type {
  Direction,
  EnemyType,
  EquipmentType,
  ProjectileState,
  TankState,
} from '../core/types';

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

function traceHazardStripes(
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

  ctx.fillStyle = '#1e242b';
  for (let sx = x - h; sx < x + w + h; sx += stripeStep) {
    ctx.beginPath();
    ctx.moveTo(sx, y);
    ctx.lineTo(sx + stripeStep * 0.48, y);
    ctx.lineTo(sx + stripeStep * 0.48 - h * 0.55, y + h);
    ctx.lineTo(sx - h * 0.55, y + h);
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
    return { trackOuter: 29, trackW: 11, trackLen: 54, shadowW: 58, shadowH: 56 };
  }
  switch (tank.enemyType) {
    case 'RAPID':
      return { trackOuter: 22, trackW: 8.5, trackLen: 54, shadowW: 44, shadowH: 58 };
    case 'FLAME':
      return { trackOuter: 27, trackW: 10.5, trackLen: 50, shadowW: 54, shadowH: 52 };
    case 'DEMOLITION':
      return { trackOuter: 31.5, trackW: 13, trackLen: 54, shadowW: 63, shadowH: 56 };
    case 'ARMOR_PIERCING':
      return { trackOuter: 27, trackW: 10.5, trackLen: 54, shadowW: 54, shadowH: 56 };
    case 'MINELAYER':
      return { trackOuter: 28, trackW: 10, trackLen: 52, shadowW: 56, shadowH: 54 };
    case 'STANDARD':
    default:
      return { trackOuter: 25.5, trackW: 10, trackLen: 46, shadowW: 51, shadowH: 48 };
  }
}

/**
 * High-detail 64x64-precision daylight military vehicle renderer.
 * Features 7 radically distinct bespoke silhouettes:
 * - Player 1P/2P: Heroic Modern Main Battle Tank (MBT) with sloped composite armor,
 *   side skirts, diamond wedge turret, radio whip antenna, hero emblem, and Lv0..3 cannon.
 * - STANDARD: Classic boxy vintage medium tank with exposed tracks & square turret.
 * - RAPID: Narrow wedge-nosed high-speed striker with twin gatling barrels & rear turbos.
 * - FLAME: Industrial pyro tank with dual pressurized red/orange fuel cylinders,
 *   fuel hoses, rounded dome turret & wide meshed nozzle with animated pilot flame.
 * - DEMOLITION: Extra-wide brutalist heavy siege mortar tank with front dozer blade,
 *   hazard-chevron hex turret & massive stubby large-bore mortar barrel.
 * - ARMOR_PIERCING: Turretless angular casemate tank destroyer with extra-long finned
 *   high-velocity rail barrel & cyan muzzle glint.
 * - MINELAYER: Wide flatbed combat engineer with yellow-black hazard stripes, offset
 *   forward cupola, and exposed rear mine bay holding stacked disk mines.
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
  const rot = directionToAngle(tank.direction);
  const metrics = getChassisMetrics(tank);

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

  // 1. Soft cool-tinted daylight Southeast ground shadow matching vehicle footprint
  ctx.save();
  ctx.translate(4.2, 5.0);
  ctx.rotate(rot);
  const shW =
    tank.equipment === 'AMPHIBIOUS' ? metrics.shadowW + 12 : metrics.shadowW;
  ctx.fillStyle = 'rgba(28, 44, 38, 0.28)';
  traceRoundedRect(ctx, -shW * 0.5, -metrics.shadowH * 0.5, shW, metrics.shadowH, 6);
  ctx.fill();
  ctx.restore();

  // 2. Oriented bespoke vehicle + equipment attachments
  ctx.save();
  ctx.rotate(rot);

  if (tank.equipment === 'AMPHIBIOUS') {
    drawAmphibiousPontoons(ctx, metrics.trackOuter);
  }

  // Animated treads tailored to each vehicle's width & length
  drawTreads(
    ctx,
    tank.treadFrame,
    metrics,
    tank.equipment === 'SNOW_TREADS',
    tank.sliding,
    tank.team === 'PLAYER',
  );

  // Bespoke hull, turret, weapon barrel & iconic mechanical props
  if (tank.team === 'PLAYER') {
    drawPlayerMBT(ctx, tank);
  } else {
    drawEnemyVehicle(ctx, tank, timeSec);
  }

  // Equipment overlays mounted cleanly on top / front of any silhouette
  if (tank.equipment === 'CAMOUFLAGE') {
    drawCamouflageNetting(ctx);
  }
  if (tank.equipment === 'SNOW_TREADS') {
    drawSnowMinePlow(ctx, metrics.trackOuter);
  }
  if (tank.equipment === 'FRONTAL_ARMOR') {
    drawFrontalArmorPlate(ctx, metrics.trackOuter);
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
  metrics: ChassisMetrics,
  hasSnowTreads: boolean,
  sliding: boolean,
  hasSideSkirts: boolean,
): void {
  const { trackOuter, trackW, trackLen } = metrics;
  const halfLen = trackLen * 0.5;

  for (const side of [-1, 1]) {
    const tx = side < 0 ? -trackOuter : trackOuter - trackW;

    // Armored track casing
    ctx.fillStyle = '#252c34';
    traceRoundedRect(ctx, tx, -halfLen, trackW, trackLen, 3);
    ctx.fill();
    ctx.strokeStyle = '#151a20';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // Metallic track bed
    const bedGrad = ctx.createLinearGradient(tx, 0, tx + trackW, 0);
    bedGrad.addColorStop(0, '#5a6673');
    bedGrad.addColorStop(0.5, '#3e4752');
    bedGrad.addColorStop(1, '#262d34');
    ctx.fillStyle = bedGrad;
    ctx.fillRect(tx + 1.2, -halfLen + 1.5, trackW - 2.4, trackLen - 3);

    // Animated track cleats
    const phase = ((treadFrame * 5.5) % 6 + 6) % 6;
    for (let y = -halfLen + 2 + phase; y < halfLen - 2; y += 6) {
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

    // Track end mudguards (unless player MBT draws full composite side skirts)
    if (!hasSideSkirts) {
      ctx.fillStyle = '#3b4550';
      ctx.fillRect(tx - 0.5, -halfLen - 0.5, trackW + 1, 3.0);
      ctx.fillRect(tx - 0.5, halfLen - 2.5, trackW + 1, 3.0);
    }
  }

  // Ice-skid trails behind treads when sliding on snow
  if (sliding) {
    ctx.fillStyle = 'rgba(125, 185, 232, 0.58)';
    ctx.fillRect(-trackOuter + 1, halfLen + 1, trackW - 2, 5);
    ctx.fillRect(trackOuter - trackW + 1, halfLen + 1, trackW - 2, 5);
  }
}

/* ============================================================================
 * 1. PLAYER TANKS (1P & 2P) — HEROIC MODERN MAIN BATTLE TANK (MBT)
 * ============================================================================ */
function drawPlayerMBT(ctx: CanvasRenderingContext2D, tank: TankState): void {
  const isP2 = tank.playerId === 2;
  const lvl = Math.max(0, Math.min(3, tank.primaryLevel));

  const armorLight = isP2 ? '#6ee7b7' : '#ffe078';
  const armorMid = isP2 ? '#10b981' : '#f5a623';
  const armorDark = isP2 ? '#0a7352' : '#b86d0a';
  const turretLight = isP2 ? '#a7f3d0' : '#ffefad';
  const turretMid = isP2 ? '#1ec990' : '#f7b733';
  const turretDark = isP2 ? '#0c7f5b' : '#c2740c';
  const outline = isP2 ? '#0e2920' : '#2b1e0e';
  const skirtCol = isP2 ? '#0f8c64' : '#d68915';

  // 1. Armored Composite Side Skirts covering mid-section of treads (iconic MBT look!)
  for (const side of [-1, 1]) {
    const sx = side < 0 ? -29.5 : 21.5;
    ctx.fillStyle = skirtCol;
    traceRoundedRect(ctx, sx, -19, 8, 38, 2);
    ctx.fill();
    ctx.strokeStyle = outline;
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // Reactive skirt armor panel seams
    ctx.strokeStyle = 'rgba(255,255,255,0.42)';
    ctx.lineWidth = 1.1;
    for (const sy of [-10, 0, 10]) {
      ctx.beginPath();
      ctx.moveTo(sx + 1, sy);
      ctx.lineTo(sx + 7, sy);
      ctx.stroke();
    }
  }

  // 2. Broad Commanding Sloped Composite-Armor MBT Hull
  const hullGrad = ctx.createLinearGradient(-22, -26, 22, 26);
  hullGrad.addColorStop(0, armorLight);
  hullGrad.addColorStop(0.45, armorMid);
  hullGrad.addColorStop(1, armorDark);
  ctx.fillStyle = hullGrad;

  ctx.beginPath();
  ctx.moveTo(-16, -27); // Sloped tapered composite bow
  ctx.lineTo(16, -27);
  ctx.lineTo(22, -20);
  ctx.lineTo(22, 23);
  ctx.lineTo(18, 26);
  ctx.lineTo(-18, 26);
  ctx.lineTo(-22, 23);
  ctx.lineTo(-22, -20);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = outline;
  ctx.lineWidth = 2.0;
  ctx.stroke();

  // Sloped front glacis highlight plane
  ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
  ctx.beginPath();
  ctx.moveTo(-14, -25.5);
  ctx.lineTo(14, -25.5);
  ctx.lineTo(18, -17);
  ctx.lineTo(-18, -17);
  ctx.closePath();
  ctx.fill();

  // Twin bright LED hero headlights
  for (const lx of [-15, 10.5]) {
    ctx.fillStyle = outline;
    ctx.fillRect(lx, -25.5, 4.8, 3.0);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(lx + 0.8, -24.9, 3.2, 1.8);
  }

  // Twin Rear Turbine Exhaust Vents
  for (const vx of [-14, 3]) {
    ctx.fillStyle = '#1e242b';
    traceRoundedRect(ctx, vx, 14, 11, 9.5, 2);
    ctx.fill();
    ctx.strokeStyle = outline;
    ctx.lineWidth = 1.1;
    ctx.stroke();
    ctx.fillStyle = '#64748b';
    for (let ly = 15.8; ly <= 21; ly += 2.6) {
      ctx.fillRect(vx + 1.5, ly, 8, 1.3);
    }
  }

  // 3. Heavy Main MBT Cannon (visually upgrades at Lv0 -> Lv1 -> Lv2 -> Lv3)
  const barrelLen = 30 + lvl * 2.3; // 30..36.9
  // Barrel shadow on glacis
  ctx.fillStyle = 'rgba(20, 28, 26, 0.22)';
  ctx.fillRect(-1.5, -barrelLen + 2, 6, barrelLen - 10);

  if (lvl >= 3) {
    // Lv3: Twin-linked super-reinforced hero rail cannon!
    for (const bx of [-4.6, 1.2]) {
      const bg = ctx.createLinearGradient(bx, 0, bx + 3.4, 0);
      bg.addColorStop(0, armorDark);
      bg.addColorStop(0.45, '#ffffff');
      bg.addColorStop(1, armorDark);
      ctx.fillStyle = bg;
      ctx.fillRect(bx, -barrelLen, 3.4, barrelLen - 8);
      ctx.strokeStyle = outline;
      ctx.lineWidth = 1.3;
      ctx.strokeRect(bx, -barrelLen, 3.4, barrelLen - 8);
    }
    // Wide heavy dual-port muzzle brake & fume extractor shroud
    ctx.fillStyle = '#252f3a';
    traceRoundedRect(ctx, -6.4, -barrelLen - 1.5, 12.8, 5.4, 1.4);
    ctx.fill();
    ctx.strokeStyle = outline;
    ctx.lineWidth = 1.3;
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(-5, -barrelLen - 0.3, 10, 1.5);

    ctx.fillStyle = turretDark;
    traceRoundedRect(ctx, -6, -barrelLen * 0.62, 12, 6, 1.6);
    ctx.fill();
    ctx.strokeStyle = outline;
    ctx.lineWidth = 1.2;
    ctx.stroke();
  } else {
    // Lv0..Lv2: Commanding single heavy MBT barrel with fume extractor & muzzle brake
    const bw = lvl >= 2 ? 6.8 : 6.0;
    const bg = ctx.createLinearGradient(-bw * 0.5, 0, bw * 0.5, 0);
    bg.addColorStop(0, armorDark);
    bg.addColorStop(0.38, turretLight);
    bg.addColorStop(0.62, '#ffffff');
    bg.addColorStop(1, armorDark);
    ctx.fillStyle = bg;
    ctx.fillRect(-bw * 0.5, -barrelLen, bw, barrelLen - 8);
    ctx.strokeStyle = outline;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(-bw * 0.5, -barrelLen, bw, barrelLen - 8);

    // Mid-barrel fume extractor
    ctx.fillStyle = turretDark;
    traceRoundedRect(ctx, -5, -barrelLen * 0.64, 10, 5.8, 1.6);
    ctx.fill();
    ctx.strokeStyle = outline;
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // Lv2 adds twin recoil stabilizer rails along barrel base
    if (lvl >= 2) {
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(-5.4, -22, 2.0, 10);
      ctx.fillRect(3.4, -22, 2.0, 10);
    }

    // Machined muzzle brake
    const brakeW = lvl >= 2 ? 11.2 : 9.2;
    ctx.fillStyle = '#252f3a';
    traceRoundedRect(ctx, -brakeW * 0.5, -barrelLen - 1.4, brakeW, 4.8, 1.2);
    ctx.fill();
    ctx.strokeStyle = outline;
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(-brakeW * 0.5 + 1.2, -barrelLen - 0.2, brakeW - 2.4, 1.4);
  }

  // 4. Sculpted Futuristic Beveled Diamond/Arrowhead MBT Turret
  ctx.fillStyle = 'rgba(20, 28, 26, 0.26)';
  tracePlayerMBTTurret(ctx, 2, 2.5);
  ctx.fill();

  const tGrad = ctx.createLinearGradient(-16, -16, 16, 16);
  tGrad.addColorStop(0, turretLight);
  tGrad.addColorStop(0.46, turretMid);
  tGrad.addColorStop(1, turretDark);
  ctx.fillStyle = tGrad;
  tracePlayerMBTTurret(ctx, 0, 0);
  ctx.fill();
  ctx.strokeStyle = outline;
  ctx.lineWidth = 2.0;
  ctx.stroke();

  // Sharp arrowhead front turret bevel highlight
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.58)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(-11, -3);
  ctx.lineTo(-4.5, -14);
  ctx.lineTo(4.5, -14);
  ctx.lineTo(11, -3);
  ctx.stroke();

  // Rear turret bustle storage rack
  ctx.fillStyle = '#2d3748';
  ctx.fillRect(-9, 10, 18, 4);
  ctx.strokeStyle = outline;
  ctx.lineWidth = 1.1;
  ctx.strokeRect(-9, 10, 18, 4);

  // Commander cupola ring (slightly offset right)
  ctx.fillStyle = turretDark;
  ctx.beginPath();
  ctx.arc(5.5, 2.5, 4.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = outline;
  ctx.lineWidth = 1.2;
  ctx.stroke();

  // 5. Distinct Heroic Insignia (1P = Crisp White 5-Point Star, 2P = Crisp Twin-Wing Chevron)
  if (!isP2) {
    drawFivePointStar(ctx, -1.5, -1, 5.8, 2.6, '#ffffff', outline);
  } else {
    drawTwinWingEmblem(ctx, -1.5, -1, '#ffffff', outline);
  }

  // 6. Sleek Elongated Radio Whip Antenna from turret rear-left
  ctx.strokeStyle = outline;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-10, 11);
  ctx.lineTo(-14.5, 28);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(-14.5, 28, 1.8, 0, Math.PI * 2);
  ctx.fill();
}

function tracePlayerMBTTurret(
  ctx: CanvasRenderingContext2D,
  ox: number,
  oy: number,
): void {
  ctx.beginPath();
  ctx.moveTo(ox - 5.5, oy - 16.5);
  ctx.lineTo(ox + 5.5, oy - 16.5);
  ctx.lineTo(ox + 15.5, oy - 4);
  ctx.lineTo(ox + 13.5, oy + 9.5);
  ctx.lineTo(ox + 9.5, oy + 14.5);
  ctx.lineTo(ox - 9.5, oy + 14.5);
  ctx.lineTo(ox - 13.5, oy + 9.5);
  ctx.lineTo(ox - 15.5, oy - 4);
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
  ctx.lineWidth = 1.0;
  ctx.stroke();
}

function drawTwinWingEmblem(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  fill: string,
  stroke: string,
): void {
  ctx.fillStyle = fill;
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 1.0;
  ctx.beginPath();
  ctx.moveTo(cx, cy - 5.2);
  ctx.lineTo(cx + 6.5, cy + 1.5);
  ctx.lineTo(cx + 3.6, cy + 3.4);
  ctx.lineTo(cx, cy - 0.5);
  ctx.lineTo(cx - 3.6, cy + 3.4);
  ctx.lineTo(cx - 6.5, cy + 1.5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
}

/* ============================================================================
 * 2. SIX BESPOKE ENEMY TANK CLASSES (Radically Different Silhouettes!)
 * ============================================================================ */
function drawEnemyVehicle(
  ctx: CanvasRenderingContext2D,
  tank: TankState,
  timeSec: number,
): void {
  switch (tank.enemyType) {
    case 'RAPID':
      drawRapidEnemy(ctx);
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
      drawMinelayerEnemy(ctx);
      break;
    case 'STANDARD':
    default:
      drawStandardEnemy(ctx);
      break;
  }
}

/**
 * ENEMY 1: STANDARD — Classic boxy vintage medium tank.
 * Compact square turret, simple straight cylindrical barrel, exposed traditional tracks.
 */
function drawStandardEnemy(ctx: CanvasRenderingContext2D): void {
  const outline = '#1e262e';

  // Simple flat boxy rectangular vintage hull (leaves tracks clearly exposed)
  const hullGrad = ctx.createLinearGradient(-16, -21, 16, 21);
  hullGrad.addColorStop(0, '#ced8e2');
  hullGrad.addColorStop(0.5, '#8695a4');
  hullGrad.addColorStop(1, '#505d6b');
  ctx.fillStyle = hullGrad;
  ctx.fillRect(-16, -21, 32, 42);
  ctx.strokeStyle = outline;
  ctx.lineWidth = 2.0;
  ctx.strokeRect(-16, -21, 32, 42);

  // Simple riveted bow bar & crimson driver slit
  ctx.fillStyle = '#475569';
  ctx.fillRect(-13, -18, 26, 4);
  ctx.fillStyle = '#ef4444';
  ctx.fillRect(-5, -17, 10, 2);

  // Single simple rear engine grate
  ctx.fillStyle = '#2c3540';
  ctx.fillRect(-10, 11, 20, 7);
  ctx.fillStyle = '#64748b';
  ctx.fillRect(-8, 12.5, 16, 1.5);
  ctx.fillRect(-8, 15.2, 16, 1.5);

  // Simple straight cylindrical vintage cannon (unadorned tube)
  const bGrad = ctx.createLinearGradient(-2.6, 0, 2.6, 0);
  bGrad.addColorStop(0, '#475569');
  bGrad.addColorStop(0.5, '#eef3f8');
  bGrad.addColorStop(1, '#475569');
  ctx.fillStyle = bGrad;
  ctx.fillRect(-2.6, -29, 5.2, 20);
  ctx.strokeStyle = outline;
  ctx.lineWidth = 1.5;
  ctx.strokeRect(-2.6, -29, 5.2, 20);

  // Compact square boxy vintage turret
  ctx.fillStyle = 'rgba(20, 28, 26, 0.25)';
  ctx.fillRect(-10, -8, 23, 21);

  const tGrad = ctx.createLinearGradient(-11, -10, 11, 10);
  tGrad.addColorStop(0, '#e2eaf2');
  tGrad.addColorStop(0.5, '#96a5b5');
  tGrad.addColorStop(1, '#5a6878');
  ctx.fillStyle = tGrad;
  traceRoundedRect(ctx, -11, -10, 22, 20, 2);
  ctx.fill();
  ctx.strokeStyle = outline;
  ctx.lineWidth = 2.0;
  ctx.stroke();

  // Simple round top hatch
  ctx.fillStyle = '#64748b';
  ctx.beginPath();
  ctx.arc(0, 1, 5.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = outline;
  ctx.lineWidth = 1.3;
  ctx.stroke();
}

/**
 * ENEMY 2: RAPID (Fast Striker / Scout) — Sleek narrow wedge-nosed assault vehicle.
 * Pointed racing wedge hull, dual rear turbo exhausts, bright crimson-orange racing
 * stripes, forward low-profile turret, and twin parallel autocannon barrels.
 */
function drawRapidEnemy(ctx: CanvasRenderingContext2D): void {
  const outline = '#331407';

  // Dual rear turbo exhaust thrusters extending past tail
  for (const tx of [-9.5, 3.5]) {
    ctx.fillStyle = '#2d3748';
    ctx.fillRect(tx, 21, 6, 7);
    ctx.strokeStyle = outline;
    ctx.lineWidth = 1.4;
    ctx.strokeRect(tx, 21, 6, 7);
    // Warm exhaust nozzle glow
    ctx.fillStyle = '#fb923c';
    ctx.fillRect(tx + 1.2, 25.5, 3.6, 2.2);
  }

  // Narrow, sleek, pointed racing-wedge assault hull
  const hullGrad = ctx.createLinearGradient(-15, -28, 15, 24);
  hullGrad.addColorStop(0, '#ffbd73');
  hullGrad.addColorStop(0.45, '#f06a24');
  hullGrad.addColorStop(1, '#a8380b');
  ctx.fillStyle = hullGrad;
  ctx.beginPath();
  ctx.moveTo(0, -29); // Sharp aerodynamic pointed wedge nose!
  ctx.lineTo(13, -15);
  ctx.lineTo(15, 18);
  ctx.lineTo(11, 24);
  ctx.lineTo(-11, 24);
  ctx.lineTo(-15, 18);
  ctx.lineTo(-13, -15);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = outline;
  ctx.lineWidth = 2.0;
  ctx.stroke();

  // Bold white/cream racing stripes sweeping from nose to tail
  ctx.fillStyle = '#fff7ed';
  ctx.fillRect(-3.8, -21, 2.4, 42);
  ctx.fillRect(1.4, -21, 2.4, 42);

  // Twin parallel rapid gatling / autocannon barrels extending far forward
  for (const bx of [-6.8, 3.6]) {
    const bg = ctx.createLinearGradient(bx, 0, bx + 3.2, 0);
    bg.addColorStop(0, '#475569');
    bg.addColorStop(0.5, '#f8fafc');
    bg.addColorStop(1, '#334155');
    ctx.fillStyle = bg;
    ctx.fillRect(bx, -35, 3.2, 24);
    ctx.strokeStyle = outline;
    ctx.lineWidth = 1.3;
    ctx.strokeRect(bx, -35, 3.2, 24);

    // Perforated cooling collar & flash hider
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(bx - 0.5, -36, 4.2, 3.2);
    ctx.fillRect(bx - 0.3, -24, 3.8, 2.5);
  }

  // Forward-mounted compact low-profile wedge turret
  const tGrad = ctx.createLinearGradient(-10, -14, 10, 6);
  tGrad.addColorStop(0, '#ffd499');
  tGrad.addColorStop(0.5, '#f57b33');
  tGrad.addColorStop(1, '#b83e0e');
  ctx.fillStyle = tGrad;
  ctx.beginPath();
  ctx.moveTo(-6, -13);
  ctx.lineTo(6, -13);
  ctx.lineTo(10.5, -2);
  ctx.lineTo(8, 7);
  ctx.lineTo(-8, 7);
  ctx.lineTo(-10.5, -2);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = outline;
  ctx.lineWidth = 1.9;
  ctx.stroke();

  // Sleek glowing yellow scout visor
  ctx.fillStyle = '#fef08a';
  ctx.fillRect(-5, -10, 10, 2.6);
}

/**
 * ENEMY 3: FLAME (Pyro / Incendiary Tank) — Industrial chemical-warfare flamethrower tank.
 * Two bold pressurized red/orange cylindrical fuel tanks strapped visibly to sides/rear
 * with fuel hoses, chunky rounded hazard dome turret with flame emblem, and wide slotted
 * flamethrower nozzle with flickering pilot-flame tip.
 */
function drawFlameEnemy(ctx: CanvasRenderingContext2D, timeSec: number): void {
  const outline = '#2b0a0a';

  // Sturdy industrial dark-crimson & charcoal hull
  const hullGrad = ctx.createLinearGradient(-18, -22, 18, 22);
  hullGrad.addColorStop(0, '#c2574f');
  hullGrad.addColorStop(0.5, '#8c2d27');
  hullGrad.addColorStop(1, '#4d1916');
  ctx.fillStyle = hullGrad;
  traceRoundedRect(ctx, -18, -22, 36, 44, 5);
  ctx.fill();
  ctx.strokeStyle = outline;
  ctx.lineWidth = 2.0;
  ctx.stroke();

  // TWO BOLD PRESSURIZED RED/ORANGE CYLINDRICAL FUEL TANKS strapped to rear/sides!
  for (const side of [-1, 1]) {
    const fx = side < 0 ? -24.5 : 13.5;
    const fw = 11;
    const fg = ctx.createLinearGradient(fx, 0, fx + fw, 0);
    fg.addColorStop(0, '#b91c1c');
    fg.addColorStop(0.38, '#fb923c');
    fg.addColorStop(0.65, '#fde047');
    fg.addColorStop(1, '#991b1b');
    ctx.fillStyle = fg;
    traceRoundedRect(ctx, fx, 0, fw, 23, 5);
    ctx.fill();
    ctx.strokeStyle = outline;
    ctx.lineWidth = 1.7;
    ctx.stroke();

    // Metal mounting bands & hazard pressure stripe
    ctx.fillStyle = '#334155';
    ctx.fillRect(fx, 6, fw, 2.4);
    ctx.fillRect(fx, 15.5, fw, 2.4);

    // Curved flexible black/brass fuel hose feeding from cylinder into turret
    ctx.strokeStyle = '#1f242b';
    ctx.lineWidth = 3.0;
    ctx.beginPath();
    ctx.moveTo(fx + fw * 0.5, 2);
    ctx.quadraticCurveTo(side * 16, -5, side * 9, -4);
    ctx.stroke();
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 1.1;
    ctx.stroke();
  }

  // Short wide slotted/meshed flamethrower projector nozzle
  const nGrad = ctx.createLinearGradient(-6.5, 0, 6.5, 0);
  nGrad.addColorStop(0, '#374151');
  nGrad.addColorStop(0.5, '#e5ebf2');
  nGrad.addColorStop(1, '#374151');
  ctx.fillStyle = nGrad;
  traceRoundedRect(ctx, -6.2, -30, 12.4, 20, 2);
  ctx.fill();
  ctx.strokeStyle = outline;
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // Slotted cooling mesh grill along nozzle
  ctx.fillStyle = '#1f2937';
  for (const ny of [-26, -22.5, -19, -15.5]) {
    ctx.fillRect(-4.2, ny, 8.4, 1.8);
  }
  // Wide brass igniter shroud
  ctx.fillStyle = '#f97316';
  ctx.fillRect(-7.2, -31.5, 14.4, 3.6);
  ctx.strokeStyle = outline;
  ctx.lineWidth = 1.3;
  ctx.strokeRect(-7.2, -31.5, 14.4, 3.6);

  // Subtle live animated pilot-flame tip at nozzle mouth!
  const flick = 0.8 + 0.35 * Math.sin(timeSec * 24);
  ctx.fillStyle = '#f97316';
  ctx.beginPath();
  ctx.ellipse(0, -33.5 - flick * 1.4, 2.8 * flick, 3.6 * flick, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fef08a';
  ctx.beginPath();
  ctx.ellipse(0, -33.0, 1.5, 2.0 * flick, 0, 0, Math.PI * 2);
  ctx.fill();

  // Chunky rounded hazard dome turret (distinct circular silhouette!)
  ctx.fillStyle = 'rgba(20, 28, 26, 0.28)';
  ctx.beginPath();
  ctx.arc(2, -0.5, 13.5, 0, Math.PI * 2);
  ctx.fill();

  const domeGrad = ctx.createRadialGradient(-4, -6, 2, 0, -2, 14);
  domeGrad.addColorStop(0, '#ff8f85');
  domeGrad.addColorStop(0.55, '#dc2626');
  domeGrad.addColorStop(1, '#7f1d1d');
  ctx.fillStyle = domeGrad;
  ctx.beginPath();
  ctx.arc(0, -2.5, 13.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = outline;
  ctx.lineWidth = 2.0;
  ctx.stroke();

  // Crisp yellow-orange flame emblem on turret roof
  ctx.fillStyle = '#fde047';
  ctx.beginPath();
  ctx.moveTo(0, -9.5);
  ctx.quadraticCurveTo(6, -3, 3.5, 2.5);
  ctx.quadraticCurveTo(0, 5, -3.5, 2.5);
  ctx.quadraticCurveTo(-6, -3, 0, -9.5);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = outline;
  ctx.lineWidth = 1.0;
  ctx.stroke();
}

/**
 * ENEMY 4: DEMOLITION (Heavy Siege / Blast Tank) — Extra-wide brutalist siege mortar tank.
 * Oversized heavy treads, front steel dozer/ram bumper, massive armored hexagonal turret
 * with yellow-black blast hazard chevrons, and super thick stubby large-bore mortar barrel.
 */
function drawDemolitionEnemy(ctx: CanvasRenderingContext2D): void {
  const outline = '#1b2410';

  // Front Heavy Steel Dozer / Ram Bumper Blade with serrated teeth
  const bladeGrad = ctx.createLinearGradient(-26, -29, 26, -22);
  bladeGrad.addColorStop(0, '#d8e2eb');
  bladeGrad.addColorStop(0.5, '#8c9aa8');
  bladeGrad.addColorStop(1, '#4b5663');
  ctx.fillStyle = bladeGrad;
  ctx.beginPath();
  ctx.moveTo(-26, -28.5);
  ctx.lineTo(26, -28.5);
  ctx.lineTo(23, -22);
  ctx.lineTo(-23, -22);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = outline;
  ctx.lineWidth = 1.8;
  ctx.stroke();

  // Dozer ram teeth
  ctx.fillStyle = '#334155';
  for (const dx of [-21, -11, 0, 11, 21]) {
    ctx.fillRect(dx - 2, -30.5, 4, 2.4);
  }

  // Extra-wide bulky heavy dark-olive siege hull
  const hullGrad = ctx.createLinearGradient(-22, -23, 22, 24);
  hullGrad.addColorStop(0, '#b8cf7e');
  hullGrad.addColorStop(0.45, '#6c853b');
  hullGrad.addColorStop(1, '#394a1c');
  ctx.fillStyle = hullGrad;
  traceRoundedRect(ctx, -22, -23, 44, 47, 4);
  ctx.fill();
  ctx.strokeStyle = outline;
  ctx.lineWidth = 2.2;
  ctx.stroke();

  // Heavy bolted rear recoil spades
  ctx.fillStyle = '#3f4a36';
  ctx.fillRect(-16, 17, 32, 6);
  ctx.strokeStyle = outline;
  ctx.lineWidth = 1.4;
  ctx.strokeRect(-16, 17, 32, 6);

  // SUPER THICK, STUBBY LARGE-BORE SIEGE MORTAR / HOWITZER BARREL!
  const mGrad = ctx.createLinearGradient(-8, 0, 8, 0);
  mGrad.addColorStop(0, '#333d47');
  mGrad.addColorStop(0.35, '#cbd5e1');
  mGrad.addColorStop(0.55, '#f8fafc');
  mGrad.addColorStop(1, '#2b343d');
  ctx.fillStyle = mGrad;
  traceRoundedRect(ctx, -7.8, -31.5, 15.6, 21, 2);
  ctx.fill();
  ctx.strokeStyle = outline;
  ctx.lineWidth = 2.0;
  ctx.stroke();

  // Thick reinforced blast collar + darkened large-bore muzzle rim
  ctx.fillStyle = '#1e242b';
  ctx.fillRect(-9.2, -33.2, 18.4, 5.2);
  ctx.strokeStyle = outline;
  ctx.lineWidth = 1.5;
  ctx.strokeRect(-9.2, -33.2, 18.4, 5.2);
  // Subtle recessed dark bore mouth
  ctx.fillStyle = '#090b0d';
  ctx.fillRect(-5.2, -33.2, 10.4, 2.2);

  // Massive Armored Hexagonal Siege Turret
  ctx.fillStyle = 'rgba(20, 28, 26, 0.3)';
  traceHeavyHexTurret(ctx, 2, 2.5, 18.5, 17);
  ctx.fill();

  const tGrad = ctx.createLinearGradient(-18, -16, 18, 16);
  tGrad.addColorStop(0, '#cbe094');
  tGrad.addColorStop(0.5, '#7a9445');
  tGrad.addColorStop(1, '#445722');
  ctx.fillStyle = tGrad;
  traceHeavyHexTurret(ctx, 0, 0, 18, 16.5);
  ctx.fill();
  ctx.strokeStyle = outline;
  ctx.lineWidth = 2.2;
  ctx.stroke();

  // Yellow-black blast hazard chevron stripes on turret flanks
  traceHazardStripes(ctx, -15, -5, 6, 14, 5);
  ctx.strokeStyle = outline;
  ctx.lineWidth = 1.2;
  ctx.strokeRect(-15, -5, 6, 14);

  traceHazardStripes(ctx, 9, -5, 6, 14, 5);
  ctx.strokeRect(9, -5, 6, 14);

  // Heavy blast hatch center
  ctx.fillStyle = '#475569';
  traceRoundedRect(ctx, -6, -4, 12, 11, 2);
  ctx.fill();
  ctx.strokeStyle = outline;
  ctx.lineWidth = 1.4;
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
 * ENEMY 5: ARMOR_PIERCING (Heavy Tank Destroyer / Rail-AP)
 * Angular low-profile TURRETLESS casemate tank destroyer with faceted cobalt sloped hull,
 * heavy angular fixed gun mantlet, and an extra-long finned high-velocity AP rail barrel
 * with cyan muzzle glint.
 */
function drawArmorPiercingEnemy(
  ctx: CanvasRenderingContext2D,
  timeSec: number,
): void {
  const outline = '#0e1f45';

  // Sharp faceted angular dark-cobalt sloped hull (broad sweeping tank-destroyer armor)
  const hullGrad = ctx.createLinearGradient(-20, -26, 20, 26);
  hullGrad.addColorStop(0, '#8ec7ff');
  hullGrad.addColorStop(0.45, '#2563eb');
  hullGrad.addColorStop(1, '#173a8a');
  ctx.fillStyle = hullGrad;
  ctx.beginPath();
  ctx.moveTo(-12, -26);
  ctx.lineTo(12, -26);
  ctx.lineTo(20, -14);
  ctx.lineTo(20, 22);
  ctx.lineTo(14, 26);
  ctx.lineTo(-14, 26);
  ctx.lineTo(-20, 22);
  ctx.lineTo(-20, -14);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = outline;
  ctx.lineWidth = 2.0;
  ctx.stroke();

  // Glowing cyan railgun capacitor strips recessed along both hull flanks
  const pulse = 0.65 + 0.35 * Math.sin(timeSec * 6);
  ctx.fillStyle = `rgba(125, 211, 252, ${pulse.toFixed(2)})`;
  ctx.fillRect(-17.5, -6, 3, 22);
  ctx.fillRect(14.5, -6, 3, 22);
  ctx.strokeStyle = outline;
  ctx.lineWidth = 1.0;
  ctx.strokeRect(-17.5, -6, 3, 22);
  ctx.strokeRect(14.5, -6, 3, 22);

  // EXTRA-LONG HIGH-VELOCITY AP RAIL BARREL WITH COOLING FINS!
  const barrelTop = -40; // Noticeably longer forward reach!
  const bGrad = ctx.createLinearGradient(-3.4, 0, 3.4, 0);
  bGrad.addColorStop(0, '#1e3a8a');
  bGrad.addColorStop(0.45, '#e0f2fe');
  bGrad.addColorStop(1, '#1e3a8a');
  ctx.fillStyle = bGrad;
  ctx.fillRect(-3.2, barrelTop, 6.4, 32);
  ctx.strokeStyle = outline;
  ctx.lineWidth = 1.5;
  ctx.strokeRect(-3.2, barrelTop, 6.4, 32);

  // Twin magnetic cooling fins / accelerator ribs along the rail barrel
  ctx.fillStyle = '#38bdf8';
  for (const fy of [-35, -29.5, -24, -18.5]) {
    ctx.fillRect(-5.6, fy, 11.2, 2.2);
    ctx.strokeStyle = outline;
    ctx.lineWidth = 0.9;
    ctx.strokeRect(-5.6, fy, 11.2, 2.2);
  }

  // Subtle pulsing cyan muzzle glint at railgun tip
  const gGrad = ctx.createRadialGradient(0, barrelTop, 0.5, 0, barrelTop, 5.5);
  gGrad.addColorStop(0, '#ffffff');
  gGrad.addColorStop(0.45, `rgba(56, 189, 248, ${(0.75 * pulse).toFixed(2)})`);
  gGrad.addColorStop(1, 'rgba(56, 189, 248, 0)');
  ctx.fillStyle = gGrad;
  ctx.beginPath();
  ctx.arc(0, barrelTop, 5.5, 0, Math.PI * 2);
  ctx.fill();

  // Fixed Faceted Casemate Superstructure (trapezoidal sloped casemate — NO round turret!)
  const caseGrad = ctx.createLinearGradient(-14, -14, 14, 18);
  caseGrad.addColorStop(0, '#b3d9ff');
  caseGrad.addColorStop(0.45, '#3b76f5');
  caseGrad.addColorStop(1, '#1d44a3');
  ctx.fillStyle = caseGrad;
  ctx.beginPath();
  ctx.moveTo(-8, -14);
  ctx.lineTo(8, -14);
  ctx.lineTo(14.5, 4);
  ctx.lineTo(12, 18);
  ctx.lineTo(-12, 18);
  ctx.lineTo(-14.5, 4);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = outline;
  ctx.lineWidth = 2.0;
  ctx.stroke();

  // Heavy fixed angular gun mantlet locking barrel into casemate front
  ctx.fillStyle = '#cbd5e1';
  ctx.beginPath();
  ctx.moveTo(-7.5, -16);
  ctx.lineTo(7.5, -16);
  ctx.lineTo(9.5, -8);
  ctx.lineTo(-9.5, -8);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = outline;
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // Faceted casemate roof ridge lines
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.moveTo(-7, -7);
  ctx.lineTo(0, 12);
  ctx.lineTo(7, -7);
  ctx.stroke();
}

/**
 * ENEMY 6: MINELAYER (Combat Engineer Minelayer) — Wide flatbed combat-engineer vehicle.
 * Prominent yellow-black industrial hazard stripes, small offset forward self-defense
 * cupola, and an exposed rear flatbed mine bay visibly holding stacked circular disk mines!
 */
function drawMinelayerEnemy(ctx: CanvasRenderingContext2D): void {
  const outline = '#1f1542';

  // Wide Flatbed Combat-Engineer Hull
  const hullGrad = ctx.createLinearGradient(-20, -24, 20, 24);
  hullGrad.addColorStop(0, '#c0aeff');
  hullGrad.addColorStop(0.48, '#6d48d6');
  hullGrad.addColorStop(1, '#3e238c');
  ctx.fillStyle = hullGrad;
  traceRoundedRect(ctx, -20, -24, 40, 49, 4);
  ctx.fill();
  ctx.strokeStyle = outline;
  ctx.lineWidth = 2.0;
  ctx.stroke();

  // Prominent yellow-black industrial hazard stripes along front bumper & rear chute lip!
  traceHazardStripes(ctx, -18, -23, 36, 4.5, 6);
  ctx.strokeStyle = outline;
  ctx.lineWidth = 1.2;
  ctx.strokeRect(-18, -23, 36, 4.5);

  traceHazardStripes(ctx, -18, 20, 36, 5.2, 6);
  ctx.strokeRect(-18, 20, 36, 5.2);

  // EXPOSED REAR FLATBED MINE BAY visibly holding stacked circular disk mines!
  ctx.fillStyle = '#242933';
  traceRoundedRect(ctx, -16, 1, 32, 18.5, 2);
  ctx.fill();
  ctx.strokeStyle = outline;
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Steel conveyor guide rails inside the mine bay
  ctx.fillStyle = '#64748b';
  ctx.fillRect(-14, 3, 2.2, 15);
  ctx.fillRect(11.8, 3, 2.2, 15);

  // 3 clearly visible circular metallic disk mines with armed red/yellow pressure caps!
  const mines: Array<[number, number]> = [
    [-7.5, 8.5],
    [7.5, 8.5],
    [0, 13.5],
  ];
  for (const [mx, my] of mines) {
    // Disk mine steel casing
    ctx.fillStyle = '#94a3b8';
    ctx.beginPath();
    ctx.arc(mx, my, 5.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.3;
    ctx.stroke();

    // Inner ribbed ring
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 1.0;
    ctx.beginPath();
    ctx.arc(mx, my, 3.2, 0, Math.PI * 2);
    ctx.stroke();

    // Armed glowing red pressure fuse center
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.arc(mx, my, 1.9, 0, Math.PI * 2);
    ctx.fill();
  }

  // Right-side armored engineer cab viewport
  ctx.fillStyle = '#3b247d';
  traceRoundedRect(ctx, 4, -17, 13, 14, 2);
  ctx.fill();
  ctx.strokeStyle = outline;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#7dd3fc';
  ctx.fillRect(6, -15, 9, 4);

  // Small OFFSET FORWARD-LEFT self-defense cupola & short stubby barrel
  ctx.fillStyle = '#cbd5e1';
  ctx.fillRect(-10.2, -28.5, 4.4, 14);
  ctx.strokeStyle = outline;
  ctx.lineWidth = 1.4;
  ctx.strokeRect(-10.2, -28.5, 4.4, 14);

  const cupGrad = ctx.createRadialGradient(-9.5, -12, 1, -8, -10, 8.5);
  cupGrad.addColorStop(0, '#ddd0ff');
  cupGrad.addColorStop(0.6, '#7e5be0');
  cupGrad.addColorStop(1, '#48299e');
  ctx.fillStyle = cupGrad;
  ctx.beginPath();
  ctx.arc(-8, -10, 8.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = outline;
  ctx.lineWidth = 1.8;
  ctx.stroke();

  ctx.fillStyle = '#facc15';
  ctx.beginPath();
  ctx.arc(-8, -10, 2.4, 0, Math.PI * 2);
  ctx.fill();
}

/* ============================================================================
 * 3. EQUIPMENT ATTACHMENTS (Adapt cleanly to all 7 vehicle silhouettes!)
 * ============================================================================ */

/** Equipment 1: Amphibious Gear — streamlined ocean-blue flotation pontoons flanking treads. */
function drawAmphibiousPontoons(
  ctx: CanvasRenderingContext2D,
  trackOuter: number,
): void {
  const pw = 7.2;
  const offset = Math.min(34, trackOuter + pw - 1.2);
  for (const side of [-1, 1]) {
    const px = side < 0 ? -offset : offset - pw;

    const pGrad = ctx.createLinearGradient(px, 0, px + pw, 0);
    pGrad.addColorStop(0, '#0369a1');
    pGrad.addColorStop(0.45, '#7dd3fc');
    pGrad.addColorStop(1, '#0c4a6e');
    ctx.fillStyle = pGrad;

    ctx.beginPath();
    ctx.moveTo(px + pw * 0.5, -27);
    ctx.lineTo(px + pw, -21);
    ctx.lineTo(px + pw, 21);
    ctx.lineTo(px + pw * 0.5, 26);
    ctx.lineTo(px, 21);
    ctx.lineTo(px, -21);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = '#0f2940';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    ctx.fillStyle = '#f1f5f9';
    ctx.fillRect(px, -10, pw, 2.4);
    ctx.fillRect(px, 8, pw, 2.4);
  }
}

/** Equipment 2: Snow & Mine Treads — angled bright silver V-plow / mine-safe bar. */
function drawSnowMinePlow(
  ctx: CanvasRenderingContext2D,
  trackOuter: number,
): void {
  const halfSpan = Math.min(27, trackOuter - 2);
  ctx.fillStyle = '#475569';
  ctx.fillRect(-halfSpan * 0.6, -29, 3.5, 6);
  ctx.fillRect(halfSpan * 0.6 - 3.5, -29, 3.5, 6);

  const plowGrad = ctx.createLinearGradient(0, -34, 0, -27);
  plowGrad.addColorStop(0, '#ffffff');
  plowGrad.addColorStop(0.55, '#cbd5e1');
  plowGrad.addColorStop(1, '#64748b');
  ctx.fillStyle = plowGrad;
  ctx.beginPath();
  ctx.moveTo(0, -34.5);
  ctx.lineTo(halfSpan, -30);
  ctx.lineTo(halfSpan - 1, -26.5);
  ctx.lineTo(0, -30.5);
  ctx.lineTo(-(halfSpan - 1), -26.5);
  ctx.lineTo(-halfSpan, -30);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 1.6;
  ctx.stroke();
}

/** Equipment 3: Frontal Armor — heavy sloped silver-steel ERA shield on facing bow. */
function drawFrontalArmorPlate(
  ctx: CanvasRenderingContext2D,
  trackOuter: number,
): void {
  const hw = Math.min(25, trackOuter - 3);
  const plateGrad = ctx.createLinearGradient(0, -33.5, 0, -23);
  plateGrad.addColorStop(0, '#f8fafc');
  plateGrad.addColorStop(0.38, '#cbd5e1');
  plateGrad.addColorStop(1, '#64748b');

  ctx.fillStyle = plateGrad;
  ctx.beginPath();
  ctx.moveTo(-hw, -32);
  ctx.lineTo(hw, -32);
  ctx.lineTo(hw + 2, -25.5);
  ctx.lineTo(hw - 3, -23);
  ctx.lineTo(-(hw - 3), -23);
  ctx.lineTo(-(hw + 2), -25.5);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 1.8;
  ctx.stroke();

  ctx.strokeStyle = '#475569';
  ctx.lineWidth = 1.3;
  for (const dx of [-hw * 0.5, 0, hw * 0.5]) {
    ctx.beginPath();
    ctx.moveTo(dx, -31.5);
    ctx.lineTo(dx, -23.5);
    ctx.stroke();
  }

  ctx.fillStyle = '#f59e0b';
  for (const bx of [-hw * 0.75, -hw * 0.25, hw * 0.25, hw * 0.75]) {
    ctx.beginPath();
    ctx.arc(bx, -27.5, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** Equipment 4: Camouflage Gear — organic woodland netting & foliage sprigs. */
function drawCamouflageNetting(ctx: CanvasRenderingContext2D): void {
  const patches: Array<[number, number, number, number, string]> = [
    [-14, -17, 10, 8, 'rgba(34, 96, 46, 0.9)'],
    [5, -16, 10, 8, 'rgba(56, 124, 54, 0.88)'],
    [-13, 5, 12, 9, 'rgba(78, 114, 48, 0.88)'],
    [4, 6, 11, 9, 'rgba(30, 88, 42, 0.9)'],
    [-6, -6, 8, 8, 'rgba(116, 94, 52, 0.82)'],
    [2, -4, 8, 8, 'rgba(46, 108, 48, 0.85)'],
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
  ctx.moveTo(-13, -13);
  ctx.lineTo(13, 13);
  ctx.moveTo(13, -13);
  ctx.lineTo(-13, 13);
  ctx.stroke();

  ctx.fillStyle = 'rgba(166, 224, 116, 0.85)';
  ctx.beginPath();
  ctx.arc(-9, -13, 2.2, 0, Math.PI * 2);
  ctx.arc(10, -11, 2.1, 0, Math.PI * 2);
  ctx.arc(-8, 10, 2.3, 0, Math.PI * 2);
  ctx.arc(9, 9, 2.0, 0, Math.PI * 2);
  ctx.fill();
}

/* ============================================================================
 * 4. SHIELD RINGS, INVULNERABILITY HALO & PROJECTILES
 * ============================================================================ */

function drawShieldRing(
  ctx: CanvasRenderingContext2D,
  shield: number,
  maxShield: number,
  timeSec: number,
): void {
  const layers = Math.max(1, Math.min(3, shield));
  const cap = Math.max(layers, maxShield, 3);
  const pulse = 0.78 + 0.22 * Math.sin(timeSec * 5.8);
  const r = 36;
  const spin = timeSec * 1.25;

  ctx.save();
  const span = (Math.PI * 2) / cap;
  const gap = 0.24;

  for (let i = 0; i < cap; i++) {
    const start = spin + i * span + gap * 0.5;
    const end = spin + (i + 1) * span - gap * 0.5;

    if (i < layers) {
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

function drawInvulnerabilityHalo(
  ctx: CanvasRenderingContext2D,
  remainingSec: number,
  timeSec: number,
): void {
  const freq = remainingSec < 1.0 ? 20 : 10;
  const blink = Math.sin(timeSec * freq) >= 0;
  const r = 39;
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
      ctx.fillStyle = isPlayer ? '#78350f' : '#7f1d1d';
      ctx.beginPath();
      ctx.moveTo(0, -6.2);
      ctx.lineTo(3.2, -1);
      ctx.lineTo(2.4, 7.5);
      ctx.lineTo(-2.4, 7.5);
      ctx.lineTo(-3.2, -1);
      ctx.closePath();
      ctx.fill();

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

export const ENEMY_CLASS_ORDER: readonly EnemyType[] = [
  'STANDARD',
  'RAPID',
  'FLAME',
  'DEMOLITION',
  'ARMOR_PIERCING',
  'MINELAYER',
];
