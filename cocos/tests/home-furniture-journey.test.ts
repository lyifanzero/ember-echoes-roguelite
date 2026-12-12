import { HomeCoordinator } from '../assets/scripts/application/HomeCoordinator';
import { FURNITURE } from '../assets/scripts/content/content-registry';
import type { GameEvent } from '../assets/scripts/core/contracts/events';
import { resolveHomeFurnitureJourney } from '../assets/scripts/core/home/HomeFurnitureJourney';
import { ProfileState } from '../assets/scripts/core/profile/ProfileState';
import { HomeScreenState } from '../assets/scripts/presentation/home/HomeScreenState';

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

function observe(state: HomeScreenState, coordinator: HomeCoordinator, events: readonly GameEvent[]): void {
  const home = coordinator.snapshot();
  for (const event of events) state.observeGameEvent(event, home);
}

const profile = new ProfileState();
profile.depositItems([
  { id: 'habitat-textile', quantity: 2 },
  { id: 'circuit-core', quantity: 1 },
]);
const coordinator = new HomeCoordinator(profile, 'cat-scout');
const screenState = new HomeScreenState();

assert(coordinator.dispatch({ type: 'home.furniture-craft', furnitureId: 'orbit-yarn' }).changed, 'the journey fixture must craft through the public home command');
const craftEvents = coordinator.consumeEvents();
observe(screenState, coordinator, craftEvents);
const craftedEvent = craftEvents.find((event) => event.type === 'home.furniture-crafted');
assert(craftedEvent?.type === 'home.furniture-crafted', 'crafting must expose the exact new furniture instance to the presentation journey');
assert(screenState.recentCraftedInstanceId === craftedEvent.instanceId, 'the session-only UI state must follow the exact crafted instance rather than only its furniture type');

let journey = resolveHomeFurnitureJourney(coordinator.snapshot(), FURNITURE, screenState.recentCraftedInstanceId);
assert(journey?.kind === 'place' && journey.action === 'edit' && journey.instanceId === craftedEvent.instanceId, 'an unplaced crafted instance must lead directly into editing');
const instanceIds = coordinator.snapshot().furnitureInstances.map((instance) => instance.instanceId);
screenState.openEditAt(instanceIds, journey.instanceId, 4);
assert(screenState.panelMode === 'life' && screenState.selectedInstanceId === journey.instanceId, 'opening the journey editor must leave workshop mode and select the exact instance');
assert(screenState.editInventoryPage === Math.floor(instanceIds.indexOf(journey.instanceId) / 4), 'the crafted instance must open on its exact inventory page, including later pages');

assert(coordinator.dispatch({ type: 'home.edit-begin' }).changed, 'the journey must enter the normal transactional editor');
observe(screenState, coordinator, coordinator.consumeEvents());
journey = resolveHomeFurnitureJourney(coordinator.snapshot(), FURNITURE, screenState.recentCraftedInstanceId);
assert(journey?.kind === 'place' && journey.action === null && journey.detail.includes('地面网格'), 'while editing, the selected unplaced furniture must explain the physical placement action without a second hidden command');

assert(coordinator.dispatch({ type: 'home.furniture-place', instanceId: craftedEvent.instanceId, x: 5, y: 1, layer: 'floor', anchorId: null }).changed, 'the exact crafted instance must enter the room draft');
observe(screenState, coordinator, coordinator.consumeEvents());
journey = resolveHomeFurnitureJourney(coordinator.snapshot(), FURNITURE, screenState.recentCraftedInstanceId);
assert(journey?.kind === 'save' && journey.action === 'commit', 'a drafted new furniture item must explicitly lead to saving before promising live interaction');

assert(coordinator.dispatch({ type: 'home.edit-commit' }).changed, 'saving must use the public atomic layout commit');
observe(screenState, coordinator, coordinator.consumeEvents());
journey = resolveHomeFurnitureJourney(coordinator.snapshot(), FURNITURE, screenState.recentCraftedInstanceId);
assert(journey?.kind === 'interact' && journey.action === 'use' && journey.pointId, 'a committed interactive item must lead to its exact live activity point');

assert(coordinator.dispatch({ type: 'home.layout-switch', layoutId: 'habitat-gallery' }).changed, 'the fixture must be able to leave the layout containing the new furniture');
observe(screenState, coordinator, coordinator.consumeEvents());
journey = resolveHomeFurnitureJourney(coordinator.snapshot(), FURNITURE, screenState.recentCraftedInstanceId);
assert(journey?.kind === 'switch-layout' && journey.action === 'layout' && journey.layoutId === 'habitat-life', 'an inactive crafted placement must lead back to the exact saved layout instead of asking the player to place a duplicate');
assert(coordinator.dispatch({ type: 'home.layout-switch', layoutId: journey.layoutId }).changed, 'the exact journey layout target must be accepted publicly');
observe(screenState, coordinator, coordinator.consumeEvents());

journey = resolveHomeFurnitureJourney(coordinator.snapshot(), FURNITURE, screenState.recentCraftedInstanceId);
assert(journey?.action === 'use' && journey.pointId, 'returning to the correct layout must restore the exact interaction action');
assert(coordinator.dispatch({ type: 'home.pet-use', pointId: journey.pointId }).changed, 'the journey interaction must route through the normal pet command');
const directedEvents = coordinator.consumeEvents();
observe(screenState, coordinator, directedEvents);
assert(directedEvents.some((event) => event.type === 'home.pet-directed' && event.pointId === journey?.pointId), 'the final step must be confirmed by the exact accepted pet direction event');
assert(screenState.recentCraftedInstanceId === null, 'an accepted direction to the crafted furniture must finish the session-only journey');
assert(resolveHomeFurnitureJourney(coordinator.snapshot(), FURNITURE, screenState.recentCraftedInstanceId) === null, 'the completed journey must stop competing with ordinary home guidance');

screenState.observeGameEvent(craftedEvent, coordinator.snapshot());
screenState.resetForExit();
assert(screenState.recentCraftedInstanceId === null, 'leaving home must clear unfinished presentation guidance without writing a seen flag');

console.log('Cocos H2 furniture journey test passed: exact crafted instance, inventory page, draft save, layout recovery and routed pet use form one session-only chain.');
