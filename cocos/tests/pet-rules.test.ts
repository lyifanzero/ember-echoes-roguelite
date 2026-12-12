import { CombatSimulation } from '../assets/scripts/core/CombatSimulation';
import type { CombatEvent, InputState } from '../assets/scripts/core/types';

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

function advance(simulation: CombatSimulation, frames: number, input: InputState = { x: 0, y: 0 }): CombatEvent[] {
  const events: CombatEvent[] = [];
  for (let frame = 0; frame < frames; frame++) {
    simulation.update(0.05, input);
    events.push(...simulation.consumeEvents());
  }
  return events;
}

function chargeRabbit(simulation: CombatSimulation): void {
  for (let segment = 0; segment < 6; segment++) {
    advance(simulation, 18, { x: segment % 2 === 0 ? 1 : -1, y: 0 });
  }
  assert(simulation.snapshot().player.petRuleReady, 'continuous effective movement should ready rabbit rhythm');
}

{
  const cat = new CombatSimulation({
    autoSpawn: false,
    seed: 401,
    petId: 'cat-scout',
    equipment: ['ember-repeater', 'twin-arc'],
  });
  cat.spawnEnemy('elite', 500, 0);
  const events = advance(cat, 75);
  assert(events.some((event) => event.type === 'pet-rule-triggered' && event.effect === 'hunter-lock' && event.equipmentId === 'ember-repeater'), 'full cat lock should strengthen repeater attacks');
  assert(events.some((event) => event.type === 'pet-rule-triggered' && event.effect === 'hunter-lock' && event.equipmentId === 'twin-arc'), 'full cat lock should strengthen a second targeted weapon');
  assert(events.some((event) => event.type === 'hit' && event.weaponId === 'ember-repeater' && event.damage > 18), 'cat lock should raise real repeater damage above its unboosted maximum');
  assert(cat.snapshot().player.petRuleTriggers >= 2, 'cat rule triggers should be exposed in the combat snapshot');
  assert(events.filter((event) => event.type === 'pet-rule-triggered' && event.effect === 'hunter-lock').length === 2, 'one stable target lock should announce each supported weapon once instead of replaying feedback on every boosted shot');
}

{
  const cat = new CombatSimulation({ autoSpawn: false, seed: 402, petId: 'cat-scout', equipment: ['ember-repeater'] });
  const oldTarget = cat.spawnEnemy('elite', 500, 0);
  assert(oldTarget, 'cat target-switch scenario requires an initial target');
  advance(cat, 20);
  const lockBeforeSwitch = cat.snapshot().player.petRuleMeter;
  assert(lockBeforeSwitch > 20, 'cat should build lock from time on the same target');
  oldTarget.x = 900;
  cat.spawnEnemy('scavenger', 260, 0);
  advance(cat, 10);
  assert(cat.snapshot().player.petRuleMeter < lockBeforeSwitch * 0.5, 'losing a live target and switching should remove most cat lock progress');
}

{
  const cat = new CombatSimulation({ autoSpawn: false, seed: 403, petId: 'cat-scout', equipment: ['ember-repeater'] });
  const target = cat.spawnEnemy('elite', 500, 0);
  assert(target, 'cat kill-retention scenario requires a target');
  advance(cat, 20);
  cat.damageEnemy(target.id, 9999);
  advance(cat, 20);
  assert(cat.snapshot().player.petRuleMeter > 0, 'cat should briefly retain part of its lock after killing the target');
  advance(cat, 10);
  assert(cat.snapshot().player.petRuleMeter === 0, 'cat kill retention should expire when no new target is acquired');
}

