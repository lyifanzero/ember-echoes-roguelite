import { AudioDirector } from '../assets/scripts/audio/AudioDirector';
import {
  findAudioCue,
  findEnemyTelegraphAudioCue,
  resolveProceduralAudioProfile,
} from '../assets/scripts/audio/AudioCueMap';
import { CombatSimulation } from '../assets/scripts/core/CombatSimulation';
import { toEnemyTelegraphGameEvent } from '../assets/scripts/application/GameCoordinator';
import type { CombatEvent, EnemyTelegraphKind } from '../assets/scripts/core/types';

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

function telegraphs(events: readonly CombatEvent[]): Extract<CombatEvent, { type: 'enemy-attack-telegraphed' }>[] {
  return events.filter((event): event is Extract<CombatEvent, { type: 'enemy-attack-telegraphed' }> => event.type === 'enemy-attack-telegraphed');
}

function advance(simulation: CombatSimulation, seconds: number): CombatEvent[] {
  const events: CombatEvent[] = [];
  for (let elapsed = 0; elapsed < seconds - 0.0001; elapsed += 0.05) {
    simulation.update(Math.min(0.05, seconds - elapsed), { x: 0, y: 0 });
    events.push(...simulation.consumeEvents());
  }
  return events;
}

{
  const coreEvent: Extract<CombatEvent, { type: 'enemy-attack-telegraphed' }> = {
    type: 'enemy-attack-telegraphed',
    enemyId: 41,
    enemyKind: 'juggernaut',
    kind: 'juggernaut-slam',
    duration: 0.9,
    x: 72,
    y: -18,
  };
  const gameEvent = toEnemyTelegraphGameEvent(coreEvent);
  assert(gameEvent.type === 'enemy.attack-telegraphed' && gameEvent.enemyId === 41 && gameEvent.enemyKind === 'juggernaut' && gameEvent.kind === 'juggernaut-slam', 'application mapping must preserve the exact telegraph identity');
  assert(gameEvent.duration === 0.9 && gameEvent.x === 72 && gameEvent.y === -18, 'application mapping must preserve timing and source coordinates without recomputing them');
}

{
  const simulation = new CombatSimulation({ autoSpawn: false, equipment: [], maxHp: 1000 });
  const charger = simulation.spawnEnemy('charger', 180, 0);
  assert(charger, 'charger warning fixture must spawn');
  simulation.update(0.05, { x: 0, y: 0 });
  const opening = telegraphs(simulation.consumeEvents());
  assert(opening.length === 1 && opening[0].kind === 'charger-windup' && opening[0].enemyId === charger.id && opening[0].enemyKind === 'charger', 'charger must publish one exact warning fact when windup begins');
  assert(Math.abs(opening[0].duration - 0.68) < 0.000001, 'charger warning audio must receive the same duration as the authoritative windup');
  simulation.update(0.05, { x: 0, y: 0 });
  assert(telegraphs(simulation.consumeEvents()).length === 0, 'remaining inside one charger windup must not replay its start cue every frame');
}

{
  const simulation = new CombatSimulation({ autoSpawn: false, equipment: [], maxHp: 1000 });
  const elite = simulation.spawnEnemy('elite', 180, 0);
  assert(elite, 'elite warning fixture must spawn');
  simulation.update(0.05, { x: 0, y: 0 });
  const warning = telegraphs(simulation.consumeEvents());
  assert(warning.length === 1 && warning[0].kind === 'charger-windup' && warning[0].enemyKind === 'elite', 'elite charge must reuse the charge language while retaining its exact enemy identity');
}

{
  const simulation = new CombatSimulation({ autoSpawn: false, equipment: [], maxHp: 1000 });
  const juggernaut = simulation.spawnEnemy('juggernaut', 100, 0);
  assert(juggernaut, 'slam warning fixture must spawn');
  simulation.update(0.05, { x: 0, y: 0 });
  const warning = telegraphs(simulation.consumeEvents());
  assert(warning.length === 1 && warning[0].kind === 'juggernaut-slam' && warning[0].enemyId === juggernaut.id, 'juggernaut must publish one exact slam warning at red-circle start');
  assert(Math.abs(warning[0].duration - 0.9) < 0.000001, 'slam warning audio must receive the same duration as the red-circle window');
}

