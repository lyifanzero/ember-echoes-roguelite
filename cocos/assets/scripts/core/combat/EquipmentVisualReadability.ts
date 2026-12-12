import type { EquipmentId } from '../contracts/ids';

export type EquipmentIdentityShape = 'repeater-bolt' | 'twin-rails' | 'orbit-hook' | 'pulse-core' | 'shield-arc' | 'sentry-tower' | 'rail-needle' | 'shotgun-fan' | 'sprayer-flame' | 'arc-chain';
export type EquipmentBranchShape = 'base-node' | 'focus-diamond' | 'spread-fork';
export type EquipmentVisualColorToken = 'neutral' | 'specialization-a' | 'specialization-b' | 'overclock';

export interface EquipmentVisualSource {
  equipmentId: EquipmentId;
  specialization: 'a' | 'b' | null;
  overclocked: boolean;
}

export interface EquipmentVisualProfile {
  identityShape: EquipmentIdentityShape;
  branchShape: EquipmentBranchShape;
  colorToken: EquipmentVisualColorToken;
  pulseScale: number;
  strokeScale: number;
  overclockMarker: boolean;
}

const A1_IDENTITIES: Readonly<Partial<Record<EquipmentId, EquipmentIdentityShape>>> = Object.freeze({
  'ember-repeater': 'repeater-bolt',
  'twin-arc': 'twin-rails',
  'star-ring-blade': 'orbit-hook',
  'pulse-coil': 'pulse-core',
  'crystal-shield': 'shield-arc',
  'sentry-node': 'sentry-tower',
  'rift-railgun': 'rail-needle',
  'slag-shotgun': 'shotgun-fan',
  'forge-sprayer': 'sprayer-flame',
  'arc-coil': 'arc-chain',
});

export function resolveEquipmentVisual(source: EquipmentVisualSource): EquipmentVisualProfile | null {
  const identityShape = A1_IDENTITIES[source.equipmentId];
  if (!identityShape) return null;
  return {
    identityShape,
    branchShape: source.specialization === 'a' ? 'focus-diamond' : source.specialization === 'b' ? 'spread-fork' : 'base-node',
    colorToken: source.overclocked ? 'overclock' : source.specialization === 'a' ? 'specialization-a' : source.specialization === 'b' ? 'specialization-b' : 'neutral',
    pulseScale: source.specialization === 'a' ? 0.82 : source.specialization === 'b' ? 1.18 : 1,
    strokeScale: source.specialization === 'a' ? 1.3 : source.specialization === 'b' ? 0.85 : 1,
    overclockMarker: source.overclocked,
  };
}

export function equipmentVisualKey(source: EquipmentVisualSource): string | null {
  const profile = resolveEquipmentVisual(source);
  return profile ? `${profile.identityShape}:${profile.branchShape}:${profile.colorToken}` : null;
}
