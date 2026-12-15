import * as THREE from 'three';
import {
  CELL_SIZE,
  HALF_WALL_HEIGHT,
  SUB_VOXEL_SIZE,
  WALL_HEIGHT,
} from '../sim/constants.ts';
import type {
  BaseEagleSnapshot3D,
  CellSnapshot3D,
  Snapshot3D,
} from '../sim/types.ts';
import {
  createGroundTexture,
  disposeGroundTextureCache,
  type TerrainTextureSet,
} from './GroundTextures3D.ts';

interface ForestEntry {
  cellKey: number;
  x: number;
  z: number;
  slot: number;
  scorched: boolean;
  scale: number;
  rotY: number;
}

const FOREST_FADE_RADIUS = 7.5;
const DYNAMIC_WALL_RESERVE = 64;
const ZERO_MATRIX = new THREE.Matrix4().makeScale(0, 0, 0);

function cellHash(col: number, row: number, salt: number): number {
  let h = (col * 374761393 + row * 668265263 + salt * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/**
 * Shortest squared XZ distance from point (px, pz) to segment (ax, az)-(bx, bz).
 */
function distSqPointToSegmentXZ(
  px: number,
  pz: number,
  ax: number,
  az: number,
  bx: number,
  bz: number,
): number {
  const vx = bx - ax;
  const vz = bz - az;
  const lenSq = vx * vx + vz * vz;
  if (lenSq < 1e-6) {
    const dx = px - ax;
    const dz = pz - az;
    return dx * dx + dz * dz;
  }
  const t = Math.max(0, Math.min(1, ((px - ax) * vx + (pz - az) * vz) / lenSq));
  const cx = ax + vx * t;
  const cz = az + vz * t;
  const dx = px - cx;
  const dz = pz - cz;
  return dx * dx + dz * dz;
}

export class TerrainMeshPool {
  readonly group = new THREE.Group();

  private readonly textures: TerrainTextureSet;
  private readonly maxAnisotropy: number;

  private currentLevelId = '';
  private lastMapRevision = -1;
  private cols = 0;

  // Dynamic level objects disposed on level change
  private levelGroup = new THREE.Group();
  private levelDisposables: Array<{ dispose(): void }> = [];

  // Shared geometries & materials
  private readonly subVoxelGeom: THREE.BoxGeometry;
  private readonly steelGeom: THREE.BoxGeometry;
  private readonly energyPlinthGeom: THREE.BoxGeometry;
  private readonly energyCrystalGeom: THREE.CylinderGeometry;
  private readonly riverGeom: THREE.PlaneGeometry;
  private readonly snowGeom: THREE.BoxGeometry;
  private readonly trunkGeom: THREE.CylinderGeometry;
  private readonly canopyLowGeom: THREE.ConeGeometry;
  private readonly canopyHighGeom: THREE.ConeGeometry;
  private readonly stumpGeom: THREE.CylinderGeometry;

  private readonly brickMat: THREE.MeshStandardMaterial;
  private readonly reinforcedBrickMat: THREE.MeshStandardMaterial;
  private readonly steelMat: THREE.MeshStandardMaterial;
  private readonly energyPlinthMat: THREE.MeshStandardMaterial;
  private readonly energyCrystalMat: THREE.MeshStandardMaterial;
  private readonly riverMat: THREE.MeshStandardMaterial;
  private readonly snowMat: THREE.MeshStandardMaterial;
  private readonly trunkMat: THREE.MeshStandardMaterial;
  private readonly canopyOpaqueLowMat: THREE.MeshStandardMaterial;
  private readonly canopyOpaqueHighMat: THREE.MeshStandardMaterial;
  private readonly canopyFadeLowMat: THREE.MeshStandardMaterial;
  private readonly canopyFadeHighMat: THREE.MeshStandardMaterial;
  private readonly stumpMat: THREE.MeshStandardMaterial;

  // Instanced meshes for current level
  private brickMesh: THREE.InstancedMesh | null = null;
  private reinforcedBrickMesh: THREE.InstancedMesh | null = null;
  private steelMesh: THREE.InstancedMesh | null = null;
  private energyPlinthMesh: THREE.InstancedMesh | null = null;
  private energyCrystalMesh: THREE.InstancedMesh | null = null;
  private riverMesh: THREE.InstancedMesh | null = null;
  private snowMesh: THREE.InstancedMesh | null = null;

  private forestTrunkMesh: THREE.InstancedMesh | null = null;
  private forestCanopyOpaqueLow: THREE.InstancedMesh | null = null;
  private forestCanopyOpaqueHigh: THREE.InstancedMesh | null = null;
  private forestCanopyFadeLow: THREE.InstancedMesh | null = null;
  private forestCanopyFadeHigh: THREE.InstancedMesh | null = null;
  private forestStumpMesh: THREE.InstancedMesh | null = null;

  // Slot lookup maps for O(1) incremental dirtyCell updates (supports SHOVEL REINFORCED_BRICK <-> STEEL)
  private brickSlots = new Map<number, number>();
  private reinforcedSlots = new Map<number, number>();
  private steelSlots = new Map<number, number>();
  private energySlots = new Map<number, number>();
  private forestSlots = new Map<number, number>();
  private forestEntries: ForestEntry[] = [];

  private brickCapacity = 0;
  private nextBrickBaseSlot = 0;
  private reinforcedCapacity = 0;
  private nextReinforcedBaseSlot = 0;
  private steelCapacity = 0;
  private nextSteelSlot = 0;

  // Base Eagle monument
  private baseGroup = new THREE.Group();
  private baseIntactGroup = new THREE.Group();
  private baseRuinGroup = new THREE.Group();
  private baseAuraMesh!: THREE.Mesh;
  private baseFortifiedGroup = new THREE.Group();
  private baseFortifiedRimMat!: THREE.MeshBasicMaterial;
  private baseFortifiedRingMat!: THREE.MeshBasicMaterial;
  private baseEagleWingsGroup = new THREE.Group();

  // Reusable scratch transforms
  private readonly dummyObj = new THREE.Object3D();
  private readonly tmpColor = new THREE.Color();
  private animTime = 0;

  constructor(textures: TerrainTextureSet, maxAnisotropy: number) {
    this.textures = textures;
    this.maxAnisotropy = maxAnisotropy;
    this.group.add(this.levelGroup);

    this.subVoxelGeom = new THREE.BoxGeometry(
      SUB_VOXEL_SIZE,
      HALF_WALL_HEIGHT,
      SUB_VOXEL_SIZE,
    );
    this.steelGeom = new THREE.BoxGeometry(CELL_SIZE, WALL_HEIGHT, CELL_SIZE);
    this.energyPlinthGeom = new THREE.BoxGeometry(CELL_SIZE * 0.94, 0.36, CELL_SIZE * 0.94);
    this.energyCrystalGeom = new THREE.CylinderGeometry(0.36, 0.56, WALL_HEIGHT - 0.16, 6);
    this.riverGeom = new THREE.PlaneGeometry(CELL_SIZE, CELL_SIZE);
    this.riverGeom.rotateX(-Math.PI / 2);
    this.snowGeom = new THREE.BoxGeometry(CELL_SIZE * 1.02, 0.05, CELL_SIZE * 1.02);

    this.trunkGeom = new THREE.CylinderGeometry(0.14, 0.21, 1.35, 7);
    this.canopyLowGeom = new THREE.ConeGeometry(0.84, 1.55, 7);
    this.canopyHighGeom = new THREE.ConeGeometry(0.62, 1.4, 7);
    this.stumpGeom = new THREE.CylinderGeometry(0.16, 0.24, 0.44, 7);

    this.brickMat = new THREE.MeshStandardMaterial({
      map: this.textures.brick,
      roughness: 0.78,
      metalness: 0.04,
    });
    this.reinforcedBrickMat = new THREE.MeshStandardMaterial({
      map: this.textures.reinforcedBrick,
      roughness: 0.68,
      metalness: 0.14,
    });
    this.steelMat = new THREE.MeshStandardMaterial({
      map: this.textures.steel,
      metalness: 0.68,
      roughness: 0.34,
    });
    this.energyPlinthMat = new THREE.MeshStandardMaterial({
      color: '#343c4a',
      metalness: 0.65,
      roughness: 0.38,
    });
    this.energyCrystalMat = new THREE.MeshStandardMaterial({
      map: this.textures.energyWall,
      color: '#8aa8ff',
      emissive: '#6e52ff',
      emissiveIntensity: 0.95,
      transparent: true,
      opacity: 0.85,
      roughness: 0.16,
      metalness: 0.18,
    });
    this.riverMat = new THREE.MeshStandardMaterial({
      map: this.textures.river,
      color: '#46b9fa',
      roughness: 0.14,
      metalness: 0.18,
      transparent: true,
      opacity: 0.84,
    });
    this.snowMat = new THREE.MeshStandardMaterial({
      map: this.textures.snow,
      color: '#f5fbff',
      roughness: 0.82,
      metalness: 0.02,
    });
    this.trunkMat = new THREE.MeshStandardMaterial({
      color: '#6b4a31',
      roughness: 0.9,
      metalness: 0.02,
    });
    this.canopyOpaqueLowMat = new THREE.MeshStandardMaterial({
      color: '#3c8c48',
      roughness: 0.82,
      metalness: 0.02,
    });
    this.canopyOpaqueHighMat = new THREE.MeshStandardMaterial({
      color: '#4ea854',
      roughness: 0.8,
      metalness: 0.02,
    });
    this.canopyFadeLowMat = new THREE.MeshStandardMaterial({
      color: '#3c8c48',
      roughness: 0.82,
      metalness: 0.02,
      transparent: true,
      opacity: 0.22,
      depthWrite: false,
    });
    this.canopyFadeHighMat = new THREE.MeshStandardMaterial({
      color: '#4ea854',
      roughness: 0.8,
      metalness: 0.02,
      transparent: true,
      opacity: 0.22,
      depthWrite: false,
    });
    this.stumpMat = new THREE.MeshStandardMaterial({
      color: '#2a2422',
      roughness: 0.96,
      metalness: 0.02,
    });

    this.buildBaseEagleMonument();
    this.group.add(this.baseGroup);
  }

  sync(
    snapshot: Snapshot3D,
    dt: number,
    playerX: number,
    playerZ: number,
    cameraX: number,
    cameraZ: number,
  ): void {
    this.animTime += dt;

    if (snapshot.levelId !== this.currentLevelId) {
      this.rebuildLevel(snapshot);
    } else if (snapshot.mapRevision !== this.lastMapRevision) {
      if (snapshot.dirtyCells.length > 0) {
        this.applyDirtyCells(snapshot.dirtyCells);
      } else {
        this.applyDirtyCells(snapshot.cells);
      }
      this.lastMapRevision = snapshot.mapRevision;
    }

    // Animate scrolling river water & subtle surface sheen
    this.textures.river.offset.x = (this.textures.river.offset.x + dt * 0.14) % 1;
    this.textures.river.offset.y = (this.textures.river.offset.y + dt * 0.08) % 1;
    if (this.riverMesh) {
      this.riverMesh.position.y = Math.sin(this.animTime * 2.2) * 0.015;
    }

    // Animate crystalline energy wall glow pulse
    this.energyCrystalMat.emissiveIntensity =
      0.78 + 0.42 * (0.5 + 0.5 * Math.sin(this.animTime * 3.8));

    // Update near-camera & near-player forest canopy transparency
    this.updateForestProximityFade(playerX, playerZ, cameraX, cameraZ);

    // Sync Base Eagle HQ state (including SHOVEL fortification golden shield rim)
    this.syncBaseEagle(snapshot.base, snapshot.baseFortifiedTimer);
  }

  private clearLevelMeshes(): void {
    this.group.remove(this.levelGroup);
    for (const item of this.levelDisposables) {
      item.dispose();
    }
    this.levelDisposables = [];
    this.levelGroup = new THREE.Group();
    this.group.add(this.levelGroup);

    this.brickMesh = null;
    this.reinforcedBrickMesh = null;
    this.steelMesh = null;
    this.energyPlinthMesh = null;
    this.energyCrystalMesh = null;
    this.riverMesh = null;
    this.snowMesh = null;
    this.forestTrunkMesh = null;
    this.forestCanopyOpaqueLow = null;
    this.forestCanopyOpaqueHigh = null;
    this.forestCanopyFadeLow = null;
    this.forestCanopyFadeHigh = null;
    this.forestStumpMesh = null;

    this.brickSlots.clear();
    this.reinforcedSlots.clear();
    this.steelSlots.clear();
    this.energySlots.clear();
    this.forestSlots.clear();
    this.forestEntries = [];

    this.brickCapacity = 0;
    this.nextBrickBaseSlot = 0;
    this.reinforcedCapacity = 0;
    this.nextReinforcedBaseSlot = 0;
    this.steelCapacity = 0;
    this.nextSteelSlot = 0;
  }

  private rebuildLevel(snapshot: Snapshot3D): void {
    this.clearLevelMeshes();
    this.currentLevelId = snapshot.levelId;
    this.lastMapRevision = snapshot.mapRevision;
    this.cols = snapshot.cols;

    this.buildGroundAndCanals(snapshot);
    this.buildPerimeterWalls(snapshot.worldWidth, snapshot.worldDepth);

    // Count instances per terrain type
    const brickCells: CellSnapshot3D[] = [];
    const reinforcedCells: CellSnapshot3D[] = [];
    const steelCells: CellSnapshot3D[] = [];
    const energyCells: CellSnapshot3D[] = [];
    const riverCells: CellSnapshot3D[] = [];
    const snowCells: CellSnapshot3D[] = [];
    const forestCells: CellSnapshot3D[] = [];

    for (const cell of snapshot.cells) {
      switch (cell.type) {
        case 'BRICK':
          brickCells.push(cell);
          break;
        case 'REINFORCED_BRICK':
          reinforcedCells.push(cell);
          break;
        case 'STEEL':
          steelCells.push(cell);
          break;
        case 'ENERGY_WALL':
          energyCells.push(cell);
          break;
        case 'RIVER':
          riverCells.push(cell);
          break;
        case 'SNOW':
          snowCells.push(cell);
          break;
        case 'FOREST':
          forestCells.push(cell);
          break;
        default:
          break;
      }
    }

    // 1. BRICK (8 sub-voxels per cell + spare dynamic slots)
    const brickTotalSlots = (brickCells.length + 32) * 8;
    this.brickCapacity = brickTotalSlots;
    this.nextBrickBaseSlot = brickCells.length * 8;
    this.brickMesh = new THREE.InstancedMesh(
      this.subVoxelGeom,
      this.brickMat,
      brickTotalSlots,
    );
    this.brickMesh.castShadow = true;
    this.brickMesh.receiveShadow = true;
    this.brickMesh.frustumCulled = false;
    this.levelGroup.add(this.brickMesh);
    this.levelDisposables.push(this.brickMesh);

    this.tmpColor.setRGB(1, 1, 1);
    for (let i = 0; i < brickTotalSlots; i++) {
      this.brickMesh.setMatrixAt(i, ZERO_MATRIX);
      this.brickMesh.setColorAt(i, this.tmpColor);
    }
    for (let i = 0; i < brickCells.length; i++) {
      const cell = brickCells[i];
      const key = cell.row * this.cols + cell.col;
      const baseSlot = i * 8;
      this.brickSlots.set(key, baseSlot);
      this.writeSubVoxelCell(this.brickMesh, baseSlot, cell, 'BRICK');
    }
    this.brickMesh.instanceMatrix.needsUpdate = true;
    if (this.brickMesh.instanceColor) {
      this.brickMesh.instanceColor.needsUpdate = true;
    }

    // 2. REINFORCED_BRICK (8 sub-voxels per cell + spare dynamic slots for SHOVEL transitions)
    const reinfTotalSlots = (reinforcedCells.length + DYNAMIC_WALL_RESERVE) * 8;
    this.reinforcedCapacity = reinfTotalSlots;
    this.nextReinforcedBaseSlot = reinforcedCells.length * 8;
    this.reinforcedBrickMesh = new THREE.InstancedMesh(
      this.subVoxelGeom,
      this.reinforcedBrickMat,
      reinfTotalSlots,
    );
    this.reinforcedBrickMesh.castShadow = true;
    this.reinforcedBrickMesh.receiveShadow = true;
    this.reinforcedBrickMesh.frustumCulled = false;
    this.levelGroup.add(this.reinforcedBrickMesh);
    this.levelDisposables.push(this.reinforcedBrickMesh);

    this.tmpColor.setRGB(1, 1, 1);
    for (let i = 0; i < reinfTotalSlots; i++) {
      this.reinforcedBrickMesh.setMatrixAt(i, ZERO_MATRIX);
      this.reinforcedBrickMesh.setColorAt(i, this.tmpColor);
    }
    for (let i = 0; i < reinforcedCells.length; i++) {
      const cell = reinforcedCells[i];
      const key = cell.row * this.cols + cell.col;
      const baseSlot = i * 8;
      this.reinforcedSlots.set(key, baseSlot);
      this.writeSubVoxelCell(
        this.reinforcedBrickMesh,
        baseSlot,
        cell,
        'REINFORCED_BRICK',
      );
    }
    this.reinforcedBrickMesh.instanceMatrix.needsUpdate = true;
    if (this.reinforcedBrickMesh.instanceColor) {
      this.reinforcedBrickMesh.instanceColor.needsUpdate = true;
    }

    // 3. STEEL (initial cells + spare dynamic slots for SHOVEL HQ fortification)
    const steelTotalSlots = steelCells.length + DYNAMIC_WALL_RESERVE;
    this.steelCapacity = steelTotalSlots;
    this.nextSteelSlot = steelCells.length;
    this.steelMesh = new THREE.InstancedMesh(
      this.steelGeom,
      this.steelMat,
      steelTotalSlots,
    );
    this.steelMesh.castShadow = true;
    this.steelMesh.receiveShadow = true;
    this.steelMesh.frustumCulled = false;
    this.levelGroup.add(this.steelMesh);
    this.levelDisposables.push(this.steelMesh);

    for (let i = 0; i < steelTotalSlots; i++) {
      this.steelMesh.setMatrixAt(i, ZERO_MATRIX);
    }
    for (let i = 0; i < steelCells.length; i++) {
      const cell = steelCells[i];
      const key = cell.row * this.cols + cell.col;
      this.steelSlots.set(key, i);
      this.dummyObj.position.set(
        (cell.col + 0.5) * CELL_SIZE,
        WALL_HEIGHT * 0.5,
        (cell.row + 0.5) * CELL_SIZE,
      );
      this.dummyObj.rotation.set(0, 0, 0);
      this.dummyObj.scale.set(1, 1, 1);
      this.dummyObj.updateMatrix();
      this.steelMesh.setMatrixAt(i, this.dummyObj.matrix);
    }
    this.steelMesh.instanceMatrix.needsUpdate = true;

    // 4. ENERGY_WALL (dark plinth + glowing purple-blue crystal pillar)
    if (energyCells.length > 0) {
      this.energyPlinthMesh = new THREE.InstancedMesh(
        this.energyPlinthGeom,
        this.energyPlinthMat,
        energyCells.length,
      );
      this.energyPlinthMesh.castShadow = true;
      this.energyPlinthMesh.receiveShadow = true;
      this.energyPlinthMesh.frustumCulled = false;

      this.energyCrystalMesh = new THREE.InstancedMesh(
        this.energyCrystalGeom,
        this.energyCrystalMat,
        energyCells.length,
      );
      this.energyCrystalMesh.castShadow = true;
      this.energyCrystalMesh.frustumCulled = false;

      this.levelGroup.add(this.energyPlinthMesh);
      this.levelGroup.add(this.energyCrystalMesh);

      for (let i = 0; i < energyCells.length; i++) {
        const cell = energyCells[i];
        const key = cell.row * this.cols + cell.col;
        this.energySlots.set(key, i);
        const cx = (cell.col + 0.5) * CELL_SIZE;
        const cz = (cell.row + 0.5) * CELL_SIZE;

        this.dummyObj.position.set(cx, 0.18, cz);
        this.dummyObj.rotation.set(0, 0, 0);
        this.dummyObj.scale.set(1, 1, 1);
        this.dummyObj.updateMatrix();
        this.energyPlinthMesh.setMatrixAt(i, this.dummyObj.matrix);

        this.dummyObj.position.set(cx, 0.36 + (WALL_HEIGHT - 0.16) * 0.5, cz);
        this.dummyObj.rotation.set(0, cellHash(cell.col, cell.row, 17) * Math.PI, 0);
        this.dummyObj.scale.set(1, 1, 1);
        this.dummyObj.updateMatrix();
        this.energyCrystalMesh.setMatrixAt(i, this.dummyObj.matrix);
      }
      this.energyPlinthMesh.instanceMatrix.needsUpdate = true;
      this.energyCrystalMesh.instanceMatrix.needsUpdate = true;
    }

    // 5. RIVER (recessed azure water plane at y = -0.28m)
    if (riverCells.length > 0) {
      this.riverMesh = new THREE.InstancedMesh(
        this.riverGeom,
        this.riverMat,
        riverCells.length,
      );
      this.riverMesh.receiveShadow = true;
      this.riverMesh.frustumCulled = false;
      this.levelGroup.add(this.riverMesh);

      for (let i = 0; i < riverCells.length; i++) {
        const cell = riverCells[i];
        this.dummyObj.position.set(
          (cell.col + 0.5) * CELL_SIZE,
          -0.28,
          (cell.row + 0.5) * CELL_SIZE,
        );
        this.dummyObj.rotation.set(0, 0, 0);
        this.dummyObj.scale.set(1, 1, 1);
        this.dummyObj.updateMatrix();
        this.riverMesh.setMatrixAt(i, this.dummyObj.matrix);
      }
      this.riverMesh.instanceMatrix.needsUpdate = true;
    }

    // 6. SNOW (clean matte-bright snow pads at y = 0.025m)
    if (snowCells.length > 0) {
      this.snowMesh = new THREE.InstancedMesh(
        this.snowGeom,
        this.snowMat,
        snowCells.length,
      );
      this.snowMesh.receiveShadow = true;
      this.snowMesh.frustumCulled = false;
      this.levelGroup.add(this.snowMesh);

      for (let i = 0; i < snowCells.length; i++) {
        const cell = snowCells[i];
        this.dummyObj.position.set(
          (cell.col + 0.5) * CELL_SIZE,
          0.025,
          (cell.row + 0.5) * CELL_SIZE,
        );
        this.dummyObj.rotation.set(0, 0, 0);
        this.dummyObj.scale.set(1, 1, 1);
        this.dummyObj.updateMatrix();
        this.snowMesh.setMatrixAt(i, this.dummyObj.matrix);
      }
      this.snowMesh.instanceMatrix.needsUpdate = true;
    }

    // 7. FOREST (trunks + opaque/fade dual-tier pine canopies + charred stumps)
    if (forestCells.length > 0) {
      const count = forestCells.length;
      this.forestTrunkMesh = new THREE.InstancedMesh(this.trunkGeom, this.trunkMat, count);
      this.forestTrunkMesh.castShadow = true;
      this.forestTrunkMesh.receiveShadow = true;
      this.forestTrunkMesh.frustumCulled = false;

      this.forestCanopyOpaqueLow = new THREE.InstancedMesh(
        this.canopyLowGeom,
        this.canopyOpaqueLowMat,
        count,
      );
      this.forestCanopyOpaqueLow.castShadow = true;
      this.forestCanopyOpaqueLow.receiveShadow = true;
      this.forestCanopyOpaqueLow.frustumCulled = false;

      this.forestCanopyOpaqueHigh = new THREE.InstancedMesh(
        this.canopyHighGeom,
        this.canopyOpaqueHighMat,
        count,
      );
      this.forestCanopyOpaqueHigh.castShadow = true;
      this.forestCanopyOpaqueHigh.receiveShadow = true;
      this.forestCanopyOpaqueHigh.frustumCulled = false;

      this.forestCanopyFadeLow = new THREE.InstancedMesh(
        this.canopyLowGeom,
        this.canopyFadeLowMat,
        count,
      );
      this.forestCanopyFadeLow.frustumCulled = false;
      this.forestCanopyFadeHigh = new THREE.InstancedMesh(
        this.canopyHighGeom,
        this.canopyFadeHighMat,
        count,
      );
      this.forestCanopyFadeHigh.frustumCulled = false;

      this.forestStumpMesh = new THREE.InstancedMesh(this.stumpGeom, this.stumpMat, count);
      this.forestStumpMesh.castShadow = true;
      this.forestStumpMesh.receiveShadow = true;
      this.forestStumpMesh.frustumCulled = false;

      this.levelGroup.add(
        this.forestTrunkMesh,
        this.forestCanopyOpaqueLow,
        this.forestCanopyOpaqueHigh,
        this.forestCanopyFadeLow,
        this.forestCanopyFadeHigh,
        this.forestStumpMesh,
      );

      for (let i = 0; i < count; i++) {
        const cell = forestCells[i];
        const key = cell.row * this.cols + cell.col;
        const jx = (cellHash(cell.col, cell.row, 3) - 0.5) * 0.24;
        const jz = (cellHash(cell.col, cell.row, 7) - 0.5) * 0.24;
        const scale = 0.88 + cellHash(cell.col, cell.row, 11) * 0.24;
        const rotY = cellHash(cell.col, cell.row, 13) * Math.PI * 2;
        const entry: ForestEntry = {
          cellKey: key,
          x: (cell.col + 0.5) * CELL_SIZE + jx,
          z: (cell.row + 0.5) * CELL_SIZE + jz,
          slot: i,
          scorched: cell.scorched,
          scale,
          rotY,
        };
        this.forestSlots.set(key, i);
        this.forestEntries.push(entry);
        this.writeForestBaseState(entry);
      }

      this.forestTrunkMesh.instanceMatrix.needsUpdate = true;
      this.forestStumpMesh.instanceMatrix.needsUpdate = true;
      this.forestCanopyOpaqueLow.instanceMatrix.needsUpdate = true;
      this.forestCanopyOpaqueHigh.instanceMatrix.needsUpdate = true;
      this.forestCanopyFadeLow.instanceMatrix.needsUpdate = true;
      this.forestCanopyFadeHigh.instanceMatrix.needsUpdate = true;
    }
  }

  /**
   * Builds recessed-canal-aware ground geometry + stone quay curbs + outer sunlit apron.
   */
  private buildGroundAndCanals(snapshot: Snapshot3D): void {
    const { cols, rows, worldWidth, worldDepth } = snapshot;
    const isRiver = new Uint8Array(cols * rows);
    for (const cell of snapshot.cells) {
      if (cell.type === 'RIVER') {
        isRiver[cell.row * cols + cell.col] = 1;
      }
    }

    // GroundTextures3D caches & disposes the previous stage's ground texture on stage switch
    const groundTex = createGroundTexture(snapshot.groundStyle, this.maxAnisotropy);

    const groundPositions: number[] = [];
    const groundNormals: number[] = [];
    const groundUvs: number[] = [];

    const bedPositions: number[] = [];
    const bedNormals: number[] = [];

    const curbPositions: number[] = [];
    const curbNormals: number[] = [];

    const uvScale = 1 / 6.0;
    const riverDepth = -0.58;
    const curbTop = 0.04;

    const pushQuad = (
      posArr: number[],
      normArr: number[],
      uvArr: number[] | null,
      x0: number,
      y0: number,
      z0: number,
      x1: number,
      y1: number,
      z1: number,
      x2: number,
      y2: number,
      z2: number,
      x3: number,
      y3: number,
      z3: number,
      nx: number,
      ny: number,
      nz: number,
    ) => {
      // Tri 1: 0, 1, 2; Tri 2: 0, 2, 3
      posArr.push(x0, y0, z0, x1, y1, z1, x2, y2, z2, x0, y0, z0, x2, y2, z2, x3, y3, z3);
      for (let i = 0; i < 6; i++) {
        normArr.push(nx, ny, nz);
      }
      if (uvArr) {
        uvArr.push(
          x0 * uvScale,
          z0 * uvScale,
          x1 * uvScale,
          z1 * uvScale,
          x2 * uvScale,
          z2 * uvScale,
          x0 * uvScale,
          z0 * uvScale,
          x2 * uvScale,
          z2 * uvScale,
          x3 * uvScale,
          z3 * uvScale,
        );
      }
    };

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const x0 = c * CELL_SIZE;
        const x1 = (c + 1) * CELL_SIZE;
        const z0 = r * CELL_SIZE;
        const z1 = (r + 1) * CELL_SIZE;

        if (isRiver[r * cols + c] === 0) {
          // Flat sunlit ground quad at y = 0 (CCW looking from +Y)
          pushQuad(
            groundPositions,
            groundNormals,
            groundUvs,
            x0, 0, z0,
            x0, 0, z1,
            x1, 0, z1,
            x1, 0, z0,
            0, 1, 0,
          );
        } else {
          // Recessed riverbed floor
          pushQuad(
            bedPositions,
            bedNormals,
            null,
            x0, riverDepth, z0,
            x0, riverDepth, z1,
            x1, riverDepth, z1,
            x1, riverDepth, z0,
            0, 1, 0,
          );

          // Stone embankment walls wherever river meets land
          // North edge (z = z0), facing +Z into canal
          if (r === 0 || isRiver[(r - 1) * cols + c] === 0) {
            pushQuad(
              curbPositions,
              curbNormals,
              null,
              x0, curbTop, z0,
              x0, riverDepth, z0,
              x1, riverDepth, z0,
              x1, curbTop, z0,
              0, 0, 1,
            );
            // Narrow stone coping lip on land edge
            pushQuad(
              curbPositions,
              curbNormals,
              null,
              x0, curbTop, z0 - 0.14,
              x0, curbTop, z0,
              x1, curbTop, z0,
              x1, curbTop, z0 - 0.14,
              0, 1, 0,
            );
          }
          // South edge (z = z1), facing -Z into canal
          if (r === rows - 1 || isRiver[(r + 1) * cols + c] === 0) {
            pushQuad(
              curbPositions,
              curbNormals,
              null,
              x1, curbTop, z1,
              x1, riverDepth, z1,
              x0, riverDepth, z1,
              x0, curbTop, z1,
              0, 0, -1,
            );
            pushQuad(
              curbPositions,
              curbNormals,
              null,
              x0, curbTop, z1,
              x0, curbTop, z1 + 0.14,
              x1, curbTop, z1 + 0.14,
              x1, curbTop, z1,
              0, 1, 0,
            );
          }
          // West edge (x = x0), facing +X into canal
          if (c === 0 || isRiver[r * cols + (c - 1)] === 0) {
            pushQuad(
              curbPositions,
              curbNormals,
              null,
              x0, curbTop, z1,
              x0, riverDepth, z1,
              x0, riverDepth, z0,
              x0, curbTop, z0,
              1, 0, 0,
            );
            pushQuad(
              curbPositions,
              curbNormals,
              null,
              x0 - 0.14, curbTop, z0,
              x0 - 0.14, curbTop, z1,
              x0, curbTop, z1,
              x0, curbTop, z0,
              0, 1, 0,
            );
          }
          // East edge (x = x1), facing -X into canal
          if (c === cols - 1 || isRiver[r * cols + (c + 1)] === 0) {
            pushQuad(
              curbPositions,
              curbNormals,
              null,
              x1, curbTop, z0,
              x1, riverDepth, z0,
              x1, riverDepth, z1,
              x1, curbTop, z1,
              -1, 0, 0,
            );
            pushQuad(
              curbPositions,
              curbNormals,
              null,
              x1, curbTop, z0,
              x1, curbTop, z1,
              x1 + 0.14, curbTop, z1,
              x1 + 0.14, curbTop, z0,
              0, 1, 0,
            );
          }
        }
      }
    }

    // Arena ground mesh
    const groundGeom = new THREE.BufferGeometry();
    groundGeom.setAttribute('position', new THREE.Float32BufferAttribute(groundPositions, 3));
    groundGeom.setAttribute('normal', new THREE.Float32BufferAttribute(groundNormals, 3));
    groundGeom.setAttribute('uv', new THREE.Float32BufferAttribute(groundUvs, 2));
    const groundMat = new THREE.MeshStandardMaterial({
      map: groundTex,
      roughness: 0.88,
      metalness: 0.03,
    });
    const groundMesh = new THREE.Mesh(groundGeom, groundMat);
    groundMesh.receiveShadow = true;
    this.levelGroup.add(groundMesh);
    this.levelDisposables.push(groundGeom, groundMat);

    // Recessed riverbed mesh
    if (bedPositions.length > 0) {
      const bedGeom = new THREE.BufferGeometry();
      bedGeom.setAttribute('position', new THREE.Float32BufferAttribute(bedPositions, 3));
      bedGeom.setAttribute('normal', new THREE.Float32BufferAttribute(bedNormals, 3));
      const bedMat = new THREE.MeshStandardMaterial({
        color: '#1b587a',
        roughness: 0.92,
        metalness: 0.05,
      });
      const bedMesh = new THREE.Mesh(bedGeom, bedMat);
      bedMesh.receiveShadow = true;
      this.levelGroup.add(bedMesh);
      this.levelDisposables.push(bedGeom, bedMat);
    }

    // Stone canal curb walls
    if (curbPositions.length > 0) {
      const curbGeom = new THREE.BufferGeometry();
      curbGeom.setAttribute('position', new THREE.Float32BufferAttribute(curbPositions, 3));
      curbGeom.setAttribute('normal', new THREE.Float32BufferAttribute(curbNormals, 3));
      const curbMat = new THREE.MeshStandardMaterial({
        color: '#b4ac9a',
        roughness: 0.8,
        metalness: 0.06,
      });
      const curbMesh = new THREE.Mesh(curbGeom, curbMat);
      curbMesh.receiveShadow = true;
      this.levelGroup.add(curbMesh);
      this.levelDisposables.push(curbGeom, curbMat);
    }

    // Sunlit outer terrain apron around the arena so the distant horizon feels grounded
    const apronSize = 180;
    const apronGeom = new THREE.PlaneGeometry(worldWidth + apronSize * 2, worldDepth + apronSize * 2);
    apronGeom.rotateX(-Math.PI / 2);
    const apronMat = new THREE.MeshStandardMaterial({
      color: snapshot.groundStyle.accentColor,
      roughness: 0.94,
      metalness: 0.01,
    });
    const apronMesh = new THREE.Mesh(apronGeom, apronMat);
    apronMesh.position.set(worldWidth * 0.5, -0.65, worldDepth * 0.5);
    apronMesh.receiveShadow = true;
    this.levelGroup.add(apronMesh);
    this.levelDisposables.push(apronGeom, apronMat);
  }

  private buildPerimeterWalls(worldWidth: number, worldDepth: number): void {
    const wallThick = 1.4;
    const concreteH = 1.5;
    const railH = 0.75;

    const concreteMat = new THREE.MeshStandardMaterial({
      color: '#a9b0b8',
      roughness: 0.78,
      metalness: 0.1,
    });
    const railMat = new THREE.MeshStandardMaterial({
      map: this.textures.steel,
      color: '#cfd7e0',
      roughness: 0.36,
      metalness: 0.65,
    });
    const pylonMat = new THREE.MeshStandardMaterial({
      color: '#5b6572',
      roughness: 0.48,
      metalness: 0.55,
    });
    this.levelDisposables.push(concreteMat, railMat, pylonMat);

    const addWallSegment = (cx: number, cz: number, w: number, d: number) => {
      const baseGeom = new THREE.BoxGeometry(w, concreteH, d);
      const baseMesh = new THREE.Mesh(baseGeom, concreteMat);
      baseMesh.position.set(cx, concreteH * 0.5, cz);
      baseMesh.castShadow = true;
      baseMesh.receiveShadow = true;

      const topGeom = new THREE.BoxGeometry(w, railH, d);
      const topMesh = new THREE.Mesh(topGeom, railMat);
      topMesh.position.set(cx, concreteH + railH * 0.5, cz);
      topMesh.castShadow = true;
      topMesh.receiveShadow = true;

      this.levelGroup.add(baseMesh, topMesh);
      this.levelDisposables.push(baseGeom, topGeom);
    };

    // North, South, West, East perimeter walls outside [0..worldWidth] x [0..worldDepth]
    addWallSegment(worldWidth * 0.5, -wallThick * 0.5, worldWidth + wallThick * 2, wallThick);
    addWallSegment(
      worldWidth * 0.5,
      worldDepth + wallThick * 0.5,
      worldWidth + wallThick * 2,
      wallThick,
    );
    addWallSegment(-wallThick * 0.5, worldDepth * 0.5, wallThick, worldDepth);
    addWallSegment(worldWidth + wallThick * 0.5, worldDepth * 0.5, wallThick, worldDepth);

    // Corner bastion pylons
    const pylonGeom = new THREE.BoxGeometry(2.1, 3.0, 2.1);
    this.levelDisposables.push(pylonGeom);
    const corners: [number, number][] = [
      [-wallThick * 0.5, -wallThick * 0.5],
      [worldWidth + wallThick * 0.5, -wallThick * 0.5],
      [-wallThick * 0.5, worldDepth + wallThick * 0.5],
      [worldWidth + wallThick * 0.5, worldDepth + wallThick * 0.5],
    ];
    for (const [x, z] of corners) {
      const pylon = new THREE.Mesh(pylonGeom, pylonMat);
      pylon.position.set(x, 1.5, z);
      pylon.castShadow = true;
      pylon.receiveShadow = true;
      this.levelGroup.add(pylon);
    }
  }

  private writeSubVoxelCell(
    mesh: THREE.InstancedMesh,
    baseSlot: number,
    cell: CellSnapshot3D,
    kind: 'BRICK' | 'REINFORCED_BRICK',
  ): void {
    const activeCell = cell.type === kind && cell.subMask !== 0;

    for (let subIdx = 0; subIdx < 8; subIdx++) {
      const slot = baseSlot + subIdx;
      const alive = activeCell && (cell.subMask & (1 << subIdx)) !== 0;

      if (!alive) {
        mesh.setMatrixAt(slot, ZERO_MATRIX);
        continue;
      }

      const layer = subIdx >> 2;
      const dz = (subIdx >> 1) & 1;
      const dx = subIdx & 1;

      const ox = (cellHash(cell.col, cell.row, subIdx * 3 + 1) - 0.5) * 0.026;
      const oz = (cellHash(cell.col, cell.row, subIdx * 3 + 2) - 0.5) * 0.026;
      const sx = 0.985 + cellHash(cell.col, cell.row, subIdx * 5 + 3) * 0.03;
      const sy = 0.99 + cellHash(cell.col, cell.row, subIdx * 5 + 4) * 0.022;
      const sz = 0.985 + cellHash(cell.col, cell.row, subIdx * 5 + 5) * 0.03;

      const wx = cell.col * CELL_SIZE + (dx + 0.5) * SUB_VOXEL_SIZE + ox;
      const wy = (layer + 0.5) * HALF_WALL_HEIGHT;
      const wz = cell.row * CELL_SIZE + (dz + 0.5) * SUB_VOXEL_SIZE + oz;

      this.dummyObj.position.set(wx, wy, wz);
      this.dummyObj.rotation.set(0, 0, 0);
      this.dummyObj.scale.set(sx, sy, sz);
      this.dummyObj.updateMatrix();
      mesh.setMatrixAt(slot, this.dummyObj.matrix);

      // Base organic luminance variation + damage darkening for chipped reinforced brick
      let shade = 0.95 + cellHash(cell.col, cell.row, subIdx * 7 + 9) * 0.1;
      const subHp = cell.subHp[subIdx] ?? 1;
      if (kind === 'REINFORCED_BRICK') {
        if (subHp <= 1) {
          shade *= 0.52;
        } else if (subHp === 2) {
          shade *= 0.74;
        }
      } else if (cell.maxHp > 1 && subHp < cell.maxHp) {
        shade *= 0.72;
      }
      this.tmpColor.setRGB(shade, shade, shade);
      mesh.setColorAt(slot, this.tmpColor);
    }
  }

  private writeForestBaseState(entry: ForestEntry): void {
    if (!this.forestTrunkMesh || !this.forestStumpMesh) return;

    if (entry.scorched) {
      this.forestTrunkMesh.setMatrixAt(entry.slot, ZERO_MATRIX);
      this.dummyObj.position.set(entry.x, 0.22, entry.z);
      this.dummyObj.rotation.set(0, entry.rotY, 0);
      this.dummyObj.scale.set(entry.scale, 1, entry.scale);
      this.dummyObj.updateMatrix();
      this.forestStumpMesh.setMatrixAt(entry.slot, this.dummyObj.matrix);

      this.forestCanopyOpaqueLow?.setMatrixAt(entry.slot, ZERO_MATRIX);
      this.forestCanopyOpaqueHigh?.setMatrixAt(entry.slot, ZERO_MATRIX);
      this.forestCanopyFadeLow?.setMatrixAt(entry.slot, ZERO_MATRIX);
      this.forestCanopyFadeHigh?.setMatrixAt(entry.slot, ZERO_MATRIX);
    } else {
      this.dummyObj.position.set(entry.x, 0.675 * entry.scale, entry.z);
      this.dummyObj.rotation.set(0, entry.rotY, 0);
      this.dummyObj.scale.set(entry.scale, entry.scale, entry.scale);
      this.dummyObj.updateMatrix();
      this.forestTrunkMesh.setMatrixAt(entry.slot, this.dummyObj.matrix);
      this.forestStumpMesh.setMatrixAt(entry.slot, ZERO_MATRIX);
    }
  }

  private applyDirtyCells(cells: readonly CellSnapshot3D[]): void {
    let brickDirty = false;
    let reinfDirty = false;
    let steelDirty = false;
    let energyDirty = false;
    let forestDirty = false;

    for (const cell of cells) {
      const key = cell.row * this.cols + cell.col;

      // 1. BRICK pool sync (update existing or dynamically allocate if cell became BRICK)
      if (this.brickMesh) {
        let brickBase = this.brickSlots.get(key);
        if (brickBase !== undefined) {
          this.writeSubVoxelCell(this.brickMesh, brickBase, cell, 'BRICK');
          brickDirty = true;
        } else if (
          cell.type === 'BRICK' &&
          this.nextBrickBaseSlot + 8 <= this.brickCapacity
        ) {
          brickBase = this.nextBrickBaseSlot;
          this.nextBrickBaseSlot += 8;
          this.brickSlots.set(key, brickBase);
          this.writeSubVoxelCell(this.brickMesh, brickBase, cell, 'BRICK');
          brickDirty = true;
        }
      }

      // 2. REINFORCED_BRICK pool sync (handles SHOVEL STEEL -> REINFORCED_BRICK & vice versa)
      if (this.reinforcedBrickMesh) {
        let reinfBase = this.reinforcedSlots.get(key);
        if (reinfBase !== undefined) {
          this.writeSubVoxelCell(
            this.reinforcedBrickMesh,
            reinfBase,
            cell,
            'REINFORCED_BRICK',
          );
          reinfDirty = true;
        } else if (
          cell.type === 'REINFORCED_BRICK' &&
          this.nextReinforcedBaseSlot + 8 <= this.reinforcedCapacity
        ) {
          reinfBase = this.nextReinforcedBaseSlot;
          this.nextReinforcedBaseSlot += 8;
          this.reinforcedSlots.set(key, reinfBase);
          this.writeSubVoxelCell(
            this.reinforcedBrickMesh,
            reinfBase,
            cell,
            'REINFORCED_BRICK',
          );
          reinfDirty = true;
        }
      }

      // 3. STEEL pool sync (handles SHOVEL REINFORCED_BRICK/EMPTY -> STEEL & expiry back)
      if (this.steelMesh) {
        let steelSlot = this.steelSlots.get(key);
        if (steelSlot === undefined && cell.type === 'STEEL' && this.nextSteelSlot < this.steelCapacity) {
          steelSlot = this.nextSteelSlot++;
          this.steelSlots.set(key, steelSlot);
        }
        if (steelSlot !== undefined) {
          if (cell.type !== 'STEEL') {
            this.steelMesh.setMatrixAt(steelSlot, ZERO_MATRIX);
          } else {
            this.dummyObj.position.set(
              (cell.col + 0.5) * CELL_SIZE,
              WALL_HEIGHT * 0.5,
              (cell.row + 0.5) * CELL_SIZE,
            );
            this.dummyObj.rotation.set(0, 0, 0);
            this.dummyObj.scale.set(1, 1, 1);
            this.dummyObj.updateMatrix();
            this.steelMesh.setMatrixAt(steelSlot, this.dummyObj.matrix);
          }
          steelDirty = true;
        }
      }

      const energySlot = this.energySlots.get(key);
      if (energySlot !== undefined && this.energyPlinthMesh && this.energyCrystalMesh) {
        if (cell.type !== 'ENERGY_WALL') {
          this.energyPlinthMesh.setMatrixAt(energySlot, ZERO_MATRIX);
          this.energyCrystalMesh.setMatrixAt(energySlot, ZERO_MATRIX);
        }
        energyDirty = true;
      }

      const forestIdx = this.forestSlots.get(key);
      if (forestIdx !== undefined) {
        const entry = this.forestEntries[forestIdx];
        const nextScorched = cell.scorched || cell.type !== 'FOREST';
        if (entry.scorched !== nextScorched) {
          entry.scorched = nextScorched;
          this.writeForestBaseState(entry);
          forestDirty = true;
        }
      }
    }

    if (brickDirty && this.brickMesh) {
      this.brickMesh.instanceMatrix.needsUpdate = true;
      if (this.brickMesh.instanceColor) this.brickMesh.instanceColor.needsUpdate = true;
    }
    if (reinfDirty && this.reinforcedBrickMesh) {
      this.reinforcedBrickMesh.instanceMatrix.needsUpdate = true;
      if (this.reinforcedBrickMesh.instanceColor) {
        this.reinforcedBrickMesh.instanceColor.needsUpdate = true;
      }
    }
    if (steelDirty && this.steelMesh) {
      this.steelMesh.instanceMatrix.needsUpdate = true;
    }
    if (energyDirty && this.energyPlinthMesh && this.energyCrystalMesh) {
      this.energyPlinthMesh.instanceMatrix.needsUpdate = true;
      this.energyCrystalMesh.instanceMatrix.needsUpdate = true;
    }
    if (forestDirty && this.forestTrunkMesh && this.forestStumpMesh) {
      this.forestTrunkMesh.instanceMatrix.needsUpdate = true;
      this.forestStumpMesh.instanceMatrix.needsUpdate = true;
    }
  }

  /**
   * Switches canopies within 7.5m of the player, camera, or camera-to-player sightline
   * into the translucent fade InstancedMesh so forests NEVER block 3rd- or 1st-person vision.
   */
  private updateForestProximityFade(
    playerX: number,
    playerZ: number,
    cameraX: number,
    cameraZ: number,
  ): void {
    if (
      this.forestEntries.length === 0 ||
      !this.forestCanopyOpaqueLow ||
      !this.forestCanopyOpaqueHigh ||
      !this.forestCanopyFadeLow ||
      !this.forestCanopyFadeHigh
    ) {
      return;
    }

    const fadeR2 = FOREST_FADE_RADIUS * FOREST_FADE_RADIUS;
    const sightR2 = 2.8 * 2.8;
    const lensHideR2 = 1.65 * 1.65;

    for (let i = 0; i < this.forestEntries.length; i++) {
      const e = this.forestEntries[i];
      if (e.scorched) {
        this.forestCanopyOpaqueLow.setMatrixAt(e.slot, ZERO_MATRIX);
        this.forestCanopyOpaqueHigh.setMatrixAt(e.slot, ZERO_MATRIX);
        this.forestCanopyFadeLow.setMatrixAt(e.slot, ZERO_MATRIX);
        this.forestCanopyFadeHigh.setMatrixAt(e.slot, ZERO_MATRIX);
        continue;
      }

      const dpx = e.x - playerX;
      const dpz = e.z - playerZ;
      const distPlayerSq = dpx * dpx + dpz * dpz;

      const dcx = e.x - cameraX;
      const dcz = e.z - cameraZ;
      const distCamSq = dcx * dcx + dcz * dcz;

      const distSegSq = distSqPointToSegmentXZ(
        e.x,
        e.z,
        cameraX,
        cameraZ,
        playerX,
        playerZ,
      );

      const shouldFade =
        distPlayerSq < fadeR2 || distCamSq < fadeR2 || distSegSq < sightR2;

      const sway = Math.sin(this.animTime * 1.6 + e.x * 0.4 + e.z * 0.3) * 0.025;

      if (!shouldFade) {
        // Full opaque canopy (casts crisp daylight shadow)
        this.dummyObj.position.set(e.x, 1.85 * e.scale, e.z);
        this.dummyObj.rotation.set(sway, e.rotY, sway * 0.7);
        this.dummyObj.scale.set(e.scale, e.scale, e.scale);
        this.dummyObj.updateMatrix();
        this.forestCanopyOpaqueLow.setMatrixAt(e.slot, this.dummyObj.matrix);

        this.dummyObj.position.set(e.x, 2.75 * e.scale, e.z);
        this.dummyObj.rotation.set(sway * 1.3, e.rotY + 0.5, sway);
        this.dummyObj.scale.set(e.scale, e.scale, e.scale);
        this.dummyObj.updateMatrix();
        this.forestCanopyOpaqueHigh.setMatrixAt(e.slot, this.dummyObj.matrix);

        this.forestCanopyFadeLow.setMatrixAt(e.slot, ZERO_MATRIX);
        this.forestCanopyFadeHigh.setMatrixAt(e.slot, ZERO_MATRIX);
      } else {
        // Hide opaque canopy, show soft translucent canopy (or hide completely at camera lens)
        this.forestCanopyOpaqueLow.setMatrixAt(e.slot, ZERO_MATRIX);
        this.forestCanopyOpaqueHigh.setMatrixAt(e.slot, ZERO_MATRIX);

        if (distCamSq < lensHideR2) {
          this.forestCanopyFadeLow.setMatrixAt(e.slot, ZERO_MATRIX);
          this.forestCanopyFadeHigh.setMatrixAt(e.slot, ZERO_MATRIX);
        } else {
          const minD = Math.sqrt(Math.min(distPlayerSq, distCamSq));
          const t = Math.max(0, Math.min(1, (minD - 1.65) / (FOREST_FADE_RADIUS - 1.65)));
          const s = e.scale * (0.62 + 0.38 * t);

          this.dummyObj.position.set(e.x, 1.85 * e.scale, e.z);
          this.dummyObj.rotation.set(sway, e.rotY, sway * 0.7);
          this.dummyObj.scale.set(s, s, s);
          this.dummyObj.updateMatrix();
          this.forestCanopyFadeLow.setMatrixAt(e.slot, this.dummyObj.matrix);

          this.dummyObj.position.set(e.x, 2.75 * e.scale, e.z);
          this.dummyObj.rotation.set(sway * 1.3, e.rotY + 0.5, sway);
          this.dummyObj.scale.set(s, s, s);
          this.dummyObj.updateMatrix();
          this.forestCanopyFadeHigh.setMatrixAt(e.slot, this.dummyObj.matrix);
        }
      }
    }

    this.forestCanopyOpaqueLow.instanceMatrix.needsUpdate = true;
    this.forestCanopyOpaqueHigh.instanceMatrix.needsUpdate = true;
    this.forestCanopyFadeLow.instanceMatrix.needsUpdate = true;
    this.forestCanopyFadeHigh.instanceMatrix.needsUpdate = true;
  }

  private buildBaseEagleMonument(): void {
    const stoneMat = new THREE.MeshStandardMaterial({
      color: '#c8c0b2',
      roughness: 0.78,
      metalness: 0.06,
    });
    const bronzeMat = new THREE.MeshStandardMaterial({
      color: '#6e5838',
      roughness: 0.42,
      metalness: 0.65,
    });
    const goldMat = new THREE.MeshStandardMaterial({
      color: '#f5c73d',
      emissive: '#6e4700',
      emissiveIntensity: 0.22,
      metalness: 0.82,
      roughness: 0.22,
    });
    const ruinedStoneMat = new THREE.MeshStandardMaterial({
      color: '#3c3835',
      roughness: 0.95,
      metalness: 0.04,
    });

    // Tiered stone plinth
    const basePlinth = new THREE.Mesh(new THREE.BoxGeometry(2.7, 0.38, 2.7), stoneMat);
    basePlinth.position.y = 0.19;
    basePlinth.castShadow = true;
    basePlinth.receiveShadow = true;

    const midPlinth = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.42, 2.05), stoneMat);
    midPlinth.position.y = 0.59;
    midPlinth.castShadow = true;
    midPlinth.receiveShadow = true;

    const collar = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.16, 1.5), bronzeMat);
    collar.position.y = 0.88;
    collar.castShadow = true;

    // Sculpted Golden Eagle body & crest
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.42, 1.15, 8), goldMat);
    body.position.y = 1.52;
    body.castShadow = true;

    const chestShield = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.68, 0.24), goldMat);
    chestShield.position.set(0, 1.54, -0.26);
    chestShield.castShadow = true;

    const head = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.34, 0.44), goldMat);
    head.position.set(0, 2.26, -0.06);
    head.castShadow = true;

    const beak = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.32, 5), goldMat);
    beak.rotation.x = -Math.PI / 2 - 0.18;
    beak.position.set(0, 2.22, -0.38);
    beak.castShadow = true;

    // Outstretched multi-tier golden wings (-X and +X)
    this.baseEagleWingsGroup = new THREE.Group();
    this.baseEagleWingsGroup.position.set(0, 1.75, 0.04);

    for (const side of [-1, 1]) {
      const upperWing = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.28, 0.16), goldMat);
      upperWing.position.set(side * 0.72, 0.22, 0);
      upperWing.rotation.z = side * 0.28;
      upperWing.castShadow = true;

      const midWing = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.22, 0.14), goldMat);
      midWing.position.set(side * 0.64, -0.04, 0.02);
      midWing.rotation.z = side * 0.12;
      midWing.castShadow = true;

      const lowWing = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.18, 0.12), goldMat);
      lowWing.position.set(side * 0.52, -0.26, 0.03);
      lowWing.rotation.z = side * -0.06;
      lowWing.castShadow = true;

      this.baseEagleWingsGroup.add(upperWing, midWing, lowWing);
    }

    // Invulnerability golden halo ring
    const auraGeom = new THREE.RingGeometry(1.5, 1.85, 32);
    auraGeom.rotateX(-Math.PI / 2);
    const auraMat = new THREE.MeshBasicMaterial({
      color: '#ffe066',
      transparent: true,
      opacity: 0.75,
      side: THREE.DoubleSide,
    });
    this.baseAuraMesh = new THREE.Mesh(auraGeom, auraMat);
    this.baseAuraMesh.position.y = 0.08;
    this.baseAuraMesh.visible = false;

    // SHOVEL fortification pulsing golden shield rim around Golden Eagle monument
    this.baseFortifiedGroup = new THREE.Group();
    this.baseFortifiedRimMat = new THREE.MeshBasicMaterial({
      color: '#ffd43b',
      transparent: true,
      opacity: 0.24,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.baseFortifiedRingMat = new THREE.MeshBasicMaterial({
      color: '#ffe875',
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const fortWallMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(2.08, 2.18, 0.72, 8, 1, true),
      this.baseFortifiedRimMat,
    );
    fortWallMesh.position.y = 0.42;

    const fortUpperRing = new THREE.Mesh(
      new THREE.TorusGeometry(2.08, 0.055, 8, 8),
      this.baseFortifiedRingMat,
    );
    fortUpperRing.rotation.x = Math.PI / 2;
    fortUpperRing.position.y = 0.78;

    const fortLowerRing = new THREE.Mesh(
      new THREE.TorusGeometry(2.18, 0.06, 8, 8),
      this.baseFortifiedRingMat,
    );
    fortLowerRing.rotation.x = Math.PI / 2;
    fortLowerRing.position.y = 0.09;

    this.baseFortifiedGroup.add(fortWallMesh, fortUpperRing, fortLowerRing);
    this.baseFortifiedGroup.visible = false;

    this.baseIntactGroup.add(
      basePlinth,
      midPlinth,
      collar,
      body,
      chestShield,
      head,
      beak,
      this.baseEagleWingsGroup,
      this.baseAuraMesh,
      this.baseFortifiedGroup,
    );

    // Destroyed charred ruin state
    const ruinedBase = new THREE.Mesh(new THREE.BoxGeometry(2.65, 0.34, 2.65), ruinedStoneMat);
    ruinedBase.position.y = 0.17;
    ruinedBase.receiveShadow = true;

    const shard1 = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.52, 0.72), ruinedStoneMat);
    shard1.position.set(-0.42, 0.45, 0.2);
    shard1.rotation.set(0.2, 0.4, 0.28);

    const shard2 = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.38, 0.9), ruinedStoneMat);
    shard2.position.set(0.5, 0.36, -0.3);
    shard2.rotation.set(-0.18, -0.5, -0.22);

    this.baseRuinGroup.add(ruinedBase, shard1, shard2);
    this.baseRuinGroup.visible = false;

    this.baseGroup.add(this.baseIntactGroup, this.baseRuinGroup);
  }

  private syncBaseEagle(base: BaseEagleSnapshot3D, baseFortifiedTimer: number): void {
    this.baseGroup.position.set(base.x, 0, base.z);
    this.baseIntactGroup.visible = base.alive;
    this.baseRuinGroup.visible = !base.alive;

    if (base.alive) {
      // Gentle heroic shimmer on wings
      const wingBreath = Math.sin(this.animTime * 2.4) * 0.025;
      this.baseEagleWingsGroup.rotation.x = wingBreath;

      const invuln = base.invulnerableTimer > 0;
      this.baseAuraMesh.visible = invuln;
      if (invuln) {
        const pulse = 1 + Math.sin(this.animTime * 10) * 0.08;
        this.baseAuraMesh.scale.set(pulse, pulse, 1);
      }

      const fortified = baseFortifiedTimer > 0;
      this.baseFortifiedGroup.visible = fortified;
      if (fortified) {
        const pulseFreq = baseFortifiedTimer < 3.0 ? 14 : 4.2;
        const pulse = 0.5 + 0.5 * Math.sin(this.animTime * pulseFreq);
        const s = 0.99 + pulse * 0.035;
        this.baseFortifiedGroup.scale.set(s, 1, s);
        this.baseFortifiedGroup.rotation.y = this.animTime * 0.48;
        this.baseFortifiedRimMat.opacity = 0.16 + pulse * 0.18;
        this.baseFortifiedRingMat.opacity = 0.55 + pulse * 0.38;
      }
    }
  }

  dispose(): void {
    this.clearLevelMeshes();
    disposeGroundTextureCache();

    this.subVoxelGeom.dispose();
    this.steelGeom.dispose();
    this.energyPlinthGeom.dispose();
    this.energyCrystalGeom.dispose();
    this.riverGeom.dispose();
    this.snowGeom.dispose();
    this.trunkGeom.dispose();
    this.canopyLowGeom.dispose();
    this.canopyHighGeom.dispose();
    this.stumpGeom.dispose();

    this.brickMat.dispose();
    this.reinforcedBrickMat.dispose();
    this.steelMat.dispose();
    this.energyPlinthMat.dispose();
    this.energyCrystalMat.dispose();
    this.riverMat.dispose();
    this.snowMat.dispose();
    this.trunkMat.dispose();
    this.canopyOpaqueLowMat.dispose();
    this.canopyOpaqueHighMat.dispose();
    this.canopyFadeLowMat.dispose();
    this.canopyFadeHighMat.dispose();
    this.stumpMat.dispose();

    this.baseGroup.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose();
        if (Array.isArray(obj.material)) {
          obj.material.forEach((m) => m.dispose());
        } else {
          obj.material.dispose();
        }
      }
    });
  }
}
