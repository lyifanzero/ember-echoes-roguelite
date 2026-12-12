import { UPGRADES, findEquipment } from '../../content/content-registry';
import type { SkillRewardFeedbackChangeSnapshot, SkillRewardFeedbackSnapshot } from '../contracts/snapshots';

export interface SkillRewardFeedbackPresentation {
  text: string;
  tone: 'neutral';
}

function formatCompactNumber(value: number): string {
  const rounded = Math.round(value * 10) / 10;
  return Number.isInteger(rounded) ? `${rounded}` : rounded.toFixed(1);
}

function formatPercent(value: number): string {
  return `${formatCompactNumber(value * 100)}%`;
}

function formatChange(change: SkillRewardFeedbackChangeSnapshot, equipmentNames = ''): string {
  if (change.stat === 'max-hp') return `生命 ${formatCompactNumber(change.before)}→${formatCompactNumber(change.after)}`;
  if (change.stat === 'move-speed') return `移速 ${formatCompactNumber(change.before)}→${formatCompactNumber(change.after)}`;
  if (change.stat === 'damage') return `全伤 ${formatPercent(change.before)}→${formatPercent(change.after)}`;
  if (change.stat === 'fire-rate') return `攻速 ${formatPercent(change.before)}→${formatPercent(change.after)}`;
  if (change.stat === 'damage-reduction') return `减伤 ${formatPercent(change.before)}→${formatPercent(change.after)}`;
  if (change.stat === 'equipment-damage') return `联动 ${formatPercent(change.before)}→${formatPercent(change.after)}${equipmentNames ? `（${equipmentNames}）` : ''}`;
  if (change.stat === 'heal-on-kill') return `击杀恢复 ${formatCompactNumber(change.before)}→${formatCompactNumber(change.after)}`;
  if (change.stat === 'low-health-threshold') return `低血线 ${formatPercent(change.before)}→${formatPercent(change.after)}`;
  return `低血伤害 ${formatPercent(change.before)}→${formatPercent(change.after)}`;
}

function summarizeEquipmentNames(changes: readonly SkillRewardFeedbackChangeSnapshot[]): string {
  const names = changes.flatMap((change) => change.equipmentId ? [findEquipment(change.equipmentId).name] : []);
  const visible = names.slice(0, 2).join('、');
  return names.length > 2 ? `${visible}+${names.length - 2}` : visible;
}

export function resolveSkillRewardFeedbackPresentation(feedback: SkillRewardFeedbackSnapshot): SkillRewardFeedbackPresentation {
  const parts: string[] = [];
  const equipmentGroups = new Map<string, SkillRewardFeedbackChangeSnapshot[]>();
  for (const change of feedback.changes) {
    if (change.stat !== 'equipment-damage') {
      parts.push(formatChange(change));
      continue;
    }
    const key = `${change.before}:${change.after}`;
    const group = equipmentGroups.get(key) ?? [];
    group.push(change);
    equipmentGroups.set(key, group);
  }
  for (const group of equipmentGroups.values()) parts.push(formatChange(group[0], summarizeEquipmentNames(group)));
  const visible = parts.slice(0, 2).join(' · ');
  const hidden = parts.length > 2 ? ` · 另${parts.length - 2}项` : '';
  const skillName = UPGRADES.find((skill) => skill.id === feedback.skillId)?.name ?? feedback.skillId;
  return {
    text: `技能确认 · ${skillName} ${feedback.currentStacks}→${feedback.nextStacks}层${visible ? ` · ${visible}${hidden}` : ''}`,
    tone: 'neutral',
  };
}
