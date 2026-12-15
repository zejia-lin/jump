import {
  PLAYER_PITCH_MAX,
  PLAYER_PITCH_MIN,
  normalizeAngle,
} from '../sim/constants.ts';
import type {
  DrivingMode3D,
  EquipmentType3D,
  GameStatus3D,
  PlayerIntent3D,
  SecondaryWeaponType3D,
} from '../sim/types.ts';

const SETTINGS_STORAGE_KEY = 'tank3d_settings_v1';
const DEFAULT_MOUSE_SENSITIVITY = 0.0022;
const MIN_MOUSE_SENSITIVITY = 0.0011; // 0.5x
const MAX_MOUSE_SENSITIVITY = 0.0055; // 2.5x

export interface InputSettings3D {
  mouseSensitivity: number;
  drivingMode: DrivingMode3D;
}

export interface Input3DCallbacks {
  getStatus: () => GameStatus3D;
  getLevelId: () => string;
  onPauseToggle: () => void;
  onPauseRequested: () => void;
  onPointerLockChange?: (locked: boolean) => void;
  onTestSecondaryWeapon?: (kind: SecondaryWeaponType3D) => void;
  onTestEquipment?: (eq: EquipmentType3D | null) => void;
  onMuteToggle?: () => void;
}

export interface InputCameraSnapshot {
  yaw: number;
  pitch: number;
  targetZoom: number;
  sniperZoom: boolean;
  pointerLocked: boolean;
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

/**
 * 3D Tank Input Manager (Combo 1 + Mode 2 Default):
 * - WASD (+ Arrow fallback): Camera-relative movement (Mode 2 default) or Tank steer (Mode 1)
 * - Pointer Lock mouse aim (+ graceful free-mouse fallback when unlocked)
 * - LMB: continuous primary cannon; RMB / Space: secondary weapon
 * - V: toggle 3rd-person chase (0) <-> 1st-person periscope (1)
 * - Mouse wheel: smooth 0.25 zoom steps between 0 and 1
 * - Shift: sniper zoom
 * - P / Esc (and pointerlock exit): clean pause toggle
 * - Keys 1-5 & 6-0/- on stage-00: instant test weapon (incl. MINE) & 3D equipment switcher
 */
export class Input3D {
  private readonly viewport: HTMLElement;
  private readonly callbacks: Input3DCallbacks;

  private readonly keysDown = new Set<string>();
  private mouseLeftDown = false;
  private mouseRightDown = false;

  private cameraYaw = 0;
  private cameraPitch = 0.03;
  private aimYaw = 0;
  private aimPitch = 0.03;
  private targetZoom = 0; // 0 = 3rd-person chase, 1 = 1st-person periscope
  private sniperZoom = false;

  private pointerLocked = false;
  private programmaticUnlock = false;
  private lastFreeMouseX: number | null = null;
  private lastFreeMouseY: number | null = null;

  private settings: InputSettings3D;

  private readonly boundKeyDown: (e: KeyboardEvent) => void;
  private readonly boundKeyUp: (e: KeyboardEvent) => void;
  private readonly boundMouseDown: (e: MouseEvent) => void;
  private readonly boundMouseUp: (e: MouseEvent) => void;
  private readonly boundMouseMove: (e: MouseEvent) => void;
  private readonly boundWheel: (e: WheelEvent) => void;
  private readonly boundContextMenu: (e: MouseEvent) => void;
  private readonly boundPointerLockChange: () => void;
  private readonly boundBlur: () => void;

  constructor(viewport: HTMLElement, callbacks: Input3DCallbacks) {
    this.viewport = viewport;
    this.callbacks = callbacks;
    this.settings = this.loadSettings();

    this.boundKeyDown = (e) => this.handleKeyDown(e);
    this.boundKeyUp = (e) => this.handleKeyUp(e);
    this.boundMouseDown = (e) => this.handleMouseDown(e);
    this.boundMouseUp = (e) => this.handleMouseUp(e);
    this.boundMouseMove = (e) => this.handleMouseMove(e);
    this.boundWheel = (e) => this.handleWheel(e);
    this.boundContextMenu = (e) => this.handleContextMenu(e);
    this.boundPointerLockChange = () => this.handlePointerLockChange();
    this.boundBlur = () => this.clearTransientInputs();

    window.addEventListener('keydown', this.boundKeyDown);
    window.addEventListener('keyup', this.boundKeyUp);
    this.viewport.addEventListener('mousedown', this.boundMouseDown);
    window.addEventListener('mouseup', this.boundMouseUp);
    window.addEventListener('mousemove', this.boundMouseMove);
    this.viewport.addEventListener('wheel', this.boundWheel, { passive: false });
    this.viewport.addEventListener('contextmenu', this.boundContextMenu);
    document.addEventListener('pointerlockchange', this.boundPointerLockChange);
    window.addEventListener('blur', this.boundBlur);
  }

