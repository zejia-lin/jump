import * as THREE from 'three';
import { TANK_TURRET_Y, yawToForward, yawToRight } from '../sim/constants.ts';
import type { TankSnapshot3D } from '../sim/types.ts';

export interface CameraControlState {
  cameraYaw: number;
  cameraPitch: number;
  /** 0 = 3rd person chase, 1 = 1st person periscope */
  targetZoom: number;
  sniperZoom: boolean;
  raycastCamera: (
    ox: number,
    oy: number,
    oz: number,
    dx: number,
    dy: number,
    dz: number,
    maxDist: number,
  ) => number;
  actualBarrelAimPoint: { x: number; y: number; z: number };
}

export interface RenderFrameInfo {
  /** Projected screen pixel coords (0..width, 0..height) of actual barrel aim point */
  aimScreenX: number;
  aimScreenY: number;
  aimVisible: boolean;
  currentZoom: number;
}

const DEFAULT_FOV = 62;
const SNIPER_FOV = 34;
const CHASE_ARM_DIST = 7.4;
const CHASE_EXTRA_HEIGHT = 2.05;
const CHASE_SHOULDER_OFFSET = 0.68;

export class CameraRig {
  readonly camera: THREE.PerspectiveCamera;

  private currentZoom = 0;
  private currentFov = DEFAULT_FOV;
  private smoothedArmDist = CHASE_ARM_DIST;
  private recoilKick = 0;
  private shakeTimer = 0;
  private shakeStrength = 0;
  private shakeClock = 0;

  // Last valid player position for smooth death/respawn spectator hold
  private anchorPos = new THREE.Vector3(40, 0, 60);
  private anchorInitialized = false;

  // Reusable scratch vectors
  private readonly pivot = new THREE.Vector3();
  private readonly lookDir = new THREE.Vector3();
  private readonly desiredChasePos = new THREE.Vector3();
  private readonly chasePos = new THREE.Vector3();
  private readonly chaseLookAt = new THREE.Vector3();
  private readonly fpPos = new THREE.Vector3();
  private readonly fpLookAt = new THREE.Vector3();
  private readonly rayDir = new THREE.Vector3();
  private readonly finalPos = new THREE.Vector3();
  private readonly finalLookAt = new THREE.Vector3();
  private readonly aimProj = new THREE.Vector3();

  constructor(aspect: number) {
    this.camera = new THREE.PerspectiveCamera(DEFAULT_FOV, aspect, 0.18, 260);
    this.camera.rotation.order = 'YXZ';
  }

  get zoom(): number {
    return this.currentZoom;
  }

  get shouldHidePlayerHull(): boolean {
    return this.currentZoom > 0.85;
  }

  setAspect(width: number, height: number): void {
    this.camera.aspect = Math.max(0.1, width / Math.max(1, height));
    this.camera.updateProjectionMatrix();
  }

  triggerFireKick(strength = 1.0): void {
    this.recoilKick = Math.min(1.6, this.recoilKick + 0.85 * strength);
  }

  triggerShake(strength: number, duration = 0.28): void {
    if (strength > this.shakeStrength || this.shakeTimer <= 0) {
      this.shakeStrength = Math.min(0.6, strength);
      this.shakeTimer = Math.max(this.shakeTimer, duration);
    }
  }

