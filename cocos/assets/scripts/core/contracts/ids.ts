export type StableId<TScope extends string> = string & { readonly __stableIdScope: TScope };

export type GameModeId = 'expedition' | 'endless';
export type PetId = 'cat-scout' | 'dog-warden' | 'rabbit-scavenger';
export type EquipmentId =
  | 'ember-repeater'
  | 'star-ring-blade'
  | 'twin-arc'
  | 'pulse-coil'
  | 'crystal-shield'
  | 'sentry-node';
export type EnemyId = 'scavenger' | 'charger';
export type RouteId = 'salvage-field' | 'rift-storm' | 'quiet-crater';
export type UpgradeId = 'volatile-core' | 'rapid-servos' | 'reinforced-suit';
export type FurnitureId = 'memorial-lamp';
export type HomeSlotId = 'habitat-slot-1';
export type AudioCueId =
  | 'ui.confirm'
  | 'combat.weapon-shot'
  | 'combat.enemy-hit'
  | 'combat.player-hit'
  | 'combat.stage-clear';

export type ContentId = PetId | EquipmentId | EnemyId | RouteId | UpgradeId | FurnitureId;

