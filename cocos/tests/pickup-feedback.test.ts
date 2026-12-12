import { GameCoordinator } from '../assets/scripts/application/GameCoordinator';
import type { DropSnapshot } from '../assets/scripts/core/contracts/snapshots';
import type { GameEvent } from '../assets/scripts/core/contracts/events';

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

const coordinator = new GameCoordinator();
coordinator.dispatch({ type: 'screen.open', screen: 'pet-select' });
coordinator.dispatch({ type: 'pet.select', petId: 'cat-scout' });
coordinator.dispatch({ type: 'loadout.toggle', equipmentId: 'ember-repeater' });
coordinator.dispatch({ type: 'loadout.toggle', equipmentId: 'star-ring-blade' });
coordinator.dispatch({ type: 'run.start' });
coordinator.consumeEvents();

let collectedEvent: Extract<GameEvent, { type: 'drop.collected' }> | null = null;
let collectedSnapshot: DropSnapshot | null = null;
const step = 0.05;
for (let frame = 0; frame < 1200 && !collectedEvent; frame++) {
  const before = coordinator.snapshot().combat;
  assert(before, 'pickup feedback fixture must stay in active combat until a drop is collected');
  const nearest = [...before.drops].sort((left, right) => {
    const leftDistance = (left.x - before.player.x) ** 2 + (left.y - before.player.y) ** 2;
    const rightDistance = (right.x - before.player.x) ** 2 + (right.y - before.player.y) ** 2;
    return leftDistance - rightDistance;
  })[0];
  if (nearest) {
    coordinator.dispatch({ type: 'combat.move', x: nearest.x - before.player.x, y: nearest.y - before.player.y });
  } else {
    coordinator.dispatch({ type: 'combat.move', x: 0, y: 0 });
  }
  coordinator.dispatch({ type: 'combat.tick', deltaSeconds: step });
  coordinator.consumeEvents();

  const after = coordinator.snapshot().combat;
  assert(after, 'pickup feedback fixture must expose combat after advancing time');
  const inRange = after.drops.find((drop) => {
    const dx = drop.x - after.player.x;
    const dy = drop.y - after.player.y;
    return dx * dx + dy * dy <= 112 * 112;
  });
  if (!inRange) continue;
  collectedSnapshot = inRange;
  coordinator.dispatch({ type: 'combat.collect', dropId: inRange.id });
  collectedEvent = coordinator.consumeEvents().find(
    (event): event is Extract<GameEvent, { type: 'drop.collected' }> => event.type === 'drop.collected',
  ) ?? null;
}

assert(collectedSnapshot !== null && collectedEvent !== null, 'real combat must produce a collectible drop and publish its collection fact');
assert(collectedEvent.dropId === collectedSnapshot.id && collectedEvent.dropKind === collectedSnapshot.kind, 'pickup event identity must match the removed drop');
assert(collectedEvent.x === collectedSnapshot.x && collectedEvent.y === collectedSnapshot.y, 'pickup event must preserve the drop position from immediately before removal');
assert(!coordinator.snapshot().combat?.drops.some((drop) => drop.id === collectedEvent?.dropId), 'collected drop must be absent after its factual pickup event is published');

console.log('Cocos pickup feedback test passed: real collection preserves the removed drop identity and source coordinates for presentation.');
