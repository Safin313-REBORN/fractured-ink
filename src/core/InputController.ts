import { audioEngine } from './AudioEngine';
import { usePhaseShiftStore } from './PhaseShiftManager';
import { InputSnapshot, physicsState, resolveSwapUnstuck } from './PhysicsState';

class InputControllerClass {
  private held = new Set<string>();
  private queued = new Set<string>();
  private initialized = false;
  private lastGamepadR1 = false;

  // 360° Orbit Camera state (Pointer Lock + Mouse-Drag fallback)
  private pointerLocked = false;
  private draggingOrbit = false;
  private dragButton = -1;
  private dragMovedPx = 0;
  private lastClientX = 0;
  private lastClientY = 0;
  private orbitDeltaX = 0;
  private orbitDeltaY = 0;
  private wheelDelta = 0;
  private lookMoved = false;

  public init(): void {
    if (this.initialized) return;
    this.initialized = true;
    window.addEventListener('keydown', this.handleKeyDown, { passive: false });
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('mousedown', this.handleMouseDown);
    window.addEventListener('mousemove', this.handleMouseMove);
    window.addEventListener('mouseup', this.handleMouseUp);
    window.addEventListener('wheel', this.handleWheel, { passive: true });
    window.addEventListener('contextmenu', this.handleContextMenu);
    document.addEventListener('pointerlockchange', this.handlePointerLockChange);
  }

  public dispose(): void {
    if (!this.initialized) return;
    this.initialized = false;
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('mousedown', this.handleMouseDown);
    window.removeEventListener('mousemove', this.handleMouseMove);
    window.removeEventListener('mouseup', this.handleMouseUp);
    window.removeEventListener('wheel', this.handleWheel);
    window.removeEventListener('contextmenu', this.handleContextMenu);
    document.removeEventListener('pointerlockchange', this.handlePointerLockChange);
  }

  private handleWheel = (e: WheelEvent): void => {
    if (!this.canInteract3D()) return;
    this.wheelDelta += e.deltaY;
  };

  public isPointerLocked(): boolean {
    return this.pointerLocked;
  }

  private performSwap(): void {
    const store = usePhaseShiftStore.getState();
    store.triggerPhaseShift([physicsState.pos.x, physicsState.pos.y + 1, physicsState.pos.z]);
    resolveSwapUnstuck(usePhaseShiftStore.getState().reality);
  }

  private handlePointerLockChange = (): void => {
    const locked = Boolean(document.pointerLockElement);
    this.pointerLocked = locked;
    usePhaseShiftStore.getState().setPointerLocked(locked);
    if (!locked) {
      this.draggingOrbit = false;
      this.dragButton = -1;
    }
  };

  private canInteract3D(): boolean {
    const s = usePhaseShiftStore.getState();
    return s.screen === 'play' && !s.paused && !s.settingsOpen && !s.codexOpen && !s.helpOpen && !s.chapterCleared && !s.failed && !s.activeDialogue;
  }

