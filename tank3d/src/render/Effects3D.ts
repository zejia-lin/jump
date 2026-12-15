import * as THREE from 'three';
import type {
  Event3D,
  FireZoneSnapshot3D,
  ProjectileKind3D,
  ProjectileSnapshot3D,
  TankSnapshot3D,
  TileType3D,
} from '../sim/types.ts';
import { getPickupAccentHex } from './PickupsAndMines3D.ts';
import type { SceneManager } from './SceneManager.ts';

export interface EffectsEventContext {
  playerX: number;
  playerZ: number;
  baseX: number;
  baseZ: number;
  fireZones: readonly FireZoneSnapshot3D[];
}

interface DebrisParticle {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  rx: number;
  ry: number;
  rz: number;
  vrx: number;
  vry: number;
  vrz: number;
  size: number;
  age: number;
  maxAge: number;
  color: THREE.Color;
}

interface SparkParticle {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  age: number;
  maxAge: number;
  color: THREE.Color;
}

interface SmokeParticle {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  startScale: number;
  endScale: number;
  age: number;
  maxAge: number;
  color: THREE.Color;
}

interface WaveRingEffect {
  active: boolean;
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  age: number;
  duration: number;
  startRadius: number;
  endRadius: number;
  baseOpacity: number;
}

interface ExplosionEffect {
  active: boolean;
  group: THREE.Group;
  coreMesh: THREE.Mesh;
  outerMesh: THREE.Mesh;
  ringMesh: THREE.Mesh;
  age: number;
  duration: number;
  maxRadius: number;
}

interface SpawnBeamEffect {
  active: boolean;
  group: THREE.Group;
  pillarMesh: THREE.Mesh;
  ringMesh: THREE.Mesh;
  age: number;
  duration: number;
}

interface ProjectileVisual {
  group: THREE.Group;
  kind: ProjectileKind3D;
}

const MAX_DEBRIS = 220;
const MAX_SPARKS = 200;
const MAX_SMOKE = 120;
const MAX_WAVE_RINGS = 12;
const MAX_EXPLOSIONS = 20;
const MAX_SPAWN_BEAMS = 12;
const MAX_FIRE_PLUMES = 180;

const ZERO_MATRIX = new THREE.Matrix4().makeScale(0, 0, 0);

function tileDebrisColor(tileType: TileType3D): number {
  switch (tileType) {
    case 'BRICK':
      return 0xc95338;
    case 'REINFORCED_BRICK':
      return 0x8d949c;
    case 'STEEL':
      return 0xb4bfcc;
    case 'ENERGY_WALL':
      return 0x7c8dff;
    case 'FOREST':
      return 0x4f3a28;
    default:
      return 0xb59c80;
  }
}

export class Effects3D {
  readonly group = new THREE.Group();

  private readonly projGroup = new THREE.Group();
  private readonly projectileMap = new Map<string, ProjectileVisual>();

  // Shared projectile geometries & materials
  private readonly primaryCoreGeom: THREE.CapsuleGeometry;
  private readonly primaryGlowGeom: THREE.CapsuleGeometry;
  private readonly mgGeom: THREE.CapsuleGeometry;
  private readonly apCoreGeom: THREE.CylinderGeometry;
  private readonly apGlowGeom: THREE.CylinderGeometry;
  private readonly heGeom: THREE.CapsuleGeometry;
  private readonly flameCoreGeom: THREE.SphereGeometry;
  private readonly flameOuterGeom: THREE.SphereGeometry;

  private readonly primaryCoreMat: THREE.MeshBasicMaterial;
  private readonly primaryGlowMat: THREE.MeshBasicMaterial;
  private readonly mgMat: THREE.MeshBasicMaterial;
  private readonly apCoreMat: THREE.MeshBasicMaterial;
  private readonly apGlowMat: THREE.MeshBasicMaterial;
  private readonly heMat: THREE.MeshBasicMaterial;
  private readonly flameCoreMat: THREE.MeshBasicMaterial;
  private readonly flameOuterMat: THREE.MeshBasicMaterial;

  // Pooled InstancedMesh: bouncing 3D debris cubes
  private readonly debrisGeom: THREE.BoxGeometry;
  private readonly debrisMat: THREE.MeshStandardMaterial;
  private readonly debrisMesh: THREE.InstancedMesh;
  private readonly debrisPool: DebrisParticle[] = [];
  private debrisCursor = 0;

  // Pooled InstancedMesh: metallic sparks
  private readonly sparkGeom: THREE.BoxGeometry;
  private readonly sparkMat: THREE.MeshBasicMaterial;
  private readonly sparkMesh: THREE.InstancedMesh;
  private readonly sparkPool: SparkParticle[] = [];
  private sparkCursor = 0;

  // Pooled InstancedMesh: rising dark smoke puffs & cool mist puffs
  private readonly smokeGeom: THREE.DodecahedronGeometry;
  private readonly smokeMat: THREE.MeshBasicMaterial;
  private readonly smokeMesh: THREE.InstancedMesh;
  private readonly smokePool: SmokeParticle[] = [];
  private smokeCursor = 0;
  private slowedSmokeTimer = 0;

  // Pooled expanding ground wave rings (spider web, launch shockwave, mist, radar, pickup)
  private readonly waveRingGeom: THREE.RingGeometry;
  private readonly waveRingPool: WaveRingEffect[] = [];

  // Cached recent fire zone positions for FIRE_EXTINGUISHED mist burst
  private recentFireZones: Array<{ x: number; z: number }> = [];

  // Pooled InstancedMesh: animated rising 3D flame plumes for fireZones
  private readonly flamePlumeGeom: THREE.ConeGeometry;
  private readonly flamePlumeMat: THREE.MeshBasicMaterial;
  private readonly flamePlumeMesh: THREE.InstancedMesh;

  // Pooled expanding 3D fireballs & shockwave rings
  private readonly explosionPool: ExplosionEffect[] = [];
  private readonly expSphereGeom: THREE.SphereGeometry;
  private readonly expRingGeom: THREE.RingGeometry;

