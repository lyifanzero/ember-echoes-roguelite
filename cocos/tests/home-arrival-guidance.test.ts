import { HomeCoordinator } from '../assets/scripts/application/HomeCoordinator';
import { FURNITURE, FURNITURE_RECIPES, HOME_TROPHIES } from '../assets/scripts/content/content-registry';
import { resolveHomeArrivalGuidance } from '../assets/scripts/core/home/HomeArrivalGuidance';
import { ProfileState } from '../assets/scripts/core/profile/ProfileState';
import { HomeScreenState } from '../assets/scripts/presentation/home/HomeScreenState';

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

{
  const profile = new ProfileState();
  const coordinator = new HomeCoordinator(profile, 'cat-scout');
  assert(resolveHomeArrivalGuidance(coordinator.snapshot(), FURNITURE, HOME_TROPHIES) === null, 'a fresh home without an actionable return result must not show permanent guidance noise');
}

{
  const profile = new ProfileState();
  profile.depositItems(FURNITURE_RECIPES[5].costs.map((cost) => ({ id: cost.cargoId, quantity: cost.quantity })));
  const coordinator = new HomeCoordinator(profile, 'cat-scout');
  let guidance = resolveHomeArrivalGuidance(coordinator.snapshot(), FURNITURE, HOME_TROPHIES);
  assert(guidance?.kind === 'craftable' && guidance.furnitureId === 'orbit-yarn' && guidance.action === 'workshop', 'stored return materials must point directly to the first truly craftable recipe');

  assert(profile.unlockTrophy({ id: 'return-beacon', sourceType: 'achievement', sourceId: 'first-extraction', unlockedAt: 86_400_000, visualVariant: 'return-badge' }), 'arrival priority fixture requires one earned return trophy');
  guidance = resolveHomeArrivalGuidance(coordinator.snapshot(), FURNITURE, HOME_TROPHIES);
  assert(guidance?.kind === 'display-layout' && guidance.trophyId === 'return-beacon' && guidance.action === 'layout' && guidance.layoutId === 'habitat-gallery', 'an undisplayed return trophy must prefer an existing alternate display layout over unnecessary editing');
  assert(coordinator.dispatch({ type: 'home.layout-switch', layoutId: guidance.layoutId }).changed, 'arrival fixture must switch to the exact guided display layout through the public command');
  guidance = resolveHomeArrivalGuidance(coordinator.snapshot(), FURNITURE, HOME_TROPHIES);
  assert(guidance?.kind === 'trophy' && guidance.action === 'collection', 'the same pending trophy must route directly to the catalog once a real display slot becomes active');

  const withoutPlacements = {
    ...coordinator.snapshot(),
    rooms: coordinator.snapshot().rooms.map((room) => ({ ...room, placements: [] })),
    layoutSlots: coordinator.snapshot().layoutSlots.map((slot) => ({ ...slot, placements: [] })),
  };
  guidance = resolveHomeArrivalGuidance(withoutPlacements, FURNITURE, HOME_TROPHIES);
  assert(guidance?.kind === 'display-space' && guidance.action === 'edit', 'a pending trophy without a real display slot must route to room editing instead of promising an impossible display');

  guidance = resolveHomeArrivalGuidance(coordinator.snapshot(), FURNITURE, HOME_TROPHIES, 'return-beacon');
  assert(guidance?.kind === 'selected-trophy' && guidance.action === 'display' && guidance.furnitureInstanceId && guidance.slotIndex === 0 && guidance.detail.includes('槽1'), 'an explicitly selected collectible must advance to one exact real display transaction instead of repeating the catalog instruction');
  assert(coordinator.dispatch({
    type: 'home.trophy-display',
    trophyId: guidance.trophyId!,
    furnitureInstanceId: guidance.furnitureInstanceId,
    slotIndex: guidance.slotIndex,
  }).changed, 'the selected-trophy guidance target must be accepted by the public display command');
  assert(resolveHomeArrivalGuidance(coordinator.snapshot(), FURNITURE, HOME_TROPHIES, 'return-beacon')?.kind !== 'selected-trophy', 'completed display guidance must immediately leave the selected step when the authoritative snapshot changes');
}

