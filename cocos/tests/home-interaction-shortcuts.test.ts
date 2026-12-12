import type { HomeFurnitureInteraction } from '../assets/scripts/core/contracts/content-schema';
import type { FurnitureId, FurnitureInstanceId, PetId, RoomPointId } from '../assets/scripts/core/contracts/ids';
import type { HomeRuntimeSnapshot } from '../assets/scripts/core/contracts/snapshots';
import { resolveHomeInteractionShortcuts } from '../assets/scripts/core/home/HomeInteractionShortcuts';

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

type Interaction = HomeRuntimeSnapshot['interactions'][number];

function interaction(
  furnitureInstanceId: FurnitureInstanceId,
  furnitureId: FurnitureId,
  status: Interaction['status'] = 'free',
  available = true,
  petId: PetId | null = null,
  interactionType: HomeFurnitureInteraction = 'observe',
): Interaction {
  return {
    pointId: `furniture:${furnitureInstanceId}` as RoomPointId,
    furnitureInstanceId,
    furnitureId,
    interaction: interactionType,
    available,
    status,
    petId,
  };
}

const roomInteractions: readonly Interaction[] = [
  interaction('bench-1', 'crew-bench', 'occupied', true, 'dog-warden', 'sleep'),
  interaction('map-1', 'star-map-table'),
  interaction('relay-1', 'relay-console', 'reserved', true, 'cat-scout', 'listen'),
  interaction('cabinet-1', 'salvage-cabinet'),
  interaction('vase-1', 'reactor-vase'),
  interaction('lamp-1', 'memorial-lamp'),
  interaction('frame-1', 'archive-frame'),
  interaction('lantern-1', 'signal-lantern'),
  interaction('yarn-1', 'orbit-yarn', 'free', true, null, 'play'),
];

let shortcuts = resolveHomeInteractionShortcuts(roomInteractions, null);
assert(shortcuts.length === 2 && shortcuts[0]?.furnitureInstanceId === 'map-1' && shortcuts[1]?.furnitureInstanceId === 'cabinet-1', 'without a scene selection, free interactions must precede busy entries while preserving snapshot order');

shortcuts = resolveHomeInteractionShortcuts(roomInteractions, 'relay-1');
assert(shortcuts[0]?.furnitureInstanceId === 'relay-1' && shortcuts[0]?.status === 'reserved' && shortcuts[1]?.furnitureInstanceId === 'map-1', 'a selected busy furniture must remain visible first so its reservation can be understood and retried later');

for (const candidate of roomInteractions) {
  shortcuts = resolveHomeInteractionShortcuts(roomInteractions, candidate.furnitureInstanceId);
  assert(shortcuts[0]?.furnitureInstanceId === candidate.furnitureInstanceId, `selecting ${candidate.furnitureId} must surface its exact instance ahead of the fixed two-item shortcut cap`);
}

const unavailableSelected = interaction('hidden-relay', 'relay-console', 'unavailable', false, null, 'listen');
shortcuts = resolveHomeInteractionShortcuts([...roomInteractions, unavailableSelected], unavailableSelected.furnitureInstanceId);
assert(!shortcuts.some((item) => item.furnitureInstanceId === unavailableSelected.furnitureInstanceId), 'a selected instance outside the active committed layout must not fabricate a usable shortcut');
assert(resolveHomeInteractionShortcuts(roomInteractions, null, 0).length === 0, 'a zero-capacity consumer must receive no interaction shortcuts');
assert(resolveHomeInteractionShortcuts(roomInteractions, 'yarn-1', 1)[0]?.furnitureInstanceId === 'yarn-1', 'the selected instance must remain authoritative under a smaller future shortcut capacity');

console.log('Cocos H2 interaction shortcut test passed: selected furniture, free priority, busy status, nine-instance reachability and hidden-layout filtering are deterministic.');
