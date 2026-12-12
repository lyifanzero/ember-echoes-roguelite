import type { RunScreen } from './RunState';

export type PreparationCommandType = 'mode.select' | 'difficulty.select' | 'pet.select' | 'loadout.toggle' | 'run.start';

const ALLOWED_PREPARATION_COMMANDS: Readonly<Record<RunScreen, readonly PreparationCommandType[]>> = {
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

export function canDispatchPreparationCommand(screen: RunScreen, commandType: PreparationCommandType): boolean {
  return ALLOWED_PREPARATION_COMMANDS[screen].includes(commandType);
}
