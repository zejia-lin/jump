import * as THREE from 'three';
import type { FireZoneSnapshot3D } from '../sim/types.ts';

interface FlashLightSlot {
  light: THREE.PointLight;
  age: number;
  duration: number;
  baseIntensity: number;
}

const SHADOW_HALF_EXTENT = 28;
const SHADOW_MAP_SIZE = 2048;
const SHADOW_TEXEL_SIZE = (SHADOW_HALF_EXTENT * 2) / SHADOW_MAP_SIZE;

const FLASH_LIGHT_COUNT = 4;
const FIRE_LIGHT_COUNT = 2;

export class SceneManager {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene: THREE.Scene;
  readonly sunLight: THREE.DirectionalLight;
  readonly hemiLight: THREE.HemisphereLight;
  readonly fillLight: THREE.DirectionalLight;

  private readonly container: HTMLElement;
  private readonly skyDome: THREE.Mesh;
  private readonly sunOffset = new THREE.Vector3(24, 46, 22);
  private readonly sunDir = new THREE.Vector3();
  private readonly sunRight = new THREE.Vector3();
  private readonly sunUp = new THREE.Vector3();
  private readonly smoothedFocus = new THREE.Vector3(48, 0, 31.5);
  private focusInitialized = false;

  private readonly flashSlots: FlashLightSlot[] = [];
  private readonly fireLights: THREE.PointLight[] = [];
  private fireFlickerClock = 0;

