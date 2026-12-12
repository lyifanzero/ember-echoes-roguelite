import type { DifficultyId, GameModeId } from '../contracts/ids';

export interface GameModeAvailability {
  id: GameModeId;
  playable: boolean;
  label: string;
  badge: string;
  description: string;
}

export interface DifficultyAvailability {
  id: DifficultyId;
  playable: boolean;
  label: string;
  status: string;
}

const GAME_MODE_AVAILABILITY: Readonly<Record<GameModeId, GameModeAvailability>> = {
  expedition: {
    id: 'expedition',
    playable: true,
    label: '三战远征',
    badge: '当前可玩',
    description: '三场战斗 · 第二关后可撤离 · 第三关 Boss',
  },
  endless: {
    id: 'endless',
    playable: false,
    label: '无尽协议',
    badge: '后续版本',
    description: '尚未纳入 A1 的路线、撤离与家园闭环',
  },
};

const DIFFICULTY_AVAILABILITY: Readonly<Record<DifficultyId, DifficultyAvailability>> = {
  standard: { id: 'standard', playable: true, label: '标准协议', status: 'A1 当前难度' },
  veteran: { id: 'veteran', playable: false, label: '老练协议', status: '正式难度延期' },
  brutal: { id: 'brutal', playable: false, label: '残酷协议', status: '正式难度延期' },
  nightmare: { id: 'nightmare', playable: false, label: '梦魇协议', status: '正式难度延期' },
};

export function resolveGameModeAvailability(modeId: GameModeId): GameModeAvailability {
  return GAME_MODE_AVAILABILITY[modeId];
}

export function isGameModePlayable(modeId: GameModeId): boolean {
  return GAME_MODE_AVAILABILITY[modeId].playable;
}

export function resolveDifficultyAvailability(difficultyId: DifficultyId): DifficultyAvailability {
  return DIFFICULTY_AVAILABILITY[difficultyId];
}

export function isDifficultyPlayable(difficultyId: DifficultyId): boolean {
  return DIFFICULTY_AVAILABILITY[difficultyId].playable;
}
