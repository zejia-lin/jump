import * as THREE from 'three';
import {
  normalizeAngle,
  TANK_MUZZLE_OFFSET,
  TANK_TURRET_Y,
} from '../sim/constants.ts';
import type {
  EnemyType3D,
  EquipmentType3D,
  TankSnapshot3D,
} from '../sim/types.ts';

interface PaintPalette {
  primary: string;
  trim: string;
  barrel: string;
}

const PLAYER_PALETTE: PaintPalette = {
  primary: '#6f8743', // crisp sunlit military olive
  trim: '#deb744', // commander gold accents
  barrel: '#3d454f',
};

const ENEMY_PALETTES: readonly PaintPalette[] = [
  { primary: '#d93c34', trim: '#87221d', barrel: '#3c4048' }, // 0: Crimson Red
  { primary: '#2d76db', trim: '#194585', barrel: '#3a424d' }, // 1: Cobalt Blue
  { primary: '#e39422', trim: '#8f570d', barrel: '#404248' }, // 2: Amber Ochre
  { primary: '#2ca66b', trim: '#185e3c', barrel: '#3a4448' }, // 3: Emerald Jade
  { primary: '#8e4ad9', trim: '#522585', barrel: '#3d3e4a' }, // 4: Royal Violet
  { primary: '#8fa1b3', trim: '#4b5968', barrel: '#373e47' }, // 5: Arctic Slate
];

export interface TankRig3D {
  root: THREE.Group;
  hullGroup: THREE.Group;
  turretGroup: THREE.Group;
  barrelGroup: THREE.Group;
  barrelSlideGroup: THREE.Group;
  muzzleFlash: THREE.Group;
  equipGroup: THREE.Group;
  invulnDomeGroup: THREE.Group;
  invulnWireMat: THREE.MeshBasicMaterial;
  invulnGlowMat: THREE.MeshBasicMaterial;
  webCageGroup: THREE.Group;
  webCageMat: THREE.MeshBasicMaterial;
  shieldBarGroup: THREE.Group;
  shieldBarFill: THREE.Mesh;
  trackWheels: THREE.Mesh[];
  paintMaterials: THREE.MeshStandardMaterial[];
  trackMaterials: THREE.MeshStandardMaterial[];
  fadeMaterials: THREE.MeshStandardMaterial[];
  rainbowMaterials: THREE.MeshStandardMaterial[];
  firstPersonHideNodes: THREE.Object3D[];
  currentEquipment: EquipmentType3D | null;
  isPlayer: boolean;
  enemyType: EnemyType3D | null;
  colorVariant: number;
  muzzleFlashTimer: number;
  wheelPhase: number;
  airTiltX: number;
  airTiltZ: number;
  basePrimaryHex: number;
  camoFaded: boolean;
  slowedTinted: boolean;
}

function setShadow(obj: THREE.Object3D, cast = true, receive = true): void {
  obj.traverse((child) => {
    if (child instanceof THREE.Mesh) {
      child.castShadow = cast;
      child.receiveShadow = receive;
    }
  });
}

