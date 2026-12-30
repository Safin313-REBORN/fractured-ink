import { audioEngine } from './AudioEngine';
import { emitContactSparks, emitJumpGhost, emitSmokePuff } from './CombatVFXBridge';
import { BossHUD, DialogueEntry, Reality } from './PhaseShiftManager';
import { timeScaleManager } from './TimeScaleManager';

export type CollisionLayer = 'shared' | 'scifi-only' | 'fantasy-only';

export type PlatformKind =
  | 'solid'
  | 'laserGate'
  | 'bramble'
  | 'hackNode'
  | 'corrupted'
  | 'grappleNode'
  | 'vineAnchor'
  | 'bounce'
  | 'updraft'
  | 'lava'
  | 'goal';

export interface PlatformBox {
  id: string;
  pos: [number, number, number];
  basePos: [number, number, number];
  size: [number, number, number];
  layer: CollisionLayer;
  kind: PlatformKind;
  targetId?: string;
  moving?: { axis: 'x' | 'y' | 'z'; amp: number; speed: number; phase?: number };
  disabled?: boolean;
  purified?: boolean;
  bouncePower?: number;
}

export interface Enemy3D {
  id: string;
  kind: 'drone' | 'thornBrute';
  layer: CollisionLayer;
  pos: [number, number, number];
  basePos: [number, number, number];
  patrolAmp: number;
  speed: number;
  hp: number;
  maxHp: number;
  fireTimer: number;
  hitFlash: number;
  alive: boolean;
}

export interface Boss3D {
  kind: 'firewall-sentinel' | 'twin-warden';
  name: string;
  subtitle: string;
  pos: [number, number, number];
  basePos: [number, number, number];
  scifiHp: number;
  scifiMaxHp: number;
  fantasyHp: number;
  fantasyMaxHp: number;
  phase: number;
  attackTimer: number;
  telegraph: number;
  hitFlash: number;
  stateLabel: string;
}

export interface CollectibleItem {
  id: string;
  title: string;
  pos: [number, number, number];
  layer: CollisionLayer;
  collected: boolean;
}

export interface DialogueZone {
  id: string;
  minX: number;
  lines?: DialogueEntry[];
}

export interface Projectile3D {
  id: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  fromPlayer: boolean;
  layer: CollisionLayer;
  color: string;
  damage: number;
  isWave?: boolean;
}

export type LocomotionState = 'idle' | 'walk' | 'run' | 'jump' | 'fall' | 'land';

export interface InputSnapshot {
  moveForward: number;
  moveRight: number;
  moveX: number;
  moveZ: number;
  orbitDeltaX: number;
  orbitDeltaY: number;
  wheelDelta: number;
  pointerLocked: boolean;
  jumpPressed: boolean;
  jumpHeld: boolean;
  sprintHeld?: boolean;
  sprintPressed?: boolean;
  cameraLooked?: boolean;
  lookOffsetX?: number;
  lookOffsetY?: number;
  attackPressed: boolean;
  secondaryPressed: boolean;
  interactPressed: boolean;
  specialPressed: boolean;
  gravityPressed: boolean;
}

export const PLAYER_RADIUS = 0.42;
export const PLAYER_HEIGHT = 1.80;

/**
 * Mutable 60Hz PhysicsState singleton.
 * Lives outside React state so R3F useFrame runs at rock-solid 60 FPS with zero GC churn.
 */
export const physicsState = {
  pos: { x: 0, y: 1.5, z: 0 },
  vel: { x: 0, y: 0, z: 0 },
  facingYaw: Math.PI / 2,
  targetYaw: Math.PI / 2,
  turnRate: 0,
  cameraYaw: Math.PI / 2,
  cameraPitch: 0.24,
  cameraArmDist: 5.6,
  locomotionState: 'idle' as LocomotionState,
  locomotionCyclePhase: 0,
  landTimer: 0,
  lastAirVelY: 0,
  grounded: true,
  jumpsLeft: 2,
  coyoteTimer: 0,
  jumpBuffer: 0,
  gravityInverted: false,

  spawn: { x: 0, y: 1.5, z: 0 },
  checkpoint: { x: 0, y: 1.5, z: 0 },

  // Combat & ability timers
  hp: 6,
  overclock: 100,
  overclockTimer: 0,
  katanaCharge: 100,
  slashTimer: 0,
  slashCooldown: 0,
  parryTimer: 0,
  parryCooldown: 0,
  spiritEnergy: 100,
  wolfTimer: 0,
  wolfCooldown: 0,
  hawkActive: false,
  shieldActive: false,
  shieldCooldown: 0,
  inkBloomPulse: 0,
  inkBloomPos: { x: 0, y: 0, z: 0 },
  invulnTimer: 0,

  // Sync Mode timers
  allowSync: false,
  syncCharge: 0,
  syncActive: false,
  syncTimeLeft: 0,

  // Grapple / Vine
  grappleActive: false,
  grappleTimer: 0,
  grappleTarget: null as { x: number; y: number; z: number } | null,

  // Visual flags
  isMovingTrain: false,
  isForge: false,
  chapterId: 1,
  tutorialSlowMoTimer: 0,
  tutorialSlowMoFired: false,
  time: 0,
  elapsedSec: 0,
  simDt: 0.016,
  vfxDt: 0.016,
  worldTimeScale: 1.0,
  slowMoAmount: 0.0,
  cameraShake: 0,
  shiftKickTimer: 0,
  fovBoostTimer: 0,
  chromaPulseTimer: 0,
  landImpactKick: 0,
  slashCombo: 0,
  slashComboWindow: 0,
  aerialFlipTimer: 0,
  rollTimer: 0,
  skidTimer: 0,
  prevHorizSpeed: 0,
  cinematicIntroTimer: 0,
  cinematicIntroDuration: 2.6,
  cinematicIntroKind: null as 'chapter' | 'boss' | null,
  walkCycle: 0,
  failed: false,

  // World registries
  platforms: [] as PlatformBox[],
  enemies: [] as Enemy3D[],
  boss: null as Boss3D | null,
  collectibles: [] as CollectibleItem[],
  dialogueZones: [] as DialogueZone[],
  projectiles: [] as Projectile3D[],
};

let nextProjId = 1;

export interface LevelSetup3D {
  spawn: [number, number, number];
  allowSync?: boolean;
  startSyncCharge?: number;
  isMovingTrain?: boolean;
  isForge?: boolean;
  platforms: Omit<PlatformBox, 'basePos'>[];
  enemies?: Omit<Enemy3D, 'basePos' | 'hitFlash' | 'alive' | 'fireTimer'>[];
  boss?: Omit<Boss3D, 'basePos' | 'phase' | 'attackTimer' | 'telegraph' | 'hitFlash' | 'stateLabel'> | null;
  collectibles: Omit<CollectibleItem, 'collected'>[];
  dialogueZones: DialogueZone[];
}

