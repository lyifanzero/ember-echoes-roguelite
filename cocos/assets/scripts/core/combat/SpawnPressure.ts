import { A0_CONTRACT } from '../../content/content-registry';
import type { SpawnPressureSnapshot } from '../contracts/snapshots';
import { clamp } from '../math';

export type SpawnPressurePhase = 'inactive' | 'opening' | 'escalating' | 'peak' | 'boss';

export interface SpawnPressureInput {
  autoSpawn: boolean;
  boss: boolean;
  elapsedSeconds: number;
  durationSeconds: number;
  spawnRateMultiplier: number;
  spawnCooldown: number;
}

export interface SpawnPressurePresentation {
  title: string;
  detail: string;
  hierarchy: 'normal';
}

export const SPAWN_PRESSURE_NOTICE_SECONDS = 2.1;

export function resolveSpawnInterval(progress: number, spawnRateMultiplier: number): number {
  const safeMultiplier = Math.max(0.01, Number.isFinite(spawnRateMultiplier) ? spawnRateMultiplier : 1);
  const normalizedProgress = clamp(Number.isFinite(progress) ? progress : 0, 0, 1);
  return Math.max(
    A0_CONTRACT.spawnIntervalFloor,
    A0_CONTRACT.spawnIntervalStart * (1 - normalizedProgress * 0.72),
  ) / safeMultiplier;
}

export function resolveSpawnPressure(input: Readonly<SpawnPressureInput>): SpawnPressureSnapshot {
  if (input.boss) return { phase: 'boss', progress: 0, intervalSeconds: null, nextSpawnSeconds: null };
  if (!input.autoSpawn || input.durationSeconds <= 0 || input.elapsedSeconds >= input.durationSeconds) {
    return { phase: 'inactive', progress: 0, intervalSeconds: null, nextSpawnSeconds: null };
  }
  const progress = clamp(input.elapsedSeconds / input.durationSeconds, 0, 1);
  const phase: SpawnPressurePhase = progress < 1 / 3 ? 'opening' : progress < 2 / 3 ? 'escalating' : 'peak';
  return {
    phase,
    progress,
    intervalSeconds: resolveSpawnInterval(progress, input.spawnRateMultiplier),
    nextSpawnSeconds: Math.max(0, Number.isFinite(input.spawnCooldown) ? input.spawnCooldown : 0),
  };
}

export function resolveSpawnPressurePresentation(pressure: Readonly<SpawnPressureSnapshot>): SpawnPressurePresentation | null {
  if (pressure.phase === 'escalating') {
    return {
      title: '敌群增压',
      detail: `补充间隔约 ${formatInterval(pressure.intervalSeconds)} · 调整走位，避免被围`,
      hierarchy: 'normal',
    };
  }
  if (pressure.phase === 'peak') {
    return {
      title: '敌群峰值',
      detail: `补充间隔约 ${formatInterval(pressure.intervalSeconds)} · 保持移动，优先处理高威胁`,
      hierarchy: 'normal',
    };
  }
  if (pressure.phase === 'opening') {
    return { title: '敌群接触', detail: `补充间隔约 ${formatInterval(pressure.intervalSeconds)}`, hierarchy: 'normal' };
  }
  return null;
}

export class SpawnPressureNoticeTracker {
  private key: string | null = null;
  private observedPhase: SpawnPressurePhase | null = null;
  private pending: SpawnPressureSnapshot | null = null;
  private active: SpawnPressureSnapshot | null = null;
  private remainingSeconds = 0;

  public update(
    runSeed: number,
    stage: number,
    pressure: Readonly<SpawnPressureSnapshot>,
    deltaSeconds: number,
    presentationAvailable: boolean,
  ): (SpawnPressurePresentation & { remainingSeconds: number }) | null {
    const key = `${runSeed}:${stage}`;
    if (key !== this.key) {
      this.key = key;
      this.observedPhase = pressure.phase;
      this.pending = null;
      this.active = null;
      this.remainingSeconds = 0;
      return null;
    }

    if (pressure.phase !== this.observedPhase) {
      this.observedPhase = pressure.phase;
      if (pressure.phase === 'escalating' || pressure.phase === 'peak') this.pending = { ...pressure };
    }
    if (!presentationAvailable) return null;

    let started = false;
    if (!this.active && this.pending) {
      this.active = this.pending;
      this.pending = null;
      this.remainingSeconds = SPAWN_PRESSURE_NOTICE_SECONDS;
      started = true;
    }
    if (!this.active) return null;
    if (!started) this.remainingSeconds = Math.max(0, this.remainingSeconds - Math.max(0, deltaSeconds));
    if (this.remainingSeconds <= 0) {
      this.active = null;
      return null;
    }
    const presentation = resolveSpawnPressurePresentation(this.active);
    return presentation ? { ...presentation, remainingSeconds: this.remainingSeconds } : null;
  }
}

function formatInterval(value: number | null): string {
  return value === null ? '—' : `${value.toFixed(1)}s`;
}
