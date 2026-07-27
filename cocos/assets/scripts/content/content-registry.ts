import { ENEMIES } from './enemies';
import {
  EMBER_REPEATER,
  EQUIPMENT,
  PULSE_COIL,
  SENTRY_NODE,
  STAR_RING_BLADE,
  TWIN_ARC,
} from './equipment';
import { PETS } from './pets';
import { ROUTES } from './routes';
import { A0_CONTRACT, ARENA } from './stages';
import { UPGRADES } from './upgrades';
import type { EnemyId, EquipmentId, PetId, RouteId, UpgradeId } from '../core/contracts/ids';

export const CONTENT = Object.freeze({
  pets: PETS,
  equipment: EQUIPMENT,
  enemies: ENEMIES,
  routes: ROUTES,
  upgrades: UPGRADES,
  arena: ARENA,
  stageContract: A0_CONTRACT,
  weapons: Object.freeze({
    emberRepeater: EMBER_REPEATER,
    starRingBlade: STAR_RING_BLADE,
    twinArc: TWIN_ARC,
    pulseCoil: PULSE_COIL,
    sentryNode: SENTRY_NODE,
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
  EMBER_REPEATER,
  ENEMIES,
  EQUIPMENT,
  PETS,
  PULSE_COIL,
  ROUTES,
  SENTRY_NODE,
  STAR_RING_BLADE,
  TWIN_ARC,
  UPGRADES,
};
export type { EnemyId, EquipmentId, PetId, RouteId, UpgradeId };