export function registerLevel3D(setup: LevelSetup3D): void {
  physicsState.pos = { x: setup.spawn[0], y: setup.spawn[1], z: setup.spawn[2] };
  physicsState.vel = { x: 0, y: 0, z: 0 };
  physicsState.facingYaw = Math.PI / 2;
  physicsState.targetYaw = Math.PI / 2;
  physicsState.turnRate = 0;
  physicsState.cameraYaw = Math.PI / 2;
  physicsState.cameraPitch = 0.24;
  physicsState.cameraArmDist = 5.6;
  physicsState.locomotionState = 'idle';
  physicsState.locomotionCyclePhase = 0;
  physicsState.landTimer = 0;
  physicsState.lastAirVelY = 0;
  physicsState.grounded = false;
  physicsState.jumpsLeft = 2;
  physicsState.coyoteTimer = 0;
  physicsState.jumpBuffer = 0;
  physicsState.gravityInverted = false;
  physicsState.spawn = { x: setup.spawn[0], y: setup.spawn[1], z: setup.spawn[2] };
  physicsState.checkpoint = { x: setup.spawn[0], y: setup.spawn[1], z: setup.spawn[2] };

  physicsState.hp = 6;
  physicsState.overclock = 100;
  physicsState.overclockTimer = 0;
  physicsState.katanaCharge = 100;
  physicsState.slashTimer = 0;
  physicsState.slashCooldown = 0;
  physicsState.parryTimer = 0;
  physicsState.parryCooldown = 0;
  physicsState.spiritEnergy = 100;
  physicsState.wolfTimer = 0;
  physicsState.wolfCooldown = 0;
  physicsState.hawkActive = false;
  physicsState.shieldActive = false;
  physicsState.shieldCooldown = 0;
  physicsState.inkBloomPulse = 0;
  physicsState.invulnTimer = 2.0; // Generous spawn protection during intro framing
  physicsState.grappleActive = false;
  physicsState.grappleTimer = 0;
  physicsState.grappleTarget = null;
  physicsState.failed = false;

  physicsState.allowSync = Boolean(setup.allowSync);
  physicsState.syncCharge = setup.startSyncCharge ?? 0;
  physicsState.syncActive = false;
  physicsState.syncTimeLeft = 0;
  physicsState.isMovingTrain = Boolean(setup.isMovingTrain);
  physicsState.isForge = Boolean(setup.isForge);
  physicsState.tutorialSlowMoTimer = 0;
  physicsState.tutorialSlowMoFired = false;

  physicsState.elapsedSec = 0;
  physicsState.simDt = 0.016;
  physicsState.vfxDt = 0.016;
  physicsState.worldTimeScale = 1.0;
  physicsState.slowMoAmount = 0.0;
  physicsState.cameraShake = 0;
  physicsState.shiftKickTimer = 0;
  physicsState.fovBoostTimer = 0;
  physicsState.chromaPulseTimer = 0;
  physicsState.landImpactKick = 0;
  physicsState.slashCombo = 0;
  physicsState.slashComboWindow = 0;
  physicsState.aerialFlipTimer = 0;
  physicsState.rollTimer = 0;
  physicsState.skidTimer = 0;
  physicsState.prevHorizSpeed = 0;
  physicsState.cinematicIntroKind = setup.boss ? 'boss' : 'chapter';
  physicsState.cinematicIntroDuration = setup.boss ? 3.6 : 2.6;
  physicsState.cinematicIntroTimer = physicsState.cinematicIntroDuration;

  physicsState.platforms = setup.platforms.map((p) => ({
    ...p,
    pos: [...p.pos] as [number, number, number],
    basePos: [...p.pos] as [number, number, number],
  }));

  physicsState.enemies = (setup.enemies ?? []).map((e) => ({
    ...e,
    pos: [...e.pos] as [number, number, number],
    basePos: [...e.pos] as [number, number, number],
    fireTimer: 3.2 + Math.random() * 0.8,
    hitFlash: 0,
    alive: true,
  }));

  physicsState.boss = setup.boss
    ? {
        ...setup.boss,
        pos: [...setup.boss.pos] as [number, number, number],
        basePos: [...setup.boss.pos] as [number, number, number],
        phase: 1,
        attackTimer: 3.4,
        telegraph: 0,
        hitFlash: 0,
        stateLabel: 'DUAL-CORE STANDBY',
      }
    : null;

  physicsState.collectibles = setup.collectibles.map((c) => ({ ...c, collected: false }));
  physicsState.dialogueZones = setup.dialogueZones;
  physicsState.projectiles = [];
}

export function respawnAtCheckpoint3D(): void {
  const s = physicsState;
  s.pos = { ...s.checkpoint };
  s.vel = { x: 0, y: 0, z: 0 };
  s.hp = 6;
  s.invulnTimer = 2.0;
  s.gravityInverted = false;
  s.grappleActive = false;
  s.cinematicIntroTimer = 0;
  s.shiftKickTimer = 0;
  s.chromaPulseTimer = 0;
  s.fovBoostTimer = 0;
  s.landImpactKick = 0;
  s.slashCombo = 0;
  s.slashComboWindow = 0;
  s.aerialFlipTimer = 0;
  s.rollTimer = 0;
  s.skidTimer = 0;
  s.prevHorizSpeed = 0;
  s.failed = false;
  s.projectiles = [];
}

export function isLayerActive(layer: CollisionLayer, reality: Reality): boolean {
  if (reality === 'SYNC' || layer === 'shared') return true;
  if (layer === 'scifi-only') return reality === 'SCIFI';
  return reality === 'FANTASY';
}

export function isPlatformSolid(p: PlatformBox, reality: Reality): boolean {
  if (p.disabled) return false;
  if (!isLayerActive(p.layer, reality)) return false;
  if (p.kind === 'corrupted') return Boolean(p.purified);
  return p.kind === 'solid' || p.kind === 'bounce';
}

export interface GroundSample {
  y: number;
  nx: number;
  ny: number;
  nz: number;
  found: boolean;
}

/**
 * Analytical downward ground surface query for Pillar 2 Two-Bone Foot IK
 * and Pillar 4 Contact Spark real ground-bounce physics (zero allocations).
 */
export function sampleGroundSurface(
  x: number,
  z: number,
  refY: number,
  reality: Reality,
  maxDrop = 3.5
): GroundSample {
  let bestY = -999;
  let found = false;
  const platforms = physicsState.platforms;
  for (let i = 0; i < platforms.length; i++) {
    const p = platforms[i];
    if (!isPlatformSolid(p, reality)) continue;
    const hw = p.size[0] * 0.5;
    const hd = p.size[2] * 0.5;
    if (x < p.pos[0] - hw || x > p.pos[0] + hw || z < p.pos[2] - hd || z > p.pos[2] + hd) continue;
    const top = p.pos[1] + p.size[1] * 0.5;
    if (top <= refY + 0.55 && top >= refY - maxDrop && top > bestY) {
      bestY = top;
      found = true;
    }
  }
  return { y: found ? bestY : refY, nx: 0, ny: 1, nz: 0, found };
}

export function resolveSwapUnstuck(reality: Reality): void {
  const s = physicsState;
  for (const p of s.platforms) {
    if (!isPlatformSolid(p, reality)) continue;
    const minX = p.pos[0] - p.size[0] * 0.5 - PLAYER_RADIUS;
    const maxX = p.pos[0] + p.size[0] * 0.5 + PLAYER_RADIUS;
    const minZ = p.pos[2] - p.size[2] * 0.5 - PLAYER_RADIUS;
    const maxZ = p.pos[2] + p.size[2] * 0.5 + PLAYER_RADIUS;
    const minY = p.pos[1] - p.size[1] * 0.5;
    const maxY = p.pos[1] + p.size[1] * 0.5;
    if (s.pos.x > minX && s.pos.x < maxX && s.pos.z > minZ && s.pos.z < maxZ && s.pos.y < maxY && s.pos.y + PLAYER_HEIGHT > minY) {
      const pushUp = maxY - s.pos.y;
      if (pushUp > 0 && pushUp < 2.2) {
        s.pos.y = maxY + 0.02;
        if (s.vel.y < 0) s.vel.y = 0;
      }
    }
  }
}

