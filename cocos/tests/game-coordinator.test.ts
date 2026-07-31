import { GameCoordinator } from '../assets/scripts/application/GameCoordinator';
import type { EquipmentId } from '../assets/scripts/core/contracts/ids';
import type { GameEvent } from '../assets/scripts/core/contracts/events';

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

function startRun(coordinator: GameCoordinator, equipment: readonly EquipmentId[]): void {
  coordinator.dispatch({ type: 'pet.select', petId: 'cat-scout' });
  for (const equipmentId of equipment) {
    coordinator.dispatch({ type: 'loadout.toggle', equipmentId });
  }
  coordinator.dispatch({ type: 'run.start' });
  coordinator.consumeEvents();
}

function runFrames(coordinator: GameCoordinator, frames: number): GameEvent[] {
  const events: GameEvent[] = [];
  for (let frame = 0; frame < frames; frame++) {
    coordinator.dispatch({ type: 'combat.tick', deltaSeconds: 1 / 60 });
    events.push(...coordinator.consumeEvents());
  }
  return events;
}

function clearStage(coordinator: GameCoordinator): void {
  coordinator.dispatch({ type: 'run.skip-stage' });
  coordinator.consumeEvents();
}

function continueToNextStage(coordinator: GameCoordinator, routeId: 'salvage-field' | 'rift-storm' | 'quiet-crater'): void {
  coordinator.dispatch({ type: 'settlement.continue' });
  coordinator.dispatch({ type: 'route.choose', routeId });
  coordinator.consumeEvents();
}

{
  const coordinator = new GameCoordinator();
  startRun(coordinator, ['ember-repeater', 'star-ring-blade']);
  const buildBeforeRun = coordinator.snapshot().build;
  assert(buildBeforeRun.equipmentSlots.length === 6, 'build snapshot should expose all six equipment slots before combat');
  assert(buildBeforeRun.equipmentSlots.filter((slot) => slot !== null).every((slot) => slot?.source === 'starter'), 'starter equipment should carry its source in the snapshot');
  assert(buildBeforeRun.stats.sources.some((source) => source.source === 'pet' && source.sourceId === 'cat-scout'), 'build snapshot should expose stat provenance');
  const beforeCombat = coordinator.snapshot().run;
  assert(beforeCombat.pendingRewards.length === 0 && beforeCombat.cargoHold.items.length === 0, 'new runs should expose empty transient reward and cargo state');
  const activeBuild = coordinator.snapshot().build;
  assert(activeBuild.equipmentSlots.filter((slot) => slot !== null).length === 2, 'active build should use the run loadout as the equipment source of truth');
  assert(coordinator.snapshot().run.cargoCommitted === false, 'active run state should remain transient and uncommitted');
  coordinator.consumeEvents();
}

{
  const coordinator = new GameCoordinator();
  startRun(coordinator, ['ember-repeater', 'star-ring-blade']);
  const events = runFrames(coordinator, 420);
  assert(
    events.some((event) => event.type === 'weapon.fired' && event.weaponId === 'ember-repeater' && event.sourceId === 0),
    'player repeater events should forward the real weapon id and player source id',
  );
  assert(
    events.some((event) => (event.type === 'combat.hit' || event.type === 'enemy.killed') && event.enemyKind === 'charger'),
    'combat events should forward the real charger enemy kind',
  );
}

{
  const coordinator = new GameCoordinator();
  startRun(coordinator, ['twin-arc', 'pulse-coil']);
  const events = runFrames(coordinator, 240);
  assert(
    events.some((event) => event.type === 'weapon.fired' && event.weaponId === 'twin-arc' && event.sourceId === 0),
    'twin arc events should not be rewritten to another weapon',
  );
}

{
  const coordinator = new GameCoordinator();
  startRun(coordinator, ['sentry-node', 'crystal-shield']);
  const events = runFrames(coordinator, 420);
  assert(
    events.some((event) => event.type === 'weapon.fired' && event.weaponId === 'sentry-node' && event.sourceId > 0),
    'sentry node events should forward the turret entity as source id',
  );
}

{
  const coordinator = new GameCoordinator();
  startRun(coordinator, ['ember-repeater', 'star-ring-blade']);
  clearStage(coordinator);
  const snapshot = coordinator.snapshot();
  assert(snapshot.run.cargoCount > 0, 'surviving stage one should add run cargo');
  assert(snapshot.profile.cargoStored === 0, 'profile cargo should not update before legal extraction or final victory');
}

