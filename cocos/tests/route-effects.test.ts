import { CombatSimulation } from '../assets/scripts/core/CombatSimulation';
import { ACTIVE_EXPEDITION, ROUTES, findRoute } from '../assets/scripts/content/content-registry';
import { resolveRouteEffects } from '../assets/scripts/core/run/RouteEffects';
import { RunSession } from '../assets/scripts/core/run/RunSession';

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

const stageTwo = ACTIVE_EXPEDITION.stages.find((stage) => stage.stage === 2);
const bossStage = ACTIVE_EXPEDITION.stages.find((stage) => stage.boss);
assert(stageTwo && bossStage, 'route effect fixtures require the A1 choice stage and Boss stage');

const signal = resolveRouteEffects(findRoute('signal-spire'), stageTwo);
assert(signal.enemyKinds.filter((kind) => kind === 'support').length === 2, 'signal spire must place two support weights into the real wave pool');
assert(signal.enemyKinds.filter((kind) => kind === 'ranger').length === 2, 'signal spire must place two ranger weights into the real wave pool');
assert(signal.experienceMultiplier === 1.12, 'signal spire experience promise must enter the resolved combat effect');
const signalOpening = new CombatSimulation({ autoSpawn: true, seed: 0x51a7, equipment: [], enemyKinds: [...signal.enemyKinds] }).snapshot();
assert(signalOpening.enemies.length === 5 && signalOpening.enemies.some((enemy) => enemy.kind === 'support' || enemy.kind === 'ranger'), 'a weighted route must expose its enemy language in the initial five-enemy wave instead of beginning with the generic tutorial pack');
assert(!signalOpening.enemies.some((enemy) => enemy.kind === 'elite' || enemy.kind === 'boss'), 'special encounter ids must remain excluded from weighted initial waves');

const frozen = resolveRouteEffects(findRoute('frozen-yard'), stageTwo);
assert(frozen.enemyKinds.filter((kind) => kind === 'juggernaut').length === 1, 'frozen yard must introduce the promised juggernaut wave language');
assert(frozen.enemyKinds.filter((kind) => kind === 'scavenger').length === 3 && frozen.enemyKinds.filter((kind) => kind === 'charger').length === 3, 'frozen yard must express its juggernaut as one weight inside a ten-weight pool instead of an accidental quarter of every wave');
assert(frozen.eliteEverySeconds === stageTwo.durationSeconds * (1 - stageTwo.eliteChance) * 0.85, 'frozen yard must advance the real planned elite timer by 15%');

const reactor = resolveRouteEffects(findRoute('leaking-reactor'), stageTwo);
assert(reactor.eliteEverySeconds === stageTwo.durationSeconds * (1 - stageTwo.eliteChance) * 0.95, 'leaking reactor must advance the real planned elite timer by 5%');

const quiet = resolveRouteEffects(findRoute('quiet-crater'), stageTwo);
assert(!quiet.enemyKinds.includes('support') && !quiet.enemyKinds.includes('juggernaut') && quiet.clearCargoBonus === 0, 'the low-pressure route must not inherit another route enemy mix or cargo bonus');
assert(resolveRouteEffects(findRoute('salvage-field'), stageTwo).clearCargoBonus === 1, 'salvage field must resolve its promised extra clear cargo without an id-specific branch');

const boss = resolveRouteEffects(findRoute('boss-core'), bossStage);
assert(boss.enemyKinds.length === 1 && boss.enemyKinds[0] === 'boss' && boss.eliteEverySeconds === Number.POSITIVE_INFINITY, 'normal route composition and elite timing must not leak into the fixed Boss encounter');

const experienced = new CombatSimulation({ autoSpawn: false, equipment: [], experienceMultiplier: 1.2 });
const ranger = experienced.spawnEnemy('ranger', 0, 0);
assert(ranger && experienced.damageEnemy(ranger.id, ranger.hp + 1), 'experience fixture must defeat one real ranger');
const experienceDrop = experienced.snapshot().drops.find((drop) => drop.kind === 'experience');
assert(experienceDrop, 'a defeated non-elite enemy must create a collectible experience drop');
const collectedExperience = experienced.collectDrop(experienceDrop.id);
assert(collectedExperience?.amount === 7, 'the real experience drop must round ranger base 6 × route 1.2 to 7');

function healingDropped(multiplier: number): boolean {
  const simulation = new CombatSimulation({ autoSpawn: false, equipment: [], maxHp: 100, healingChanceMultiplier: multiplier });
  simulation.damagePlayer(60);
  const enemy = simulation.spawnEnemy('scavenger', 0, 0);
  assert(enemy && simulation.damageEnemy(enemy.id, enemy.hp + 1), 'healing fixture must defeat one real enemy at low health');
  return simulation.snapshot().drops.some((drop) => drop.kind === 'healing');
}

assert(!healingDropped(1) && healingDropped(1.7), 'the same deterministic enemy roll must fail at baseline and produce healing under the greenhouse multiplier');

const session = new RunSession();
assert(session.selectPet('cat-scout'), 'public route integration fixture must select the unlocked cat');
assert(session.toggleEquipment('ember-repeater') && session.toggleEquipment('star-ring-blade'), 'public route integration fixture must equip two legal starters');
assert(session.startRun(0x51a7), 'public route integration fixture must start a seeded expedition');
session.finishCombat({ elapsed: 42, kills: 8, shotsFired: 10, hits: 8, damageDealt: 100, damageTaken: 0 }, true);
session.continueFromSettlement();
const offeredRoute = session.runState.routeChoices[0];
assert(offeredRoute && session.chooseRoute(offeredRoute), 'the seeded stage-two offer must be selectable only through the public route boundary');
const offeredEffects = resolveRouteEffects(findRoute(offeredRoute), stageTwo);
const combatOptions = session.getCombatOptions(session.prepareCombatStage());
assert(JSON.stringify(combatOptions.enemyKinds) === JSON.stringify(offeredEffects.enemyKinds), 'RunSession must pass the selected route weighted enemy pool into CombatSimulation options');
assert(combatOptions.experienceMultiplier === offeredEffects.experienceMultiplier && combatOptions.healingChanceMultiplier === offeredEffects.healingChanceMultiplier, 'RunSession must pass the selected route reward multipliers without recomputing them elsewhere');
assert(combatOptions.eliteEverySeconds === offeredEffects.eliteEverySeconds, 'RunSession must pass the selected route elite timing into the real encounter scheduler');

for (const route of ROUTES) {
  const effects = resolveRouteEffects(route, route.id === 'boss-core' ? bossStage : stageTwo);
  assert(effects.enemyKinds.length > 0 && effects.experienceMultiplier > 0 && effects.healingChanceMultiplier > 0 && effects.clearCargoBonus >= 0, `route ${route.id} must resolve a complete bounded gameplay contract`);
}

console.log('Cocos route effect test passed: weighted ecologies, experience/healing rewards, elite timing, cargo bonus and Boss isolation are factual.');
