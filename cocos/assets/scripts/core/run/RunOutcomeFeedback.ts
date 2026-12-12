import type { AudioCueId } from '../contracts/ids';
import type { RunOutcome } from '../contracts/snapshots';

export type RunOutcomeTone = 'active' | 'victory' | 'defeat' | 'extracted';

export interface RunOutcomePresentation {
  outcome: RunOutcome;
  eyebrow: string;
  title: string;
  subtitle: string;
  tone: RunOutcomeTone;
  successful: boolean;
  audioCueId: AudioCueId | null;
}

const PRESENTATIONS: Readonly<Record<RunOutcome, RunOutcomePresentation>> = Object.freeze({
  active: Object.freeze({
    outcome: 'active',
    eyebrow: 'EXPEDITION ACTIVE',
    title: '远征仍在进行',
    subtitle: '当前没有可结算的远征结果。',
    tone: 'active',
    successful: false,
    audioCueId: null,
  }),
  victory: Object.freeze({
    outcome: 'victory',
    eyebrow: 'BOSS DEFEATED',
    title: '监守者核心已熄灭',
    subtitle: '三场战斗全部完成；带出物资已进入家园仓库，本局战斗构筑随远征结束。',
    tone: 'victory',
    successful: true,
    audioCueId: 'combat.victory',
  }),
  extracted: Object.freeze({
    outcome: 'extracted',
    eyebrow: 'TACTICAL EXTRACTION',
    title: '第二关返航窗口确认',
    subtitle: '主动撤离已保全全部携带物资；第三关 Boss 尚未挑战，可整备后再次远征。',
    tone: 'extracted',
    successful: true,
    audioCueId: 'combat.extract',
  }),
  defeat: Object.freeze({
    outcome: 'defeat',
    eyebrow: 'EXPEDITION LOST',
    title: '开拓员失去联络',
    subtitle: '战败只结算已保护的记录，本局战斗属性不会带入下一局。',
    tone: 'defeat',
    successful: false,
    audioCueId: 'combat.defeat',
  }),
});

export function resolveRunOutcomePresentation(outcome: RunOutcome): RunOutcomePresentation {
  return PRESENTATIONS[outcome];
}
