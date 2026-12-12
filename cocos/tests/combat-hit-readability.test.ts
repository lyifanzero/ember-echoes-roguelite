import { toCombatHitGameEvent } from '../assets/scripts/application/GameCoordinator';
import { findAudioCue, resolveProceduralAudioProfile } from '../assets/scripts/audio/AudioCueMap';
import { CombatSimulation } from '../assets/scripts/core/CombatSimulation';
import { resolveCombatHitPresentation } from '../assets/scripts/core/combat/CombatHitReadability';
import type { CombatEvent } from '../assets/scripts/core/types';

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

function hits(events: readonly CombatEvent[]): Extract<CombatEvent, { type: 'hit' }>[] {
  return events.filter((event): event is Extract<CombatEvent, { type: 'hit' }> => event.type === 'hit');
}

{
  const light = resolveCombatHitPresentation({ damage: 8, lethal: false, enemyKind: 'scavenger' });
  const heavy = resolveCombatHitPresentation({ damage: 18, lethal: false, enemyKind: 'juggernaut' });
  const lethal = resolveCombatHitPresentation({ damage: 1, lethal: true, enemyKind: 'scavenger' });
  assert(light.tier === 'light' && heavy.tier === 'heavy' && lethal.tier === 'lethal', 'applied hit facts must resolve into three explicit feedback tiers');
  assert(light.radius < heavy.radius && heavy.radius < lethal.radius, 'visual strength must rise from light to heavy to lethal without reading a released enemy');
  assert(new Set([light.audioCueId, heavy.audioCueId, lethal.audioCueId]).size === 3, 'light, heavy and lethal feedback must retain distinct sound identities');
}

{
  const normal = resolveCombatHitPresentation({ damage: 999, lethal: true, enemyKind: 'charger' });
  const elite = resolveCombatHitPresentation({ damage: 999, lethal: true, enemyKind: 'elite' });
  const boss = resolveCombatHitPresentation({ damage: 999, lethal: true, enemyKind: 'boss' });
  assert(normal.radius < elite.radius && elite.radius < boss.radius, 'elite and Boss kills must scale the same lethal language by factual hierarchy');
  assert(normal.rayCount === 8 && boss.rayCount === 12 && boss.ringCount === 3, 'Boss kill confirmation must remain structurally stronger than an ordinary kill');
}

{
  const simulation = new CombatSimulation({ autoSpawn: false, equipment: [] });
  const enemy = simulation.spawnEnemy('juggernaut', 100, 0);
  assert(enemy, 'combat hit fixture must spawn a factual target');
  assert(simulation.damageEnemy(enemy.id, 12), 'first hit must apply');
  const first = hits(simulation.consumeEvents());
  assert(first.length === 1 && first[0].damage === 12 && !first[0].lethal, 'surviving damage must publish one nonlethal hit fact with the applied amount');
  assert(simulation.damageEnemy(enemy.id, 999), 'second hit must defeat the target');
  const terminalEvents = simulation.consumeEvents();
  const finalHit = hits(terminalEvents);
  const killIndex = terminalEvents.findIndex((event) => event.type === 'enemy-killed');
  const hitIndex = terminalEvents.findIndex((event) => event.type === 'hit');
  assert(finalHit.length === 1 && finalHit[0].lethal, 'the exact damage application that reaches zero health must carry lethal=true');
  assert(finalHit[0].damage === enemy.maxHp - 12, 'lethal feedback must retain capped applied damage instead of the requested overkill amount');
  assert(hitIndex >= 0 && killIndex > hitIndex, 'the lethal hit fact must precede the existing kill and drop transaction deterministically');
  const mapped = toCombatHitGameEvent(finalHit[0]);
  assert(mapped.lethal && mapped.damage === finalHit[0].damage && mapped.enemyId === enemy.id && mapped.x === finalHit[0].x && mapped.y === finalHit[0].y, 'application mapping must preserve lethality, applied damage, identity and impact position exactly');
}

{
  const cues = ['combat.enemy-hit', 'combat.enemy-heavy-hit', 'combat.enemy-kill'] as const;
  const definitions = cues.map(findAudioCue);
  assert(definitions[0].priority < definitions[1].priority && definitions[1].priority < definitions[2].priority, 'stronger enemy feedback must be more audible without outranking player danger');
  assert(definitions[2].priority < findAudioCue('combat.player-hit').priority, 'enemy kill confirmation must not mask player damage');
  assert(new Set(cues.map((cue) => JSON.stringify(resolveProceduralAudioProfile(cue)))).size === 3, 'procedural fallback must keep light, heavy and lethal impacts acoustically distinct');
}

console.log('Cocos combat hit readability test passed: applied damage, lethal identity, three visual/audio tiers and kill hierarchy are factual.');