  private handleKeyDown = (e: KeyboardEvent): void => {
    const code = e.code;
    if (['Tab', 'Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(code)) {
      e.preventDefault();
    }
    audioEngine.unlock();

    const isFresh = !this.held.has(code);
    this.held.add(code);

    const store = usePhaseShiftStore.getState();
    if (store.screen !== 'play') {
      if (isFresh && code === 'Escape' && store.settingsOpen) store.toggleSettings();
      return;
    }

    // 0-Latency Phase-Shift: Tab or Q (Space+Shift removed so Sprint+Jump never swaps accidentally!)
    if (isFresh && (code === 'Tab' || code === 'KeyQ')) {
      this.performSwap();
      return;
    }

    if (isFresh) {
      if (code === 'KeyP') {
        store.toggleTimeStopOrbit();
        return;
      }
      if (code === 'Escape') {
        if (document.pointerLockElement) {
          document.exitPointerLock?.();
        }
        if (store.timeStopOrbit) store.setTimeStopOrbit(false);
        else if (store.settingsOpen) store.toggleSettings();
        else if (store.codexOpen) store.toggleCodex();
        else if (store.helpOpen) store.toggleHelp();
        else store.togglePause();
        return;
      }
      if (code === 'KeyM') {
        store.updateSettings({ muted: !store.settings.muted });
        return;
      }
      if (code === 'KeyC') {
        store.toggleCodex();
        return;
      }
      if (code === 'KeyF') {
        if (store.allowSync && store.syncCharge >= 100 && !store.syncActive && !store.timeStopOrbit) {
          store.activateSyncMode([physicsState.pos.x, physicsState.pos.y + 1, physicsState.pos.z]);
        } else {
          store.toggleTimeStopOrbit();
        }
        return;
      }
      if (code === 'KeyB') {
        store.cycleCameraMode();
        return;
      }
      if (code === 'Enter' && store.activeDialogue) {
        store.advanceDialogue();
        return;
      }
      this.queued.add(code);
    }
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    this.held.delete(e.code);
  };

  private handleMouseDown = (e: MouseEvent): void => {
    const target = e.target as HTMLElement | null;
    if (target && target.closest('button, input, a')) return;
    if (!this.canInteract3D()) return;
    audioEngine.unlock();

    if (this.pointerLocked) {
      if (e.button === 0) this.queued.add('KeyJ');
      if (e.button === 2) this.queued.add('KeyK');
      return;
    }

    // Track drag for fallback 360° camera orbit (both right-click drag & left-click drag)
    this.draggingOrbit = true;
    this.dragButton = e.button;
    this.dragMovedPx = 0;
    this.lastClientX = e.clientX;
    this.lastClientY = e.clientY;
  };

  private handleMouseMove = (e: MouseEvent): void => {
    if (!this.canInteract3D()) return;

    if (this.pointerLocked) {
      const dx = e.movementX || 0;
      const dy = e.movementY || 0;
      if (Math.abs(dx) > 0 || Math.abs(dy) > 0) {
        this.orbitDeltaX += dx;
        this.orbitDeltaY += dy;
        this.lookMoved = true;
      }
      return;
    }

    if (this.draggingOrbit) {
      const fallbackDx = e.clientX - this.lastClientX;
      const fallbackDy = e.clientY - this.lastClientY;
      this.lastClientX = e.clientX;
      this.lastClientY = e.clientY;
      const dx = e.movementX ? e.movementX : fallbackDx;
      const dy = e.movementY ? e.movementY : fallbackDy;
      this.dragMovedPx += Math.hypot(dx, dy);
      if (Math.abs(dx) > 0 || Math.abs(dy) > 0) {
        this.orbitDeltaX += dx;
        this.orbitDeltaY += dy;
        this.lookMoved = true;
      }
    }
  };

  private handleMouseUp = (e: MouseEvent): void => {
    if (!this.draggingOrbit) return;
    const target = e.target as HTMLElement | null;
    const wasDrag = this.dragMovedPx > 6;
    const btn = this.dragButton;
    this.draggingOrbit = false;
    this.dragButton = -1;

    if (target && target.closest('button, input, a')) return;
    if (!this.canInteract3D()) return;

    if (!wasDrag) {
      // Short left-click on canvas locks pointer for seamless 360° mouse look & fires attack
      if (btn === 0) {
        const canvas = document.querySelector('canvas');
        if (canvas && !document.pointerLockElement && canvas.requestPointerLock) {
          try {
            const res = canvas.requestPointerLock() as unknown as Promise<void> | undefined;
            if (res && typeof res.catch === 'function') res.catch(() => {});
          } catch {
            // Pointer lock may be declined in headless browsers; drag fallback handles orbit
          }
        }
        this.queued.add('KeyJ');
      } else if (btn === 2) {
        this.queued.add('KeyK');
      }
    }
  };

  private handleContextMenu = (e: MouseEvent): void => {
    e.preventDefault();
  };

  private consume(...codes: string[]): boolean {
    let hit = false;
    for (const c of codes) {
      if (this.queued.has(c)) {
        this.queued.delete(c);
        hit = true;
      }
    }
    return hit;
  }

  public sample(): InputSnapshot {
    // Poll Gamepad R1 (button 5) for instant Phase-Shift if connected
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    const pad = pads && pads[0];
    if (pad) {
      const r1 = Boolean(pad.buttons[5]?.pressed);
      if (r1 && !this.lastGamepadR1) {
        this.performSwap();
      }
      this.lastGamepadR1 = r1;
    }

    const right = this.held.has('KeyD') || this.held.has('ArrowRight') ? 1 : 0;
    const left = this.held.has('KeyA') || this.held.has('ArrowLeft') ? 1 : 0;
    const forward = this.held.has('KeyW') || this.held.has('ArrowUp') ? 1 : 0;
    const backward = this.held.has('KeyS') || this.held.has('ArrowDown') ? 1 : 0;

    // Optional keyboard camera orbit fallback ([ / ])
    const keyOrbit =
      (this.held.has('BracketRight') ? 14 : 0) - (this.held.has('BracketLeft') ? 14 : 0);

    const sprintHeld = this.held.has('ShiftLeft') || this.held.has('ShiftRight');
    const lookNudge = this.consume('KeyV');
    const dx = this.orbitDeltaX + keyOrbit + (lookNudge ? 60 : 0);
    const dy = this.orbitDeltaY;
    const wd = this.wheelDelta;
    this.orbitDeltaX = 0;
    this.orbitDeltaY = 0;
    this.wheelDelta = 0;

    const cameraLooked = this.lookMoved || lookNudge || Math.abs(keyOrbit) > 0;
    this.lookMoved = false;

    return {
      moveForward: forward - backward,
      moveRight: right - left,
      moveX: right - left,
      moveZ: backward - forward,
      orbitDeltaX: dx,
      orbitDeltaY: dy,
      wheelDelta: wd,
      pointerLocked: this.pointerLocked,
      jumpPressed: this.consume('Space'),
      jumpHeld: this.held.has('Space'),
      sprintHeld,
      sprintPressed: this.consume('ShiftLeft', 'ShiftRight'),
      cameraLooked,
      lookOffsetX: 0,
      lookOffsetY: 0,
      attackPressed: this.consume('KeyJ'),
      secondaryPressed: this.consume('KeyK'),
      interactPressed: this.consume('KeyE', 'KeyL'),
      specialPressed: this.consume('KeyR'),
      gravityPressed: this.consume('KeyG'),
    };
  }
}

export const InputController = new InputControllerClass();
