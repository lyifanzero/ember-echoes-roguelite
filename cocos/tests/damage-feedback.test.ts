import { CombatSimulation } from '../assets/scripts/core/CombatSimulation';
import {
  DAMAGE_FEEDBACK_LIFETIME_SECONDS,
  resolveDamageFeedback,
} from '../assets/scripts/core/combat/DamageFeedback';
import type { CombatSnapshot } from '../assets/scripts/core/contracts/snapshots';

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

const base = new CombatSimulation({ autoSpawn: false, maxHp: 100 }).snapshot();

function damageFixture(
  sourceX: number,
  sourceY: number,
  options: { playerX?: number; playerY?: number; hp?: number; amount?: number; elapsed?: number; atElapsed?: number } = {},
): Pick<CombatSnapshot, 'player' | 'stats' | 'lastDamage'> {
  return {
    player: {
      ...base.player,
      x: options.playerX ?? 0,
      y: options.playerY ?? 0,
      hp: options.hp ?? 90,
      maxHp: 100,
    },
    stats: {
      ...base.stats,
      elapsed: options.elapsed ?? 1,
    },
    lastDamage: {
      kind: 'enemy-projectile',
      enemyId: 7,
      enemyKind: 'ranger',
      x: sourceX,
      y: sourceY,
      amount: options.amount ?? 10,
      atElapsed: options.atElapsed ?? 1,
    },
  };
}

const directions = [
  [100, 0, '右侧'],
  [100, 100, '右上'],
  [0, 100, '上方'],
  [-100, 100, '左上'],
  [-100, 0, '左侧'],
  [-100, -100, '左下'],
  [0, -100, '下方'],
  [100, -100, '右下'],
] as const;

for (const [x, y, label] of directions) {
  const feedback = resolveDamageFeedback(damageFixture(x, y));
  assert(feedback?.directionLabel === label, `${label} damage must resolve from the authoritative source coordinates`);
  assert(feedback.radial === false, `${label} damage must remain directional`);
  assert(Math.abs(Math.sqrt(feedback.directionX ** 2 + feedback.directionY ** 2) - 1) < 0.000001, `${label} direction must be normalized for rendering`);
}

const movedPlayer = resolveDamageFeedback(damageFixture(0, 0, { playerX: 20 }));
assert(movedPlayer?.directionLabel === '左侧', 'feedback must compare the historical source with the current player position instead of a stale hit position');

const radial = resolveDamageFeedback(damageFixture(2, 2));
assert(radial?.radial === true && radial.directionLabel === '当前位置', 'near-zero source distance must use an honest radial indicator instead of inventing a direction');
assert(radial.directionX === 0 && radial.directionY === 0, 'radial feedback must expose a zero direction vector');

const halfLife = resolveDamageFeedback(damageFixture(100, 0, {
  elapsed: DAMAGE_FEEDBACK_LIFETIME_SECONDS / 2,
  atElapsed: 0,
}));
assert(Math.abs((halfLife?.opacity ?? 0) - 0.5) < 0.000001, 'damage feedback opacity must decay deterministically over its fixed lifetime');
assert(resolveDamageFeedback(damageFixture(100, 0, { elapsed: DAMAGE_FEEDBACK_LIFETIME_SECONDS + 0.01, atElapsed: 0 })) === null, 'expired damage must yield no stale indicator');
assert(resolveDamageFeedback(damageFixture(100, 0, { elapsed: 0.9, atElapsed: 1 })) === null, 'a future-dated damage record must be rejected');

assert(resolveDamageFeedback(damageFixture(100, 0, { hp: 80, amount: 10 }))?.severity === 'normal', 'a small hit at healthy HP must remain normal severity');
assert(resolveDamageFeedback(damageFixture(100, 0, { hp: 45, amount: 10 }))?.severity === 'heavy', 'low HP must raise feedback to heavy severity');
assert(resolveDamageFeedback(damageFixture(100, 0, { hp: 20, amount: 5 }))?.severity === 'critical', 'critical HP must force critical feedback even after a small hit');
assert(resolveDamageFeedback(damageFixture(100, 0, { hp: 90, amount: 35 }))?.severity === 'critical', 'a single hit worth at least thirty percent max HP must be critical');

const realSimulation = new CombatSimulation({ autoSpawn: false, maxHp: 100 });
realSimulation.damagePlayer(25);
const realFeedback = resolveDamageFeedback(realSimulation.snapshot());
assert(realFeedback?.radial === true, 'the public combat damage path must produce usable same-position environment feedback');
assert(realFeedback.severity === 'heavy', 'the public combat damage path must preserve real applied damage for severity');

console.log('Cocos damage feedback test passed: eight directions, radial fallback, decay, severity and real combat records are factual.');
