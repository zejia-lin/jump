import type { PickupKind } from '../core/types';

const ICON_TEX_SIZE = 128;

export type IconColorFamily = 'RED' | 'YELLOW' | 'WHITE';
export type IconFrameStyle = 'BRACKET' | 'SOLID';

interface MonochromePalette {
  hi: string;      // bright specular highlight
  light: string;   // upper-left lit face
  mid: string;     // rich core metallic tone
  dark: string;    // deep bevel shade
  rim: string;     // crisp dark-tinted contour
  frame: string;   // thin frame color
  glow: string;    // soft subtle frame/relief glow
}

const PALETTES: Record<IconColorFamily, MonochromePalette> = {
  RED: {
    hi: '#fff1f2',
    light: '#fca5a5',
    mid: '#ef4444',
    dark: '#991b1b',
    rim: '#450a0a',
    frame: '#f87171',
    glow: 'rgba(239, 68, 68, 0.35)',
  },
  YELLOW: {
    hi: '#ffffff',
    light: '#fef08a',
    mid: '#facc15',
    dark: '#a16207',
    rim: '#422006',
    frame: '#fef08a',
    glow: 'rgba(250, 204, 21, 0.35)',
  },
  WHITE: {
    hi: '#ffffff',
    light: '#ffffff',
    mid: '#e2e8f0',
    dark: '#64748b',
    rim: '#0f172a',
    frame: '#ffffff',
    glow: 'rgba(241, 245, 249, 0.38)',
  },
};

export function getPickupColorFamily(kind: PickupKind): IconColorFamily {
  switch (kind) {
    // RED family: Weapons & Ammo refill
    case 'AMMO_CRATE':
    case 'MACHINE_GUN':
    case 'FLAME_SHELL':
    case 'AP_SHELL':
    case 'HE_SHELL':
    case 'MINE':
      return 'RED';
    // YELLOW family: Self Upgrades & 5 Equipment
    case 'ARMOR_UP':
    case 'UPGRADE_SPEED':
    case 'UPGRADE_PRIMARY':
    case 'SUPER_STAR':
    case 'AMPHIBIOUS':
    case 'SNOW_TREADS':
    case 'FRONTAL_ARMOR':
    case 'CAMOUFLAGE':
    case 'RAINBOW_FRAME':
      return 'YELLOW';
    // SILVER-WHITE family: Tactical Powerups & Score Tokens
    default:
      return 'WHITE';
  }
}

export function getPickupFrameStyle(kind: PickupKind): IconFrameStyle {
  switch (kind) {
    case 'AMPHIBIOUS':
    case 'SNOW_TREADS':
    case 'FRONTAL_ARMOR':
    case 'CAMOUFLAGE':
    case 'RAINBOW_FRAME':
    case 'SCORE_200':
    case 'SCORE_500':
    case 'SCORE_1000':
    case 'SCORE_2000':
      return 'SOLID';
    default:
      return 'BRACKET';
  }
}

const iconCache = new Map<PickupKind, HTMLCanvasElement>();

function makeOffscreen(): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } {
  const canvas = document.createElement('canvas');
  canvas.width = ICON_TEX_SIZE;
  canvas.height = ICON_TEX_SIZE;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  return { canvas, ctx };
}

function makeReliefGradient(
  ctx: CanvasRenderingContext2D,
  pal: MonochromePalette,
  x0 = 24,
  y0 = 20,
  x1 = 104,
  y1 = 108,
): CanvasGradient {
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  g.addColorStop(0, pal.hi);
  g.addColorStop(0.22, pal.light);
  g.addColorStop(0.58, pal.mid);
  g.addColorStop(1, pal.dark);
  return g;
}

function makeRadialRelief(
  ctx: CanvasRenderingContext2D,
  pal: MonochromePalette,
  cx: number,
  cy: number,
  r: number,
): CanvasGradient {
  const g = ctx.createRadialGradient(cx - r * 0.3, cy - r * 0.3, r * 0.08, cx, cy, r);
  g.addColorStop(0, pal.hi);
  g.addColorStop(0.28, pal.light);
  g.addColorStop(0.68, pal.mid);
  g.addColorStop(1, pal.dark);
  return g;
}

/**
 * Draws the authentic Tank 2004 thin transparent-interior outer frame:
 * - 'BRACKET': 4 crisp thin corner L-brackets + tiny midpoint ticks (open sides, NO fill!)
 * - 'SOLID': clean thin rounded square hairline (NO fill!)
 */
function draw2004Frame(
  ctx: CanvasRenderingContext2D,
  pal: MonochromePalette,
  style: IconFrameStyle,
): void {
  const m = 8;
  const w = ICON_TEX_SIZE - m * 2;
  const r = 14;

  const tracePath = () => {
    if (style === 'SOLID') {
      ctx.beginPath();
      ctx.moveTo(m + r, m);
      ctx.lineTo(m + w - r, m);
      ctx.quadraticCurveTo(m + w, m, m + w, m + r);
      ctx.lineTo(m + w, m + w - r);
      ctx.quadraticCurveTo(m + w, m + w, m + w - r, m + w);
      ctx.lineTo(m + r, m + w);
      ctx.quadraticCurveTo(m, m + w, m, m + w - r);
      ctx.lineTo(m, m + r);
      ctx.quadraticCurveTo(m, m, m + r, m);
      ctx.closePath();
    } else {
      // Authentic 2004 corner-bracket frame (open on all 4 sides like the official manual!)
      const arm = 26;
      const x0 = m;
      const y0 = m;
      const x1 = m + w;
      const y1 = m + w;
      ctx.beginPath();
      // Top-left
      ctx.moveTo(x0, y0 + arm);
      ctx.lineTo(x0, y0 + r);
      ctx.quadraticCurveTo(x0, y0, x0 + r, y0);
      ctx.lineTo(x0 + arm, y0);
      // Top-right
      ctx.moveTo(x1 - arm, y0);
      ctx.lineTo(x1 - r, y0);
      ctx.quadraticCurveTo(x1, y0, x1, y0 + r);
      ctx.lineTo(x1, y0 + arm);
      // Bottom-right
      ctx.moveTo(x1, y1 - arm);
      ctx.lineTo(x1, y1 - r);
      ctx.quadraticCurveTo(x1, y1, x1 - r, y1);
      ctx.lineTo(x1 - arm, y1);
      // Bottom-left
      ctx.moveTo(x0 + arm, y1);
      ctx.lineTo(x0 + r, y1);
      ctx.quadraticCurveTo(x0, y1, x0, y1 - r);
      ctx.lineTo(x0, y1 - arm);
      // Tiny mid-edge accent ticks matching the 2004 bracket rhythm
      ctx.moveTo(57, y0); ctx.lineTo(71, y0);
      ctx.moveTo(57, y1); ctx.lineTo(71, y1);
      ctx.moveTo(x0, 57); ctx.lineTo(x0, 71);
      ctx.moveTo(x1, 57); ctx.lineTo(x1, 71);
    }
  };

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Subtle dark contour under-stroke for crisp contrast over bright sand/snow
  tracePath();
  ctx.strokeStyle = 'rgba(10, 14, 22, 0.72)';
  ctx.lineWidth = 7.2;
  ctx.stroke();

  // Crisp metallic hairline frame in family color
  tracePath();
  ctx.strokeStyle = pal.frame;
  ctx.lineWidth = 3.8;
  ctx.stroke();

  // Thin bright specular inner edge on top-left
  tracePath();
  ctx.strokeStyle = pal.hi;
  ctx.globalAlpha = 0.45;
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.restore();
}