function buildEquipmentGroup(
  equipment: EquipmentType3D | null,
  rainbowOut: THREE.MeshStandardMaterial[],
): THREE.Group {
  const group = new THREE.Group();
  rainbowOut.length = 0;

  if (!equipment) return group;

  switch (equipment) {
    case 'AMPHIBIOUS': {
      // Glowing electric-blue buoyancy perimeter pontoon frame
      const blueMat = new THREE.MeshStandardMaterial({
        color: '#29b6ff',
        emissive: '#0084ff',
        emissiveIntensity: 0.72,
        roughness: 0.28,
        metalness: 0.32,
      });
      const sideGeom = new THREE.BoxGeometry(0.18, 0.24, 2.28);
      const endGeom = new THREE.BoxGeometry(2.14, 0.24, 0.18);

      const leftBar = new THREE.Mesh(sideGeom, blueMat);
      leftBar.position.set(-1.02, 0.42, 0);
      const rightBar = new THREE.Mesh(sideGeom, blueMat);
      rightBar.position.set(1.02, 0.42, 0);
      const frontBar = new THREE.Mesh(endGeom, blueMat);
      frontBar.position.set(0, 0.42, -1.08);
      const rearBar = new THREE.Mesh(endGeom, blueMat);
      rearBar.position.set(0, 0.42, 1.08);

      // Corner buoyancy pods
      const podGeom = new THREE.CylinderGeometry(0.15, 0.15, 0.3, 10);
      const corners: [number, number][] = [
        [-1.02, -1.08],
        [1.02, -1.08],
        [-1.02, 1.08],
        [1.02, 1.08],
      ];
      for (const [cx, cz] of corners) {
        const pod = new THREE.Mesh(podGeom, blueMat);
        pod.position.set(cx, 0.44, cz);
        group.add(pod);
      }

      group.add(leftBar, rightBar, frontBar, rearBar);
      break;
    }

    case 'SNOW_TREADS': {
      // Symmetric crisp white aerodynamic left/right side wings
      const wingMat = new THREE.MeshStandardMaterial({
        color: '#f2f8ff',
        emissive: '#68a4d9',
        emissiveIntensity: 0.16,
        roughness: 0.34,
        metalness: 0.24,
      });
      const finMat = new THREE.MeshStandardMaterial({
        color: '#8cc9f5',
        roughness: 0.3,
        metalness: 0.45,
      });

      for (const side of [-1, 1]) {
        const mainWing = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.09, 1.85), wingMat);
        mainWing.position.set(side * 1.04, 0.56, 0.05);
        mainWing.rotation.z = side * 0.22;

        const frontTip = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.08, 0.46), wingMat);
        frontTip.position.set(side * 1.01, 0.62, -0.92);
        frontTip.rotation.x = 0.32;
        frontTip.rotation.z = side * 0.22;

        const accentStripe = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.06, 1.35), finMat);
        accentStripe.position.set(side * 1.12, 0.62, 0.08);
        accentStripe.rotation.z = side * 0.22;

        group.add(mainWing, frontTip, accentStripe);
      }
      break;
    }

    case 'FRONTAL_ARMOR': {
      // Gleaming golden-yellow curved crescent-moon heavy front shield on front glacis (-Z local!)
      const goldShieldMat = new THREE.MeshStandardMaterial({
        color: '#ffd43b',
        emissive: '#8f5e00',
        emissiveIntensity: 0.28,
        metalness: 0.78,
        roughness: 0.22,
      });
      const trimMat = new THREE.MeshStandardMaterial({
        color: '#b87d14',
        metalness: 0.72,
        roughness: 0.3,
      });

      // Segmented curved crescent arc wrapping around -Z front nose
      const segments = 7;
      const arcRadius = 1.18;
      const arcSpan = Math.PI * 0.74;
      for (let i = 0; i < segments; i++) {
        const t = i / (segments - 1) - 0.5; // -0.5 .. +0.5
        const angle = t * arcSpan;
        const heightScale = 1 - Math.abs(t) * 0.55; // tapered crescent horns!
        const seg = new THREE.Mesh(
          new THREE.BoxGeometry(0.34, 0.56 * heightScale, 0.14),
          goldShieldMat,
        );
        seg.position.set(
          Math.sin(angle) * arcRadius,
          0.62,
          -Math.cos(angle) * arcRadius - 0.04,
        );
        seg.rotation.y = -angle;
        group.add(seg);
      }

      // Heavy mounting brackets to front glacis
      for (const side of [-0.46, 0.46]) {
        const strut = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.18, 0.36), trimMat);
        strut.position.set(side, 0.62, -1.04);
        group.add(strut);
      }
      break;
    }

    case 'CAMOUFLAGE': {
      // Dark green/olive camo net strips draped over hull & shoulders
      const camoDark = new THREE.MeshStandardMaterial({
        color: '#2f4d29',
        roughness: 0.92,
        metalness: 0.02,
      });
      const camoOlive = new THREE.MeshStandardMaterial({
        color: '#4a6e3a',
        roughness: 0.9,
        metalness: 0.02,
      });

      for (let i = 0; i < 6; i++) {
        const z = -0.78 + i * 0.31;
        const strip = new THREE.Mesh(
          new THREE.BoxGeometry(1.78, 0.07, 0.2),
          i % 2 === 0 ? camoDark : camoOlive,
        );
        strip.position.set(0, 0.98 + (i % 2) * 0.02, z);
        strip.rotation.y = (i % 2 === 0 ? 1 : -1) * 0.08;
        group.add(strip);
      }

      // Side foliage drape flaps
      for (const side of [-1, 1]) {
        for (let i = 0; i < 3; i++) {
          const flap = new THREE.Mesh(
            new THREE.BoxGeometry(0.1, 0.42, 0.48),
            i % 2 === 0 ? camoOlive : camoDark,
          );
          flap.position.set(side * 0.92, 0.72, -0.55 + i * 0.55);
          flap.rotation.z = side * 0.14;
          group.add(flap);
        }
      }
      break;
    }

    case 'RAINBOW_FRAME': {
      // Animated cycling rainbow prism perimeter glow frame
      const barConfigs: Array<{ pos: [number, number, number]; size: [number, number, number] }> = [
        { pos: [-1.04, 0.48, -0.54], size: [0.14, 0.18, 1.12] },
        { pos: [-1.04, 0.48, 0.54], size: [0.14, 0.18, 1.12] },
        { pos: [1.04, 0.48, -0.54], size: [0.14, 0.18, 1.12] },
        { pos: [1.04, 0.48, 0.54], size: [0.14, 0.18, 1.12] },
        { pos: [0, 0.48, -1.1], size: [2.18, 0.18, 0.14] },
        { pos: [0, 0.48, 1.1], size: [2.18, 0.18, 0.14] },
      ];

      for (let i = 0; i < barConfigs.length; i++) {
        const cfg = barConfigs[i];
        const mat = new THREE.MeshStandardMaterial({
          color: '#ffffff',
          emissive: '#ff44aa',
          emissiveIntensity: 0.95,
          roughness: 0.22,
          metalness: 0.4,
        });
        rainbowOut.push(mat);
        const bar = new THREE.Mesh(
          new THREE.BoxGeometry(cfg.size[0], cfg.size[1], cfg.size[2]),
          mat,
        );
        bar.position.set(cfg.pos[0], cfg.pos[1], cfg.pos[2]);
        group.add(bar);
      }
      break;
    }
  }

  setShadow(group, true, true);
  return group;
}

