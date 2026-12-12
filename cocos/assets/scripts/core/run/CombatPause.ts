import type { RunSnapshot } from '../contracts/snapshots';
import type { GameModeId } from '../contracts/ids';

export type EscapeIntent = 'pause-combat' | 'resume-combat' | 'back-preparation' | 'back-pet-select' | 'return-title' | 'ignore';

export function resolveEscapeIntent(screen: RunSnapshot['screen']): EscapeIntent {
  if (screen === 'combat') return 'pause-combat';
  if (screen === 'pause') return 'resume-combat';
  if (screen === 'pet-select') return 'back-preparation';
  if (screen === 'loadout') return 'back-pet-select';
  if (screen === 'title' || screen === 'home') return 'return-title';
  return 'ignore';
}

export function resolvePauseStageLabel(mode: GameModeId, stage: number, finalStage: number): string {
  if (mode === 'endless') return '无尽协议';
  const safeFinalStage = Math.max(1, Math.floor(finalStage));
  const safeStage = Math.min(safeFinalStage, Math.max(1, Math.floor(stage)));
  return `第 ${safeStage} / ${safeFinalStage} 关`;
}
