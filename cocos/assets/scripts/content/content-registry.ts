import { ENEMIES } from './enemies';
import {
  EMBER_REPEATER,
  EQUIPMENT,
  PULSE_COIL,
  RIFT_RAILGUN,
  SENTRY_NODE,
  SLAG_SHOTGUN,
  STAR_RING_BLADE,
  TWIN_ARC,
  FORGE_SPRAYER,
  ARC_COIL,
} from './equipment';
import { PETS } from './pets';
import { ROUTES } from './routes';
import { A0_CONTRACT, ARENA, STAGES } from './stages';
import { UPGRADES, WEAPON_PROGRESSIONS } from './upgrades';
import { LOOT } from './loot';
import { FURNITURE } from './furniture';
import { ACHIEVEMENTS, DIFFICULTIES } from './achievements';
import type { EnemyId, EquipmentId, PetId, RouteId, UpgradeId } from '../core/contracts/ids';

export const CONTENT = Object.freeze({
  pets: PETS,
  equipment: EQUIPMENT,
  enemies: ENEMIES,
  routes: ROUTES,
  upgrades: UPGRADES,
  weaponProgressions: WEAPON_PROGRESSIONS,
  loot: LOOT,
  furniture: FURNITURE,
  achievements: ACHIEVEMENTS,
  difficulties: DIFFICULTIES,
  arena: ARENA,
  stageContract: A0_CONTRACT,
  stages: STAGES,
  weapons: Object.freeze({
    emberRepeater: EMBER_REPEATER,
    starRingBlade: STAR_RING_BLADE,
    twinArc: TWIN_ARC,
    pulseCoil: PULSE_COIL,
    sentryNode: SENTRY_NODE,
    riftRailgun: RIFT_RAILGUN,
    slagShotgun: SLAG_SHOTGUN,
    forgeSprayer: FORGE_SPRAYER,
    arcCoil: ARC_COIL,
  }),
});

export function findPet(id: PetId) {
  return PETS.find((pet) => pet.id === id) ?? PETS[0];
}

export function findEquipment(id: EquipmentId) {
  return EQUIPMENT.find((item) => item.id === id) ?? EQUIPMENT[0];
}

export function findEnemy(id: EnemyId) {
  return ENEMIES.find((enemy) => enemy.id === id) ?? ENEMIES[0];
}

export function findRoute(id: RouteId) {
  return ROUTES.find((route) => route.id === id) ?? ROUTES[0];
}

export function findUpgrade(id: UpgradeId) {
  return UPGRADES.find((upgrade) => upgrade.id === id) ?? UPGRADES[0];
}

export {
  A0_CONTRACT,
  ARENA,
  STAGES,
  EMBER_REPEATER,
  ENEMIES,
  EQUIPMENT,
  PETS,
  PULSE_COIL,
  RIFT_RAILGUN,
  ROUTES,
  SENTRY_NODE,
  SLAG_SHOTGUN,
  STAR_RING_BLADE,
  TWIN_ARC,
  FORGE_SPRAYER,
  ARC_COIL,
  UPGRADES,
  WEAPON_PROGRESSIONS,
  LOOT,
  FURNITURE,
  ACHIEVEMENTS,
  DIFFICULTIES,
};
export type { EnemyId, EquipmentId, PetId, RouteId, UpgradeId };
