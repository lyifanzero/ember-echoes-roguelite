export type StableId<TScope extends string> = string & { readonly __stableIdScope: TScope };

export type GameModeId = 'expedition' | 'endless';
export type PetId = 'cat-scout' | 'dog-warden' | 'rabbit-scavenger' | 'hamster-barrage' | 'tortoise-bastion' | 'fox-scholar' | 'ferret-forager' | 'hedgehog-ravager';
export type EquipmentId =
  | 'ember-repeater'
  | 'star-ring-blade'
  | 'twin-arc'
  | 'pulse-coil'
  | 'crystal-shield'
  | 'sentry-node'
  | 'rift-railgun'
  | 'slag-shotgun'
  | 'forge-sprayer'
  | 'arc-coil';
export type EnemyId = 'scavenger' | 'charger' | 'ranger' | 'juggernaut' | 'support' | 'elite' | 'boss';
export type RouteId =
  | 'salvage-field' | 'rift-storm' | 'quiet-crater'
  | 'abandoned-greenhouse' | 'crashed-relay' | 'leaking-reactor'
  | 'ash-dunes' | 'frozen-yard' | 'silent-dock'
  | 'red-canyon' | 'signal-spire' | 'boss-core';
export type UpgradeId = 'volatile-core' | 'rapid-servos' | 'reinforced-suit';
export type FurnitureId = 'memorial-lamp' | 'relay-console' | 'salvage-cabinet' | 'star-map-table' | 'reactor-vase' | 'crew-bench' | 'archive-frame' | 'signal-lantern';
export type HomeSlotId = 'habitat-slot-1' | 'habitat-slot-2' | 'habitat-slot-3' | 'habitat-slot-4';
export type CargoId =
  | 'recovered-parts'
  | 'blueprint-chip'
  | 'display-relic'
  | 'alloy-scrap'
  | 'circuit-core'
  | 'signal-memory'
  | 'habitat-textile'
  | 'colonial-badge'
  | 'star-map-fragment'
  | 'reactor-shard'
  | 'void-seed'
  | 'archive-film';
export type AchievementId =
  | 'first-extraction'
  | 'pet-victory'
  | 'no-damage'
  | 'single-weapon'
  | 'elite-low-health'
  | 'four-weapon-types'
  | 'brutal-clear'
  | 'nightmare-clear';
export type DifficultyId = 'standard' | 'veteran' | 'brutal' | 'nightmare';
export type AudioCueId =
  | 'ui.confirm'
  | 'combat.weapon-shot'
  | 'combat.enemy-hit'
  | 'combat.player-hit'
  | 'combat.stage-clear'
  | 'combat.elite-enter'
  | 'combat.boss-phase'
  | 'combat.loot'
  | 'combat.extract';

export type ContentId = PetId | EquipmentId | EnemyId | RouteId | UpgradeId | FurnitureId | CargoId | AchievementId | DifficultyId;
