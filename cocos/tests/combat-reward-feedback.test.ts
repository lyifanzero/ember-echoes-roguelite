import { findAudioCue, resolveProceduralAudioProfile } from '../assets/scripts/audio/AudioCueMap';
import { CombatRewardFeedbackTracker } from '../assets/scripts/core/combat/CombatRewardFeedback';
import type { RewardId } from '../assets/scripts/core/contracts/ids';

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

const tracker = new CombatRewardFeedbackTracker();
tracker.syncStage(0xcafe, 1);
tracker.handleEvent({ type: 'experience.gained', amount: 12, total: 42 });
let notice = tracker.update(0);
assert(notice?.tone === 'experience' && notice.detail === '经验 +12', 'experience collection must create a lightweight factual notice');

tracker.handleEvent({ type: 'player.healed', amount: 18.2 });
notice = tracker.update(0);
assert(notice?.tone === 'healing' && notice.detail === '生命 +19', 'real healing must replace ordinary experience and report the applied amount');
tracker.handleEvent({ type: 'experience.gained', amount: 5, total: 47 });
assert(tracker.update(0)?.tone === 'healing', 'lower-priority experience must not erase active healing confirmation');

tracker.handleEvent({ type: 'reward.pending', rewardId: 'reward-equipment' as RewardId, kind: 'equipment-chest' });
notice = tracker.update(0);
assert(notice?.tone === 'loot' && notice.title.includes('装备箱'), 'equipment reward facts must explain their deferred settlement handling');

tracker.handleEvent({ type: 'level.up', level: 3 });
notice = tracker.update(0);
assert(notice?.tone === 'level-up' && notice.title.includes('LV.3') && notice.detail.includes('关末整备'), 'level-up must win attention and explain when the skill is chosen');
const beforePause = notice.remainingSeconds;
tracker.syncStage(0xcafe, 1);
assert(tracker.update(0)?.remainingSeconds === beforePause, 'same-stage synchronization and a paused zero-step must preserve the active notice');
tracker.handleEvent({ type: 'reward.pending', rewardId: 'reward-cargo' as RewardId, kind: 'sealed-cargo' });
assert(tracker.update(0)?.tone === 'level-up', 'lower-priority loot must not cover an active level-up explanation');
assert(tracker.update(2.2) === null, 'reward notices must expire on their deterministic presentation clock');

tracker.handleEvent({ type: 'player.healed', amount: 10 });
tracker.syncStage(0xcafe, 2);
assert(tracker.update(0) === null, 'a new combat stage must clear stale reward feedback');
assert(findAudioCue('combat.level-up').priority > findAudioCue('combat.pickup').priority, 'level-up audio must outrank ordinary high-frequency pickup audio');

tracker.handleEvent({ type: 'boss.phase-changed', phase: 2 });
notice = tracker.update(0);
assert(notice?.tone === 'boss' && notice.title === '余烬看守 · 二阶段' && notice.detail.includes('升压') && notice.detail.includes('环形爆发'), 'phase two must create an authored immediate Boss notice');
const phaseTwoRemaining = notice.remainingSeconds;
tracker.handleEvent({ type: 'boss.phase-changed', phase: 2 });
assert(tracker.update(0)?.remainingSeconds === phaseTwoRemaining, 'a repeated phase event must not restart the same active notice');
tracker.handleEvent({ type: 'player.healed', amount: 99 });
assert(tracker.update(0)?.tone === 'boss', 'ordinary reward feedback must not cover an active Boss transition');
tracker.handleEvent({ type: 'boss.phase-changed', phase: 3 });
notice = tracker.update(0);
assert(notice?.tone === 'boss' && notice.title === '余烬看守 · 三阶段' && notice.detail.includes('临界'), 'phase three must replace phase two with its distinct final-phase warning');
const bossNoticeBeforePause = notice.remainingSeconds;
tracker.syncStage(0xcafe, 2);
assert(tracker.update(0)?.remainingSeconds === bossNoticeBeforePause, 'same-stage zero-step updates must freeze the Boss notice during pause');
assert(tracker.update(2.2) === null, 'Boss transition feedback must expire on its deterministic presentation clock');

const transitionCue = findAudioCue('combat.boss-transition');
const attackCue = findAudioCue('combat.boss-phase');
assert(transitionCue.priority > attackCue.priority && transitionCue.maxConcurrent === 1, 'the one-shot transition cue must outrank repeatable Boss attack warnings');
assert(JSON.stringify(resolveProceduralAudioProfile(transitionCue.id)) !== JSON.stringify(resolveProceduralAudioProfile(attackCue.id)), 'Boss transition and attack procedural fallbacks must be acoustically distinct');

console.log('Cocos combat reward feedback test passed: factual reward/Boss notices, priority, pause-safe timing, stage reset and distinct transition audio are deterministic.');
