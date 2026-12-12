import type { AudioCueId, EquipmentId } from '../core/contracts/ids';
import type { EnemyTelegraphKind } from '../core/types';

export type AudioBusId = 'music' | 'sfx' | 'ui';

export interface AudioCueDefinition {
  id: AudioCueId;
  bus: AudioBusId;
  priority: number;
  maxConcurrent: number;
  cooldownSeconds: number;
  loop?: boolean;
}

export interface ProceduralAudioProfile {
  frequency: number;
  oscillatorType: 'sine' | 'square' | 'triangle' | 'sawtooth';
}

export const AUDIO_CUES: readonly AudioCueDefinition[] = Object.freeze([
  { id: 'music.title', bus: 'music', priority: 1, maxConcurrent: 1, cooldownSeconds: 0.8, loop: true },
  { id: 'music.combat', bus: 'music', priority: 1, maxConcurrent: 1, cooldownSeconds: 0.8, loop: true },
  { id: 'music.loadout', bus: 'music', priority: 1, maxConcurrent: 1, cooldownSeconds: 0.8, loop: true },
  { id: 'music.home', bus: 'music', priority: 1, maxConcurrent: 1, cooldownSeconds: 0.8, loop: true },
  { id: 'ui.confirm', bus: 'ui', priority: 2, maxConcurrent: 4, cooldownSeconds: 0.04 },
  { id: 'combat.weapon-shot', bus: 'sfx', priority: 1, maxConcurrent: 8, cooldownSeconds: 0.06 },
  { id: 'combat.enemy-hit', bus: 'sfx', priority: 1, maxConcurrent: 12, cooldownSeconds: 0.03 },
  { id: 'combat.enemy-heavy-hit', bus: 'sfx', priority: 2, maxConcurrent: 6, cooldownSeconds: 0.05 },
  { id: 'combat.enemy-kill', bus: 'sfx', priority: 3, maxConcurrent: 4, cooldownSeconds: 0.07 },
  { id: 'combat.player-hit', bus: 'sfx', priority: 4, maxConcurrent: 4, cooldownSeconds: 0.08 },
  { id: 'combat.stage-clear', bus: 'ui', priority: 5, maxConcurrent: 2, cooldownSeconds: 0.1 },
  { id: 'combat.elite-enter', bus: 'sfx', priority: 6, maxConcurrent: 2, cooldownSeconds: 0.2 },
  { id: 'combat.boss-phase', bus: 'sfx', priority: 8, maxConcurrent: 2, cooldownSeconds: 0.2 },
  { id: 'combat.boss-transition', bus: 'sfx', priority: 9, maxConcurrent: 1, cooldownSeconds: 0.5 },
  { id: 'combat.charger-warning', bus: 'sfx', priority: 7, maxConcurrent: 2, cooldownSeconds: 0.24 },
  { id: 'combat.slam-warning', bus: 'sfx', priority: 7, maxConcurrent: 2, cooldownSeconds: 0.3 },
  { id: 'combat.summon-warning', bus: 'sfx', priority: 7, maxConcurrent: 2, cooldownSeconds: 0.3 },
  { id: 'combat.pet-rule', bus: 'sfx', priority: 6, maxConcurrent: 2, cooldownSeconds: 0.16 },
  { id: 'combat.skill-trigger', bus: 'sfx', priority: 6, maxConcurrent: 2, cooldownSeconds: 0.18 },
  { id: 'combat.pickup', bus: 'ui', priority: 2, maxConcurrent: 3, cooldownSeconds: 0.08 },
  { id: 'combat.heal', bus: 'ui', priority: 4, maxConcurrent: 2, cooldownSeconds: 0.12 },
  { id: 'combat.level-up', bus: 'ui', priority: 6, maxConcurrent: 1, cooldownSeconds: 0.2 },
  { id: 'combat.loot', bus: 'ui', priority: 4, maxConcurrent: 3, cooldownSeconds: 0.1 },
  { id: 'combat.extract', bus: 'ui', priority: 7, maxConcurrent: 2, cooldownSeconds: 0.2 },
  { id: 'combat.victory', bus: 'ui', priority: 9, maxConcurrent: 1, cooldownSeconds: 0.4 },
  { id: 'combat.defeat', bus: 'ui', priority: 9, maxConcurrent: 1, cooldownSeconds: 0.4 },
  { id: 'combat.weapon.ember-repeater', bus: 'sfx', priority: 1, maxConcurrent: 8, cooldownSeconds: 0.06 },
  { id: 'combat.weapon.star-ring-blade', bus: 'sfx', priority: 1, maxConcurrent: 8, cooldownSeconds: 0.06 },
  { id: 'combat.weapon.twin-arc', bus: 'sfx', priority: 1, maxConcurrent: 8, cooldownSeconds: 0.06 },
  { id: 'combat.weapon.pulse-coil', bus: 'sfx', priority: 1, maxConcurrent: 8, cooldownSeconds: 0.06 },
  { id: 'combat.weapon.crystal-shield', bus: 'sfx', priority: 1, maxConcurrent: 4, cooldownSeconds: 0.1 },
  { id: 'combat.weapon.sentry-node', bus: 'sfx', priority: 1, maxConcurrent: 8, cooldownSeconds: 0.06 },
  { id: 'combat.enemy-shot', bus: 'sfx', priority: 2, maxConcurrent: 8, cooldownSeconds: 0.08 },
]);

