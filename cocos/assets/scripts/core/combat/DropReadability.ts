import type { AudioCueId, DropId, DropKind } from '../contracts/ids';
import type { CombatSnapshot } from '../contracts/snapshots';

export type DropShape = 'diamond' | 'medical-cross' | 'equipment-crate' | 'sealed-canister';
export type DropColorToken = 'experience' | 'healing' | 'equipment' | 'cargo';

export interface DropPresentation {
  kind: DropKind;
  label: string;
  shape: DropShape;
  colorToken: DropColorToken;
  radius: number;
  highValue: boolean;
  pickupDurationSeconds: number;
  pickupAudioCueId: AudioCueId;
}

export interface PickupGuidance {
  dropId: DropId;
  kind: DropKind;
  label: string;
  distance: number;
  secondsUntilLost: number;
  urgent: boolean;
  detail: string;
}

const PRESENTATIONS: Readonly<Record<DropKind, DropPresentation>> = Object.freeze({
  experience: Object.freeze({ kind: 'experience', label: '经验晶片', shape: 'diamond', colorToken: 'experience', radius: 7, highValue: false, pickupDurationSeconds: 0.28, pickupAudioCueId: 'combat.pickup' }),
  healing: Object.freeze({ kind: 'healing', label: '修复剂', shape: 'medical-cross', colorToken: 'healing', radius: 8, highValue: false, pickupDurationSeconds: 0.34, pickupAudioCueId: 'combat.heal' }),
  'equipment-chest': Object.freeze({ kind: 'equipment-chest', label: '精英装备箱', shape: 'equipment-crate', colorToken: 'equipment', radius: 12, highValue: true, pickupDurationSeconds: 0.52, pickupAudioCueId: 'combat.loot' }),
  'sealed-cargo': Object.freeze({ kind: 'sealed-cargo', label: '密封货物', shape: 'sealed-canister', colorToken: 'cargo', radius: 12, highValue: true, pickupDurationSeconds: 0.52, pickupAudioCueId: 'combat.loot' }),
});

export function resolveDropPresentation(kind: DropKind): DropPresentation {
  return PRESENTATIONS[kind];
}

export function resolvePickupGuidance(combat: CombatSnapshot): PickupGuidance | null {
  const healthRatio = combat.player.hp / Math.max(1, combat.player.maxHp);
  const stageRemaining = Math.max(0, combat.durationSeconds - combat.stats.elapsed);
  const candidates = combat.drops
    .map((drop) => {
      const presentation = resolveDropPresentation(drop.kind);
      const lowHealthRecovery = drop.kind === 'healing' && healthRatio <= 0.65;
      if (!presentation.highValue && !lowHealthRecovery) return null;
      if (drop.kind === 'healing' && combat.player.hp >= combat.player.maxHp) return null;
      const dx = drop.x - combat.player.x;
      const dy = drop.y - combat.player.y;
      const distance = Math.sqrt(dx * dx + dy * dy);
      const secondsUntilLost = Math.max(0, Math.min(drop.remainingLife, stageRemaining));
      const urgent = secondsUntilLost <= 8;
      const basePriority = lowHealthRecovery ? 400 : 300;
      return {
        drop,
        presentation,
        distance,
        secondsUntilLost,
        urgent,
        score: basePriority + (urgent ? 500 : 0),
      };
    })
    .filter((candidate): candidate is NonNullable<typeof candidate> => candidate !== null)
    .sort((left, right) => right.score - left.score
      || left.distance - right.distance
      || left.secondsUntilLost - right.secondsUntilLost
      || String(left.drop.id).localeCompare(String(right.drop.id)));

  const target = candidates[0];
  if (!target) return null;
  const detail = target.urgent
    ? `${Math.ceil(target.secondsUntilLost)} 秒后失去 · 立即靠近`
    : target.drop.kind === 'healing'
      ? '生命偏低 · 靠近自动修复'
      : '高价值掉落 · 靠近自动拾取';
  return {
    dropId: target.drop.id,
    kind: target.drop.kind,
    label: target.presentation.label,
    distance: target.distance,
    secondsUntilLost: target.secondsUntilLost,
    urgent: target.urgent,
    detail,
  };
}
