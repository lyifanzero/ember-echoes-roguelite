import { findAudioCue, resolveProceduralAudioProfile } from '../assets/scripts/audio/AudioCueMap';
import { CombatSimulation } from '../assets/scripts/core/CombatSimulation';
import { CombatRewardFeedbackTracker } from '../assets/scripts/core/combat/CombatRewardFeedback';

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

const criticalCombat = new CombatSimulation({
  autoSpawn: false,
  equipment: ['ember-repeater'],
  maxHp: 100,
  lowHealthThreshold: 0.4,
  lowHealthDamageMultiplier: 1.3,
});
criticalCombat.consumeEvents();
criticalCombat.damagePlayer(61);
let events = criticalCombat.consumeEvents();
const firstCritical = events.find((event): event is Extract<typeof event, { type: 'skill-triggered' }> => (
  event.type === 'skill-triggered' && event.effect === 'critical-enter'
));
assert(firstCritical?.skillId === 'critical-capacitor' && firstCritical.amount === 1.3, 'crossing the real low-health threshold must emit one factual critical activation');
criticalCombat.player.invulnerability = 0;
criticalCombat.damagePlayer(1);
events = criticalCombat.consumeEvents();
assert(!events.some((event) => event.type === 'skill-triggered' && event.effect === 'critical-enter'), 'remaining below the threshold must not spam activation events on every hit');
criticalCombat.healPlayer(20);
criticalCombat.player.invulnerability = 0;
criticalCombat.damagePlayer(20);
events = criticalCombat.consumeEvents();
assert(events.filter((event) => event.type === 'skill-triggered' && event.effect === 'critical-enter').length === 1, 'leaving and crossing the threshold again must create one new activation');

const tracker = new CombatRewardFeedbackTracker();
tracker.syncStage(0x4141, 2);
tracker.handleEvent({ type: 'skill.triggered', skillId: 'salvage-repair-loop', effect: 'kill-repair', amount: 1.5, x: 4, y: 8 });
let notice = tracker.update(0);
assert(notice?.tone === 'skill' && notice.title.includes('维修回路') && notice.detail.includes('+1.5'), 'kill repair must report the real restored amount');
const repairRemaining = notice.remainingSeconds;
tracker.handleEvent({ type: 'skill.triggered', skillId: 'salvage-repair-loop', effect: 'kill-repair', amount: 1.5, x: 4, y: 8 });
assert(tracker.update(0)?.remainingSeconds === repairRemaining, 'repeated kills during one notice must not continuously restart its presentation clock');
tracker.handleEvent({ type: 'skill.triggered', skillId: 'critical-capacitor', effect: 'critical-enter', amount: 1.3, x: 4, y: 8 });
notice = tracker.update(0);
assert(notice?.title.includes('临界电容') && notice.detail.includes('×1.3'), 'critical activation must replace lower-priority repair feedback with its factual multiplier');

const skillCue = findAudioCue('combat.skill-trigger');
const petCue = findAudioCue('combat.pet-rule');
assert(skillCue.id !== petCue.id && skillCue.priority === petCue.priority, 'skills must have an independent cue without losing rule-trigger priority');
assert(JSON.stringify(resolveProceduralAudioProfile(skillCue.id)) !== JSON.stringify(resolveProceduralAudioProfile(petCue.id)), 'skill and pet rule procedural fallbacks must sound distinct');

console.log('Cocos skill combat feedback test passed: threshold transitions, repair values, notice throttling and independent audio are factual.');
