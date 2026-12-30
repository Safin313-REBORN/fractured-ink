import { create } from 'zustand';
import dialoguesData from '../../docs/dialogues.json';
import { LEVELS_3D } from '../levels/levels3D';
import { audioEngine } from './AudioEngine';
import { emitJumpGhost, emitSmokePuff } from './CombatVFXBridge';
import { physicsState, registerLevel3D } from './PhysicsState';
import { timeScaleManager } from './TimeScaleManager';

export type Reality = 'SCIFI' | 'FANTASY' | 'SYNC';
export type CameraMode = 'thirdperson' | 'firstperson';
export type ScreenMode = 'title' | 'hub' | 'play';
export type WeatherMode = 'on' | 'light' | 'off';
export type VolumetricFogMode = 'high' | 'medium' | 'off';
export type CinematicPostFxMode = 'cinema' | 'balanced' | 'performance';
export type PlayableChapterId = 1 | 2 | 3 | 4 | 5 | 6 | 8 | 44;
export type SpeakerId = 'rayan' | 'maya' | 'archivist';

export const PLAYABLE_CHAPTER_IDS: PlayableChapterId[] = [1, 2, 3, 4, 5, 6, 8, 44];

export interface DialogueEntry {
  speaker: SpeakerId;
  text: string;
}

export interface ShiftPulse {
  id: number;
  to: Reality;
  origin: [number, number, number];
  timestamp: number;
}

export interface GameSettings {
  volume: number;
  muted: boolean;
  shadows: boolean;
  highQuality: boolean;
  screenShake: boolean;
  skipTutorial: boolean;
  weather: WeatherMode;
  volumetricFog: VolumetricFogMode;
  postFx: CinematicPostFxMode;
}

export interface BossHUD {
  name: string;
  subtitle: string;
  scifiHp: number;
  scifiMaxHp: number;
  fantasyHp: number;
  fantasyMaxHp: number;
  phase: number;
  stateLabel: string;
}

export interface SavedProgress {
  completedChapters: Record<number, { bestTime: number; pages: number; rank: 'S' | 'A' | 'B' | 'C' }>;
  totalShifts: number;
}

const PROGRESS_KEY = 'fractured-ink-3d-progress-v1';
const SETTINGS_KEY = 'fractured-ink-3d-settings-v1';

function loadSettings(): GameSettings {
  const defaults: GameSettings = {
    volume: 0.4,
    muted: false,
    shadows: true,
    highQuality: true,
    screenShake: true,
    skipTutorial: false,
    weather: 'on',
    volumetricFog: 'high',
    postFx: 'cinema',
  };
  try {
    const raw = window.localStorage.getItem(SETTINGS_KEY);
    if (raw) return { ...defaults, ...JSON.parse(raw) };
  } catch {
    // ignore storage errors
  }
  return defaults;
}

function loadSavedProgress(): SavedProgress {
  try {
    const raw = window.localStorage.getItem(PROGRESS_KEY);
    if (raw) return JSON.parse(raw) as SavedProgress;
  } catch {
    // ignore storage errors
  }
  return { completedChapters: {}, totalShifts: 0 };
}

function saveProgress(p: SavedProgress): void {
  try {
    window.localStorage.setItem(PROGRESS_KEY, JSON.stringify(p));
  } catch {
    // ignore storage errors
  }
}

interface PhaseShiftStore {
  screen: ScreenMode;
  hubTab: 'campaign' | 'codex' | 'sketchbook';
  cameraMode: CameraMode;
  pointerLocked: boolean;
  reality: Reality;
  chapter: PlayableChapterId;
  runId: number;
  shiftCount: number;
  shiftPulse: ShiftPulse | null;

  // Rayan (SCIFI) stats
  hp: number;
  maxHp: number;
  overclock: number;
  overclockActive: boolean;
  katanaCharge: number;
  parryActive: boolean;
  gravityInverted: boolean;

  // Maya (FANTASY) stats
  spiritEnergy: number;
  maxSpiritEnergy: number;
  inkBloomReady: boolean;
  wolfActive: boolean;
  hawkActive: boolean;
  shieldActive: boolean;

