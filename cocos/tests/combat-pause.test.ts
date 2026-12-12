import { GameCoordinator } from '../assets/scripts/application/GameCoordinator';
import { resolveEscapeIntent, resolvePauseStageLabel } from '../assets/scripts/core/run/CombatPause';
import type { DropId } from '../assets/scripts/core/contracts/ids';
import { LocalSaveAdapter } from '../assets/scripts/platform/LocalSaveAdapter';

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

function startRun(coordinator: GameCoordinator): void {
  coordinator.dispatch({ type: 'screen.open', screen: 'pet-select' });
  coordinator.dispatch({ type: 'pet.select', petId: 'cat-scout' });
  coordinator.dispatch({ type: 'loadout.toggle', equipmentId: 'ember-repeater' });
  coordinator.dispatch({ type: 'loadout.toggle', equipmentId: 'star-ring-blade' });
  coordinator.dispatch({ type: 'run.start' });
  coordinator.consumeEvents();
}

assert(resolveEscapeIntent('combat') === 'pause-combat', 'Escape in active combat must request pause');
assert(resolveEscapeIntent('pause') === 'resume-combat', 'Escape on the pause page must request resume');
assert(resolveEscapeIntent('title') === 'return-title', 'Escape on the title page may remain on the title page');
assert(resolveEscapeIntent('home') === 'return-title', 'Escape from home must retain its explicit title return');
assert(resolveEscapeIntent('pet-select') === 'back-preparation', 'Escape from pet selection must return to the frozen preparation origin');
assert(resolveEscapeIntent('loadout') === 'back-pet-select', 'Escape from loadout must preserve the two-step preparation flow');
assert(resolveEscapeIntent('settlement') === 'ignore', 'Escape must not bypass unresolved settlement rewards');
assert(resolveEscapeIntent('route') === 'ignore', 'Escape must not bypass the mandatory route choice');
assert(resolveEscapeIntent('result') === 'ignore', 'Escape must not bypass the result page actions');
assert(resolvePauseStageLabel('expedition', 2, 3) === '第 2 / 3 关', 'expedition pause must identify the real stage contract');
assert(resolvePauseStageLabel('endless', 2, 3) === '无尽协议', 'endless pause must not pretend to be a finite expedition stage');
assert(resolvePauseStageLabel('expedition', 0, 0) === '第 1 / 1 关', 'pause stage labels must safely normalize damaged numeric input');
assert(resolvePauseStageLabel('expedition', 9, 3) === '第 3 / 3 关', 'pause stage labels must not report progress beyond the expedition contract');

{
  const coordinator = new GameCoordinator(new LocalSaveAdapter(null));
  const before = JSON.stringify(coordinator.snapshot());
  coordinator.dispatch({ type: 'combat.pause' });
  assert(JSON.stringify(coordinator.snapshot()) === before, 'pause must be rejected when no live combat exists');
  assert(coordinator.consumeEvents().length === 0, 'a rejected pause must not emit a factual event');
}

{
  const coordinator = new GameCoordinator(new LocalSaveAdapter(null));
  startRun(coordinator);
  coordinator.dispatch({ type: 'combat.move', x: 1, y: 0 });
  coordinator.dispatch({ type: 'combat.tick', deltaSeconds: 0.1 });
  coordinator.consumeEvents();

  const live = coordinator.snapshot();
  assert(live.screen === 'combat' && live.combat, 'pause test must begin with a live combat simulation');
  const combatBeforePause = JSON.stringify(live.combat);
  const replayBeforePause = JSON.stringify(live.run.replay);

  coordinator.dispatch({ type: 'combat.pause' });
  const paused = coordinator.snapshot();
  const pauseEvents = coordinator.consumeEvents();
  assert(paused.screen === 'pause' && paused.run.screen === 'pause', 'pause must become an explicit run screen');
  assert(JSON.stringify(paused.combat) === combatBeforePause, 'entering pause must retain the exact combat snapshot');
  assert(JSON.stringify(paused.run.replay) === replayBeforePause, 'entering pause must not add a replay input frame');
  assert(paused.currentRouteBriefing?.stage === paused.run.stage, 'the pause page must retain the current route briefing');
  assert(pauseEvents.length === 1 && pauseEvents[0]?.type === 'combat.paused', 'an accepted pause must emit one factual pause event');

  coordinator.dispatch({ type: 'combat.move', x: -1, y: 1 });
  coordinator.dispatch({ type: 'combat.tick', deltaSeconds: 30 });
  coordinator.dispatch({ type: 'combat.collect', dropId: 'nonexistent-paused-drop' as DropId });
  const stillPaused = coordinator.snapshot();
  assert(JSON.stringify(stillPaused.combat) === combatBeforePause, 'move, tick and collect commands must not mutate a paused battle');
  assert(JSON.stringify(stillPaused.run.replay) === replayBeforePause, 'paused tick attempts must not change replay frames or digest');
  assert(coordinator.consumeEvents().length === 0, 'blocked paused commands must stay silent');

  coordinator.dispatch({ type: 'settings.audio-enabled', enabled: false });
  coordinator.dispatch({ type: 'settings.music-volume', volume: 0.25 });
  coordinator.dispatch({ type: 'settings.sfx-volume', volume: 0.5 });
  const adjustedWhilePaused = coordinator.snapshot();
  assert(adjustedWhilePaused.screen === 'pause' && !adjustedWhilePaused.settings.audioEnabled && adjustedWhilePaused.settings.musicVolume === 0.25 && adjustedWhilePaused.settings.sfxVolume === 0.5, 'pause must allow immediate audio changes without leaving the retained battle');
  assert(JSON.stringify(adjustedWhilePaused.combat) === combatBeforePause, 'pause audio controls must not mutate the retained combat snapshot');
  assert(JSON.stringify(adjustedWhilePaused.run.replay) === replayBeforePause, 'pause audio controls must not add replay input or alter deterministic diagnostics');
  assert(coordinator.consumeEvents().length === 0, 'audio setting changes must not masquerade as combat events');

  coordinator.dispatch({ type: 'combat.pause' });
  assert(coordinator.snapshot().screen === 'pause', 'repeating pause must not toggle or corrupt the state');
  assert(coordinator.consumeEvents().length === 0, 'repeating pause must not duplicate the pause event');

  coordinator.dispatch({ type: 'combat.resume' });
  const resumed = coordinator.snapshot();
  const resumeEvents = coordinator.consumeEvents();
  assert(resumed.screen === 'combat', 'resume must return to the retained battle');
  assert(JSON.stringify(resumed.combat) === combatBeforePause, 'resume itself must not advance the battle');
  assert(resumeEvents.length === 1 && resumeEvents[0]?.type === 'combat.resumed', 'an accepted resume must emit one factual resume event');

  coordinator.dispatch({ type: 'combat.resume' });
  assert(coordinator.consumeEvents().length === 0, 'repeating resume during active combat must be rejected silently');
  coordinator.dispatch({ type: 'combat.tick', deltaSeconds: 0.05 });
  const advanced = coordinator.snapshot();
  assert((advanced.combat?.stats.elapsed ?? 0) > (resumed.combat?.stats.elapsed ?? 0), 'combat time must continue advancing after resume');
  assert(advanced.run.replay.inputFrames === resumed.run.replay.inputFrames + 1, 'the first resumed tick must record exactly one new replay frame');
}

console.log('Cocos combat pause test passed: explicit pause/resume keeps one simulation and freezes time, input, collection and replay state.');
