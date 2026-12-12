import type { BossPhase } from '../contracts/ids';

export interface BossPhasePresentation {
  phaseNumber: 1 | 2 | 3;
  label: string;
  status: string;
  cue: string;
}

const BOSS_PHASE_PRESENTATION: Readonly<Record<BossPhase, BossPhasePresentation>> = {
  'phase-one': {
    phaseNumber: 1,
    label: '一阶段',
    status: '观测',
    cue: '观察锁定点并保持侧向移动',
  },
  'phase-two': {
    phaseNumber: 2,
    label: '二阶段',
    status: '升压',
    cue: '锁定射击与环形爆发开始交替',
  },
  'phase-three': {
    phaseNumber: 3,
    label: '三阶段',
    status: '临界',
    cue: '持续规避锁定与环形爆发',
  },
  defeated: {
    phaseNumber: 3,
    label: '已击破',
    status: '解除',
    cue: '核心威胁已解除',
  },
};

export function resolveBossPhaseFromIndex(phaseIndex: number): Exclude<BossPhase, 'defeated'> {
  if (phaseIndex >= 2) return 'phase-three';
  if (phaseIndex >= 1) return 'phase-two';
  return 'phase-one';
}

export function resolveBossPhasePresentation(phase: BossPhase): BossPhasePresentation {
  return BOSS_PHASE_PRESENTATION[phase];
}