export function findNearestAnchor(reality: Reality): PlatformBox | null {
  const s = physicsState;
  let best: PlatformBox | null = null;
  let bestDist = 12.5;
  for (const p of s.platforms) {
    if (!isLayerActive(p.layer, reality)) continue;
    if (reality === 'SCIFI' && p.kind !== 'grappleNode') continue;
    if (reality === 'FANTASY' && p.kind !== 'vineAnchor') continue;
    if (reality === 'SYNC' && p.kind !== 'grappleNode' && p.kind !== 'vineAnchor') continue;
    const d = Math.hypot(p.pos[0] - s.pos.x, p.pos[1] - (s.pos.y + 1.0), p.pos[2] - s.pos.z);
    if (d < bestDist && d > 1.8) {
      bestDist = d;
      best = p;
    }
  }
  return best;
}

export interface PhysicsCallbacks {
  onToast: (msg: string) => void;
  onCollectPage: (id: string, title: string) => void;
  onDialogueZone: (id: string, lines?: DialogueEntry[]) => void;
  onGoalReached: () => void;
  onPlayerDied: () => void;
  onSyncEnded: () => void;
  isDialogueActive?: boolean;
  chapter?: number;
  skipTutorial?: boolean;
  onTutorialStep?: (stepId: string) => void;
  onTutorialSlowMo?: (active: boolean) => void;
}

export function getBossHud(): BossHUD | null {
  const b = physicsState.boss;
  if (!b) return null;
  return {
    name: b.name,
    subtitle: b.subtitle,
    scifiHp: Math.max(0, Math.ceil(b.scifiHp)),
    scifiMaxHp: b.scifiMaxHp,
    fantasyHp: Math.max(0, Math.ceil(b.fantasyHp)),
    fantasyMaxHp: b.fantasyMaxHp,
    phase: b.phase,
    stateLabel: b.stateLabel,
  };
}