{
  const profile = new ProfileState();
  assert(profile.unlockTrophy({ id: 'return-beacon', sourceType: 'achievement', sourceId: 'first-extraction', unlockedAt: 86_400_000, visualVariant: 'return-badge' }), 'style guidance fixture requires its milestone trophy');
  const coordinator = new HomeCoordinator(profile, 'cat-scout');
  assert(coordinator.dispatch({ type: 'home.layout-switch', layoutId: 'habitat-gallery' }).changed, 'style fixture must activate its saved display layout through the public command');
  const home = coordinator.snapshot();
  const displayFurniture = home.rooms[0]?.placements.find((placement) => FURNITURE.some((definition) => definition.id === placement.furnitureId && definition.displaySlots > 0));
  assert(displayFurniture, 'default home must expose one legal display fixture for return guidance');
  assert(coordinator.dispatch({ type: 'home.trophy-display', trophyId: 'return-beacon', furnitureInstanceId: displayFurniture.instanceId, slotIndex: 0 }).changed, 'style fixture must resolve the higher-priority trophy task through the public command');
  let guidance = resolveHomeArrivalGuidance(coordinator.snapshot(), FURNITURE, HOME_TROPHIES);
  assert(guidance?.kind === 'room-style' && guidance.action === 'styles' && guidance.roomStyleId === 'return-signal', 'after display is resolved, the unlocked milestone shell must become the next honest home action');
  assert(coordinator.dispatch({ type: 'home.room-style-select', styleId: 'return-signal' }).changed, 'arrival guidance target room style must be selectable through the public command');
  assert(resolveHomeArrivalGuidance(coordinator.snapshot(), FURNITURE, HOME_TROPHIES) === null, 'selecting a non-default milestone shell must clear passive style guidance without saving a seen flag');
}

{
  const profile = new ProfileState();
  profile.depositItems(FURNITURE_RECIPES[5].costs.map((cost) => ({ id: cost.cargoId, quantity: cost.quantity })));
  assert(profile.unlockTrophy({ id: 'warden-core', sourceType: 'boss', sourceId: 'boss', unlockedAt: 1, visualVariant: 'warm-core' }), 'finite-showcase fixture requires one displayed collectible');
  assert(profile.unlockTrophy({ id: 'return-beacon', sourceType: 'achievement', sourceId: 'first-extraction', unlockedAt: 2, visualVariant: 'return-badge' }), 'finite-showcase fixture requires one pending collectible');
  const coordinator = new HomeCoordinator(profile, 'cat-scout');
  assert(coordinator.dispatch({ type: 'home.layout-switch', layoutId: 'habitat-gallery' }).changed, 'finite-showcase fixture must activate the one-slot gallery');
  const displayFurniture = coordinator.snapshot().rooms[0]?.placements.find((placement) => FURNITURE.some((definition) => definition.id === placement.furnitureId && definition.displaySlots > 0));
  assert(displayFurniture, 'finite-showcase fixture must expose its real display furniture');
  assert(coordinator.dispatch({ type: 'home.trophy-display', trophyId: 'warden-core', furnitureInstanceId: displayFurniture.instanceId, slotIndex: 0 }).changed, 'finite-showcase fixture must fill its only slot');
  const guidance = resolveHomeArrivalGuidance(coordinator.snapshot(), FURNITURE, HOME_TROPHIES);
  assert(guidance?.kind === 'craftable' && guidance.furnitureId === 'orbit-yarn', 'a full finite showcase must stop nagging about undisplayed collectibles and reveal the next actionable crafting task');
  const selectedGuidance = resolveHomeArrivalGuidance(coordinator.snapshot(), FURNITURE, HOME_TROPHIES, 'return-beacon');
  assert(selectedGuidance?.kind === 'selected-trophy' && selectedGuidance.action === 'replace' && selectedGuidance.furnitureInstanceId === displayFurniture.instanceId && selectedGuidance.slotIndex === 0, 'an explicit catalog selection may offer one factual replacement even though passive guidance must not nag about a full finite showcase');
}

{
  const profile = new ProfileState();
  const coordinator = new HomeCoordinator(profile, 'cat-scout');
  assert(coordinator.dispatch({ type: 'home.recipe-track', furnitureId: 'orbit-yarn' }).changed, 'tracked guidance fixture must use the public recipe command');
  const guidance = resolveHomeArrivalGuidance(coordinator.snapshot(), FURNITURE, HOME_TROPHIES);
  assert(guidance?.kind === 'tracked-recipe' && guidance.furnitureId === 'orbit-yarn' && guidance.detail.includes('还缺 2 件'), 'an incomplete tracked recipe must remain an actionable home follow-up with its current deficit');
}

{
  const screenState = new HomeScreenState();
  assert(screenState.resolveTrophySelection(['return-beacon']) === 'return-beacon' && screenState.explicitlySelectedTrophyId === null, 'automatic fallback selection must not pretend that the player chose a catalog card');
  screenState.setTrophySelection('return-beacon');
  assert(screenState.explicitlySelectedTrophyId === 'return-beacon', 'clicking a catalog card must expose one explicit session-only selection for the next guidance step');
  screenState.clearTrophySelection();
  assert(screenState.explicitlySelectedTrophyId === null, 'clearing a trophy selection must also clear its explicit journey state');
  screenState.openWorkshopAt(5, 3);
  assert(screenState.panelMode === 'workshop' && screenState.workshopPage === 1, 'a craftable item on the second page must open its exact workshop page');
  screenState.openCollectionAt(4, 3);
  assert(String(screenState.panelMode) === 'collection' && screenState.collectionPage === 1, 'a pending trophy beyond the first page must open its exact collection page');
}

console.log('Cocos H2 home arrival guidance test passed: factual priorities, impossible-display routing, automatic next action and exact target pages are deterministic.');