{
  const simulation = new CombatSimulation({ autoSpawn: false, equipment: [], maxHp: 1000 });
  const support = simulation.spawnEnemy('support', 220, 0);
  assert(support, 'summon warning fixture must spawn');
  const warning = telegraphs(advance(simulation, 4.65));
  assert(warning.length === 1 && warning[0].kind === 'support-summon' && warning[0].enemyId === support.id, 'support must publish one exact warning when the interrupt window begins');
  assert(Math.abs(warning[0].duration - 0.8) < 0.000001, 'summon warning audio must receive the same duration as the interrupt window');
}

{
  const observed = new CombatSimulation({ autoSpawn: false, equipment: [], maxHp: 1000, seed: 0xa701 });
  const retained = new CombatSimulation({ autoSpawn: false, equipment: [], maxHp: 1000, seed: 0xa701 });
  for (const simulation of [observed, retained]) {
    assert(simulation.spawnEnemy('charger', 180, 0), 'zero-influence fixture must spawn its charger');
    assert(simulation.spawnEnemy('juggernaut', 100, 0), 'zero-influence fixture must spawn its juggernaut');
    assert(simulation.spawnEnemy('support', 220, 0), 'zero-influence fixture must spawn its support');
  }
  for (let frame = 0; frame < 120; frame++) {
    const input = { x: frame % 40 < 20 ? 1 : -1, y: frame % 30 < 15 ? 0.5 : -0.5 };
    observed.update(0.05, input);
    retained.update(0.05, input);
    observed.consumeEvents();
  }
  assert(JSON.stringify(observed.snapshot()) === JSON.stringify(retained.snapshot()), 'consuming or retaining telegraph facts must not change combat state, timing, damage, pools or random outcomes');
}

const kinds: readonly EnemyTelegraphKind[] = ['charger-windup', 'juggernaut-slam', 'support-summon'];
const cueIds = kinds.map(findEnemyTelegraphAudioCue);
assert(new Set(cueIds).size === kinds.length, 'charge, slam and summon warnings must not collapse into one generic cue id');
const warningCues = cueIds.map(findAudioCue);
assert(warningCues.every((cue) => cue.priority === 7 && cue.maxConcurrent === 2 && cue.cooldownSeconds >= 0.24), 'enemy warnings must share a bounded high-priority and throttled SFX contract');
assert(warningCues.every((cue) => cue.priority > findAudioCue('combat.player-hit').priority && cue.priority < findAudioCue('combat.boss-phase').priority), 'enemy warnings must cut through ordinary combat noise without outranking Boss telegraphs');
assert(new Set(cueIds.map((cueId) => JSON.stringify(resolveProceduralAudioProfile(cueId)))).size === kinds.length, 'procedural fallback must make charge, slam and summon acoustically distinct');

const audio = new AudioDirector();
assert(audio.request('combat.charger-warning', 0.68), 'the first charge warning must be accepted');
assert(!audio.request('combat.charger-warning', 0.68), 'same-frame matching warnings must be throttled instead of stacking');
assert(audio.request('combat.slam-warning', 0.9), 'a second distinct warning may coexist within the two-voice warning budget');
assert(!audio.request('combat.summon-warning', 0.8), 'a third equal-priority warning must not exceed the shared two-voice budget');
assert(audio.request('combat.boss-phase', 0.25), 'a Boss warning must replace a lower-priority enemy warning when the warning budget is occupied');
audio.update(1);
assert(audio.request('combat.summon-warning', 0.8), 'a warning must become available again after active voices and its cooldown expire');

console.log('Cocos enemy telegraph audio test passed: exact one-shot facts, three identities, throttling, concurrency and Boss priority are deterministic.');