  constructor(container: HTMLElement) {
    this.container = container;

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));

    const canvas = this.renderer.domElement;
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.style.display = 'block';
    this.container.appendChild(canvas);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#a8d4f0');
    this.scene.fog = new THREE.Fog('#c8e2f2', 42, 118);

    // Lightweight sunlit sky dome gradient (horizon #d6ebf7 -> zenith #6cb6eb)
    this.skyDome = this.createSkyDome();
    this.scene.add(this.skyDome);

    // Bright daylight hemisphere + directional sun lighting
    this.hemiLight = new THREE.HemisphereLight(0xdff2ff, 0x8a7d65, 0.85);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff5e0, 1.45);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(SHADOW_MAP_SIZE, SHADOW_MAP_SIZE);
    this.sunLight.shadow.camera.left = -SHADOW_HALF_EXTENT;
    this.sunLight.shadow.camera.right = SHADOW_HALF_EXTENT;
    this.sunLight.shadow.camera.top = SHADOW_HALF_EXTENT;
    this.sunLight.shadow.camera.bottom = -SHADOW_HALF_EXTENT;
    this.sunLight.shadow.camera.near = 4;
    this.sunLight.shadow.camera.far = 125;
    this.sunLight.shadow.bias = -0.0004;
    this.sunLight.shadow.normalBias = 0.025;

    this.sunLight.position.copy(this.smoothedFocus).add(this.sunOffset);
    this.sunLight.target.position.copy(this.smoothedFocus);
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    // Precompute light-space basis vectors for texel-snapped shadow tracking
    this.sunDir.copy(this.sunOffset).normalize();
    this.sunRight.crossVectors(new THREE.Vector3(0, 1, 0), this.sunDir).normalize();
    this.sunUp.crossVectors(this.sunDir, this.sunRight).normalize();

    // Subtle cool sky rim fill from opposite azimuth to keep shadows bright & readable
    this.fillLight = new THREE.DirectionalLight(0xc2e2ff, 0.28);
    this.fillLight.position.set(-30, 22, -26);
    this.scene.add(this.fillLight);

    // Pooled 6 dynamic PointLights: 4 transient flash/explosion lights + 2 fire zone lights
    for (let i = 0; i < FLASH_LIGHT_COUNT; i++) {
      const light = new THREE.PointLight(0xffb85c, 0, 14, 2);
      light.castShadow = false;
      this.scene.add(light);
      this.flashSlots.push({
        light,
        age: 1,
        duration: 1,
        baseIntensity: 0,
      });
    }

    for (let i = 0; i < FIRE_LIGHT_COUNT; i++) {
      const light = new THREE.PointLight(0xff6b22, 0, 12, 2);
      light.castShadow = false;
      this.scene.add(light);
      this.fireLights.push(light);
    }

    this.resize();
  }

  get maxAnisotropy(): number {
    return Math.min(16, this.renderer.capabilities.getMaxAnisotropy());
  }

  getViewportSize(): { width: number; height: number } {
    const width = Math.max(1, this.container.clientWidth || window.innerWidth);
    const height = Math.max(1, this.container.clientHeight || window.innerHeight);
    return { width, height };
  }

  resize(): { width: number; height: number } {
    const { width, height } = this.getViewportSize();
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(width, height, false);
    return { width, height };
  }

  /**
   * Smoothly tracks the player's (x, z) and snaps shadow camera coordinates
   * in light-space to shadow-map texel increments to eliminate shadow shimmer.
   */
  updateSunTarget(targetX: number, targetZ: number, dt: number): void {
    if (!this.focusInitialized) {
      this.smoothedFocus.set(targetX, 0, targetZ);
      this.focusInitialized = true;
    } else {
      const alpha = 1 - Math.exp(-8 * Math.min(dt, 0.1));
      this.smoothedFocus.x += (targetX - this.smoothedFocus.x) * alpha;
      this.smoothedFocus.z += (targetZ - this.smoothedFocus.z) * alpha;
    }

    const rCoord =
      Math.round(this.smoothedFocus.dot(this.sunRight) / SHADOW_TEXEL_SIZE) * SHADOW_TEXEL_SIZE;
    const uCoord =
      Math.round(this.smoothedFocus.dot(this.sunUp) / SHADOW_TEXEL_SIZE) * SHADOW_TEXEL_SIZE;
    const dCoord = this.smoothedFocus.dot(this.sunDir);

    const snappedX =
      this.sunRight.x * rCoord + this.sunUp.x * uCoord + this.sunDir.x * dCoord;
    const snappedY =
      this.sunRight.y * rCoord + this.sunUp.y * uCoord + this.sunDir.y * dCoord;
    const snappedZ =
      this.sunRight.z * rCoord + this.sunUp.z * uCoord + this.sunDir.z * dCoord;

    this.sunLight.target.position.set(snappedX, snappedY, snappedZ);
    this.sunLight.position.set(
      snappedX + this.sunOffset.x,
      snappedY + this.sunOffset.y,
      snappedZ + this.sunOffset.z,
    );
    this.sunLight.target.updateMatrixWorld();

    // Keep sky dome centered on the player so the horizon never clips
    this.skyDome.position.set(this.smoothedFocus.x, 0, this.smoothedFocus.z);
  }

  /**
   * Spawns a transient dynamic PointLight for muzzle flashes or explosions.
   */
  spawnFlashLight(
    x: number,
    y: number,
    z: number,
    colorHex: number,
    intensity: number,
    distance: number,
    duration: number,
  ): void {
    let chosen = this.flashSlots[0];
    let lowestRemaining = Infinity;

    for (const slot of this.flashSlots) {
      const rem = Math.max(0, 1 - slot.age / Math.max(0.001, slot.duration)) * slot.baseIntensity;
      if (rem < lowestRemaining) {
        lowestRemaining = rem;
        chosen = slot;
      }
    }

    chosen.light.color.setHex(colorHex);
    chosen.light.position.set(x, y, z);
    chosen.light.distance = distance;
    chosen.light.intensity = intensity;
    chosen.baseIntensity = intensity;
    chosen.duration = Math.max(0.04, duration);
    chosen.age = 0;
  }

  /**
   * Assigns the 2 fire PointLights to the nearest active burning zones to the player.
   */
  updateFireLights(
    fireZones: readonly FireZoneSnapshot3D[],
    refX: number,
    refZ: number,
    dt: number,
  ): void {
    this.fireFlickerClock += dt;

    if (fireZones.length === 0) {
      for (const light of this.fireLights) {
        light.intensity = 0;
      }
      return;
    }

    // Pick up to 2 nearest fire zones within 26m
    let bestIdx0 = -1;
    let bestDist0 = 26 * 26;
    let bestIdx1 = -1;
    let bestDist1 = 26 * 26;

    for (let i = 0; i < fireZones.length; i++) {
      const z = fireZones[i];
      const dx = z.x - refX;
      const dz = z.z - refZ;
      const d2 = dx * dx + dz * dz;
      if (d2 < bestDist0) {
        bestDist1 = bestDist0;
        bestIdx1 = bestIdx0;
        bestDist0 = d2;
        bestIdx0 = i;
      } else if (d2 < bestDist1) {
        bestDist1 = d2;
        bestIdx1 = i;
      }
    }

    const indices = [bestIdx0, bestIdx1];
    for (let i = 0; i < FIRE_LIGHT_COUNT; i++) {
      const light = this.fireLights[i];
      const idx = indices[i];
      if (idx < 0) {
        light.intensity = 0;
        continue;
      }
      const zone = fireZones[idx];
      const flicker =
        0.84 +
        0.16 * Math.sin(this.fireFlickerClock * 16 + i * 2.7) +
        0.08 * Math.cos(this.fireFlickerClock * 29 + i * 4.1);
      light.position.set(zone.x, 1.35, zone.z);
      light.intensity = Math.max(0.2, zone.intensity) * 5.5 * flicker;
    }
  }

  updateLights(dt: number): void {
    for (const slot of this.flashSlots) {
      if (slot.baseIntensity <= 0) continue;
      slot.age += dt;
      if (slot.age >= slot.duration) {
        slot.light.intensity = 0;
        slot.baseIntensity = 0;
      } else {
        const t = 1 - slot.age / slot.duration;
        slot.light.intensity = slot.baseIntensity * t * t;
      }
    }
  }

  private createSkyDome(): THREE.Mesh {
    const geom = new THREE.SphereGeometry(200, 24, 16);
    const pos = geom.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    const horizon = new THREE.Color('#d2e9f7');
    const midSky = new THREE.Color('#95cbf0');
    const zenith = new THREE.Color('#5ea8e5');
    const groundTint = new THREE.Color('#c8e2f2');
    const tmp = new THREE.Color();

    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i) / 200;
      if (y < 0) {
        tmp.copy(horizon).lerp(groundTint, Math.min(1, -y * 2));
      } else if (y < 0.35) {
        tmp.copy(horizon).lerp(midSky, y / 0.35);
      } else {
        tmp.copy(midSky).lerp(zenith, Math.min(1, (y - 0.35) / 0.65));
      }
      colors[i * 3] = tmp.r;
      colors[i * 3 + 1] = tmp.g;
      colors[i * 3 + 2] = tmp.b;
    }
    geom.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    const mat = new THREE.MeshBasicMaterial({
      vertexColors: true,
      side: THREE.BackSide,
      fog: false,
      depthWrite: false,
    });

    const mesh = new THREE.Mesh(geom, mat);
    mesh.renderOrder = -10;
    return mesh;
  }

  dispose(): void {
    this.skyDome.geometry.dispose();
    (this.skyDome.material as THREE.Material).dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
