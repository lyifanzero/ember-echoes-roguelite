import type { CombatSnapshot } from '../contracts/snapshots';
import { resolveDamageFeedback, type DamageFeedbackSnapshot } from './DamageFeedback';
import { assessImminentThreat, type ImminentThreatAssessment } from './ThreatAssessment';

export type CombatAttentionSnapshot =
  | { kind: 'threat'; threat: ImminentThreatAssessment }
  | { kind: 'damage'; damage: DamageFeedbackSnapshot }
  | null;

export function resolveCombatAttention(combat: CombatSnapshot): CombatAttentionSnapshot {
  const threat = assessImminentThreat(combat);
  const damage = resolveDamageFeedback(combat);
  if (threat?.urgency === 'urgent') return { kind: 'threat', threat };
  if (damage) return { kind: 'damage', damage };
  if (threat) return { kind: 'threat', threat };
  return null;
}
