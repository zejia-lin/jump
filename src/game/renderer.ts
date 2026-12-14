import { getBiomePalette } from './data/biomes';
import { clamp } from './math';
import {
  renderCoopPartner,
  renderEnemies,
  renderMonsterAndBoss,
  renderPlayer,
} from './render/entities';
import {
  renderAutoLockReticle,
  renderBeams,
  renderBlackHoles,
  renderChronoVignette,
  renderFloatingTexts,
  renderLaserRays,
  renderLightnings,
  renderMeleeSwings,
  renderOffscreenMonsterWaypoint,
  renderOffscreenPartnerWaypoint,
  renderOrbitSatellites,
  renderParticles,
  renderProjectiles,
  renderSlashes,
  renderSummons,
  renderSurfaceWaves,
  renderTethers,
} from './render/fx';
import {
  renderBackdrop,
  renderDroppedWeapons,
  renderGravityFieldsAndTracks,
  renderPickups,
  renderPlanets,
  renderSpikes,
} from './render/world';
import type { LevelState, Planet, PlayerState, RunState } from './types';

export interface CameraState {
  x: number;
  y: number;
  zoom: number;
}

export function renderWorld(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  level: LevelState,
  player: PlayerState,
  run: RunState,
  camera: CameraState,
  isTouchUi = false
): void {
  if (width <= 0 || height <= 0) return;

  const palette = getBiomePalette(level.sectorIndex);
  const zoom = Math.max(0.1, camera.zoom);

  const planetMap = new Map<number, Planet>();
  for (const p of level.planets) {
    planetMap.set(p.id, p);
  }

  // 1. Biome Backdrop (screen space)
  renderBackdrop(ctx, width, height, palette, camera, level.timeElapsed);

  // Enter World Camera Transform (with active screen shake)
  let shakeX = 0;
  let shakeY = 0;
  if (level.shakeTime > 0 && level.shakeIntensity > 0) {
    const mag = level.shakeIntensity * clamp(level.shakeTime / 0.16, 0.35, 1);
    shakeX = (Math.random() * 2 - 1) * mag;
    shakeY = (Math.random() * 2 - 1) * mag;
  }

  ctx.save();
  ctx.translate(width * 0.5 + shakeX, height * 0.5 + shakeY);
  ctx.scale(zoom, zoom);
  ctx.translate(-camera.x, -camera.y);

  // 2. World Environment: Gravity Wells, Orbit Tracks, All 11 Planets, Surface Waves, Spikes
  renderGravityFieldsAndTracks(ctx, level, player, planetMap, palette);
  renderPlanets(ctx, level, palette);
  renderSurfaceWaves(ctx, level, planetMap);
  renderSpikes(ctx, level, planetMap, palette, isTouchUi, player);

  // 3. Pickups & Dropped Weapons (rarity pillars + badges)
  renderPickups(ctx, level, palette);
  renderDroppedWeapons(ctx, level, isTouchUi);

  // 4. Field Zones (Black Holes & Summon Fields)
  renderBlackHoles(ctx, level);
  renderSummons(ctx, level);

  // 5. Entities: Hungry Monster / 4 Bosses, Enemies (Normal & Elite), Orbit Satellites
  renderMonsterAndBoss(ctx, level, player, planetMap, palette, isTouchUi);
  renderEnemies(ctx, level, planetMap, palette);
  renderOrbitSatellites(ctx, level, planetMap);

  // 6. Auto-Lock Reticle & Player (7 Silhouettes, Orbit Flow, Shields) + 2P Co-op Partner
  renderAutoLockReticle(ctx, player, level.lockTarget, level.timeElapsed);
  if (level.coopPartner) {
    renderCoopPartner(ctx, level, level.coopPartner, player, run);
  }
  renderPlayer(ctx, level, player, run);

  // 7. Combat FX: Tethers, Clipped Beams, Prism/Railgun Rays, Melee Swings, Slashes, Projectiles, Lightnings, Particles, Floating Texts
  renderTethers(ctx, level);
  renderBeams(ctx, level);
  renderLaserRays(ctx, level);
  renderMeleeSwings(ctx, level);
  renderSlashes(ctx, level);
  renderProjectiles(ctx, level);
  renderLightnings(ctx, level);
  renderParticles(ctx, level.particles);
  renderFloatingTexts(ctx, level.floatingTexts);

  ctx.restore();

  // 8. Screen-Space Overlays: Chrono Field Vignette + Off-screen Monster & Co-op Partner Waypoint Arrows
  renderChronoVignette(ctx, width, height, level.chronoTimer, level.timeElapsed);
  renderOffscreenMonsterWaypoint(ctx, width, height, level, camera, palette);
  if (level.coopPartner) {
    renderOffscreenPartnerWaypoint(ctx, width, height, level, camera);
  }
}