  // Sync Mode (Act 6 / Boss)
  allowSync: boolean;
  syncCharge: number;
  syncActive: boolean;
  syncTimeLeft: number;

  // Boss HUD
  bossHud: BossHUD | null;

  // Telemetry & progression
  velX: number;
  velY: number;
  velZ: number;
  speed: number;
  grounded: boolean;
  collectedPages: string[];
  totalPages: number;
  elapsedSec: number;
  progress: SavedProgress;
  lastRank: 'S' | 'A' | 'B' | 'C';

  // Tutorial & cinematic state
  tutorialCompleted: Record<string, boolean>;
  tutorialSlowMoActive: boolean;
  cinematicIntroActive: boolean;
  timeStopOrbit: boolean;

  // UI & settings state
  settings: GameSettings;
  activeDialogue: {
    id: string;
    lines: DialogueEntry[];
    index: number;
  } | null;
  firedDialogues: Record<string, boolean>;
  toast: string | null;
  codexOpen: boolean;
  helpOpen: boolean;
  settingsOpen: boolean;
  paused: boolean;
  failed: boolean;
  chapterCleared: boolean;

  // Actions
  setScreen: (screen: ScreenMode, hubTab?: 'campaign' | 'codex' | 'sketchbook') => void;
  launchChapter: (chapter: PlayableChapterId) => void;
  setChapter: (chapter: PlayableChapterId) => void;
  triggerPhaseShift: (origin?: [number, number, number]) => void;
  activateSyncMode: (origin?: [number, number, number]) => void;
  endSyncMode: () => void;
  resetLevelState: (chapter: PlayableChapterId, startReality?: Reality, allowSync?: boolean, startSync?: number) => void;
  updateTelemetry: (patch: Partial<Pick<PhaseShiftStore,
    'hp' | 'overclock' | 'overclockActive' | 'katanaCharge' | 'parryActive' | 'gravityInverted' |
    'spiritEnergy' | 'inkBloomReady' | 'wolfActive' | 'hawkActive' | 'shieldActive' |
    'syncCharge' | 'syncActive' | 'syncTimeLeft' | 'bossHud' |
    'velX' | 'velY' | 'velZ' | 'speed' | 'grounded' | 'elapsedSec'
  >>) => void;
  collectPage: (pageId: string, title: string) => void;
  queueDialogue: (dialogueId: string, customLines?: DialogueEntry[]) => void;
  advanceDialogue: () => void;
  showToast: (msg: string | null) => void;
  toggleCodex: () => void;
  toggleHelp: () => void;
  toggleSettings: () => void;
  togglePause: () => void;
  setPaused: (p: boolean) => void;
  setFailed: (f: boolean) => void;
  updateSettings: (patch: Partial<GameSettings>) => void;
  completeTutorialStep: (stepId: string) => void;
  setTutorialSlowMo: (active: boolean) => void;
  toggleSkipTutorial: () => void;
  cycleWeatherMode: () => void;
  cycleVolumetricFog: () => void;
  cyclePostFxMode: () => void;
  setCinematicIntroActive: (active: boolean) => void;
  toggleTimeStopOrbit: () => void;
  setTimeStopOrbit: (active: boolean) => void;
  cycleCameraMode: () => void;
  setCameraMode: (m: CameraMode) => void;
  setPointerLocked: (locked: boolean) => void;
  completeChapter: () => void;
}

let pulseSeq = 1;
let toastTimeout: number | null = null;
const DIALOGUE_MAP = dialoguesData as Record<string, DialogueEntry[]>;

