import type { GameEvent, GameSnapshot, IRenderer, TileType } from '../core/types';
import { HDAssetStore } from './AssetLoader';
import { Effects2D } from './Effects2D';
import {
  GROUND_TILE_SIZE,
  getStageGroundColor,
  getStageGroundTile,
} from './GroundThemes';
import { drawProjectile, drawTank } from './TankSprites';
import {
  TileTextureAtlas,
  drawBaseEagleHD,
  drawBurningOverlayHD,
  drawEnergyWallHD,
  drawFireZoneHD,
  drawMineHD,
  drawPickupCrateHD,
  drawPickupForestBeaconHD,
  drawRiverHD,
  drawSnowHD,
  hash2D,
} from './TileSprites';

function isElevatedWall(type: TileType): boolean {
  return (
    type === 'BRICK' ||
    type === 'REINFORCED_BRICK' ||
    type === 'STEEL' ||
    type === 'ENERGY_WALL'
  );
}

/**
 * High-resolution HTML5 Canvas 2D military renderer implementing Core's IRenderer.
 * Uses pre-baked 64x64 HD offscreen textures with smooth high-quality Retina scaling,
 * 2.5D southeast directional wall shadows, neighbor-aware riverbanks, and strict
 * canopy-over-tanks pass ordering:
 *   1. Ground Earth / Snow / Scorched Forest / Neighbor-aware River / Forest Undergrowth Shadow
 *   2. 2.5D Directional SE Drop Shadows from elevated walls & Eagle HQ
 *   3. Solid Walls (Brick, 3-stage Reinforced Brick, Brushed Steel, Pulsing Energy) & Eagle HQ
 *   3.2 Compact Single-Type Concealed Landmines (under tanks & forest canopy; hidden enemy mines omitted!)
 *   3.6 All 21 Bright Sunlit Pickup Crates (AFTER walls so crates on brick/river tiles are visible!)
 *   4. High-Detail Military Tanks (with enemy camo stealth, elite flash, spider web, 5-bar+half shield) & Projectiles
 *   5. Organic Overhanging Dense Forest Canopy (OVER tanks!) + Hidden-in-Woods Pickup Glints + Active Fire Zones
 *   6. Non-Shaking 2D Military Effects (explosions, warp streaks, HQ guardian waves, web/sonar/foam pulses)
 */
/**
 * Renders a chipped BRICK / REINFORCED_BRICK cell with authentic staggered missing-brick
 * masonry silhouettes (NEVER straight laser-cut squares!) plus scattered fallen rubble chips.
 * Uses deterministic per-cell `hash2D` offsets so each damaged wall shows organic jagged
 * brick courses where individual bricks were blasted out while staying 100% seamless with
 * neighboring intact wall cells.
 */