export function stepPlayerPhysics(
  dt: number,
  input: InputSnapshot,
  reality: Reality,
  cb: PhysicsCallbacks
): void {
  const s = physicsState;
  if (s.failed) return;

  s.time += dt;
  s.elapsedSec += dt;

  const isSci = reality === 'SCIFI';
  const isFan = reality === 'FANTASY';
  const isSync = reality === 'SYNC';

  // Auto-expiring slow-mo highlight for Ch 2 first Phase-Shift gap (never soft-locks!)
  if (s.tutorialSlowMoTimer > 0) {
    s.tutorialSlowMoTimer = Math.max(0, s.tutorialSlowMoTimer - dt);
    if (s.tutorialSlowMoTimer <= 0 && cb.onTutorialSlowMo) {
      cb.onTutorialSlowMo(false);
    }
  }
  const worldScale = s.tutorialSlowMoTimer > 0 ? 0.22 : s.overclockTimer > 0 ? 0.3 : 1.0;
  const wdt = dt * worldScale;

  audioEngine.setOverclock(s.overclockTimer > 0);

  // Sync charge & active decay
  if (s.syncActive) {
    s.syncTimeLeft -= dt;
    s.syncCharge = Math.max(0, (s.syncTimeLeft / 9.0) * 100);
    if (s.syncTimeLeft <= 0) {
      s.syncActive = false;
      cb.onSyncEnded();
    }
  } else if (s.allowSync) {
    s.syncCharge = Math.min(100, s.syncCharge + dt * 5.0);
  }

  // Update moving platforms
  for (const p of s.platforms) {
    if (p.moving) {
      const off = Math.sin(s.time * p.moving.speed + (p.moving.phase ?? 0)) * p.moving.amp;
      if (p.moving.axis === 'x') p.pos[0] = p.basePos[0] + off;
      else if (p.moving.axis === 'y') p.pos[1] = p.basePos[1] + off;
      else p.pos[2] = p.basePos[2] + off;
    }
  }

  // Timers
  s.slashTimer = Math.max(0, s.slashTimer - dt);
  s.slashCooldown = Math.max(0, s.slashCooldown - dt);
  s.parryTimer = Math.max(0, s.parryTimer - dt);
  s.parryCooldown = Math.max(0, s.parryCooldown - dt);
  s.wolfTimer = Math.max(0, s.wolfTimer - dt);
  s.wolfCooldown = Math.max(0, s.wolfCooldown - dt);
  s.shieldCooldown = Math.max(0, s.shieldCooldown - dt);
  s.inkBloomPulse = Math.max(0, s.inkBloomPulse - dt);
  s.invulnTimer = Math.max(0, s.invulnTimer - dt);
  s.cameraShake = Math.max(0, s.cameraShake - dt * 2.5);
  s.shiftKickTimer = Math.max(0, s.shiftKickTimer - dt);
  s.fovBoostTimer = Math.max(0, s.fovBoostTimer - dt);
  s.chromaPulseTimer = Math.max(0, s.chromaPulseTimer - dt);
  s.landImpactKick = Math.max(0, s.landImpactKick - dt * 3.8);
  s.slashComboWindow = Math.max(0, s.slashComboWindow - dt);
  if (s.slashComboWindow <= 0 && s.slashTimer <= 0) s.slashCombo = 0;
  s.aerialFlipTimer = Math.max(0, s.aerialFlipTimer - dt);
  s.rollTimer = Math.max(0, s.rollTimer - dt);
  s.skidTimer = Math.max(0, s.skidTimer - dt);

  if (s.cinematicIntroTimer > 0) {
    s.cinematicIntroTimer = Math.max(0, s.cinematicIntroTimer - dt);
    if (
      Math.abs(input.moveForward) > 0.1 ||
      Math.abs(input.moveRight) > 0.1 ||
      input.jumpPressed ||
      input.attackPressed
    ) {
      s.cinematicIntroTimer = 0;
    }
  }

  if (s.overclockTimer > 0) s.overclockTimer = Math.max(0, s.overclockTimer - dt);
  else s.overclock = Math.min(100, s.overclock + dt * 16);
  s.katanaCharge = Math.min(100, s.katanaCharge + dt * 26);
  s.spiritEnergy = Math.min(100, s.spiritEnergy + dt * 18);

  // Gravity flip (Rayan [G] in SCIFI)
  if (input.gravityPressed && (isSci || isSync)) {
    s.gravityInverted = !s.gravityInverted;
    s.grounded = false;
    s.vel.y = s.gravityInverted ? 7.5 : -6.0;
    cb.onToast(s.gravityInverted ? 'GRAVITY BOOTS INVERTED' : 'GRAVITY NORMALIZED');
    audioEngine.sfxShift('SCIFI');
    if (cb.chapter === 3) cb.onTutorialStep?.('c3_gravity');
  }

  // Grapple / Vine zip / Ink Bloom [E]
  if (input.interactPressed) {
    const anchor = findNearestAnchor(reality);
    if (anchor) {
      s.grappleActive = true;
      s.grappleTimer = 0.52;
      s.grappleTarget = { x: anchor.pos[0], y: anchor.pos[1], z: anchor.pos[2] };
      s.grounded = false;
      s.fovBoostTimer = Math.max(s.fovBoostTimer, 0.35);
      emitJumpGhost(s.pos.x, s.pos.y, s.pos.z, s.facingYaw, reality, 'dash');
      emitSmokePuff(s.pos.x, s.pos.y + 0.5, s.pos.z, 0, 0.6, 0, isSci ? '#67e8f9' : '#6ee7b7', 0.85);
      audioEngine.sfxJump(true);
      cb.onToast(isSci ? 'GRAPPLE WIRE LAUNCHED!' : 'SPIRIT VINE CONJURED!');
    } else if (isFan || isSync) {
      triggerInkBloom(cb);
    }
  }

  // Primary Attack [J]: 3-Hit Katana Combo (SCIFI), Spirit Orb (FANTASY), Ink-Plasma Wave (SYNC!)
  if (input.attackPressed && s.slashCooldown <= 0) {
    if (s.slashComboWindow > 0) s.slashCombo = (s.slashCombo + 1) % 3;
    else s.slashCombo = 0;
    s.slashComboWindow = 0.78;
    s.slashTimer = 0.24;
    s.slashCooldown = isSync ? 0.16 : 0.21;
    audioEngine.sfxAttack(isSci || isSync);
    if (cb.chapter === 3) cb.onTutorialStep?.('c3_katana');
    if (cb.chapter === 4) cb.onTutorialStep?.('c4_staff');

    const dirX = Math.sin(s.facingYaw);
    const dirZ = Math.cos(s.facingYaw);

    // Finisher lunge impulse on Hit 3!
    if (s.slashCombo === 2 && (isSci || isSync)) {
      s.vel.x += dirX * 5.2;
      s.vel.z += dirZ * 5.2;
      s.fovBoostTimer = Math.max(s.fovBoostTimer, 0.22);
      emitSmokePuff(s.pos.x, s.pos.y + 0.65, s.pos.z, -dirX * 1.6, 0.4, -dirZ * 1.6, '#67e8f9', 0.75);
    }

    if (isSci || isSync) {
      s.katanaCharge = Math.max(0, s.katanaCharge - 15);
      // Hack amber nodes
      for (const p of s.platforms) {
        if (p.kind === 'hackNode' && !p.purified && isLayerActive(p.layer, reality)) {
          if (Math.hypot(p.pos[0] - s.pos.x, p.pos[1] - (s.pos.y + 1), p.pos[2] - s.pos.z) < 4.5) {
            p.purified = true;
            if (p.targetId) {
              const target = s.platforms.find((t) => t.id === p.targetId);
              if (target) target.disabled = true;
            }
            emitContactSparks(p.pos[0], p.pos[1], p.pos[2], -dirX, 0.5, -dirZ, 110, 'steel');
            timeScaleManager.triggerHitStop(3);
            s.cameraShake = 0.35;
            audioEngine.sfxSteelClash();
            cb.onToast('TERMINAL HACKED — LASER GATE OFFLINE!');
          }
        }
      }
      // Melee enemies & boss
      const range = isSync ? 4.8 : 3.8;
      const dmg = (isSync ? 4 : 2) + (s.slashCombo === 2 ? 1 : 0);
      let struckAny = false;
      for (const e of s.enemies) {
        if (!e.alive || !isLayerActive(e.layer, reality)) continue;
        if (Math.hypot(e.pos[0] - s.pos.x, e.pos[1] - (s.pos.y + 1), e.pos[2] - s.pos.z) < range) {
          damageEnemy(e, dmg);
          emitContactSparks(e.pos[0], e.pos[1], e.pos[2], -dirX, 0.55, -dirZ, 110, isSync ? 'sync' : 'steel');
          struckAny = true;
        }
      }
      if (s.boss && Math.hypot(s.boss.pos[0] - s.pos.x, s.boss.pos[1] - (s.pos.y + 1), s.boss.pos[2] - s.pos.z) < range + 2.4) {
        damageBoss(dmg, isSync ? 'SYNC' : 'SCIFI', cb);
        emitContactSparks(
          (s.pos.x + s.boss.pos[0]) * 0.5,
          s.pos.y + 1.15,
          (s.pos.z + s.boss.pos[2]) * 0.5,
          -dirX, 0.65, -dirZ, 135, isSync ? 'sync' : 'steel'
        );
        struckAny = true;
      }
      if (struckAny) {
        timeScaleManager.triggerHitStop(3);
        audioEngine.sfxSteelClash();
        if (s.slashCombo === 2) {
          timeScaleManager.triggerSpeedRamp(0.24, 0.28, 1.25, 0.20);
        }
      }
      // In SYNC Mode, unleash a huge Ink-Plasma Edge wave!
      if (isSync) {
        s.projectiles.push({
          id: nextProjId++,
          x: s.pos.x + dirX * 1.1,
          y: s.pos.y + 1.1,
          z: s.pos.z + dirZ * 1.1,
          vx: dirX * 26,
          vy: 0,
          vz: dirZ * 26,
          life: 1.3,
          fromPlayer: true,
          layer: 'shared',
          color: '#fbbf24',
          damage: 3.5,
          isWave: true,
        });
      }
    } else {
      // Maya ranged emerald-gold Spirit Orb
      s.projectiles.push({
        id: nextProjId++,
        x: s.pos.x + dirX * 0.9,
        y: s.pos.y + 1.15,
        z: s.pos.z + dirZ * 0.9,
        vx: dirX * 23,
        vy: 0,
        vz: dirZ * 23,
        life: 1.6,
        fromPlayer: true,
        layer: 'fantasy-only',
        color: '#34d399',
        damage: 2,
      });
      triggerInkBloom(cb);
    }
  }

  // Secondary [K]: Plasma Parry (SCIFI/SYNC) or Ethereal Wolf Dash (FANTASY)
  if (input.secondaryPressed) {
    if (isSci || isSync) {
      if (s.parryCooldown <= 0) {
        s.parryTimer = 0.34;
        s.parryCooldown = 0.5;
        audioEngine.sfxParry();
        cb.onToast('PLASMA PARRY ACTIVE');
        if (cb.chapter === 3) cb.onTutorialStep?.('c3_parry');
      }
    } else if (s.wolfCooldown <= 0) {
      s.wolfTimer = 0.28;
      s.wolfCooldown = 0.68;
      s.invulnTimer = 0.34;
      s.fovBoostTimer = Math.max(s.fovBoostTimer, 0.35);
      emitJumpGhost(s.pos.x, s.pos.y, s.pos.z, s.facingYaw, reality, 'dash');
      for (let i = 0; i < 4; i++) {
        emitSmokePuff(s.pos.x, s.pos.y + 0.35 + i * 0.14, s.pos.z, (Math.random() - 0.5) * 1.6, 0.5, (Math.random() - 0.5) * 1.6, '#6ee7b7', 0.72);
      }
      s.vel.x = Math.sin(s.facingYaw) * 19;
      s.vel.z = Math.cos(s.facingYaw) * 19;
      audioEngine.sfxJump(true);
      cb.onToast('ETHEREAL WOLF DASH!');
      if (cb.chapter === 4) cb.onTutorialStep?.('c4_wolf');
    }
  }

  // Special [R]: Overclock (SCIFI) / Spirit Shield (FANTASY/SYNC)
  if (input.specialPressed) {
    if (isSci && s.overclock >= 40 && s.overclockTimer <= 0) {
      s.overclock -= 40;
      s.overclockTimer = 3.0;
      cb.onToast('OVERCLOCK ENGAGED — 30% TIME DILATION');
      if (cb.chapter === 3) cb.onTutorialStep?.('c3_overclock');
    } else if ((isFan || isSync) && s.spiritEnergy >= 35 && s.shieldCooldown <= 0) {
      s.spiritEnergy -= 35;
      s.shieldActive = true;
      s.shieldCooldown = 1.4;
      audioEngine.sfxBloom();
      cb.onToast('SPIRIT SHIELD CONJURED');
      if (cb.chapter === 4) cb.onTutorialStep?.('c4_shield');
    }
  }

  // 360° Orbit Camera angle update (unclamped yaw, pitch clamped -25°..+65°; NEVER reset on Phase-Shift!)
  const ORBIT_SENS = 0.0034;
  if (input.orbitDeltaX !== 0 || input.orbitDeltaY !== 0) {
    s.cameraYaw -= input.orbitDeltaX * ORBIT_SENS;
    s.cameraPitch = Math.max(-0.28, Math.min(1.08, s.cameraPitch + input.orbitDeltaY * ORBIT_SENS));
  }

  // Camera-relative 360° movement basis vectors
  const fwdX = Math.sin(s.cameraYaw);
  const fwdZ = Math.cos(s.cameraYaw);
  const rightX = -Math.cos(s.cameraYaw);
  const rightZ = Math.sin(s.cameraYaw);
  const rawX = fwdX * input.moveForward + rightX * input.moveRight;
  const rawZ = fwdZ * input.moveForward + rightZ * input.moveRight;
  const moveLen = Math.hypot(rawX, rawZ);
  const nx = moveLen > 0.001 ? rawX / moveLen : 0;
  const nz = moveLen > 0.001 ? rawZ / moveLen : 0;

  // Smooth shortest-angle character rotation toward movement vector
  if (moveLen > 0.05) {
    s.targetYaw = Math.atan2(nx, nz);
    const diff = Math.atan2(Math.sin(s.targetYaw - s.facingYaw), Math.cos(s.targetYaw - s.facingYaw));
    s.facingYaw += diff * Math.min(1, 11.5 * dt);
    s.turnRate = diff;
    if (cb.chapter === 1) cb.onTutorialStep?.('c1_move');
  } else {
    s.turnRate *= Math.max(0, 1 - 12 * dt);
  }
  if (input.sprintPressed || input.sprintHeld) {
    if (cb.chapter === 1) cb.onTutorialStep?.('c1_sprint');
  }
  if (input.cameraLooked && cb.chapter === 1) {
    cb.onTutorialStep?.('c1_camera');
  }

  // Natural Walk (5.4 m/s) vs Sprint Run (10.4 m/s, 11.2 in SYNC)
  const isSprinting = Boolean(input.sprintHeld);
  const maxSpeed = isSprinting ? (isSync ? 11.2 : 10.4) : 5.4;
  const accel = s.grounded ? 52 : 28;

  if (s.grappleActive && s.grappleTarget) {
    s.grappleTimer -= dt;
    const dx = s.grappleTarget.x - s.pos.x;
    const dy = s.grappleTarget.y - (s.pos.y + 1.0);
    const dz = s.grappleTarget.z - s.pos.z;
    const dist = Math.hypot(dx, dy, dz);
    if (dist < 1.35 || s.grappleTimer <= 0) {
      s.grappleActive = false;
      s.grappleTarget = null;
      s.vel.y = Math.max(s.vel.y, 9.6);
      s.jumpsLeft = 2;
    } else {
      s.vel.x = (dx / dist) * 23;
      s.vel.y = (dy / dist) * 23;
      s.vel.z = (dz / dist) * 23;
    }
  } else if (s.wolfTimer <= 0) {
    if (moveLen > 0.05) {
      s.vel.x += (nx * maxSpeed - s.vel.x) * Math.min(1, accel * dt * 0.25);
      s.vel.z += (nz * maxSpeed - s.vel.z) * Math.min(1, accel * dt * 0.25);
    } else {
      const drag = s.grounded ? 14 : 3.2;
      s.vel.x *= Math.max(0, 1 - drag * dt);
      s.vel.z *= Math.max(0, 1 - drag * dt);
    }
  }

  // Jump buffering & coyote time
  if (input.jumpPressed) s.jumpBuffer = 0.14;
  else s.jumpBuffer = Math.max(0, s.jumpBuffer - dt);

  if (s.grounded) {
    s.coyoteTimer = 0.14;
    s.jumpsLeft = 2;
    s.hawkActive = false;
  } else {
    s.coyoteTimer = Math.max(0, s.coyoteTimer - dt);
  }

  if (s.jumpBuffer > 0) {
    if (s.coyoteTimer > 0) {
      s.vel.y = isFan || isSync ? 12.6 : 11.6;
      s.grounded = false;
      s.coyoteTimer = 0;
      s.jumpBuffer = 0;
      s.jumpsLeft = 1;
      emitJumpGhost(s.pos.x, s.pos.y, s.pos.z, s.facingYaw, reality, 'jump');
      const puffCol = isFan ? '#a7f3d0' : '#bae6fd';
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        emitSmokePuff(s.pos.x + Math.cos(a) * 0.25, s.pos.y + 0.12, s.pos.z + Math.sin(a) * 0.25, Math.cos(a) * 1.35, 0.55, Math.sin(a) * 1.35, puffCol, 0.62);
      }
      audioEngine.sfxJump(false);
      if (cb.chapter === 1) cb.onTutorialStep?.('c1_jump');
    } else if (s.jumpsLeft > 0) {
      s.vel.y = isFan || isSync ? 11.8 : 10.8;
      s.jumpsLeft--;
      s.jumpBuffer = 0;
      s.aerialFlipTimer = 0.56; // 360° acrobatic tuck somersault!
      s.fovBoostTimer = Math.max(s.fovBoostTimer, 0.32);
      emitJumpGhost(s.pos.x, s.pos.y, s.pos.z, s.facingYaw, reality, 'flip');
      const puffCol = isFan ? '#fde68a' : '#67e8f9';
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        emitSmokePuff(s.pos.x + Math.cos(a) * 0.32, s.pos.y + 0.25, s.pos.z + Math.sin(a) * 0.32, Math.cos(a) * 1.8, 0.3, Math.sin(a) * 1.8, puffCol, 0.72);
      }
      audioEngine.sfxJump(true);
      if (cb.chapter === 1) cb.onTutorialStep?.('c1_jump');
    }
  }

  // Updraft wind lift (Fantasy / Sync)
  if (isFan || isSync) {
    for (const p of s.platforms) {
      if (!isLayerActive(p.layer, reality) || p.kind !== 'updraft') continue;
      if (
        Math.abs(s.pos.x - p.pos[0]) < p.size[0] * 0.5 + PLAYER_RADIUS &&
        Math.abs(s.pos.z - p.pos[2]) < p.size[2] * 0.5 + PLAYER_RADIUS &&
        Math.abs(s.pos.y + 0.9 - p.pos[1]) < p.size[1] * 0.5 + 0.6
      ) {
        s.vel.y = Math.min(11.5, s.vel.y + 42 * dt);
      }
    }
  }

  // Maya Ethereal Hawk glide
  s.hawkActive = (isFan || isSync) && input.jumpHeld && !s.grounded && s.vel.y < 0 && !s.grappleActive && s.wolfTimer <= 0;

  if (!s.grappleActive && s.wolfTimer <= 0) {
    const grav = s.hawkActive ? 6.2 : 26.5;
    s.vel.y -= grav * (s.gravityInverted ? -0.6 : 1) * dt;
    const term = s.hawkActive ? -3.0 : -28;
    if (!s.gravityInverted && s.vel.y < term) s.vel.y = term;
    if (s.gravityInverted && s.vel.y > 14) s.vel.y = 14;
  }

  // Integrate X / Z (wider Z freedom for 360° maneuvering)
  s.pos.x += s.vel.x * dt;
  resolveAxis('x', reality);
  s.pos.z += s.vel.z * dt;
  if (s.pos.z < -8.5) { s.pos.z = -8.5; s.vel.z = 0; }
  if (s.pos.z > 8.5) { s.pos.z = 8.5; s.vel.z = 0; }
  resolveAxis('z', reality);

  // Integrate Y
  const prevY = s.pos.y;
  const prevGrounded = s.grounded;
  const prevVelY = s.vel.y;
  s.pos.y += s.vel.y * dt;
  s.grounded = false;

  for (const p of s.platforms) {
    if (!isPlatformSolid(p, reality)) continue;
    const minX = p.pos[0] - p.size[0] * 0.5 - PLAYER_RADIUS;
    const maxX = p.pos[0] + p.size[0] * 0.5 + PLAYER_RADIUS;
    const minZ = p.pos[2] - p.size[2] * 0.5 - PLAYER_RADIUS;
    const maxZ = p.pos[2] + p.size[2] * 0.5 + PLAYER_RADIUS;
    const minY = p.pos[1] - p.size[1] * 0.5;
    const maxY = p.pos[1] + p.size[1] * 0.5;

    if (s.pos.x > minX && s.pos.x < maxX && s.pos.z > minZ && s.pos.z < maxZ) {
      if (s.vel.y <= 0 && prevY >= maxY - 0.6 && s.pos.y <= maxY) {
        s.pos.y = maxY;
        if (p.kind === 'bounce') {
          s.vel.y = p.bouncePower ?? 16.5;
          s.grounded = false;
          s.jumpsLeft = 2;
          audioEngine.sfxJump(true);
          cb.onToast('MOMENTUM BOOST!');
        } else {
          s.vel.y = 0;
          s.grounded = true;
          if (p.moving && p.moving.axis === 'x') {
            s.pos.x += Math.cos(s.time * p.moving.speed + (p.moving.phase ?? 0)) * p.moving.amp * p.moving.speed * dt;
          }
          if (p.layer === 'shared' && p.size[0] >= 5) {
            s.checkpoint = { x: p.pos[0], y: maxY + 1.0, z: 0 };
          }
        }
      } else if (s.vel.y > 0 && s.pos.y + PLAYER_HEIGHT > minY && prevY + PLAYER_HEIGHT <= minY + 0.6) {
        s.pos.y = minY - PLAYER_HEIGHT;
        s.vel.y = 0;
      }
    }
  }

  // Locomotion state machine + landing impact / combat roll / sprint-to-stop skid
  s.landTimer = Math.max(0, s.landTimer - dt);
  const hSpdNow = Math.hypot(s.vel.x, s.vel.z);
  if (!prevGrounded && s.grounded && prevVelY < -3.5) {
    s.landTimer = 0.22;
    s.lastAirVelY = Math.abs(prevVelY);
    if (s.lastAirVelY > 7.5 && hSpdNow > 3.2) {
      s.rollTimer = 0.44; // Parkour combat shoulder roll!
      s.vel.x *= 1.12;
      s.vel.z *= 1.12;
    }
    const dustCol = isFan ? '#a7f3d0' : '#cbd5e1';
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      emitSmokePuff(s.pos.x + Math.cos(a) * 0.28, s.pos.y + 0.08, s.pos.z + Math.sin(a) * 0.28, Math.cos(a) * 1.4, 0.35, Math.sin(a) * 1.4, dustCol, 0.52);
    }
  }
  if (s.grounded && s.prevHorizSpeed > 6.5 && hSpdNow < 2.2) {
    s.skidTimer = 0.26;
    emitSmokePuff(s.pos.x, s.pos.y + 0.1, s.pos.z, s.vel.x * 0.3, 0.35, s.vel.z * 0.3, isFan ? '#d1fae5' : '#94a3b8', 0.55);
  }
  s.prevHorizSpeed = hSpdNow;
  if (!s.grounded) {
    s.locomotionState = s.vel.y > 0.8 ? 'jump' : 'fall';
  } else if (s.landTimer > 0 && hSpdNow < 1.5) {
    s.locomotionState = 'land';
  } else if (hSpdNow > 6.4 || (isSprinting && hSpdNow > 3.2)) {
    s.locomotionState = 'run';
  } else if (hSpdNow > 0.35) {
    s.locomotionState = 'walk';
  } else {
    s.locomotionState = 'idle';
  }
  if (s.grounded && hSpdNow > 0.35) {
    s.walkCycle += hSpdNow * dt * 1.15;
  }

  // Hazards & Goal
  for (const p of s.platforms) {
    if (p.disabled || !isLayerActive(p.layer, reality)) continue;
    const minX = p.pos[0] - p.size[0] * 0.5 - PLAYER_RADIUS;
    const maxX = p.pos[0] + p.size[0] * 0.5 + PLAYER_RADIUS;
    const minZ = p.pos[2] - p.size[2] * 0.5 - PLAYER_RADIUS;
    const maxZ = p.pos[2] + p.size[2] * 0.5 + PLAYER_RADIUS;
    const minY = p.pos[1] - p.size[1] * 0.5;
    const maxY = p.pos[1] + p.size[1] * 0.5;
    if (s.pos.x > minX && s.pos.x < maxX && s.pos.z > minZ && s.pos.z < maxZ && s.pos.y < maxY && s.pos.y + PLAYER_HEIGHT > minY) {
      if (p.kind === 'goal' && !s.boss) {
        cb.onGoalReached();
      } else if (p.kind === 'laserGate' && s.parryTimer <= 0) {
        damagePlayer(1, cb, 'LASER HIT — PHASE-SHIFT [TAB]!');
      } else if (p.kind === 'bramble' && !p.purified && s.wolfTimer <= 0) {
        damagePlayer(1, cb, 'THORN HIT — WOLF DASH [K] OR SHIFT!');
      } else if (p.kind === 'lava') {
        damagePlayer(2, cb, 'MOLTEN CONDUIT — PHASE-SHIFT OR GLIDE!');
      }
    }
  }

  // Update enemies (hold fire while opening dialogue is actively displayed so player never dies reading!)
  if (!cb.isDialogueActive) {
    updateEnemies(wdt, reality, cb);
    updateBoss(wdt, reality, cb);
  }

  // Update projectiles
  updateProjectiles(wdt, reality, cb);

  // Collectibles
  for (const c of s.collectibles) {
    if (c.collected || !isLayerActive(c.layer, reality)) continue;
    if (Math.hypot(c.pos[0] - s.pos.x, c.pos[1] - (s.pos.y + 0.9), c.pos[2] - s.pos.z) < 1.5) {
      c.collected = true;
      cb.onCollectPage(c.id, c.title);
    }
  }

  // Dialogue triggers
  for (const dz of s.dialogueZones) {
    if (s.pos.x >= dz.minX) cb.onDialogueZone(dz.id, dz.lines);
  }

  // Chapter 2 Tutorial: Slow-motion highlight approaching first reality gap
  if (cb.chapter === 2 && !cb.skipTutorial && !s.tutorialSlowMoFired && s.pos.x >= 4.0) {
    s.tutorialSlowMoFired = true;
    s.tutorialSlowMoTimer = 3.5;
    cb.onTutorialStep?.('c2_approach');
    cb.onTutorialSlowMo?.(true);
  }

  // Out-of-bounds rescue
  if (s.pos.y < -10 || s.pos.y > 28) {
    s.gravityInverted = false;
    damagePlayer(1, cb, 'RESYNCED TO CHECKPOINT');
    if (!s.failed) {
      s.pos = { ...s.checkpoint };
      s.vel = { x: 0, y: 0, z: 0 };
      s.grappleActive = false;
    }
  }

  const hSpd = Math.hypot(s.vel.x, s.vel.z);
  if (s.grounded && hSpd > 0.4) s.walkCycle += dt * hSpd * 1.45;
}

