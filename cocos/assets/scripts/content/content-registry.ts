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
import { ACTIVE_EXPEDITION, A0_CONTRACT, A1_EXPEDITION, A1_EXPEDITION_STAGES, ARENA, FULL_EXPEDITION, FULL_EXPEDITION_STAGES } from './stages';
import { UPGRADES, WEAPON_PROGRESSIONS } from './upgrades';
import { LOOT } from './loot';
import { FURNITURE } from './furniture';
import { ROOM_TEMPLATES, TAILWAKE_HABITAT } from './rooms';
import { FURNITURE_RECIPES } from './home-crafting';
import { ACHIEVEMENTS, DIFFICULTIES } from './achievements';
import { HOME_FURNITURE_REACTIONS, HOME_PET_CONTEXT_REACTIONS, HOME_PET_REACTIONS, HOME_RETURN_GREETINGS, HOME_SOCIAL_REACTIONS, HOME_TROPHY_REACTIONS, findHomeFurnitureReaction, findHomePetReaction, findHomeReturnGreeting, findHomeSocialReaction, findHomeTrophyReaction } from './home-reactions';
import { HOME_PET_ANIMATIONS, findHomePetAnimation } from './home-pet-animations';
import { HOME_TROPHIES, findHomeTrophiesForAchievement, findHomeTrophiesForRoute, findHomeTrophy } from './home-trophies';
import { EQUIPMENT_UNLOCKS, findNextEquipmentUnlock, resolveEquipmentUnlocks } from './equipment-unlocks';
import { HOME_ROOM_STYLES, findHomeRoomStyle } from './room-styles';
import { HOME_PET_FURNITURE_PREFERENCES, findHomePetFurniturePreference, homePetFurniturePreferenceWeight } from './home-pet-preferences';
import { PET_LOADOUT_GUIDANCE, findPetLoadoutGuidance, resolvePetLoadoutCoverage, supportsPetRuleEquipment } from './pet-loadout-guidance';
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
  furnitureRecipes: FURNITURE_RECIPES,
  rooms: ROOM_TEMPLATES,
  achievements: ACHIEVEMENTS,
  difficulties: DIFFICULTIES,
  homePetReactions: HOME_PET_REACTIONS,
  homePetContextReactions: HOME_PET_CONTEXT_REACTIONS,
  homeReturnGreetings: HOME_RETURN_GREETINGS,
  homeFurnitureReactions: HOME_FURNITURE_REACTIONS,
  homeSocialReactions: HOME_SOCIAL_REACTIONS,
  homeTrophyReactions: HOME_TROPHY_REACTIONS,
  homePetAnimations: HOME_PET_ANIMATIONS,
  homeTrophies: HOME_TROPHIES,
  homeRoomStyles: HOME_ROOM_STYLES,
  homePetFurniturePreferences: HOME_PET_FURNITURE_PREFERENCES,
  equipmentUnlocks: EQUIPMENT_UNLOCKS,
  petLoadoutGuidance: PET_LOADOUT_GUIDANCE,
  arena: ARENA,
  stageContract: A0_CONTRACT,
  stages: ACTIVE_EXPEDITION.stages,
  expedition: ACTIVE_EXPEDITION,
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
  ACTIVE_EXPEDITION,
  A1_EXPEDITION,
  A1_EXPEDITION_STAGES,
  ARENA,
  FULL_EXPEDITION,
  FULL_EXPEDITION_STAGES,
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
  FURNITURE_RECIPES,
  ROOM_TEMPLATES,
  TAILWAKE_HABITAT,
  ACHIEVEMENTS,
  DIFFICULTIES,
  HOME_PET_REACTIONS,
  HOME_PET_CONTEXT_REACTIONS,
  findHomePetReaction,
  HOME_RETURN_GREETINGS,
  findHomeReturnGreeting,
  HOME_FURNITURE_REACTIONS,
  findHomeFurnitureReaction,
  HOME_SOCIAL_REACTIONS,
  findHomeSocialReaction,
  HOME_TROPHY_REACTIONS,
  findHomeTrophyReaction,
  HOME_PET_ANIMATIONS,
  findHomePetAnimation,
  HOME_TROPHIES,
  findHomeTrophiesForAchievement,
  findHomeTrophiesForRoute,
  findHomeTrophy,
  HOME_ROOM_STYLES,
  findHomeRoomStyle,
  HOME_PET_FURNITURE_PREFERENCES,
  findHomePetFurniturePreference,
  homePetFurniturePreferenceWeight,
  EQUIPMENT_UNLOCKS,
  findNextEquipmentUnlock,
  resolveEquipmentUnlocks,
  PET_LOADOUT_GUIDANCE,
  findPetLoadoutGuidance,
  resolvePetLoadoutCoverage,
  supportsPetRuleEquipment,
};
export type { EnemyId, EquipmentId, PetId, RouteId, UpgradeId };