function drawSubQuadrantWall(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement | HTMLCanvasElement,
  x: number,
  y: number,
  cellSize: number,
  col: number,
  row: number,
  subMask: number,
  isReinforced: boolean,
): void {
  const mask = subMask & 15;
  if (mask === 0) return;
  if (mask === 15) {
    ctx.drawImage(img, x, y, cellSize, cellSize);
    return;
  }

  const half = cellSize * 0.5;
  const courseH = cellSize * 0.25; // 4 authentic brick courses per 16px half-tile

  // 1. Scattered tiny fallen brick rubble crumbs & mortar dust inside blown-out quadrants
  for (let q = 0; q < 4; q++) {
    if ((mask & (1 << q)) !== 0) continue;
    // Only scatter rubble if this empty quadrant borders an intact quadrant
    const hasAdj = (mask & (1 << (q ^ 1))) !== 0 || (mask & (1 << (q ^ 2))) !== 0;
    if (!hasAdj) continue;
    const qx = x + (q & 1) * half;
    const qy = y + ((q >> 1) & 1) * half;
    for (let i = 0; i < 3; i++) {
      const h1 = hash2D(col * 3 + q, row * 3 + i, 17);
      const h2 = hash2D(col * 5 + i, row * 5 + q, 31);
      const rx = qx + 1.2 + h1 * (half - 3.6);
      const ry = qy + 1.2 + h2 * (half - 3.2);
      const rw = 1.6 + (h1 * 1.4);
      const rh = 1.1 + (h2 * 1.0);
      ctx.fillStyle = 'rgba(35, 30, 24, 0.28)';
      ctx.fillRect(rx + 0.6, ry + 0.7, rw, rh);
      ctx.fillStyle = isReinforced
        ? i === 0 ? '#64748b' : '#94a3b8'
        : i === 0 ? '#9a3412' : '#c2410c';
      ctx.fillRect(rx, ry, rw, rh);
    }
  }

  // 2. Build organic staggered-brick masonry clipping rects (4 staggered courses!)
  //    Each brick course snaps seamlessly at intact borders, while exposed broken edges
  //    stagger organically in/out like real individual knocked-out bricks!
  const rects: Array<[number, number, number, number]> = [];
  const topL = (mask & 1) !== 0;
  const topR = (mask & 2) !== 0;
  const botL = (mask & 4) !== 0;
  const botR = (mask & 8) !== 0;

  for (let c = 0; c < 4; c++) {
    const isTopHalf = c < 2;
    const leftIntact = isTopHalf ? topL : botL;
    const rightIntact = isTopHalf ? topR : botR;
    if (!leftIntact && !rightIntact) continue;

    const otherLeft = isTopHalf ? botL : topL;
    const otherRight = isTopHalf ? botR : topR;
    const isExposedHorizEdge =
      (c === 1 && (!botL || !botR)) || (c === 2 && (!topL || !topR));

    const cy = y + c * courseH;
    const hSeed = hash2D(col, row, 41 + c * 13);
    const hSeed2 = hash2D(col, row, 89 + c * 17);

    // Horizontal staggered brick jut/recess along vertical broken boundary (left vs right missing)
    // Odd courses naturally stagger by half a brick!
    const oddStagger = c % 2 === 1 ? 1.8 : -1.2;
    const jitter = (hSeed - 0.5) * 1.8;

    if (leftIntact && rightIntact) {
      // Full width course intact; check if horizontal neighbor course is broken to notch individual bricks!
      if (isExposedHorizEdge) {
        const leftOpen = !otherLeft;
        const rightOpen = !otherRight;
        // Split into 3 staggered brick segments across the width so individual bricks look knocked out!
        const split1 = cellSize * (c % 2 === 0 ? 0.34 : 0.28);
        const split2 = cellSize * (c % 2 === 0 ? 0.68 : 0.72);
        const segs: Array<[number, number, boolean, number]> = [
          [0, split1, leftOpen, (hSeed - 0.35) * 2.4],
          [split1, split2, leftOpen || rightOpen, (hSeed2 - 0.62) * 2.6],
          [split2, cellSize, rightOpen, (0.55 - hSeed) * 2.4],
        ];
        for (const [sx0, sx1, open, delta] of segs) {
          if (!open) {
            rects.push([x + sx0, cy, sx1 - sx0, courseH + 0.15]);
          } else if (c === 1) {
            // Bottom edge of top half exposed -> individual bricks jut down or are missing a bite upward!
            const h = Math.max(1.2, courseH + delta);
            rects.push([x + sx0, cy, sx1 - sx0, h]);
          } else {
            // Top edge of bottom half exposed -> individual bricks jut up or are recessed downward!
            const shift = -delta;
            const h = Math.max(1.2, courseH - shift);
            rects.push([x + sx0, cy + shift, sx1 - sx0, h]);
          }
        }
      } else {
        rects.push([x, cy, cellSize, courseH + 0.15]);
      }
    } else if (leftIntact) {
      // Only LEFT half intact -> ragged stepped right edge (protruding & missing bricks!)
      const rw = Math.max(3.2, Math.min(cellSize - 1.4, half + oddStagger + jitter));
      let ry = cy;
      let rh = courseH + 0.15;
      if (isExposedHorizEdge && !otherLeft) {
        const vDelta = (hSeed2 - 0.45) * 2.2;
        if (c === 1) {
          rh = Math.max(1.4, courseH + vDelta);
        } else {
          ry = cy - vDelta;
          rh = Math.max(1.4, courseH + vDelta);
        }
      }
      // Corner crumble when isolated single quadrant!
      if ((c === 0 && !botL) || (c === 3 && !topL)) {
        const cornerBite = hSeed > 0.55 ? 1.5 : 0;
        rects.push([x, ry, Math.max(3.0, rw - cornerBite), rh]);
      } else {
        rects.push([x, ry, rw, rh]);
      }
    } else if (rightIntact) {
      // Only RIGHT half intact -> ragged stepped left edge!
      const lw = Math.max(3.2, Math.min(cellSize - 1.4, half - oddStagger + jitter));
      const rx = x + cellSize - lw;
      let ry = cy;
      let rh = courseH + 0.15;
      if (isExposedHorizEdge && !otherRight) {
        const vDelta = (hSeed2 - 0.45) * 2.2;
        if (c === 1) {
          rh = Math.max(1.4, courseH + vDelta);
        } else {
          ry = cy - vDelta;
          rh = Math.max(1.4, courseH + vDelta);
        }
      }
      if ((c === 0 && !botR) || (c === 3 && !topR)) {
        const cornerBite = hSeed > 0.55 ? 1.5 : 0;
        rects.push([rx + cornerBite, ry, Math.max(3.0, lw - cornerBite), rh]);
      } else {
        rects.push([rx, ry, lw, rh]);
      }
    }
  }

  if (rects.length === 0) return;

  // 3. Draw dark stepped broken-masonry shadow under-lip for 3D depth on exposed fractures
  ctx.save();
  ctx.fillStyle = isReinforced
    ? 'rgba(24, 34, 48, 0.72)'
    : 'rgba(72, 22, 12, 0.76)';
  for (const [rx, ry, rw, rh] of rects) {
    ctx.fillRect(rx - 0.45, ry - 0.45, rw + 1.15, rh + 1.15);
  }

  // 4. Clip strictly to the staggered individual brick courses and blit the HD wall texture!
  ctx.beginPath();
  for (const [rx, ry, rw, rh] of rects) {
    ctx.rect(rx, ry, rw, rh);
  }
  ctx.clip();
  ctx.drawImage(img, x, y, cellSize, cellSize);

  // Subtle sunlit chip highlight along freshly fractured brick tops
  ctx.fillStyle = isReinforced
    ? 'rgba(226, 232, 240, 0.28)'
    : 'rgba(255, 222, 185, 0.26)';
  for (const [rx, ry, rw] of rects) {
    ctx.fillRect(rx, ry, rw, 0.85);
  }
  ctx.restore();
}

