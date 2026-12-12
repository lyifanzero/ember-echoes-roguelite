import { AudioDirector } from '../assets/scripts/audio/AudioDirector';
import { findAudioCue, resolveProceduralAudioProfile } from '../assets/scripts/audio/AudioCueMap';
import { resolveRunOutcomePresentation } from '../assets/scripts/core/run/RunOutcomeFeedback';

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

const victory = resolveRunOutcomePresentation('victory');
const extracted = resolveRunOutcomePresentation('extracted');
const defeat = resolveRunOutcomePresentation('defeat');
const active = resolveRunOutcomePresentation('active');

assert(victory.successful && extracted.successful && !defeat.successful, 'victory and tactical extraction must remain successful but distinct from defeat');
assert(victory.title.includes('核心已熄灭') && extracted.title.includes('返航窗口') && defeat.title.includes('失去联络'), 'all three terminal results must keep distinct player-facing identities');
assert(victory.audioCueId === 'combat.victory' && extracted.audioCueId === 'combat.extract' && defeat.audioCueId === 'combat.defeat', 'each terminal result must own one explicit audio cue');
assert(active.audioCueId === null && !active.successful, 'an active expedition must never fabricate a terminal result cue');

const terminalCues = [victory.audioCueId, extracted.audioCueId, defeat.audioCueId].filter(
  (cueId): cueId is NonNullable<typeof cueId> => cueId !== null,
);
assert(new Set(terminalCues).size === 3, 'victory, extraction and defeat must not reuse the same cue id');
assert(terminalCues.every((cueId) => findAudioCue(cueId).priority > findAudioCue('combat.stage-clear').priority), 'terminal outcome audio must outrank an ordinary stage-clear cue');
assert(new Set(terminalCues.map((cueId) => resolveProceduralAudioProfile(cueId).frequency)).size === 3, 'procedural fallback audio must make all terminal outcomes acoustically distinct');

for (const cueId of terminalCues) {
  const audio = new AudioDirector();
  assert(audio.request(cueId), `terminal cue ${cueId} must be accepted by its audio bus`);
}

console.log('Cocos run outcome feedback test passed: victory, extraction and defeat share one text/audio contract with distinct terminal cues.');
