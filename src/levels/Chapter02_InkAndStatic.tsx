import { PlatformBox, CollectibleItem, DialogueZone } from '../core/PhysicsState';

export const CH2_SPAWN: [number, number, number] = [0, 1.8, 0];

export const CH2_PLATFORMS: Omit<PlatformBox, 'basePos'>[] = [
  // Shared Entry Deck
  { id: 'c2-start', pos: [2.0, 0, 0], size: [8.4, 1.2, 6.4], layer: 'shared', kind: 'solid' },

  // Alternating Mid-Air Momentum Swap Sequence
  { id: 'c2-s1', pos: [9.4, 0.8, 0], size: [4.8, 0.7, 3.8], layer: 'scifi-only', kind: 'solid' },
  { id: 'c2-lg1', pos: [11.6, 3.1, 0], size: [0.55, 4.0, 3.8], layer: 'scifi-only', kind: 'laserGate' },
  { id: 'c2-f1', pos: [15.4, 1.6, 0], size: [5.0, 0.85, 4.0], layer: 'fantasy-only', kind: 'solid' },

  // Moving Cyber Crane Platform
  {
    id: 'c2-mv1',
    pos: [21.8, 1.8, 0],
    size: [4.4, 0.7, 3.6],
    layer: 'scifi-only',
    kind: 'solid',
    moving: { axis: 'x', amp: 2.0, speed: 1.4, phase: 0 },
  },

  // Mid Checkpoint Hub + Bramble Hazard (Wolf Dash [K] or shift to SCIFI!)
  { id: 'c2-hub', pos: [28.6, 1.2, 0], size: [7.6, 1.2, 6.4], layer: 'shared', kind: 'solid' },
  { id: 'c2-br1', pos: [28.8, 2.3, 0], size: [2.2, 1.1, 5.6], layer: 'fantasy-only', kind: 'bramble' },

  // Corrupted Ink Bridge (Purify with Maya's Ink Bloom [E] or Spirit Orb [J]!)
  { id: 'c2-cor1', pos: [35.6, 1.6, 0], size: [5.4, 0.85, 4.0], layer: 'fantasy-only', kind: 'corrupted' },
  { id: 'c2-va1', pos: [35.6, 5.2, 0], size: [1.2, 1.2, 1.2], layer: 'fantasy-only', kind: 'vineAnchor' },

  // Bounce pad to high convergence platform
  { id: 'c2-pad1', pos: [40.4, 1.8, 0], size: [2.4, 0.5, 2.4], layer: 'shared', kind: 'bounce', bouncePower: 17.5 },
  { id: 'c2-end', pos: [45.8, 3.4, 0], size: [8.4, 1.2, 6.8], layer: 'shared', kind: 'solid' },
  { id: 'c2-goal', pos: [48.2, 5.6, 0], size: [2.2, 3.8, 2.8], layer: 'shared', kind: 'goal' },
];

export const CH2_COLLECTIBLES: Omit<CollectibleItem, 'collected'>[] = [
  { id: 'c2-p1', title: 'Momentum Equation', pos: [9.4, 2.6, 0], layer: 'scifi-only' },
  { id: 'c2-p2', title: 'Spirit Root Sketch', pos: [15.4, 3.4, 0], layer: 'fantasy-only' },
  { id: 'c2-p3', title: 'Convergence Signal', pos: [44.2, 5.4, 0], layer: 'shared' },
];

export const CH2_DIALOGUES: DialogueZone[] = [
  { id: 'ch2_intro', minX: -2 },
  { id: 'ch2_bloom', minX: 29.5 },
  { id: 'ch2_goal', minX: 41.5 },
];
