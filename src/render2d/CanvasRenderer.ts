import type { GameEvent, GameSnapshot, IRenderer, TileType } from '../core/types';
import { HDAssetStore } from './AssetLoader';
import { Effects2D } from './Effects2D';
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
function drawSubQuadrantWall(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement | HTMLCanvasElement,
  x: number,
  y: number,
  cellSize: number,
  subMask: number,
  isReinforced: boolean,
): void {
  const mask = subMask & 15;
  if (mask === 0) return;
  if (mask === 15) {
    ctx.drawImage(img, x, y, cellSize, cellSize);
    return;
  }

  const srcW = img instanceof HTMLImageElement ? img.naturalWidth || img.width : img.width;
  const srcH = img instanceof HTMLImageElement ? img.naturalHeight || img.height : img.height;
  const halfSrcW = srcW * 0.5;
  const halfSrcH = srcH * 0.5;
  const halfCell = cellSize * 0.5;

  for (let q = 0; q < 4; q++) {
    if ((mask & (1 << q)) === 0) continue;
    const qx = q & 1;
    const qy = (q >> 1) & 1;
    const dx = x + qx * halfCell;
    const dy = y + qy * halfCell;

    ctx.drawImage(
      img,
      qx * halfSrcW,
      qy * halfSrcH,
      halfSrcW,
      halfSrcH,
      dx,
      dy,
      halfCell,
      halfCell,
    );

    // Crisp jagged chipped-mortar fracture line along any exposed broken interior edge
    ctx.strokeStyle = isReinforced
      ? 'rgba(30, 41, 59, 0.78)'
      : 'rgba(92, 28, 16, 0.8)';
    ctx.lineWidth = 1.1;

    const hNeighbor = q ^ 1;
    if ((mask & (1 << hNeighbor)) === 0) {
      const edgeX = qx === 0 ? dx + halfCell - 0.5 : dx + 0.5;
      const dir = qx === 0 ? -1 : 1;
      ctx.beginPath();
      ctx.moveTo(edgeX, dy + 0.4);
      ctx.lineTo(edgeX + dir * 1.1, dy + halfCell * 0.34);
      ctx.lineTo(edgeX, dy + halfCell * 0.66);
      ctx.lineTo(edgeX + dir * 0.9, dy + halfCell - 0.4);
      ctx.stroke();
    }

    const vNeighbor = q ^ 2;
    if ((mask & (1 << vNeighbor)) === 0) {
      const edgeY = qy === 0 ? dy + halfCell - 0.5 : dy + 0.5;
      const dir = qy === 0 ? -1 : 1;
      ctx.beginPath();
      ctx.moveTo(dx + 0.4, edgeY);
      ctx.lineTo(dx + halfCell * 0.34, edgeY + dir * 1.1);
      ctx.lineTo(dx + halfCell * 0.66, edgeY);
      ctx.lineTo(dx + halfCell - 0.4, edgeY + dir * 0.9);
      ctx.stroke();
    }
  }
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
    // PASS 1: Terrain Ground (Warm Cream-Sandstone, Snow, Scorched, Azure River)
    // =========================================================================
    // Seamless cream-sandstone base underfill prevents sub-pixel hairlines at fractional scales
    ctx.fillStyle = '#e1d6b5';
    ctx.fillRect(0, 0, map.width, map.height);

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
        } else {
          // Base sunlit battlefield earth under empty, walls, forest, scorched, and HQ
          const hdGround = this.assets.getVariant('ground', variantIdx);
          ctx.drawImage(
            hdGround ?? atlas.getGround(col, row),
            x,
            y,
            cellSize + bleed,
            cellSize + bleed,
          );
          if (cell.type === 'SCORCHED_FOREST') {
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
