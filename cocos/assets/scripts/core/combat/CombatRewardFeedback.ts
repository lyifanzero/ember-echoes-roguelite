import type { GameEvent } from '../contracts/events';
import { resolveBossPhaseFromIndex, resolveBossPhasePresentation } from './BossPhase';

export type CombatRewardNoticeTone = 'experience' | 'healing' | 'loot' | 'level-up' | 'skill' | 'boss';

export interface CombatRewardNotice {
  title: string;
  detail: string;
  tone: CombatRewardNoticeTone;
  remainingSeconds: number;
  durationSeconds: number;
}

interface RankedNotice extends CombatRewardNotice {
  priority: number;
}

export class CombatRewardFeedbackTracker {
  private stageKey: string | null = null;
  private current: RankedNotice | null = null;

  public syncStage(runSeed: number, stage: number): void {
    const nextKey = `${runSeed}:${stage}`;
    if (this.stageKey === nextKey) return;
    this.stageKey = nextKey;
    this.current = null;
  }

  public handleEvent(event: GameEvent): void {
    const notice = this.resolveNotice(event);
    if (!notice) return;
    if (this.current?.tone === 'skill' && this.current.title === notice.title && this.current.remainingSeconds > 0) return;
    if (this.current?.tone === 'boss' && this.current.title === notice.title && this.current.remainingSeconds > 0) return;
    if (this.current && this.current.remainingSeconds > 0 && notice.priority < this.current.priority) return;
    this.current = notice;
  }

  public update(deltaSeconds: number): CombatRewardNotice | null {
    if (!this.current) return null;
    this.current.remainingSeconds = Math.max(0, this.current.remainingSeconds - Math.max(0, deltaSeconds));
    if (this.current.remainingSeconds <= 0) {
      this.current = null;
      return null;
    }
    return { ...this.current };
  }

  public reset(): void {
    this.stageKey = null;
    this.current = null;
  }

  private resolveNotice(event: GameEvent): RankedNotice | null {
    if (event.type === 'experience.gained') {
      return this.createNotice('经验晶片已吸收', `经验 +${Math.floor(event.amount)}`, 'experience', 0.9, 1);
    }
    if (event.type === 'player.healed') {
      return this.createNotice('修复完成', `生命 +${Math.ceil(event.amount)}`, 'healing', 1.15, 2);
    }
    if (event.type === 'reward.pending' && event.kind === 'equipment-chest') {
      return this.createNotice('精英装备箱已回收', '关末整备时选择装备', 'loot', 1.8, 3);
    }
    if (event.type === 'reward.pending' && event.kind === 'sealed-cargo') {
      return this.createNotice('密封货物已回收', '关末整备时处理货舱', 'loot', 1.8, 3);
    }
    if (event.type === 'level.up') {
      return this.createNotice(`等级提升 · LV.${event.level}`, '新技能将在关末整备时选择', 'level-up', 2.2, 4);
    }
    if (event.type === 'skill.triggered' && event.effect === 'kill-repair') {
      return this.createNotice('残骸维修回路触发', `击杀恢复 +${Math.round(event.amount * 10) / 10} 生命`, 'skill', 0.9, 2);
    }
    if (event.type === 'skill.triggered' && event.effect === 'critical-enter') {
      return this.createNotice('临界电容已激活', `低血伤害 ×${Math.round(event.amount * 10) / 10}`, 'skill', 1.6, 4);
    }
    if (event.type === 'boss.phase-changed') {
      const phase = resolveBossPhasePresentation(resolveBossPhaseFromIndex(event.phase - 1));
      return this.createNotice(`余烬看守 · ${phase.label}`, `${phase.status} · ${phase.cue}`, 'boss', 2.2, 6);
    }
    return null;
  }

  private createNotice(
    title: string,
    detail: string,
    tone: CombatRewardNoticeTone,
    durationSeconds: number,
    priority: number,
  ): RankedNotice {
    return { title, detail, tone, durationSeconds, remainingSeconds: durationSeconds, priority };
  }
}
