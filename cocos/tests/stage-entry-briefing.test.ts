import {
  STAGE_ENTRY_BRIEFING_SECONDS,
  StageEntryBriefingTracker,
  type StageEntryBriefingInput,
} from '../assets/scripts/core/combat/StageEntryBriefing';

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

const stageOne: StageEntryBriefingInput = {
  runSeed: 7001,
  stage: 1,
  finalStage: 3,
  stageName: '初次着陆',
  routeName: '寂静陨坑',
  pressureTier: 'low',
  durationSeconds: 42,
  boss: false,
  salvageName: '舱室织物',
  salvageQuantity: 1,
};

{
  const tracker = new StageEntryBriefingTracker();
  const first = tracker.update(stageOne, 0.5);
  assert(first?.title === '第 1 / 3 关 · 初次着陆', 'a new stage must expose its number, final stage and content-defined name');
  assert(first.detail.includes('低压') && first.detail.includes('寂静陨坑'), 'normal landing copy must retain the chosen route and shared pressure tier');
  assert(first.detail.includes('存活 42 秒') && first.detail.includes('舱室织物 ×1'), 'normal landing copy must state the real objective duration and stable salvage');
  assert(first.remainingSeconds === STAGE_ENTRY_BRIEFING_SECONDS, 'the first frame must expose the complete briefing duration instead of consuming an unseen frame');

  const advanced = tracker.update(stageOne, 0.4);
  assert(advanced && Math.abs(advanced.remainingSeconds - 2) < 0.000001, 'the same stage must advance instead of restarting its briefing');
  const unchangedWithoutTick = tracker.update(stageOne, 0);
  assert(unchangedWithoutTick?.remainingSeconds === advanced.remainingSeconds, 'no update time, including time spent on the pause screen, must not consume the briefing');
  assert(tracker.update(stageOne, 3) === null, 'the landing briefing must expire after its fixed presentation window');
  assert(tracker.update({ ...stageOne, routeName: '不应重启的路线' }, 0) === null, 'changing presentation data inside the same run stage must not restart a completed briefing');
}

{
  const tracker = new StageEntryBriefingTracker();
  tracker.update(stageOne, 0);
  tracker.update(stageOne, 3);
  const stageTwo = tracker.update({
    ...stageOne,
    stage: 2,
    stageName: '裂隙回收站',
    routeName: '泄漏反应堆',
    pressureTier: 'high',
    durationSeconds: 52,
    salvageName: '反应堆碎片',
  }, 0);
  assert(stageTwo?.title.includes('第 2 / 3 关') && stageTwo.detail.includes('高压'), 'a new stage in the same expedition must receive one fresh landing briefing');

  const boss = tracker.update({
    ...stageOne,
    stage: 3,
    stageName: '监守者核心',
    routeName: '监守者核心',
    pressureTier: 'high',
    durationSeconds: 96,
    boss: true,
    salvageName: '电路核心',
  }, 0);
  assert(boss?.hierarchy === 'boss', 'the final landing briefing must use Boss visual priority');
  assert(boss.detail.includes('击破余烬看守') && boss.detail.includes('96 秒时限') && boss.detail.includes('电路核心 ×1'), 'the Boss briefing must state kill objective, failure limit and stable reward');

  tracker.update({ ...stageOne, stage: 3, boss: true }, 3);
  const nextRun = tracker.update({ ...stageOne, runSeed: 7002 }, 0);
  assert(nextRun?.title.includes('第 1 / 3 关'), 'a new run seed must restart the first-stage landing briefing');
  tracker.reset();
  assert(tracker.update(stageOne, 0)?.remainingSeconds === STAGE_ENTRY_BRIEFING_SECONDS, 'explicit reset must clear the stage key and timer together');
}

console.log('Cocos stage entry briefing test passed: one-shot stage identity, route risk, objective, salvage, pause-safe timing and Boss language are deterministic.');