export const usePhaseShiftStore = create<PhaseShiftStore>((set, get) => ({
  screen: 'title',
  hubTab: 'campaign',
  cameraMode: 'thirdperson',
  pointerLocked: false,
  reality: 'SCIFI',
  chapter: 1,
  runId: 1,
  shiftCount: 0,
  shiftPulse: null,

  hp: 6,
  maxHp: 6,
  overclock: 100,
  overclockActive: false,
  katanaCharge: 100,
  parryActive: false,
  gravityInverted: false,

  spiritEnergy: 100,
  maxSpiritEnergy: 100,
  inkBloomReady: true,
  wolfActive: false,
  hawkActive: false,
  shieldActive: false,

  allowSync: false,
  syncCharge: 0,
  syncActive: false,
  syncTimeLeft: 0,
  bossHud: null,

  velX: 0,
  velY: 0,
  velZ: 0,
  speed: 0,
  grounded: true,
  collectedPages: [],
  totalPages: 3,
  elapsedSec: 0,
  progress: loadSavedProgress(),
  lastRank: 'A',

  settings: loadSettings(),
  tutorialCompleted: {},
  tutorialSlowMoActive: false,
  cinematicIntroActive: false,
  timeStopOrbit: false,
  activeDialogue: null,
  firedDialogues: {},
  toast: null,
  codexOpen: false,
  helpOpen: false,
  settingsOpen: false,
  paused: false,
  failed: false,
  chapterCleared: false,

  setScreen: (screen, hubTab) => {
    set((s) => ({
      screen,
      hubTab: hubTab ?? s.hubTab,
      paused: false,
      settingsOpen: false,
      codexOpen: false,
      helpOpen: false,
    }));
  },

  launchChapter: (chapter) => {
    audioEngine.unlock();
    const startReality: Reality = chapter === 4 ? 'FANTASY' : 'SCIFI';
    const allowSync = chapter === 8 || chapter === 44;
    const startSync = chapter === 44 ? 100 : chapter === 8 ? 50 : 0;
    // Always re-register fresh level physics on launch or restart (fixes Restart Chapter bug!)
    timeScaleManager.reset();
    registerLevel3D(LEVELS_3D[chapter]);
    get().resetLevelState(chapter, startReality, allowSync, startSync);
    set((s) => ({ screen: 'play', runId: s.runId + 1, cinematicIntroActive: true, timeStopOrbit: false }));
    audioEngine.setReality(startReality);
  },

  setChapter: (chapter) => {
    get().launchChapter(chapter);
  },

  triggerPhaseShift: (origin = [0, 1, 0]) => {
    const state = get();
    if (state.screen !== 'play' || state.codexOpen || state.settingsOpen || state.paused || state.chapterCleared || state.failed) return;
    if (state.syncActive) {
      state.showToast('BOTH REALITIES LOCKED IN SYNC MODE');
      return;
    }
    audioEngine.unlock();
    const next: Reality = state.reality === 'SCIFI' ? 'FANTASY' : 'SCIFI';
    pulseSeq += 1;
    const nextProg: SavedProgress = {
      ...state.progress,
      totalShifts: state.progress.totalShifts + 1,
    };
    saveProgress(nextProg);
    audioEngine.setReality(next);
    audioEngine.sfxShift(next);

    // Crisp cinematic Phase-Shift lens feedback + mid-air Speed Ramp + Ghost Afterimage & Smoke!
    physicsState.shiftKickTimer = 0.15;
    physicsState.chromaPulseTimer = 0.28;
    physicsState.fovBoostTimer = !physicsState.grounded ? 0.42 : 0.22;
    emitJumpGhost(physicsState.pos.x, physicsState.pos.y, physicsState.pos.z, physicsState.facingYaw, state.reality, 'shift');
    const smokeCol = next === 'FANTASY' ? '#6ee7b7' : '#67e8f9';
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      emitSmokePuff(
        physicsState.pos.x + Math.cos(a) * 0.28,
        physicsState.pos.y + 0.55 + (i % 3) * 0.28,
        physicsState.pos.z + Math.sin(a) * 0.28,
        Math.cos(a) * 1.4,
        0.5 + (i % 2) * 0.4,
        Math.sin(a) * 1.4,
        smokeCol,
        0.82
      );
    }
    if (!physicsState.grounded) {
      timeScaleManager.triggerSpeedRamp(0.22, 0.34, 1.25, 0.22);
    }

    // Mark tutorial Phase-Shift steps cleanly!
    const nextTut = { ...state.tutorialCompleted };
    let nextSlowMo = state.tutorialSlowMoActive;
    if (state.chapter === 2) {
      if (!nextTut['c2_first_shift']) {
        nextTut['c2_first_shift'] = true;
        nextSlowMo = false;
        physicsState.tutorialSlowMoTimer = 0;
      } else if (!nextTut['c2_dual_explain']) {
        nextTut['c2_dual_explain'] = true;
      }
    } else if (state.chapter === 4 && !physicsState.grounded) {
      nextTut['c4_midair'] = true;
    }

    set({
      reality: next,
      shiftCount: state.shiftCount + 1,
      progress: nextProg,
      tutorialCompleted: nextTut,
      tutorialSlowMoActive: nextSlowMo,
      shiftPulse: { id: pulseSeq, to: next, origin, timestamp: performance.now() },
      parryActive: false,
      wolfActive: false,
      hawkActive: false,
      gravityInverted: next === 'FANTASY' ? false : state.gravityInverted,
      syncCharge: state.allowSync ? Math.min(100, state.syncCharge + 10) : state.syncCharge,
    });
    state.showToast(next === 'FANTASY' ? 'PHASE-SHIFT → FANTASY // MAYA' : 'PHASE-SHIFT → SCIFI // RAYAN');
  },

  activateSyncMode: (origin = [0, 1, 0]) => {
    const state = get();
    if (state.screen !== 'play' || !state.allowSync || state.syncActive || state.paused || state.chapterCleared || state.failed) return;
    if (state.syncCharge < 100) {
      state.showToast(`SYNC CHARGE ${Math.floor(state.syncCharge)}% — SHIFT OR PARRY TO CHARGE`);
      return;
    }
    audioEngine.unlock();
    audioEngine.setReality('SYNC');
    audioEngine.sfxShift('SYNC');
    // Sync mutable physicsState so DualLayerSync telemetry reflects live countdown!
    physicsState.syncActive = true;
    physicsState.syncTimeLeft = 9.0;
    physicsState.syncCharge = 100;
    physicsState.shiftKickTimer = 0.15;
    physicsState.chromaPulseTimer = 0.32;
    physicsState.fovBoostTimer = 0.42;
    pulseSeq += 1;
    set({
      reality: 'SYNC',
      syncActive: true,
      syncTimeLeft: 9.0,
      shiftCount: state.shiftCount + 1,
      shiftPulse: { id: pulseSeq, to: 'SYNC', origin, timestamp: performance.now() },
    });
    state.showToast('SYNC MODE — INK-PLASMA EDGE ONLINE!');
  },

  endSyncMode: () => {
    audioEngine.setReality('SCIFI');
    physicsState.syncActive = false;
    physicsState.syncTimeLeft = 0;
    physicsState.syncCharge = 0;
    set({ reality: 'SCIFI', syncActive: false, syncTimeLeft: 0, syncCharge: 0 });
    get().showToast('SYNC LINK COOLING DOWN');
  },

  resetLevelState: (chapter, startReality = 'SCIFI', allowSync = false, startSync = 0) => {
    set({
      chapter,
      reality: startReality,
      shiftCount: 0,
      shiftPulse: null,
      hp: 6,
      overclock: 100,
      overclockActive: false,
      katanaCharge: 100,
      parryActive: false,
      gravityInverted: false,
      spiritEnergy: 100,
      inkBloomReady: true,
      wolfActive: false,
      hawkActive: false,
      shieldActive: false,
      allowSync,
      syncCharge: startSync,
      syncActive: false,
      syncTimeLeft: 0,
      bossHud: null,
      collectedPages: [],
      totalPages: 3,
      elapsedSec: 0,
      velX: 0,
      velY: 0,
      velZ: 0,
      speed: 0,
      grounded: false,
      tutorialCompleted: {},
      tutorialSlowMoActive: false,
      cinematicIntroActive: false,
      timeStopOrbit: false,
      activeDialogue: null,
      firedDialogues: {},
      paused: false,
      failed: false,
      chapterCleared: false,
      codexOpen: false,
      settingsOpen: false,
      helpOpen: false,
    });
  },

  updateTelemetry: (patch) => set((state) => ({ ...state, ...patch })),

  collectPage: (pageId, title) => {
    const state = get();
    if (state.collectedPages.includes(pageId)) return;
    audioEngine.sfxCollect();
    set({ collectedPages: [...state.collectedPages, pageId] });
    state.showToast(`MEMORY PAGE: ${title.toUpperCase()}`);
  },

  queueDialogue: (dialogueId, customLines) => {
    const state = get();
    if (state.firedDialogues[dialogueId]) return;
    const lines = customLines ?? DIALOGUE_MAP[dialogueId];
    if (!lines || lines.length === 0) return;
    set({
      firedDialogues: { ...state.firedDialogues, [dialogueId]: true },
      activeDialogue: { id: dialogueId, lines, index: 0 },
    });
  },

  advanceDialogue: () => {
    const d = get().activeDialogue;
    if (!d) return;
    if (d.index + 1 >= d.lines.length) set({ activeDialogue: null });
    else set({ activeDialogue: { ...d, index: d.index + 1 } });
  },

  showToast: (msg) => {
    if (toastTimeout !== null) window.clearTimeout(toastTimeout);
    set({ toast: msg });
    if (msg) {
      toastTimeout = window.setTimeout(() => set({ toast: null }), 2200);
    }
  },

  toggleCodex: () => set((s) => ({ codexOpen: !s.codexOpen, helpOpen: false, settingsOpen: false })),
  toggleHelp: () => set((s) => ({ helpOpen: !s.helpOpen, codexOpen: false, settingsOpen: false })),
  toggleSettings: () => set((s) => ({ settingsOpen: !s.settingsOpen, helpOpen: false, codexOpen: false })),
  togglePause: () => {
    const s = get();
    if (s.screen !== 'play' || s.chapterCleared || s.failed) return;
    if (s.timeStopOrbit) {
      timeScaleManager.setTimeStop(false);
    }
    set({ paused: !s.paused, timeStopOrbit: false, settingsOpen: false, helpOpen: false, codexOpen: false });
  },
  setPaused: (p) => {
    if (p) timeScaleManager.setTimeStop(false);
    set({ paused: p, ...(p ? { timeStopOrbit: false } : {}) });
  },
  setFailed: (f) => {
    if (f) timeScaleManager.setTimeStop(false);
    set({ failed: f, paused: false, ...(f ? { timeStopOrbit: false, velX: 0, velY: 0, velZ: 0, speed: 0 } : {}) });
  },

  updateSettings: (patch) => {
    set((s) => {
      const next = { ...s.settings, ...patch };
      audioEngine.setVolume(next.volume);
      audioEngine.setMuted(next.muted);
      try {
        window.localStorage.setItem(SETTINGS_KEY, JSON.stringify(next));
      } catch {
        // ignore storage errors
      }
      return {
        settings: next,
        ...(next.skipTutorial ? { tutorialSlowMoActive: false } : {}),
      };
    });
  },

  completeTutorialStep: (stepId) => {
    const s = get();
    if (s.tutorialCompleted[stepId]) return;
    set({ tutorialCompleted: { ...s.tutorialCompleted, [stepId]: true } });
  },

  setTutorialSlowMo: (active) => {
    if (get().tutorialSlowMoActive !== active) {
      set({ tutorialSlowMoActive: active });
    }
  },

  toggleSkipTutorial: () => {
    const nextSkip = !get().settings.skipTutorial;
    if (nextSkip) physicsState.tutorialSlowMoTimer = 0;
    get().updateSettings({ skipTutorial: nextSkip });
    get().showToast(nextSkip ? 'TUTORIAL HIDDEN' : 'TUTORIAL ENABLED');
  },

  cycleWeatherMode: () => {
    const order: WeatherMode[] = ['on', 'light', 'off'];
    const cur = get().settings.weather;
    const next = order[(order.indexOf(cur) + 1) % order.length];
    get().updateSettings({ weather: next });
    get().showToast(next === 'on' ? 'WEATHER → RAIN ON' : next === 'light' ? 'WEATHER → LIGHT DRIZZLE' : 'WEATHER → RAIN OFF');
  },

  cycleVolumetricFog: () => {
    const order: VolumetricFogMode[] = ['high', 'medium', 'off'];
    const cur = get().settings.volumetricFog;
    const next = order[(order.indexOf(cur) + 1) % order.length];
    get().updateSettings({ volumetricFog: next });
    get().showToast(
      next === 'high'
        ? 'VOLUMETRIC FOG → HIGH'
        : next === 'medium'
          ? 'VOLUMETRIC FOG → MEDIUM'
          : 'VOLUMETRIC FOG → OFF'
    );
  },

  cyclePostFxMode: () => {
    const order: CinematicPostFxMode[] = ['cinema', 'balanced', 'performance'];
    const cur = get().settings.postFx;
    const next = order[(order.indexOf(cur) + 1) % order.length];
    get().updateSettings({ postFx: next });
    get().showToast(
      next === 'cinema'
        ? 'POST-FX → CINEMA (DOF + GRAIN + GRADE)'
        : next === 'balanced'
          ? 'POST-FX → BALANCED (GRADE + BLOOM)'
          : 'POST-FX → PERFORMANCE (MINIMAL GRADE)'
    );
  },

  setCinematicIntroActive: (active) => {
    if (get().cinematicIntroActive !== active) {
      set({ cinematicIntroActive: active });
    }
  },

  toggleTimeStopOrbit: () => {
    const s = get();
    if (s.screen !== 'play' || s.paused || s.failed || s.chapterCleared || s.codexOpen || s.settingsOpen || s.helpOpen) return;
    const next = !s.timeStopOrbit;
    s.setTimeStopOrbit(next);
  },

  setTimeStopOrbit: (active) => {
    timeScaleManager.setTimeStop(active, physicsState.cameraYaw, physicsState.cameraPitch);
    set({ timeStopOrbit: active });
    get().showToast(active ? 'TIME-STOP ORBIT — 360° FREE CAM [P / F]' : 'TIME RESUMED');
  },

  cycleCameraMode: () => {
    const next: CameraMode = get().cameraMode === 'thirdperson' ? 'firstperson' : 'thirdperson';
    set({ cameraMode: next });
    get().showToast(next === 'firstperson' ? 'CAMERA → 1ST-PERSON IMMERSIVE' : 'CAMERA → 360° THIRD-PERSON');
  },

  setCameraMode: (m) => set({ cameraMode: m }),
  setPointerLocked: (locked) => set({ pointerLocked: locked }),

  completeChapter: () => {
    const s = get();
    if (s.chapterCleared) return;
    audioEngine.sfxVictory();
    const pages = s.collectedPages.length;
    const rank: 'S' | 'A' | 'B' | 'C' =
      pages >= 3 && s.elapsedSec <= 75 ? 'S' : pages >= 2 || s.elapsedSec <= 95 ? 'A' : pages >= 1 ? 'B' : 'C';
    const prev = s.progress.completedChapters[s.chapter];
    const rankOrder = { S: 4, A: 3, B: 2, C: 1 };
    const nextProg: SavedProgress = {
      ...s.progress,
      completedChapters: {
        ...s.progress.completedChapters,
        [s.chapter]: {
          bestTime: prev ? Math.min(prev.bestTime, s.elapsedSec) : s.elapsedSec,
          pages: prev ? Math.max(prev.pages, pages) : pages,
          rank: !prev || rankOrder[rank] >= rankOrder[prev.rank] ? rank : prev.rank,
        },
      },
    };
    saveProgress(nextProg);
    timeScaleManager.setTimeStop(false);
    set({ chapterCleared: true, lastRank: rank, progress: nextProg, paused: false, timeStopOrbit: false });
    s.showToast(`CHAPTER ${s.chapter} CLEARED — RANK ${rank}!`);
  },
}));
