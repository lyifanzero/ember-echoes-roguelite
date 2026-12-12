import type { RunScreen } from './RunState';

export type MenuScreenTarget = 'title' | 'home' | 'pet-select';

const ALLOWED_MENU_TARGETS: Readonly<Record<RunScreen, readonly MenuScreenTarget[]>> = {
  title: ['title', 'home', 'pet-select'],
  home: ['title', 'home', 'pet-select'],
  'pet-select': ['pet-select'],
  loadout: ['pet-select'],
  combat: [],
  pause: [],
  settlement: [],
  route: [],
  result: ['home', 'pet-select'],
};

export function canOpenMenuScreen(source: RunScreen, target: MenuScreenTarget): boolean {
  return ALLOWED_MENU_TARGETS[source].includes(target);
}
