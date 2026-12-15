import * as THREE from 'three';
import type { Event3D, Snapshot3D } from '../sim/types.ts';
import {
  CameraRig,
  type CameraControlState,
  type RenderFrameInfo,
} from './CameraRig.ts';
import { Effects3D } from './Effects3D.ts';
import {
  createTerrainTextures,
  type TerrainTextureSet,
} from './GroundTextures3D.ts';
import { PickupsAndMines3D } from './PickupsAndMines3D.ts';
import { SceneManager } from './SceneManager.ts';
import {
  createTankRig,
  disposeTankRig,
  setTankFirstPersonHidden,
  syncTankRig,
  triggerTankMuzzleFlash,
  type TankRig3D,
} from './TankModelFactory.ts';
import { TerrainMeshPool } from './TerrainMeshPool.ts';

export type { CameraControlState, RenderFrameInfo };

export class Renderer3D {
  private readonly sceneManager: SceneManager;
  private readonly textures: TerrainTextureSet;
  private readonly terrainPool: TerrainMeshPool;
  private readonly pickupsAndMines: PickupsAndMines3D;
  private readonly cameraRig: CameraRig;
  private readonly effects: Effects3D;

  private readonly tanksGroup = new THREE.Group();
  private playerRig: TankRig3D | null = null;
  private readonly enemyRigs = new Map<string, TankRig3D>();
  private lastViewportWidth = 1;
  private lastViewportHeight = 1;

  constructor(container: HTMLElement) {
    this.sceneManager = new SceneManager(container);
    const { width, height } = this.sceneManager.getViewportSize();
    this.lastViewportWidth = width;
    this.lastViewportHeight = height;

    this.textures = createTerrainTextures(this.sceneManager.maxAnisotropy);
    this.terrainPool = new TerrainMeshPool(
      this.textures,
      this.sceneManager.maxAnisotropy,
    );
    this.pickupsAndMines = new PickupsAndMines3D();
    this.cameraRig = new CameraRig(width / Math.max(1, height));
    this.effects = new Effects3D();

    this.sceneManager.scene.add(this.terrainPool.group);
    this.sceneManager.scene.add(this.pickupsAndMines.group);
    this.sceneManager.scene.add(this.tanksGroup);
    this.sceneManager.scene.add(this.effects.group);
  }

