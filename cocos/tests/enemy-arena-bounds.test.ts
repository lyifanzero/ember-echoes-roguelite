import { ARENA, ENEMIES, UPGRADES } from '../assets/scripts/content/content-registry';
import { CombatSimulation } from '../assets/scripts/core/CombatSimulation';
import { CombatWorld } from '../assets/scripts/core/combat/CombatWorld';
import { EnemySystem } from '../assets/scripts/core/combat/systems/EnemySystem';
import {
  ENEMY_ARENA_EDGE_PADDING,
  clampEnemyPosition,
  isEnemyAtArenaBoundary,
  isEnemyInsideArena,
  resolveEnemyArenaBounds,
  shouldEnemyRemainArenaBounded,
} from '../assets/scripts/core/combat/EnemyArenaBounds';

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

function assertInside(x: number, y: number, radius: number, message: string): void {
  const bounds = resolveEnemyArenaBounds(radius);
  assert(x >= bounds.minX - 0.000001 && x <= bounds.maxX + 0.000001, `${message}: x=${x}`);
  assert(y >= bounds.minY - 0.000001 && y <= bounds.maxY + 0.000001, `${message}: y=${y}`);
}

{
  const bounds = resolveEnemyArenaBounds(28);
  assert(bounds.maxX === ARENA.width / 2 - 28 - ENEMY_ARENA_EDGE_PADDING, 'horizontal bounds must reserve radius plus the authored edge padding');
  assert(bounds.maxY === ARENA.height / 2 - 28 - ENEMY_ARENA_EDGE_PADDING, 'vertical bounds must reserve radius plus the authored edge padding');
  const clamped = clampEnemyPosition({ x: 9999, y: -9999 }, 28);
  assert(clamped.x === bounds.maxX && clamped.y === bounds.minY, 'out-of-range positions must clamp to the exact full-body bounds');
  const invalid = clampEnemyPosition({ x: Number.POSITIVE_INFINITY, y: Number.NaN }, 28);
  assert(invalid.x === 0 && invalid.y === 0, 'non-finite positions must recover to a safe arena position');
  assert(isEnemyAtArenaBoundary({ x: bounds.maxX, y: 0 }, 28), 'exact radius-aware edge must report boundary contact');
  assert(!isEnemyAtArenaBoundary({ x: bounds.maxX - 1, y: 0 }, 28), 'an interior body must not be treated as boundary constrained');
  assert(isEnemyInsideArena({ x: bounds.maxX, y: bounds.minY }, 28), 'exact boundary coordinates must remain inside');
  assert(!isEnemyInsideArena({ x: bounds.maxX + 0.01, y: 0 }, 28), 'a body beyond the radius-aware edge must report outside');
  assert(!shouldEnemyRemainArenaBounded('charger') && !shouldEnemyRemainArenaBounded('elite'), 'charger identities must retain their authored crossing dash');
  assert(shouldEnemyRemainArenaBounded('ranger') && shouldEnemyRemainArenaBounded('support') && shouldEnemyRemainArenaBounded('boss'), 'persistent ranged attackers must remain inside the visible arena');
}

{
  const world = new CombatWorld({ autoSpawn: false, equipment: [] });
  for (const definition of ENEMIES.filter((enemy) => shouldEnemyRemainArenaBounded(enemy.id))) {
    const enemy = world.spawnEnemy(definition.id, 10000, -10000, shouldEnemyRemainArenaBounded(definition.id));
    assert(enemy, `${definition.id} spawn fixture must acquire its body`);
    assert(enemy.arenaBounded, `${definition.id} production spawn must retain its boundary identity`);
    assertInside(enemy.x, enemy.y, enemy.radius, `${definition.id} must enter the world fully inside the arena`);
  }
  const charger = world.spawnAtEdge('charger');
  assert(charger && !charger.arenaBounded, 'edge-spawned chargers must begin fully visible while retaining their crossing-dash identity');
  assertInside(charger.x, charger.y, charger.radius, 'charger spawn must remain fully inside before its authored dash');
  const manual = new CombatSimulation({ autoSpawn: false, equipment: [] }).spawnEnemy('scavenger', 10000, 0);
  assert(manual?.x === 10000 && !manual.arenaBounded, 'public fixed-scene spawning must remain explicitly unbounded for rule fixtures');
}

for (const kind of ['ranger', 'support', 'boss'] as const) {
  const definition = ENEMIES.find((enemy) => enemy.id === kind);
  assert(definition, `${kind} content must exist`);
  const bounds = resolveEnemyArenaBounds(definition.radius);
  const world = new CombatWorld({ autoSpawn: false, equipment: [], maxHp: 999 });
  world.player.x = 350;
  world.player.y = 0;
  const enemy = world.spawnEnemy(kind, bounds.maxX, 0);
  assert(enemy, `${kind} retreat fixture must acquire its body`);
  for (let index = 0; index < 20; index++) EnemySystem.update(world, 0.05);
  const snapshot = world.snapshot().enemies.find((candidate) => candidate.id === enemy.id);
  assert(snapshot, `${kind} must remain active during the one-second retreat fixture`);
  assert(snapshot.x === bounds.maxX, `${kind} must stop at its radius-aware right boundary instead of retreating off-screen`);
  assertInside(snapshot.x, snapshot.y, snapshot.radius, `${kind} retreat must retain its complete body`);
}

