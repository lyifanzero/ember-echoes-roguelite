import { RunSession } from '../assets/scripts/core/RunSession';
import { formatReplayDiagnostics, summarizeRunPerformance } from '../assets/scripts/core/run/ReplayDiagnostics';
import type { CombatStats } from '../assets/scripts/core/types';

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

const session = new RunSession();
session.selectPet('cat-scout');
session.toggleEquipment('ember-repeater');
session.toggleEquipment('star-ring-blade');
assert(session.startRun(0x1234abcd), 'diagnostic fixture should start from public run setup');
session.prepareCombatStage();
session.recordCombatInput(0.5, -0.25, 1 / 60);
session.recordCombatInput(-1, 0, 0.05);
const stats: CombatStats = {
  elapsed: 18.5,
  kills: 7,
  shotsFired: 20,
  hits: 15,
  damageDealt: 240,
  damageTaken: 96,
};
session.finishCombat(stats, false, {
  damageSources: [{ kind: 'boss-radial-burst', enemyKind: 'boss', damage: 72.04, hits: 5 }],
  lastDamage: { kind: 'boss-aimed-shot', enemyId: 99, enemyKind: 'boss', x: 12, y: -4, amount: 23.26, atElapsed: 18.5 },
  performance: { peakEnemyCount: 17, peakProjectileCount: 73, enemyPoolRejections: 2, projectilePoolRejections: 5 },
});

const report = formatReplayDiagnostics(session.runState.snapshot());
assert(report === formatReplayDiagnostics(session.runState.snapshot()), 'same run snapshot must produce byte-identical diagnostics');
assert(report.startsWith('EMBER-ECHOES-REPLAY v3\nresult=defeat screen=result stage=1/3'), 'header should identify the performance-aware schema, result and stage without prose ambiguity');
assert(report.includes('pet=cat-scout equipment=ember-repeater,star-ring-blade upgrades=none'), 'report should retain the actual player build');
assert(report.includes('seeds=run:0x1234abcd,'), 'run seed should use a fixed-width hexadecimal representation');
assert(report.includes('input=frames:2,digest:0x'), 'input frame count and deterministic digest should travel together');
assert(report.includes('performance=peakEnemies:17,peakProjectiles:73,enemyPoolRejects:2,projectilePoolRejects:5'), 'run diagnostics must retain the performance boundary after the combat simulation is released');
assert(report.includes('1/quiet-crater:defeat:kills=7:taken=96:cargo=0/0:perf=17/73/2/5:threat=boss-radial-burst/boss/72/5:final=boss-aimed-shot/boss/23.3:output=none'), 'stage report should preserve route identity, cargo result, performance, dominant pressure, final hit and the absence of per-instance output with bounded precision');
const summary = summarizeRunPerformance([
  session.runState.snapshot().records[0],
  {
    ...session.runState.snapshot().records[0],
    stage: 2,
    performance: { peakEnemyCount: 12, peakProjectileCount: 91, enemyPoolRejections: 3, projectilePoolRejections: 0 },
  },
]);
assert(summary.peakEnemyCount === 17 && summary.peakProjectileCount === 91, 'run performance must use cross-stage maxima rather than adding simultaneous entity peaks');
assert(summary.enemyPoolRejections === 5 && summary.projectilePoolRejections === 5, 'pool rejection counts must sum across stages so intermittent capacity pressure remains visible');
assert(report.length < 1200 && !report.includes('[object Object]'), 'diagnostics should remain compact and directly pasteable');

console.log('Cocos replay diagnostics test passed: stable seeds, input digest, build and defeat attribution are pasteable.');