function withEmbossedShadow(ctx: CanvasRenderingContext2D, fn: () => void): void {
  ctx.save();
  ctx.shadowColor = 'rgba(8, 12, 20, 0.72)';
  ctx.shadowBlur = 6;
  ctx.shadowOffsetX = 2.5;
  ctx.shadowOffsetY = 3.5;
  fn();
  ctx.restore();
}

/* ============================================================================
 * 1. RED FAMILY — WEAPONS & AMMO (Authentic Tank 2004 silhouettes!)
 * ============================================================================ */

/** AMMO_CRATE ("增加强化子弹数目"): dense slanted cluster of 5 gleaming metallic red/white rounds. */
function drawAmmoClusterRed(ctx: CanvasRenderingContext2D, pal: MonochromePalette): void {
  withEmbossedShadow(ctx, () => {
    ctx.save();
    ctx.translate(64, 66);
    ctx.rotate(-0.22);

    const rounds: Array<[number, number, number]> = [
      [-24, -4, 0.86],
      [24, -4, 0.86],
      [-13, 4, 0.94],
      [13, 4, 0.94],
      [0, -2, 1.04],
    ];
    for (const [rx, ry, sc] of rounds) {
      ctx.save();
      ctx.translate(rx, ry);
      ctx.scale(sc, sc);

      const g = ctx.createLinearGradient(-8, 0, 8, 0);
      g.addColorStop(0, pal.dark);
      g.addColorStop(0.32, pal.hi);
      g.addColorStop(0.58, pal.light);
      g.addColorStop(1, pal.dark);

      ctx.beginPath();
      ctx.moveTo(0, -34);
      ctx.bezierCurveTo(7.5, -22, 8.5, -10, 8.5, 4);
      ctx.lineTo(8.5, 28);
      ctx.lineTo(-8.5, 28);
      ctx.lineTo(-8.5, 4);
      ctx.bezierCurveTo(-8.5, -10, -7.5, -22, 0, -34);
      ctx.closePath();
      ctx.fillStyle = g;
      ctx.fill();
      ctx.strokeStyle = pal.rim;
      ctx.lineWidth = 2.4;
      ctx.stroke();

      // Casing groove ring
      ctx.strokeStyle = pal.dark;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(-7.5, -6);
      ctx.lineTo(7.5, -6);
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  });
}

/** MACHINE_GUN ("密集火力"): 3 staggered horizontal red sleek bullets stepping diagonally (exact 2004 silhouette!). */
function drawMachineGunRed(ctx: CanvasRenderingContext2D, pal: MonochromePalette): void {
  withEmbossedShadow(ctx, () => {
    const bullets: Array<[number, number]> = [
      [42, 37],
      [64, 64],
      [84, 91],
    ];
    for (const [cx, cy] of bullets) {
      ctx.save();
      ctx.translate(cx, cy);
      const g = ctx.createLinearGradient(0, -11, 0, 11);
      g.addColorStop(0, pal.hi);
      g.addColorStop(0.35, pal.light);
      g.addColorStop(0.7, pal.mid);
      g.addColorStop(1, pal.dark);

      ctx.beginPath();
      ctx.moveTo(-26, -8.5);
      ctx.lineTo(8, -8.5);
      ctx.quadraticCurveTo(24, -8.5, 28, 0);
      ctx.quadraticCurveTo(24, 8.5, 8, 8.5);
      ctx.lineTo(-26, 8.5);
      ctx.quadraticCurveTo(-22, 0, -26, -8.5);
      ctx.closePath();
      ctx.fillStyle = g;
      ctx.fill();
      ctx.strokeStyle = pal.rim;
      ctx.lineWidth = 2.6;
      ctx.stroke();

      // Top glossy specular streak
      ctx.fillStyle = pal.hi;
      ctx.globalAlpha = 0.72;
      ctx.beginPath();
      ctx.ellipse(2, -3.5, 13, 2.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  });
}

/** FLAME_SHELL ("燃烧弹"): sculpted glossy 3-prong red crown flame (exact 2004 silhouette!). */
function drawFlameRed(ctx: CanvasRenderingContext2D, pal: MonochromePalette): void {
  withEmbossedShadow(ctx, () => {
    const g = makeRadialRelief(ctx, pal, 64, 72, 46);
    ctx.beginPath();
    ctx.moveTo(64, 22);
    ctx.bezierCurveTo(70, 44, 74, 56, 78, 56);
    ctx.bezierCurveTo(86, 46, 94, 34, 102, 26);
    ctx.bezierCurveTo(106, 54, 106, 80, 94, 96);
    ctx.bezierCurveTo(84, 106, 74, 108, 64, 108);
    ctx.bezierCurveTo(54, 108, 44, 106, 34, 96);
    ctx.bezierCurveTo(22, 80, 22, 54, 26, 26);
    ctx.bezierCurveTo(34, 34, 42, 46, 50, 56);
    ctx.bezierCurveTo(54, 56, 58, 44, 64, 22);
    ctx.closePath();
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = pal.rim;
    ctx.lineWidth = 3.0;
    ctx.lineJoin = 'round';
    ctx.stroke();

    // Inner bright sculpted flame core ridge
    ctx.fillStyle = pal.hi;
    ctx.globalAlpha = 0.58;
    ctx.beginPath();
    ctx.moveTo(64, 46);
    ctx.bezierCurveTo(74, 68, 84, 78, 78, 92);
    ctx.bezierCurveTo(72, 100, 56, 100, 50, 92);
    ctx.bezierCurveTo(44, 78, 54, 68, 64, 46);
    ctx.closePath();
    ctx.fill();
  });
}

/** AP_SHELL ("穿甲弹"): sleek horizontal glossy red heavy sabot torpedo warhead (exact 2004 silhouette!). */
function drawApShellRed(ctx: CanvasRenderingContext2D, pal: MonochromePalette): void {
  withEmbossedShadow(ctx, () => {
    const g = ctx.createLinearGradient(0, 38, 0, 92);
    g.addColorStop(0, pal.hi);
    g.addColorStop(0.28, pal.light);
    g.addColorStop(0.62, pal.mid);
    g.addColorStop(1, pal.dark);

    // Tail fins on left
    ctx.fillStyle = g;
    ctx.strokeStyle = pal.rim;
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.moveTo(40, 54);
    ctx.lineTo(18, 38);
    ctx.lineTo(25, 64);
    ctx.lineTo(18, 90);
    ctx.lineTo(40, 74);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Sleek glossy pointed armor-piercing warhead body pointing right
    ctx.beginPath();
    ctx.moveTo(32, 50);
    ctx.lineTo(66, 46);
    ctx.bezierCurveTo(88, 46, 104, 55, 112, 64);
    ctx.bezierCurveTo(104, 73, 88, 82, 66, 82);
    ctx.lineTo(32, 78);
    ctx.quadraticCurveTo(37, 64, 32, 50);
    ctx.closePath();
    ctx.fillStyle = g;
    ctx.fill();
    ctx.stroke();

    // High-gloss metallic specular band along upper curve
    ctx.fillStyle = pal.hi;
    ctx.globalAlpha = 0.72;
    ctx.beginPath();
    ctx.ellipse(68, 55, 24, 4.5, 0.06, 0, Math.PI * 2);
    ctx.fill();
  });
}

/** HE_SHELL ("爆破弹"): sharp 3D multi-spike glossy crimson blast burst (exact 2004 silhouette!). */
function drawHeBurstRed(ctx: CanvasRenderingContext2D, pal: MonochromePalette): void {
  withEmbossedShadow(ctx, () => {
    const cx = 64;
    const cy = 64;
    const spikes = 10;
    const outerRadii = [49, 39, 47, 38, 48, 40, 46, 39, 48, 41];
    const innerRadii = [22, 20, 23, 21, 22, 20, 23, 21, 22, 20];

    ctx.beginPath();
    for (let i = 0; i < spikes * 2; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / spikes;
      const idx = Math.floor(i / 2);
      const r = i % 2 === 0 ? outerRadii[idx] : innerRadii[idx];
      const px = cx + Math.cos(a) * r;
      const py = cy + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = makeRadialRelief(ctx, pal, cx, cy, 46);
    ctx.fill();
    ctx.strokeStyle = pal.rim;
    ctx.lineWidth = 2.8;
    ctx.lineJoin = 'round';
    ctx.stroke();

    // Bright center burst hotspot
    ctx.fillStyle = pal.hi;
    ctx.globalAlpha = 0.78;
    ctx.beginPath();
    ctx.arc(cx - 4, cy - 4, 11, 0, Math.PI * 2);
    ctx.fill();
  });
}

/** MINE ("隐蔽地雷"): sculpted 3D crimson circular anti-tank mine with lugs & raised pressure cap. */
function drawMineRed(ctx: CanvasRenderingContext2D, pal: MonochromePalette): void {
  withEmbossedShadow(ctx, () => {
    ctx.save();
    ctx.translate(64, 64);

    // 6 perimeter lugs
    for (let i = 0; i < 6; i++) {
      ctx.save();
      ctx.rotate((i * Math.PI) / 3);
      ctx.fillStyle = pal.mid;
      ctx.strokeStyle = pal.rim;
      ctx.lineWidth = 2.2;
      ctx.fillRect(-5, -45, 10, 10);
      ctx.strokeRect(-5, -45, 10, 10);
      ctx.restore();
    }

    // Outer circular mine disc
    ctx.beginPath();
    ctx.arc(0, 0, 39, 0, Math.PI * 2);
    ctx.fillStyle = makeRadialRelief(ctx, pal, 0, 0, 40);
    ctx.fill();
    ctx.strokeStyle = pal.rim;
    ctx.lineWidth = 3.0;
    ctx.stroke();

    // Recessed inner channel
    ctx.beginPath();
    ctx.arc(0, 0, 23, 0, Math.PI * 2);
    ctx.strokeStyle = pal.dark;
    ctx.lineWidth = 4.5;
    ctx.stroke();

    // Raised glossy central pressure trigger dome
    ctx.beginPath();
    ctx.arc(0, 0, 15, 0, Math.PI * 2);
    ctx.fillStyle = makeRadialRelief(ctx, pal, -2, -2, 16);
    ctx.fill();
    ctx.strokeStyle = pal.rim;
    ctx.lineWidth = 2.4;
    ctx.stroke();
    ctx.restore();
  });
}

/* ============================================================================
 * 2. YELLOW / GOLD FAMILY — SELF UPGRADES & 4 EQUIPMENT
 * ============================================================================ */

/** ARMOR_UP ("增加防甲"): sculpted 3D hollow golden heart (exact 2004 silhouette!). */
function drawArmorHeartYellow(ctx: CanvasRenderingContext2D, pal: MonochromePalette): void {
  withEmbossedShadow(ctx, () => {
    const traceHeart = () => {
      ctx.beginPath();
      ctx.moveTo(64, 102);
      ctx.bezierCurveTo(64, 102, 22, 74, 22, 46);
      ctx.bezierCurveTo(22, 28, 36, 20, 49, 20);
      ctx.bezierCurveTo(58, 20, 62, 27, 64, 33);
      ctx.bezierCurveTo(66, 27, 70, 20, 79, 20);
      ctx.bezierCurveTo(92, 20, 106, 28, 106, 46);
      ctx.bezierCurveTo(106, 74, 64, 102, 64, 102);
      ctx.closePath();
    };

    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    // Dark rim
    traceHeart();
    ctx.strokeStyle = pal.rim;
    ctx.lineWidth = 17;
    ctx.stroke();

    // Golden 3D tubular stroke
    traceHeart();
    ctx.strokeStyle = makeReliefGradient(ctx, pal, 24, 20, 104, 100);
    ctx.lineWidth = 11.5;
    ctx.stroke();

    // Specular highlight thread along top-left
    traceHeart();
    ctx.strokeStyle = pal.hi;
    ctx.globalAlpha = 0.65;
    ctx.lineWidth = 3.2;
    ctx.stroke();
  });
}

/** UPGRADE_SPEED ("加快移动速度"): sculpted 3D golden triple forward chevrons >>> (exact 2004!). */
function drawSpeedChevronsYellow(ctx: CanvasRenderingContext2D, pal: MonochromePalette): void {
  withEmbossedShadow(ctx, () => {
    for (let i = 0; i < 3; i++) {
      const ox = 20 + i * 26;
      ctx.beginPath();
      ctx.moveTo(ox, 26);
      ctx.lineTo(ox + 16, 26);
      ctx.lineTo(ox + 36, 64);
      ctx.lineTo(ox + 16, 102);
      ctx.lineTo(ox, 102);
      ctx.lineTo(ox + 20, 64);
      ctx.closePath();

      ctx.fillStyle = makeReliefGradient(ctx, pal, ox, 26, ox + 36, 102);
      ctx.fill();
      ctx.strokeStyle = pal.rim;
      ctx.lineWidth = 2.8;
      ctx.lineJoin = 'round';
      ctx.stroke();
    }
  });
}

/** UPGRADE_PRIMARY ("增加发弹总数和威力"): 3 upright parallel sculpted golden shells (exact 2004!). */
function drawFirepowerShellsYellow(ctx: CanvasRenderingContext2D, pal: MonochromePalette): void {
  withEmbossedShadow(ctx, () => {
    const shells: Array<[number, number, number]> = [
      [35, 34, 68],
      [64, 24, 78],
      [93, 34, 68],
    ];
    for (const [cx, topY, h] of shells) {
      const g = ctx.createLinearGradient(cx - 11, 0, cx + 11, 0);
      g.addColorStop(0, pal.dark);
      g.addColorStop(0.32, pal.hi);
      g.addColorStop(0.6, pal.mid);
      g.addColorStop(1, pal.dark);

      ctx.beginPath();
      ctx.moveTo(cx, topY);
      ctx.quadraticCurveTo(cx + 10.5, topY + 14, cx + 10.5, topY + 28);
      ctx.lineTo(cx + 10.5, topY + h);
      ctx.lineTo(cx - 10.5, topY + h);
      ctx.lineTo(cx - 10.5, topY + 28);
      ctx.quadraticCurveTo(cx - 10.5, topY + 14, cx, topY);
      ctx.closePath();
      ctx.fillStyle = g;
      ctx.fill();
      ctx.strokeStyle = pal.rim;
      ctx.lineWidth = 2.6;
      ctx.stroke();
    }
  });
}

/** SUPER_STAR ("全能星 = 防甲 + 移速 + 火力"): 10-facet beveled metallic 3D gold star (exact 2004!). */
function drawSuperStarYellow(ctx: CanvasRenderingContext2D, pal: MonochromePalette): void {
  withEmbossedShadow(ctx, () => {
    const cx = 64;
    const cy = 66;
    const outerR = 45;
    const innerR = 19;
    const pts: Array<[number, number]> = [];
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      const r = i % 2 === 0 ? outerR : innerR;
      pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
    }
    for (let i = 0; i < 10; i++) {
      const p1 = pts[i];
      const p2 = pts[(i + 1) % 10];
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(p1[0], p1[1]);
      ctx.lineTo(p2[0], p2[1]);
      ctx.closePath();
      ctx.fillStyle = i % 2 === 0 ? pal.light : pal.dark;
      if (i === 0 || i === 8) ctx.fillStyle = pal.hi;
      if (i === 2 || i === 6) ctx.fillStyle = pal.mid;
      ctx.fill();
    }
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      if (i === 0) ctx.moveTo(pts[i][0], pts[i][1]);
      else ctx.lineTo(pts[i][0], pts[i][1]);
    }
    ctx.closePath();
    ctx.strokeStyle = pal.rim;
    ctx.lineWidth = 2.8;
    ctx.lineJoin = 'round';
    ctx.stroke();
  });
}

/** AMPHIBIOUS ("获得通过河流的能力"): sculpted golden 3 parallel sine waves (exact 2004!). */
function drawWavesYellow(ctx: CanvasRenderingContext2D, pal: MonochromePalette): void {
  withEmbossedShadow(ctx, () => {
    const ys = [40, 64, 88];
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const y of ys) {
      const trace = () => {
        ctx.beginPath();
        ctx.moveTo(22, y + 4);
        ctx.bezierCurveTo(36, y - 14, 50, y + 14, 64, y);
        ctx.bezierCurveTo(78, y - 14, 92, y + 14, 106, y - 4);
      };
      trace();
      ctx.strokeStyle = pal.rim;
      ctx.lineWidth = 13;
      ctx.stroke();

      trace();
      ctx.strokeStyle = makeReliefGradient(ctx, pal, 22, y - 10, 106, y + 10);
      ctx.lineWidth = 8.4;
      ctx.stroke();

      trace();
      ctx.strokeStyle = pal.hi;
      ctx.globalAlpha = 0.6;
      ctx.lineWidth = 2.4;
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
  });
}

/** SNOW_TREADS ("防止在冰面上打滑"): sculpted golden 6-pointed snowflake (exact 2004!). */
function drawSnowflakeYellow(ctx: CanvasRenderingContext2D, pal: MonochromePalette): void {
  withEmbossedShadow(ctx, () => {
    ctx.save();
    ctx.translate(64, 64);

    const drawPass = (color: string | CanvasGradient, mainW: number, branchW: number) => {
      ctx.strokeStyle = color;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      for (let i = 0; i < 6; i++) {
        ctx.save();
        ctx.rotate((i * Math.PI) / 3);
        ctx.lineWidth = mainW;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(0, -42);
        ctx.stroke();

        ctx.lineWidth = branchW;
        ctx.beginPath();
        ctx.moveTo(0, -19); ctx.lineTo(-10, -28);
        ctx.moveTo(0, -19); ctx.lineTo(10, -28);
        ctx.moveTo(0, -32); ctx.lineTo(-9, -40);
        ctx.moveTo(0, -32); ctx.lineTo(9, -40);
        ctx.stroke();
        ctx.restore();
      }
    };

    drawPass(pal.rim, 10.5, 8.0);
    drawPass(makeReliefGradient(ctx, pal, -42, -42, 42, 42), 6.2, 4.4);
    drawPass(pal.hi, 2.2, 1.5);
    ctx.restore();
  });
}

/** FRONTAL_ARMOR ("正前方盔甲"): sculpted metallic golden crescent moon scimitar blade (月亮形弯刀!). */
function drawCrescentBladeYellow(ctx: CanvasRenderingContext2D, pal: MonochromePalette): void {
  withEmbossedShadow(ctx, () => {
    const trace = () => {
      ctx.beginPath();
      ctx.moveTo(36, 20);
      ctx.bezierCurveTo(102, 20, 114, 96, 38, 108);
      ctx.bezierCurveTo(78, 88, 76, 40, 36, 20);
      ctx.closePath();
    };
    trace();
    ctx.fillStyle = makeReliefGradient(ctx, pal, 36, 20, 102, 106);
    ctx.fill();
    ctx.strokeStyle = pal.rim;
    ctx.lineWidth = 3.0;
    ctx.lineJoin = 'round';
    ctx.stroke();

    // Inner bright metallic bevel ridge
    ctx.save();
    trace();
    ctx.clip();
    ctx.beginPath();
    ctx.moveTo(46, 28);
    ctx.bezierCurveTo(88, 44, 88, 84, 48, 100);
    ctx.strokeStyle = pal.hi;
    ctx.globalAlpha = 0.72;
    ctx.lineWidth = 4.5;
    ctx.stroke();
    ctx.restore();
  });
}

/** CAMOUFLAGE ("迷彩装"): sculpted metallic golden layered pine tree (树!). */
function drawTreeYellow(ctx: CanvasRenderingContext2D, pal: MonochromePalette): void {
  withEmbossedShadow(ctx, () => {
    const g = makeReliefGradient(ctx, pal, 28, 18, 98, 108);
    ctx.beginPath();
    ctx.moveTo(64, 18);
    ctx.lineTo(88, 48);
    ctx.lineTo(76, 48);
    ctx.lineTo(96, 72);
    ctx.lineTo(82, 72);
    ctx.lineTo(102, 95);
    ctx.lineTo(72, 95);
    ctx.lineTo(72, 110);
    ctx.lineTo(56, 110);
    ctx.lineTo(56, 95);
    ctx.lineTo(26, 95);
    ctx.lineTo(46, 72);
    ctx.lineTo(32, 72);
    ctx.lineTo(52, 48);
    ctx.lineTo(40, 48);
    ctx.closePath();
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = pal.rim;
    ctx.lineWidth = 2.8;
    ctx.lineJoin = 'round';
    ctx.stroke();

    // Subtle sunlit ridge down tree center-left
    ctx.strokeStyle = pal.hi;
    ctx.globalAlpha = 0.6;
    ctx.lineWidth = 3.0;
    ctx.beginPath();
    ctx.moveTo(62, 26);
    ctx.lineTo(46, 46);
    ctx.moveTo(60, 50);
    ctx.lineTo(40, 70);
    ctx.moveTo(58, 74);
    ctx.lineTo(35, 92);
    ctx.stroke();
  });
}

/** RAINBOW_FRAME ("彩框"): sculpted 3D metallic prismatic beveled double-frame + central turbo star (transparent interior!). */
function drawRainbowFrameEmblem(ctx: CanvasRenderingContext2D, pal: MonochromePalette): void {
  withEmbossedShadow(ctx, () => {
    const traceHollowRect = (m: number, rad: number) => {
      const w = ICON_TEX_SIZE - m * 2;
      ctx.beginPath();
      ctx.moveTo(m + rad, m);
      ctx.lineTo(m + w - rad, m);
      ctx.quadraticCurveTo(m + w, m, m + w, m + rad);
      ctx.lineTo(m + w, m + w - rad);
      ctx.quadraticCurveTo(m + w, m + w, m + w - rad, m + w);
      ctx.lineTo(m + rad, m + w);
      ctx.quadraticCurveTo(m, m + w, m, m + w - rad);
      ctx.lineTo(m, m + rad);
      ctx.quadraticCurveTo(m, m, m + rad, m);
      ctx.closePath();
    };

    // Diagonal sculpted metallic spectrum gradient (rich iridescent sheen, never flat!)
    const prismGrad = ctx.createLinearGradient(22, 22, 106, 106);
    prismGrad.addColorStop(0.0, '#fb7185'); // metallic ruby-rose
    prismGrad.addColorStop(0.22, '#facc15'); // sunlit gold
    prismGrad.addColorStop(0.45, '#34d399'); // emerald chrome
    prismGrad.addColorStop(0.68, '#38bdf8'); // electric azure
    prismGrad.addColorStop(0.88, '#a855f7'); // royal violet
    prismGrad.addColorStop(1.0, '#f43f5e'); // crimson edge

    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    // 1. Primary sculpted hollow prismatic outer frame (transparent interior!)
    traceHollowRect(25, 11);
    ctx.strokeStyle = pal.rim;
    ctx.lineWidth = 17.5;
    ctx.stroke();

    traceHollowRect(25, 11);
    ctx.strokeStyle = prismGrad;
    ctx.lineWidth = 12.2;
    ctx.stroke();

    // Specular metallic highlight thread along outer bevel
    traceHollowRect(23.5, 11);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
    ctx.lineWidth = 2.6;
    ctx.stroke();

    // 2. Crisp recessed inner golden hairline double-frame
    traceHollowRect(40, 7);
    ctx.strokeStyle = pal.rim;
    ctx.lineWidth = 5.4;
    ctx.stroke();

    traceHollowRect(40, 7);
    ctx.strokeStyle = makeReliefGradient(ctx, pal, 40, 40, 88, 88);
    ctx.lineWidth = 2.8;
    ctx.stroke();

    // 3. Sculpted central 4-point metallic turbo prism star
    const cx = 64;
    const cy = 64;
    const outer = 19;
    const inner = 6.5;
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 4;
      const r = i % 2 === 0 ? outer : inner;
      const px = cx + Math.cos(a) * r;
      const py = cy + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = makeRadialRelief(ctx, pal, cx - 2, cy - 2, outer);
    ctx.fill();
    ctx.strokeStyle = pal.rim;
    ctx.lineWidth = 2.6;
    ctx.stroke();

    // 4. Four gleaming beveled corner prism studs
    const cornerStuds: Array<[number, number, string]> = [
      [25, 25, '#fde047'],
      [103, 25, '#34d399'],
      [103, 103, '#38bdf8'],
      [25, 103, '#e879f9'],
    ];
    for (const [sx, sy, col] of cornerStuds) {
      ctx.fillStyle = col;
      ctx.strokeStyle = pal.rim;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(sx, sy - 7.5);
      ctx.lineTo(sx + 7.5, sy);
      ctx.lineTo(sx, sy + 7.5);
      ctx.lineTo(sx - 7.5, sy);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  });
}

/* ============================================================================
 * 3. SILVER-WHITE FAMILY — TACTICAL POWERUPS & SCORE TOKENS
 * ============================================================================ */

/** HELMET ("无敌头盔"): 3D sculpted silver-white military steel helmet (exact 2004!). */
function drawHelmetWhite(ctx: CanvasRenderingContext2D, pal: MonochromePalette): void {
  withEmbossedShadow(ctx, () => {
    ctx.beginPath();
    ctx.moveTo(22, 82);
    ctx.bezierCurveTo(22, 40, 38, 24, 64, 24);
    ctx.bezierCurveTo(90, 24, 106, 40, 106, 78);
    ctx.lineTo(110, 86);
    ctx.quadraticCurveTo(92, 94, 72, 92);
    ctx.lineTo(68, 82);
    ctx.quadraticCurveTo(44, 84, 22, 82);
    ctx.closePath();
    ctx.fillStyle = makeRadialRelief(ctx, pal, 52, 48, 52);
    ctx.fill();
    ctx.strokeStyle = pal.rim;
    ctx.lineWidth = 3.0;
    ctx.lineJoin = 'round';
    ctx.stroke();

    ctx.fillStyle = pal.hi;
    ctx.globalAlpha = 0.85;
    ctx.beginPath();
    ctx.ellipse(50, 44, 13, 6.5, -0.5, 0, Math.PI * 2);
    ctx.fill();
  });
}

/** SHOVEL ("金鹰保护"): 3D sculpted silver-white protective umbrella (exact 2004 screenshot!). */
function drawUmbrellaWhite(ctx: CanvasRenderingContext2D, pal: MonochromePalette): void {
  withEmbossedShadow(ctx, () => {
    // Handle shaft & curved J-hook
    ctx.strokeStyle = pal.rim;
    ctx.lineWidth = 10;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(64, 22);
    ctx.lineTo(64, 96);
    ctx.arc(54, 96, 10, 0, Math.PI, false);
    ctx.stroke();

    ctx.strokeStyle = pal.light;
    ctx.lineWidth = 5;
    ctx.stroke();

    // Sculpted scalloped umbrella canopy dome
    ctx.beginPath();
    ctx.moveTo(20, 68);
    ctx.bezierCurveTo(22, 34, 42, 26, 64, 26);
    ctx.bezierCurveTo(86, 26, 106, 34, 108, 68);
    ctx.quadraticCurveTo(94, 60, 82, 68);
    ctx.quadraticCurveTo(72, 60, 64, 68);
    ctx.quadraticCurveTo(56, 60, 46, 68);
    ctx.quadraticCurveTo(34, 60, 20, 68);
    ctx.closePath();
    ctx.fillStyle = makeRadialRelief(ctx, pal, 54, 42, 52);
    ctx.fill();
    ctx.strokeStyle = pal.rim;
    ctx.lineWidth = 2.8;
    ctx.lineJoin = 'round';
    ctx.stroke();

    // Rib lines
    ctx.strokeStyle = pal.dark;
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(64, 28); ctx.quadraticCurveTo(48, 44, 46, 66);
    ctx.moveTo(64, 28); ctx.quadraticCurveTo(80, 44, 82, 66);
    ctx.stroke();
  });
}

/** SPIDER_WEB ("天网锁定"): 3D sculpted silver-white pentagonal/octagonal spider web (exact 2004!). */
function drawSpiderWebWhite(ctx: CanvasRenderingContext2D, pal: MonochromePalette): void {
  withEmbossedShadow(ctx, () => {
    const cx = 64;
    const cy = 66;
    const spokes = 6;
    const strokeWeb = (color: string, lw: number) => {
      ctx.strokeStyle = color;
      ctx.lineWidth = lw;
      ctx.lineCap = 'round';
      for (let i = 0; i < spokes; i++) {
        const a = -Math.PI / 2 + (i * Math.PI * 2) / spokes;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + Math.cos(a) * 46, cy + Math.sin(a) * 46);
        ctx.stroke();
      }
      for (const r of [14, 28, 42]) {
        ctx.beginPath();
        for (let i = 0; i < spokes; i++) {
          const a1 = -Math.PI / 2 + (i * Math.PI * 2) / spokes;
          const a2 = -Math.PI / 2 + ((i + 1) * Math.PI * 2) / spokes;
          const am = (a1 + a2) * 0.5;
          const x1 = cx + Math.cos(a1) * r;
          const y1 = cy + Math.sin(a1) * r;
          const x2 = cx + Math.cos(a2) * r;
          const y2 = cy + Math.sin(a2) * r;
          const xc = cx + Math.cos(am) * (r * 0.8);
          const yc = cy + Math.sin(am) * (r * 0.8);
          if (i === 0) ctx.moveTo(x1, y1);
          ctx.quadraticCurveTo(xc, yc, x2, y2);
        }
        ctx.closePath();
        ctx.stroke();
      }
    };
    strokeWeb(pal.rim, 6.2);
    strokeWeb(pal.hi, 2.8);
  });
}

/** GRENADE ("超级炸弹"): 3D sculpted silver-white pineapple fragmentation grenade (exact 2004!). */
function drawGrenadeWhite(ctx: CanvasRenderingContext2D, pal: MonochromePalette): void {
  withEmbossedShadow(ctx, () => {
    // Lever & pin ring
    ctx.strokeStyle = pal.rim;
    ctx.lineWidth = 8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(64, 24);
    ctx.lineTo(84, 24);
    ctx.quadraticCurveTo(98, 32, 94, 66);
    ctx.stroke();
    ctx.strokeStyle = pal.light;
    ctx.lineWidth = 4;
    ctx.stroke();

    ctx.strokeStyle = pal.rim;
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.arc(41, 29, 10, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = pal.hi;
    ctx.lineWidth = 3.2;
    ctx.stroke();

    // Fuse top
    ctx.fillStyle = pal.mid;
    ctx.strokeStyle = pal.rim;
    ctx.lineWidth = 2.6;
    ctx.fillRect(53, 20, 22, 16);
    ctx.strokeRect(53, 20, 22, 16);

    // Sculpted silver-white oval body with waffle grooves
    ctx.beginPath();
    ctx.ellipse(64, 74, 30, 35, 0, 0, Math.PI * 2);
    ctx.fillStyle = makeRadialRelief(ctx, pal, 54, 60, 38);
    ctx.fill();

    ctx.save();
    ctx.clip();
    ctx.strokeStyle = pal.dark;
    ctx.lineWidth = 2.8;
    for (const gy of [52, 66, 80, 94]) {
      ctx.beginPath(); ctx.moveTo(30, gy); ctx.lineTo(98, gy); ctx.stroke();
    }
    for (const gx of [48, 64, 80]) {
      ctx.beginPath(); ctx.moveTo(gx, 38); ctx.lineTo(gx, 110); ctx.stroke();
    }
    ctx.restore();

    ctx.strokeStyle = pal.rim;
    ctx.lineWidth = 3.0;
    ctx.beginPath();
    ctx.ellipse(64, 74, 30, 35, 0, 0, Math.PI * 2);
    ctx.stroke();
  });
}

/** EXTRA_LIFE ("增加坦克数目"): 3D sculpted silver-white side-profile tank (exact 2004!). */
function drawLifeTankWhite(ctx: CanvasRenderingContext2D, pal: MonochromePalette): void {
  withEmbossedShadow(ctx, () => {
    const g = makeReliefGradient(ctx, pal, 24, 36, 104, 96);
    ctx.strokeStyle = pal.rim;
    ctx.lineWidth = 2.8;
    ctx.lineJoin = 'round';

    // Long barrel pointing right
    ctx.fillStyle = g;
    ctx.fillRect(68, 43, 38, 9);
    ctx.strokeRect(68, 43, 38, 9);

    // Turret dome
    ctx.beginPath();
    ctx.moveTo(42, 38);
    ctx.lineTo(74, 38);
    ctx.lineTo(80, 58);
    ctx.lineTo(36, 58);
    ctx.closePath();
    ctx.fillStyle = g;
    ctx.fill();
    ctx.stroke();

    // Sloped hull
    ctx.beginPath();
    ctx.moveTo(22, 58);
    ctx.lineTo(98, 58);
    ctx.lineTo(106, 74);
    ctx.lineTo(18, 74);
    ctx.closePath();
    ctx.fillStyle = g;
    ctx.fill();
    ctx.stroke();

    // Treads + 4 sculpted road wheels
    ctx.beginPath();
    ctx.roundRect(20, 74, 86, 22, 11);
    ctx.fillStyle = pal.dark;
    ctx.fill();
    ctx.stroke();

    for (const wx of [33, 53, 73, 93]) {
      ctx.beginPath();
      ctx.arc(wx, 85, 6.5, 0, Math.PI * 2);
      ctx.fillStyle = pal.hi;
      ctx.fill();
      ctx.strokeStyle = pal.rim;
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  });
}

/** GOLDEN_EAGLE ("金鹰基地+1命"): 3D sculpted gleaming silver-white spread-wing eagle! */
function drawEagleWhite(ctx: CanvasRenderingContext2D, pal: MonochromePalette): void {
  withEmbossedShadow(ctx, () => {
    ctx.beginPath();
    ctx.moveTo(64, 20);
    ctx.lineTo(72, 29);
    ctx.lineTo(70, 41);
    ctx.lineTo(108, 32);
    ctx.lineTo(104, 46);
    ctx.lineTo(95, 50);
    ctx.lineTo(101, 60);
    ctx.lineTo(90, 65);
    ctx.lineTo(94, 75);
    ctx.lineTo(78, 80);
    ctx.lineTo(74, 90);
    ctx.lineTo(81, 104);
    ctx.lineTo(70, 100);
    ctx.lineTo(64, 109);
    ctx.lineTo(58, 100);
    ctx.lineTo(47, 104);
    ctx.lineTo(54, 90);
    ctx.lineTo(50, 80);
    ctx.lineTo(34, 75);
    ctx.lineTo(38, 65);
    ctx.lineTo(27, 60);
    ctx.lineTo(33, 50);
    ctx.lineTo(24, 46);
    ctx.lineTo(20, 32);
    ctx.lineTo(58, 41);
    ctx.lineTo(56, 29);
    ctx.closePath();
    ctx.fillStyle = makeReliefGradient(ctx, pal, 24, 20, 104, 108);
    ctx.fill();
    ctx.strokeStyle = pal.rim;
    ctx.lineWidth = 2.8;
    ctx.lineJoin = 'round';
    ctx.stroke();
  });
}

/** FIRE_EXTINGUISHER ("灭火器"): 3D sculpted silver-white pressurized cylinder + hose + spray horn. */
function drawExtinguisherWhite(ctx: CanvasRenderingContext2D, pal: MonochromePalette): void {
  withEmbossedShadow(ctx, () => {
    // Hose & nozzle on left
    ctx.strokeStyle = pal.rim;
    ctx.lineWidth = 9;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(68, 30);
    ctx.quadraticCurveTo(44, 26, 38, 44);
    ctx.stroke();
    ctx.strokeStyle = pal.light;
    ctx.lineWidth = 4.5;
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(44, 41);
    ctx.lineTo(24, 30);
    ctx.lineTo(20, 46);
    ctx.lineTo(41, 49);
    ctx.closePath();
    ctx.fillStyle = pal.light;
    ctx.fill();
    ctx.strokeStyle = pal.rim;
    ctx.lineWidth = 2.6;
    ctx.stroke();

    // Cylinder
    const cylGrad = ctx.createLinearGradient(50, 0, 94, 0);
    cylGrad.addColorStop(0, pal.dark);
    cylGrad.addColorStop(0.32, pal.hi);
    cylGrad.addColorStop(0.65, pal.mid);
    cylGrad.addColorStop(1, pal.dark);
    ctx.fillStyle = cylGrad;
    ctx.beginPath();
    ctx.moveTo(50, 50);
    ctx.quadraticCurveTo(50, 35, 72, 35);
    ctx.quadraticCurveTo(94, 35, 94, 50);
    ctx.lineTo(94, 104);
    ctx.quadraticCurveTo(94, 110, 88, 110);
    ctx.lineTo(56, 110);
    ctx.quadraticCurveTo(50, 110, 50, 104);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = pal.rim;
    ctx.lineWidth = 2.8;
    ctx.stroke();

    // Trigger handle on top
    ctx.strokeStyle = pal.rim;
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(64, 24); ctx.lineTo(94, 17);
    ctx.moveTo(74, 29); ctx.lineTo(96, 29);
    ctx.stroke();
    ctx.strokeStyle = pal.hi;
    ctx.lineWidth = 3.5;
    ctx.stroke();
  });
}

/** MINE_SWEEPER ("扫雷仪"): 3D sculpted silver-white sonar radar disc with sweep needle & blips. */
function drawRadarWhite(ctx: CanvasRenderingContext2D, pal: MonochromePalette): void {
  withEmbossedShadow(ctx, () => {
    const cx = 64;
    const cy = 64;
    const r = 42;

    // Outer metallic ring & concentric rings
    ctx.strokeStyle = pal.rim;
    ctx.lineWidth = 7.5;
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = pal.hi;
    ctx.lineWidth = 3.5;
    ctx.stroke();

    // Translucent sweep wedge
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, r - 2, -Math.PI * 0.62, -Math.PI * 0.08);
    ctx.closePath();
    ctx.fillStyle = 'rgba(241, 245, 249, 0.45)';
    ctx.fill();

    // Crosshairs & inner ring
    ctx.strokeStyle = pal.rim;
    ctx.lineWidth = 4.6;
    ctx.beginPath();
    ctx.arc(cx, cy, 22, 0, Math.PI * 2);
    ctx.moveTo(cx - r, cy); ctx.lineTo(cx + r, cy);
    ctx.moveTo(cx, cy - r); ctx.lineTo(cx, cy + r);
    ctx.stroke();

    ctx.strokeStyle = pal.light;
    ctx.lineWidth = 2.0;
    ctx.stroke();

    // Sweep beam + 2 bright ping dots
    ctx.strokeStyle = pal.hi;
    ctx.lineWidth = 3.8;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(-Math.PI * 0.08) * r, cy + Math.sin(-Math.PI * 0.08) * r);
    ctx.stroke();

    for (const [bx, by] of [[80, 44], [46, 80]]) {
      ctx.fillStyle = pal.hi;
      ctx.strokeStyle = pal.rim;
      ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.arc(bx, by, 5.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }
  });
}

/** SCORE_200 / 500 / 1000 / 2000: exact 2004 typography (large leading digit + compact trailing zeros!). */
function drawScoreTokenWhite(
  ctx: CanvasRenderingContext2D,
  pal: MonochromePalette,
  lead: string,
  zeros: string,
): void {
  withEmbossedShadow(ctx, () => {
    ctx.save();
    ctx.textBaseline = 'alphabetic';
    const isFourDigits = zeros.length >= 3;
    const leadSize = isFourDigits ? 54 : 62;
    const zeroSize = isFourDigits ? 28 : 34;

    ctx.font = `900 ${leadSize}px "Arial Black", Impact, system-ui, sans-serif`;
    const leadW = ctx.measureText(lead).width;
    ctx.font = `900 ${zeroSize}px "Arial Black", Impact, system-ui, sans-serif`;
    const zeroW = ctx.measureText(zeros).width;

    const totalW = leadW + zeroW - 2;
    const startX = (ICON_TEX_SIZE - totalW) * 0.5;
    const baseY = 86;

    const grad = makeReliefGradient(ctx, pal, 24, 34, 96, 92);

    // Leading large digit
    ctx.font = `900 ${leadSize}px "Arial Black", Impact, system-ui, sans-serif`;
    ctx.lineJoin = 'round';
    ctx.strokeStyle = pal.rim;
    ctx.lineWidth = 7;
    ctx.strokeText(lead, startX, baseY);
    ctx.fillStyle = grad;
    ctx.fillText(lead, startX, baseY);

    // Trailing compact zeros
    ctx.font = `900 ${zeroSize}px "Arial Black", Impact, system-ui, sans-serif`;
    ctx.strokeStyle = pal.rim;
    ctx.lineWidth = 5.5;
    ctx.strokeText(zeros, startX + leadW - 2, baseY);
    ctx.fillStyle = grad;
    ctx.fillText(zeros, startX + leadW - 2, baseY);
    ctx.restore();
  });
}

function bakePickupIcon(kind: PickupKind): HTMLCanvasElement {
  const { canvas, ctx } = makeOffscreen();
  const family = getPickupColorFamily(kind);
  const pal = PALETTES[family];
  const frameStyle = getPickupFrameStyle(kind);

  // 1. Draw delicate 2004 transparent-interior frame first
  draw2004Frame(ctx, pal, frameStyle);

  // 2. Draw crisp 3D sculpted monochrome silhouette inside
  switch (kind) {
    // RED — Weapons & Ammo
    case 'AMMO_CRATE':
      drawAmmoClusterRed(ctx, pal);
      break;
    case 'MACHINE_GUN':
      drawMachineGunRed(ctx, pal);
      break;
    case 'FLAME_SHELL':
      drawFlameRed(ctx, pal);
      break;
    case 'AP_SHELL':
      drawApShellRed(ctx, pal);
      break;
    case 'HE_SHELL':
      drawHeBurstRed(ctx, pal);
      break;
    case 'MINE':
      drawMineRed(ctx, pal);
      break;

    // YELLOW — Self Upgrades & 4 Equipment
    case 'ARMOR_UP':
      drawArmorHeartYellow(ctx, pal);
      break;
    case 'UPGRADE_SPEED':
      drawSpeedChevronsYellow(ctx, pal);
      break;
    case 'UPGRADE_PRIMARY':
      drawFirepowerShellsYellow(ctx, pal);
      break;
    case 'SUPER_STAR':
      drawSuperStarYellow(ctx, pal);
      break;
    case 'AMPHIBIOUS':
      drawWavesYellow(ctx, pal);
      break;
    case 'SNOW_TREADS':
      drawSnowflakeYellow(ctx, pal);
      break;
    case 'FRONTAL_ARMOR':
      drawCrescentBladeYellow(ctx, pal);
      break;
    case 'CAMOUFLAGE':
      drawTreeYellow(ctx, pal);
      break;
    case 'RAINBOW_FRAME':
      drawRainbowFrameEmblem(ctx, pal);
      break;

    // SILVER-WHITE — Tactical Powerups & Score Tokens
    case 'HELMET':
      drawHelmetWhite(ctx, pal);
      break;
    case 'SHOVEL':
      drawUmbrellaWhite(ctx, pal);
      break;
    case 'SPIDER_WEB':
      drawSpiderWebWhite(ctx, pal);
      break;
    case 'GRENADE':
      drawGrenadeWhite(ctx, pal);
      break;
    case 'EXTRA_LIFE':
      drawLifeTankWhite(ctx, pal);
      break;
    case 'GOLDEN_EAGLE':
      drawEagleWhite(ctx, pal);
      break;
    case 'FIRE_EXTINGUISHER':
      drawExtinguisherWhite(ctx, pal);
      break;
    case 'MINE_SWEEPER':
      drawRadarWhite(ctx, pal);
      break;
    case 'SCORE_200':
      drawScoreTokenWhite(ctx, pal, '2', '00');
      break;
    case 'SCORE_500':
      drawScoreTokenWhite(ctx, pal, '5', '00');
      break;
    case 'SCORE_1000':
      drawScoreTokenWhite(ctx, pal, '1', '000');
      break;
    case 'SCORE_2000':
      drawScoreTokenWhite(ctx, pal, '2', '000');
      break;
  }

  return canvas;
}

/** Returns cached 128x128 authentic Tank 2004 3D sculpted monochrome pickup icon (transparent interior). */
export function getPickupIconTexture(kind: PickupKind): HTMLCanvasElement {
  let cached = iconCache.get(kind);
  if (!cached) {
    cached = bakePickupIcon(kind);
    iconCache.set(kind, cached);
  }
  return cached;
}
