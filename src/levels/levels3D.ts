import { PlayableChapterId } from '../core/PhaseShiftManager';
import { LevelSetup3D } from '../core/PhysicsState';
import { CH1_COLLECTIBLES, CH1_DIALOGUES, CH1_PLATFORMS, CH1_SPAWN } from './Chapter01_VaultHeist';
import { CH2_COLLECTIBLES, CH2_DIALOGUES, CH2_PLATFORMS, CH2_SPAWN } from './Chapter02_InkAndStatic';

export const LEVELS_3D: Record<PlayableChapterId, LevelSetup3D> = {
  // CH 1: THE VAULT HEIST
  1: {
    spawn: CH1_SPAWN,
    platforms: CH1_PLATFORMS,
    enemies: [
      { id: 'c1-d1', kind: 'drone', layer: 'scifi-only', pos: [16.5, 3.3, -1], patrolAmp: 2.2, speed: 1.5, hp: 3, maxHp: 3 },
    ],
    collectibles: CH1_COLLECTIBLES,
    dialogueZones: CH1_DIALOGUES,
  },

  // CH 2: INK & STATIC
  2: {
    spawn: CH2_SPAWN,
    platforms: CH2_PLATFORMS,
    enemies: [
      { id: 'c2-d1', kind: 'drone', layer: 'scifi-only', pos: [21.5, 4.0, 0], patrolAmp: 2.5, speed: 1.7, hp: 3, maxHp: 3 },
      { id: 'c2-tb1', kind: 'thornBrute', layer: 'fantasy-only', pos: [30.5, 2.7, 0], patrolAmp: 1.8, speed: 1.2, hp: 4, maxHp: 4 },
    ],
    collectibles: CH2_COLLECTIBLES,
    dialogueZones: CH2_DIALOGUES,
  },

  // CH 3: NEON ROOFTOPS (Gravity Flip, Grapple Chain, Overclock)
  3: {
    spawn: [0, 1.8, 0],
    platforms: [
      { id: 'c3-start', pos: [2.5, 0, 0], size: [9.0, 1.2, 6.4], layer: 'shared', kind: 'solid' },
      { id: 'c3-s1', pos: [10.2, 1.0, 0], size: [4.6, 0.7, 3.6], layer: 'scifi-only', kind: 'solid' },
      { id: 'c3-gn1', pos: [14.8, 4.4, 0], size: [1.2, 1.2, 1.2], layer: 'scifi-only', kind: 'grappleNode' },
      { id: 'c3-f-safe', pos: [14.8, 0.8, 0], size: [4.6, 0.8, 3.6], layer: 'fantasy-only', kind: 'solid' },
      { id: 'c3-mv1', pos: [20.5, 1.8, 0], size: [4.8, 0.7, 3.8], layer: 'scifi-only', kind: 'solid', moving: { axis: 'y', amp: 1.6, speed: 1.5 } },
      { id: 'c3-lg1', pos: [23.8, 3.6, 0], size: [0.55, 4.4, 4.6], layer: 'scifi-only', kind: 'laserGate' },
      { id: 'c3-hub', pos: [27.5, 1.2, 0], size: [7.0, 1.2, 6.4], layer: 'shared', kind: 'solid' },
      { id: 'c3-pad1', pos: [30.0, 1.85, 0], size: [2.2, 0.45, 2.2], layer: 'shared', kind: 'bounce', bouncePower: 17.5 },
      { id: 'c3-s2', pos: [35.0, 3.8, 0], size: [5.4, 0.7, 4.0], layer: 'scifi-only', kind: 'solid' },
      { id: 'c3-end', pos: [42.0, 3.6, 0], size: [8.0, 1.2, 6.6], layer: 'shared', kind: 'solid' },
      { id: 'c3-goal', pos: [44.2, 5.8, 0], size: [2.2, 3.8, 2.8], layer: 'shared', kind: 'goal' },
    ],
    enemies: [
      { id: 'c3-d1', kind: 'drone', layer: 'scifi-only', pos: [14.8, 3.6, 0], patrolAmp: 2.0, speed: 1.8, hp: 3, maxHp: 3 },
      { id: 'c3-d2', kind: 'drone', layer: 'scifi-only', pos: [35.2, 6.2, 0], patrolAmp: 2.2, speed: 2.0, hp: 3, maxHp: 3 },
    ],
    collectibles: [
      { id: 'c3-p1', title: 'Gravity Boots Spec', pos: [10.2, 2.9, 0], layer: 'scifi-only' },
      { id: 'c3-p2', title: 'Paper Starlight', pos: [14.8, 2.5, 0], layer: 'fantasy-only' },
      { id: 'c3-p3', title: 'Overclock Kernel', pos: [35.0, 5.6, 0], layer: 'scifi-only' },
    ],
    dialogueZones: [
      {
        id: 'ch3_intro',
        minX: -2,
        lines: [
          { speaker: 'rayan', text: 'Aether spires above the clouds. Use [E] to grapple-zip, [G] to flip gravity boots, and [R] for Overclock.' },
          { speaker: 'maya', text: 'Watch those fast drones! The rain sparkles like cyan glass up here!' },
        ],
      },
    ],
  },

  // CH 4: THE WHISPERING WOODS (Maya showcase: Wolf Dash, Hawk Glide, Updraft, Ink Bloom)
  4: {
    spawn: [0, 1.8, 0],
    platforms: [
      { id: 'c4-start', pos: [2.5, 0, 0], size: [10.0, 1.2, 6.8], layer: 'shared', kind: 'solid' },
      // Safe tutorial respawn ledge right before the updraft / mid-air Phase-Shift gap!
      { id: 'c4-midair-cp', pos: [8.0, 0.2, 0], size: [5.2, 1.2, 6.2], layer: 'shared', kind: 'solid' },
      { id: 'c4-br1', pos: [5.5, 1.38, 0], size: [2.0, 1.0, 5.4], layer: 'fantasy-only', kind: 'bramble' },
      { id: 'c4-up1', pos: [10.8, 3.2, 0], size: [3.2, 7.6, 4.4], layer: 'fantasy-only', kind: 'updraft' },
      { id: 'c4-f1', pos: [15.4, 2.2, 0], size: [5.0, 0.85, 4.2], layer: 'fantasy-only', kind: 'solid' },
      { id: 'c4-up2', pos: [20.4, 3.6, 0], size: [3.0, 7.6, 4.4], layer: 'fantasy-only', kind: 'updraft' },
      { id: 'c4-hub', pos: [25.5, 2.0, 0], size: [6.8, 1.2, 6.4], layer: 'shared', kind: 'solid' },
      { id: 'c4-cor1', pos: [32.2, 2.2, 0], size: [5.4, 0.85, 4.0], layer: 'fantasy-only', kind: 'corrupted' },
      { id: 'c4-va1', pos: [32.2, 5.8, 0], size: [1.2, 1.2, 1.2], layer: 'fantasy-only', kind: 'vineAnchor' },
      { id: 'c4-end', pos: [39.2, 2.2, 0], size: [8.4, 1.2, 6.8], layer: 'shared', kind: 'solid' },
      { id: 'c4-goal', pos: [41.5, 4.4, 0], size: [2.2, 3.8, 2.8], layer: 'shared', kind: 'goal' },
    ],
    enemies: [
      { id: 'c4-tb1', kind: 'thornBrute', layer: 'fantasy-only', pos: [15.5, 3.7, 0], patrolAmp: 1.5, speed: 1.3, hp: 4, maxHp: 4 },
      { id: 'c4-tb2', kind: 'thornBrute', layer: 'fantasy-only', pos: [38.0, 3.7, 0], patrolAmp: 1.8, speed: 1.4, hp: 4, maxHp: 4 },
    ],
    collectibles: [
      { id: 'c4-p1', title: 'Ethereal Wolf Study', pos: [15.4, 4.1, 0], layer: 'fantasy-only' },
      { id: 'c4-p2', title: 'Hawk Feathers', pos: [20.4, 5.4, 0], layer: 'fantasy-only' },
      { id: 'c4-p3', title: 'Blooming Root', pos: [32.2, 4.0, 0], layer: 'fantasy-only' },
    ],
    dialogueZones: [
      {
        id: 'ch4_intro',
        minX: -2,
        lines: [
          { speaker: 'maya', text: 'Welcome to the Whispering Woods! Use [K] for Wolf Dash through brambles, hold [SPACE] to glide on wind updrafts!' },
          { speaker: 'rayan', text: 'And [E] or [J] unleashes Ink Bloom to purify those corrupted purple bridges.' },
        ],
      },
    ],
  },

  // CH 5: PHASE-JUMP PROTOCOL
  5: {
    spawn: [0, 1.8, 0],
    platforms: [
      { id: 'c5-start', pos: [2.0, 0, 0], size: [8.0, 1.2, 6.4], layer: 'shared', kind: 'solid' },
      { id: 'c5-gn1', pos: [8.5, 4.2, 0], size: [1.2, 1.2, 1.2], layer: 'scifi-only', kind: 'grappleNode' },
      { id: 'c5-va1', pos: [12.5, 4.6, 0], size: [1.2, 1.2, 1.2], layer: 'fantasy-only', kind: 'vineAnchor' },
      { id: 'c5-f1', pos: [13.5, 1.2, 0], size: [5.0, 0.8, 4.0], layer: 'fantasy-only', kind: 'solid' },
      { id: 'c5-s1', pos: [19.8, 1.6, 0], size: [5.0, 0.7, 3.8], layer: 'scifi-only', kind: 'solid' },
      { id: 'c5-lg1', pos: [20.5, 3.8, 0], size: [0.55, 4.0, 3.8], layer: 'scifi-only', kind: 'laserGate' },
      { id: 'c5-up1', pos: [25.6, 3.4, 0], size: [3.2, 7.6, 4.2], layer: 'fantasy-only', kind: 'updraft' },
      { id: 'c5-pad1', pos: [29.6, 1.8, 0], size: [2.4, 0.5, 2.4], layer: 'shared', kind: 'bounce', bouncePower: 17.5 },
      { id: 'c5-cor1', pos: [35.2, 3.6, 0], size: [5.2, 0.8, 4.0], layer: 'fantasy-only', kind: 'corrupted' },
      { id: 'c5-end', pos: [42.0, 3.4, 0], size: [8.0, 1.2, 6.6], layer: 'shared', kind: 'solid' },
      { id: 'c5-goal', pos: [44.2, 5.6, 0], size: [2.2, 3.8, 2.8], layer: 'shared', kind: 'goal' },
    ],
    enemies: [
      { id: 'c5-d1', kind: 'drone', layer: 'scifi-only', pos: [19.8, 4.2, 0], patrolAmp: 2.0, speed: 1.9, hp: 3, maxHp: 3 },
      { id: 'c5-tb1', kind: 'thornBrute', layer: 'fantasy-only', pos: [40.5, 4.9, 0], patrolAmp: 1.8, speed: 1.3, hp: 4, maxHp: 4 },
    ],
    collectibles: [
      { id: 'c5-p1', title: 'Kinetic Swap Note', pos: [13.5, 3.1, 0], layer: 'fantasy-only' },
      { id: 'c5-p2', title: 'Wind Spiral', pos: [25.6, 5.5, 0], layer: 'fantasy-only' },
      { id: 'c5-p3', title: 'Two Halves', pos: [35.2, 5.5, 0], layer: 'fantasy-only' },
    ],
    dialogueZones: [
      {
        id: 'ch5_intro',
        minX: -2,
        lines: [
          { speaker: 'maya', text: 'Zero floor for half a kilometer! Grapple in steel, swap mid-air, catch my vine in ink!' },
          { speaker: 'rayan', text: 'Momentum carries intact across swaps. Don’t hesitate—let’s fly.' },
        ],
      },
    ],
  },

  // CH 6: THE PAPER TRAIN (Speeding 3D Maglev <-> Folded Origami Express!)
  6: {
    spawn: [0, 2.0, 0],
    isMovingTrain: true,
    platforms: [
      // Car 1
      { id: 'c6-car1', pos: [3.0, 0, 0], size: [10.0, 1.5, 5.2], layer: 'shared', kind: 'solid' },
      { id: 'c6-lg1', pos: [6.5, 2.9, 0], size: [0.55, 4.2, 5.0], layer: 'scifi-only', kind: 'laserGate' },
      // Car 2
      { id: 'c6-car2', pos: [15.5, 0.2, 0], size: [10.0, 1.5, 5.2], layer: 'shared', kind: 'solid' },
      { id: 'c6-br1', pos: [16.5, 1.5, 0], size: [2.4, 1.2, 4.8], layer: 'fantasy-only', kind: 'bramble' },
      // Car 3
      { id: 'c6-car3', pos: [28.0, 0.0, 0], size: [10.0, 1.5, 5.2], layer: 'shared', kind: 'solid' },
      { id: 'c6-lg2', pos: [28.0, 2.9, 0], size: [0.55, 4.2, 5.0], layer: 'scifi-only', kind: 'laserGate' },
      { id: 'c6-up1', pos: [34.5, 2.6, 0], size: [2.8, 6.2, 4.4], layer: 'fantasy-only', kind: 'updraft' },
      // Car 4 (Locomotive Engine)
      { id: 'c6-car4', pos: [41.5, 0.4, 0], size: [10.5, 1.6, 5.4], layer: 'shared', kind: 'solid' },
      { id: 'c6-goal', pos: [44.8, 3.0, 0], size: [2.2, 3.8, 2.8], layer: 'shared', kind: 'goal' },
    ],
    enemies: [
      { id: 'c6-d1', kind: 'drone', layer: 'scifi-only', pos: [15.5, 3.4, 0], patrolAmp: 2.8, speed: 2.0, hp: 3, maxHp: 3 },
      { id: 'c6-tb1', kind: 'thornBrute', layer: 'fantasy-only', pos: [40.5, 2.2, 0], patrolAmp: 1.8, speed: 1.4, hp: 4, maxHp: 4 },
    ],
    collectibles: [
      { id: 'c6-p1', title: 'Origami Ticket', pos: [11.5, 2.6, 0], layer: 'shared' },
      { id: 'c6-p2', title: 'Maglev Schematic', pos: [24.0, 2.6, 0], layer: 'scifi-only' },
      { id: 'c6-p3', title: 'Folded Crane', pos: [34.5, 4.2, 0], layer: 'fantasy-only' },
    ],
    dialogueZones: [
      {
        id: 'ch6_intro',
        minX: -2,
        lines: [
          { speaker: 'rayan', text: '310 km/h Maglev express—phase [TAB] through the crimson laser gantries!' },
          { speaker: 'maya', text: 'And watch the brambles on my Origami Express! Hop from car to car!' },
        ],
      },
    ],
  },

  // CH 8: BOSS — THE FIREWALL SENTINEL (3-Phase Dual-Core 3D Boss Arena!)
  8: {
    spawn: [-5.5, 1.8, 0.5],
    allowSync: true,
    startSyncCharge: 55,
    platforms: [
      { id: 'c8-floor', pos: [0, 0, 0], size: [24.0, 1.4, 11.0], layer: 'shared', kind: 'solid' },
      // Flanking high ledges placed behind center sightline (z = -3.4) so 360° TPS camera has a crystal-clear view of the 4.20m Boss!
      { id: 'c8-left', pos: [-8.2, 3.1, -3.4], size: [4.2, 0.7, 3.4], layer: 'shared', kind: 'solid' },
      { id: 'c8-right', pos: [8.2, 3.1, -3.4], size: [4.2, 0.7, 3.4], layer: 'shared', kind: 'solid' },
      { id: 'c8-mid-s', pos: [-3.8, 4.4, -3.8], size: [3.4, 0.55, 2.8], layer: 'scifi-only', kind: 'solid' },
      { id: 'c8-mid-f', pos: [3.8, 4.4, -3.8], size: [3.4, 0.55, 2.8], layer: 'fantasy-only', kind: 'solid' },
      { id: 'c8-padL', pos: [-9.8, 0.9, -1.8], size: [2.2, 0.45, 2.2], layer: 'shared', kind: 'bounce', bouncePower: 16.5 },
      { id: 'c8-padR', pos: [9.8, 0.9, -1.8], size: [2.2, 0.45, 2.2], layer: 'shared', kind: 'bounce', bouncePower: 16.5 },
      { id: 'c8-gn1', pos: [-4.6, 6.8, -2.5], size: [1.1, 1.1, 1.1], layer: 'scifi-only', kind: 'grappleNode' },
      { id: 'c8-va1', pos: [4.6, 6.8, -2.5], size: [1.1, 1.1, 1.1], layer: 'fantasy-only', kind: 'vineAnchor' },
    ],
    boss: {
      kind: 'firewall-sentinel',
      name: 'THE FIREWALL SENTINEL',
      subtitle: 'Act 1 Dual-Core Enforcer',
      pos: [1.2, 2.75, 0],
      scifiHp: 14,
      scifiMaxHp: 14,
      fantasyHp: 14,
      fantasyMaxHp: 14,
    },
    collectibles: [
      { id: 'c8-p1', title: 'Sentinel Log A', pos: [-8.2, 4.7, -3.4], layer: 'scifi-only' },
      { id: 'c8-p2', title: 'Sentinel Rune B', pos: [8.2, 4.7, -3.4], layer: 'fantasy-only' },
      { id: 'c8-p3', title: 'Fractured Key', pos: [0, 6.6, -3.4], layer: 'shared' },
    ],
    dialogueZones: [
      {
        id: 'ch8_intro',
        minX: -12,
        lines: [
          { speaker: 'archivist', text: '[CHORUS] Anomaly pair located. Deploying Firewall Sentinel: Dual-Core Enforcer.' },
          { speaker: 'rayan', text: 'Hit [J] or Parry [K] in SCIFI to crack its STEEL core—then [TAB] to shatter its INK core as Maya!' },
        ],
      },
    ],
  },

  // CH 44: ACT 6 SHOWCASE — THE PHOENIX FORGE (SYNC MODE & INK-PLASMA EDGE!)
  44: {
    spawn: [-8.0, 1.8, 0],
    allowSync: true,
    startSyncCharge: 100,
    isForge: true,
    platforms: [
      { id: 'c44-start', pos: [-6.5, 0, 0], size: [8.0, 1.3, 6.8], layer: 'shared', kind: 'solid' },
      { id: 'c44-lava', pos: [0.5, -1.6, 0], size: [8.0, 0.8, 6.8], layer: 'shared', kind: 'lava' },
      { id: 'c44-s1', pos: [-0.8, 1.2, 0], size: [3.6, 0.7, 3.6], layer: 'scifi-only', kind: 'solid' },
      { id: 'c44-f1', pos: [2.8, 2.0, 0], size: [3.6, 0.7, 3.6], layer: 'fantasy-only', kind: 'solid' },
      { id: 'c44-arena', pos: [12.5, 0, 0], size: [17.0, 1.4, 7.8], layer: 'shared', kind: 'solid' },
      { id: 'c44-al', pos: [8.0, 3.2, 0], size: [3.6, 0.65, 3.2], layer: 'shared', kind: 'solid' },
      { id: 'c44-ar', pos: [17.0, 3.2, 0], size: [3.6, 0.65, 3.2], layer: 'shared', kind: 'solid' },
      { id: 'c44-pad', pos: [12.5, 0.9, 0], size: [2.4, 0.45, 2.4], layer: 'shared', kind: 'bounce', bouncePower: 16.5 },
    ],
    boss: {
      kind: 'twin-warden',
      name: 'THE TWIN WARDEN ECHO',
      subtitle: 'Act 6 Mirror Construct',
      pos: [13.5, 2.75, 0],
      scifiHp: 18,
      scifiMaxHp: 18,
      fantasyHp: 18,
      fantasyMaxHp: 18,
    },
    collectibles: [
      { id: 'c44-p1', title: 'Forged Alloy', pos: [-0.8, 2.9, 0], layer: 'scifi-only' },
      { id: 'c44-p2', title: 'Phoenix Feather', pos: [2.8, 3.8, 0], layer: 'fantasy-only' },
      { id: 'c44-p3', title: 'Sync Covenant', pos: [12.5, 5.8, 0], layer: 'shared' },
    ],
    dialogueZones: [
      {
        id: 'ch44_intro',
        minX: -12,
        lines: [
          { speaker: 'maya', text: 'The Phoenix Forge! Press [F] to trigger SYNC MODE — both realities lock solid!' },
          { speaker: 'rayan', text: 'Ink-Plasma Edge armed. Every slash damages both Steel & Ink cores at once!' },
        ],
      },
    ],
  },
};