  private loadSettings(): InputSettings3D {
    const defaults: InputSettings3D = {
      mouseSensitivity: DEFAULT_MOUSE_SENSITIVITY,
      drivingMode: 'CAMERA_RELATIVE',
    };
    try {
      const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
      if (!raw) return defaults;
      const parsed = JSON.parse(raw) as Partial<InputSettings3D>;
      const sens =
        typeof parsed.mouseSensitivity === 'number' &&
        Number.isFinite(parsed.mouseSensitivity)
          ? clamp(
              parsed.mouseSensitivity,
              MIN_MOUSE_SENSITIVITY,
              MAX_MOUSE_SENSITIVITY,
            )
          : defaults.mouseSensitivity;
      const drivingMode: DrivingMode3D =
        parsed.drivingMode === 'TANK_STEER'
          ? 'TANK_STEER'
          : 'CAMERA_RELATIVE';
      return { mouseSensitivity: sens, drivingMode };
    } catch {
      return defaults;
    }
  }

  private saveSettings(): void {
    try {
      localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(this.settings));
    } catch {
      // Ignore storage quota / private mode failures
    }
  }

  getSettings(): Readonly<InputSettings3D> {
    return this.settings;
  }

  getSensitivityMultiplier(): number {
    return this.settings.mouseSensitivity / DEFAULT_MOUSE_SENSITIVITY;
  }

  setSensitivityMultiplier(mult: number): void {
    const clampedMult = clamp(mult, 0.5, 2.5);
    this.settings = {
      ...this.settings,
      mouseSensitivity: DEFAULT_MOUSE_SENSITIVITY * clampedMult,
    };
    this.saveSettings();
  }

  setMouseSensitivity(value: number): void {
    this.settings = {
      ...this.settings,
      mouseSensitivity: clamp(
        value,
        MIN_MOUSE_SENSITIVITY,
        MAX_MOUSE_SENSITIVITY,
      ),
    };
    this.saveSettings();
  }

  setDrivingMode(mode: DrivingMode3D): void {
    this.settings = {
      ...this.settings,
      drivingMode: mode,
    };
    this.saveSettings();
  }

  toggleDrivingMode(): DrivingMode3D {
    const next: DrivingMode3D =
      this.settings.drivingMode === 'CAMERA_RELATIVE'
        ? 'TANK_STEER'
        : 'CAMERA_RELATIVE';
    this.setDrivingMode(next);
    return next;
  }

  resetAim(yaw = 0, pitch = 0.03): void {
    this.cameraYaw = normalizeAngle(yaw);
    this.aimYaw = this.cameraYaw;
    const clampedPitch = clamp(pitch, PLAYER_PITCH_MIN, PLAYER_PITCH_MAX);
    this.cameraPitch = clampedPitch;
    this.aimPitch = clampedPitch;
    this.lastFreeMouseX = null;
    this.lastFreeMouseY = null;
    this.clearTransientInputs();
  }

  clearTransientInputs(): void {
    this.keysDown.clear();
    this.mouseLeftDown = false;
    this.mouseRightDown = false;
    this.sniperZoom = false;
  }

  isPointerLocked(): boolean {
    return this.pointerLocked;
  }

  requestPointerLock(): void {
    if (this.callbacks.getStatus() !== 'PLAYING') return;
    if (document.pointerLockElement === this.viewport) return;
    if (typeof this.viewport.requestPointerLock === 'function') {
      try {
        const result = this.viewport.requestPointerLock() as unknown;
        if (result && typeof (result as Promise<void>).catch === 'function') {
          (result as Promise<void>).catch(() => {
            // Gracefully stay in free-mouse fallback mode
          });
        }
      } catch {
        // Gracefully stay in free-mouse fallback mode
      }
    }
  }

  releasePointerLock(): void {
    if (document.pointerLockElement) {
      this.programmaticUnlock = true;
      try {
        document.exitPointerLock();
      } catch {
        this.programmaticUnlock = false;
      }
    }
  }

  getCameraState(): InputCameraSnapshot {
    return {
      yaw: this.cameraYaw,
      pitch: this.cameraPitch,
      targetZoom: this.targetZoom,
      sniperZoom: this.sniperZoom,
      pointerLocked: this.pointerLocked,
    };
  }

  setTargetZoom(zoom: number): void {
    this.targetZoom = clamp(zoom, 0, 1);
  }

