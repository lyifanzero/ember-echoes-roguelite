import { findEquipment } from '../../content/content-registry';
import type { EquipmentRewardFeedbackSnapshot } from '../contracts/snapshots';

export interface EquipmentRewardFeedbackPresentation {
  text: string;
  tone: 'positive' | 'neutral';
}

export function resolveEquipmentRewardFeedbackPresentation(feedback: EquipmentRewardFeedbackSnapshot): EquipmentRewardFeedbackPresentation {
  if (feedback.action === 'added') {
    return { text: `装备确认 · 槽 ${feedback.slotIndex + 1} 装入 ${findEquipment(feedback.equipmentId).name} L${feedback.level}`, tone: 'positive' };
  }
  if (feedback.action === 'calibrated') {
    return { text: `装备确认 · 槽 ${feedback.slotIndex + 1} ${findEquipment(feedback.equipmentId).name} L${feedback.fromLevel}→L${feedback.toLevel}`, tone: 'positive' };
  }
  if (feedback.action === 'replaced') {
    return {
      text: `装备确认 · 槽 ${feedback.slotIndex + 1} 移除 ${findEquipment(feedback.replacedEquipmentId).name} L${feedback.replacedLevel}，换入 ${findEquipment(feedback.equipmentId).name} L1`,
      tone: 'positive',
    };
  }
  if (feedback.action === 'specialized') {
    return { text: `装备确认 · 槽 ${feedback.slotIndex + 1} ${findEquipment(feedback.equipmentId).name} 选择专精 ${feedback.specialization.toUpperCase()}，升至 L${feedback.level}`, tone: 'positive' };
  }
  if (feedback.action === 'stabilized' || feedback.action === 'overclocked') {
    const result = feedback.action === 'overclocked' ? '风险超频' : '稳定版';
    return { text: `装备确认 · 槽 ${feedback.slotIndex + 1} ${findEquipment(feedback.equipmentId).name} 升至 L${feedback.level} ${result}`, tone: 'positive' };
  }
  if (feedback.selectedEquipmentId) {
    return { text: `装备确认 · 已放弃 ${findEquipment(feedback.selectedEquipmentId).name}，现有六格未改变`, tone: 'neutral' };
  }
  const candidates = feedback.candidateEquipmentIds.map((equipmentId) => findEquipment(equipmentId).name).join('、');
  return { text: `装备确认 · 已放弃本次装备箱${candidates ? `（${candidates}）` : ''}，现有六格未改变`, tone: 'neutral' };
}