function updateEnemies(wdt: number, reality: Reality, cb: PhysicsCallbacks): void {
  const s = physicsState;
  for (const e of s.enemies) {
    if (!e.alive) continue;
    e.hitFlash = Math.max(0, e.hitFlash - wdt);
    if (!isLayerActive(e.layer, reality)) continue;

    e.pos[0] = e.basePos[0] + Math.sin(s.time * e.speed) * e.patrolAmp;
    const dist = Math.hypot(e.pos[0] - s.pos.x, e.pos[2] - s.pos.z);
    // Give players reading the opening tutorial a safe window at spawn
    if (dist < 16 && s.elapsedSec > 4.5 && s.pos.x > 1.2) {
      e.fireTimer -= wdt;
      if (e.fireTimer <= 0) {
        e.fireTimer = e.kind === 'drone' ? 2.4 : 2.8;
        const dx = s.pos.x - e.pos[0];
        const dy = (s.pos.y + 1.0) - e.pos[1];
        const dz = s.pos.z - e.pos[2];
        const len = Math.max(0.01, Math.hypot(dx, dy, dz));
        s.projectiles.push({
          id: nextProjId++,
          x: e.pos[0],
          y: e.pos[1],
          z: e.pos[2],
          vx: (dx / len) * 12,
          vy: (dy / len) * 12,
          vz: (dz / len) * 12,
          life: 3.0,
          fromPlayer: false,
          layer: e.layer,
          color: e.layer === 'fantasy-only' ? '#c084fc' : '#fb7185',
          damage: 1,
        });
      }
    }
    if (dist < 1.2 && Math.abs(e.pos[1] - (s.pos.y + 0.9)) < 1.3 && s.wolfTimer <= 0) {
      damagePlayer(1, cb, 'ENEMY CONTACT — STRIKE [J]!');
    }
  }
}

