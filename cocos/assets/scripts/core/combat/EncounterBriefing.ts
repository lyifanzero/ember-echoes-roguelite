import type { EnemyId } from '../contracts/ids';
import type { EnemySnapshot } from '../contracts/snapshots';
import { resolveEnemyPresentation } from './EnemyReadability';

export interface EncounterBriefingSnapshot {
  kind: EnemyId;
  title: string;
  detail: string;
  hierarchy: 'normal' | 'elite' | 'boss';
  remainingSeconds: number;
}

const NORMAL_DURATION = 2.8;
const MAJOR_DURATION = 3.4;

export class EncounterBriefingTracker {
  private runSeed: number | null = null;
  private readonly seen = new Set<EnemyId>();
  private readonly queue: EnemyId[] = [];
  private current: EnemyId | null = null;
  private remainingSeconds = 0;

  public update(
    runSeed: number,
    enemies: readonly Pick<EnemySnapshot, 'kind'>[],
    deltaSeconds: number,
  ): EncounterBriefingSnapshot | null {
    if (this.runSeed !== runSeed) this.reset(runSeed);
    this.advanceTime(deltaSeconds);

    const discovered = [...new Set(enemies.map((enemy) => enemy.kind))]
      .filter((kind) => !this.seen.has(kind))
      .sort(comparePriority);
    for (const kind of discovered) this.seen.add(kind);

    if (discovered.length > 0) {
      const highest = discovered[0];
      const currentPriority = this.current ? resolveEnemyPresentation(this.current).briefingPriority : -1;
      const highestPriority = resolveEnemyPresentation(highest).briefingPriority;
      if (this.current && highestPriority > currentPriority) {
        const interrupted = this.current;
        this.start(highest);
        this.queue.push(interrupted, ...discovered.slice(1));
      } else {
        this.queue.push(...discovered);
        if (!this.current) this.startNext();
      }
      this.queue.sort(comparePriority);
    }

    return this.snapshot();
  }

  public reset(runSeed: number | null = null): void {
    this.runSeed = runSeed;
    this.seen.clear();
    this.queue.length = 0;
    this.current = null;
    this.remainingSeconds = 0;
  }

  private advanceTime(deltaSeconds: number): void {
    if (!this.current) return;
    this.remainingSeconds = Math.max(0, this.remainingSeconds - Math.max(0, deltaSeconds));
    if (this.remainingSeconds <= 0) this.startNext();
  }

  private startNext(): void {
    const next = this.queue.shift() ?? null;
    if (next) this.start(next);
    else {
      this.current = null;
      this.remainingSeconds = 0;
    }
  }

  private start(kind: EnemyId): void {
    const presentation = resolveEnemyPresentation(kind);
    this.current = kind;
    this.remainingSeconds = presentation.hierarchy === 'normal' ? NORMAL_DURATION : MAJOR_DURATION;
  }

  private snapshot(): EncounterBriefingSnapshot | null {
    if (!this.current) return null;
    const presentation = resolveEnemyPresentation(this.current);
    return {
      kind: presentation.kind,
      title: `新威胁 · ${presentation.label}`,
      detail: presentation.cue,
      hierarchy: presentation.hierarchy,
      remainingSeconds: this.remainingSeconds,
    };
  }
}

function comparePriority(left: EnemyId, right: EnemyId): number {
  return resolveEnemyPresentation(right).briefingPriority - resolveEnemyPresentation(left).briefingPriority
    || left.localeCompare(right);
}