export class CanvasRenderer implements IRenderer {
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly effects = new Effects2D();
  private readonly assets = new HDAssetStore();
  private atlas: TileTextureAtlas | null = null;

  private cssWidth = 0;
  private cssHeight = 0;
  private dpr = 1;
  private animTime = 0;
  private lastTick = -1;
  private lastLevelId = '';

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const context = canvas.getContext('2d', { alpha: false });
    if (!context) {
      throw new Error('Failed to acquire 2D rendering context');
    }
    this.ctx = context;
    this.configureSmoothing();
  }

  private configureSmoothing(): void {
    this.ctx.imageSmoothingEnabled = true;
    this.ctx.imageSmoothingQuality = 'high';
  }

  private getAtlas(): TileTextureAtlas {
    if (!this.atlas) {
      this.atlas = new TileTextureAtlas();
    }
    return this.atlas;
  }

  resize(width: number, height: number): void {
    const safeW = Math.max(1, Math.floor(width));
    const safeH = Math.max(1, Math.floor(height));
    const dpr =
      typeof window !== 'undefined' ? Math.min(window.devicePixelRatio || 1, 3) : 1;

    if (safeW === this.cssWidth && safeH === this.cssHeight && dpr === this.dpr) {
      return;
    }

    this.cssWidth = safeW;
    this.cssHeight = safeH;
    this.dpr = dpr;

    this.canvas.width = Math.max(1, Math.round(safeW * dpr));
    this.canvas.height = Math.max(1, Math.round(safeH * dpr));
    this.canvas.style.width = `${safeW}px`;
    this.canvas.style.height = `${safeH}px`;
    this.configureSmoothing();
  }

  resetEffects(): void {
    this.effects.clear();
  }

  dispose(): void {
    this.effects.clear();
    this.atlas = null;
  }

  render(snapshot: GameSnapshot, events: readonly GameEvent[], dt: number): void {
    const map = snapshot.map;
    const atlas = this.getAtlas();

    // Auto-initialize backing store if resize() hasn't been called yet
    if (this.cssWidth <= 0 || this.cssHeight <= 0) {
      const rect = this.canvas.getBoundingClientRect();
      this.resize(
        rect.width > 16 ? rect.width : map.width,
        rect.height > 16 ? rect.height : map.height,
      );
    }

    // Clear stale combat particles on restart or stage transition
    if (snapshot.tick < this.lastTick || snapshot.levelId !== this.lastLevelId) {
      this.effects.clear();
    }
    this.lastTick = snapshot.tick;
    this.lastLevelId = snapshot.levelId;

    const visualDt = Math.min(Math.max(dt, 0), 0.1);
    if (snapshot.status !== 'PAUSED') {
      this.animTime += visualDt;
      if (events.length > 0) {
        this.effects.ingestEvents(events, snapshot);
      }
      this.effects.syncFireZones(snapshot);
      this.effects.emitProjectileTrails(snapshot, visualDt);
      this.effects.update(visualDt);
    }

    const ctx = this.ctx;
    const dpr = this.dpr;
    const cssW = this.cssWidth;
    const cssH = this.cssHeight;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.configureSmoothing();

    // Bright warm sunlit parchment/ivory-sand backdrop (seamless with .t2004-canvas-host)
    ctx.fillStyle = '#e9e2ce';
    ctx.fillRect(0, 0, cssW, cssH);

    // Fill available full-viewport container maximally with minimal 2px warm bronze trim (ZERO screen shake)
    const pad = 2;
    const availW = Math.max(32, cssW - pad * 2);
    const availH = Math.max(32, cssH - pad * 2);
    const scale = Math.min(availW / map.width, availH / map.height);
    const drawW = map.width * scale;
    const drawH = map.height * scale;

    const offsetX = (cssW - drawW) * 0.5;
    const offsetY = (cssH - drawH) * 0.5;

    // Clean warm bronze & ivory daylight frame around battlefield
    ctx.fillStyle = '#9c8359';
    ctx.fillRect(offsetX - 2, offsetY - 2, drawW + 4, drawH + 4);
    ctx.fillStyle = '#faf6eb';
    ctx.fillRect(offsetX - 1, offsetY - 1, drawW + 2, drawH + 2);

    ctx.save();
    ctx.beginPath();
    ctx.rect(offsetX, offsetY, drawW, drawH);
    ctx.clip();

    ctx.translate(offsetX, offsetY);
    ctx.scale(scale, scale);

    const cellSize = map.halfTileSize;
    const cols = map.cols;
    const rows = map.rows;
    const cells = map.cells;
    const t = this.animTime;
    const overhang = cellSize * 0.25; // Matches 96x96 canopy sprite over 64x64 cell

    // =========================================================================
    // PASS 1: Terrain Ground (Per-Stage Unique 256x256 Seamless Ground Theme,
    //         Snow, Scorched, Azure River)
    // =========================================================================
    const stageGroundColor = getStageGroundColor(snapshot.levelId);
    const stageGroundTile = getStageGroundTile(snapshot.levelId);

    // Seamless per-stage base underfill prevents sub-pixel hairlines at fractional scales
    ctx.fillStyle = stageGroundColor;
    ctx.fillRect(0, 0, map.width, map.height);

    // Tile the stage's unique 256x256 ground texture seamlessly across the 64x42 grid
    // so patterns span smoothly across 16x16 half-tiles without repetitive tiny-square seams
    for (let ty = 0; ty < map.height; ty += GROUND_TILE_SIZE) {
      const th = Math.min(GROUND_TILE_SIZE, map.height - ty);
      for (let tx = 0; tx < map.width; tx += GROUND_TILE_SIZE) {
        const tw = Math.min(GROUND_TILE_SIZE, map.width - tx);
        ctx.drawImage(stageGroundTile, 0, 0, tw, th, tx, ty, tw, th);
      }
    }

    const bleed = 0.35;
    for (let row = 0; row < rows; row++) {
      const y = row * cellSize;
      const rowOffset = row * cols;
      for (let col = 0; col < cols; col++) {
        const cell = cells[rowOffset + col];
        const x = col * cellSize;
        const variantIdx = col * 7 + row * 13;

        if (cell.type === 'RIVER') {
          const top = row > 0 && cells[(row - 1) * cols + col].type === 'RIVER';
          const bottom =
            row < rows - 1 && cells[(row + 1) * cols + col].type === 'RIVER';
          const left = col > 0 && cells[rowOffset + col - 1].type === 'RIVER';
          const right =
            col < cols - 1 && cells[rowOffset + col + 1].type === 'RIVER';
          drawRiverHD(
            ctx,
            atlas,
            x,
            y,
            cellSize,
            t,
            col,
            row,
            { top, right, bottom, left },
            this.assets,
          );
        } else if (cell.type === 'SNOW') {
          drawSnowHD(ctx, atlas, x, y, cellSize + bleed, t, col, row, this.assets);
        } else if (cell.type === 'SCORCHED_FOREST') {
          const hdScorched = this.assets.getVariant('scorched', variantIdx);
          ctx.drawImage(
            hdScorched ?? atlas.getScorched(col, row),
            x,
            y,
            cellSize,
            cellSize,
          );
        }
      }
    }

    // Soft dappled woodland undergrowth shadows beneath forest canopies
    const hasHdForest = this.assets.get('forest') !== null;
    if (hasHdForest) {
      ctx.fillStyle = 'rgba(20, 48, 26, 0.14)';
      for (let row = 0; row < rows; row++) {
        const y = row * cellSize;
        const rowOffset = row * cols;
        for (let col = 0; col < cols; col++) {
          if (cells[rowOffset + col].type === 'FOREST') {
            ctx.fillRect(col * cellSize + 1.5, y + 2, cellSize, cellSize);
          }
        }
      }
    } else {
      for (let row = 0; row < rows; row++) {
        const y = row * cellSize;
        const rowOffset = row * cols;
        for (let col = 0; col < cols; col++) {
          if (cells[rowOffset + col].type === 'FOREST') {
            ctx.drawImage(
              atlas.getForestShadow(col, row),
              col * cellSize - overhang,
              y - overhang,
              cellSize + overhang * 2,
              cellSize + overhang * 2,
            );
          }
        }
      }
    }

    // =========================================================================
    // PASS 2: Soft Cool-Tinted Daylight 2.5D SE Drop Shadows from Walls & Eagle HQ
    //         Respects exact 4-bit subMask for chipped BRICK / REINFORCED_BRICK!
    // =========================================================================
    const shadowDx = 3.0;
    const shadowDy = 3.6;
    const halfCell = cellSize * 0.5;

    const fillWallShadows = (dxOff: number, dyOff: number) => {
      for (let row = 0; row < rows; row++) {
        const y = row * cellSize;
        const rowOffset = row * cols;
        for (let col = 0; col < cols; col++) {
          const cell = cells[rowOffset + col];
          if (!isElevatedWall(cell.type)) continue;
          const x = col * cellSize;
          const mask =
            cell.type === 'BRICK' || cell.type === 'REINFORCED_BRICK'
              ? (cell.subMask ?? 15)
              : 15;
          if (mask === 15) {
            ctx.fillRect(x + dxOff, y + dyOff, cellSize, cellSize);
          } else {
            for (let q = 0; q < 4; q++) {
              if ((mask & (1 << q)) === 0) continue;
              ctx.fillRect(
                x + (q & 1) * halfCell + dxOff,
                y + ((q >> 1) & 1) * halfCell + dyOff,
                halfCell,
                halfCell,
              );
            }
          }
        }
      }
    };

    // Soft outer penumbra
    ctx.fillStyle = 'rgba(35, 50, 42, 0.1)';
    fillWallShadows(shadowDx + 1, shadowDy + 1);

    // Core crisp cool-tinted daylight shadow
    ctx.fillStyle = 'rgba(35, 50, 42, 0.22)';
    fillWallShadows(shadowDx, shadowDy);

    // Eagle HQ elevated daylight drop shadow
    const base = snapshot.base;
    if (base.alive) {
      ctx.fillStyle = 'rgba(35, 50, 42, 0.26)';
      ctx.fillRect(
        base.x + shadowDx + 0.5,
        base.y + shadowDy + 0.5,
        base.width,
        base.height,
      );
    }

    // =========================================================================
    // PASS 3: Solid Walls (Fine-Grained Chipped Brick & Reinforced, Steel, Energy) & Eagle HQ
    // =========================================================================
    const hdBrick = this.assets.get('brick');
    const hdReinforced3 = this.assets.get('reinforced_3');
    const hdReinforced2 = this.assets.get('reinforced_2');
    const hdReinforced1 = this.assets.get('reinforced_1');
    const hdSteel = this.assets.get('steel');

    for (let row = 0; row < rows; row++) {
      const y = row * cellSize;
      const rowOffset = row * cols;
      for (let col = 0; col < cols; col++) {
        const cell = cells[rowOffset + col];
        const x = col * cellSize;

        switch (cell.type) {
          case 'BRICK':
            drawSubQuadrantWall(
              ctx,
              hdBrick ?? atlas.getBrick(col, row),
              x,
              y,
              cellSize,
              col,
              row,
              cell.subMask ?? 15,
              false,
            );
            break;
          case 'REINFORCED_BRICK': {
            const hdReinf =
              cell.hp >= 3
                ? hdReinforced3
                : cell.hp > 1
                  ? hdReinforced2
                  : hdReinforced1;
            drawSubQuadrantWall(
              ctx,
              hdReinf ?? atlas.getReinforcedBrick(col, row, Math.ceil(cell.hp)),
              x,
              y,
              cellSize,
              col,
              row,
              cell.subMask ?? 15,
              true,
            );
            break;
          }
          case 'STEEL':
            ctx.drawImage(
              hdSteel ?? atlas.getSteel(col, row),
              x,
              y,
              cellSize,
              cellSize,
            );
            break;
          case 'ENERGY_WALL':
            drawEnergyWallHD(ctx, atlas, x, y, cellSize, t, col, row, this.assets);
            break;
          default:
            break;
        }
      }
    }

    drawBaseEagleHD(
      ctx,
      atlas,
      base.x,
      base.y,
      base.width,
      base.alive,
      t,
      this.effects.isBaseUnderAttack(),
      this.assets,
      base.invulnerableTimer,
      base.fortifiedTimer,
    );

    // =========================================================================
    // PASS 3.2: Compact Single-Type Concealed Landmines (under tanks & canopy)
    // =========================================================================
    if (snapshot.mines && snapshot.mines.length > 0) {
      for (const mine of snapshot.mines) {
        drawMineHD(ctx, mine, t);
      }
    }

    // =========================================================================
    // PASS 3.6: All 21 Bright Sunlit Pickup Crates (AFTER walls, BEFORE tanks)
    // =========================================================================
    if (snapshot.pickups && snapshot.pickups.length > 0) {
      for (const pickup of snapshot.pickups) {
        drawPickupCrateHD(ctx, pickup, t);
      }
    }

    // =========================================================================
    // PASS 4: High-Detail Military Tanks & Projectiles
    // =========================================================================
    for (const enemy of snapshot.enemies) {
      if (enemy.alive) {
        drawTank(ctx, enemy, t, this.assets, snapshot.players);
      }
    }

    for (const player of snapshot.players) {
      if (player.alive) {
        drawTank(ctx, player, t, this.assets, snapshot.players);
      }
    }

    for (const proj of snapshot.projectiles) {
      drawProjectile(ctx, proj, t);
    }

    // =========================================================================
    // PASS 5: Dense Green Forest Canopy Mask (OVER TANKS!) + Active Fire Zones
    // =========================================================================
    const hdForestOverhang = cellSize * 0.04;
    const coveredFireCells = new Set<number>();

    if (snapshot.fireZones && snapshot.fireZones.length > 0) {
      for (const fire of snapshot.fireZones) {
        coveredFireCells.add(fire.row * cols + fire.col);
      }
    }

    for (let row = 0; row < rows; row++) {
      const y = row * cellSize;
      const rowOffset = row * cols;
      for (let col = 0; col < cols; col++) {
        const cell = cells[rowOffset + col];
        const x = col * cellSize;

        if (cell.type === 'FOREST') {
          const hdForest = this.assets.getVariant('forest', col * 5 + row * 11);
          if (hdForest) {
            ctx.save();
            // Dense green foliage canopy mask with natural leaf-gap peepholes so tanks remain glimpsed underneath
            ctx.globalAlpha = 0.9;
            ctx.drawImage(
              hdForest,
              x - hdForestOverhang,
              y - hdForestOverhang,
              cellSize + hdForestOverhang * 2,
              cellSize + hdForestOverhang * 2,
            );
            ctx.restore();
          } else {
            ctx.drawImage(
              atlas.getForestCanopy(col, row),
              x - overhang,
              y - overhang,
              cellSize + overhang * 2,
              cellSize + overhang * 2,
            );
          }
        }
        // Keep `cell.burning` compatibility without double-drawing when FireZoneState covers (col, row)
        if (cell.burning && !coveredFireCells.has(rowOffset + col)) {
          drawBurningOverlayHD(ctx, x, y, cellSize, t, col, row);
        }
      }
    }

    // Subtle pulsing beacon glints ABOVE dense forest canopy for crates hidden in woods
    if (snapshot.pickups && snapshot.pickups.length > 0) {
      for (const pickup of snapshot.pickups) {
        const minC = Math.max(0, Math.floor(pickup.x / cellSize));
        const maxC = Math.min(cols - 1, Math.floor((pickup.x + pickup.width - 1) / cellSize));
        const minR = Math.max(0, Math.floor(pickup.y / cellSize));
        const maxR = Math.min(rows - 1, Math.floor((pickup.y + pickup.height - 1) / cellSize));
        let underForest = false;
        for (let r = minR; r <= maxR && !underForest; r++) {
          const rOff = r * cols;
          for (let c = minC; c <= maxC; c++) {
            if (cells[rOff + c].type === 'FOREST') {
              underForest = true;
              break;
            }
          }
        }
        if (underForest) {
          drawPickupForestBeaconHD(ctx, pickup, t);
        }
      }
    }

    // Render all active fire zones (burning forests + open-ground FLAME_SHELL zones) OVER canopy & tanks
    if (snapshot.fireZones && snapshot.fireZones.length > 0) {
      for (const fire of snapshot.fireZones) {
        const fx = fire.col * cellSize;
        const fy = fire.row * cellSize;
        const fadeWindow = fire.duration > 0 ? Math.min(0.6, fire.duration) : 0.6;
        const rawFade =
          fire.remaining < fadeWindow
            ? Math.max(0, Math.min(1, fire.remaining / Math.max(0.001, fadeWindow)))
            : 1;
        // Smooth ease-out right before transitioning to SCORCHED_FOREST
        const easedOut = rawFade * rawFade * (3 - 2 * rawFade);
        const elapsed = Math.max(0, fire.duration - fire.remaining);
        const rampIn = elapsed < 0.14 ? Math.min(1, elapsed / 0.14) : 1;
        const intensity = easedOut * rampIn;

        drawFireZoneHD(
          ctx,
          fx,
          fy,
          cellSize,
          t,
          fire.col,
          fire.row,
          intensity,
          fire.isForestFire,
        );
      }
    }

    // =========================================================================
    // PASS 6: Multi-Stage Military Particles, Explosions, Smoke & Ricochets
    // =========================================================================
    this.effects.render(ctx);

    ctx.restore();
  }
}
