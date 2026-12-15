import { yawToForward } from '../sim/constants.ts';
import type {
  CellSnapshot3D,
  GroundStyle3D,
  LevelDefinition3D,
  PickupSnapshot3D,
  Snapshot3D,
  TileType3D,
} from '../sim/types.ts';

const RADAR_WIDTH = 216;
const RADAR_HEIGHT = 144;

export const TERRAIN_RADAR_COLORS: Record<TileType3D, string> = {
  EMPTY: '#252c26',
  BRICK: '#cf6140',
  REINFORCED_BRICK: '#8c949e',
  STEEL: '#d4dde8',
  ENERGY_WALL: '#35e4ff',
  RIVER: '#2f8ae0',
  FOREST: '#319147',
  SNOW: '#e4f1fa',
  BASE_EAGLE: '#f7c945',
};

function charToTileType(ch: string): TileType3D {
  switch (ch) {
    case 'B':
      return 'BRICK';
    case 'R':
      return 'REINFORCED_BRICK';
    case 'S':
      return 'STEEL';
    case 'E':
      return 'ENERGY_WALL';
    case 'W':
      return 'RIVER';
    case 'F':
      return 'FOREST';
    case 'I':
      return 'SNOW';
    case 'Q':
      return 'BASE_EAGLE';
    default:
      return 'EMPTY';
  }
}

function getGroundRadarColor(groundStyle: GroundStyle3D): string {
  const hex = groundStyle.baseColor;
  if (hex && hex.startsWith('#') && hex.length === 7) {
    const r = parseInt(hex.slice(1, 3), 16);
    const g = parseInt(hex.slice(3, 5), 16);
    const b = parseInt(hex.slice(5, 7), 16);
    if (!Number.isNaN(r) && !Number.isNaN(g) && !Number.isNaN(b)) {
      const dr = Math.max(18, Math.min(82, Math.round(r * 0.28)));
      const dg = Math.max(20, Math.min(84, Math.round(g * 0.29)));
      const db = Math.max(18, Math.min(86, Math.round(b * 0.28)));
      return `rgb(${dr}, ${dg}, ${db})`;
    }
  }
  return '#363a33';
}

function getPickupRadarColor(pickup: PickupSnapshot3D): { fill: string; glow: string } {
  if (pickup.kind === 'RAINBOW_FRAME' || pickup.rarity === 'T4') {
    return { fill: '#ffd748', glow: 'rgba(255, 215, 72, 0.55)' };
  }
  if (pickup.category === 'WEAPON') {
    return { fill: '#43dcff', glow: 'rgba(67, 220, 255, 0.48)' };
  }
  if (pickup.category === 'EQUIPMENT' || pickup.rarity === 'T3') {
    return { fill: '#c87cff', glow: 'rgba(200, 124, 255, 0.5)' };
  }
  if (pickup.rarity === 'T2') {
    return { fill: '#5cb8ff', glow: 'rgba(92, 184, 255, 0.46)' };
  }
  return { fill: '#4eff96', glow: 'rgba(78, 255, 150, 0.46)' };
}

/**
 * Renders a crisp 2D minimap thumbnail for a LevelDefinition3D (used on Title/Stage cards).
 */
