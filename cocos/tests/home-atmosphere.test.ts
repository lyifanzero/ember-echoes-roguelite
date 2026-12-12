import { HomeCoordinator } from '../assets/scripts/application/HomeCoordinator';
import { FURNITURE, TAILWAKE_HABITAT, findHomeFurnitureReaction } from '../assets/scripts/content/content-registry';
import type { HomePlacementSnapshot } from '../assets/scripts/core/contracts/snapshots';
import { resolveHomeAtmosphere } from '../assets/scripts/core/home/HomeAtmosphere';
import { ProfileState } from '../assets/scripts/core/profile/ProfileState';

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

function placement(instanceId: string, furnitureId: HomePlacementSnapshot['furnitureId'], x: number): HomePlacementSnapshot {
  return {
    instanceId,
    furnitureId,
    roomId: 'tailwake-habitat',
    layer: 'floor',
    x,
    y: 1,
    rotation: 0,
    anchorId: null,
    displayItemId: null,
  };
}

const empty = resolveHomeAtmosphere([], FURNITURE, []);
assert(empty.tier === 'bare' && empty.warmth === 0 && empty.comfort === 0 && empty.memory === 0 && empty.activity === 0, 'an empty room must report a factual zero atmosphere instead of invented comfort');
const starterPlacements = [placement('crew-bench-test', 'crew-bench', 1), placement('star-map-test', 'star-map-table', 6)];
const lived = resolveHomeAtmosphere(starterPlacements, FURNITURE, []);
assert(lived.tier === 'warm' && lived.warmth === 2 && lived.comfort === 4 && lived.memory === 0 && lived.activity === 2, 'starter sleep and observation furniture must create a deterministic warm living-space summary');
const remembered = resolveHomeAtmosphere(starterPlacements, FURNITURE, [{ furnitureInstanceId: 'star-map-test', slotIndex: 0, trophyId: 'route-memory' }]);
assert(remembered.tier === 'story-rich' && remembered.memory === 3, 'a trophy displayed on active furniture must raise only the descriptive memory dimension');
const inactiveMemory = resolveHomeAtmosphere(starterPlacements, FURNITURE, [{ furnitureInstanceId: 'inactive-lamp', slotIndex: 0, trophyId: 'hidden-memory' }]);
assert(inactiveMemory.memory === 0, 'trophies attached to furniture outside the active layout must not illuminate the visible room atmosphere');

assert(FURNITURE.filter((item) => item.interaction).length === 9, 'H2 furniture content must expose nine real interaction destinations across floor and wall furniture');
assert(findHomeFurnitureReaction('cat-scout', 'salvage-cabinet') === '每一格都该有自己的标签。', 'crafted storage must have a pet-and-furniture-specific cat response');
assert(findHomeFurnitureReaction('rabbit-scavenger', 'reactor-vase') === '里面像有一小团日出。', 'crafted decoration must have a distinct rabbit response');

const profile = new ProfileState();
const coordinator = new HomeCoordinator(profile, profile.homeResidentPetId);
assert(coordinator.snapshot().atmosphere.tier === 'bare', 'fresh life layout must expose its actual empty-room atmosphere');
coordinator.dispatch({ type: 'home.layout-switch', layoutId: 'habitat-gallery' });
const gallery = coordinator.snapshot();
assert(gallery.atmosphere.tier === 'warm' && gallery.interactions.filter((item) => item.available && item.status === 'free').length === 2, 'the starter gallery preset must visibly differ and expose two free interaction endpoints');
const benchInteraction = gallery.interactions.find((item) => item.furnitureId === 'crew-bench' && item.available);
assert(benchInteraction, 'starter gallery must publish its bench endpoint');
assert(coordinator.dispatch({ type: 'home.pet-use', petId: 'dog-warden', pointId: benchInteraction.pointId }).changed, 'dog must be able to reserve the free gallery bench');
let directed = coordinator.snapshot();
let benchStatus = directed.interactions.find((item) => item.pointId === benchInteraction.pointId);
assert(benchStatus?.status === 'reserved' && benchStatus.petId === 'dog-warden', 'accepted direction must immediately expose the exact reservation owner');
assert(!coordinator.dispatch({ type: 'home.pet-use', petId: 'cat-scout', pointId: benchInteraction.pointId }).changed, 'another pet must not steal a visibly reserved interaction');
for (let step = 0; step < 40 && coordinator.snapshot().pets.find((pet) => pet.petId === 'dog-warden')?.state !== 'sleep'; step++) {
  coordinator.dispatch({ type: 'home.tick', deltaSeconds: 0.2 });
}
directed = coordinator.snapshot();
benchStatus = directed.interactions.find((item) => item.pointId === benchInteraction.pointId);
const restingDog = directed.pets.find((pet) => pet.petId === 'dog-warden');
assert(benchStatus?.status === 'occupied' && benchStatus.petId === 'dog-warden', 'arrival must promote a reservation to factual occupied status');
assert(restingDog?.state === 'sleep' && restingDog.activityText === '守备间歇，休息一下。', 'actual bench arrival must expose the dog-specific furniture line during the sleep state');
assert(directed.pets.filter((pet) => pet.activityText).length === 1, 'furniture activity text must remain scoped to the one pet actually using that endpoint');

assert(profile.unlockFurniture('reactor-vase'), 'atmosphere draft test requires the crafted decoration instance');
const vase = profile.homeInventory.snapshot().find((item) => item.furnitureId === 'reactor-vase');
assert(vase, 'unlocking the reactor vase must create a concrete furniture instance');
const atmosphereBeforeDraft = coordinator.snapshot().atmosphere;
coordinator.dispatch({ type: 'home.edit-begin' });
coordinator.dispatch({ type: 'home.furniture-place', instanceId: vase.instanceId, x: 5, y: 4, layer: 'floor', anchorId: null });
assert(coordinator.snapshot().atmosphere.warmth === atmosphereBeforeDraft.warmth, 'uncommitted editing drafts must not change live room lighting or atmosphere truth');
coordinator.dispatch({ type: 'home.edit-commit' });
const decorated = coordinator.snapshot();
assert(decorated.atmosphere.warmth === atmosphereBeforeDraft.warmth + 3 && decorated.atmosphere.activity === atmosphereBeforeDraft.activity + 1, 'committing a crafted decoration must update visible warmth and add its real observation endpoint');

console.log('Cocos H2 home atmosphere test passed: committed-layout ambience, active memories, nine interactions, exact reservations and furniture dialogue.');