function updateBoss(wdt: number, reality: Reality, cb: PhysicsCallbacks): void {
  const s = physicsState;
  const b = s.boss;
  if (!b) return;
  b.hitFlash = Math.max(0, b.hitFlash - wdt);

  const ratio = (b.scifiHp + b.fantasyHp) / (b.scifiMaxHp + b.fantasyMaxHp);
  if (ratio <= 0) {
    s.boss = null;
    s.cameraShake = 0.9;
    cb.onGoalReached();
    return;
  }

  if (ratio < 0.66 && b.phase === 1) {
    b.phase = 2;
    b.stateLabel = 'PHASE 2 — ESCALATION';
    s.cameraShake = 0.6;
    audioEngine.sfxHit();
    cb.onToast(`${b.name}: PHASE 2!`);
  } else if (ratio < 0.33 && b.phase === 2) {
    b.phase = 3;
    b.stateLabel = 'PHASE 3 — OVERDRIVE';
    s.cameraShake = 0.7;
    audioEngine.sfxHit();
    cb.onToast(`${b.name}: FINAL PHASE!`);
  }

  // Update Boss AI (also hold fire during first 4.0s grace window!)
  if (s.elapsedSec < 4.0) return;

  b.pos[0] = b.basePos[0] + Math.sin(s.time * (0.65 + b.phase * 0.25)) * 4.2;
  // Grounded heavy stomp breathing sway instead of floating high above the arena floor
  b.pos[1] = b.basePos[1] + Math.abs(Math.sin(s.time * 2.2)) * 0.08;

  b.attackTimer -= wdt;
  if (b.telegraph > 0) {
    b.telegraph -= wdt;
    if (b.telegraph <= 0) {
      const count = 1 + b.phase;
      const baseAng = Math.atan2(s.pos.y + 0.9 - b.pos[1], s.pos.x - b.pos[0]);
      for (let i = 0; i < count; i++) {
        const ang = baseAng + (i - (count - 1) * 0.5) * 0.16;
        const spd = 12.5 + b.phase * 1.5;
        s.projectiles.push({
          id: nextProjId++,
          x: b.pos[0],
          y: b.pos[1],
          z: b.pos[2],
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          vz: 0,
          life: 4.0,
          fromPlayer: false,
          layer: reality === 'FANTASY' ? 'fantasy-only' : 'scifi-only',
          color: reality === 'FANTASY' ? '#a855f7' : '#ff1f4b',
          damage: 1,
        });
      }
      b.attackTimer = Math.max(1.3, 2.5 - b.phase * 0.35);
    }
  } else if (b.attackTimer <= 0) {
    b.telegraph = 0.65;
    b.stateLabel = reality === 'FANTASY' ? 'THORN VOLLEY — DODGE / SHIFT' : 'PLASMA SALVO — PARRY [K]';
  }
}

