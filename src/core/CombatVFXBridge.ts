import type { Reality } from './PhaseShiftManager';

export type SparkStyle = 'steel' | 'emerald' | 'sync';
export type GhostPose = 'jump' | 'flip' | 'dash' | 'shift';

export interface SparkBurstEvent {
  x: number;
  y: number;
  z: number;
  nx: number;
  ny: number;
  nz: number;
  count: number;
  style: SparkStyle;
}

export interface JumpGhostEvent {
  x: number;
  y: number;
  z: number;
  yaw: number;
  reality: Reality;
  pose: GhostPose;
}

export interface SmokePuffEvent {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  color: string;
  size: number;
}

const MAX_SPARK_EVENTS = 16;
const MAX_GHOST_EVENTS = 16;
const MAX_SMOKE_EVENTS = 64;

const sparkQueue: SparkBurstEvent[] = [];
const ghostQueue: JumpGhostEvent[] = [];
const smokeQueue: SmokePuffEvent[] = [];

export function emitContactSparks(
  x: number,
  y: number,
  z: number,
  nx = 0,
  ny = 1,
  nz = 0,
  count = 115,
  style: SparkStyle = 'steel'
): void {
  if (sparkQueue.length >= MAX_SPARK_EVENTS) sparkQueue.shift();
  sparkQueue.push({ x, y, z, nx, ny, nz, count, style });
}

export function emitJumpGhost(
  x: number,
  y: number,
  z: number,
  yaw: number,
  reality: Reality,
  pose: GhostPose = 'jump'
): void {
  if (ghostQueue.length >= MAX_GHOST_EVENTS) ghostQueue.shift();
  ghostQueue.push({ x, y, z, yaw, reality, pose });
}

export function emitSmokePuff(
  x: number,
  y: number,
  z: number,
  vx = 0,
  vy = 0.6,
  vz = 0,
  color = '#a5f3fc',
  size = 0.65
): void {
  if (smokeQueue.length >= MAX_SMOKE_EVENTS) smokeQueue.shift();
  smokeQueue.push({ x, y, z, vx, vy, vz, color, size });
}

export function drainSparkBursts(out: SparkBurstEvent[]): number {
  const n = sparkQueue.length;
  for (let i = 0; i < n; i++) out.push(sparkQueue[i]);
  sparkQueue.length = 0;
  return n;
}

export function drainJumpGhosts(out: JumpGhostEvent[]): number {
  const n = ghostQueue.length;
  for (let i = 0; i < n; i++) out.push(ghostQueue[i]);
  ghostQueue.length = 0;
  return n;
}

export function drainSmokePuffs(out: SmokePuffEvent[]): number {
  const n = smokeQueue.length;
  for (let i = 0; i < n; i++) out.push(smokeQueue[i]);
  smokeQueue.length = 0;
  return n;
}

export function clearCombatVFXQueues(): void {
  sparkQueue.length = 0;
  ghostQueue.length = 0;
  smokeQueue.length = 0;
}
