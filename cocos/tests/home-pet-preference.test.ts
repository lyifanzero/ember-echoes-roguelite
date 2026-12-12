import { HomeCoordinator } from '../assets/scripts/application/HomeCoordinator';
import {
  FURNITURE,
  HOME_PET_FURNITURE_PREFERENCES,
  findHomePetFurniturePreference,
  homePetFurniturePreferenceWeight,
} from '../assets/scripts/content/content-registry';
import type { RoomTemplateDefinition } from '../assets/scripts/core/contracts/content-schema';
import type { FurnitureId, PetId, RoomPointId } from '../assets/scripts/core/contracts/ids';
import { PetHomeAgent } from '../assets/scripts/core/home/PetHomeAgent';
import { ProfileState } from '../assets/scripts/core/profile/ProfileState';

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

const a1Pets: readonly PetId[] = ['cat-scout', 'dog-warden', 'rabbit-scavenger'];
const allFurnitureIds = FURNITURE.map((item) => item.id);
const declaredFavorites = HOME_PET_FURNITURE_PREFERENCES.flatMap((preference) => preference.furnitureWeights.map((item) => item.furnitureId));
assert(HOME_PET_FURNITURE_PREFERENCES.length === 3, 'the H2 slice must declare one preference profile for each A1 resident');
assert(new Set(declaredFavorites).size === allFurnitureIds.length && allFurnitureIds.every((id) => declaredFavorites.includes(id)), 'the three identity profiles must partition all nine current furniture types without duplicate favorite ownership');
for (const preference of HOME_PET_FURNITURE_PREFERENCES) {
  assert(preference.furnitureWeights.length === 3, 'each A1 resident must expose exactly three ordered furniture preferences');
  assert(preference.furnitureWeights.every((item, index, items) => item.weight > 1 && (index === 0 || items[index - 1].weight > item.weight)), 'preference weights must be positive, ordered and stronger than the exploration baseline');
}

const hubId: RoomPointId = 'preference-hub';
const pointId = (furnitureId: FurnitureId): RoomPointId => `preference:${furnitureId}`;
const room: RoomTemplateDefinition = {
  id: 'tailwake-habitat',
  name: '偏好测试舱',
  gridWidth: 12,
  gridHeight: 6,
  entrancePointId: hubId,
  wallAnchors: [],
  activityPoints: [
    { id: hubId, x: 6, y: 2, kind: 'idle', links: allFurnitureIds.map(pointId) },
    ...allFurnitureIds.map((furnitureId, index) => ({
      id: pointId(furnitureId),
      x: 1 + index,
      y: 4,
      kind: FURNITURE.find((item) => item.id === furnitureId)?.interaction ?? 'observe',
      links: [hubId],
      furnitureId,
    })),
  ],
};
const allPointIds = new Set(room.activityPoints.map((point) => point.id));

function autonomousSignature(petId: PetId): { signature: string; total: number; favoriteHits: number } {
  const preference = findHomePetFurniturePreference(petId);
  assert(preference, `missing furniture preference for ${petId}`);
  const favoriteIds = new Set(preference.furnitureWeights.map((item) => item.furnitureId));
  const counts = new Map<FurnitureId, number>();
  const agent = new PetHomeAgent(
    petId,
    room,
    0x9e3779b9,
    hubId,
    (furnitureId) => homePetFurniturePreferenceWeight(petId, furnitureId),
  );
  for (let step = 0; step < 2400; step++) {
    const before = agent.snapshot();
    agent.update(10, allPointIds, allPointIds);
    const after = agent.snapshot();
    if (before.pointId !== hubId || before.state !== 'idle' || after.state !== 'walk' || !after.targetPointId?.startsWith('preference:')) continue;
    const furnitureId = after.targetPointId.slice('preference:'.length) as FurnitureId;
    counts.set(furnitureId, (counts.get(furnitureId) ?? 0) + 1);
  }
  const total = [...counts.values()].reduce((sum, count) => sum + count, 0);
  const favoriteHits = [...counts.entries()].filter(([id]) => favoriteIds.has(id)).reduce((sum, [, count]) => sum + count, 0);
  assert(total >= 250, `${petId} must make enough autonomous choices for a stable behavioral proof`);
  assert(favoriteHits / total >= 0.68, `${petId} must visibly favor its declared furniture while retaining non-favorite exploration`);
  const orderedFavoriteCounts = preference.furnitureWeights.map((item) => counts.get(item.furnitureId) ?? 0);
  assert(orderedFavoriteCounts[0] > orderedFavoriteCounts[1] && orderedFavoriteCounts[1] > orderedFavoriteCounts[2], `${petId} autonomous visits must preserve the declared primary, secondary and tertiary preference order`);
  assert(allFurnitureIds.some((id) => !favoriteIds.has(id) && (counts.get(id) ?? 0) > 0), `${petId} must retain a non-zero chance to explore furniture outside its favorites`);
  return {
    signature: allFurnitureIds.map((id) => `${id}:${counts.get(id) ?? 0}`).join('|'),
    total,
    favoriteHits,
  };
}

const preferenceSummaries: string[] = [];
for (const petId of a1Pets) {
  const first = autonomousSignature(petId);
  const second = autonomousSignature(petId);
  assert(first.signature === second.signature, `${petId} preference behavior must remain deterministic for the same seed and tick stream`);
  preferenceSummaries.push(`${petId}:${Math.round(first.favoriteHits / first.total * 100)}%`);
}

const cat = new PetHomeAgent('cat-scout', room, 0x12345678, hubId, (furnitureId) => homePetFurniturePreferenceWeight('cat-scout', furnitureId));
const playerTarget = pointId('orbit-yarn');
assert(cat.requestUse(playerTarget, allPointIds, allPointIds), 'a player must still be able to direct the cat to a non-favorite furniture endpoint');
assert(cat.snapshot().intent === 'furniture' && cat.snapshot().destinationPointId === playerTarget, 'player furniture direction must override autonomous preference without rerouting to a favorite');

const home = new HomeCoordinator(new ProfileState(), 'cat-scout').snapshot();
for (const petId of a1Pets) {
  const pet = home.pets.find((candidate) => candidate.petId === petId);
  const declared = findHomePetFurniturePreference(petId)?.furnitureWeights.map((item) => item.furnitureId) ?? [];
  assert(pet && pet.favoriteFurnitureIds.join('|') === declared.join('|'), 'the public home snapshot must expose each resident ordered preferences for honest presentation');
}

console.log(`Cocos H2 pet preference test passed: three identities, nine furniture affinities, seeded variety and player priority are factual (${preferenceSummaries.join(' ')}).`);