function updateProjectiles(wdt: number, reality: Reality, cb: PhysicsCallbacks): void {
  const s = physicsState;
  for (let i = s.projectiles.length - 1; i >= 0; i--) {
    const pr = s.projectiles[i];
    pr.life -= wdt;
    pr.x += pr.vx * wdt;
    pr.y += pr.vy * wdt;
    pr.z += pr.vz * wdt;
    if (pr.life <= 0) {
      s.projectiles.splice(i, 1);
      continue;
    }

    if (!isLayerActive(pr.layer, reality)) continue;

    if (pr.fromPlayer) {
      // Purify corrupted fantasy platforms
      for (const p of s.platforms) {
        if ((p.kind === 'corrupted' || p.kind === 'bramble') && !p.purified && isLayerActive(p.layer, reality)) {
          if (Math.abs(pr.x - p.pos[0]) < p.size[0] * 0.5 + 0.9 && Math.abs(pr.y - p.pos[1]) < p.size[1] * 0.5 + 1.0 && Math.abs(pr.z - p.pos[2]) < p.size[2] * 0.5 + 1.0) {
            p.purified = true;
            s.inkBloomPulse = 0.7;
            s.inkBloomPos = { x: p.pos[0], y: p.pos[1], z: p.pos[2] };
            audioEngine.sfxBloom();
            cb.onToast('INK BLOOM — PATHWAY PURIFIED!');
            if (!pr.isWave) pr.life = 0;
          }
        }
      }
      // Hit enemies
      for (const e of s.enemies) {
        if (!e.alive || !isLayerActive(e.layer, reality)) continue;
        if (Math.hypot(pr.x - e.pos[0], pr.y - e.pos[1], pr.z - e.pos[2]) < 1.35) {
          damageEnemy(e, pr.damage);
          emitContactSparks(pr.x, pr.y, pr.z, -pr.vx * 0.05, 0.65, -pr.vz * 0.05, 90, reality === 'FANTASY' ? 'emerald' : 'steel');
          timeScaleManager.triggerHitStop(3);
          if (!pr.isWave) pr.life = 0;
        }
      }
      // Hit boss
      if (s.boss && Math.hypot(pr.x - s.boss.pos[0], pr.y - s.boss.pos[1], pr.z - s.boss.pos[2]) < 2.8) {
        damageBoss(pr.damage, pr.isWave ? 'SYNC' : reality, cb);
        emitContactSparks(pr.x, pr.y, pr.z, -pr.vx * 0.05, 0.72, -pr.vz * 0.05, 120, reality === 'FANTASY' ? 'emerald' : pr.isWave ? 'sync' : 'steel');
        timeScaleManager.triggerHitStop(3);
        if (!pr.isWave) pr.life = 0;
      }
    } else {
      // Enemy bolt vs player (check Parry reflection!)
      const dist = Math.hypot(pr.x - s.pos.x, pr.y - (s.pos.y + 1.0), pr.z - s.pos.z);
      if (dist < 1.25) {
        if (s.parryTimer > 0) {
          pr.fromPlayer = true;
          pr.vx = -pr.vx * 1.9;
          pr.vy = -pr.vy * 1.4;
          pr.color = '#22d3ee';
          pr.damage = 4;
          s.cameraShake = 0.42;
          emitContactSparks(pr.x, pr.y, pr.z, Math.sign(pr.vx), 0.55, Math.sign(pr.vz) * 0.5, 145, 'steel');
          timeScaleManager.triggerHitStop(3);
          timeScaleManager.triggerSpeedRamp(0.20, 0.42, 1.25, 0.24);
          if (s.allowSync) s.syncCharge = Math.min(100, s.syncCharge + 18);
          audioEngine.sfxSteelClash();
          audioEngine.sfxParry();
          cb.onToast('PLASMA PARRY — REFLECTED 4x!');
        } else if (s.wolfTimer <= 0) {
          damagePlayer(pr.damage, cb, 'PROJECTILE HIT — PARRY [K] OR SHIFT [TAB]!');
          pr.life = 0;
        }
      }
    }
    if (pr.life <= 0) s.projectiles.splice(i, 1);
  }
}

