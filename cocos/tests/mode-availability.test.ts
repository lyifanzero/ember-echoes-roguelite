import { GameCoordinator } from '../assets/scripts/application/GameCoordinator';
import { isDifficultyPlayable, isGameModePlayable, resolveDifficultyAvailability, resolveGameModeAvailability } from '../assets/scripts/core/run/ModeAvailability';
import { RunSession } from '../assets/scripts/core/run/RunSession';
import { LocalSaveAdapter } from '../assets/scripts/platform/LocalSaveAdapter';

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

const expedition = resolveGameModeAvailability('expedition');
const endless = resolveGameModeAvailability('endless');
assert(expedition.playable && isGameModePlayable('expedition'), 'the confirmed three-battle expedition must be the playable A1 mode');
assert(expedition.description.includes('第二关后可撤离') && expedition.description.includes('第三关 Boss'), 'the playable mode card must state the frozen extraction and Boss contract');
assert(!endless.playable && !isGameModePlayable('endless') && endless.badge === '后续版本', 'endless must remain an honest future capability instead of a playable A1 promise');
assert(endless.description.includes('尚未纳入 A1') && endless.description.includes('撤离'), 'the future card must explain the missing product loop rather than advertise a false complete mode');
assert(resolveDifficultyAvailability('standard').playable && isDifficultyPlayable('standard'), 'standard must be the sole playable A1 difficulty');
for (const difficultyId of ['veteran', 'brutal', 'nightmare'] as const) {
  const difficulty = resolveDifficultyAvailability(difficultyId);
  assert(!difficulty.playable && !isDifficultyPlayable(difficultyId) && difficulty.status === '正式难度延期', `${difficultyId} must remain an explicit future difficulty capability`);
}

const coordinator = new GameCoordinator(new LocalSaveAdapter(null));
const titleBefore = JSON.stringify(coordinator.snapshot());
coordinator.dispatch({ type: 'mode.select', modeId: 'endless' });
assert(JSON.stringify(coordinator.snapshot()) === titleBefore, 'the public coordinator must reject unavailable endless selection atomically');
assert(coordinator.consumeEvents().length === 0, 'rejected mode selection must not emit feedback that implies success');

coordinator.dispatch({ type: 'screen.open', screen: 'pet-select' });
coordinator.dispatch({ type: 'pet.select', petId: 'cat-scout' });
coordinator.dispatch({ type: 'loadout.toggle', equipmentId: 'ember-repeater' });
coordinator.dispatch({ type: 'loadout.toggle', equipmentId: 'star-ring-blade' });
coordinator.dispatch({ type: 'run.start' });
const combat = coordinator.snapshot();
assert(combat.screen === 'combat' && combat.mode === 'expedition', 'the normal public start flow must enter the confirmed expedition mode');
assert(combat.combat?.durationSeconds === 42 && combat.run.finalStage === 3 && combat.run.extractionStages.join(',') === '2', 'the public A1 run must expose three stages, the stage-two checkpoint and the real first-stage duration');

const futureSession = new RunSession();
futureSession.selectMode('endless');
futureSession.selectPet('dog-warden');
futureSession.toggleEquipment('crystal-shield');
futureSession.toggleEquipment('sentry-node');
assert(futureSession.screen === 'loadout' && futureSession.mode === 'endless', 'future-mode guard fixture must reach loadout through internal capability setup');
const guardedFuture = new GameCoordinator(new LocalSaveAdapter(null), futureSession);
const futureBefore = JSON.stringify(guardedFuture.snapshot());
guardedFuture.dispatch({ type: 'run.start' });
assert(JSON.stringify(guardedFuture.snapshot()) === futureBefore, 'an injected unavailable mode must not bypass the public run.start gate');
assert(guardedFuture.consumeEvents().length === 0, 'blocked future-mode start must remain silent and preserve the draft');

console.log('Cocos mode availability test passed: A1 exposes only the confirmed three-battle expedition while retaining honest, non-playable future endless capability.');
