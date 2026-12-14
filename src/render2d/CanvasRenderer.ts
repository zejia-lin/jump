import type { GameEvent, GameSnapshot, IRenderer } from '../core/types';
import { Effects2D } from './Effects2D';
import { drawProjectile, drawTank } from './TankSprites';
import {
  drawBaseEagle,
  drawBurningOverlay,
  drawEnergyWall,
  drawForestCanopy,
  drawGroundTile,
  drawNormalBrick,
  drawReinforcedBrick,
  drawRiverTile,
  drawScorchedForest,
  drawSnowTile,
  drawSteelWall,
} from './TileSprites';

/**
 * HTML5 Canvas 2D renderer implementing Core's IRenderer interface.
 * Render pass order (strictly honors GDD canopy occlusion):
 *   1. Ground / River / Snow / Scorched Forest
 *   2. Brick / Reinforced Brick (3 crack stages) / Steel / Energy Wall + Base Eagle
 *   3. Player & Enemy Tanks + Projectiles
 *   4. Dense Forest Canopy (OVER tanks!) + Burning overlay
 *   5. 2D Particles & Effects (muzzle flash, sparks, explosions, spawn stars)
 */
export class CanvasRenderer implements IRenderer {
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly effects = new Effects2D();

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
    this.ctx.imageSmoothingEnabled = false;
  }

  resize(width: number, height: number): void {
    const safeW = Math.max(1, Math.floor(width));
    const safeH = Math.max(1, Math.floor(height));
    const dpr = typeof window !== 'undefined' ? Math.min(window.devicePixelRatio || 1, 3) : 1;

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
    this.ctx.imageSmoothingEnabled = false;
  }

  resetEffects(): void {
    this.effects.clear();
  }

  dispose(): void {
    this.effects.clear();
  }

  render(snapshot: GameSnapshot, events: readonly GameEvent[], dt: number): void {
    const map = snapshot.map;

    // Auto-initialize backing store if resize() hasn't been called yet
    if (this.cssWidth <= 0 || this.cssHeight <= 0) {
      const rect = this.canvas.getBoundingClientRect();
      this.resize(
        rect.width > 16 ? rect.width : map.width,
        rect.height > 16 ? rect.height : map.height,
      );
    }

    // Detect fresh game or level transition to clear stale particles
    if (snapshot.tick < this.lastTick || snapshot.levelId !== this.lastLevelId) {
      this.effects.clear();
    }
    this.lastTick = snapshot.tick;
    this.lastLevelId = snapshot.levelId;

    // Advance visual animation clock (paused freezes gameplay effects, menu still animates tiles)
    const visualDt = Math.min(Math.max(dt, 0), 0.1);
    if (snapshot.status !== 'PAUSED') {
      this.animTime += visualDt;
      if (events.length > 0) {
        this.effects.ingestEvents(events);
      }
      this.effects.update(visualDt);
    }

    const ctx = this.ctx;
    const dpr = this.dpr;
    const cssW = this.cssWidth;
    const cssH = this.cssHeight;

    // Reset transform to crisp DPR-scaled CSS space
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.imageSmoothingEnabled = false;

    // Clear full canvas with dark tactical frame backdrop
    ctx.fillStyle = '#090c12';
    ctx.fillRect(0, 0, cssW, cssH);

    // Compute aspect-preserving scale centered inside canvas with 6px frame margin
    const pad = 6;
    const availW = Math.max(32, cssW - pad * 2);
    const availH = Math.max(32, cssH - pad * 2);
    const scale = Math.min(availW / map.width, availH / map.height);
    const drawW = map.width * scale;
    const drawH = map.height * scale;

    const shake = this.effects.getScreenShakeOffset();
    const offsetX = Math.floor((cssW - drawW) * 0.5) + shake.x;
    const offsetY = Math.floor((cssH - drawH) * 0.5) + shake.y;

    // Outer metallic battlefield bezel
    ctx.fillStyle = '#242c3b';
    ctx.fillRect(offsetX - 3, offsetY - 3, Math.ceil(drawW) + 6, Math.ceil(drawH) + 6);
    ctx.fillStyle = '#0f131a';
    ctx.fillRect(offsetX - 1, offsetY - 1, Math.ceil(drawW) + 2, Math.ceil(drawH) + 2);

    ctx.save();
    ctx.beginPath();
    ctx.rect(offsetX, offsetY, Math.ceil(drawW), Math.ceil(drawH));
    ctx.clip();

    ctx.translate(offsetX, offsetY);
    ctx.scale(scale, scale);

    const cellSize = map.halfTileSize;
    const cols = map.cols;
    const rows = map.rows;
    const cells = map.cells;
    const t = this.animTime;

    // =========================================================================
    // PASS 1: Ground, River, Snow, Scorched Forest
    // =========================================================================
    for (let row = 0; row < rows; row++) {
      const y = row * cellSize;
      const rowOffset = row * cols;
      for (let col = 0; col < cols; col++) {
        const cell = cells[rowOffset + col];
        const x = col * cellSize;

        switch (cell.type) {
          case 'RIVER':
            drawRiverTile(ctx, x, y, cellSize, t, col, row);
            break;
          case 'SNOW':
            drawSnowTile(ctx, x, y, cellSize, t, col, row);
            break;
          case 'SCORCHED_FOREST':
            drawScorchedForest(ctx, x, y, cellSize, col, row);
            break;
          default:
            drawGroundTile(ctx, x, y, cellSize, col, row);
            break;
        }
      }
    }

    // =========================================================================
    // PASS 2: Solid Walls (Brick, Reinforced Brick, Steel, Energy) & Base Eagle
    // =========================================================================
    for (let row = 0; row < rows; row++) {
      const y = row * cellSize;
      const rowOffset = row * cols;
      for (let col = 0; col < cols; col++) {
        const cell = cells[rowOffset + col];
        const x = col * cellSize;

        switch (cell.type) {
          case 'BRICK':
            drawNormalBrick(ctx, x, y, cellSize, col, row);
            break;
          case 'REINFORCED_BRICK':
            drawReinforcedBrick(ctx, x, y, cellSize, col, row, cell.hp);
            break;
          case 'STEEL':
            drawSteelWall(ctx, x, y, cellSize);
            break;
          case 'ENERGY_WALL':
            drawEnergyWall(ctx, x, y, cellSize, t, col, row);
            break;
          default:
            break;
        }
      }
    }

    // Unified 32x32 Eagle Base emblem
    const base = snapshot.base;
    drawBaseEagle(
      ctx,
      base.x,
      base.y,
      base.width,
      base.alive,
      t,
      this.effects.isBaseUnderAttack(),
    );

    // =========================================================================
    // PASS 3: Tanks (Players & Enemies) & Projectiles
    // =========================================================================
    for (const enemy of snapshot.enemies) {
      if (enemy.alive) {
        drawTank(ctx, enemy, t);
      }
    }

    for (const player of snapshot.players) {
      if (player.alive) {
        drawTank(ctx, player, t);
      }
    }

    for (const proj of snapshot.projectiles) {
      drawProjectile(ctx, proj, t);
    }

    // =========================================================================
    // PASS 4: Dense Forest Canopy (DRAWN OVER TANKS!) + Burning Fire Overlay
    // =========================================================================
    for (let row = 0; row < rows; row++) {
      const y = row * cellSize;
      const rowOffset = row * cols;
      for (let col = 0; col < cols; col++) {
        const cell = cells[rowOffset + col];
        const x = col * cellSize;

        if (cell.type === 'FOREST') {
          drawForestCanopy(ctx, x, y, cellSize, col, row, t);
        }
        if (cell.burning) {
          drawBurningOverlay(ctx, x, y, cellSize, t, col, row);
        }
      }
    }

    // =========================================================================
    // PASS 5: 2D Particles, Muzzle Flashes, Explosions & Spawn Stars
    // =========================================================================
    this.effects.render(ctx);

    ctx.restore();
  }
}
