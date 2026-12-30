import type { PlayableChapterId } from './PhaseShiftManager';

export interface TutorialStepDef {
  id: string;
  keyLabel: string;
  label: string;
  hint: string;
}

export interface WorldPrompt3D {
  id: string;
  stepId: string;
  pos: [number, number, number];
  keyText: string;
  title: string;
  subtext: string;
  theme: 'scifi' | 'fantasy' | 'dual';
}

export interface ChapterTutorialConfig {
  chapter: PlayableChapterId;
  title: string;
  subtitle: string;
  steps: TutorialStepDef[];
  prompts: WorldPrompt3D[];
}

export const CHAPTER_TUTORIALS: Partial<Record<PlayableChapterId, ChapterTutorialConfig>> = {
  // CHAPTER 1: Basic Movement, Sprint/Slide & Camera Look
  1: {
    chapter: 1,
    title: 'CH 1 · MOVEMENT TRAINING',
    subtitle: 'Basic Vault Infiltration',
    steps: [
      { id: 'c1_move', keyLabel: 'WASD', label: 'Move & Strafe', hint: 'Press W/A/S/D or Arrow keys' },
      { id: 'c1_jump', keyLabel: 'SPACE', label: 'Jump / Double-Jump', hint: 'Leap over server ledges' },
      { id: 'c1_sprint', keyLabel: 'SHIFT', label: 'Sprint / Slide', hint: 'Tap or hold Shift to boost speed' },
      { id: 'c1_camera', keyLabel: 'MOUSE / DRAG', label: 'Orbit 360° Camera', hint: 'Click to lock or drag mouse to orbit 360°' },
    ],
    prompts: [
      { id: 'wp-c1-move', stepId: 'c1_move', pos: [0.0, 4.1, -2.5], keyText: 'WASD', title: 'MOVE', subtext: 'Infiltrate the vault deck', theme: 'scifi' },
      { id: 'wp-c1-jump', stepId: 'c1_jump', pos: [4.2, 4.8, -2.5], keyText: 'SPACE', title: 'JUMP x2', subtext: 'Clear laser gaps', theme: 'scifi' },
      { id: 'wp-c1-sprint', stepId: 'c1_sprint', pos: [8.4, 4.1, -2.5], keyText: 'SHIFT', title: 'SPRINT', subtext: 'Burst run forward', theme: 'scifi' },
      { id: 'wp-c1-cam', stepId: 'c1_camera', pos: [12.6, 5.2, -2.5], keyText: 'MOUSE / DRAG', title: '360° ORBIT', subtext: 'Look freely around hero', theme: 'dual' },
    ],
  },

  // CHAPTER 2: First Phase-Shift & Dual-Layer Reality Highlight
  2: {
    chapter: 2,
    title: 'CH 2 · PHASE-SHIFT TRIAL',
    subtitle: 'Cyan Steel ↔ Emerald Ink',
    steps: [
      { id: 'c2_approach', keyLabel: 'D →', label: 'Approach Reality Gap', hint: 'Walk right to the fractured edge' },
      { id: 'c2_first_shift', keyLabel: 'TAB / Q', label: 'First Phase-Shift', hint: 'Swap between Rayan & Maya' },
      { id: 'c2_dual_explain', keyLabel: 'TAB ×2', label: 'Master Dual Layers', hint: 'Shift back to see cyan lasers return' },
    ],
    prompts: [
      { id: 'wp-c2-gap', stepId: 'c2_first_shift', pos: [5.6, 4.1, -1.8], keyText: 'TAB / Q', title: 'PHASE-SHIFT', subtext: 'Cyan = Steel · Emerald = Ink', theme: 'dual' },
      { id: 'wp-c2-bridge', stepId: 'c2_dual_explain', pos: [11.6, 5.2, -1.8], keyText: 'TAB', title: 'DUAL LAYER', subtext: 'Lasers vanish in Maya’s realm', theme: 'dual' },
    ],
  },

  // CHAPTER 3: Rayan's Sci-Fi Kit
  3: {
    chapter: 3,
    title: 'CH 3 · RAYAN SCI-FI KIT',
    subtitle: 'Cyber-Katana, Parry & Gravity',
    steps: [
      { id: 'c3_katana', keyLabel: 'J', label: 'Cyber-Katana Strike', hint: 'Slash or hack amber terminals' },
      { id: 'c3_parry', keyLabel: 'K', label: 'Plasma Parry', hint: 'Deflect bolts back at 4× damage' },
      { id: 'c3_overclock', keyLabel: 'R', label: 'Overclock Slow-Mo', hint: 'Slows world time to 30%' },
      { id: 'c3_gravity', keyLabel: 'G', label: 'Gravity-Boot Flip', hint: 'Invert vertical gravity polarity' },
    ],
    prompts: [
      { id: 'wp-c3-katana', stepId: 'c3_katana', pos: [0.5, 4.2, -2.5], keyText: 'J', title: 'KATANA', subtext: 'Plasma slash combo', theme: 'scifi' },
      { id: 'wp-c3-parry', stepId: 'c3_parry', pos: [5.5, 4.6, -2.5], keyText: 'K', title: 'PARRY', subtext: 'Reflect enemy lasers', theme: 'scifi' },
      { id: 'wp-c3-clock', stepId: 'c3_overclock', pos: [10.5, 4.2, -2.5], keyText: 'R', title: 'OVERCLOCK', subtext: 'Dilate time to 30%', theme: 'scifi' },
      { id: 'wp-c3-grav', stepId: 'c3_gravity', pos: [15.5, 4.8, -2.5], keyText: 'G', title: 'GRAVITY', subtext: 'Invert boots polarity', theme: 'scifi' },
    ],
  },

  // CHAPTER 4: Maya's Fantasy Kit & Mid-Air Phase-Shift Challenge
  4: {
    chapter: 4,
    title: 'CH 4 · MAYA FANTASY KIT',
    subtitle: 'Spirit Staff, Shield & Mid-Air Swap',
    steps: [
      { id: 'c4_staff', keyLabel: 'J', label: 'Spirit Staff Orb', hint: 'Cast emerald bolts & Ink Bloom' },
      { id: 'c4_shield', keyLabel: 'R', label: 'Spirit Shield', hint: 'Absorbs next hit with ink ward' },
      { id: 'c4_wolf', keyLabel: 'K', label: 'Ethereal Wolf Dash', hint: 'Invulnerable dash past brambles' },
      { id: 'c4_midair', keyLabel: 'SPC → TAB', label: 'Mid-Air Phase-Shift', hint: 'Jump & press Tab while airborne!' },
    ],
    prompts: [
      { id: 'wp-c4-staff', stepId: 'c4_staff', pos: [0.0, 4.3, -2.5], keyText: 'J', title: 'SPIRIT STAFF', subtext: 'Ranged orb & Ink Bloom', theme: 'fantasy' },
      { id: 'wp-c4-shield', stepId: 'c4_shield', pos: [4.4, 4.3, -2.5], keyText: 'R', title: 'SPIRIT SHIELD', subtext: 'Protective golden ward', theme: 'fantasy' },
      { id: 'wp-c4-wolf', stepId: 'c4_wolf', pos: [8.8, 4.3, -2.5], keyText: 'K', title: 'WOLF DASH', subtext: 'Dash safely past thorns', theme: 'fantasy' },
      { id: 'wp-c4-air', stepId: 'c4_midair', pos: [13.2, 5.4, -2.5], keyText: 'SPC → TAB', title: 'MID-AIR SWAP', subtext: 'Safe checkpoint below!', theme: 'dual' },
    ],
  },
};
