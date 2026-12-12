import type { HomeRoomStyleDefinition } from '../contracts/content-schema';
import type { HomeRoomStyleId, TrophyId } from '../contracts/ids';

export interface HomeRoomStyleOption {
  id: HomeRoomStyleId;
  name: string;
  description: string;
  unlockHint: string;
  unlocked: boolean;
}

export function isHomeRoomStyleUnlocked(
  style: HomeRoomStyleDefinition,
  trophyRecords: readonly { id: TrophyId }[],
): boolean {
  if (style.unlock.kind === 'default') return true;
  const trophyId = style.unlock.trophyId;
  return trophyRecords.some((record) => record.id === trophyId);
}

export function resolveHomeRoomStyleId(
  requestedId: HomeRoomStyleId | undefined,
  styles: readonly HomeRoomStyleDefinition[],
  trophyRecords: readonly { id: TrophyId }[],
): HomeRoomStyleId {
  const requested = styles.find((style) => style.id === requestedId);
  if (requested && isHomeRoomStyleUnlocked(requested, trophyRecords)) return requested.id;
  const fallback = styles.find((style) => style.unlock.kind === 'default') ?? styles[0];
  if (!fallback) throw new Error('Home room styles require one default definition.');
  return fallback.id;
}

export function buildHomeRoomStyleOptions(
  styles: readonly HomeRoomStyleDefinition[],
  trophyRecords: readonly { id: TrophyId }[],
): readonly HomeRoomStyleOption[] {
  return styles.map((style) => ({
    id: style.id,
    name: style.name,
    description: style.description,
    unlockHint: style.unlockHint,
    unlocked: isHomeRoomStyleUnlocked(style, trophyRecords),
  }));
}
