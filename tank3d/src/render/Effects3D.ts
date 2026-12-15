import * as THREE from 'three';
import type {
  Event3D,
  FireZoneSnapshot3D,
  ProjectileKind3D,
  ProjectileSnapshot3D,
  TileType3D,
} from '../sim/types.ts';
import type { SceneManager } from './SceneManager.ts';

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

const MAX_DEBRIS = 200;
const MAX_SPARKS = 160;
const MAX_EXPLOSIONS = 18;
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

  processEvents(events: readonly Event3D[], sceneManager: SceneManager): void {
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
          sceneManager.spawnFlashLight(ev.x, ev.y + 1.0, ev.z, 0xff771c, 16, 18, 0.42);
          break;
        }

        case 'EXPLOSION': {
          const rad = Math.max(1.5, ev.radius);
          this.spawnExplosion(ev.x, ev.y, ev.z, rad, ev.kind === 'BASE' ? 0.9 : 0.58);
          this.spawnSparkBurst(ev.x, ev.y + 0.3, ev.z, 0xffc147, 14, 12.0);
          sceneManager.spawnFlashLight(ev.x, ev.y + 1.0, ev.z, 0xff7c24, 14, 16, 0.38);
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
    dt: number,
  ): void {
    const safeDt = Math.min(Math.max(dt, 0.0001), 0.1);
    this.clock += safeDt;

    this.syncProjectiles(projectiles);
    this.updateDebris(safeDt);
    this.updateSparks(safeDt);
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
      p.vy = 2.6 + Math.random() * speed * 0.72;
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
    this.flamePlumeGeom.dispose();
    this.flamePlumeMat.dispose();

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
