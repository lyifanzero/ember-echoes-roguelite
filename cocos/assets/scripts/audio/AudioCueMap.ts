import type { AudioCueId, EquipmentId } from '../core/contracts/ids';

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
  { id: 'music.title', bus: 'music', priority: 1, maxConcurrent: 1, cooldownSeconds: 0.8, loop: true },
  { id: 'music.combat', bus: 'music', priority: 1, maxConcurrent: 1, cooldownSeconds: 0.8, loop: true },
  { id: 'music.loadout', bus: 'music', priority: 1, maxConcurrent: 1, cooldownSeconds: 0.8, loop: true },
  { id: 'music.home', bus: 'music', priority: 1, maxConcurrent: 1, cooldownSeconds: 0.8, loop: true },
  { id: 'ui.confirm', bus: 'ui', priority: 2, maxConcurrent: 4, cooldownSeconds: 0.04 },
  { id: 'combat.weapon-shot', bus: 'sfx', priority: 1, maxConcurrent: 8, cooldownSeconds: 0.06 },
  { id: 'combat.enemy-hit', bus: 'sfx', priority: 1, maxConcurrent: 12, cooldownSeconds: 0.03 },
  { id: 'combat.player-hit', bus: 'sfx', priority: 4, maxConcurrent: 4, cooldownSeconds: 0.08 },
  { id: 'combat.stage-clear', bus: 'ui', priority: 5, maxConcurrent: 2, cooldownSeconds: 0.1 },
  { id: 'combat.elite-enter', bus: 'sfx', priority: 6, maxConcurrent: 2, cooldownSeconds: 0.2 },
  { id: 'combat.boss-phase', bus: 'sfx', priority: 8, maxConcurrent: 2, cooldownSeconds: 0.2 },
  { id: 'combat.loot', bus: 'ui', priority: 4, maxConcurrent: 3, cooldownSeconds: 0.1 },
  { id: 'combat.extract', bus: 'ui', priority: 7, maxConcurrent: 2, cooldownSeconds: 0.2 },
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

export function findAudioCue(id: AudioCueId): AudioCueDefinition {
  return AUDIO_CUES.find((cue) => cue.id === id) ?? AUDIO_CUES[0];
}

export function findWeaponAudioCue(id: EquipmentId): AudioCueId {
  return WEAPON_CUES[id];
}
