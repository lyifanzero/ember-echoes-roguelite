import type { AudioCueId } from '../core/contracts/ids';

export type AudioBusId = 'music' | 'sfx' | 'ui';

export interface AudioCueDefinition {
  id: AudioCueId;
  bus: AudioBusId;
  priority: number;
  maxConcurrent: number;
  cooldownSeconds: number;
  loop?: boolean;
}

export const AUDIO_CUES: readonly AudioCueDefinition[] = Object.freeze([
  { id: 'ui.confirm', bus: 'ui', priority: 2, maxConcurrent: 4, cooldownSeconds: 0.04 },
  { id: 'combat.weapon-shot', bus: 'sfx', priority: 1, maxConcurrent: 8, cooldownSeconds: 0.06 },
  { id: 'combat.enemy-hit', bus: 'sfx', priority: 1, maxConcurrent: 12, cooldownSeconds: 0.03 },
  { id: 'combat.player-hit', bus: 'sfx', priority: 4, maxConcurrent: 4, cooldownSeconds: 0.08 },
  { id: 'combat.stage-clear', bus: 'ui', priority: 5, maxConcurrent: 2, cooldownSeconds: 0.1 },
  { id: 'combat.elite-enter', bus: 'sfx', priority: 6, maxConcurrent: 2, cooldownSeconds: 0.2 },
  { id: 'combat.boss-phase', bus: 'sfx', priority: 8, maxConcurrent: 2, cooldownSeconds: 0.2 },
  { id: 'combat.loot', bus: 'ui', priority: 4, maxConcurrent: 3, cooldownSeconds: 0.1 },
  { id: 'combat.extract', bus: 'ui', priority: 7, maxConcurrent: 2, cooldownSeconds: 0.2 },
]);

export function findAudioCue(id: AudioCueId): AudioCueDefinition {
  return AUDIO_CUES.find((cue) => cue.id === id) ?? AUDIO_CUES[0];
}