  update(
    player: TankSnapshot3D,
    cam: CameraControlState,
    dt: number,
    viewportWidth: number,
    viewportHeight: number,
  ): RenderFrameInfo {
    const safeDt = Math.min(Math.max(dt, 0.0001), 0.1);
    this.shakeClock += safeDt;

    // Smoothly track anchor position (holds last alive spot during respawn)
    if (player.alive || !this.anchorInitialized) {
      this.anchorPos.set(player.x, player.y, player.z);
      this.anchorInitialized = true;
    }

    // Smoothly interpolate zoom (0 = 3rd-person chase, 1 = 1st-person periscope)
    const targetZoom = Math.max(0, Math.min(1, cam.targetZoom));
    const zoomAlpha = 1 - Math.exp(-10.5 * safeDt);
    this.currentZoom += (targetZoom - this.currentZoom) * zoomAlpha;
    if (Math.abs(targetZoom - this.currentZoom) < 0.002) {
      this.currentZoom = targetZoom;
    }

    // Smoothly interpolate FOV for sniper zoom (Shift)
    const targetFov = cam.sniperZoom ? SNIPER_FOV : DEFAULT_FOV;
    const fovAlpha = 1 - Math.exp(-12 * safeDt);
    this.currentFov += (targetFov - this.currentFov) * fovAlpha;
    if (Math.abs(this.camera.fov - this.currentFov) > 0.02) {
      this.camera.fov = this.currentFov;
      this.camera.updateProjectionMatrix();
    }

    // Decay fire recoil kick & explosion shake
    this.recoilKick *= Math.exp(-18 * safeDt);
    if (this.recoilKick < 0.001) this.recoilKick = 0;

    let shakeX = 0;
    let shakeY = 0;
    if (this.shakeTimer > 0) {
      this.shakeTimer = Math.max(0, this.shakeTimer - safeDt);
      const decay = this.shakeTimer > 0 ? this.shakeStrength : 0;
      shakeX = Math.sin(this.shakeClock * 58) * decay * 0.32;
      shakeY = Math.cos(this.shakeClock * 73) * decay * 0.26;
      this.shakeStrength *= Math.exp(-9 * safeDt);
    }

    const yaw = cam.cameraYaw;
    const pitch = Math.max(
      -0.65,
      Math.min(0.65, cam.cameraPitch + this.recoilKick * 0.014),
    );

    const cosP = Math.cos(pitch);
    const sinP = Math.sin(pitch);
    const fwdH = yawToForward(yaw);
    const rightH = yawToRight(yaw);

    // 3D look direction matching Three.js Y-up right-handed convention (yaw=0 -> -Z)
    this.lookDir.set(fwdH.x * cosP, sinP, fwdH.z * cosP).normalize();

    // Pivot sits just above the player's turret mantlet
    const deadLift = player.alive ? 0 : 1.4;
    this.pivot.set(
      this.anchorPos.x,
      this.anchorPos.y + TANK_TURRET_Y + 0.56 + deadLift,
      this.anchorPos.z,
    );

    // 1. 3rd-Person Over-the-Shoulder Chase Pose with Spring-Arm Anti-Clip
    const extraArm = player.alive ? 0 : 2.2;
    const recoilBack = this.recoilKick * 0.08;
    const shoulder = CHASE_SHOULDER_OFFSET * (1 - this.currentZoom * 0.85);
    const armTarget = CHASE_ARM_DIST + extraArm + recoilBack;

    this.desiredChasePos.set(
      this.pivot.x - this.lookDir.x * armTarget + rightH.x * shoulder,
      Math.max(
        1.05,
        this.pivot.y - this.lookDir.y * armTarget + CHASE_EXTRA_HEIGHT + deadLift * 0.5,
      ),
      this.pivot.z - this.lookDir.z * armTarget + rightH.z * shoulder,
    );

    this.rayDir.subVectors(this.desiredChasePos, this.pivot);
    const desiredDist = this.rayDir.length();
    if (desiredDist > 1e-4) {
      this.rayDir.multiplyScalar(1 / desiredDist);
      const hitDist = cam.raycastCamera(
        this.pivot.x,
        this.pivot.y,
        this.pivot.z,
        this.rayDir.x,
        this.rayDir.y,
        this.rayDir.z,
        desiredDist,
      );
      const safeDist = Math.max(0.45, Math.min(desiredDist, hitDist - 0.38));

      // Fast pull-in on wall contact, smooth ease-out when clear
      const armRate = safeDist < this.smoothedArmDist ? 26 : 8.5;
      const armAlpha = 1 - Math.exp(-armRate * safeDt);
      this.smoothedArmDist += (safeDist - this.smoothedArmDist) * armAlpha;
      this.chasePos.copy(this.pivot).addScaledVector(this.rayDir, this.smoothedArmDist);
    } else {
      this.chasePos.copy(this.pivot);
    }

    this.chaseLookAt.copy(this.pivot).addScaledVector(this.lookDir, 42);

    // 2. 1st-Person Gunner Periscope Pose (perched cleanly above the mantlet looking downrange)
    const fpEyeY = this.anchorPos.y + TANK_TURRET_Y + 0.44;
    this.fpPos.set(
      this.anchorPos.x + fwdH.x * (0.24 - this.recoilKick * 0.04),
      fpEyeY,
      this.anchorPos.z + fwdH.z * (0.24 - this.recoilKick * 0.04),
    );
    this.fpLookAt.copy(this.fpPos).addScaledVector(this.lookDir, 42);

    // 3. Smoothstep blend between 3rd-person Chase (0) and 1st-person Periscope (1)
    const blend = this.currentZoom * this.currentZoom * (3 - 2 * this.currentZoom);
    this.finalPos.lerpVectors(this.chasePos, this.fpPos, blend);
    this.finalLookAt.lerpVectors(this.chaseLookAt, this.fpLookAt, blend);

    // Apply micro camera shake perpendicular to view
    this.finalPos.x += rightH.x * shakeX;
    this.finalPos.y += shakeY;
    this.finalPos.z += rightH.z * shakeX;

    this.camera.position.copy(this.finalPos);
    this.camera.lookAt(this.finalLookAt);
    this.camera.updateMatrixWorld();

    // Project actual barrel aim point into screen pixel coordinates
    this.aimProj.set(
      cam.actualBarrelAimPoint.x,
      cam.actualBarrelAimPoint.y,
      cam.actualBarrelAimPoint.z,
    );
    this.aimProj.project(this.camera);

    const aimVisible = this.aimProj.z >= -1 && this.aimProj.z <= 1;
    const aimScreenX = (this.aimProj.x * 0.5 + 0.5) * viewportWidth;
    const aimScreenY = (-this.aimProj.y * 0.5 + 0.5) * viewportHeight;

    return {
      aimScreenX,
      aimScreenY,
      aimVisible,
      currentZoom: this.currentZoom,
    };
  }
}