  sync(
    snapshot: Snapshot3D,
    events: readonly Event3D[],
    dt: number,
    cam: CameraControlState,
  ): RenderFrameInfo {
    const safeDt = Math.min(Math.max(dt, 0.0001), 0.1);
    const firedTankIds = new Set<string>();

    // 1. Process combat events for VFX, dynamic lights, recoil kick & camera shake
    if (events.length > 0) {
      this.effects.processEvents(events, this.sceneManager, {
        playerX: snapshot.player.x,
        playerZ: snapshot.player.z,
        baseX: snapshot.base.x,
        baseZ: snapshot.base.z,
        fireZones: snapshot.fireZones,
      });

      for (const ev of events) {
        switch (ev.type) {
          case 'TANK_FIRED': {
            firedTankIds.add(ev.tankId);
            if (ev.tankId === snapshot.player.id) {
              const kick =
                ev.kind === 'MACHINE_GUN'
                  ? 0.25
                  : ev.kind === 'AP_SHELL' || ev.kind === 'HE_SHELL'
                    ? 1.3
                    : 0.85;
              this.cameraRig.triggerFireKick(kick);
            }
            break;
          }
          case 'TANK_HIT': {
            if (ev.tankId === snapshot.player.id) {
              this.cameraRig.triggerShake(0.32, 0.22);
            }
            break;
          }
          case 'TANK_DESTROYED': {
            const dist = Math.hypot(
              ev.x - snapshot.player.x,
              ev.z - snapshot.player.z,
            );
            if (ev.tankId === snapshot.player.id || dist < 18) {
              const falloff = ev.tankId === snapshot.player.id ? 1 : 1 - dist / 18;
              this.cameraRig.triggerShake(0.45 * falloff, 0.34);
            }
            break;
          }
          case 'EXPLOSION': {
            const dist = Math.hypot(
              ev.x - snapshot.player.x,
              ev.z - snapshot.player.z,
            );
            if (dist < 22) {
              const falloff = 1 - dist / 22;
              this.cameraRig.triggerShake(0.4 * falloff, 0.3);
            }
            break;
          }
          case 'MINE_DETONATED': {
            const dist = Math.hypot(
              ev.x - snapshot.player.x,
              ev.z - snapshot.player.z,
            );
            if (dist < 24) {
              const falloff = 1 - dist / 24;
              this.cameraRig.triggerShake(0.48 * falloff, 0.34);
            }
            break;
          }
          case 'TANK_LAUNCHED': {
            if (ev.tankId === snapshot.player.id) {
              this.cameraRig.triggerShake(0.42, 0.32);
            }
            break;
          }
          case 'BASE_DESTROYED': {
            this.cameraRig.triggerShake(0.55, 0.55);
            break;
          }
          default:
            break;
        }
      }
    }

    // 2. Update camera rig (3rd-person spring-arm chase <-> 1st-person periscope + sniper FOV)
    const frameInfo = this.cameraRig.update(
      snapshot.player,
      cam,
      safeDt,
      this.lastViewportWidth,
      this.lastViewportHeight,
    );

    // 3. Update texel-snapped directional sun shadow camera & dynamic point lights
    this.sceneManager.updateSunTarget(
      snapshot.player.x,
      snapshot.player.z,
      safeDt,
    );
    this.sceneManager.updateFireLights(
      snapshot.fireZones,
      snapshot.player.x,
      snapshot.player.z,
      safeDt,
    );
    this.sceneManager.updateLights(safeDt);

    // 4. Sync terrain (incremental dirtyCells sub-voxels, water/energy animation, forest fade, base eagle)
    const camPos = this.cameraRig.camera.position;
    this.terrainPool.sync(
      snapshot,
      safeDt,
      snapshot.player.x,
      snapshot.player.z,
      camPos.x,
      camPos.z,
    );

    // 4b. Sync glowing 3D supply pickup beacons & concealed landmines
    this.pickupsAndMines.sync(
      snapshot.pickups,
      snapshot.mines,
      snapshot.timeSec,
      safeDt,
    );

    // 5. Sync Player & Enemy 3D Tank Rigs
    const camQuat = this.cameraRig.camera.quaternion;

    if (!this.playerRig) {
      this.playerRig = createTankRig(snapshot.player);
      this.tanksGroup.add(this.playerRig.root);
    }
    if (firedTankIds.has(snapshot.player.id)) {
      triggerTankMuzzleFlash(this.playerRig);
    }
    syncTankRig(
      this.playerRig,
      snapshot.player,
      safeDt,
      snapshot.timeSec,
      camQuat,
    );
    setTankFirstPersonHidden(
      this.playerRig,
      this.cameraRig.shouldHidePlayerHull,
    );

    const activeEnemyIds = new Set<string>();
    for (const enemy of snapshot.enemies) {
      activeEnemyIds.add(enemy.id);
      let rig = this.enemyRigs.get(enemy.id);
      if (
        !rig ||
        rig.enemyType !== enemy.enemyType ||
        rig.colorVariant !== enemy.colorVariant
      ) {
        if (rig) {
          this.tanksGroup.remove(rig.root);
          disposeTankRig(rig);
        }
        rig = createTankRig(enemy);
        this.enemyRigs.set(enemy.id, rig);
        this.tanksGroup.add(rig.root);
      }
      if (firedTankIds.has(enemy.id)) {
        triggerTankMuzzleFlash(rig);
      }
      syncTankRig(rig, enemy, safeDt, snapshot.timeSec, camQuat);
    }

    for (const [id, rig] of this.enemyRigs) {
      if (!activeEnemyIds.has(id)) {
        this.tanksGroup.remove(rig.root);
        disposeTankRig(rig);
        this.enemyRigs.delete(id);
      }
    }

    // 6. Sync active projectiles, bouncing debris, sparks, smoke, wave rings, fireballs, spawn beams & fire plumes
    const allTanks = [snapshot.player, ...snapshot.enemies];
    this.effects.sync(snapshot.projectiles, snapshot.fireZones, allTanks, safeDt);

    // 7. Render frame
    this.sceneManager.renderer.render(
      this.sceneManager.scene,
      this.cameraRig.camera,
    );

    return frameInfo;
  }

  resize(): void {
    const { width, height } = this.sceneManager.resize();
    this.lastViewportWidth = width;
    this.lastViewportHeight = height;
    this.cameraRig.setAspect(width, height);
  }

  dispose(): void {
    if (this.playerRig) {
      this.tanksGroup.remove(this.playerRig.root);
      disposeTankRig(this.playerRig);
      this.playerRig = null;
    }
    for (const rig of this.enemyRigs.values()) {
      this.tanksGroup.remove(rig.root);
      disposeTankRig(rig);
    }
    this.enemyRigs.clear();

    this.effects.dispose();
    this.pickupsAndMines.dispose();
    this.terrainPool.dispose();
    this.textures.dispose();
    this.sceneManager.dispose();
  }
}