{
  const rangerDefinition = ENEMIES.find((enemy) => enemy.id === 'ranger');
  const suit = UPGRADES.find((upgrade) => upgrade.id === 'reinforced-suit');
  assert(rangerDefinition?.projectileDamage === 6.5, 'visible ranged uptime compensation must retain the tuned 6.5 projectile damage');
  assert(suit?.effects.maxHpFlat === 12, 'the defensive suit must retain enough life margin to cover one ordinary contact error');

  const pinnedRanger = new CombatWorld({ autoSpawn: false, equipment: [], maxHp: 999 });
  pinnedRanger.player.x = 350;
  const rangerBounds = resolveEnemyArenaBounds(rangerDefinition.radius);
  pinnedRanger.spawnEnemy('ranger', rangerBounds.maxX, 0);
  for (let index = 0; index < 60; index++) EnemySystem.update(pinnedRanger, 0.05);
  assert(pinnedRanger.projectiles.activeCount === 0, 'a close ranger pinned at the boundary must reposition instead of becoming a permanent edge turret');

  const freeRanger = new CombatWorld({ autoSpawn: false, equipment: [], maxHp: 999 });
  freeRanger.player.x = 0;
  freeRanger.spawnEnemy('ranger', rangerBounds.maxX, 0);
  for (let index = 0; index < 60; index++) EnemySystem.update(freeRanger, 0.05);
  assert(freeRanger.projectiles.activeCount > 0, 'a ranger with room to approach must retain its ordinary shooting identity');

  const bossDefinition = ENEMIES.find((enemy) => enemy.id === 'boss');
  assert(bossDefinition, 'Boss content must exist');
  const pinnedBoss = new CombatWorld({ autoSpawn: false, equipment: [], maxHp: 999 });
  pinnedBoss.player.x = 350;
  pinnedBoss.spawnEnemy('boss', resolveEnemyArenaBounds(bossDefinition.radius).maxX, 0);
  for (let index = 0; index < 60; index++) EnemySystem.update(pinnedBoss, 0.05);
  assert(pinnedBoss.projectiles.activeCount > 0, 'arena containment must not let the player disable Boss attacks by pinning it at the edge');

  const supportDefinition = ENEMIES.find((enemy) => enemy.id === 'support');
  assert(supportDefinition, 'support content must exist');
  const pinnedSupport = new CombatWorld({ autoSpawn: false, equipment: [], maxHp: 999 });
  pinnedSupport.player.x = 350;
  pinnedSupport.spawnEnemy('support', resolveEnemyArenaBounds(supportDefinition.radius).maxX, 0);
  for (let index = 0; index < 120; index++) EnemySystem.update(pinnedSupport, 0.05);
  assert(pinnedSupport.enemies.activeCount > 1, 'boundary repositioning must not suppress the support enemy summon window');
}

{
  const definition = ENEMIES.find((enemy) => enemy.id === 'charger');
  assert(definition, 'charger content must exist');
  const bounds = resolveEnemyArenaBounds(definition.radius);
  const world = new CombatWorld({ autoSpawn: false, equipment: [], maxHp: 999 });
  world.player.x = ARENA.width / 2 - ARENA.margin;
  const charger = world.spawnEnemy('charger', 400, 0, shouldEnemyRemainArenaBounded('charger'));
  assert(charger, 'dash boundary fixture must acquire its charger');
  let sawDash = false;
  let crossedBoundary = false;
  let lockedTargetX: number | null = null;
  for (let index = 0; index < 120; index++) {
    EnemySystem.update(world, 0.05);
    const current = world.snapshot().enemies.find((enemy) => enemy.id === charger.id);
    assert(current, 'charger must remain active throughout its boundary dash');
    if (current.phase === 'windup') lockedTargetX = current.telegraphTargetX;
    if (current.phase === 'dash') sawDash = true;
    if (current.x > bounds.maxX) crossedBoundary = true;
  }
  assert(sawDash, 'boundary fixture must exercise the real dash state');
  assert(crossedBoundary, 'charger must retain its brief authored boundary-crossing dash instead of inheriting ranged retreat rules');
  assert(lockedTargetX === world.player.x && lockedTargetX! > bounds.maxX, 'dash warning must retain the real player lock point');
}

{
  const world = new CombatWorld({ autoSpawn: false, equipment: [], maxHp: 999 });
  world.player.x = ARENA.width / 2 - ARENA.margin;
  const elite = world.spawnEnemy('elite', 400, 0, shouldEnemyRemainArenaBounded('elite'));
  assert(elite, 'elite crossing fixture must acquire its body');
  let sawOutside = false;
  let sawVisibleShot = false;
  let previousProjectileCount = 0;
  for (let index = 0; index < 240; index++) {
    EnemySystem.update(world, 0.05);
    const inside = isEnemyInsideArena(elite, elite.radius);
    if (!inside) sawOutside = true;
    if (world.projectiles.activeCount > previousProjectileCount) {
      assert(inside, 'an elite may cross the edge during dash but must not fire its ranged attack until its body is visible again');
      sawVisibleShot = true;
      previousProjectileCount = world.projectiles.activeCount;
    }
  }
  assert(sawOutside && sawVisibleShot, 'elite fixture must exercise both its crossing dash and a later visible ranged shot');
}

console.log('Cocos enemy arena bounds test passed: persistent ranged attackers stay visible while charger crossing dashes retain their authored identity.');
