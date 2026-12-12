import type { RunSnapshot, StageRecordSnapshot } from '../contracts/snapshots';

export interface RunPerformanceSummary {
  peakEnemyCount: number;
  peakProjectileCount: number;
  enemyPoolRejections: number;
  projectilePoolRejections: number;
}

/**
 * Produces a compact, stable report that a player can paste into a defect report.
 * Keep field names and ordering stable so two reports remain easy to diff.
 */
export function formatReplayDiagnostics(run: RunSnapshot): string {
  const replay = run.replay;
  const result = run.outcome === 'active' ? 'in-progress' : run.outcome;
  const equipment = replay.selectedEquipment.join(',') || 'none';
  const upgrades = replay.upgrades.join(',') || 'none';
  const records = run.records.length > 0 ? run.records.map(formatStageRecord).join('|') : 'none';
  const performance = summarizeRunPerformance(run.records);
  return [
    `EMBER-ECHOES-REPLAY v${replay.version}`,
    `result=${result} screen=${run.screen} stage=${run.stage}/${run.finalStage}`,
    `mode=${replay.mode} difficulty=${replay.difficulty} route=${replay.route}`,
    `pet=${replay.selectedPet} equipment=${equipment} upgrades=${upgrades}`,
    `seeds=run:${hex(replay.runSeed)},route:${hex(replay.routeSeed)},combat:${hex(replay.combatSeed)},loot:${hex(replay.lootSeed)},upgrade:${hex(replay.upgradeSeed)}`,
    `rng=lootRolls:${replay.lootRolls}`,
    `input=frames:${replay.inputFrames},digest:${hex(replay.inputDigest)}`,
    `performance=peakEnemies:${performance.peakEnemyCount},peakProjectiles:${performance.peakProjectileCount},enemyPoolRejects:${performance.enemyPoolRejections},projectilePoolRejects:${performance.projectilePoolRejections}`,
    `records=${records}`,
  ].join('\n');
}

export function summarizeRunPerformance(records: readonly StageRecordSnapshot[]): RunPerformanceSummary {
  return records.reduce<RunPerformanceSummary>((summary, record) => ({
    peakEnemyCount: Math.max(summary.peakEnemyCount, safeCount(record.performance.peakEnemyCount)),
    peakProjectileCount: Math.max(summary.peakProjectileCount, safeCount(record.performance.peakProjectileCount)),
    enemyPoolRejections: summary.enemyPoolRejections + safeCount(record.performance.enemyPoolRejections),
    projectilePoolRejections: summary.projectilePoolRejections + safeCount(record.performance.projectilePoolRejections),
  }), {
    peakEnemyCount: 0,
    peakProjectileCount: 0,
    enemyPoolRejections: 0,
    projectilePoolRejections: 0,
  });
}

function formatStageRecord(record: StageRecordSnapshot): string {
  const threat = record.dominantThreat
    ? `${record.dominantThreat.kind}/${record.dominantThreat.enemyKind ?? 'none'}/${round(record.dominantThreat.damage)}/${record.dominantThreat.hits}`
    : 'none';
  const finalHit = record.finalHit
    ? `${record.finalHit.kind}/${record.finalHit.enemyKind ?? 'none'}/${round(record.finalHit.amount)}`
    : 'none';
  const output = record.equipmentContributions.length > 0
    ? record.equipmentContributions.map((item) => `${item.equipmentInstanceId}/${item.equipmentId}/${round(item.damage)}/${item.hits}/${item.kills}/${round(item.preventedDamage)}/${item.mitigatedHits}`).join(',')
    : 'none';
  const performance = record.performance;
  return `${record.stage}/${record.routeId}:${record.outcome}:kills=${record.kills}:taken=${record.damageTaken}:cargo=${record.securedCargoRetained}/${record.riskCargoLost}:perf=${safeCount(performance.peakEnemyCount)}/${safeCount(performance.peakProjectileCount)}/${safeCount(performance.enemyPoolRejections)}/${safeCount(performance.projectilePoolRejections)}:threat=${threat}:final=${finalHit}:output=${output}`;
}

function hex(value: number): string {
  return `0x${(value >>> 0).toString(16).padStart(8, '0')}`;
}

function round(value: number): number {
  return Math.round(value * 10) / 10;
}

function safeCount(value: number): number {
  return Number.isFinite(value) ? Math.max(0, Math.floor(value)) : 0;
}
