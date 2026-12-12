import { CombatSimulation } from '../assets/scripts/core/CombatSimulation';
import { ENEMIES } from '../assets/scripts/content/content-registry';
import { assessImminentThreat } from '../assets/scripts/core/combat/ThreatAssessment';

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

const supportDefinition = ENEMIES.find((enemy) => enemy.id === 'support');
const scavengerDefinition = ENEMIES.find((enemy) => enemy.id === 'scavenger');
assert(supportDefinition?.summonInterval === 4.6 && supportDefinition.summonWindupSeconds === 0.8 && supportDefinition.summonLimit === 1, 'support content must expose an explicit interval, interruptible windup and one bounded reinforcement');
assert(scavengerDefinition, 'support scenario requires the declared reinforcement definition');

function advance(simulation: CombatSimulation, seconds: number): void {
  for (let elapsed = 0; elapsed < seconds - 0.0001; elapsed += 0.05) {
    simulation.update(Math.min(0.05, seconds - elapsed), { x: 0, y: 0 });
  }
}

function enterSummonWindup(simulation: CombatSimulation): { supportId: number; targetX: number; targetY: number; remainingSeconds: number } {
  const support = simulation.spawnEnemy('support', 220, 0);
  assert(support, 'support scenario must spawn the summoner');
  advance(simulation, 4.65);
  const snapshot = simulation.snapshot();
  const windingUp = snapshot.enemies.find((enemy) => enemy.id === support.id);
  assert(windingUp?.phase === 'summon-windup' && windingUp.telegraphRemaining > 0.7, 'support must enter a visible windup instead of spawning immediately when its interval expires');
  const threat = assessImminentThreat(snapshot);
  assert(threat?.kind === 'support-summon' && threat.enemyId === support.id && threat.urgency === 'urgent', 'the shared attention source must expose the short interrupt window and exact support identity');
  assert(snapshot.enemies.length === 1, 'the telegraph must not create the reinforcement before the windup completes');
  assert(Math.abs(windingUp.telegraphTargetX) <= 453 && Math.abs(windingUp.telegraphTargetY) <= 243, 'the frozen summon target must keep the summoned scavenger fully inside the arena');
  return { supportId: support.id, targetX: windingUp.telegraphTargetX, targetY: windingUp.telegraphTargetY, remainingSeconds: windingUp.telegraphRemaining };
}

{
  const simulation = new CombatSimulation({ autoSpawn: false, equipment: [], maxHp: 1000 });
  const windup = enterSummonWindup(simulation);
  advance(simulation, 0.35);
  const midWindup = simulation.snapshot().enemies.find((enemy) => enemy.id === windup.supportId);
  assert(midWindup?.phase === 'summon-windup' && midWindup.telegraphRemaining > 0.3, 'support windup must preserve a readable interruption window');
  assert(midWindup.telegraphTargetX === windup.targetX && midWindup.telegraphTargetY === windup.targetY, 'the summon destination must stay frozen throughout the warning');
  assert(simulation.damageEnemy(windup.supportId, 9999), 'the player must be able to defeat the support during its warning');
  advance(simulation, 1);
  assert(simulation.snapshot().enemies.every((enemy) => enemy.kind !== 'scavenger'), 'defeating the support before completion must prevent the promised reinforcement');
}

{
  const simulation = new CombatSimulation({ autoSpawn: false, equipment: [], maxHp: 1000 });
  const windup = enterSummonWindup(simulation);
  advance(simulation, windup.remainingSeconds + 0.001);
  const completed = simulation.snapshot();
  const summoned = completed.enemies.find((enemy) => enemy.kind === 'scavenger');
  const support = completed.enemies.find((enemy) => enemy.id === windup.supportId);
  assert(summoned && support?.phase === 'support' && support.telegraphRemaining === 0, 'an uninterrupted warning must produce exactly one reinforcement and return the support to its normal phase');
  const firstFrameDistance = Math.hypot(summoned.x - windup.targetX, summoned.y - windup.targetY);
  assert(firstFrameDistance <= scavengerDefinition.speed * 0.051, 'the reinforcement must originate at the frozen target and move by no more than its first legal simulation step');
  advance(simulation, 0.5);
  assert(simulation.snapshot().enemies.filter((enemy) => enemy.kind === 'scavenger').length === 1, 'completing one summon must restart the interval instead of spawning every frame');
  advance(simulation, 12);
  assert(simulation.snapshot().enemies.filter((enemy) => enemy.kind === 'scavenger').length === 1, 'one support must stop after its single bounded reinforcement instead of becoming an infinite enemy factory');
}

{
  const simulation = new CombatSimulation({ autoSpawn: false, equipment: [], maxHp: 1000, enemyCapacity: 2 });
  const windup = enterSummonWindup(simulation);
  const blocker = simulation.spawnEnemy('scavenger', -300, 0);
  assert(blocker, 'capacity rejection fixture must fill the final enemy pool slot during the visible windup');
  advance(simulation, windup.remainingSeconds + 0.001);
  const rejected = simulation.snapshot();
  assert(rejected.performance.enemyPoolRejections >= 1 && rejected.enemies.length === 2, 'a pool-full completion must report a real rejection without replacing an existing enemy');
  assert(simulation.damageEnemy(blocker.id, 9999), 'capacity fixture must free the blocked slot through normal enemy defeat');
  advance(simulation, 0.4);
  const retry = simulation.snapshot().enemies.find((enemy) => enemy.id === windup.supportId);
  assert(retry?.phase === 'summon-windup' && retry.telegraphRemaining > 0, 'a rejected summon must retain its single budget and retry only after the bounded cooldown and a free slot');
  advance(simulation, retry.telegraphRemaining + 0.001);
  assert(simulation.snapshot().enemies.filter((enemy) => enemy.kind === 'scavenger').length === 1, 'the retained summon budget must produce one reinforcement after the capacity retry succeeds');
}

console.log('Cocos support scenario test passed: frozen telegraph, interruption, exact bounded spawn and cooldown restart are factual.');
