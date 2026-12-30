import { PlatformBox, CollectibleItem, DialogueZone } from '../core/PhysicsState';

export const CH1_SPAWN: [number, number, number] = [0, 1.8, 0];

export const CH1_PLATFORMS: Omit<PlatformBox, 'basePos'>[] = [
  // Shared Aether Corp Vault Entry Deck
  { id: 'c1-start', pos: [3, 0, 0], size: [11, 1.2, 6.5], layer: 'shared', kind: 'solid' },

  // Amber hack node + Laser Gate #1 (hack with Katana [J] OR phase-shift [TAB] to bypass!)
  { id: 'c1-hack1', pos: [4.2, 1.9, 1.4], size: [1.3, 1.3, 1.3], layer: 'scifi-only', kind: 'hackNode', targetId: 'c1-lg1' },
  { id: 'c1-lg1', pos: [7.6, 2.7, 0], size: [0.6, 4.4, 6.2], layer: 'scifi-only', kind: 'laserGate' },

  // Dual-Layer Chasm: Sci-Fi neon bridge on right, Fantasy giant glowing root ahead
  { id: 'c1-s-bridge', pos: [12.8, 0.3, -1.2], size: [5.6, 0.7, 3.2], layer: 'scifi-only', kind: 'solid' },
  { id: 'c1-f-root1', pos: [16.8, 1.0, 1.1], size: [5.4, 0.85, 3.4], layer: 'fantasy-only', kind: 'solid' },

  // Mid Checkpoint Server Hub
  { id: 'c1-hub', pos: [23.2, 0.4, 0], size: [6.4, 1.2, 6.4], layer: 'shared', kind: 'solid' },
  // Fractured Laser Gate #2 blocking the hub — disappear cleanly in FANTASY!
  { id: 'c1-lg2', pos: [25.6, 3.0, 0], size: [0.6, 4.4, 6.2], layer: 'scifi-only', kind: 'laserGate' },

  // Grapple Node (SCIFI) & Spirit Vine Anchor (FANTASY) over abyss
  { id: 'c1-gn1', pos: [29.4, 4.6, -1.0], size: [1.2, 1.2, 1.2], layer: 'scifi-only', kind: 'grappleNode' },
  { id: 'c1-va1', pos: [31.6, 4.6, 1.0], size: [1.2, 1.2, 1.2], layer: 'fantasy-only', kind: 'vineAnchor' },

  // Safety stepping bridge under grapple for relaxed testing
  { id: 'c1-f-safe', pos: [30.4, 0.8, 0], size: [4.6, 0.8, 4.0], layer: 'fantasy-only', kind: 'solid' },

  // Archivist Extraction Deck & Exit Rift Portal to Chapter 2
  { id: 'c1-end', pos: [37.5, 0.6, 0], size: [8.8, 1.2, 6.8], layer: 'shared', kind: 'solid' },
  { id: 'c1-goal', pos: [40.2, 2.8, 0], size: [2.2, 3.8, 2.8], layer: 'shared', kind: 'goal' },
];

export const CH1_COLLECTIBLES: Omit<CollectibleItem, 'collected'>[] = [
  { id: 'c1-p1', title: 'Sub-Level 9 Clearance', pos: [4.2, 2.0, -1.6], layer: 'scifi-only' },
  { id: 'c1-p2', title: 'First Watercolor Leaf', pos: [16.8, 2.8, 1.1], layer: 'fantasy-only' },
  { id: 'c1-p3', title: 'Archivist Telemetry', pos: [36.2, 2.6, 0], layer: 'shared' },
];

export const CH1_DIALOGUES: DialogueZone[] = [
  { id: 'ch1_intro', minX: -2 },
  { id: 'ch1_fracture', minX: 6.2 },
  { id: 'ch1_archivist', minX: 32 },
];
