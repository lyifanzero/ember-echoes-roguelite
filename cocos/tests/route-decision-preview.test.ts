import { GameCoordinator } from '../assets/scripts/application/GameCoordinator';
import { ACTIVE_EXPEDITION, ROUTES } from '../assets/scripts/content/content-registry';
import { resolveRouteChoicePreview, resolveRoutePressure } from '../assets/scripts/core/run/RouteChoicePreview';
import { LocalSaveAdapter } from '../assets/scripts/platform/LocalSaveAdapter';

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

const stageOne = ACTIVE_EXPEDITION.stages.find((stage) => stage.stage === 1);
const stageTwo = ACTIVE_EXPEDITION.stages.find((stage) => stage.stage === 2);
const bossStage = ACTIVE_EXPEDITION.stages.find((stage) => stage.stage === 3);
assert(stageOne && stageTwo && bossStage, 'route preview fixture requires all three A1 stage contracts');

const route = (id: string) => {
  const found = ROUTES.find((item) => item.id === id);
  assert(found, `route preview fixture is missing ${id}`);
  return found;
};

assert(resolveRoutePressure(route('quiet-crater')).tier === 'low', 'quiet crater must remain in the low-pressure bucket used by route generation and UI');
assert(resolveRoutePressure(route('crashed-relay')).tier === 'medium', 'crashed relay must remain in the medium-pressure bucket');
assert(resolveRoutePressure(route('salvage-field')).tier === 'high', 'salvage field must remain in the high-pressure bucket');
assert(new Set(ROUTES.filter((item) => item.id !== 'boss-core').map((item) => resolveRoutePressure(item).tier)).size === 3, 'the route content pool must still contain all three pressure tiers');

const relay = resolveRouteChoicePreview(route('crashed-relay'), stageTwo);
const relayRanger = relay.waveComposition.find((item) => item.enemyId === 'ranger');
const relaySupport = relay.waveComposition.find((item) => item.enemyId === 'support');
assert(relayRanger?.weight === 3 && Math.abs(relayRanger.share - 3 / 7) < 1e-9, 'relay preview must expose the same ranger weight and share used by actual spawning');
assert(relaySupport?.weight === 2 && Math.abs(relaySupport.share - 2 / 7) < 1e-9, 'relay preview must expose its injected support population rather than only the base stage pool');
assert(Math.abs((relay.eliteArrivalSeconds ?? 0) - 36.4) < 1e-9, 'stage-two route preview must expose the actual planned elite arrival from the shared route effect');

const reactor = resolveRouteChoicePreview(route('leaking-reactor'), stageTwo);
assert(Math.abs((reactor.eliteArrivalSeconds ?? 0) - 34.58) < 1e-9, 'reactor preview must reflect its five-percent earlier elite timing');
const firstStage = resolveRouteChoicePreview(route('quiet-crater'), stageOne);
assert(firstStage.eliteArrivalSeconds === null && firstStage.waveComposition.every((item) => item.enemyId !== 'elite'), 'a stage without planned elites must not advertise one or include it in ordinary wave shares');

const boss = resolveRouteChoicePreview(route('boss-core'), bossStage);
assert(boss.pressureTier === 'high' && boss.waveComposition.length === 1 && boss.waveComposition[0]?.enemyId === 'boss' && boss.waveComposition[0]?.share === 1, 'Boss preview must honestly describe one fixed Boss rather than normal weighted enemies');
assert(boss.eliteArrivalSeconds === null, 'Boss preview must not fabricate a separate planned elite');

const app = new GameCoordinator(new LocalSaveAdapter(null));
const initialSnapshot = app.snapshot();
assert(initialSnapshot.screen === 'title', 'a fresh coordinator must remain on the real title screen until the player starts a run');
assert(initialSnapshot.routeDecisionPreviews.length === 0 && initialSnapshot.currentRouteBriefing === null, 'route facts must not leak into the title screen');

console.log('Cocos route decision preview test passed: shared pressure tiers, actual enemy shares, elite timing, Boss isolation and current-combat briefing are factual.');