  toggleViewZoom(): number {
    this.targetZoom = this.targetZoom >= 0.5 ? 0 : 1;
    return this.targetZoom;
  }

  getPlayerIntent(): PlayerIntent3D {
    if (this.callbacks.getStatus() !== 'PLAYING') {
      return {
        moveForward: 0,
        moveRight: 0,
        aimYaw: this.aimYaw,
        aimPitch: this.aimPitch,
        cameraYaw: this.cameraYaw,
        drivingMode: this.settings.drivingMode,
        firePrimary: false,
        fireSecondary: false,
      };
    }

    const forward =
      (this.keysDown.has('KeyW') || this.keysDown.has('ArrowUp') ? 1 : 0) -
      (this.keysDown.has('KeyS') || this.keysDown.has('ArrowDown') ? 1 : 0);
    const right =
      (this.keysDown.has('KeyD') || this.keysDown.has('ArrowRight') ? 1 : 0) -
      (this.keysDown.has('KeyA') || this.keysDown.has('ArrowLeft') ? 1 : 0);

    return {
      moveForward: forward,
      moveRight: right,
      aimYaw: this.aimYaw,
      aimPitch: this.aimPitch,
      cameraYaw: this.cameraYaw,
      drivingMode: this.settings.drivingMode,
      firePrimary: this.mouseLeftDown,
      fireSecondary: this.mouseRightDown || this.keysDown.has('Space'),
    };
  }

  dispose(): void {
    this.releasePointerLock();
    window.removeEventListener('keydown', this.boundKeyDown);
    window.removeEventListener('keyup', this.boundKeyUp);
    this.viewport.removeEventListener('mousedown', this.boundMouseDown);
    window.removeEventListener('mouseup', this.boundMouseUp);
    window.removeEventListener('mousemove', this.boundMouseMove);
    this.viewport.removeEventListener('wheel', this.boundWheel);
    this.viewport.removeEventListener('contextmenu', this.boundContextMenu);
    document.removeEventListener('pointerlockchange', this.boundPointerLockChange);
    window.removeEventListener('blur', this.boundBlur);
  }

  private handleKeyDown(e: KeyboardEvent): void {
    const target = e.target as HTMLElement | null;
    if (
      target &&
      (target.tagName === 'INPUT' ||
        target.tagName === 'TEXTAREA' ||
        target.tagName === 'SELECT')
    ) {
      return;
    }

    const status = this.callbacks.getStatus();

    if (e.code === 'Escape' || e.code === 'KeyP') {
      if (status === 'PLAYING' || status === 'PAUSED') {
        e.preventDefault();
        if (status === 'PLAYING' && this.pointerLocked) {
          this.releasePointerLock();
        }
        this.callbacks.onPauseToggle();
      }
      return;
    }

    if (e.code === 'KeyM' && !e.repeat) {
      this.callbacks.onMuteToggle?.();
      return;
    }

    if (status !== 'PLAYING') {
      return;
    }

    if (
      e.code === 'Space' ||
      e.code === 'ArrowUp' ||
      e.code === 'ArrowDown' ||
      e.code === 'ArrowLeft' ||
      e.code === 'ArrowRight'
    ) {
      e.preventDefault();
    }

    this.keysDown.add(e.code);

    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
      this.sniperZoom = true;
    }

    if (e.code === 'KeyV' && !e.repeat) {
      this.toggleViewZoom();
    }