export function renderLevelThumbnail(
  canvas: HTMLCanvasElement,
  level: LevelDefinition3D,
  width?: number,
  height?: number,
): void {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const w = width ?? (canvas.clientWidth || 192);
  const h = height ?? (canvas.clientHeight || 126);
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.save();
  ctx.scale(dpr, dpr);

  const ground = getGroundRadarColor(level.groundStyle);
  ctx.fillStyle = ground;
  ctx.fillRect(0, 0, w, h);

  const cw = w / level.cols;
  const ch = h / level.rows;

  for (let row = 0; row < level.rows; row++) {
    const line = level.grid[row] ?? '';
    for (let col = 0; col < level.cols; col++) {
      const tile = charToTileType(line[col] ?? '.');
      if (tile === 'EMPTY') continue;
      ctx.fillStyle = TERRAIN_RADAR_COLORS[tile];
      ctx.fillRect(
        col * cw,
        row * ch,
        Math.ceil(cw + 0.2),
        Math.ceil(ch + 0.2),
      );
    }
  }

  // Highlight Golden Eagle HQ & Player Spawn
  const bx = (level.baseGrid.col + 1) * cw;
  const by = (level.baseGrid.row + 1) * ch;
  ctx.fillStyle = '#ffe26a';
  ctx.beginPath();
  ctx.arc(bx, by, 4.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#5c3c00';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  const px = (level.playerSpawn.col + 0.5) * cw;
  const py = (level.playerSpawn.row + 0.5) * ch;
  ctx.fillStyle = '#42ff8c';
  ctx.beginPath();
  ctx.arc(px, py, 3.2, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

/**
 * Top-right live 2D Tactical Radar Minimap (216x144 HiDPI canvas):
 * - Caches terrain onto an offscreen canvas, updating incrementally on `mapRevision`
 * - Draws player position + hull heading + translucent green camera FOV cone
 * - Draws pulsing Golden Eagle HQ, red enemy triangles, and bright orange fire zones
 */
export class RadarMinimap {
  private readonly root: HTMLDivElement;
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly terrainCache: HTMLCanvasElement;
  private readonly terrainCtx: CanvasRenderingContext2D;
  private readonly headerLabel: HTMLSpanElement;

  private dpr = 1;
  private cachedLevelId = '';
  private cachedRevision = -1;
  private visible = false;

  constructor(container: HTMLElement) {
    this.root = document.createElement('div');
    this.root.className = 'hud-radar-bezel';

    const header = document.createElement('div');
    header.className = 'hud-radar-header';
    this.headerLabel = document.createElement('span');
    this.headerLabel.textContent = 'RADAR · N↑';
    const liveDot = document.createElement('span');
    liveDot.className = 'hud-radar-live-dot';
    header.appendChild(this.headerLabel);
    header.appendChild(liveDot);

    this.canvas = document.createElement('canvas');
    this.canvas.className = 'hud-radar-canvas';
    this.canvas.style.width = `${RADAR_WIDTH}px`;
    this.canvas.style.height = `${RADAR_HEIGHT}px`;

    const ctx = this.canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Failed to create RadarMinimap 2D context');
    }
    this.ctx = ctx;

    this.terrainCache = document.createElement('canvas');
    const tCtx = this.terrainCache.getContext('2d');
    if (!tCtx) {
      throw new Error('Failed to create RadarMinimap offscreen terrain cache');
    }
    this.terrainCtx = tCtx;

    this.setupHiDpi();

    this.root.appendChild(header);
    this.root.appendChild(this.canvas);
    container.appendChild(this.root);
  }

  private setupHiDpi(): void {
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    const pw = Math.round(RADAR_WIDTH * this.dpr);
    const ph = Math.round(RADAR_HEIGHT * this.dpr);
    this.canvas.width = pw;
    this.canvas.height = ph;
    this.terrainCache.width = pw;
    this.terrainCache.height = ph;
  }

  update(snapshot: Snapshot3D, cameraYaw: number, cameraFovRad = 1.05): void {
    const shouldShow =
      snapshot.status === 'PLAYING' || snapshot.status === 'PAUSED';
    if (shouldShow !== this.visible) {
      this.visible = shouldShow;
      this.root.style.display = shouldShow ? 'flex' : 'none';
    }
    if (!shouldShow) return;

    // Rebuild or incrementally patch cached terrain when level or mapRevision changes
    if (snapshot.levelId !== this.cachedLevelId) {
      this.cachedLevelId = snapshot.levelId;
      this.cachedRevision = snapshot.mapRevision;
      this.rebuildFullTerrainCache(snapshot);
    } else if (snapshot.mapRevision !== this.cachedRevision) {
      this.cachedRevision = snapshot.mapRevision;
      if (snapshot.dirtyCells.length > 0 && snapshot.dirtyCells.length < 180) {
        this.patchDirtyCells(snapshot, snapshot.dirtyCells);
      } else {
        this.rebuildFullTerrainCache(snapshot);
      }
    }

    const ctx = this.ctx;
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(this.terrainCache, 0, 0);
    ctx.scale(this.dpr, this.dpr);

    const sx = RADAR_WIDTH / Math.max(1, snapshot.worldWidth);
    const sz = RADAR_HEIGHT / Math.max(1, snapshot.worldDepth);

    // Subtle military grid overlay
    ctx.strokeStyle = 'rgba(180, 230, 195, 0.08)';
    ctx.lineWidth = 0.75;
    for (let i = 1; i < 4; i++) {
      const gx = (RADAR_WIDTH * i) / 4;
      ctx.beginPath();
      ctx.moveTo(gx, 0);
      ctx.lineTo(gx, RADAR_HEIGHT);
      ctx.stroke();
    }
    for (let j = 1; j < 3; j++) {
      const gy = (RADAR_HEIGHT * j) / 3;
      ctx.beginPath();
      ctx.moveTo(0, gy);
      ctx.lineTo(RADAR_WIDTH, gy);
      ctx.stroke();
    }

    // 1. Active Fire Zones (bright orange flickering dots)
    if (snapshot.fireZones.length > 0) {
      const pulse = 0.72 + 0.28 * Math.sin(snapshot.timeSec * 14);
      for (const f of snapshot.fireZones) {
        const fx = f.x * sx;
        const fy = f.z * sz;
        ctx.fillStyle = `rgba(255, 128, 24, ${(0.75 * pulse).toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(fx, fy, 2.3, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 1b. Active Pickups (crisp colored glowing diamonds by category/rarity)
    if (snapshot.pickups.length > 0) {
      const pickupPulse = 0.65 + 0.35 * Math.sin(snapshot.timeSec * 6.4);
      for (const p of snapshot.pickups) {
        const px = p.x * sx;
        const py = p.z * sz;
        const { fill, glow } = getPickupRadarColor(p);

        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(px, py, 3.4 + pickupPulse * 1.1, 0, Math.PI * 2);
        ctx.fill();

        const r = p.rarity === 'T4' ? 3.1 : 2.5;
        ctx.fillStyle = fill;
        ctx.beginPath();
        ctx.moveTo(px, py - r);
        ctx.lineTo(px + r, py);
        ctx.lineTo(px, py + r);
        ctx.lineTo(px - r, py);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = 'rgba(8, 12, 14, 0.78)';
        ctx.lineWidth = 0.8;
        ctx.stroke();
      }
    }

    // 1c. Mines (player amber dots + pulsing red warning dots for revealed enemy mines)
    if (snapshot.mines.length > 0) {
      const warnPulse = 0.5 + 0.5 * Math.sin(snapshot.timeSec * 11.5);
      for (const m of snapshot.mines) {
        const mx = m.x * sx;
        const my = m.z * sz;
        if (m.ownerTeam === 'PLAYER') {
          ctx.fillStyle = m.armed
            ? 'rgba(247, 192, 68, 0.88)'
            : 'rgba(247, 192, 68, 0.45)';
          ctx.beginPath();
          ctx.arc(mx, my, 2.0, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = 'rgba(46, 28, 0, 0.75)';
          ctx.lineWidth = 0.7;
          ctx.stroke();
        } else if (m.revealed) {
          ctx.strokeStyle = `rgba(255, 62, 62, ${(0.35 + warnPulse * 0.65).toFixed(2)})`;
          ctx.lineWidth = 1.25;
          ctx.beginPath();
          ctx.arc(mx, my, 3.0 + warnPulse * 2.2, 0, Math.PI * 2);
          ctx.stroke();

          ctx.fillStyle = warnPulse > 0.45 ? '#ff3a3a' : '#ff8c52';
          ctx.beginPath();
          ctx.arc(mx, my, 2.1, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#330202';
          ctx.lineWidth = 0.7;
          ctx.stroke();
        }
      }
    }

    // 2. Golden Eagle HQ marker (pulsing gold emblem + cyan-steel border when fortified)
    {
      const bx = snapshot.base.x * sx;
      const by = snapshot.base.z * sz;
      const pulse = 0.5 + 0.5 * Math.sin(snapshot.timeSec * 5.2);
      if (snapshot.base.alive) {
        if (snapshot.baseFortifiedTimer > 0) {
          const fortPulse = 0.5 + 0.5 * Math.sin(snapshot.timeSec * 8.0);
          const halfBox = 7.4 + fortPulse * 1.1;
          ctx.strokeStyle = `rgba(92, 240, 255, ${(0.55 + fortPulse * 0.45).toFixed(2)})`;
          ctx.lineWidth = 2.0;
          ctx.strokeRect(
            bx - halfBox,
            by - halfBox,
            halfBox * 2,
            halfBox * 2,
          );
          ctx.strokeStyle = 'rgba(210, 244, 255, 0.85)';
          ctx.lineWidth = 0.85;
          ctx.strokeRect(
            bx - halfBox + 1.5,
            by - halfBox + 1.5,
            (halfBox - 1.5) * 2,
            (halfBox - 1.5) * 2,
          );
        }

        ctx.strokeStyle = `rgba(255, 214, 72, ${(0.35 + pulse * 0.45).toFixed(2)})`;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(bx, by, 5.2 + pulse * 2.4, 0, Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = '#ffd644';
        ctx.beginPath();
        ctx.moveTo(bx, by - 4.4);
        ctx.lineTo(bx + 4.4, by);
        ctx.lineTo(bx, by + 4.4);
        ctx.lineTo(bx - 4.4, by);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#3b2400';
        ctx.lineWidth = 1;
        ctx.stroke();
      } else {
        ctx.strokeStyle = '#ff4b4b';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(bx - 3.5, by - 3.5);
        ctx.lineTo(bx + 3.5, by + 3.5);
        ctx.moveTo(bx + 3.5, by - 3.5);
        ctx.lineTo(bx - 3.5, by + 3.5);
        ctx.stroke();
      }
    }

    // 3. Enemy Red Directional Triangles
    for (const enemy of snapshot.enemies) {
      if (!enemy.alive) continue;
      const ex = enemy.x * sx;
      const ey = enemy.z * sz;
      const fwd = yawToForward(enemy.turretYaw);
      const angle = Math.atan2(fwd.z, fwd.x);

      ctx.save();
      ctx.translate(ex, ey);
      ctx.rotate(angle);
      ctx.fillStyle = enemy.isElite ? '#ff3878' : '#ff4646';
      ctx.strokeStyle = '#300505';
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.moveTo(4.6, 0);
      ctx.lineTo(-3.4, -3.1);
      ctx.lineTo(-2.1, 0);
      ctx.lineTo(-3.4, 3.1);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // 4. Player Camera FOV Cone + Live Tank Dot & Heading Arrow
    if (snapshot.player.alive) {
      const px = snapshot.player.x * sx;
      const py = snapshot.player.z * sz;

      // Camera FOV cone
      const camFwd = yawToForward(cameraYaw);
      const camAngle = Math.atan2(camFwd.z, camFwd.x);
      const halfFov = Math.max(0.32, Math.min(0.85, cameraFovRad * 0.52));
      const coneLen = 44;

      const grad = ctx.createRadialGradient(px, py, 2, px, py, coneLen);
      grad.addColorStop(0, 'rgba(72, 255, 148, 0.34)');
      grad.addColorStop(1, 'rgba(72, 255, 148, 0.02)');

      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.arc(px, py, coneLen, camAngle - halfFov, camAngle + halfFov);
      ctx.closePath();
      ctx.fill();

      // Player hull heading arrow
      const hullFwd = yawToForward(snapshot.player.hullYaw);
      const hullAngle = Math.atan2(hullFwd.z, hullFwd.x);
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(hullAngle);
      ctx.fillStyle = '#48ff94';
      ctx.strokeStyle = '#063318';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(5.6, 0);
      ctx.lineTo(-3.6, -3.5);
      ctx.lineTo(-2.0, 0);
      ctx.lineTo(-3.6, 3.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    ctx.restore();
  }

  private rebuildFullTerrainCache(snapshot: Snapshot3D): void {
    const tCtx = this.terrainCtx;
    tCtx.save();
    tCtx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    tCtx.fillStyle = getGroundRadarColor(snapshot.groundStyle);
    tCtx.fillRect(0, 0, RADAR_WIDTH, RADAR_HEIGHT);

    const cw = RADAR_WIDTH / Math.max(1, snapshot.cols);
    const ch = RADAR_HEIGHT / Math.max(1, snapshot.rows);

    for (const cell of snapshot.cells) {
      if (cell.type === 'EMPTY') continue;
      this.drawTerrainCell(tCtx, cell, cw, ch, snapshot);
    }

    tCtx.restore();
  }

  private patchDirtyCells(
    snapshot: Snapshot3D,
    dirtyCells: readonly CellSnapshot3D[],
  ): void {
    const tCtx = this.terrainCtx;
    const groundColor = getGroundRadarColor(snapshot.groundStyle);
    const cw = RADAR_WIDTH / Math.max(1, snapshot.cols);
    const ch = RADAR_HEIGHT / Math.max(1, snapshot.rows);

    tCtx.save();
    tCtx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

    for (const cell of dirtyCells) {
      const x = cell.col * cw;
      const y = cell.row * ch;
      tCtx.fillStyle = groundColor;
      tCtx.fillRect(x, y, cw + 0.25, ch + 0.25);

      if (cell.type !== 'EMPTY') {
        this.drawTerrainCell(tCtx, cell, cw, ch, snapshot);
      }
    }

    tCtx.restore();
  }

  private drawTerrainCell(
    tCtx: CanvasRenderingContext2D,
    cell: CellSnapshot3D,
    cw: number,
    ch: number,
    snapshot: Snapshot3D,
  ): void {
    const x = cell.col * cw;
    const y = cell.row * ch;

    if (cell.type === 'BRICK' || cell.type === 'REINFORCED_BRICK') {
      if (cell.subMask === 0) {
        tCtx.fillStyle = getGroundRadarColor(snapshot.groundStyle);
        tCtx.fillRect(x, y, cw + 0.2, ch + 0.2);
        return;
      }
      // Show subtle darkening if upper layer or sub-voxels are chipped away
      const hasUpper = (cell.subMask & 0xf0) !== 0;
      tCtx.fillStyle =
        cell.type === 'BRICK'
          ? hasUpper
            ? TERRAIN_RADAR_COLORS.BRICK
            : '#99472e'
          : hasUpper
            ? TERRAIN_RADAR_COLORS.REINFORCED_BRICK
            : '#68707a';
      tCtx.fillRect(x, y, Math.ceil(cw + 0.2), Math.ceil(ch + 0.2));
      return;
    }

    if (cell.scorched && cell.type === 'FOREST') {
      tCtx.fillStyle = '#4c463c';
    } else {
      tCtx.fillStyle = TERRAIN_RADAR_COLORS[cell.type];
    }
    tCtx.fillRect(x, y, Math.ceil(cw + 0.2), Math.ceil(ch + 0.2));
  }

  dispose(): void {
    this.root.remove();
  }
}