const WEAPON_CUES: Readonly<Record<EquipmentId, AudioCueId>> = Object.freeze({
  'ember-repeater': 'combat.weapon.ember-repeater',
  'star-ring-blade': 'combat.weapon.star-ring-blade',
  'twin-arc': 'combat.weapon.twin-arc',
  'pulse-coil': 'combat.weapon.pulse-coil',
  'crystal-shield': 'combat.weapon.crystal-shield',
  'sentry-node': 'combat.weapon.sentry-node',
  'rift-railgun': 'combat.weapon.ember-repeater',
  'slag-shotgun': 'combat.weapon.twin-arc',
  'forge-sprayer': 'combat.weapon.pulse-coil',
  'arc-coil': 'combat.weapon.pulse-coil',
});

const ENEMY_TELEGRAPH_CUES: Readonly<Record<EnemyTelegraphKind, AudioCueId>> = Object.freeze({
  'charger-windup': 'combat.charger-warning',
  'juggernaut-slam': 'combat.slam-warning',
  'support-summon': 'combat.summon-warning',
});

export function findAudioCue(id: AudioCueId): AudioCueDefinition {
  return AUDIO_CUES.find((cue) => cue.id === id) ?? AUDIO_CUES[0];
}

export function findWeaponAudioCue(id: EquipmentId): AudioCueId {
  return WEAPON_CUES[id];
}

export function findEnemyTelegraphAudioCue(kind: EnemyTelegraphKind): AudioCueId {
  return ENEMY_TELEGRAPH_CUES[kind];
}

export function resolveProceduralAudioProfile(id: AudioCueId): ProceduralAudioProfile {
  if (id.startsWith('music.')) return { frequency: 110, oscillatorType: 'triangle' };
  if (id === 'combat.victory') return { frequency: 520, oscillatorType: 'sine' };
  if (id === 'combat.level-up') return { frequency: 460, oscillatorType: 'sine' };
  if (id === 'combat.skill-trigger') return { frequency: 410, oscillatorType: 'triangle' };
  if (id === 'combat.extract') return { frequency: 390, oscillatorType: 'triangle' };
  if (id === 'combat.stage-clear') return { frequency: 350, oscillatorType: 'triangle' };
  if (id === 'combat.heal') return { frequency: 330, oscillatorType: 'sine' };
  if (id === 'combat.enemy-heavy-hit') return { frequency: 190, oscillatorType: 'triangle' };
  if (id === 'combat.enemy-kill') return { frequency: 145, oscillatorType: 'sawtooth' };
  if (id === 'combat.player-hit') return { frequency: 180, oscillatorType: 'square' };
  if (id === 'combat.defeat') return { frequency: 120, oscillatorType: 'sawtooth' };
  if (id === 'combat.boss-transition') return { frequency: 72, oscillatorType: 'sawtooth' };
  if (id === 'combat.boss-phase') return { frequency: 90, oscillatorType: 'square' };
  if (id === 'combat.charger-warning') return { frequency: 275, oscillatorType: 'square' };
  if (id === 'combat.slam-warning') return { frequency: 105, oscillatorType: 'sawtooth' };
  if (id === 'combat.summon-warning') return { frequency: 560, oscillatorType: 'triangle' };
  if (id === 'combat.elite-enter') return { frequency: 150, oscillatorType: 'square' };
  if (id.includes('weapon')) return { frequency: 320, oscillatorType: 'square' };
  return { frequency: 240, oscillatorType: 'square' };
}