{
  const coordinator = new GameCoordinator();
  startRun(coordinator, ['ember-repeater', 'star-ring-blade']);
  clearStage(coordinator);
  continueToNextStage(coordinator, 'quiet-crater');
  clearStage(coordinator);
  continueToNextStage(coordinator, 'quiet-crater');
  clearStage(coordinator);
  assert(coordinator.snapshot().screen === 'settlement', 'stage three should expose the settlement decision');
  coordinator.dispatch({ type: 'settlement.continue' });
  assert(coordinator.snapshot().screen === 'route', 'settlement continue should open the next route at stage three');
  coordinator.dispatch({ type: 'route.choose', routeId: 'quiet-crater' });
  assert(coordinator.snapshot().run.stage === 4, 'settlement continue should make stage four reachable');
  assert(coordinator.snapshot().profile.cargoStored === 0, 'continuing deeper must not deposit cargo');
}

{
  const coordinator = new GameCoordinator();
  startRun(coordinator, ['ember-repeater', 'star-ring-blade']);
  clearStage(coordinator);
  coordinator.dispatch({ type: 'settlement.continue' });
  coordinator.dispatch({ type: 'route.choose', routeId: 'rift-storm' });
  coordinator.dispatch({ type: 'combat.tick', deltaSeconds: 1 / 60 });
  const combat = coordinator.snapshot().combat;
  assert(combat !== null, 'second stage combat should be active');
  for (let index = 0; index < 40; index++) {
    coordinator.dispatch({ type: 'combat.tick', deltaSeconds: 1 / 60 });
  }
  while (true) {
    const currentCombat = coordinator.snapshot().combat;
    if (!currentCombat || currentCombat.player.hp <= 0) break;
    coordinator.dispatch({ type: 'combat.move', x: 0, y: 0 });
    coordinator.dispatch({ type: 'combat.tick', deltaSeconds: 0.05 });
    if (currentCombat.stats.elapsed > 120) break;
  }
  assert(coordinator.snapshot().profile.cargoStored === 0, 'failing after carrying cargo should not deposit profile cargo');
}

{
  const coordinator = new GameCoordinator();
  startRun(coordinator, ['ember-repeater', 'star-ring-blade']);
  clearStage(coordinator);
  continueToNextStage(coordinator, 'quiet-crater');
  clearStage(coordinator);
  continueToNextStage(coordinator, 'quiet-crater');
  clearStage(coordinator);
  assert(coordinator.snapshot().screen === 'settlement', 'stage three should stop at settlement before extraction');
  coordinator.dispatch({ type: 'run.extract' });
  const afterExtract = coordinator.snapshot();
  coordinator.dispatch({ type: 'run.extract' });
  coordinator.dispatch({ type: 'screen.open', screen: 'home' });
  const afterRepeat = coordinator.snapshot();
  assert(afterExtract.profile.cargoStored === afterExtract.run.cargoCount, 'legal extraction should deposit carried cargo once');
  assert(afterRepeat.profile.cargoStored === afterExtract.profile.cargoStored, 'repeat extract and home navigation should not deposit again');
}

{
  const coordinator = new GameCoordinator();
  const before = JSON.stringify(coordinator.snapshot());
  coordinator.dispatch({ type: 'run.extract' });
  const after = JSON.stringify(coordinator.snapshot());
  assert(after === before, 'illegal extraction from title should not mutate state');
}

{
  const coordinator = new GameCoordinator();
  startRun(coordinator, ['ember-repeater', 'star-ring-blade']);
  for (let stage = 1; stage < 10; stage++) {
    clearStage(coordinator);
    coordinator.dispatch({ type: 'settlement.continue' });
    coordinator.dispatch({ type: 'route.choose', routeId: 'quiet-crater' });
    coordinator.consumeEvents();
  }
  clearStage(coordinator);
  const cargoBeforeVictory = coordinator.snapshot().run.cargoCount;
  coordinator.dispatch({ type: 'settlement.continue' });
  const firstEvents = coordinator.consumeEvents();
  const afterVictory = coordinator.snapshot();
  coordinator.dispatch({ type: 'settlement.continue' });
  const repeatEvents = coordinator.consumeEvents();
  const afterRepeat = coordinator.snapshot();
  assert(afterVictory.profile.cargoStored === cargoBeforeVictory, 'final victory should deposit carried cargo once');
  assert(afterRepeat.profile.cargoStored === afterVictory.profile.cargoStored, 'repeated victory command should not deposit cargo again');
  assert(firstEvents.filter((event) => event.type === 'run.ended' && event.result === 'victory').length === 1, 'final victory should emit one victory event');
  assert(!repeatEvents.some((event) => event.type === 'run.ended' && event.result === 'victory'), 'repeated settlement continue should not emit another victory event');
}

console.log('Cocos game coordinator test passed: factual events, cargo boundaries and extract validation.');
