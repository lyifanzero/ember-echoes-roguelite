import { findLoot } from '../../content/loot';
import type { CargoHoldSnapshot, CargoSettlementFeedbackSnapshot } from '../contracts/snapshots';

export interface CargoRewardFeedbackPresentation {
  text: string;
  tone: 'positive' | 'neutral';
}

export interface CargoProtectionCandidatePresentation {
  slotIndex: number;
  enabled: boolean;
  label: string;
}

export interface CargoProtectionGuidancePresentation {
  remainingSecureSlots: number;
  statusText: string;
  candidates: readonly CargoProtectionCandidatePresentation[];
}

export function resolveCargoProtectionGuidancePresentation(hold: CargoHoldSnapshot): CargoProtectionGuidancePresentation {
  const remainingSecureSlots = Math.max(0, hold.secureCapacity - hold.usedSecureSlots);
  const atRiskItems = hold.items
    .map((item, slotIndex) => ({ item, slotIndex }))
    .filter(({ item }) => !item.secure);
  const protectable = atRiskItems.filter(({ item }) => item.slots <= remainingSecureSlots);
  const minimumRequiredSlots = atRiskItems.reduce((minimum, { item }) => Math.min(minimum, item.slots), Number.POSITIVE_INFINITY);
  const statusText = atRiskItems.length === 0
    ? '所有物资已在安全槽中'
    : remainingSecureSlots === 0
      ? '安全槽已满 · 继续深入失败时下列物资仍会损失'
      : protectable.length === 0
        ? `安全槽剩余 ${remainingSecureSlots} 格 · 当前风险物资至少需要 ${minimumRequiredSlots} 格`
        : `安全槽剩余 ${remainingSecureSlots} 格 · 点击物资保护 1 份`;
  return {
    remainingSecureSlots,
    statusText,
    candidates: atRiskItems.map(({ item, slotIndex }) => {
      const enabled = item.slots <= remainingSecureSlots;
      const reason = remainingSecureSlots === 0 ? '安全槽已满' : `需${item.slots}格 · 仅余${remainingSecureSlots}格`;
      return {
        slotIndex,
        enabled,
        label: enabled ? `保护 ${findLoot(item.id).name}×1` : `${findLoot(item.id).name}×1\n${reason}`,
      };
    }),
  };
}

export function resolveCargoRewardFeedbackPresentation(feedback: CargoSettlementFeedbackSnapshot): CargoRewardFeedbackPresentation {
  if (feedback.action === 'protected') {
    return {
      text: `货舱确认 · 已保护 ${findLoot(feedback.cargoId).name}×${feedback.quantity} · 释放风险舱${feedback.freedRiskSlots}格 · 安全槽剩余${feedback.remainingSecureSlots}格`,
      tone: 'positive',
    };
  }
  if (feedback.action === 'replaced') {
    return {
      text: `货舱确认 · 移除 ${findLoot(feedback.removedCargoId).name}×${feedback.removedQuantity}，换入 ${findLoot(feedback.cargoId).name}×${feedback.addedQuantity}`,
      tone: 'positive',
    };
  }
  if (feedback.action === 'added' || feedback.action === 'stacked') {
    const action = feedback.action === 'stacked' ? '已并入同类' : '已装入';
    return {
      text: `货舱确认 · ${action} ${findLoot(feedback.cargoId).name}×${feedback.addedQuantity}`,
      tone: 'positive',
    };
  }
  if (feedback.selectedCargoId) {
    return {
      text: `货舱确认 · 已放弃 ${findLoot(feedback.selectedCargoId).name}，原货舱未改变`,
      tone: 'neutral',
    };
  }
  const candidates = feedback.candidateCargoIds.map((cargoId) => findLoot(cargoId).name).join('、');
  return {
    text: `货舱确认 · 已放弃本次物资箱${candidates ? `（${candidates}）` : ''}，原货舱未改变`,
    tone: 'neutral',
  };
}