  // Pooled vertical spawn beam pillars
  private readonly beamPool: SpawnBeamEffect[] = [];
  private readonly beamPillarGeom: THREE.CylinderGeometry;
  private readonly beamRingGeom: THREE.RingGeometry;

  // Scratch math
  private readonly dummy = new THREE.Object3D();
  private readonly tmpVec = new THREE.Vector3();
  private readonly tmpColor = new THREE.Color();
  private clock = 0;

  constructor() {
    this.group.add(this.projGroup);

    // Projectile geometries (oriented along local -Z forward)
    this.primaryCoreGeom = new THREE.CapsuleGeometry(0.085, 0.42, 4, 8);
    this.primaryCoreGeom.rotateX(Math.PI / 2);
    this.primaryGlowGeom = new THREE.CapsuleGeometry(0.145, 0.52, 4, 8);
    this.primaryGlowGeom.rotateX(Math.PI / 2);

    this.mgGeom = new THREE.CapsuleGeometry(0.042, 0.56, 3, 6);
    this.mgGeom.rotateX(Math.PI / 2);

    this.apCoreGeom = new THREE.CylinderGeometry(0.06, 0.06, 0.92, 8);
    this.apCoreGeom.rotateX(Math.PI / 2);
    this.apGlowGeom = new THREE.CylinderGeometry(0.13, 0.13, 1.05, 8);
    this.apGlowGeom.rotateX(Math.PI / 2);

    this.heGeom = new THREE.CapsuleGeometry(0.15, 0.36, 5, 8);
    this.heGeom.rotateX(Math.PI / 2);

    this.flameCoreGeom = new THREE.SphereGeometry(0.22, 8, 8);
    this.flameOuterGeom = new THREE.SphereGeometry(0.36, 8, 8);

    this.primaryCoreMat = new THREE.MeshBasicMaterial({ color: '#fff4a8' });
    this.primaryGlowMat = new THREE.MeshBasicMaterial({
      color: '#ff9d1c',
      transparent: true,
      opacity: 0.55,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.mgMat = new THREE.MeshBasicMaterial({ color: '#fff89c' });
    this.apCoreMat = new THREE.MeshBasicMaterial({ color: '#e6ffff' });
    this.apGlowMat = new THREE.MeshBasicMaterial({
      color: '#2ad6ff',
      transparent: true,
      opacity: 0.62,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.heMat = new THREE.MeshBasicMaterial({ color: '#ff701f' });
    this.flameCoreMat = new THREE.MeshBasicMaterial({ color: '#ffe45e' });
    this.flameOuterMat = new THREE.MeshBasicMaterial({
      color: '#ff5214',
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    // Bouncing debris cubes pool
    this.debrisGeom = new THREE.BoxGeometry(1, 1, 1);
    this.debrisMat = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      roughness: 0.76,
      metalness: 0.12,
    });
    this.debrisMesh = new THREE.InstancedMesh(this.debrisGeom, this.debrisMat, MAX_DEBRIS);
    this.debrisMesh.castShadow = true;
    this.debrisMesh.receiveShadow = true;
    this.debrisMesh.frustumCulled = false;
    this.group.add(this.debrisMesh);

    for (let i = 0; i < MAX_DEBRIS; i++) {
      this.debrisPool.push({
        active: false,
        x: 0,
        y: -10,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        rx: 0,
        ry: 0,
        rz: 0,
        vrx: 0,
        vry: 0,
        vrz: 0,
        size: 0.15,
        age: 0,
        maxAge: 1,
        color: new THREE.Color(0xffffff),
      });
      this.debrisMesh.setMatrixAt(i, ZERO_MATRIX);
      this.debrisMesh.setColorAt(i, this.tmpColor.setHex(0xffffff));
    }

    // Metallic sparks pool
    this.sparkGeom = new THREE.BoxGeometry(0.055, 0.055, 0.42);
    this.sparkMat = new THREE.MeshBasicMaterial({
      color: '#ffffff',
      blending: THREE.AdditiveBlending,
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
    });
    this.sparkMesh = new THREE.InstancedMesh(this.sparkGeom, this.sparkMat, MAX_SPARKS);
    this.sparkMesh.frustumCulled = false;
    this.group.add(this.sparkMesh);

    for (let i = 0; i < MAX_SPARKS; i++) {
      this.sparkPool.push({
        active: false,
        x: 0,
        y: -10,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        age: 0,
        maxAge: 0.4,
        color: new THREE.Color(0xffdd66),
      });
      this.sparkMesh.setMatrixAt(i, ZERO_MATRIX);
      this.sparkMesh.setColorAt(i, this.tmpColor.setHex(0xffdd66));
    }

    // Smoke & mist puffs pool
    this.smokeGeom = new THREE.DodecahedronGeometry(0.32, 1);
    this.smokeMat = new THREE.MeshBasicMaterial({
      color: '#ffffff',
      transparent: true,
      opacity: 0.56,
      depthWrite: false,
    });
    this.smokeMesh = new THREE.InstancedMesh(this.smokeGeom, this.smokeMat, MAX_SMOKE);
    this.smokeMesh.frustumCulled = false;
    this.group.add(this.smokeMesh);

    for (let i = 0; i < MAX_SMOKE; i++) {
      this.smokePool.push({
        active: false,
        x: 0,
        y: -10,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        startScale: 0.5,
        endScale: 1.5,
        age: 0,
        maxAge: 1,
        color: new THREE.Color(0x3a3e44),
      });
      this.smokeMesh.setMatrixAt(i, ZERO_MATRIX);
      this.smokeMesh.setColorAt(i, this.tmpColor.setHex(0x3a3e44));
    }

    // Expanding ground wave rings pool
    this.waveRingGeom = new THREE.RingGeometry(0.84, 1.0, 36);
    this.waveRingGeom.rotateX(-Math.PI / 2);
    for (let i = 0; i < MAX_WAVE_RINGS; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: '#ffffff',
        transparent: true,
        opacity: 0.8,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(this.waveRingGeom, mat);
      mesh.visible = false;
      this.group.add(mesh);
      this.waveRingPool.push({
        active: false,
        mesh,
        mat,
        age: 0,
        duration: 0.6,
        startRadius: 0.6,
        endRadius: 6,
        baseOpacity: 0.8,
      });
    }

    // Fire zone rising 3D flame plumes pool
    this.flamePlumeGeom = new THREE.ConeGeometry(0.28, 1.05, 6);
    this.flamePlumeMat = new THREE.MeshBasicMaterial({
      color: '#ffffff',
      transparent: true,
      opacity: 0.82,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.flamePlumeMesh = new THREE.InstancedMesh(
      this.flamePlumeGeom,
      this.flamePlumeMat,
      MAX_FIRE_PLUMES,
    );
    this.flamePlumeMesh.frustumCulled = false;
    for (let i = 0; i < MAX_FIRE_PLUMES; i++) {
      this.flamePlumeMesh.setMatrixAt(i, ZERO_MATRIX);
      this.flamePlumeMesh.setColorAt(i, this.tmpColor.setHex(0xff7722));
    }
    this.group.add(this.flamePlumeMesh);

    // Expanding 3D fireballs & ground shockwave rings pool
    this.expSphereGeom = new THREE.SphereGeometry(1, 14, 12);
    this.expRingGeom = new THREE.RingGeometry(0.76, 1.0, 28);
    this.expRingGeom.rotateX(-Math.PI / 2);

    for (let i = 0; i < MAX_EXPLOSIONS; i++) {
      const g = new THREE.Group();
      g.visible = false;

      const coreMat = new THREE.MeshBasicMaterial({
        color: '#fff6b8',
        transparent: true,
        opacity: 0.95,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const outerMat = new THREE.MeshBasicMaterial({
        color: '#ff6414',
        transparent: true,
        opacity: 0.78,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const ringMat = new THREE.MeshBasicMaterial({
        color: '#ffbe47',
        transparent: true,
        opacity: 0.85,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });

      const coreMesh = new THREE.Mesh(this.expSphereGeom, coreMat);
      const outerMesh = new THREE.Mesh(this.expSphereGeom, outerMat);
      const ringMesh = new THREE.Mesh(this.expRingGeom, ringMat);
      ringMesh.position.y = 0.09;

      g.add(coreMesh, outerMesh, ringMesh);
      this.group.add(g);

      this.explosionPool.push({
        active: false,
        group: g,
        coreMesh,
        outerMesh,
        ringMesh,
        age: 0,
        duration: 0.55,
        maxRadius: 2.5,
      });
    }

    // Vertical spawn beam pillars pool
    this.beamPillarGeom = new THREE.CylinderGeometry(0.55, 0.92, 10, 14, 1, true);
    this.beamRingGeom = new THREE.RingGeometry(0.85, 1.25, 24);
    this.beamRingGeom.rotateX(-Math.PI / 2);

    for (let i = 0; i < MAX_SPAWN_BEAMS; i++) {
      const g = new THREE.Group();
      g.visible = false;

      const pillarMat = new THREE.MeshBasicMaterial({
        color: '#4de2ff',
        transparent: true,
        opacity: 0.52,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const ringMat = new THREE.MeshBasicMaterial({
        color: '#8ef0ff',
        transparent: true,
        opacity: 0.8,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });

      const pillarMesh = new THREE.Mesh(this.beamPillarGeom, pillarMat);
      pillarMesh.position.y = 5.0;
      const ringMesh = new THREE.Mesh(this.beamRingGeom, ringMat);
      ringMesh.position.y = 0.08;

      g.add(pillarMesh, ringMesh);
      this.group.add(g);

      this.beamPool.push({
        active: false,
        group: g,
        pillarMesh,
        ringMesh,
        age: 0,
        duration: 1.05,
      });
    }
  }

  processEvents(
    events: readonly Event3D[],
    sceneManager: SceneManager,
    ctx: EffectsEventContext,
  ): void {
    for (const ev of events) {
      switch (ev.type) {
        case 'TANK_FIRED': {
          const flashColor =
            ev.kind === 'AP_SHELL'
              ? 0x6ceeff
              : ev.kind === 'FLAME_SHELL'
                ? 0xff5a14
                : 0xffc65c;
          sceneManager.spawnFlashLight(ev.x, ev.y + 0.15, ev.z, flashColor, 7.5, 11, 0.11);
          break;
        }

        case 'VOXEL_DAMAGED': {
          this.spawnDebrisBurst(ev.x, ev.y, ev.z, tileDebrisColor(ev.tileType), 5, 5.2);
          break;
        }

        case 'VOXEL_DESTROYED': {
          this.spawnDebrisBurst(ev.x, ev.y, ev.z, tileDebrisColor(ev.tileType), 12, 7.4);
          this.spawnSparkBurst(ev.x, ev.y, ev.z, 0xffd27d, 5, 7.0);
          break;
        }

        case 'BULLET_BOUNCED': {
          this.spawnSparkBurst(ev.x, ev.y, ev.z, 0xfff08a, 14, 11.0);
          sceneManager.spawnFlashLight(ev.x, ev.y, ev.z, 0xffe485, 5.5, 8, 0.1);
          break;
        }

        case 'ARMOR_BLOCKED': {
          this.spawnSparkBurst(ev.x, ev.y, ev.z, 0x70f0ff, 16, 12.0);
          sceneManager.spawnFlashLight(ev.x, ev.y, ev.z, 0x6eeeff, 6.5, 9, 0.14);
          break;
        }

        case 'TANK_HIT': {
          this.spawnSparkBurst(ev.x, ev.y, ev.z, 0xffa838, 12, 10.0);
          sceneManager.spawnFlashLight(ev.x, ev.y, ev.z, 0xff8b24, 7.5, 10, 0.16);
          break;
        }

        case 'TANK_DESTROYED': {
          this.spawnExplosion(ev.x, ev.y, ev.z, 2.7, 0.62);
          this.spawnDebrisBurst(ev.x, ev.y + 0.4, ev.z, 0x454b54, 14, 9.2);
          this.spawnSparkBurst(ev.x, ev.y + 0.5, ev.z, 0xffb338, 18, 13.5);
          this.spawnSmokeBurst(ev.x, ev.y + 0.4, ev.z, 0x2f333a, 6, 3.2, 0.55, 1.85, 0.95);
          sceneManager.spawnFlashLight(ev.x, ev.y + 1.0, ev.z, 0xff771c, 16, 18, 0.42);
          break;
        }

        case 'EXPLOSION': {
          const rad = Math.max(1.5, ev.radius);
          const isMineOrGrenade = ev.kind === 'MINE' || ev.kind === 'GRENADE';
          this.spawnExplosion(
            ev.x,
            ev.y,
            ev.z,
            isMineOrGrenade ? Math.max(2.9, rad) : rad,
            ev.kind === 'BASE' ? 0.9 : isMineOrGrenade ? 0.68 : 0.58,
          );
          if (isMineOrGrenade) {
            // Dramatic upward dirt & dark-metal shrapnel + shockwave ring
            this.spawnDebrisBurst(ev.x, ev.y + 0.25, ev.z, 0x7c6449, 10, 9.8, 1.55);
            this.spawnDebrisBurst(ev.x, ev.y + 0.3, ev.z, 0x454d58, 8, 10.6, 1.45);
            this.spawnSmokeBurst(ev.x, ev.y + 0.35, ev.z, 0x3b3835, 7, 3.8, 0.5, 1.9, 0.95);
            this.spawnWaveRing(
              ev.x,
              ev.z,
              ev.kind === 'GRENADE' ? 0xffd166 : 0xff8a2b,
              0.5,
              Math.max(4.6, rad * 1.45),
              0.52,
              0.92,
            );
            this.spawnSparkBurst(ev.x, ev.y + 0.35, ev.z, 0xffcc52, 22, 14.5);
            sceneManager.spawnFlashLight(ev.x, ev.y + 1.2, ev.z, 0xff8224, 18, 20, 0.46);
          } else {
            this.spawnSparkBurst(ev.x, ev.y + 0.3, ev.z, 0xffc147, 14, 12.0);
            sceneManager.spawnFlashLight(ev.x, ev.y + 1.0, ev.z, 0xff7c24, 14, 16, 0.38);
          }
          break;
        }

        case 'MINE_DETONATED': {
          this.spawnExplosion(ev.x, 0.45, ev.z, 3.1, 0.68);
          this.spawnWaveRing(ev.x, ev.z, 0xff922b, 0.55, 5.2, 0.52, 0.92);
          // Upward blasted dirt & metal shrapnel fountain
          this.spawnDebrisBurst(ev.x, 0.25, ev.z, 0x7a6248, 12, 10.2, 1.65);
          this.spawnDebrisBurst(ev.x, 0.3, ev.z, 0x424a54, 10, 11.2, 1.5);
          this.spawnSmokeBurst(ev.x, 0.35, ev.z, 0x3a3633, 8, 4.2, 0.55, 2.0, 1.05);
          this.spawnSparkBurst(ev.x, 0.4, ev.z, 0xffc447, 20, 14.0);
          sceneManager.spawnFlashLight(ev.x, 1.2, ev.z, 0xff7b1c, 18, 19, 0.45);
          break;
        }

        case 'TANK_LAUNCHED': {
          // Upward shockwave ring & smoke puff at takeoff (fromX, fromZ)
          this.spawnWaveRing(ev.fromX, ev.fromZ, 0xffb84d, 0.6, 4.2, 0.5, 0.9);
          this.spawnSmokeBurst(ev.fromX, 0.3, ev.fromZ, 0x4a4642, 9, 4.4, 0.52, 1.9, 0.95);
          this.spawnVerticalSparkBurst(ev.fromX, 0.25, ev.fromZ, 0xffc857, 16, 11.5);
          sceneManager.spawnFlashLight(ev.fromX, 1.0, ev.fromZ, 0xff9f38, 11, 14, 0.3);
          break;
        }

        case 'TANK_SLOWED': {
          this.spawnSmokeBurst(ev.x, 0.45, ev.z, 0x2b2826, 7, 2.8, 0.4, 1.35, 0.9);
          this.spawnSparkBurst(ev.x, 0.4, ev.z, 0xff9124, 10, 7.5);
          break;
        }

        case 'PICKUP_COLLECTED': {
          const accentHex = getPickupAccentHex(ev.category, ev.rarity);
          this.spawnVerticalSparkBurst(ev.x, 0.55, ev.z, accentHex, 24, 11.0);
          this.spawnVerticalSparkBurst(ev.x, 0.65, ev.z, 0xffffff, 8, 9.0);
          this.spawnWaveRing(ev.x, ev.z, accentHex, 0.45, 2.8, 0.44, 0.85);
          sceneManager.spawnFlashLight(ev.x, 1.3, ev.z, accentHex, 9, 11, 0.32);
          break;
        }

        case 'SPIDER_WEB_CAST': {
          // Cool expanding silver-white wave ring across the battlefield
          this.spawnWaveRing(ctx.playerX, ctx.playerZ, 0xe8f6ff, 0.9, 28.0, 1.15, 0.92);
          this.spawnWaveRing(ctx.playerX, ctx.playerZ, 0xbbe6ff, 0.5, 18.0, 0.82, 0.72);
          this.spawnVerticalSparkBurst(ctx.playerX, 0.8, ctx.playerZ, 0xeef8ff, 22, 10.5);
          sceneManager.spawnFlashLight(ctx.playerX, 2.2, ctx.playerZ, 0xdff4ff, 14, 22, 0.55);
          break;
        }

        case 'FIRE_EXTINGUISHED': {
          // Brief cool cyan-white mist burst at fire zones & player
          const targets =
            ctx.fireZones.length > 0 ? ctx.fireZones : this.recentFireZones;
          const maxZones = Math.min(targets.length, 10);
          for (let i = 0; i < maxZones; i++) {
            const z = targets[i];
            this.spawnSmokeBurst(z.x, 0.4, z.z, 0xb8f6ff, 5, 3.2, 0.48, 1.75, 0.85);
            this.spawnVerticalSparkBurst(z.x, 0.45, z.z, 0x7ef2ff, 6, 7.2);
          }
          this.spawnWaveRing(ctx.playerX, ctx.playerZ, 0x7ef2ff, 0.8, 16.0, 0.72, 0.8);
          this.spawnSmokeBurst(ctx.playerX, 0.7, ctx.playerZ, 0xd8fbff, 8, 3.8, 0.5, 1.8, 0.8);
          sceneManager.spawnFlashLight(ctx.playerX, 1.8, ctx.playerZ, 0x7ef2ff, 11, 18, 0.4);
          break;
        }

        case 'MINE_SWEEPER_ACTIVATED': {
          this.spawnWaveRing(ctx.playerX, ctx.playerZ, 0x34d399, 0.8, 22.0, 0.85, 0.85);
          sceneManager.spawnFlashLight(ctx.playerX, 1.6, ctx.playerZ, 0x34d399, 9, 15, 0.35);
          break;
        }

        case 'BASE_FORTIFIED': {
          this.spawnWaveRing(ctx.baseX, ctx.baseZ, 0xffd43b, 1.0, 7.2, 0.75, 0.9);
          this.spawnVerticalSparkBurst(ctx.baseX, 0.8, ctx.baseZ, 0xffe478, 18, 9.5);
          sceneManager.spawnFlashLight(ctx.baseX, 2.2, ctx.baseZ, 0xffd43b, 12, 16, 0.48);
          break;
        }

        case 'BASE_DESTROYED': {
          this.spawnExplosion(ev.x, 1.0, ev.z, 4.4, 1.05);
          this.spawnDebrisBurst(ev.x, 1.1, ev.z, 0xd8b23c, 22, 10.5);
          this.spawnSparkBurst(ev.x, 1.2, ev.z, 0xffe066, 26, 15.0);
          sceneManager.spawnFlashLight(ev.x, 2.0, ev.z, 0xff9424, 22, 24, 0.72);
          break;
        }

        case 'TANK_SPAWNED': {
          const colorHex = ev.team === 'PLAYER' ? 0xffdb52 : 0x45deff;
          this.spawnBeam(ev.x, ev.z, colorHex);
          sceneManager.spawnFlashLight(ev.x, 1.8, ev.z, colorHex, 8, 12, 0.55);
          break;
        }

        default:
          break;
      }
    }
  }

  sync(
    projectiles: readonly ProjectileSnapshot3D[],
    fireZones: readonly FireZoneSnapshot3D[],
    tanks: readonly TankSnapshot3D[],
    dt: number,
  ): void {
    const safeDt = Math.min(Math.max(dt, 0.0001), 0.1);
    this.clock += safeDt;

    if (fireZones.length > 0) {
      this.recentFireZones = fireZones.map((z) => ({ x: z.x, z: z.z }));
    }

    // Periodic rising dark smoke puffs from slowed/damaged tank tracks
    this.slowedSmokeTimer += safeDt;
    if (this.slowedSmokeTimer >= 0.16) {
      this.slowedSmokeTimer = 0;
      for (const tank of tanks) {
        if (!tank.alive || tank.slowedTimer <= 0) continue;
        const ox = (Math.random() - 0.5) * 1.1;
        const oz = (Math.random() - 0.5) * 1.1;
        this.spawnSmokeBurst(
          tank.x + ox,
          tank.y + 0.45,
          tank.z + oz,
          0x2d2b29,
          1,
          1.4,
          0.32,
          1.15,
          0.85,
        );
      }
    }

    this.syncProjectiles(projectiles);
    this.updateDebris(safeDt);
    this.updateSparks(safeDt);
    this.updateSmoke(safeDt);
    this.updateWaveRings(safeDt);
    this.updateExplosions(safeDt);
    this.updateSpawnBeams(safeDt);
    this.updateFireZones(fireZones);
  }

  private createProjectileVisual(kind: ProjectileKind3D): ProjectileVisual {
    const g = new THREE.Group();
    g.rotation.order = 'YXZ';

    switch (kind) {
      case 'PRIMARY': {
        g.add(
          new THREE.Mesh(this.primaryCoreGeom, this.primaryCoreMat),
          new THREE.Mesh(this.primaryGlowGeom, this.primaryGlowMat),
        );
        break;
      }
      case 'MACHINE_GUN': {
        g.add(new THREE.Mesh(this.mgGeom, this.mgMat));
        break;
      }
      case 'AP_SHELL': {
        g.add(
          new THREE.Mesh(this.apCoreGeom, this.apCoreMat),
          new THREE.Mesh(this.apGlowGeom, this.apGlowMat),
        );
        break;
      }
      case 'HE_SHELL': {
        g.add(
          new THREE.Mesh(this.heGeom, this.heMat),
          new THREE.Mesh(this.primaryGlowGeom, this.primaryGlowMat),
        );
        break;
      }
      case 'FLAME_SHELL': {
        g.add(
          new THREE.Mesh(this.flameCoreGeom, this.flameCoreMat),
          new THREE.Mesh(this.flameOuterGeom, this.flameOuterMat),
        );
        break;
      }
    }

    return { group: g, kind };
  }

  private syncProjectiles(projectiles: readonly ProjectileSnapshot3D[]): void {
    const activeIds = new Set<string>();

    for (const p of projectiles) {
      activeIds.add(p.id);
      let vis = this.projectileMap.get(p.id);
      if (!vis || vis.kind !== p.kind) {
        if (vis) {
          this.projGroup.remove(vis.group);
        }
        vis = this.createProjectileVisual(p.kind);
        this.projectileMap.set(p.id, vis);
        this.projGroup.add(vis.group);
      }

      vis.group.position.set(p.x, p.y, p.z);
      vis.group.rotation.y = p.yaw;
      vis.group.rotation.x = p.pitch;

      if (p.kind === 'FLAME_SHELL') {
        const pulse = 0.9 + 0.25 * Math.sin(this.clock * 28 + p.x);
        vis.group.scale.setScalar(pulse);
      }
    }

    for (const [id, vis] of this.projectileMap) {
      if (!activeIds.has(id)) {
        this.projGroup.remove(vis.group);
        this.projectileMap.delete(id);
      }
    }
  }

  private spawnDebrisBurst(
    x: number,
    y: number,
    z: number,
    colorHex: number,
    count: number,
    speed: number,
    verticalBoost = 1.0,
  ): void {
    for (let i = 0; i < count; i++) {
      const p = this.debrisPool[this.debrisCursor];
      this.debrisCursor = (this.debrisCursor + 1) % MAX_DEBRIS;

      const angle = Math.random() * Math.PI * 2;
      const horiz = (0.35 + Math.random() * 0.85) * speed;
      p.active = true;
      p.x = x + (Math.random() - 0.5) * 0.35;
      p.y = Math.max(0.2, y + (Math.random() - 0.5) * 0.35);
      p.z = z + (Math.random() - 0.5) * 0.35;
      p.vx = Math.cos(angle) * horiz;
      p.vy = (2.6 + Math.random() * speed * 0.72) * verticalBoost;
      p.vz = Math.sin(angle) * horiz;
      p.rx = Math.random() * Math.PI;
      p.ry = Math.random() * Math.PI;
      p.rz = Math.random() * Math.PI;
      p.vrx = (Math.random() - 0.5) * 14;
      p.vry = (Math.random() - 0.5) * 14;
      p.vrz = (Math.random() - 0.5) * 14;
      p.size = 0.12 + Math.random() * 0.18;
      p.age = 0;
      p.maxAge = 0.75 + Math.random() * 0.65;
      p.color.setHex(colorHex).offsetHSL(0, 0, (Math.random() - 0.5) * 0.1);
    }
  }

  private spawnVerticalSparkBurst(
    x: number,
    y: number,
    z: number,
    colorHex: number,
    count: number,
    speed: number,
  ): void {
    for (let i = 0; i < count; i++) {
      const s = this.sparkPool[this.sparkCursor];
      this.sparkCursor = (this.sparkCursor + 1) % MAX_SPARKS;

      const theta = Math.random() * Math.PI * 2;
      const horiz = (0.12 + Math.random() * 0.38) * speed;
      s.active = true;
      s.x = x + (Math.random() - 0.5) * 0.45;
      s.y = Math.max(0.2, y + Math.random() * 0.35);
      s.z = z + (Math.random() - 0.5) * 0.45;
      s.vx = Math.cos(theta) * horiz;
      s.vy = (0.55 + Math.random() * 0.65) * speed;
      s.vz = Math.sin(theta) * horiz;
      s.age = 0;
      s.maxAge = 0.38 + Math.random() * 0.32;
      s.color.setHex(colorHex);
    }
  }

  private spawnSmokeBurst(
    x: number,
    y: number,
    z: number,
    colorHex: number,
    count: number,
    riseSpeed: number,
    startScale: number,
    endScale: number,
    maxAge: number,
  ): void {
    for (let i = 0; i < count; i++) {
      const p = this.smokePool[this.smokeCursor];
      this.smokeCursor = (this.smokeCursor + 1) % MAX_SMOKE;

      const angle = Math.random() * Math.PI * 2;
      const spread = (0.3 + Math.random() * 1.1) * (riseSpeed * 0.45);
      p.active = true;
      p.x = x + (Math.random() - 0.5) * 0.45;
      p.y = Math.max(0.18, y + (Math.random() - 0.5) * 0.2);
      p.z = z + (Math.random() - 0.5) * 0.45;
      p.vx = Math.cos(angle) * spread;
      p.vy = riseSpeed * (0.65 + Math.random() * 0.55);
      p.vz = Math.sin(angle) * spread;
      p.startScale = startScale * (0.85 + Math.random() * 0.3);
      p.endScale = endScale * (0.85 + Math.random() * 0.35);
      p.age = 0;
      p.maxAge = maxAge * (0.78 + Math.random() * 0.42);
      p.color.setHex(colorHex).offsetHSL(0, 0, (Math.random() - 0.5) * 0.08);
    }
  }

  private spawnWaveRing(
    x: number,
    z: number,
    colorHex: number,
    startRadius: number,
    endRadius: number,
    duration: number,
    baseOpacity: number,
  ): void {
    let slot = this.waveRingPool.find((r) => !r.active);
    if (!slot) {
      slot = this.waveRingPool.reduce((oldest, cur) =>
        cur.age / cur.duration > oldest.age / oldest.duration ? cur : oldest,
      );
    }
    slot.active = true;
    slot.age = 0;
    slot.duration = duration;
    slot.startRadius = startRadius;
    slot.endRadius = endRadius;
    slot.baseOpacity = baseOpacity;
    slot.mat.color.setHex(colorHex);
    slot.mat.opacity = baseOpacity;
    slot.mesh.position.set(x, 0.12, z);
    slot.mesh.scale.set(startRadius, startRadius, 1);
    slot.mesh.visible = true;
  }

  private spawnSparkBurst(
    x: number,
    y: number,
    z: number,
    colorHex: number,
    count: number,
    speed: number,
  ): void {
    for (let i = 0; i < count; i++) {
      const s = this.sparkPool[this.sparkCursor];
      this.sparkCursor = (this.sparkCursor + 1) % MAX_SPARKS;

      const theta = Math.random() * Math.PI * 2;
      const elev = (Math.random() - 0.15) * Math.PI * 0.55;
      const spd = (0.45 + Math.random() * 0.75) * speed;
      s.active = true;
      s.x = x;
      s.y = Math.max(0.15, y);
      s.z = z;
      s.vx = Math.cos(theta) * Math.cos(elev) * spd;
      s.vy = Math.abs(Math.sin(elev)) * spd + 1.4;
      s.vz = Math.sin(theta) * Math.cos(elev) * spd;
      s.age = 0;
      s.maxAge = 0.22 + Math.random() * 0.24;
      s.color.setHex(colorHex);
    }
  }

  private spawnExplosion(
    x: number,
    y: number,
    z: number,
    maxRadius: number,
    duration: number,
  ): void {
    let slot = this.explosionPool.find((e) => !e.active);
    if (!slot) {
      slot = this.explosionPool.reduce((oldest, cur) =>
        cur.age / cur.duration > oldest.age / oldest.duration ? cur : oldest,
      );
    }
    slot.active = true;
    slot.age = 0;
    slot.duration = duration;
    slot.maxRadius = maxRadius;
    slot.group.position.set(x, Math.max(0.25, y), z);
    slot.ringMesh.position.y = -Math.max(0.25, y) + 0.09;
    slot.group.visible = true;
  }

  private spawnBeam(x: number, z: number, colorHex: number): void {
    let slot = this.beamPool.find((b) => !b.active);
    if (!slot) {
      slot = this.beamPool[0];
    }
    slot.active = true;
    slot.age = 0;
    slot.duration = 1.1;
    slot.group.position.set(x, 0, z);
    (slot.pillarMesh.material as THREE.MeshBasicMaterial).color.setHex(colorHex);
    (slot.ringMesh.material as THREE.MeshBasicMaterial).color.setHex(colorHex);
    slot.group.visible = true;
  }

  private updateDebris(dt: number): void {
    let anyDirty = false;
    const gravity = -18.5;

    for (let i = 0; i < MAX_DEBRIS; i++) {
      const p = this.debrisPool[i];
      if (!p.active) continue;
      anyDirty = true;

      p.age += dt;
      if (p.age >= p.maxAge) {
        p.active = false;
        this.debrisMesh.setMatrixAt(i, ZERO_MATRIX);
        continue;
      }

      p.vy += gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;

      const floorY = p.size * 0.5;
      if (p.y < floorY) {
        p.y = floorY;
        if (Math.abs(p.vy) > 1.2) {
          p.vy = -p.vy * 0.42;
          p.vx *= 0.72;
          p.vz *= 0.72;
        } else {
          p.vy = 0;
          p.vx *= 0.82;
          p.vz *= 0.82;
        }
      }

      p.rx += p.vrx * dt;
      p.ry += p.vry * dt;
      p.rz += p.vrz * dt;

      const lifeT = p.age / p.maxAge;
      const scaleFade = lifeT > 0.72 ? Math.max(0.01, 1 - (lifeT - 0.72) / 0.28) : 1;
      const s = p.size * scaleFade;

      this.dummy.position.set(p.x, p.y, p.z);
      this.dummy.rotation.set(p.rx, p.ry, p.rz);
      this.dummy.scale.set(s, s, s);
      this.dummy.updateMatrix();
      this.debrisMesh.setMatrixAt(i, this.dummy.matrix);
      this.debrisMesh.setColorAt(i, p.color);
    }

    if (anyDirty) {
      this.debrisMesh.instanceMatrix.needsUpdate = true;
      if (this.debrisMesh.instanceColor) {
        this.debrisMesh.instanceColor.needsUpdate = true;
      }
    }
  }

  private updateSparks(dt: number): void {
    let anyDirty = false;

    for (let i = 0; i < MAX_SPARKS; i++) {
      const s = this.sparkPool[i];
      if (!s.active) continue;
      anyDirty = true;

      s.age += dt;
      if (s.age >= s.maxAge) {
        s.active = false;
        this.sparkMesh.setMatrixAt(i, ZERO_MATRIX);
        continue;
      }

      s.vy -= 16.0 * dt;
      s.x += s.vx * dt;
      s.y = Math.max(0.06, s.y + s.vy * dt);
      s.z += s.vz * dt;

      const fade = 1 - s.age / s.maxAge;
      this.dummy.position.set(s.x, s.y, s.z);
      this.tmpVec.set(s.x + s.vx, s.y + s.vy, s.z + s.vz);
      this.dummy.lookAt(this.tmpVec);
      this.dummy.scale.set(fade, fade, 0.6 + fade * 1.1);
      this.dummy.updateMatrix();
      this.sparkMesh.setMatrixAt(i, this.dummy.matrix);
      this.sparkMesh.setColorAt(i, s.color);
    }

    if (anyDirty) {
      this.sparkMesh.instanceMatrix.needsUpdate = true;
      if (this.sparkMesh.instanceColor) {
        this.sparkMesh.instanceColor.needsUpdate = true;
      }
    }
  }

  private updateExplosions(dt: number): void {
    for (const exp of this.explosionPool) {
      if (!exp.active) continue;
      exp.age += dt;
      if (exp.age >= exp.duration) {
        exp.active = false;
        exp.group.visible = false;
        continue;
      }

      const t = exp.age / exp.duration;
      const easeOut = 1 - (1 - t) * (1 - t);

      const coreScale = Math.max(0.05, exp.maxRadius * 0.45 * (1 - t * 0.85));
      const outerScale = Math.max(0.1, exp.maxRadius * (0.28 + easeOut * 0.72));
      const ringScale = Math.max(0.1, exp.maxRadius * (0.2 + easeOut * 1.15));

      exp.coreMesh.scale.setScalar(coreScale);
      exp.outerMesh.scale.setScalar(outerScale);
      exp.ringMesh.scale.set(ringScale, ringScale, 1);

      const coreMat = exp.coreMesh.material as THREE.MeshBasicMaterial;
      const outerMat = exp.outerMesh.material as THREE.MeshBasicMaterial;
      const ringMat = exp.ringMesh.material as THREE.MeshBasicMaterial;

      coreMat.opacity = Math.max(0, (1 - t) * 1.1);
      outerMat.opacity = Math.max(0, (1 - t) * 0.82);
      ringMat.opacity = Math.max(0, (1 - t) * 0.9);
    }
  }

  private updateSpawnBeams(dt: number): void {
    for (const beam of this.beamPool) {
      if (!beam.active) continue;
      beam.age += dt;
      if (beam.age >= beam.duration) {
        beam.active = false;
        beam.group.visible = false;
        continue;
      }

      const t = beam.age / beam.duration;
      const radiusScale = 1 - t * 0.65;
      const ringScale = 0.5 + t * 1.6;
      beam.pillarMesh.scale.set(radiusScale, 1, radiusScale);
      beam.pillarMesh.rotation.y += dt * 3.5;
      beam.ringMesh.scale.set(ringScale, ringScale, 1);

      const fade = Math.sin((1 - t) * Math.PI * 0.5);
      (beam.pillarMesh.material as THREE.MeshBasicMaterial).opacity = fade * 0.52;
      (beam.ringMesh.material as THREE.MeshBasicMaterial).opacity = fade * 0.82;
    }
  }

  private updateFireZones(fireZones: readonly FireZoneSnapshot3D[]): void {
    let slot = 0;

    for (let zIdx = 0; zIdx < fireZones.length && slot < MAX_FIRE_PLUMES; zIdx++) {
      const zone = fireZones[zIdx];
      const intensity = Math.max(0.15, zone.intensity);

      // 3 dancing flame tongues per active fire zone
      for (let k = 0; k < 3 && slot < MAX_FIRE_PLUMES; k++) {
        const phase = this.clock * (6.2 + k * 1.8) + zIdx * 2.1 + k * 2.09;
        const rise = (phase % 1.4) / 1.4; // 0..1 rising cycle
        const angle = k * 2.094 + this.clock * 1.4 + zIdx;
        const rad = 0.28 * (1 - rise * 0.5);

        const fx = zone.x + Math.cos(angle) * rad;
        const fz = zone.z + Math.sin(angle) * rad;
        const fy = 0.25 + rise * 1.35 * intensity;
        const scaleW = (0.75 + 0.35 * Math.sin(phase * 3)) * (1 - rise * 0.55) * intensity;
        const scaleH = (0.85 + 0.45 * Math.cos(phase * 2.5)) * (1 - rise * 0.3) * intensity;

        this.dummy.position.set(fx, fy, fz);
        this.dummy.rotation.set(0, angle, 0);
        this.dummy.scale.set(scaleW, scaleH, scaleW);
        this.dummy.updateMatrix();
        this.flamePlumeMesh.setMatrixAt(slot, this.dummy.matrix);

        // Hot yellow core at bottom transitioning to deep fiery orange-red at top
        if (rise < 0.35) {
          this.tmpColor.setHex(0xffe156);
        } else if (rise < 0.72) {
          this.tmpColor.setHex(0xff7722);
        } else {
          this.tmpColor.setHex(0xd93818);
        }
        this.flamePlumeMesh.setColorAt(slot, this.tmpColor);
        slot++;
      }
    }

    // Clear unused plume slots
    for (let i = slot; i < MAX_FIRE_PLUMES; i++) {
      this.flamePlumeMesh.setMatrixAt(i, ZERO_MATRIX);
    }

    this.flamePlumeMesh.instanceMatrix.needsUpdate = true;
    if (this.flamePlumeMesh.instanceColor) {
      this.flamePlumeMesh.instanceColor.needsUpdate = true;
    }
  }

  private updateSmoke(dt: number): void {
    let anyDirty = false;

    for (let i = 0; i < MAX_SMOKE; i++) {
      const p = this.smokePool[i];
      if (!p.active) continue;
      anyDirty = true;

      p.age += dt;
      if (p.age >= p.maxAge) {
        p.active = false;
        this.smokeMesh.setMatrixAt(i, ZERO_MATRIX);
        continue;
      }

      const drag = Math.max(0, 1 - dt * 2.2);
      p.vx *= drag;
      p.vz *= drag;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;

      const t = p.age / p.maxAge;
      const fadeShrink = t > 0.65 ? Math.max(0.01, 1 - (t - 0.65) / 0.35) : 1;
      const scale = (p.startScale + (p.endScale - p.startScale) * t) * fadeShrink;

      this.dummy.position.set(p.x, p.y, p.z);
      this.dummy.rotation.set(t * 2.1 + i, t * 1.7 + i * 0.5, 0);
      this.dummy.scale.set(scale, scale, scale);
      this.dummy.updateMatrix();
      this.smokeMesh.setMatrixAt(i, this.dummy.matrix);
      this.smokeMesh.setColorAt(i, p.color);
    }

    if (anyDirty) {
      this.smokeMesh.instanceMatrix.needsUpdate = true;
      if (this.smokeMesh.instanceColor) {
        this.smokeMesh.instanceColor.needsUpdate = true;
      }
    }
  }

  private updateWaveRings(dt: number): void {
    for (const ring of this.waveRingPool) {
      if (!ring.active) continue;
      ring.age += dt;
      if (ring.age >= ring.duration) {
        ring.active = false;
        ring.mesh.visible = false;
        continue;
      }

      const t = ring.age / ring.duration;
      const easeOut = 1 - (1 - t) * (1 - t);
      const radius = ring.startRadius + (ring.endRadius - ring.startRadius) * easeOut;
      ring.mesh.scale.set(radius, radius, 1);
      ring.mat.opacity = ring.baseOpacity * (1 - t);
    }
  }

  dispose(): void {
    this.primaryCoreGeom.dispose();
    this.primaryGlowGeom.dispose();
    this.mgGeom.dispose();
    this.apCoreGeom.dispose();
    this.apGlowGeom.dispose();
    this.heGeom.dispose();
    this.flameCoreGeom.dispose();
    this.flameOuterGeom.dispose();

    this.primaryCoreMat.dispose();
    this.primaryGlowMat.dispose();
    this.mgMat.dispose();
    this.apCoreMat.dispose();
    this.apGlowMat.dispose();
    this.heMat.dispose();
    this.flameCoreMat.dispose();
    this.flameOuterMat.dispose();

    this.debrisGeom.dispose();
    this.debrisMat.dispose();
    this.sparkGeom.dispose();
    this.sparkMat.dispose();
    this.smokeGeom.dispose();
    this.smokeMat.dispose();
    this.flamePlumeGeom.dispose();
    this.flamePlumeMat.dispose();

    this.waveRingGeom.dispose();
    for (const ring of this.waveRingPool) {
      ring.mat.dispose();
    }

    this.expSphereGeom.dispose();
    this.expRingGeom.dispose();
    for (const exp of this.explosionPool) {
      (exp.coreMesh.material as THREE.Material).dispose();
      (exp.outerMesh.material as THREE.Material).dispose();
      (exp.ringMesh.material as THREE.Material).dispose();
    }

    this.beamPillarGeom.dispose();
    this.beamRingGeom.dispose();
    for (const beam of this.beamPool) {
      (beam.pillarMesh.material as THREE.Material).dispose();
      (beam.ringMesh.material as THREE.Material).dispose();
    }
  }
}