function damageEnemy(e: Enemy3D, amount: number): void {
  e.hp -= amount;
  e.hitFlash = 0.16;
  audioEngine.sfxHit();
  if (e.hp <= 0) {
    e.alive = false;
    physicsState.cameraShake = 0.3;
    if (physicsState.allowSync) physicsState.syncCharge = Math.min(100, physicsState.syncCharge + 15);
  }
}

function damageBoss(amount: number, type: Reality, cb: PhysicsCallbacks): void {
  const b = physicsState.boss;
  if (!b) return;
  b.hitFlash = 0.14;
  physicsState.cameraShake = 0.25;
  audioEngine.sfxHit();
  if (type === 'SYNC') {
    b.scifiHp = Math.max(0, b.scifiHp - amount);
    b.fantasyHp = Math.max(0, b.fantasyHp - amount);
  } else if (type === 'SCIFI') {
    if (b.scifiHp > 0) b.scifiHp = Math.max(0, b.scifiHp - amount);
    else cb.onToast('STEEL CORE BROKEN — SWAP [TAB] TO MAYA!');
  } else {
    if (b.fantasyHp > 0) b.fantasyHp = Math.max(0, b.fantasyHp - amount);
    else cb.onToast('INK CORE BROKEN — SWAP [TAB] TO RAYAN!');
  }
}

function damagePlayer(amount: number, cb: PhysicsCallbacks, msg: string): void {
  const s = physicsState;
  if (s.invulnTimer > 0 || s.failed) return;
  if (s.shieldActive) {
    s.shieldActive = false;
    s.invulnTimer = 0.85;
    audioEngine.sfxParry();
    cb.onToast('SPIRIT SHIELD ABSORBED HIT');
    return;
  }
  s.hp = Math.max(0, s.hp - amount);
  s.invulnTimer = 0.95;
  s.cameraShake = Math.max(s.cameraShake, 0.48);
  s.chromaPulseTimer = 0.32;
  s.vel.y = 6.2;
  s.vel.x = -Math.sign(s.vel.x || 1) * 6.0;
  audioEngine.sfxHit();
  cb.onToast(msg);
  if (s.hp <= 0) {
    s.failed = true;
    s.vel.x = 0;
    s.vel.y = 0;
    s.vel.z = 0;
    cb.onPlayerDied();
  }
}

function triggerInkBloom(cb: PhysicsCallbacks): void {
  const s = physicsState;
  let any = false;
  for (const p of s.platforms) {
    if ((p.kind === 'corrupted' || p.kind === 'bramble') && !p.purified && p.layer === 'fantasy-only') {
      if (Math.hypot(p.pos[0] - s.pos.x, p.pos[1] - s.pos.y, p.pos[2] - s.pos.z) < 7.2) {
        p.purified = true;
        any = true;
        s.inkBloomPulse = 0.7;
        s.inkBloomPos = { x: p.pos[0], y: p.pos[1], z: p.pos[2] };
      }
    }
  }
  if (any) {
    audioEngine.sfxBloom();
    cb.onToast('INK BLOOM — CORRUPTION PURIFIED!');
  }
}

function resolveAxis(axis: 'x' | 'z', reality: Reality): void {
  const s = physicsState;
  for (const p of s.platforms) {
    if (!isPlatformSolid(p, reality)) continue;
    const minX = p.pos[0] - p.size[0] * 0.5 - PLAYER_RADIUS;
    const maxX = p.pos[0] + p.size[0] * 0.5 + PLAYER_RADIUS;
    const minZ = p.pos[2] - p.size[2] * 0.5 - PLAYER_RADIUS;
    const maxZ = p.pos[2] + p.size[2] * 0.5 + PLAYER_RADIUS;
    const minY = p.pos[1] - p.size[1] * 0.5;
    const maxY = p.pos[1] + p.size[1] * 0.5;
    if (s.pos.y + PLAYER_HEIGHT <= minY + 0.1 || s.pos.y >= maxY - 0.1) continue;
    if (s.pos.x > minX && s.pos.x < maxX && s.pos.z > minZ && s.pos.z < maxZ) {
      if (axis === 'x') {
        s.pos.x = s.vel.x > 0 ? minX : maxX;
        s.vel.x = 0;
      } else {
        s.pos.z = s.vel.z > 0 ? minZ : maxZ;
        s.vel.z = 0;
      }
    }
  }
}
