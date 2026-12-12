import { GameCoordinator } from '../assets/scripts/application/GameCoordinator';
import { FURNITURE_RECIPES } from '../assets/scripts/content/content-registry';
import { RunState } from '../assets/scripts/core/run/RunState';
import { RunSession } from '../assets/scripts/core/run/RunSession';
import { ProfileState } from '../assets/scripts/core/profile/ProfileState';
import { resolveExpeditionCraftingPreview } from '../assets/scripts/core/run/ExpeditionCraftingPreview';
import { LocalSaveAdapter } from '../assets/scripts/platform/LocalSaveAdapter';
import type { CargoHoldSnapshot } from '../assets/scripts/core/contracts/snapshots';
import type { CargoId } from '../assets/scripts/core/contracts/ids';

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

function hold(
  items: readonly { id: CargoId; quantity: number; slots?: 1 | 2; secure?: boolean }[],
): CargoHoldSnapshot {
  const normalized = items.map((item) => ({
    id: item.id,
    quantity: item.quantity,
    slots: item.slots ?? 1,
    secure: item.secure ?? false,
  }));
  const usedSecureSlots = normalized.reduce((sum, item) => sum + (item.secure ? item.slots * item.quantity : 0), 0);
  const usedRiskSlots = normalized.reduce((sum, item) => sum + (item.secure ? 0 : item.slots * item.quantity), 0);
  return {
    capacity: 6,
    secureCapacity: 1,
    usedSlots: usedSecureSlots + usedRiskSlots,
    usedRiskSlots,
    usedSecureSlots,
    items: normalized,
  };
}

const bossReward = { cargoId: 'circuit-core' as const, quantity: 1, slots: 1 as const };

{
  const preview = resolveExpeditionCraftingPreview(
    [{ id: 'habitat-textile', quantity: 1 }],
    hold([{ id: 'habitat-textile', quantity: 1 }]),
    FURNITURE_RECIPES,
    bossReward,
  );
  assert(!preview.newlyCraftableOnExtraction.includes('orbit-yarn'), 'two textiles without a core must remain progress rather than a craftable toy');
  assert(preview.bossReward.quantity === 1 && !preview.bossReward.blockedByCapacity, 'one free risk slot must admit the guaranteed Boss core');
  assert(preview.newlyCraftableOnBossVictory.includes('orbit-yarn'), 'the Boss core must truthfully complete the projected toy recipe');
}

{
  const preview = resolveExpeditionCraftingPreview(
    [{ id: 'circuit-core', quantity: 1 }],
    hold([{ id: 'habitat-textile', quantity: 2 }]),
    FURNITURE_RECIPES,
    bossReward,
  );
  assert(preview.newlyCraftableOnExtraction.includes('orbit-yarn'), 'carried textiles plus a stored core must expose the toy on immediate extraction');
  assert(!preview.newlyCraftableOnBossVictory.includes('orbit-yarn'), 'the same recipe must not be reported again as a Boss-only unlock');
}

{
  const preview = resolveExpeditionCraftingPreview(
    [{ id: 'habitat-textile', quantity: 2 }],
    hold([{ id: 'recovered-parts', quantity: 6 }]),
    FURNITURE_RECIPES,
    bossReward,
  );
  assert(preview.bossReward.quantity === 0 && preview.bossReward.blockedByCapacity, 'a full six-slot risk hold must not promise space for the Boss core');
  assert(!preview.newlyCraftableOnBossVictory.includes('orbit-yarn'), 'a capacity-blocked core must not fabricate a craftable toy preview');
}

{
  const profile = new ProfileState();
  profile.depositCargo(1);
  profile.depositItems([{ id: 'habitat-textile', quantity: 1 }]);
  const session = new RunSession(new RunState(), profile);
  assert(session.selectPet('cat-scout'), 'live preview fixture must select an unlocked pet');
  assert(session.toggleEquipment('ember-repeater') && session.toggleEquipment('star-ring-blade'), 'live preview fixture must equip two starters');
  assert(session.startRun(0xc0ffee), 'live preview fixture must start the public expedition');
  session.finishCombat({ elapsed: 42, kills: 0, shotsFired: 0, hits: 0, damageDealt: 0, damageTaken: 0 }, true);
  session.continueFromSettlement();
  const routeId = session.runState.routeChoices[0];
  assert(routeId && session.chooseRoute(routeId), 'live preview fixture must choose a generated stage-two route');
  for (let index = 0; index < 5; index++) assert(session.runState.cargoHold.add('recovered-parts') !== 'full', 'live preview fixture must fill the remaining risk hold');
  session.finishCombat({ elapsed: 52, kills: 0, shotsFired: 0, hits: 0, damageDealt: 0, damageTaken: 0 }, true);
  const coordinator = new GameCoordinator(new LocalSaveAdapter(null), session);
  const beforeProtect = coordinator.snapshot().expeditionHomeProgress;
  assert(beforeProtect.bossReward.blockedByCapacity && beforeProtect.bossReward.quantity === 0, 'the application snapshot must expose the full-hold Boss reward conflict');
  coordinator.dispatch({ type: 'cargo.protect', slotIndex: 0 });
  const afterProtect = coordinator.snapshot().expeditionHomeProgress;
  assert(afterProtect.bossReward.quantity === 1 && !afterProtect.bossReward.blockedByCapacity, 'protecting one carried textile must immediately free one normal slot in the live preview');
  assert(afterProtect.newlyCraftableOnBossVictory.includes('orbit-yarn'), 'the refreshed application preview must connect the protected textile and newly fitting Boss core to the toy recipe');
}

console.log('Cocos expedition crafting preview test passed: extraction unlocks, Boss completion, capacity blocking and secure-slot recovery are factual.');
