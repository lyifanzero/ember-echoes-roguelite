import { HomeCoordinator } from '../assets/scripts/application/HomeCoordinator';
import { FURNITURE, TAILWAKE_HABITAT } from '../assets/scripts/content/content-registry';
import { buildHomeSceneHitRegions } from '../assets/scripts/core/home/HomeSceneInteraction';
import { HOME_VIEWPORT } from '../assets/scripts/core/home/HomeSceneProjection';
import { ProfileState } from '../assets/scripts/core/profile/ProfileState';

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

const profile = new ProfileState();
assert(profile.unlockTrophy({ id: 'warden-core', sourceType: 'boss', sourceId: 'boss', unlockedAt: 42, visualVariant: 'warm-core' }), 'command-truth fixture requires one permanent trophy');
const coordinator = new HomeCoordinator(profile, 'cat-scout');
assert(coordinator.dispatch({ type: 'home.layout-switch', layoutId: 'habitat-gallery' }).changed, 'command-truth fixture requires the two-interaction gallery preset');
coordinator.consumeEvents();

let home = coordinator.snapshot();
const bench = home.interactions.find((item) => item.furnitureId === 'crew-bench' && item.available);
const starMap = home.interactions.find((item) => item.furnitureId === 'star-map-table' && item.available);
assert(bench && starMap, 'gallery preset must publish bench and star-map interaction identities');
let hits = buildHomeSceneHitRegions(home, TAILWAKE_HABITAT, FURNITURE, HOME_VIEWPORT, 'side');
const freeBenchHit = hits.find((hit) => hit.kind === 'furniture' && hit.furnitureInstanceId === bench.furnitureInstanceId);
const initialMapHit = hits.find((hit) => hit.kind === 'furniture' && hit.furnitureInstanceId === starMap.furnitureInstanceId);
assert(freeBenchHit?.kind === 'furniture' && freeBenchHit.canDirect
  && initialMapHit?.kind === 'furniture' && initialMapHit.canDirect, 'free furniture must be directly actionable from the room scene');

assert(coordinator.dispatch({ type: 'home.pet-use', pointId: bench.pointId }).changed, 'first bench direction must be accepted');
for (let step = 0; step < 50 && coordinator.snapshot().pet.state !== 'sleep'; step++) coordinator.dispatch({ type: 'home.tick', deltaSeconds: 0.2 });
home = coordinator.snapshot();
assert(home.pet.state === 'sleep' && home.pet.pointId === bench.pointId && home.pet.intent === 'furniture', 'focused pet must actually arrive and occupy the requested bench');
hits = buildHomeSceneHitRegions(home, TAILWAKE_HABITAT, FURNITURE, HOME_VIEWPORT, 'side');
const occupiedBenchHit = hits.find((hit) => hit.kind === 'furniture' && hit.furnitureInstanceId === bench.furnitureInstanceId);
const freeMapHit = hits.find((hit) => hit.kind === 'furniture' && hit.furnitureInstanceId === starMap.furnitureInstanceId);
assert(occupiedBenchHit?.kind === 'furniture' && !occupiedBenchHit.canDirect, 'the room scene must not promise another direction command for the same occupied furniture');
assert(freeMapHit?.kind === 'furniture' && freeMapHit.canDirect, 'using one furniture must not prevent redirecting the focused pet to a different free endpoint');

coordinator.consumeEvents();
const remainingBeforeDuplicate = home.pet.stateRemaining;
assert(!coordinator.dispatch({ type: 'home.pet-use', pointId: bench.pointId }).changed, 'repeating the same active furniture command must be a semantic no-op');
home = coordinator.snapshot();
assert(home.pet.stateRemaining === remainingBeforeDuplicate && coordinator.consumeEvents().length === 0, 'a rejected duplicate must not restart the animation timer or emit a false directed event');

assert(coordinator.dispatch({ type: 'home.pet-use', pointId: starMap.pointId }).changed, 'a different free furniture target must still accept immediate redirection');
assert(coordinator.consumeEvents().some((event) => event.type === 'home.pet-directed' && event.pointId === starMap.pointId), 'real redirection must retain its exact public event');
for (let step = 0; step < 50 && coordinator.snapshot().pet.state !== 'observe'; step++) coordinator.dispatch({ type: 'home.tick', deltaSeconds: 0.2 });
home = coordinator.snapshot();
assert(home.pet.state === 'observe' && home.pet.pointId === starMap.pointId, 'focused pet must arrive at the second endpoint through the normal route');

const observationRemaining = home.pet.stateRemaining;
assert(coordinator.dispatch({ type: 'home.trophy-display', trophyId: 'warden-core', furnitureInstanceId: starMap.furnitureInstanceId, slotIndex: 0 }).changed, 'displaying a trophy on the furniture currently being observed must remain a legal durable transaction');
home = coordinator.snapshot();
assert(home.pet.stateRemaining === observationRemaining && home.pet.activityText === '第三关的余烬，终于安静了。', 'an in-place trophy memory must appear immediately without restarting the current observation timer');

console.log('Cocos H2 interaction command-truth test passed: scene availability, duplicate no-op, real redirection and in-place trophy memory remain consistent.');
