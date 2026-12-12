import { HomeCoordinator } from '../assets/scripts/application/HomeCoordinator';
import { FURNITURE, HOME_TROPHIES } from '../assets/scripts/content/content-registry';
import { buildHomeTrophyCatalog } from '../assets/scripts/core/home/HomeTrophyCatalog';
import { ProfileState } from '../assets/scripts/core/profile/ProfileState';
import { HomeScreenState } from '../assets/scripts/presentation/home/HomeScreenState';

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

const profile = new ProfileState();
assert(profile.unlockTrophy({ id: 'return-beacon', sourceType: 'achievement', sourceId: 'first-extraction', unlockedAt: 86_400_000, visualVariant: 'return-badge' }), 'catalog fixture requires the earned extraction collectible');
assert(profile.unlockTrophy({ id: 'companion-medal', sourceType: 'achievement', sourceId: 'pet-victory', unlockedAt: 172_800_000, visualVariant: 'companion-badge' }), 'catalog fixture requires one earned pending collectible');

const coordinator = new HomeCoordinator(profile, 'cat-scout');
assert(coordinator.dispatch({ type: 'home.layout-switch', layoutId: 'habitat-gallery' }).changed, 'catalog fixture must open the committed gallery layout through the public command');
let home = coordinator.snapshot();
const starMap = home.furnitureInstances.find((item) => item.furnitureId === 'star-map-table');
assert(starMap && home.rooms[0]?.placements.some((placement) => placement.instanceId === starMap.instanceId), 'the gallery fixture must contain its real star-map display instance');
assert(coordinator.dispatch({ type: 'home.trophy-display', trophyId: 'return-beacon', furnitureInstanceId: starMap.instanceId, slotIndex: 0 }).changed, 'the earned extraction collectible must enter a real display slot through the public command');

home = coordinator.snapshot();
let cards = buildHomeTrophyCatalog(home, HOME_TROPHIES, FURNITURE);
assert(cards.length === 14, 'the collection catalog must expose three milestone definitions and all eleven locked route souvenirs');
const displayed = cards.find((card) => card.id === 'return-beacon');
const available = cards.find((card) => card.id === 'companion-medal');
const locked = cards.find((card) => card.id === 'warden-core');
assert(displayed?.state === 'displayed' && displayed.furnitureInstanceId === starMap.instanceId && displayed.slotIndex === 0, 'a displayed card must retain the exact furniture instance and slot command target');
assert(displayed.detail.includes('星图桌 槽1') && displayed.detail.includes('陈列布局'), 'a displayed card must name the real furniture, one-based slot and containing layout');
assert(available?.state === 'available' && available.detail.includes('1970-01-03') && available.detail.includes('点击选择'), 'an earned pending card must show its stable date and direct-selection affordance');
assert(locked?.state === 'locked' && locked.detail.includes('击败第三关 Boss 余烬看守'), 'a locked card must show the exact content-authored milestone instead of a generic lock');

const screenState = new HomeScreenState();
screenState.setSelection(starMap.instanceId);
screenState.setTrophySelection('companion-medal');
screenState.openCollection();
assert(screenState.panelMode === 'collection' && screenState.selectedInstanceId === starMap.instanceId && screenState.selectedTrophyId === 'companion-medal', 'opening the catalog must preserve the chosen display target and pending collectible');
const expandedCards = [...cards, { ...cards[0], id: 'legacy-fifteenth' }];
const firstPage = screenState.resolveCollectionPage(expandedCards, 3);
assert(firstPage.page === 0 && firstPage.pageCount === 5 && firstPage.items.length === 3, 'the expanded catalog must paginate its full milestone and route-souvenir set');
screenState.collectionPage = firstPage.pageCount - 1;
const finalPage = screenState.resolveCollectionPage(expandedCards, 3);
assert(finalPage.page === 4 && finalPage.items.length === 3 && finalPage.items[2]?.id === 'legacy-fifteenth', 'the final collection page must preserve the exact remaining future item');
screenState.closeCollection();
assert(String(screenState.panelMode) === 'life' && screenState.selectedInstanceId === starMap.instanceId && screenState.selectedTrophyId === 'companion-medal', 'returning to life must keep both selections ready for the existing display action');

assert(displayed.furnitureInstanceId !== null && displayed.slotIndex !== null, 'displayed card must provide a valid removal command target');
assert(coordinator.dispatch({ type: 'home.trophy-remove', furnitureInstanceId: displayed.furnitureInstanceId, slotIndex: displayed.slotIndex }).changed, 'catalog removal must reuse the public exact-slot command');
cards = buildHomeTrophyCatalog(coordinator.snapshot(), HOME_TROPHIES, FURNITURE);
const removed = cards.find((card) => card.id === 'return-beacon');
assert(removed?.state === 'available' && coordinator.snapshot().trophyRecords.some((record) => record.id === 'return-beacon'), 'taking a catalog item down must return it to pending without deleting the permanent unlock');

assert(profile.unlockTrophy({ id: 'legacy-signal', sourceType: 'expedition', sourceId: 'legacy-route', unlockedAt: 259_200_000, visualVariant: 'signal' }), 'catalog compatibility fixture requires one unknown historical record');
cards = buildHomeTrophyCatalog(coordinator.snapshot(), HOME_TROPHIES, FURNITURE);
const legacy = cards.find((card) => card.id === 'legacy-signal');
assert(legacy?.state === 'available' && legacy.name === 'legacy-signal' && legacy.description.includes('旧版本'), 'unknown earned records must remain manageable instead of disappearing from the catalog');

console.log('Cocos H2 trophy catalog test passed: locked, pending, displayed, exact location, pagination, removal and legacy records are factual.');
