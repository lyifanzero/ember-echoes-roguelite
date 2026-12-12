import { GameCoordinator } from '../assets/scripts/application/GameCoordinator';
import { LocalSaveAdapter, type KeyValueStorage } from '../assets/scripts/platform/LocalSaveAdapter';
import { RunSession } from '../assets/scripts/core/RunSession';
import { formatReplayDiagnostics } from '../assets/scripts/core/run/ReplayDiagnostics';
import type { EquipmentId, RewardId, SkillId } from '../assets/scripts/core/contracts/ids';
import type { GameEvent } from '../assets/scripts/core/contracts/events';
import type { GameCommand } from '../assets/scripts/core/contracts/commands';

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

function startRun(coordinator: GameCoordinator, equipment: readonly EquipmentId[]): void {
  coordinator.dispatch({ type: 'screen.open', screen: 'pet-select' });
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

function continueToNextStage(coordinator: GameCoordinator): void {
  coordinator.dispatch({ type: 'settlement.continue' });
  const routeId = coordinator.snapshot().run.routeChoices[0];
  assert(routeId !== undefined, 'continuing should expose at least one legal route');
  coordinator.dispatch({ type: 'route.choose', routeId });
  coordinator.consumeEvents();
}

function assertResultBuildFrozenDuringNextRunDraft(coordinator: GameCoordinator, message: string): void {
  const before = coordinator.snapshot();
  assert(before.screen === 'result', `${message}: fixture must begin on a terminal result`);
  const completedBuild = JSON.stringify(before.build);
  const draftPetId = before.build.selectedPet === 'dog-warden' ? 'cat-scout' : 'dog-warden';
  coordinator.dispatch({ type: 'screen.open', screen: 'pet-select' });
  coordinator.dispatch({ type: 'pet.select', petId: draftPetId });
  assert(coordinator.snapshot().screen === 'loadout' && coordinator.snapshot().build.selectedPet === draftPetId, `${message}: new preparation must expose its own pet draft`);
  coordinator.dispatch({ type: 'screen.open', screen: 'pet-select' });
  coordinator.dispatch({ type: 'screen.back-preparation' });
  assert(coordinator.snapshot().screen === 'result' && JSON.stringify(coordinator.snapshot().build) === completedBuild, `${message}: returning to results must restore the frozen completed build`);
}

class MemoryStorage implements KeyValueStorage {
  private readonly values = new Map<string, string>();

  public getItem(key: string): string | null {
    return this.values.get(key) ?? null;
  }

  public setItem(key: string, value: string): void {
    this.values.set(key, value);
  }
}

function createFullEquipmentRewardSession(rewardId: RewardId): RunSession {
  const session = new RunSession();
  session.selectPet('cat-scout');
  session.toggleEquipment('ember-repeater');
  session.toggleEquipment('star-ring-blade');
  assert(session.startRun(0xeeee1001), 'full equipment reward setup should start a run');
  for (const equipmentId of ['twin-arc', 'pulse-coil', 'crystal-shield', 'sentry-node'] as const) {
    assert(session.runState.equipmentLoadout.acquire(equipmentId) === 'added', 'full equipment reward setup should fill all six slots');
  }
  session.queueEquipmentReward({ offerId: rewardId, choices: ['rift-railgun', 'slag-shotgun'], elite: true });
  return session;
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
  const session = new RunSession();
  session.selectPet('cat-scout');
  session.toggleEquipment('ember-repeater');
  session.toggleEquipment('star-ring-blade');
  assert(session.startRun(0x51515), 'skill command setup should start a run');
  assert(session.gainExperience(105).length === 1, 'skill command setup should earn one level-up reward');
  session.finishCombat({ elapsed: 45, kills: 10, shotsFired: 20, hits: 16, damageDealt: 200, damageTaken: 12 }, true);
  const reward = session.pendingRewards.find((pending) => pending.kind === 'experience-level-up');
  assert(reward?.kind === 'experience-level-up', 'skill command setup should reach settlement with a pending experience reward');
  const offeredSkills = reward.choices as SkillId[];
  offeredSkills.splice(0, offeredSkills.length, 'volatile-core');
  const coordinator = new GameCoordinator(new LocalSaveAdapter(null), session);
  const beforeInvalidChoice = JSON.stringify(coordinator.snapshot());
  coordinator.dispatch({ type: 'skill.choose', rewardId: reward.id, skillId: 'rapid-servos' });
  assert(JSON.stringify(coordinator.snapshot()) === beforeInvalidChoice, 'the public skill command must reject an upgrade outside the named reward candidates without side effects');
  coordinator.dispatch({ type: 'skill.choose', rewardId: 'wrong-skill-reward' as RewardId, skillId: 'volatile-core' });
  assert(JSON.stringify(coordinator.snapshot()) === beforeInvalidChoice, 'the public skill command must reject an unrelated reward id without side effects');
  coordinator.dispatch({ type: 'skill.choose', rewardId: reward.id, skillId: 'volatile-core' });
  const resolved = coordinator.snapshot();
  const resolvedEvents = coordinator.consumeEvents();
  assert(resolved.run.pendingRewards.length === 0 && resolved.run.skillPoints === 0, 'a legal skill command must atomically consume its reward and derived skill point');
  assert(resolved.build.upgrades.join(',') === 'volatile-core', 'a legal skill command must add exactly the chosen candidate');
  assert(resolvedEvents.some((event) => event.type === 'reward.resolved' && event.rewardId === reward.id), 'a legal skill command must emit the shared reward resolution fact');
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
  continueToNextStage(coordinator);
  clearStage(coordinator);
  const checkpoint = coordinator.snapshot();
  assert(checkpoint.screen === 'settlement' && checkpoint.run.stage === 2, 'stage two should expose the A1 extraction checkpoint');
  assert(checkpoint.run.canExtract, 'stage two checkpoint should allow extraction after rewards are resolved');
  coordinator.dispatch({ type: 'settlement.continue' });
  assert(coordinator.snapshot().screen === 'route', 'continuing at the checkpoint should open the Boss route');
  assert(coordinator.snapshot().run.routeChoices.length === 1 && coordinator.snapshot().run.routeChoices[0] === 'boss-core', 'the only third-stage route should be the Boss core');
  coordinator.dispatch({ type: 'route.choose', routeId: 'boss-core' });
  assert(coordinator.snapshot().run.stage === 3, 'continuing deeper should enter stage three');
  assert(coordinator.snapshot().profile.cargoStored === 0, 'continuing deeper must not deposit cargo');
}

{
  const coordinator = new GameCoordinator();
  startRun(coordinator, ['ember-repeater', 'star-ring-blade']);
  clearStage(coordinator);
  continueToNextStage(coordinator);
  clearStage(coordinator);
  const cargoBeforeRisk = coordinator.snapshot().run.cargoCount;
  coordinator.dispatch({ type: 'cargo.protect', slotIndex: 0 });
  const riskDecision = coordinator.snapshot().run.extractionDecision;
  assert(riskDecision.checkpoint && riskDecision.nextStage === 3, 'stage two should expose a checkpoint decision against stage three');
  assert(riskDecision.securedQuantity === 1 && riskDecision.atRiskQuantity === cargoBeforeRisk - 1, 'checkpoint snapshot should separate secured and at-risk quantities');
  continueToNextStage(coordinator);
  coordinator.dispatch({ type: 'combat.tick', deltaSeconds: 1 / 60 });
  const combat = coordinator.snapshot().combat;
  assert(combat !== null && combat.boss !== null, 'third stage Boss combat should be active');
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
  const afterDefeat = coordinator.snapshot();
  const defeatEvents = coordinator.consumeEvents();
  const fatalRecord = afterDefeat.run.records[afterDefeat.run.records.length - 1];
  assert(afterDefeat.screen === 'result', 'Boss failure branch should end the run');
  assert(afterDefeat.run.records.filter((record) => record.outcome === 'cleared').length === 2 && fatalRecord.stage === 3, 'failed Boss report must not inflate the completed-stage count');
  assert(fatalRecord?.outcome === 'defeat' && fatalRecord.finalHit?.enemyKind === 'boss' && fatalRecord.dominantThreat !== null, 'Boss failure should preserve its final hit and dominant threat in the public run report');
  assert(fatalRecord.securedCargoRetained === riskDecision.securedQuantity && fatalRecord.riskCargoLost === riskDecision.atRiskQuantity, 'Boss failure report must freeze the exact protected and lost cargo quantities before the risk hold is cleared');
  assert(defeatEvents.some((event) => event.type === 'player.damaged' && event.source.enemyKind === 'boss'), 'public damage events should expose the real Boss source instead of only an amount');
  assert(afterDefeat.profile.cargoStored === riskDecision.securedQuantity, 'Boss failure should deposit secured cargo exactly once');
  assert(afterDefeat.profile.cargoStored < cargoBeforeRisk, 'Boss failure should lose all at-risk cargo');
  assertResultBuildFrozenDuringNextRunDraft(coordinator, 'Boss defeat');
}

{
  const storage = new MemoryStorage();
  const earnedAt = 1_786_858_200_000;
  const coordinator = new GameCoordinator(new LocalSaveAdapter(storage), undefined, { now: () => earnedAt });
  startRun(coordinator, ['ember-repeater', 'star-ring-blade']);
  clearStage(coordinator);
  continueToNextStage(coordinator);
  clearStage(coordinator);
  assert(coordinator.snapshot().screen === 'settlement' && coordinator.snapshot().run.stage === 2, 'stage two should stop at settlement before extraction');
  const beforeExtract = coordinator.snapshot().run.extractionDecision;
  coordinator.dispatch({ type: 'cargo.protect', slotIndex: 0 });
  coordinator.dispatch({ type: 'run.extract' });
  const afterExtract = coordinator.snapshot();
  const extractionEvents = coordinator.consumeEvents();
  coordinator.dispatch({ type: 'run.extract' });
  assertResultBuildFrozenDuringNextRunDraft(coordinator, 'checkpoint extraction');
  coordinator.dispatch({ type: 'screen.open', screen: 'home' });
  const afterRepeat = coordinator.snapshot();
  assert(beforeExtract.atRiskQuantity > 0, 'extraction branch should begin with cargo that would be at risk when continuing');
  assert(afterExtract.screen === 'result' && afterExtract.run.outcome === 'extracted', 'legal extraction should open its own result state instead of masquerading as victory or skipping directly home');
  assert(afterExtract.run.records.length === 2 && afterExtract.run.stage === 2, 'extraction result should preserve exactly the two completed combats and prove the Boss was not entered');
  assert(formatReplayDiagnostics(afterExtract.run).includes('result=extracted screen=result stage=2/3'), 'extraction diagnostics should report the explicit branch and completed checkpoint');
  assert(afterExtract.profile.cargoStored === afterExtract.run.cargoCount, 'legal extraction should deposit secured and at-risk cargo once');
  assert(afterRepeat.profile.cargoStored === afterExtract.profile.cargoStored, 'repeat extract and home navigation should not deposit again');
  assert(afterExtract.successfulReturnSummary?.outcome === 'extracted' && afterExtract.successfulReturnSummary.earnedAt === earnedAt, 'extraction result must expose one session-local summary tied to the exact successful return transaction');
  assert(afterExtract.successfulReturnSummary.equipmentIds.includes('rift-railgun'), 'the first extraction summary must retain its actual research unlock even when collectibles also unlock');
  assert(afterExtract.successfulReturnSummary.trophyIds.includes('return-beacon') && afterExtract.successfulReturnSummary.trophyIds.length >= 3, 'the same extraction summary must retain its milestone and both cleared-route collectibles alongside research');
  const extractionEventTrophies = extractionEvents.flatMap((event) => event.type === 'home.trophy-unlocked' ? [event.trophyId] : []);
  const extractionEventEquipment = extractionEvents.flatMap((event) => event.type === 'equipment.unlocked' ? [event.equipmentId] : []);
  assert(afterExtract.successfulReturnSummary.trophyIds.join(',') === extractionEventTrophies.join(',') && afterExtract.successfulReturnSummary.equipmentIds.join(',') === extractionEventEquipment.join(','), 'return summary must contain exactly this transaction’s unlock events rather than every old pending collectible or unlocked equipment');
  const returnBeacon = afterExtract.home.trophyRecords.find((item) => item.id === 'return-beacon');
  assert(returnBeacon?.sourceType === 'achievement' && returnBeacon.sourceId === 'first-extraction' && returnBeacon.unlockedAt === earnedAt, 'first legal extraction must unlock one dated home collectible from the achievement source');
  assert(afterExtract.home.roomStyles.find((style) => style.id === 'return-signal')?.unlocked === true, 'the dated extraction trophy must unlock the return-signal room shell through the same factual chain');
  assert(extractionEvents.filter((event) => event.type === 'home.trophy-unlocked' && event.trophyId === 'return-beacon').length === 1, 'first extraction must emit exactly one return-beacon unlock fact');
  coordinator.dispatch({ type: 'home.room-style-select', styleId: 'return-signal' });
  assert(coordinator.snapshot().home.activeRoomStyleId === 'return-signal', 'the newly earned extraction shell must be selectable from home');
  const restored = new GameCoordinator(new LocalSaveAdapter(storage));
  assert(restored.snapshot().successfulReturnSummary === null, 'the result-page return summary must remain session-local instead of becoming stale save data after reload');
  assert(restored.snapshot().home.trophyRecords.filter((item) => item.id === 'return-beacon').length === 1, 'the extraction collectible must survive reload without duplication');
  assert(restored.snapshot().home.activeRoomStyleId === 'return-signal', 'the selected extraction shell must survive reload beside its trophy');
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
  coordinator.dispatch({ type: 'screen.open', screen: 'home' });
  const before = JSON.stringify(coordinator.snapshot());
  coordinator.dispatch({ type: 'home.place', furnitureId: 'crew-bench', slotId: 'habitat-slot-1' } as unknown as GameCommand);
  coordinator.dispatch({ type: 'home.remove', slotId: 'habitat-slot-1' } as unknown as GameCommand);
  const after = JSON.stringify(coordinator.snapshot());
  assert(after === before, 'removed fixed-slot commands must not bypass the H2 home edit transaction even when injected at runtime');
}

{
  const earnedAt = 1_786_944_600_000;
  const coordinator = new GameCoordinator(new LocalSaveAdapter(null), undefined, { now: () => earnedAt });
  startRun(coordinator, ['ember-repeater', 'star-ring-blade']);
  clearStage(coordinator);
  continueToNextStage(coordinator);
  clearStage(coordinator);
  coordinator.dispatch({ type: 'cargo.protect', slotIndex: 0 });
  const victoryRisk = coordinator.snapshot().run.extractionDecision;
  continueToNextStage(coordinator);
  clearStage(coordinator);
  const cargoBeforeVictory = coordinator.snapshot().run.cargoCount;
  coordinator.dispatch({ type: 'settlement.continue' });
  const firstEvents = coordinator.consumeEvents();
  const afterVictory = coordinator.snapshot();
  coordinator.dispatch({ type: 'settlement.continue' });
  const repeatEvents = coordinator.consumeEvents();
  const afterRepeat = coordinator.snapshot();
  assert(afterVictory.profile.cargoStored === cargoBeforeVictory, 'final victory should deposit carried cargo once');
  assert(afterVictory.run.outcome === 'victory', 'Boss completion should remain a full victory rather than a tactical extraction');
  assert(afterVictory.successfulReturnSummary?.outcome === 'victory' && afterVictory.successfulReturnSummary.earnedAt === earnedAt, 'victory result must expose one exact session-local return boundary');
  assert(afterVictory.successfulReturnSummary.equipmentIds.includes('rift-railgun'), 'victory summary must include the first real research unlock');
  assert(afterVictory.successfulReturnSummary.trophyIds.includes('companion-medal') && afterVictory.successfulReturnSummary.trophyIds.includes('warden-core'), 'victory summary must show achievement and Boss collectibles in the same result as research');
  assert(victoryRisk.securedQuantity > 0 && victoryRisk.atRiskQuantity > 0, 'victory branch should put both secured and at-risk cargo through the Boss decision');
  assert(afterRepeat.profile.cargoStored === afterVictory.profile.cargoStored, 'repeated victory command should not deposit cargo again');
  assert(firstEvents.filter((event) => event.type === 'run.ended' && event.result === 'victory').length === 1, 'final victory should emit one victory event');
  assert(!repeatEvents.some((event) => event.type === 'run.ended' && event.result === 'victory'), 'repeated settlement continue should not emit another victory event');
  assert(afterVictory.home.trophyRecords.find((item) => item.id === 'warden-core')?.unlockedAt === earnedAt, 'Boss trophy time must come from the injected clock boundary');
  assert(afterVictory.home.trophyRecords.find((item) => item.id === 'companion-medal')?.unlockedAt === earnedAt, 'first full victory must unlock the companion achievement collectible at the same settlement time');
  assert(firstEvents.filter((event) => event.type === 'home.trophy-unlocked' && (event.trophyId === 'companion-medal' || event.trophyId === 'warden-core')).length === 2, 'first victory must emit one achievement collectible and one Boss collectible unlock fact');
  assert(afterRepeat.home.trophyRecords.filter((item) => item.id === 'companion-medal' || item.id === 'warden-core').length === 2, 'repeated victory settlement commands must not duplicate either collectible');
  assert(JSON.stringify(afterRepeat.successfulReturnSummary) === JSON.stringify(afterVictory.successfulReturnSummary), 'a repeated terminal command must not replace or duplicate the original return summary');
  assertResultBuildFrozenDuringNextRunDraft(coordinator, 'Boss victory');
}

{
  const first = new GameCoordinator();
  const second = new GameCoordinator();
  startRun(first, ['ember-repeater', 'star-ring-blade']);
  startRun(second, ['ember-repeater', 'star-ring-blade']);
  assert(first.snapshot().run.replay.runSeed === second.snapshot().run.replay.runSeed, 'identical saved run sequences should allocate identical replay seeds');
  for (let frame = 0; frame < 30; frame++) {
    first.dispatch({ type: 'combat.move', x: 0.5, y: -0.25 });
    second.dispatch({ type: 'combat.move', x: 0.5, y: -0.25 });
    first.dispatch({ type: 'combat.tick', deltaSeconds: 1 / 60 });
    second.dispatch({ type: 'combat.tick', deltaSeconds: 1 / 60 });
  }
  const matchingReplay = first.snapshot().run.replay;
  assert(matchingReplay.inputFrames === 30, 'replay summary should count deterministic combat input frames');
  assert(matchingReplay.inputDigest === second.snapshot().run.replay.inputDigest, 'same seed and input sequence should produce the same input digest');
  first.dispatch({ type: 'combat.move', x: 1, y: 0 });
  second.dispatch({ type: 'combat.move', x: -1, y: 0 });
  first.dispatch({ type: 'combat.tick', deltaSeconds: 1 / 60 });
  second.dispatch({ type: 'combat.tick', deltaSeconds: 1 / 60 });
  assert(first.snapshot().run.replay.inputDigest !== second.snapshot().run.replay.inputDigest, 'different combat input should produce a different replay digest');
}

{
  const storage = new MemoryStorage();
  const adapter = new LocalSaveAdapter(storage);
  const first = new GameCoordinator(adapter);
  startRun(first, ['ember-repeater', 'star-ring-blade']);
  const firstSeed = first.snapshot().run.replay.runSeed;
  const savedAfterFirstStart = JSON.parse(storage.getItem(LocalSaveAdapter.key) ?? '{}') as { version?: number; profile?: { runsStarted?: number } };
  assert(savedAfterFirstStart.version === 8 && savedAfterFirstStart.profile?.runsStarted === 1, 'starting a run should immediately persist the run sequence');

  const restored = new GameCoordinator(adapter);
  startRun(restored, ['ember-repeater', 'star-ring-blade']);
  assert(restored.snapshot().profile.runsStarted === 2, 'a restored profile should allocate the next run sequence');
  assert(restored.snapshot().run.replay.runSeed !== firstSeed, 'a later persisted run should receive a different replay seed');
}

{
  const coordinator = new GameCoordinator();
  coordinator.dispatch({ type: 'screen.open', screen: 'pet-select' });
  coordinator.dispatch({ type: 'pet.select', petId: 'rabbit-scavenger' });
  coordinator.dispatch({ type: 'loadout.toggle', equipmentId: 'ember-repeater' });
  coordinator.dispatch({ type: 'loadout.toggle', equipmentId: 'twin-arc' });
  coordinator.dispatch({ type: 'run.start' });
  coordinator.consumeEvents();
  const events: GameEvent[] = [];
  for (let segment = 0; segment < 7; segment++) {
    coordinator.dispatch({ type: 'combat.move', x: segment % 2 === 0 ? 1 : -1, y: 0 });
    for (let frame = 0; frame < 18; frame++) {
      coordinator.dispatch({ type: 'combat.tick', deltaSeconds: 0.05 });
      events.push(...coordinator.consumeEvents());
    }
  }
  assert(events.some((event) => event.type === 'pet.rule-triggered' && event.petId === 'rabbit-scavenger' && event.effect === 'rhythm-repeat'), 'pet rule feedback should cross the coordinator event boundary during normal play');
}

{
  const rewardId = 'test-full-replace' as RewardId;
  const session = createFullEquipmentRewardSession(rewardId);
  const coordinator = new GameCoordinator(new LocalSaveAdapter(null), session);
  coordinator.dispatch({ type: 'equipment.acquire', rewardId, equipmentId: 'rift-railgun' });
  const unresolved = coordinator.snapshot();
  const reward = unresolved.run.pendingRewards[0];
  assert(reward?.kind === 'equipment-chest' && reward.resolution === 'replace', 'choosing a new item at six slots should enter explicit replacement state');
  assert(reward.previews.find((preview) => preview.equipmentId === 'rift-railgun')?.outcome === 'full', 'UI snapshot should explain why replacement is required');
  const oldSlot = unresolved.build.equipmentSlots[0];
  coordinator.dispatch({ type: 'equipment.reward-replace', rewardId, equipmentId: 'rift-railgun', slotIndex: 0 });
  const replaced = coordinator.snapshot();
  assert(oldSlot?.equipmentId === 'ember-repeater' && replaced.build.equipmentSlots[0]?.equipmentId === 'rift-railgun', 'explicit slot choice should atomically replace the old equipment');
  assert(replaced.run.pendingRewards.length === 0, 'successful replacement should resolve the equipment reward');
  assert(coordinator.consumeEvents().some((event) => event.type === 'reward.resolved' && event.rewardId === rewardId), 'replacement should emit one reward resolution event');
}

{
  const rewardId = 'test-full-abandon' as RewardId;
  const session = createFullEquipmentRewardSession(rewardId);
  const coordinator = new GameCoordinator(new LocalSaveAdapter(null), session);
  coordinator.dispatch({ type: 'equipment.acquire', rewardId, equipmentId: 'slag-shotgun' });
  const slotsBeforeAbandon = JSON.stringify(coordinator.snapshot().build.equipmentSlots);
  coordinator.dispatch({ type: 'equipment.reward-abandon', rewardId });
  assert(JSON.stringify(coordinator.snapshot().build.equipmentSlots) === slotsBeforeAbandon, 'abandoning a chest must not delete an equipped item');
  assert(coordinator.snapshot().run.pendingRewards.length === 0, 'explicit abandon should unblock settlement');
}

{
  const rewardId = 'test-specialize-merge' as RewardId;
  const session = new RunSession();
  session.selectPet('dog-warden');
  session.toggleEquipment('crystal-shield');
  session.toggleEquipment('sentry-node');
  assert(session.startRun(0xeeee1002), 'specialization reward setup should start a run');
  const shield = session.runState.equipmentLoadout.instances.find((slot) => slot?.equipmentId === 'crystal-shield');
  assert(shield, 'specialization reward setup requires the shield instance');
  assert(session.runState.equipmentLoadout.merge(shield.instanceId) === 'merged', 'shield should reach level two');
  assert(session.runState.equipmentLoadout.merge(shield.instanceId) === 'merged', 'shield should reach level three');
  session.queueEquipmentReward({ offerId: rewardId, choices: ['crystal-shield', 'ember-repeater'], elite: true });
  const coordinator = new GameCoordinator(new LocalSaveAdapter(null), session);
  coordinator.dispatch({ type: 'equipment.acquire', rewardId, equipmentId: 'crystal-shield' });
  const pending = coordinator.snapshot().run.pendingRewards[0];
  assert(pending?.kind === 'equipment-chest' && pending.resolution === 'specialize' && pending.targetInstanceId === shield.instanceId, 'level-three merge should request an explicit specialization');
  coordinator.dispatch({ type: 'equipment.reward-specialize', rewardId, equipmentId: 'crystal-shield', instanceId: shield.instanceId, specialization: 'b' });
  const specialized = coordinator.snapshot().build.equipmentSlots.find((slot) => slot?.instanceId === shield.instanceId);
  assert(specialized?.specialization === 'b' && specialized.level === 4, 'specialization choice and reward merge should commit atomically');
  assert(coordinator.snapshot().run.pendingRewards.length === 0, 'specialization merge should resolve the reward');
}

{
  const rewardId = 'test-stable-level-five' as RewardId;
  const session = new RunSession();
  session.selectPet('dog-warden');
  session.toggleEquipment('crystal-shield');
  session.toggleEquipment('sentry-node');
  assert(session.startRun(0xeeee1004), 'level-five reward setup should start a run');
  const shield = session.runState.equipmentLoadout.instances.find((slot) => slot?.equipmentId === 'crystal-shield');
  assert(shield, 'level-five reward setup requires the shield instance');
  session.runState.equipmentLoadout.merge(shield.instanceId);
  session.runState.equipmentLoadout.merge(shield.instanceId);
  session.runState.equipmentLoadout.chooseSpecialization(shield.instanceId, 'a');
  session.runState.equipmentLoadout.merge(shield.instanceId);
  session.queueEquipmentReward({ offerId: rewardId, choices: ['crystal-shield'], elite: true });
  const coordinator = new GameCoordinator(new LocalSaveAdapter(null), session);
  coordinator.dispatch({ type: 'equipment.acquire', rewardId, equipmentId: 'crystal-shield' });
  const pending = coordinator.snapshot().run.pendingRewards[0];
  const beforeChoice = coordinator.snapshot().build.equipmentSlots.find((slot) => slot?.instanceId === shield.instanceId);
  assert(pending?.kind === 'equipment-chest' && pending.resolution === 'overclock', 'public reward selection must enter the stable-versus-overclock state at level four');
  assert(beforeChoice?.level === 4 && !beforeChoice.overclocked, 'entering the decision must not partially apply level five or risk overclock');
  coordinator.dispatch({ type: 'equipment.reward-overclock', rewardId, equipmentId: 'crystal-shield', instanceId: shield.instanceId, enabled: false });
  const stable = coordinator.snapshot().build.equipmentSlots.find((slot) => slot?.instanceId === shield.instanceId);
  assert(stable?.level === 5 && !stable.overclocked, 'the stable choice must atomically reach level five without enabling the risk modifier');
  assert(coordinator.snapshot().run.pendingRewards.length === 0, 'a valid level-five choice must resolve the blocking reward');
  const events = coordinator.consumeEvents();
  assert(events.some((event) => event.type === 'equipment.changed' && event.instanceId === shield.instanceId), 'the public level-five choice must emit the changed instance');
  assert(events.some((event) => event.type === 'reward.resolved' && event.rewardId === rewardId), 'the public level-five choice must emit one reward resolution fact');
}

{
  const rewardId = 'test-maxed-choice' as RewardId;
  const session = new RunSession();
  session.selectPet('dog-warden');
  session.toggleEquipment('crystal-shield');
  session.toggleEquipment('sentry-node');
  assert(session.startRun(0xeeee1003), 'maxed reward setup should start a run');
  const shield = session.runState.equipmentLoadout.instances.find((slot) => slot?.equipmentId === 'crystal-shield');
  assert(shield, 'maxed reward setup requires the shield instance');
  session.runState.equipmentLoadout.merge(shield.instanceId);
  session.runState.equipmentLoadout.merge(shield.instanceId);
  session.runState.equipmentLoadout.chooseSpecialization(shield.instanceId, 'a');
  session.runState.equipmentLoadout.merge(shield.instanceId);
  session.runState.equipmentLoadout.merge(shield.instanceId);
  session.queueEquipmentReward({ offerId: rewardId, choices: ['crystal-shield', 'ember-repeater'], elite: true });
  const coordinator = new GameCoordinator(new LocalSaveAdapter(null), session);
  coordinator.dispatch({ type: 'equipment.acquire', rewardId, equipmentId: 'crystal-shield' });
  const maxed = coordinator.snapshot().run.pendingRewards[0];
  assert(maxed?.kind === 'equipment-chest' && maxed.resolution === 'maxed', 'a level-five choice should explain that it cannot merge further');
  coordinator.dispatch({ type: 'equipment.acquire', rewardId, equipmentId: 'ember-repeater' });
  assert(coordinator.snapshot().build.equipmentSlots.some((slot) => slot?.equipmentId === 'ember-repeater'), 'player should be able to choose the other candidate after selecting a maxed item');
  assert(coordinator.snapshot().run.pendingRewards.length === 0, 'valid alternate choice should resolve a maxed-candidate reward');
}

console.log('Cocos game coordinator test passed: factual events, replay summaries, cargo boundaries and extract validation.');