    // Training Range (stage-00) instant test weapon & 3D hull equipment shortcuts
    if (!e.repeat && this.callbacks.getLevelId() === 'stage-00') {
      this.handleTrainingRangeShortcut(e.code);
    }
  }

  private handleTrainingRangeShortcut(code: string): void {
    switch (code) {
      case 'Digit1':
        this.callbacks.onTestSecondaryWeapon?.('MACHINE_GUN');
        break;
      case 'Digit2':
        this.callbacks.onTestSecondaryWeapon?.('AP_SHELL');
        break;
      case 'Digit3':
        this.callbacks.onTestSecondaryWeapon?.('HE_SHELL');
        break;
      case 'Digit4':
        this.callbacks.onTestSecondaryWeapon?.('FLAME_SHELL');
        break;
      case 'Digit5':
        this.callbacks.onTestSecondaryWeapon?.('MINE');
        break;
      case 'Digit6':
        this.callbacks.onTestEquipment?.('AMPHIBIOUS');
        break;
      case 'Digit7':
        this.callbacks.onTestEquipment?.('SNOW_TREADS');
        break;
      case 'Digit8':
        this.callbacks.onTestEquipment?.('FRONTAL_ARMOR');
        break;
      case 'Digit9':
        this.callbacks.onTestEquipment?.('CAMOUFLAGE');
        break;
      case 'Digit0':
        this.callbacks.onTestEquipment?.('RAINBOW_FRAME');
        break;
      case 'Minus':
        this.callbacks.onTestEquipment?.(null);
        break;
    }
  }

  private handleKeyUp(e: KeyboardEvent): void {
    this.keysDown.delete(e.code);
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
      this.sniperZoom =
        this.keysDown.has('ShiftLeft') || this.keysDown.has('ShiftRight');
    }
  }

  private handleMouseDown(e: MouseEvent): void {
    if (this.callbacks.getStatus() !== 'PLAYING') return;

    if (e.button === 0) {
      if (!this.pointerLocked) {
        this.requestPointerLock();
      }
      this.mouseLeftDown = true;
    } else if (e.button === 2) {
      e.preventDefault();
      this.mouseRightDown = true;
    }
  }

  private handleMouseUp(e: MouseEvent): void {
    if (e.button === 0) {
      this.mouseLeftDown = false;
    } else if (e.button === 2) {
      this.mouseRightDown = false;
    }
  }

  private handleMouseMove(e: MouseEvent): void {
    if (this.callbacks.getStatus() !== 'PLAYING') return;

    // Slow down fine aim slightly while sniper-zoomed for precision
    const zoomScale = this.sniperZoom ? 0.52 : this.targetZoom > 0.75 ? 0.8 : 1.0;
    const sens = this.settings.mouseSensitivity * zoomScale;

    if (this.pointerLocked) {
      // Clamp absurd single-frame spikes some browsers emit right after lock
      const dx = clamp(e.movementX, -240, 240);
      const dy = clamp(e.movementY, -240, 240);
      this.applyAimDelta(dx, dy, sens);
      return;
    }

    // Graceful free-mouse fallback when pointer lock is unavailable/not yet locked
    const insideViewport =
      e.target instanceof Node && this.viewport.contains(e.target);
    if (!insideViewport && !this.mouseLeftDown && !this.mouseRightDown) {
      this.lastFreeMouseX = null;
      this.lastFreeMouseY = null;
      return;
    }

    if (this.lastFreeMouseX === null || this.lastFreeMouseY === null) {
      this.lastFreeMouseX = e.clientX;
      this.lastFreeMouseY = e.clientY;
      return;
    }

    const dx = clamp(e.clientX - this.lastFreeMouseX, -120, 120);
    const dy = clamp(e.clientY - this.lastFreeMouseY, -120, 120);
    this.lastFreeMouseX = e.clientX;
    this.lastFreeMouseY = e.clientY;
    this.applyAimDelta(dx, dy, sens * 0.9);
  }

  private applyAimDelta(dx: number, dy: number, sens: number): void {
    if (dx === 0 && dy === 0) return;
    // Right mouse movement (+dx) decreases Three.js rotation.y (turns clockwise -> East)
    this.cameraYaw = normalizeAngle(this.cameraYaw - dx * sens);
    this.aimYaw = this.cameraYaw;

    // Upward mouse movement (-dy) increases barrel pitch (+up)
    this.cameraPitch = clamp(
      this.cameraPitch - dy * sens,
      PLAYER_PITCH_MIN,
      PLAYER_PITCH_MAX,
    );
    this.aimPitch = this.cameraPitch;
  }

  private handleWheel(e: WheelEvent): void {
    if (this.callbacks.getStatus() !== 'PLAYING') return;
    if (Math.abs(e.deltaY) < 0.5) return;
    e.preventDefault();
    const step = e.deltaY < 0 ? 0.25 : -0.25;
    this.targetZoom = clamp(Math.round((this.targetZoom + step) * 4) / 4, 0, 1);
  }

  private handleContextMenu(e: MouseEvent): void {
    if (this.callbacks.getStatus() === 'PLAYING') {
      e.preventDefault();
    }
  }

  private handlePointerLockChange(): void {
    const locked = document.pointerLockElement === this.viewport;
    const wasLocked = this.pointerLocked;
    this.pointerLocked = locked;

    if (locked) {
      this.lastFreeMouseX = null;
      this.lastFreeMouseY = null;
      this.programmaticUnlock = false;
    } else if (wasLocked) {
      this.clearTransientInputs();
      const wasProgrammatic = this.programmaticUnlock;
      this.programmaticUnlock = false;
      if (!wasProgrammatic && this.callbacks.getStatus() === 'PLAYING') {
        this.callbacks.onPauseRequested();
      }
    }

    this.callbacks.onPointerLockChange?.(locked);
  }
}
