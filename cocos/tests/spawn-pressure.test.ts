import { CombatSimulation } from '../assets/scripts/core/CombatSimulation';
import {
  SPAWN_PRESSURE_NOTICE_SECONDS,
  SpawnPressureNoticeTracker,
  resolveSpawnInterval,
  resolveSpawnPressure,
  resolveSpawnPressurePresentation,
} from '../assets/scripts/core/combat/SpawnPressure';

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

function close(actual: number | null, expected: number, message: string): void {
  assert(actual !== null && Math.abs(actual - expected) < 0.000001, `${message}: expected ${expected}, got ${actual}`);
}

{
  close(resolveSpawnInterval(0, 1), 1.5, 'opening interval must retain the existing spawn formula');
  close(resolveSpawnInterval(0.5, 1), 0.96, 'mid-stage interval must retain the existing linear pressure ramp');
  close(resolveSpawnInterval(1, 1), 0.55, 'late interval must retain the existing floor');
  close(resolveSpawnInterval(0, 1.18), 1.5 / 1.18, 'route spawn multiplier must continue scaling the same base interval');
}

const base = {
  autoSpawn: true,
  boss: false,
  durationSeconds: 60,
  spawnRateMultiplier: 1,
  spawnCooldown: 0.7,
};

{
  const opening = resolveSpawnPressure({ ...base, elapsedSeconds: 19.99 });
  const escalating = resolveSpawnPressure({ ...base, elapsedSeconds: 20 });
  const peak = resolveSpawnPressure({ ...base, elapsedSeconds: 40 });
  assert(opening.phase === 'opening' && escalating.phase === 'escalating' && peak.phase === 'peak', 'continuous spawning must expose deterministic thirds without inventing wave numbers');
  assert(opening.nextSpawnSeconds === 0.7 && escalating.intervalSeconds !== null && peak.intervalSeconds !== null && peak.intervalSeconds < escalating.intervalSeconds, 'pressure snapshot must expose the actual cooldown and monotonically shrinking interval');
  const completed = resolveSpawnPressure({ ...base, elapsedSeconds: 60 });
  assert(completed.phase === 'inactive' && completed.intervalSeconds === null, 'completed spawning must not retain a false active phase');
}

{
  const boss = resolveSpawnPressure({ ...base, boss: true, elapsedSeconds: 50 });
  const manual = resolveSpawnPressure({ ...base, autoSpawn: false, elapsedSeconds: 20 });
  assert(boss.phase === 'boss' && boss.intervalSeconds === null && boss.nextSpawnSeconds === null, 'Boss stages must explicitly describe their normal-spawn isolation');
  assert(manual.phase === 'inactive' && resolveSpawnPressurePresentation(manual) === null, 'fixed test scenes must not fabricate a pressure notice');
}

{
  const simulation = new CombatSimulation({ durationSeconds: 42, seed: 0x9211, spawnRateMultiplier: 1.18, equipment: [] });
  simulation.update(0.05, { x: 0, y: 0 });
  const pressure = simulation.snapshot().spawnPressure;
  assert(pressure.phase === 'opening' && pressure.nextSpawnSeconds !== null && pressure.nextSpawnSeconds > 1.2, 'real combat snapshot must expose the cooldown written by the authoritative spawn system');
  close(pressure.intervalSeconds, resolveSpawnInterval(0.05 / 42, 1.18), 'snapshot interval and spawn system must share one resolver');
}

{
  const tracker = new SpawnPressureNoticeTracker();
  const opening = resolveSpawnPressure({ ...base, elapsedSeconds: 0 });
  const escalating = resolveSpawnPressure({ ...base, elapsedSeconds: 20 });
  const peak = resolveSpawnPressure({ ...base, elapsedSeconds: 40 });
  assert(tracker.update(91, 1, opening, 0, true) === null, 'initial contact phase belongs to the landing briefing and must not add a second banner');
  assert(tracker.update(91, 1, escalating, 8, false) === null, 'a phase transition hidden by a higher briefing must queue instead of displaying underneath it');
  const revealed = tracker.update(91, 1, escalating, 0.1, true);
  assert(revealed?.title === '敌群增压' && revealed.remainingSeconds === SPAWN_PRESSURE_NOTICE_SECONDS, 'queued pressure must receive its full display time when the central slot becomes available');
  const advanced = tracker.update(91, 1, escalating, 0.5, true);
  assert(advanced && Math.abs(advanced.remainingSeconds - (SPAWN_PRESSURE_NOTICE_SECONDS - 0.5)) < 0.000001, 'visible pressure notice must advance only by presentation time');
  assert(tracker.update(91, 1, peak, 5, false) === null, 'elite or enemy teaching must freeze the current pressure notice and queue the peak transition');
  const resumed = tracker.update(91, 1, peak, 0, true);
  assert(resumed?.title === '敌群增压' && resumed.remainingSeconds === advanced.remainingSeconds, 'interrupted pressure notice must resume before the later queued phase');
  tracker.update(91, 1, peak, SPAWN_PRESSURE_NOTICE_SECONDS, true);
  const peakNotice = tracker.update(91, 1, peak, 0, true);
  assert(peakNotice?.title === '敌群峰值' && peakNotice.remainingSeconds === SPAWN_PRESSURE_NOTICE_SECONDS, 'peak phase must follow the completed escalation notice without being lost');
  assert(tracker.update(91, 2, opening, 0, true) === null, 'a new stage key must reset queued and active pressure feedback');
}

console.log('Cocos spawn pressure test passed: the unchanged continuous formula, real phases, Boss isolation and resumable notices are deterministic.');
