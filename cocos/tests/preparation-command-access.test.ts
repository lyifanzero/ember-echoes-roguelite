import { GameCoordinator } from '../assets/scripts/application/GameCoordinator';
import { canDispatchPreparationCommand, type PreparationCommandType } from '../assets/scripts/core/run/PreparationCommandAccess';
import { RunSession } from '../assets/scripts/core/run/RunSession';
import type { RunScreen } from '../assets/scripts/core/run/RunState';
import { LocalSaveAdapter } from '../assets/scripts/platform/LocalSaveAdapter';

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

const screens: readonly RunScreen[] = ['title', 'home', 'pet-select', 'loadout', 'combat', 'pause', 'settlement', 'route', 'result'];
const commands: readonly PreparationCommandType[] = ['mode.select', 'difficulty.select', 'pet.select', 'loadout.toggle', 'run.start'];
const expected: Readonly<Record<RunScreen, readonly PreparationCommandType[]>> = {
  title: ['mode.select', 'difficulty.select'],
  home: [],
  'pet-select': ['pet.select'],
  loadout: ['loadout.toggle', 'run.start'],
  combat: [],
  pause: [],
  settlement: [],
  route: [],
  result: [],
};

for (const screen of screens) {
  for (const command of commands) {
    assert(
      canDispatchPreparationCommand(screen, command) === expected[screen].includes(command),
      `preparation command graph mismatch: ${screen} -> ${command}`,
    );
  }
}

const title = new GameCoordinator(new LocalSaveAdapter(null));
const titleBefore = JSON.stringify(title.snapshot());
title.dispatch({ type: 'pet.select', petId: 'dog-warden' });
title.dispatch({ type: 'loadout.toggle', equipmentId: 'crystal-shield' });
title.dispatch({ type: 'run.start' });
assert(JSON.stringify(title.snapshot()) === titleBefore, 'title must reject pet, equipment and start commands without mutating the draft');
assert(title.consumeEvents().length === 0, 'rejected title preparation commands must stay silent');

title.dispatch({ type: 'difficulty.select', difficultyId: 'nightmare' });
assert(title.snapshot().run.difficulty === 'standard', 'A1 must reject delayed difficulty tiers even on their structurally valid title source');
title.dispatch({ type: 'screen.open', screen: 'pet-select' });
title.dispatch({ type: 'pet.select', petId: 'dog-warden' });
title.dispatch({ type: 'loadout.toggle', equipmentId: 'crystal-shield' });
title.dispatch({ type: 'loadout.toggle', equipmentId: 'sentry-node' });
title.dispatch({ type: 'run.start' });
assert(title.snapshot().screen === 'combat' && title.snapshot().run.difficulty === 'standard', 'the legal two-step preparation path must still start the standard three-battle expedition');

const futureSession = new RunSession();
futureSession.selectMode('endless');
futureSession.selectDifficulty('nightmare');
futureSession.selectPet('cat-scout');
futureSession.toggleEquipment('ember-repeater');
futureSession.toggleEquipment('star-ring-blade');
assert(futureSession.startRun(0x51a1), 'internal boundary fixture must start a future configuration before coordinator injection');
const guardedCombat = new GameCoordinator(new LocalSaveAdapter(null), futureSession);
const combatBefore = JSON.stringify(guardedCombat.snapshot());
guardedCombat.dispatch({ type: 'mode.select', modeId: 'expedition' });
guardedCombat.dispatch({ type: 'difficulty.select', difficultyId: 'standard' });
guardedCombat.dispatch({ type: 'pet.select', petId: 'dog-warden' });
guardedCombat.dispatch({ type: 'loadout.toggle', equipmentId: 'crystal-shield' });
guardedCombat.dispatch({ type: 'run.start' });
assert(JSON.stringify(guardedCombat.snapshot()) === combatBefore, 'combat must reject every preparation command before any mode, difficulty, pet, equipment or simulation state changes');
assert(guardedCombat.consumeEvents().length === 0, 'blocked combat preparation commands must emit no factual events');

const delayedDifficultySession = new RunSession();
delayedDifficultySession.selectDifficulty('nightmare');
delayedDifficultySession.selectPet('cat-scout');
delayedDifficultySession.toggleEquipment('ember-repeater');
delayedDifficultySession.toggleEquipment('star-ring-blade');
const guardedDifficulty = new GameCoordinator(new LocalSaveAdapter(null), delayedDifficultySession);
const difficultyBefore = JSON.stringify(guardedDifficulty.snapshot());
guardedDifficulty.dispatch({ type: 'run.start' });
assert(JSON.stringify(guardedDifficulty.snapshot()) === difficultyBefore, 'a delayed difficulty draft must not bypass the independent run.start availability gate');
assert(guardedDifficulty.consumeEvents().length === 0, 'blocked delayed-difficulty start must preserve the draft without events');

console.log('Cocos preparation command access test passed: the explicit page matrix and A1 availability gates preserve the legal two-step setup and reject hidden cross-flow mutations.');
