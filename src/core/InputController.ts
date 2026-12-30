import { audioEngine } from './AudioEngine';
import { usePhaseShiftStore } from './PhaseShiftManager';
import { InputSnapshot, physicsState, resolveSwapUnstuck } from './PhysicsState';

class InputControllerClass {
  private held = new Set<string>();
  private queued = new Set<string>();
  private initialized = false;
  private lastGamepadR1 = false;
  private lookMoved = false;
  private lookOffsetX = 0;
  private lookOffsetY = 0;

  public init(): void {
    if (this.initialized) return;
    this.initialized = true;
    window.addEventListener('keydown', this.handleKeyDown, { passive: false });
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('mousedown', this.handleMouseDown);
    window.addEventListener('mousemove', this.handleMouseMove);
    window.addEventListener('contextmenu', this.handleContextMenu);
  }

  public dispose(): void {
    if (!this.initialized) return;
    this.initialized = false;
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('mousedown', this.handleMouseDown);
    window.removeEventListener('mousemove', this.handleMouseMove);
    window.removeEventListener('contextmenu', this.handleContextMenu);
  }

  private performSwap(): void {
    const store = usePhaseShiftStore.getState();
    store.triggerPhaseShift([physicsState.pos.x, physicsState.pos.y + 1, physicsState.pos.z]);
    resolveSwapUnstuck(usePhaseShiftStore.getState().reality);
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

    // 0-Latency Phase-Shift: Tab, Q, OR Space+Shift
    if (isFresh && (code === 'Tab' || code === 'KeyQ')) {
      this.performSwap();
      return;
    }
    if (isFresh && ((code === 'ShiftLeft' || code === 'ShiftRight') && this.held.has('Space'))) {
      this.performSwap();
      return;
    }
    if (isFresh && code === 'Space' && (this.held.has('ShiftLeft') || this.held.has('ShiftRight'))) {
      this.performSwap();
      return;
    }

    if (isFresh) {
      if (code === 'Escape' || code === 'KeyP') {
        if (store.settingsOpen) store.toggleSettings();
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
        store.activateSyncMode([physicsState.pos.x, physicsState.pos.y + 1, physicsState.pos.z]);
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
    if (usePhaseShiftStore.getState().screen !== 'play') return;
    audioEngine.unlock();
    if (e.button === 0) this.queued.add('KeyJ');
    if (e.button === 2) this.queued.add('KeyK');
  };

  private handleMouseMove = (e: MouseEvent): void => {
    if (usePhaseShiftStore.getState().screen !== 'play') return;
    if (Math.abs(e.movementX) > 2 || Math.abs(e.movementY) > 2) {
      this.lookMoved = true;
    }
    this.lookOffsetX = ((e.clientX / Math.max(1, window.innerWidth)) - 0.5) * 1.4;
    this.lookOffsetY = ((e.clientY / Math.max(1, window.innerHeight)) - 0.5) * 0.6;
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
    const down = this.held.has('KeyS') || this.held.has('ArrowDown') ? 1 : 0;
    const up = this.held.has('KeyW') || this.held.has('ArrowUp') ? 1 : 0;

    const sprintHeld = this.held.has('ShiftLeft') || this.held.has('ShiftRight');
    const lookNudge = this.consume('KeyV');
    const cameraLooked = this.lookMoved || lookNudge;
    this.lookMoved = false;

    return {
      moveX: right - left,
      moveZ: down - up,
      jumpPressed: this.consume('Space'),
      jumpHeld: this.held.has('Space'),
      sprintHeld,
      sprintPressed: this.consume('ShiftLeft', 'ShiftRight'),
      cameraLooked,
      lookOffsetX: this.lookOffsetX + (lookNudge ? 0.6 : 0),
      lookOffsetY: this.lookOffsetY,
      attackPressed: this.consume('KeyJ'),
      secondaryPressed: this.consume('KeyK'),
      interactPressed: this.consume('KeyE', 'KeyL'),
      specialPressed: this.consume('KeyR'),
      gravityPressed: this.consume('KeyG'),
    };
  }
}

export const InputController = new InputControllerClass();