export function createTankRig(tank: TankSnapshot3D): TankRig3D {
  const isPlayer = tank.team === 'PLAYER';
  const palette = isPlayer
    ? PLAYER_PALETTE
    : ENEMY_PALETTES[((tank.colorVariant % ENEMY_PALETTES.length) + ENEMY_PALETTES.length) % ENEMY_PALETTES.length];

  const primaryMat = new THREE.MeshStandardMaterial({
    color: palette.primary,
    roughness: 0.48,
    metalness: 0.24,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: palette.trim,
    roughness: 0.42,
    metalness: 0.46,
  });
  const barrelMat = new THREE.MeshStandardMaterial({
    color: palette.barrel,
    roughness: 0.34,
    metalness: 0.65,
  });
  const trackMat = new THREE.MeshStandardMaterial({
    color: '#2a2d33',
    roughness: 0.86,
    metalness: 0.18,
  });
  const wheelMat = new THREE.MeshStandardMaterial({
    color: '#454b54',
    roughness: 0.62,
    metalness: 0.45,
  });
  const headlightMat = new THREE.MeshStandardMaterial({
    color: '#fff6d6',
    emissive: '#ffe494',
    emissiveIntensity: 0.85,
    roughness: 0.2,
  });

  const paintMaterials = [primaryMat];
  const trackMaterials = [trackMat, wheelMat];
  const fadeMaterials = [primaryMat, trimMat, barrelMat, trackMat, wheelMat];

  const root = new THREE.Group();
  const hullGroup = new THREE.Group();
  hullGroup.rotation.order = 'YXZ';
  const turretGroup = new THREE.Group();
  const barrelGroup = new THREE.Group();
  const barrelSlideGroup = new THREE.Group();
  const equipGroup = new THREE.Group();

  root.add(hullGroup);
  hullGroup.add(turretGroup);
  hullGroup.add(equipGroup);
  turretGroup.add(barrelGroup);
  barrelGroup.add(barrelSlideGroup);

  const trackWheels: THREE.Mesh[] = [];
  const firstPersonHideNodes: THREE.Object3D[] = [];

  // Hull dimensions tuned per tank class
  const enemyType = tank.enemyType;
  const hullWidth = enemyType === 'DEMOLITION' ? 1.56 : enemyType === 'RAPID' ? 1.18 : 1.34;
  const hullLength = enemyType === 'RAPID' ? 2.02 : enemyType === 'DEMOLITION' ? 1.98 : 1.9;
  const hullHeight = enemyType === 'RAPID' ? 0.52 : enemyType === 'DEMOLITION' ? 0.68 : 0.6;
  const trackX = hullWidth * 0.5 + 0.14;

  // Dual rubberized tracks + 5 road wheels per side
  const trackHullGroup = new THREE.Group();
  for (const side of [-1, 1]) {
    const trackBox = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.54, hullLength + 0.14),
      trackMat,
    );
    trackBox.position.set(side * trackX, 0.28, 0);
    trackHullGroup.add(trackBox);

    // Armored fender skirt over top of track
    const fender = new THREE.Mesh(
      new THREE.BoxGeometry(0.36, 0.1, hullLength + 0.04),
      trimMat,
    );
    fender.position.set(side * trackX, 0.58, 0);
    trackHullGroup.add(fender);

    // 5 road wheels along each track
    for (let w = 0; w < 5; w++) {
      const wz = -hullLength * 0.38 + (w / 4) * hullLength * 0.76;
      const wheel = new THREE.Mesh(
        new THREE.CylinderGeometry(0.19, 0.19, 0.36, 10),
        wheelMat,
      );
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(side * trackX, 0.22, wz);
      trackHullGroup.add(wheel);
      trackWheels.push(wheel);
    }
  }

  // Main hull chassis
  const hullBody = new THREE.Mesh(
    new THREE.BoxGeometry(hullWidth, hullHeight, hullLength),
    primaryMat,
  );
  hullBody.position.set(0, 0.34 + hullHeight * 0.5, 0);
  trackHullGroup.add(hullBody);

  // Sloped front glacis armor plate (-Z)
  const glacis = new THREE.Mesh(
    new THREE.BoxGeometry(hullWidth * 0.92, hullHeight * 0.66, 0.42),
    primaryMat,
  );
  glacis.position.set(0, 0.54, -hullLength * 0.5 - 0.06);
  glacis.rotation.x = 0.44;
  trackHullGroup.add(glacis);

  // Rear engine deck louver & exhaust pipes (+Z)
  const engineDeck = new THREE.Mesh(
    new THREE.BoxGeometry(hullWidth * 0.76, 0.12, 0.56),
    trimMat,
  );
  engineDeck.position.set(0, 0.34 + hullHeight + 0.04, hullLength * 0.28);
  trackHullGroup.add(engineDeck);

  for (const side of [-0.34, 0.34]) {
    const exhaust = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.07, 0.42, 8),
      barrelMat,
    );
    exhaust.rotation.x = Math.PI / 2 - 0.22;
    exhaust.position.set(side, 0.72, hullLength * 0.5 + 0.12);
    trackHullGroup.add(exhaust);

    // Front headlights (-Z)
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.1, 0.08), headlightMat);
    lamp.position.set(side * 1.45, 0.76, -hullLength * 0.5 - 0.04);
    trackHullGroup.add(lamp);
  }

  // Class-specific hull attachments
  if (isPlayer) {
    // Gold commander side armor bars + rear whip antenna
    for (const side of [-1, 1]) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.16, 1.35), trimMat);
      bar.position.set(side * (hullWidth * 0.5 + 0.02), 0.74, 0);
      trackHullGroup.add(bar);
    }
    const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.025, 1.15, 6), barrelMat);
    antenna.position.set(-0.52, 1.48, 0.74);
    antenna.rotation.x = 0.14;
    trackHullGroup.add(antenna);
  } else if (enemyType === 'MINELAYER') {
    // Prominent rear circular mine rack (+Z) with stacked disc mines
    const rackBase = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.48, 0.14, 12), barrelMat);
    rackBase.position.set(0, 0.84, hullLength * 0.44);
    trackHullGroup.add(rackBase);

    const mineMat = new THREE.MeshStandardMaterial({
      color: '#525a64',
      metalness: 0.72,
      roughness: 0.32,
    });
    const dotMat = new THREE.MeshStandardMaterial({
      color: '#ff3b30',
      emissive: '#ff2211',
      emissiveIntensity: 0.9,
    });
    fadeMaterials.push(mineMat, dotMat);

    for (let m = 0; m < 3; m++) {
      const mine = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.36, 0.11, 12), mineMat);
      mine.position.set(0, 0.96 + m * 0.12, hullLength * 0.44);
      trackHullGroup.add(mine);
    }
    const redLed = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.06, 8), dotMat);
    redLed.position.set(0, 1.3, hullLength * 0.44);
    trackHullGroup.add(redLed);
  } else if (enemyType === 'FLAME') {
    // Twin bright safety-orange fuel canisters strapped across rear deck
    const fuelMat = new THREE.MeshStandardMaterial({
      color: '#ff6a1a',
      emissive: '#7a2500',
      emissiveIntensity: 0.25,
      roughness: 0.36,
      metalness: 0.25,
    });
    fadeMaterials.push(fuelMat);
    for (const side of [-0.34, 0.34]) {
      const tankCan = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.86, 12), fuelMat);
      tankCan.rotation.x = Math.PI / 2;
      tankCan.position.set(side, 0.98, hullLength * 0.32);
      trackHullGroup.add(tankCan);

      const strap = new THREE.Mesh(new THREE.CylinderGeometry(0.215, 0.215, 0.1, 12), barrelMat);
      strap.rotation.x = Math.PI / 2;
      strap.position.set(side, 0.98, hullLength * 0.32);
      trackHullGroup.add(strap);
    }
  } else if (enemyType === 'DEMOLITION') {
    // Heavy front angled dozer ram plate
    const ram = new THREE.Mesh(new THREE.BoxGeometry(hullWidth + 0.48, 0.42, 0.18), trimMat);
    ram.position.set(0, 0.36, -hullLength * 0.5 - 0.22);
    ram.rotation.x = -0.25;
    trackHullGroup.add(ram);
  }

  hullGroup.add(trackHullGroup);
  firstPersonHideNodes.push(trackHullGroup, equipGroup);

  // Turret body (centered at y ~ 1.24, barrel pivot at TANK_TURRET_Y = 1.32)
  const turretCapGroup = new THREE.Group();
  const turretW =
    enemyType === 'DEMOLITION'
      ? 1.26
      : enemyType === 'ASSAULT'
        ? 1.18
        : enemyType === 'RAPID'
          ? 0.86
          : 1.02;
  const turretH = enemyType === 'RAPID' ? 0.4 : enemyType === 'DEMOLITION' ? 0.56 : 0.48;
  const turretL =
    enemyType === 'ARMOR_PIERCING' ? 1.32 : enemyType === 'RAPID' ? 1.02 : 1.14;

  const turretRing = new THREE.Mesh(
    new THREE.CylinderGeometry(turretW * 0.48, turretW * 0.52, 0.14, 14),
    barrelMat,
  );
  turretRing.position.set(0, 1.0, 0);
  turretCapGroup.add(turretRing);

  const turretCore = new THREE.Mesh(
    new THREE.BoxGeometry(turretW, turretH, turretL),
    primaryMat,
  );
  turretCore.position.set(0, 1.06 + turretH * 0.5, 0.04);
  turretCapGroup.add(turretCore);

  // Commander cupola hatch on turret roof
  const hatch = new THREE.Mesh(
    new THREE.CylinderGeometry(0.24, 0.27, 0.14, 10),
    trimMat,
  );
  hatch.position.set(0.18, 1.06 + turretH + 0.06, 0.16);
  turretCapGroup.add(hatch);

  if (enemyType === 'ASSAULT') {
    // Side ammo drum pods on assault turret cheeks
    for (const side of [-1, 1]) {
      const pod = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.28, 0.62), trimMat);
      pod.position.set(side * (turretW * 0.5 + 0.1), 1.3, 0.06);
      turretCapGroup.add(pod);
    }
  }

  turretGroup.add(turretCapGroup);
  firstPersonHideNodes.push(turretCapGroup);

  // Barrel assembly anchored at exact simulation height TANK_TURRET_Y (1.32m)
  barrelGroup.position.set(0, TANK_TURRET_Y, -turretL * 0.42);

  // Mantlet block
  const mantlet = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.28, 0.28), trimMat);
  barrelSlideGroup.add(mantlet);

  let muzzleZ = -(TANK_MUZZLE_OFFSET - turretL * 0.42);

  if (enemyType === 'ASSAULT') {
    // Twin side-by-side machine gun barrels
    const len = 1.05;
    muzzleZ = -len - 0.08;
    for (const side of [-0.15, 0.15]) {
      const mg = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, len, 10), barrelMat);
      mg.rotation.x = Math.PI / 2;
      mg.position.set(side, 0, -len * 0.5);
      barrelSlideGroup.add(mg);

      const jacket = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.34, 8), trimMat);
      jacket.rotation.x = Math.PI / 2;
      jacket.position.set(side, 0, -0.35);
      barrelSlideGroup.add(jacket);
    }
  } else if (enemyType === 'DEMOLITION') {
    // Stubby thick large-caliber mortar barrel
    const len = 0.88;
    muzzleZ = -len - 0.1;
    const mortar = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, len, 12), barrelMat);
    mortar.rotation.x = Math.PI / 2;
    mortar.position.set(0, 0, -len * 0.5);
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.2, 12), trimMat);
    collar.rotation.x = Math.PI / 2;
    collar.position.set(0, 0, -len + 0.08);
    barrelSlideGroup.add(mortar, collar);
  } else if (enemyType === 'FLAME') {
    // Wide-nozzle flamethrower projector with perforated heat shroud
    const len = 1.02;
    muzzleZ = -len - 0.08;
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.11, len, 10), barrelMat);
    tube.rotation.x = Math.PI / 2;
    tube.position.set(0, 0, -len * 0.5);
    const shroud = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.45, 10), trimMat);
    shroud.rotation.x = Math.PI / 2;
    shroud.position.set(0, 0, -0.62);
    const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.1, 0.18, 10), barrelMat);
    nozzle.rotation.x = Math.PI / 2;
    nozzle.position.set(0, 0, -len);
    barrelSlideGroup.add(tube, shroud, nozzle);
  } else if (enemyType === 'ARMOR_PIERCING') {
    // Heavy dual-rail long cannon with glowing cyan guide rails
    const len = 1.56;
    muzzleZ = -len - 0.08;
    const mainCannon = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.095, len, 12), barrelMat);
    mainCannon.rotation.x = Math.PI / 2;
    mainCannon.position.set(0, 0, -len * 0.5);
    barrelSlideGroup.add(mainCannon);

    const railGlowMat = new THREE.MeshStandardMaterial({
      color: '#78f0ff',
      emissive: '#22c8ff',
      emissiveIntensity: 0.9,
      roughness: 0.2,
    });
    fadeMaterials.push(railGlowMat);

    for (const side of [-0.14, 0.14]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.09, len * 0.88), barrelMat);
      rail.position.set(side, 0, -len * 0.48);
      const glow = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.04, len * 0.8), railGlowMat);
      glow.position.set(side * 0.72, 0.03, -len * 0.48);
      barrelSlideGroup.add(rail, glow);
    }
  } else {
    // Standard / Rapid / Minelayer / Player classic main cannon with fume extractor & muzzle brake
    const len = enemyType === 'RAPID' ? 1.28 : isPlayer ? 1.24 : 1.15;
    muzzleZ = -len - 0.08;
    const radius = enemyType === 'RAPID' ? 0.065 : 0.085;

    const mainBarrel = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 0.88, radius * 1.12, len, 12),
      barrelMat,
    );
    mainBarrel.rotation.x = Math.PI / 2;
    mainBarrel.position.set(0, 0, -len * 0.5);

    const fumeExtractor = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 1.38, radius * 1.38, 0.26, 12),
      trimMat,
    );
    fumeExtractor.rotation.x = Math.PI / 2;
    fumeExtractor.position.set(0, 0, -len * 0.52);

    const muzzleBrake = new THREE.Mesh(
      new THREE.BoxGeometry(radius * 2.6, radius * 2.1, 0.2),
      barrelMat,
    );
    muzzleBrake.position.set(0, 0, -len + 0.04);

    barrelSlideGroup.add(mainBarrel, fumeExtractor, muzzleBrake);
  }

  // Muzzle flash star-burst (hidden unless firing)
  const muzzleFlash = new THREE.Group();
  muzzleFlash.position.set(0, 0, muzzleZ);
  const flashCoreMat = new THREE.MeshBasicMaterial({
    color: '#fff9c4',
    transparent: true,
    opacity: 0.95,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const flashOuterMat = new THREE.MeshBasicMaterial({
    color: '#ff9e22',
    transparent: true,
    opacity: 0.85,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const flashCone = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.95, 7), flashOuterMat);
  flashCone.rotation.x = -Math.PI / 2;
  flashCone.position.z = -0.45;
  const flashSphere = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 8), flashCoreMat);
  muzzleFlash.add(flashCone, flashSphere);
  muzzleFlash.visible = false;
  barrelSlideGroup.add(muzzleFlash);

  setShadow(root, true, true);
  // Muzzle flash should not cast shadows
  setShadow(muzzleFlash, false, false);

  // HELMET / Invulnerability Dome: shimmering cyan-gold geodesic energy shield bubble
  const invulnDomeGroup = new THREE.Group();
  invulnDomeGroup.position.set(0, 0.88, 0);
  const invulnWireMat = new THREE.MeshBasicMaterial({
    color: '#5ef2ff',
    wireframe: true,
    transparent: true,
    opacity: 0.58,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const invulnGlowMat = new THREE.MeshBasicMaterial({
    color: '#ffd966',
    transparent: true,
    opacity: 0.16,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const invulnWireMesh = new THREE.Mesh(
    new THREE.SphereGeometry(1.56, 12, 8),
    invulnWireMat,
  );
  const invulnGlowMesh = new THREE.Mesh(
    new THREE.SphereGeometry(1.5, 16, 12),
    invulnGlowMat,
  );
  invulnDomeGroup.add(invulnGlowMesh, invulnWireMesh);
  invulnDomeGroup.visible = false;
  root.add(invulnDomeGroup);

  // SPIDER_WEB Freeze Cage: glowing white-silver 3D spider-web wireframe cage
  const webCageGroup = new THREE.Group();
  webCageGroup.position.set(0, 0.85, 0);
  const webCageMat = new THREE.MeshBasicMaterial({
    color: '#edf8ff',
    wireframe: true,
    transparent: true,
    opacity: 0.82,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const webRingMat = new THREE.MeshBasicMaterial({
    color: '#dbeeff',
    transparent: true,
    opacity: 0.72,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const webShell = new THREE.Mesh(
    new THREE.IcosahedronGeometry(1.48, 1),
    webCageMat,
  );
  webCageGroup.add(webShell);

  const ringAngles: Array<[number, number, number]> = [
    [Math.PI / 2, 0, 0],
    [Math.PI / 3, Math.PI / 5, 0.25],
    [-Math.PI / 3, -Math.PI / 5, -0.25],
  ];
  for (const [rx, ry, rz] of ringAngles) {
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(1.38, 0.028, 5, 10),
      webRingMat,
    );
    ring.rotation.set(rx, ry, rz);
    webCageGroup.add(ring);
  }
  webCageGroup.visible = false;
  root.add(webCageGroup);

  // Floating shield bar (visible for enemies with shield > 0)
  const shieldBarGroup = new THREE.Group();
  shieldBarGroup.position.set(0, 2.25, 0);
  const bgMat = new THREE.MeshBasicMaterial({
    color: '#1b222c',
    transparent: true,
    opacity: 0.78,
    side: THREE.DoubleSide,
  });
  const fillMat = new THREE.MeshBasicMaterial({
    color: '#4de1ff',
    side: THREE.DoubleSide,
  });
  const bgMesh = new THREE.Mesh(new THREE.PlaneGeometry(1.36, 0.16), bgMat);
  const shieldBarFill = new THREE.Mesh(new THREE.PlaneGeometry(1.28, 0.1), fillMat);
  shieldBarFill.position.z = 0.01;
  shieldBarGroup.add(bgMesh, shieldBarFill);
  shieldBarGroup.visible = false;
  root.add(shieldBarGroup);

  const rainbowMaterials: THREE.MeshStandardMaterial[] = [];
  if (tank.equipment) {
    equipGroup.add(buildEquipmentGroup(tank.equipment, rainbowMaterials));
  }

  return {
    root,
    hullGroup,
    turretGroup,
    barrelGroup,
    barrelSlideGroup,
    muzzleFlash,
    equipGroup,
    invulnDomeGroup,
    invulnWireMat,
    invulnGlowMat,
    webCageGroup,
    webCageMat,
    shieldBarGroup,
    shieldBarFill,
    trackWheels,
    paintMaterials,
    trackMaterials,
    fadeMaterials,
    rainbowMaterials,
    firstPersonHideNodes,
    currentEquipment: tank.equipment,
    isPlayer,
    enemyType,
    colorVariant: tank.colorVariant,
    muzzleFlashTimer: 0,
    wheelPhase: 0,
    airTiltX: 0,
    airTiltZ: 0,
    basePrimaryHex: new THREE.Color(palette.primary).getHex(),
    camoFaded: false,
    slowedTinted: false,
  };
}

function disposeGroupMeshes(group: THREE.Object3D): void {
  const geoms = new Set<THREE.BufferGeometry>();
  const mats = new Set<THREE.Material>();
  group.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      geoms.add(obj.geometry);
      if (Array.isArray(obj.material)) {
        obj.material.forEach((m) => mats.add(m));
      } else {
        mats.add(obj.material);
      }
    }
  });
  geoms.forEach((g) => g.dispose());
  mats.forEach((m) => m.dispose());
}

export function triggerTankMuzzleFlash(rig: TankRig3D): void {
  rig.muzzleFlashTimer = 0.075;
  rig.muzzleFlash.visible = true;
  rig.muzzleFlash.rotation.z = Math.random() * Math.PI * 2;
  const s = 0.88 + Math.random() * 0.34;
  rig.muzzleFlash.scale.set(s, s, s);
}

export function setTankFirstPersonHidden(rig: TankRig3D, hideHull: boolean): void {
  for (const node of rig.firstPersonHideNodes) {
    node.visible = !hideHull;
  }
  if (hideHull) {
    rig.invulnDomeGroup.visible = false;
    rig.webCageGroup.visible = false;
  }
}

const tmpRainbowColor = new THREE.Color();
const tmpDomeCyan = new THREE.Color(0x4deeff);
const tmpDomeGold = new THREE.Color(0xffd84d);
const tmpCharredAmber = new THREE.Color(0x5c3614);
const tmpBaseColor = new THREE.Color();

export function syncTankRig(
  rig: TankRig3D,
  tank: TankSnapshot3D,
  dt: number,
  timeSec: number,
  cameraQuat: THREE.Quaternion,
): void {
  rig.root.visible = tank.alive;
  if (!tank.alive) return;

  // Position & orientation
  rig.root.position.set(tank.x, tank.y, tank.z);
  rig.hullGroup.rotation.y = tank.hullYaw;
  rig.turretGroup.rotation.y = normalizeAngle(tank.turretYaw - tank.hullYaw);
  rig.barrelGroup.rotation.x = tank.barrelPitch;

  // Barrel recoil kickback along local +Z
  rig.barrelSlideGroup.position.z = Math.max(0, tank.recoil) * 0.3;

  // Track wheel rotation, suspension bob & parabolic mine-launch air tumble
  const speed = Math.hypot(tank.vx, tank.vz);
  const inAirLaunch = tank.launching && tank.y > 0.2;

  if (inAirLaunch) {
    const altFactor = Math.min(1, tank.y / 3.2);
    const targetTiltX = Math.sin(timeSec * 8.5) * 0.34 * altFactor + 0.14 * altFactor;
    const targetTiltZ = Math.cos(timeSec * 7.2) * 0.28 * altFactor;
    const blend = 1 - Math.exp(-10 * dt);
    rig.airTiltX += (targetTiltX - rig.airTiltX) * blend;
    rig.airTiltZ += (targetTiltZ - rig.airTiltZ) * blend;
    rig.hullGroup.position.y = 0;
    rig.hullGroup.rotation.x = rig.airTiltX;
    rig.hullGroup.rotation.z = rig.airTiltZ;
  } else {
    const levelBlend = Math.max(0, 1 - dt * 12);
    rig.airTiltX *= levelBlend;
    rig.airTiltZ *= levelBlend;

    if (tank.moving || speed > 0.2) {
      rig.wheelPhase += dt * Math.max(4, speed * 2.2);
      rig.hullGroup.position.y = Math.abs(Math.sin(rig.wheelPhase)) * 0.028;
      rig.hullGroup.rotation.x = rig.airTiltX + Math.sin(rig.wheelPhase * 0.5) * 0.012;
      for (const wheel of rig.trackWheels) {
        wheel.rotation.x = -rig.wheelPhase;
      }
    } else {
      rig.hullGroup.position.y *= Math.max(0, 1 - dt * 10);
      rig.hullGroup.rotation.x = rig.airTiltX;
    }
    rig.hullGroup.rotation.z = rig.airTiltZ;
  }

  // Dynamic equipment rebuild if equipment changed
  if (tank.equipment !== rig.currentEquipment) {
    while (rig.equipGroup.children.length > 0) {
      const child = rig.equipGroup.children[0];
      rig.equipGroup.remove(child);
      disposeGroupMeshes(child);
    }
    rig.currentEquipment = tank.equipment;
    if (tank.equipment) {
      rig.equipGroup.add(buildEquipmentGroup(tank.equipment, rig.rainbowMaterials));
    } else {
      rig.rainbowMaterials.length = 0;
    }
  }

  // Animate RAINBOW_FRAME cycling prism colors
  if (rig.rainbowMaterials.length > 0) {
    for (let i = 0; i < rig.rainbowMaterials.length; i++) {
      const hue = (timeSec * 0.45 + i / rig.rainbowMaterials.length) % 1;
      tmpRainbowColor.setHSL(hue, 0.95, 0.58);
      rig.rainbowMaterials[i].color.copy(tmpRainbowColor);
      rig.rainbowMaterials[i].emissive.copy(tmpRainbowColor);
    }
  }

  // Camouflage translucent hull fade when inside a forest
  const shouldCamoFade = tank.equipment === 'CAMOUFLAGE' && tank.inForest;
  if (shouldCamoFade !== rig.camoFaded) {
    rig.camoFaded = shouldCamoFade;
    for (const mat of rig.fadeMaterials) {
      mat.transparent = shouldCamoFade;
      mat.opacity = shouldCamoFade ? 0.42 : 1.0;
      mat.needsUpdate = true;
    }
  }

  // Slowed chassis damage: subtle charred dark-amber tint on tracks & hull
  const isSlowed = tank.slowedTimer > 0;
  if (isSlowed !== rig.slowedTinted) {
    rig.slowedTinted = isSlowed;
    tmpBaseColor.setHex(rig.basePrimaryHex);
    for (const mat of rig.paintMaterials) {
      if (isSlowed) {
        mat.color.copy(tmpBaseColor).lerp(tmpCharredAmber, 0.36);
      } else {
        mat.color.copy(tmpBaseColor);
      }
    }
    for (let i = 0; i < rig.trackMaterials.length; i++) {
      const tMat = rig.trackMaterials[i];
      if (isSlowed) {
        tMat.color.setHex(i === 0 ? 0x3f2915 : 0x5c3c1e);
        tMat.emissive.setHex(0x4a2208);
        tMat.emissiveIntensity = 0.55;
      } else {
        tMat.color.setHex(i === 0 ? 0x2a2d33 : 0x454b54);
        tMat.emissive.setHex(0x000000);
        tMat.emissiveIntensity = 0;
      }
    }
  }

  // HELMET / Invulnerability Dome shimmer
  const showInvuln = tank.invulnerableTimer > 0;
  rig.invulnDomeGroup.visible = showInvuln;
  if (showInvuln) {
    rig.invulnDomeGroup.rotation.y = timeSec * 1.1;
    rig.invulnDomeGroup.rotation.x = Math.sin(timeSec * 1.5) * 0.16;
    const shimmer = 0.5 + 0.5 * Math.sin(timeSec * 6.5);
    const expiryBlink =
      tank.invulnerableTimer < 2.0
        ? 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(timeSec * 22))
        : 1.0;
    rig.invulnWireMat.color.copy(tmpDomeCyan).lerp(tmpDomeGold, shimmer);
    rig.invulnGlowMat.color.copy(tmpDomeGold).lerp(tmpDomeCyan, shimmer);
    rig.invulnWireMat.opacity = (0.42 + shimmer * 0.28) * expiryBlink;
    rig.invulnGlowMat.opacity = (0.11 + shimmer * 0.1) * expiryBlink;
  }

  // SPIDER_WEB Freeze Cage overlay
  const showWeb = tank.webbedTimer > 0;
  rig.webCageGroup.visible = showWeb;
  if (showWeb) {
    const pulse = 0.5 + 0.5 * Math.sin(timeSec * 5.2);
    rig.webCageGroup.rotation.y = Math.sin(timeSec * 0.7) * 0.12;
    const webFade =
      tank.webbedTimer < 1.5
        ? 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(timeSec * 18))
        : 1.0;
    rig.webCageMat.opacity = (0.68 + pulse * 0.24) * webFade;
  }

  // Paint emissive highlights: invulnerability / spider-web frost / elite / charred damage
  for (const mat of rig.paintMaterials) {
    if (tank.invulnerableTimer > 0) {
      const pulse = 0.5 + 0.5 * Math.sin(timeSec * 16);
      mat.emissive.setRGB(0.32 * pulse, 0.52 * pulse, 0.48 * pulse);
      mat.emissiveIntensity = 0.78;
    } else if (tank.webbedTimer > 0) {
      const pulse = 0.5 + 0.5 * Math.sin(timeSec * 6);
      mat.emissive.setRGB(0.45 + 0.15 * pulse, 0.55 + 0.15 * pulse, 0.65 + 0.15 * pulse);
      mat.emissiveIntensity = 0.55;
    } else if (tank.isElite) {
      const pulse = 0.5 + 0.5 * Math.sin(timeSec * 10);
      mat.emissive.setRGB(0.85 * pulse, 0.08 * pulse, 0.06 * pulse);
      mat.emissiveIntensity = 0.85;
    } else if (isSlowed) {
      const smolder = 0.5 + 0.5 * Math.sin(timeSec * 7.5);
      mat.emissive.setRGB(0.32 + 0.12 * smolder, 0.14 + 0.05 * smolder, 0.03);
      mat.emissiveIntensity = 0.42;
    } else {
      mat.emissive.setHex(0x000000);
      mat.emissiveIntensity = 0;
    }
  }

  // Muzzle flash timer decay
  if (rig.muzzleFlashTimer > 0) {
    rig.muzzleFlashTimer -= dt;
    if (rig.muzzleFlashTimer <= 0) {
      rig.muzzleFlashTimer = 0;
      rig.muzzleFlash.visible = false;
    } else {
      const t = rig.muzzleFlashTimer / 0.075;
      rig.muzzleFlash.scale.setScalar(0.65 + t * 0.55);
    }
  }

  // Floating enemy shield bar billboard
  const showShieldBar = !rig.isPlayer && tank.maxShield > 0 && tank.shield > 0;
  rig.shieldBarGroup.visible = showShieldBar;
  if (showShieldBar) {
    rig.shieldBarGroup.quaternion.copy(cameraQuat);
    const ratio = Math.max(0.05, Math.min(1, tank.shield / Math.max(1, tank.maxShield)));
    rig.shieldBarFill.scale.x = ratio;
    rig.shieldBarFill.position.x = -(1 - ratio) * 0.64;
    const fillMat = rig.shieldBarFill.material as THREE.MeshBasicMaterial;
    if (tank.isElite) {
      fillMat.color.set('#ff5252');
    } else if (ratio > 0.5) {
      fillMat.color.set('#4de1ff');
    } else {
      fillMat.color.set('#ffbe3b');
    }
  }
}

export function disposeTankRig(rig: TankRig3D): void {
  disposeGroupMeshes(rig.root);
}
