import * as THREE from 'three';
import type {
  MineSnapshot3D,
  PickupCategory3D,
  PickupKind3D,
  PickupRarity3D,
  PickupSnapshot3D,
} from '../sim/types.ts';

interface PickupVisual {
  root: THREE.Group;
  cubeMesh: THREE.Mesh;
  beamMesh: THREE.Mesh;
  ringMesh: THREE.Mesh;
  beamMat: THREE.MeshBasicMaterial;
  ringMat: THREE.MeshBasicMaterial;
  cubeMat: THREE.MeshStandardMaterial;
  kind: PickupKind3D;
  colorHex: number;
  phase: number;
}

interface MineVisual {
  root: THREE.Group;
  ledMesh: THREE.Mesh;
  ledMat: THREE.MeshStandardMaterial;
  ringMesh: THREE.Mesh;
  ringMat: THREE.MeshBasicMaterial;
  isEnemy: boolean;
  phase: number;
}

const ICON_TEX_SIZE = 256;

export function getPickupAccentHex(
  category: PickupCategory3D,
  rarity: PickupRarity3D,
): number {
  if (category === 'WEAPON') return 0xfb923c;
  if (category === 'EQUIPMENT') return 0x22d3ee;
  switch (rarity) {
    case 'T1':
      return 0x34d399;
    case 'T2':
      return 0x38bdf8;
    case 'T3':
      return 0xc084fc;
    case 'T4':
      return 0xfbbf24;
  }
}

export function getPickupAccentCss(
  category: PickupCategory3D,
  rarity: PickupRarity3D,
): string {
  return `#${getPickupAccentHex(category, rarity).toString(16).padStart(6, '0')}`;
}

function hashIdToPhase(id: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < id.length; i++) {
    h ^= id.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return ((h >>> 0) / 4294967296) * Math.PI * 2;
}

function createBeamGradientTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0.0, 'rgba(255,255,255,0.0)');
    grad.addColorStop(0.35, 'rgba(255,255,255,0.16)');
    grad.addColorStop(0.75, 'rgba(255,255,255,0.52)');
    grad.addColorStop(0.95, 'rgba(255,255,255,0.78)');
    grad.addColorStop(1.0, 'rgba(255,255,255,0.15)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 64, 256);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function drawStarPath(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  points: number,
  outerR: number,
  innerR: number,
): void {
  ctx.beginPath();
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const angle = (i * Math.PI) / points - Math.PI / 2;
    const x = cx + Math.cos(angle) * r;
    const y = cy + Math.sin(angle) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

function drawPickupIconArtwork(
  ctx: CanvasRenderingContext2D,
  kind: PickupKind3D,
  accentCss: string,
): void {
  const cx = ICON_TEX_SIZE * 0.5;
  const cy = ICON_TEX_SIZE * 0.5;

  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  switch (kind) {
    case 'UPGRADE_PRIMARY': {
      drawStarPath(ctx, cx, cy + 4, 5, 68, 30);
      ctx.fillStyle = '#fde047';
      ctx.fill();
      ctx.lineWidth = 7;
      ctx.strokeStyle = '#ffffff';
      ctx.stroke();
      break;
    }

    case 'SUPER_STAR': {
      drawStarPath(ctx, cx, cy, 8, 76, 34);
      ctx.fillStyle = '#fbbf24';
      ctx.fill();
      ctx.lineWidth = 6;
      ctx.strokeStyle = '#fef9c3';
      ctx.stroke();
      drawStarPath(ctx, cx, cy, 5, 44, 20);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      break;
    }

    case 'UPGRADE_SPEED': {
      // Electric lightning bolt
      ctx.beginPath();
      ctx.moveTo(cx + 16, cy - 72);
      ctx.lineTo(cx - 38, cy + 8);
      ctx.lineTo(cx - 2, cy + 8);
      ctx.lineTo(cx - 20, cy + 72);
      ctx.lineTo(cx + 42, cy - 10);
      ctx.lineTo(cx + 4, cy - 10);
      ctx.closePath();
      ctx.fillStyle = '#fde047';
      ctx.fill();
      ctx.lineWidth = 6;
      ctx.strokeStyle = '#ffffff';
      ctx.stroke();
      break;
    }

    case 'ARMOR_UP': {
      // Shield + plus
      ctx.beginPath();
      ctx.moveTo(cx, cy - 68);
      ctx.lineTo(cx + 58, cy - 42);
      ctx.lineTo(cx + 50, cy + 16);
      ctx.quadraticCurveTo(cx + 34, cy + 56, cx, cy + 74);
      ctx.quadraticCurveTo(cx - 34, cy + 56, cx - 50, cy + 16);
      ctx.lineTo(cx - 58, cy - 42);
      ctx.closePath();
      ctx.fillStyle = '#38bdf8';
      ctx.fill();
      ctx.lineWidth = 7;
      ctx.strokeStyle = '#e0f2fe';
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.fillRect(cx - 10, cy - 30, 20, 60);
      ctx.fillRect(cx - 30, cy - 10, 60, 20);
      break;
    }

    case 'AMMO_CRATE': {
      // Three brass artillery shells
      for (const ox of [-38, 0, 38]) {
        ctx.fillStyle = '#fbbf24';
        ctx.fillRect(cx + ox - 11, cy - 18, 22, 70);
        ctx.beginPath();
        ctx.moveTo(cx + ox - 11, cy - 18);
        ctx.quadraticCurveTo(cx + ox, cy - 68, cx + ox + 11, cy - 18);
        ctx.closePath();
        ctx.fillStyle = '#fef08a';
        ctx.fill();
        ctx.strokeStyle = '#78350f';
        ctx.lineWidth = 4;
        ctx.stroke();
        ctx.fillStyle = '#f59e0b';
        ctx.fillRect(cx + ox - 13, cy + 44, 26, 12);
      }
      break;
    }

    case 'HELMET': {
      // Tactical steel/gold helmet
      ctx.beginPath();
      ctx.arc(cx, cy + 12, 62, Math.PI, 0, false);
      ctx.lineTo(cx + 72, cy + 28);
      ctx.quadraticCurveTo(cx, cy + 42, cx - 72, cy + 28);
      ctx.closePath();
      ctx.fillStyle = '#67e8f9';
      ctx.fill();
      ctx.lineWidth = 7;
      ctx.strokeStyle = '#ffffff';
      ctx.stroke();

      // Visor highlight
      ctx.beginPath();
      ctx.arc(cx - 16, cy - 12, 24, Math.PI * 1.05, Math.PI * 1.55);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 8;
      ctx.stroke();
      break;
    }

    case 'SHOVEL': {
      // Fortified steel spade tilted at 45 deg
      ctx.translate(cx, cy);
      ctx.rotate(-Math.PI / 4);
      ctx.strokeStyle = '#fde68a';
      ctx.lineWidth = 14;
      ctx.beginPath();
      ctx.moveTo(-64, 0);
      ctx.lineTo(14, 0);
      ctx.stroke();

      // Handle D-grip
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 7;
      ctx.strokeRect(-78, -16, 18, 32);

      // Steel blade
      ctx.beginPath();
      ctx.moveTo(12, -32);
      ctx.lineTo(54, -26);
      ctx.quadraticCurveTo(78, 0, 54, 26);
      ctx.lineTo(12, 32);
      ctx.closePath();
      ctx.fillStyle = '#e2e8f0';
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 6;
      ctx.stroke();
      break;
    }

    case 'GOLDEN_EAGLE': {
      // Outstretched golden eagle crest
      ctx.fillStyle = '#fbbf24';
      ctx.strokeStyle = '#fef9c3';
      ctx.lineWidth = 5;

      // Wings
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(cx, cy - 6);
        ctx.lineTo(cx + side * 74, cy - 38);
        ctx.lineTo(cx + side * 66, cy - 4);
        ctx.lineTo(cx + side * 52, cy + 16);
        ctx.lineTo(cx + side * 20, cy + 16);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      // Body & head
      ctx.beginPath();
      ctx.moveTo(cx, cy - 58);
      ctx.lineTo(cx + 18, cy - 34);
      ctx.lineTo(cx + 16, cy + 44);
      ctx.lineTo(cx, cy + 62);
      ctx.lineTo(cx - 16, cy + 44);
      ctx.lineTo(cx - 18, cy - 34);
      ctx.closePath();
      ctx.fillStyle = '#fde047';
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'SPIDER_WEB': {
      // Crisp octagonal silver-white spider web
      ctx.strokeStyle = '#f0f9ff';
      ctx.lineWidth = 5;
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + Math.cos(a) * 72, cy + Math.sin(a) * 72);
        ctx.stroke();
      }
      for (const r of [22, 44, 66]) {
        ctx.beginPath();
        for (let i = 0; i <= 8; i++) {
          const a = (i / 8) * Math.PI * 2;
          const x = cx + Math.cos(a) * r;
          const y = cy + Math.sin(a) * r;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
      break;
    }

    case 'GRENADE': {
      // Classic segmented grenade with pin
      ctx.fillStyle = '#4ade80';
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.ellipse(cx, cy + 14, 44, 54, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Segments
      ctx.strokeStyle = '#14532d';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(cx - 40, cy + 14);
      ctx.lineTo(cx + 40, cy + 14);
      ctx.moveTo(cx - 32, cy - 12);
      ctx.lineTo(cx + 32, cy - 12);
      ctx.moveTo(cx - 32, cy + 40);
      ctx.lineTo(cx + 32, cy + 40);
      ctx.moveTo(cx, cy - 38);
      ctx.lineTo(cx, cy + 66);
      ctx.stroke();

      // Fuse cap & pull ring
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(cx - 14, cy - 58, 28, 20);
      ctx.beginPath();
      ctx.arc(cx + 26, cy - 48, 16, 0, Math.PI * 2);
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 6;
      ctx.stroke();
      break;
    }

    case 'EXTRA_LIFE': {
      // Mini green/gold tank + 1UP
      ctx.fillStyle = '#4ade80';
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 5;
      ctx.fillRect(cx - 48, cy - 2, 96, 36);
      ctx.strokeRect(cx - 48, cy - 2, 96, 36);
      ctx.fillRect(cx - 26, cy - 30, 52, 28);
      ctx.strokeRect(cx - 26, cy - 30, 52, 28);
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(cx + 20, cy - 22, 46, 12);

      ctx.fillStyle = '#ffffff';
      ctx.font = '900 34px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('1UP', cx, cy + 56);
      break;
    }

    case 'FIRE_EXTINGUISHER': {
      // Red cylinder + cool cyan mist cloud
      ctx.fillStyle = '#ef4444';
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.roundRect(cx - 40, cy - 22, 46, 86, 14);
      ctx.fill();
      ctx.stroke();

      // Handle & nozzle
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.moveTo(cx - 17, cy - 22);
      ctx.lineTo(cx - 17, cy - 46);
      ctx.lineTo(cx + 12, cy - 46);
      ctx.stroke();

      // Cool cyan mist puffs
      ctx.fillStyle = '#67e8f9';
      for (const [mx, my, mr] of [
        [cx + 30, cy - 42, 16],
        [cx + 50, cy - 28, 20],
        [cx + 36, cy - 12, 14],
      ]) {
        ctx.beginPath();
        ctx.arc(mx, my, mr, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }

    case 'MINE_SWEEPER': {
      // Radar sweep rings & scanner beam
      ctx.strokeStyle = '#34d399';
      ctx.lineWidth = 6;
      for (const r of [24, 48, 70]) {
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, 70, -Math.PI * 0.72, -Math.PI * 0.25);
      ctx.closePath();
      ctx.fillStyle = 'rgba(52, 211, 153, 0.48)';
      ctx.fill();

      ctx.fillStyle = '#ff4d4f';
      ctx.beginPath();
      ctx.arc(cx + 26, cy - 30, 9, 0, Math.PI * 2);
      ctx.arc(cx - 32, cy + 20, 8, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'AP_SHELL': {
      // Piercing cyan sabot dart
      ctx.translate(cx, cy);
      ctx.rotate(-Math.PI / 4);
      ctx.beginPath();
      ctx.moveTo(74, 0);
      ctx.lineTo(18, -22);
      ctx.lineTo(24, -10);
      ctx.lineTo(-68, -10);
      ctx.lineTo(-56, 0);
      ctx.lineTo(-68, 10);
      ctx.lineTo(24, 10);
      ctx.lineTo(18, 22);
      ctx.closePath();
      ctx.fillStyle = '#38bdf8';
      ctx.fill();
      ctx.lineWidth = 6;
      ctx.strokeStyle = '#e0f2fe';
      ctx.stroke();
      break;
    }

    case 'HE_SHELL': {
      // Explosive starburst shell
      drawStarPath(ctx, cx, cy, 10, 72, 40);
      ctx.fillStyle = '#fb923c';
      ctx.fill();
      ctx.lineWidth = 5;
      ctx.strokeStyle = '#fef08a';
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.font = '900 44px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('HE', cx, cy + 3);
      break;
    }

    case 'FLAME_SHELL': {
      // Dancing bright flame
      ctx.beginPath();
      ctx.moveTo(cx, cy - 72);
      ctx.bezierCurveTo(cx + 58, cy - 22, cx + 62, cy + 56, cx, cy + 70);
      ctx.bezierCurveTo(cx - 62, cy + 56, cx - 58, cy - 22, cx, cy - 72);
      ctx.closePath();
      ctx.fillStyle = '#ff6b1a';
      ctx.fill();
      ctx.lineWidth = 6;
      ctx.strokeStyle = '#fef08a';
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(cx, cy - 24);
      ctx.bezierCurveTo(cx + 28, cy + 6, cx + 26, cy + 48, cx, cy + 54);
      ctx.bezierCurveTo(cx - 26, cy + 48, cx - 28, cy + 6, cx, cy - 24);
      ctx.closePath();
      ctx.fillStyle = '#fef08a';
      ctx.fill();
      break;
    }

    case 'MINE': {
      // Octagonal pressure landmine with glowing red dome
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
        const x = cx + Math.cos(a) * 66;
        const y = cy + Math.sin(a) * 66;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.fillStyle = '#475569';
      ctx.fill();
      ctx.lineWidth = 6;
      ctx.strokeStyle = '#cbd5e1';
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(cx, cy, 34, 0, Math.PI * 2);
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 5;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(cx, cy, 18, 0, Math.PI * 2);
      ctx.fillStyle = '#ff3b30';
      ctx.fill();
      break;
    }

    case 'AMPHIBIOUS': {
      // Bright ocean water waves
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 12;
      for (const wy of [-32, 0, 32]) {
        ctx.beginPath();
        ctx.moveTo(cx - 64, cy + wy);
        ctx.quadraticCurveTo(cx - 32, cy + wy - 22, cx, cy + wy);
        ctx.quadraticCurveTo(cx + 32, cy + wy + 22, cx + 64, cy + wy);
        ctx.stroke();
      }
      break;
    }

    case 'SNOW_TREADS': {
      // Crisp white aerodynamic wings
      ctx.fillStyle = '#f8fafc';
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 6;
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(cx + side * 8, cy + 28);
        ctx.lineTo(cx + side * 74, cy - 36);
        ctx.lineTo(cx + side * 66, cy + 4);
        ctx.lineTo(cx + side * 48, cy + 22);
        ctx.lineTo(cx + side * 14, cy + 36);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      break;
    }

    case 'FRONTAL_ARMOR': {
      // Golden crescent shield arc
      ctx.beginPath();
      ctx.arc(cx, cy + 16, 62, Math.PI * 1.12, Math.PI * 1.88, false);
      ctx.arc(cx, cy + 42, 54, Math.PI * 1.82, Math.PI * 1.18, true);
      ctx.closePath();
      ctx.fillStyle = '#fbbf24';
      ctx.fill();
      ctx.lineWidth = 6;
      ctx.strokeStyle = '#fef9c3';
      ctx.stroke();
      break;
    }

    case 'CAMOUFLAGE': {
      // Forest camo pattern blobs + leaf silhouette
      const blobs: Array<[number, number, number, string]> = [
        [-28, -22, 34, '#4d7c0f'],
        [24, -18, 30, '#84cc16'],
        [-16, 28, 32, '#365314'],
        [28, 22, 34, '#65a30d'],
        [0, 0, 26, '#a3e635'],
      ];
      for (const [bx, by, br, col] of blobs) {
        ctx.beginPath();
        ctx.arc(cx + bx, cy + by, br, 0, Math.PI * 2);
        ctx.fillStyle = col;
        ctx.fill();
      }
      ctx.strokeStyle = '#ecfccb';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(cx, cy, 66, 0, Math.PI * 2);
      ctx.stroke();
      break;
    }

    case 'RAINBOW_FRAME': {
      // Vivid rainbow diamond prism
      const colors = ['#ef4444', '#f97316', '#eab308', '#22c55e', '#38bdf8', '#a855f7'];
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(cx, cy - 72);
      ctx.lineTo(cx + 68, cy);
      ctx.lineTo(cx, cy + 72);
      ctx.lineTo(cx - 68, cy);
      ctx.closePath();
      ctx.clip();

      const bandH = 152 / colors.length;
      for (let i = 0; i < colors.length; i++) {
        ctx.fillStyle = colors[i];
        ctx.fillRect(cx - 76, cy - 76 + i * bandH, 152, bandH + 2);
      }
      ctx.restore();

      ctx.beginPath();
      ctx.moveTo(cx, cy - 72);
      ctx.lineTo(cx + 68, cy);
      ctx.lineTo(cx, cy + 72);
      ctx.lineTo(cx - 68, cy);
      ctx.closePath();
      ctx.lineWidth = 7;
      ctx.strokeStyle = '#ffffff';
      ctx.stroke();
      break;
    }

    case 'SCORE_200':
    case 'SCORE_500':
    case 'SCORE_1000':
    case 'SCORE_2000': {
      const label = kind.replace('SCORE_', '');
      ctx.beginPath();
      ctx.arc(cx, cy, 68, 0, Math.PI * 2);
      ctx.fillStyle = kind === 'SCORE_2000' ? '#fbbf24' : '#f59e0b';
      ctx.fill();
      ctx.lineWidth = 7;
      ctx.strokeStyle = '#fef9c3';
      ctx.stroke();

      ctx.fillStyle = '#1e1b18';
      ctx.font = `900 ${label.length >= 4 ? 42 : 52}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, cx, cy + 3);
      break;
    }

    default: {
      ctx.fillStyle = accentCss;
      ctx.beginPath();
      ctx.arc(cx, cy, 52, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
  }

  ctx.restore();
}

function createPickupCubeTexture(
  kind: PickupKind3D,
  accentCss: string,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = ICON_TEX_SIZE;
  canvas.height = ICON_TEX_SIZE;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    // Sleek metallic supply crate border colored by rarity/category
    ctx.fillStyle = accentCss;
    ctx.fillRect(0, 0, ICON_TEX_SIZE, ICON_TEX_SIZE);

    // Bright bevel outer rim
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 8;
    ctx.strokeRect(4, 4, ICON_TEX_SIZE - 8, ICON_TEX_SIZE - 8);

    // High-contrast dark slate inner plaque so bright icons pop in daylight
    const pad = 22;
    ctx.fillStyle = '#182230';
    ctx.fillRect(pad, pad, ICON_TEX_SIZE - pad * 2, ICON_TEX_SIZE - pad * 2);

    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 4;
    ctx.strokeRect(pad + 4, pad + 4, ICON_TEX_SIZE - (pad + 4) * 2, ICON_TEX_SIZE - (pad + 4) * 2);

    // Corner rivets
    ctx.fillStyle = '#ffffff';
    for (const [rx, ry] of [
      [13, 13],
      [ICON_TEX_SIZE - 13, 13],
      [13, ICON_TEX_SIZE - 13],
      [ICON_TEX_SIZE - 13, ICON_TEX_SIZE - 13],
    ]) {
      ctx.beginPath();
      ctx.arc(rx, ry, 5, 0, Math.PI * 2);
      ctx.fill();
    }

    drawPickupIconArtwork(ctx, kind, accentCss);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

export class PickupsAndMines3D {
  readonly group = new THREE.Group();

  private readonly pickupGroup = new THREE.Group();
  private readonly mineGroup = new THREE.Group();

  private readonly pickupMap = new Map<string, PickupVisual>();
  private readonly mineMap = new Map<string, MineVisual>();
  private readonly iconTexCache = new Map<string, THREE.CanvasTexture>();

  // Shared pickup geometries & beam gradient texture
  private readonly cubeGeom: THREE.BoxGeometry;
  private readonly beamGeom: THREE.CylinderGeometry;
  private readonly pickupRingGeom: THREE.RingGeometry;
  private readonly beamGradTex: THREE.CanvasTexture;

  // Shared mine geometries & static metal materials
  private readonly mineBodyGeom: THREE.CylinderGeometry;
  private readonly mineCapGeom: THREE.CylinderGeometry;
  private readonly mineProngGeom: THREE.BoxGeometry;
  private readonly mineLedGeom: THREE.SphereGeometry;
  private readonly mineRingGeom: THREE.RingGeometry;
  private readonly mineBodyMat: THREE.MeshStandardMaterial;
  private readonly mineCapMat: THREE.MeshStandardMaterial;
  private readonly mineProngMat: THREE.MeshStandardMaterial;

  constructor() {
    this.group.add(this.pickupGroup);
    this.group.add(this.mineGroup);

    // Pickup shared assets
    this.cubeGeom = new THREE.BoxGeometry(0.95, 0.95, 0.95);
    this.beamGeom = new THREE.CylinderGeometry(0.18, 0.56, 4.2, 14, 1, true);
    this.pickupRingGeom = new THREE.RingGeometry(0.56, 0.88, 28);
    this.pickupRingGeom.rotateX(-Math.PI / 2);
    this.beamGradTex = createBeamGradientTexture();

    // Landmine shared assets (low-profile octagonal dark steel pressure mine: r=0.52m, h=0.16m)
    this.mineBodyGeom = new THREE.CylinderGeometry(0.45, 0.52, 0.16, 8);
    this.mineCapGeom = new THREE.CylinderGeometry(0.26, 0.30, 0.05, 8);
    this.mineProngGeom = new THREE.BoxGeometry(0.055, 0.05, 0.14);
    this.mineLedGeom = new THREE.SphereGeometry(0.082, 10, 8);
    this.mineRingGeom = new THREE.RingGeometry(0.58, 0.82, 24);
    this.mineRingGeom.rotateX(-Math.PI / 2);

    this.mineBodyMat = new THREE.MeshStandardMaterial({
      color: '#2b323b',
      metalness: 0.78,
      roughness: 0.34,
    });
    this.mineCapMat = new THREE.MeshStandardMaterial({
      color: '#46505e',
      metalness: 0.72,
      roughness: 0.36,
    });
    this.mineProngMat = new THREE.MeshStandardMaterial({
      color: '#94a3b8',
      metalness: 0.82,
      roughness: 0.28,
    });
  }

  sync(
    pickups: readonly PickupSnapshot3D[],
    mines: readonly MineSnapshot3D[],
    timeSec: number,
    _dt: number,
  ): void {
    this.syncPickups(pickups, timeSec);
    this.syncMines(mines, timeSec);
  }

  private getIconTexture(kind: PickupKind3D, accentCss: string): THREE.CanvasTexture {
    const key = `${kind}|${accentCss}`;
    let tex = this.iconTexCache.get(key);
    if (!tex) {
      tex = createPickupCubeTexture(kind, accentCss);
      this.iconTexCache.set(key, tex);
    }
    return tex;
  }

  private createPickupVisual(p: PickupSnapshot3D): PickupVisual {
    const colorHex = getPickupAccentHex(p.category, p.rarity);
    const accentCss = getPickupAccentCss(p.category, p.rarity);
    const iconTex = this.getIconTexture(p.kind, accentCss);

    const root = new THREE.Group();

    const cubeMat = new THREE.MeshStandardMaterial({
      map: iconTex,
      emissive: colorHex,
      emissiveIntensity: 0.24,
      roughness: 0.32,
      metalness: 0.28,
    });
    const cubeMesh = new THREE.Mesh(this.cubeGeom, cubeMat);
    cubeMesh.castShadow = true;
    cubeMesh.receiveShadow = true;
    cubeMesh.position.y = 0.92;

    const beamMat = new THREE.MeshBasicMaterial({
      color: colorHex,
      alphaMap: this.beamGradTex,
      transparent: true,
      opacity: 0.44,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const beamMesh = new THREE.Mesh(this.beamGeom, beamMat);
    beamMesh.position.y = 2.1;

    const ringMat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const ringMesh = new THREE.Mesh(this.pickupRingGeom, ringMat);
    ringMesh.position.y = 0.05;

    root.add(cubeMesh, beamMesh, ringMesh);

    return {
      root,
      cubeMesh,
      beamMesh,
      ringMesh,
      beamMat,
      ringMat,
      cubeMat,
      kind: p.kind,
      colorHex,
      phase: hashIdToPhase(p.id),
    };
  }

  private disposePickupVisual(vis: PickupVisual): void {
    this.pickupGroup.remove(vis.root);
    vis.cubeMat.dispose();
    vis.beamMat.dispose();
    vis.ringMat.dispose();
  }

  private syncPickups(pickups: readonly PickupSnapshot3D[], timeSec: number): void {
    const activeIds = new Set<string>();

    for (const p of pickups) {
      activeIds.add(p.id);
      const expectedHex = getPickupAccentHex(p.category, p.rarity);
      let vis = this.pickupMap.get(p.id);
      if (!vis || vis.kind !== p.kind || vis.colorHex !== expectedHex) {
        if (vis) {
          this.disposePickupVisual(vis);
        }
        vis = this.createPickupVisual(p);
        this.pickupMap.set(p.id, vis);
        this.pickupGroup.add(vis.root);
      }

      vis.root.position.set(p.x, 0, p.z);

      // Clean blink warning when ttl < 4.0s
      let visible = true;
      if (p.ttl !== null && p.ttl < 4.0) {
        const blinkFreq = p.ttl < 1.5 ? 24 : 14;
        visible = Math.sin(timeSec * blinkFreq + vis.phase) > -0.22;
      }
      vis.root.visible = visible;
      if (!visible) continue;

      const bob = Math.sin(timeSec * 2.8 + vis.phase) * 0.16;
      vis.cubeMesh.position.y = 0.92 + bob;
      vis.cubeMesh.rotation.y = timeSec * 1.45 + vis.phase;
      vis.cubeMesh.rotation.x = Math.sin(timeSec * 1.9 + vis.phase) * 0.14;
      vis.cubeMesh.rotation.z = Math.cos(timeSec * 1.6 + vis.phase) * 0.1;

      const pulse = 0.5 + 0.5 * Math.sin(timeSec * 4.2 + vis.phase);
      vis.beamMat.opacity = 0.32 + pulse * 0.22;
      vis.beamMesh.rotation.y = -timeSec * 0.7;

      const ringScale = 0.9 + pulse * 0.22;
      vis.ringMesh.scale.set(ringScale, ringScale, 1);
      vis.ringMat.opacity = 0.48 + pulse * 0.34;
    }

    for (const [id, vis] of this.pickupMap) {
      if (!activeIds.has(id)) {
        this.disposePickupVisual(vis);
        this.pickupMap.delete(id);
      }
    }
  }

  private createMineVisual(mine: MineSnapshot3D): MineVisual {
    const isEnemy = mine.ownerTeam === 'ENEMY';
    const root = new THREE.Group();

    const body = new THREE.Mesh(this.mineBodyGeom, this.mineBodyMat);
    body.position.y = 0.08;
    body.castShadow = true;
    body.receiveShadow = true;

    const cap = new THREE.Mesh(this.mineCapGeom, this.mineCapMat);
    cap.position.y = 0.175;
    cap.castShadow = true;

    root.add(body, cap);

    // 4 radial metallic pressure prongs on top plate
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      const prong = new THREE.Mesh(this.mineProngGeom, this.mineProngMat);
      prong.position.set(Math.cos(a) * 0.22, 0.195, Math.sin(a) * 0.22);
      prong.rotation.y = -a + Math.PI / 2;
      root.add(prong);
    }

    const ledMat = new THREE.MeshStandardMaterial({
      color: isEnemy ? '#ff3b30' : '#34d399',
      emissive: isEnemy ? '#ff1f1f' : '#10b981',
      emissiveIntensity: 1.2,
      roughness: 0.2,
      metalness: 0.1,
    });
    const ledMesh = new THREE.Mesh(this.mineLedGeom, ledMat);
    ledMesh.position.y = 0.205;
    root.add(ledMesh);

    const ringMat = new THREE.MeshBasicMaterial({
      color: isEnemy ? '#ff2a2a' : '#34d399',
      transparent: true,
      opacity: isEnemy ? 0.78 : 0.36,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const ringMesh = new THREE.Mesh(this.mineRingGeom, ringMat);
    ringMesh.position.y = 0.035;
    root.add(ringMesh);

    return {
      root,
      ledMesh,
      ledMat,
      ringMesh,
      ringMat,
      isEnemy,
      phase: hashIdToPhase(mine.id),
    };
  }

  private disposeMineVisual(vis: MineVisual): void {
    this.mineGroup.remove(vis.root);
    vis.ledMat.dispose();
    vis.ringMat.dispose();
  }

  private syncMines(mines: readonly MineSnapshot3D[], timeSec: number): void {
    const activeIds = new Set<string>();

    for (const mine of mines) {
      // Unrevealed enemy mines are NEVER rendered!
      if (mine.ownerTeam === 'ENEMY' && !mine.revealed) {
        continue;
      }

      activeIds.add(mine.id);
      const isEnemy = mine.ownerTeam === 'ENEMY';
      let vis = this.mineMap.get(mine.id);
      if (!vis || vis.isEnemy !== isEnemy) {
        if (vis) {
          this.disposeMineVisual(vis);
        }
        vis = this.createMineVisual(mine);
        this.mineMap.set(mine.id, vis);
        this.mineGroup.add(vis.root);
      }

      vis.root.position.set(mine.x, 0, mine.z);

      if (isEnemy) {
        // Revealed enemy mine: fast blinking bright red LED + warning ring
        const blink = 0.5 + 0.5 * Math.sin(timeSec * 14 + vis.phase);
        const on = blink > 0.35;
        vis.ledMat.color.setHex(on ? 0xff3030 : 0x551111);
        vis.ledMat.emissive.setHex(0xff1818);
        vis.ledMat.emissiveIntensity = on ? 2.2 : 0.25;

        const ringPulse = 0.92 + blink * 0.26;
        vis.ringMesh.scale.set(ringPulse, ringPulse, 1);
        vis.ringMat.color.setHex(0xff2a2a);
        vis.ringMat.opacity = 0.38 + blink * 0.54;
      } else {
        // Friendly player mine: amber while arming, pulsing green-amber when armed
        const pulse = 0.5 + 0.5 * Math.sin(timeSec * (mine.armed ? 4.8 : 11) + vis.phase);
        if (!mine.armed) {
          vis.ledMat.color.setHex(0xfbbf24);
          vis.ledMat.emissive.setHex(0xf59e0b);
          vis.ledMat.emissiveIntensity = 0.6 + pulse * 1.1;
          vis.ringMat.color.setHex(0xfbbf24);
          vis.ringMat.opacity = 0.24 + pulse * 0.28;
        } else {
          vis.ledMat.color.setHex(0x34d399);
          vis.ledMat.emissive.setHex(0x10b981);
          vis.ledMat.emissiveIntensity = 0.75 + pulse * 0.95;
          vis.ringMat.color.setHex(0x34d399);
          vis.ringMat.opacity = 0.22 + pulse * 0.24;
        }
        const ringScale = 0.94 + pulse * 0.1;
        vis.ringMesh.scale.set(ringScale, ringScale, 1);
      }
    }

    for (const [id, vis] of this.mineMap) {
      if (!activeIds.has(id)) {
        this.disposeMineVisual(vis);
        this.mineMap.delete(id);
      }
    }
  }

  dispose(): void {
    for (const vis of this.pickupMap.values()) {
      this.disposePickupVisual(vis);
    }
    this.pickupMap.clear();

    for (const vis of this.mineMap.values()) {
      this.disposeMineVisual(vis);
    }
    this.mineMap.clear();

    for (const tex of this.iconTexCache.values()) {
      tex.dispose();
    }
    this.iconTexCache.clear();

    this.cubeGeom.dispose();
    this.beamGeom.dispose();
    this.pickupRingGeom.dispose();
    this.beamGradTex.dispose();

    this.mineBodyGeom.dispose();
    this.mineCapGeom.dispose();
    this.mineProngGeom.dispose();
    this.mineLedGeom.dispose();
    this.mineRingGeom.dispose();
    this.mineBodyMat.dispose();
    this.mineCapMat.dispose();
    this.mineProngMat.dispose();
  }
}
