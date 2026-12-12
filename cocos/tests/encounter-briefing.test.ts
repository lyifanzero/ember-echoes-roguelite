import { EncounterBriefingTracker } from '../assets/scripts/core/combat/EncounterBriefing';

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

{
  const tracker = new EncounterBriefingTracker();
  const first = tracker.update(1001, [{ kind: 'scavenger' }, { kind: 'charger' }, { kind: 'scavenger' }], 0);
  assert(first?.kind === 'charger' && first.title.includes('冲锋预警兽'), 'same-frame discoveries must show the highest-priority new behavior first');
  const duplicate = tracker.update(1001, [{ kind: 'charger' }, { kind: 'charger' }], 1);
  assert(duplicate?.kind === 'charger' && duplicate.remainingSeconds < first.remainingSeconds, 'repeat spawns must advance the existing briefing instead of restarting it');
  const queued = tracker.update(1001, [{ kind: 'scavenger' }], 2);
  assert(queued?.kind === 'scavenger', 'lower-priority same-frame discovery should wait and then receive its own briefing');
}

{
  const tracker = new EncounterBriefingTracker();
  assert(tracker.update(2001, [{ kind: 'ranger' }], 0)?.kind === 'ranger', 'normal briefing fixture should start with ranger');
  const elite = tracker.update(2001, [{ kind: 'elite' }], 0.2);
  assert(elite?.kind === 'elite' && elite.hierarchy === 'elite', 'new elite must preempt a normal briefing without pausing combat');
  const boss = tracker.update(2001, [{ kind: 'boss' }, { kind: 'support' }], 0.2);
  assert(boss?.kind === 'boss' && boss.hierarchy === 'boss' && boss.detail.includes('锁定射击'), 'Boss must preempt elite and explain its attack language');
  const repeatedBoss = tracker.update(2001, [{ kind: 'boss' }], 1);
  assert(repeatedBoss !== null && repeatedBoss.remainingSeconds < boss.remainingSeconds, 'repeat Boss snapshots must not restart the major briefing');
  const resumedElite = tracker.update(2001, [{ kind: 'boss' }], repeatedBoss.remainingSeconds);
  assert(resumedElite?.kind === 'elite' && resumedElite.remainingSeconds === 3.4, 'a Boss preemption must return the interrupted elite teaching to the queue at full readable duration');
  const queuedSupport = tracker.update(2001, [{ kind: 'boss' }], resumedElite.remainingSeconds);
  assert(queuedSupport?.kind === 'support', 'queued new teaching must continue after the interrupted higher-priority briefing resumes');
  const resumedRanger = tracker.update(2001, [{ kind: 'boss' }], queuedSupport.remainingSeconds);
  assert(resumedRanger?.kind === 'ranger', 'the original normal teaching must survive nested elite and Boss preemption instead of being lost forever');
}

{
  const tracker = new EncounterBriefingTracker();
  assert(tracker.update(3001, [{ kind: 'charger' }], 0)?.kind === 'charger', 'first run should discover charger');
  tracker.update(3001, [{ kind: 'charger' }], 4);
  assert(tracker.update(3001, [{ kind: 'charger' }], 0) === null, 'seen enemy must stay silent for the rest of the same expedition');
  assert(tracker.update(3002, [{ kind: 'charger' }], 0)?.kind === 'charger', 'a new run seed must reset first-encounter teaching');
}

console.log('Cocos encounter briefing test passed: deduplication, queued teaching, resumable elite/Boss preemption and run reset are deterministic.');