{
  const cat = new CombatSimulation({ autoSpawn: false, seed: 404, petId: 'cat-scout', equipment: ['ember-repeater'] });
  const target = cat.spawnEnemy('elite', 500, 0);
  assert(target, 'cat readiness scenario requires an initial target');
  advance(cat, 1);
  cat.player.petRuleMeter = 100;
  const events = advance(cat, 1);
  assert(events.filter((event) => event.type === 'pet-rule-ready' && event.petId === 'cat-scout').length === 1, 'crossing full cat lock must emit one distinct readiness fact before payoff');
  assert(advance(cat, 1).every((event) => event.type !== 'pet-rule-ready'), 'remaining ready must not replay the readiness fact every frame');
}

{
  const rabbit = new CombatSimulation({ autoSpawn: false, seed: 501, petId: 'rabbit-scavenger', equipment: ['ember-repeater'] });
  chargeRabbit(rabbit);
  rabbit.spawnEnemy('elite', 500, 0);
  const events = advance(rabbit, 1);
  const repeaterProjectiles = rabbit.snapshot().projectiles.filter((projectile) => projectile.weaponId === 'ember-repeater');
  assert(repeaterProjectiles.length === 2, 'ready rabbit rhythm should repeat the next repeater attack round');
  assert(events.some((event) => event.type === 'pet-rule-triggered' && event.effect === 'rhythm-repeat'), 'rabbit repeat should emit a feedback event');
  assert(rabbit.snapshot().player.petRuleMeter === 0, 'rabbit rhythm should be consumed by the repeated attack');
  advance(rabbit, 12, { x: -1, y: 0 });
  assert(rabbit.snapshot().player.petRuleMeter > 0, 'rabbit should rebuild rhythm through effective movement');
  rabbit.damagePlayer(10);
  assert(rabbit.snapshot().player.petRuleMeter === 0, 'taking damage should clear rabbit rhythm');
}

{
  const rabbit = new CombatSimulation({ autoSpawn: false, seed: 502, petId: 'rabbit-scavenger', equipment: ['twin-arc'] });
  chargeRabbit(rabbit);
  rabbit.spawnEnemy('elite', 500, 0);
  advance(rabbit, 1);
  const twinProjectiles = rabbit.snapshot().projectiles.filter((projectile) => projectile.weaponId === 'twin-arc');
  assert(twinProjectiles.length === 4, 'ready rabbit rhythm should repeat both shots of a twin-arc volley');
}

{
  const dog = new CombatSimulation({
    autoSpawn: false,
    seed: 601,
    petId: 'dog-warden',
    equipment: ['crystal-shield'],
    maxHp: 200,
    damageReduction: 0.32,
  });
  for (let hit = 0; hit < 4; hit++) {
    dog.damagePlayer(20);
    advance(dog, 12);
  }
  assert(dog.snapshot().player.petRuleReady, 'shield absorption should ready dog repair overdrive');
  const hpBeforeOverdrive = dog.player.hp;
  dog.damagePlayer(20);
  const overdriveEvents = dog.consumeEvents();
  const overdriveDamage = hpBeforeOverdrive - dog.player.hp;
  assert(overdriveDamage < 7, 'ready dog shield should materially reduce the next incoming hit');
  assert(overdriveEvents.some((event) => event.type === 'pet-rule-triggered' && event.effect === 'repair-overdrive' && event.equipmentId === 'crystal-shield'), 'dog shield overdrive should emit a feedback event');
}

{
  const dog = new CombatSimulation({
    autoSpawn: false,
    seed: 602,
    petId: 'dog-warden',
    equipment: ['sentry-node'],
    maxHp: 240,
  });
  dog.spawnEnemy('juggernaut', 300, 0);
  const events = advance(dog, 180);
  assert(events.some((event) => event.type === 'pet-rule-triggered' && event.effect === 'repair-overdrive' && event.equipmentId === 'sentry-node'), 'sentry impacts should eventually empower a later dog turret shot');
  assert(events.some((event) => event.type === 'hit' && event.weaponId === 'sentry-node' && event.damage > 18), 'dog repair overdrive should raise real sentry damage by a clearly readable amount');
}

console.log('Cocos pet rules test passed: cat lock, dog repair overdrive and rabbit rhythm produce real, observable combat effects.');
