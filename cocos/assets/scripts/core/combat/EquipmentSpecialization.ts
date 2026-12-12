import type { EquipmentId } from '../contracts/ids';
import type { CombatEquipmentInstance, CombatOptions } from '../types';

export interface EquipmentTuning {
  damageMultiplier: number;
  fireRateMultiplier: number;
  attackIntervalMultiplier: number;
  rangeMultiplier: number;
  radiusMultiplier: number;
  projectileCountBonus: number;
  projectileRadiusMultiplier: number;
  projectileSpeedMultiplier: number;
  pierceBonus: number;
  spreadMultiplier: number;
  coneMultiplier: number;
  chainJumpsBonus: number;
  chainFalloff: number | null;
  splashRadius: number;
  splashDamageMultiplier: number;
  secondaryTargetDamageMultiplier: number;
  distinctTargets: boolean;
  echoDamageMultiplier: number;
  orbitRadiusMultiplier: number;
  orbitSpeedMultiplier: number;
  orbitRepeatIntervalMultiplier: number;
  shieldDamageReduction: number;
  maxHpMultiplier: number;
  moveSpeedMultiplier: number;
  turretMaximumCount: number;
  turretLifetimeMultiplier: number;
  deployIntervalMultiplier: number;
}

export interface CombatEquipmentRuntime extends CombatEquipmentInstance {
  cooldown: number;
  sequence: number;
  orbitAngle: number;
  echoDelay: number;
}

const DEFAULT_PROGRESSION = Object.freeze({ level: 1, specialization: null, overclocked: false } as const);

export function normalizeCombatEquipmentInstances(options: CombatOptions): CombatEquipmentRuntime[] {
  const source = options.equipmentInstances?.length
    ? options.equipmentInstances
    : (options.equipment ?? ['ember-repeater', 'star-ring-blade']).map((equipmentId, index) => ({
      instanceId: index + 1,
      equipmentId,
      ...(options.equipmentProgression?.[equipmentId] ?? DEFAULT_PROGRESSION),
    }));
  const occurrences = new Map<EquipmentId, number>();
  return source.map((instance) => {
    const occurrence = occurrences.get(instance.equipmentId) ?? 0;
    occurrences.set(instance.equipmentId, occurrence + 1);
    return {
      ...instance,
      cooldown: instance.equipmentId === 'pulse-coil' ? 0.5 : instance.equipmentId === 'sentry-node' ? 0.8 : 0,
      sequence: 0,
      orbitAngle: occurrence * Math.PI * 0.5,
      echoDelay: 0,
    };
  });
}

export function resolveEquipmentTuning(instance: CombatEquipmentInstance): EquipmentTuning {
  const shieldLevelBonus = instance.equipmentId === 'crystal-shield'
    ? (instance.level >= 2 ? 0.02 : 0) + (instance.level >= 4 ? 0.02 : 0)
    : 0;
  const tuning: EquipmentTuning = {
    damageMultiplier: 1 + (instance.level - 1) * 0.1,
    fireRateMultiplier: 1 + (instance.level - 1) * 0.04,
    attackIntervalMultiplier: 1,
    rangeMultiplier: 1,
    radiusMultiplier: 1,
    projectileCountBonus: 0,
    projectileRadiusMultiplier: 1,
    projectileSpeedMultiplier: 1,
    pierceBonus: 0,
    spreadMultiplier: 1,
    coneMultiplier: 1,
    chainJumpsBonus: 0,
    chainFalloff: null,
    splashRadius: 0,
    splashDamageMultiplier: 0,
    secondaryTargetDamageMultiplier: 0,
    distinctTargets: false,
    echoDamageMultiplier: 0,
    orbitRadiusMultiplier: 1,
    orbitSpeedMultiplier: 1,
    orbitRepeatIntervalMultiplier: 1,
    shieldDamageReduction: instance.equipmentId === 'crystal-shield' ? 0.2 + shieldLevelBonus : 0,
    maxHpMultiplier: 1,
    moveSpeedMultiplier: 1,
    turretMaximumCount: 2,
    turretLifetimeMultiplier: 1,
    deployIntervalMultiplier: 1,
  };

  if (instance.equipmentId === 'ember-repeater') {
    if (instance.specialization === 'a') {
      tuning.damageMultiplier *= 1.35;
      tuning.fireRateMultiplier *= 0.82;
    } else if (instance.specialization === 'b') {
      tuning.damageMultiplier *= 0.85;
      tuning.secondaryTargetDamageMultiplier = 0.6;
      tuning.distinctTargets = true;
    }
    if (instance.overclocked) {
      tuning.damageMultiplier *= 0.88;
      tuning.fireRateMultiplier *= 1.35;
    }
  } else if (instance.equipmentId === 'twin-arc') {
    if (instance.specialization === 'a') {
      tuning.damageMultiplier *= 1.25;
      tuning.fireRateMultiplier *= 0.9;
    } else if (instance.specialization === 'b') {
      tuning.damageMultiplier *= 0.82;
      tuning.distinctTargets = true;
    }
    if (instance.overclocked) {
      tuning.projectileCountBonus = 2;
      tuning.attackIntervalMultiplier *= 1.3;
    }
  } else if (instance.equipmentId === 'star-ring-blade') {
    if (instance.specialization === 'a') {
      tuning.damageMultiplier *= 1.15;
      tuning.orbitRadiusMultiplier *= 0.74;
      tuning.orbitSpeedMultiplier *= 1.35;
    } else if (instance.specialization === 'b') {
      tuning.damageMultiplier *= 0.8;
      tuning.orbitRadiusMultiplier *= 1.32;
      tuning.projectileCountBonus = 1;
    }
    if (instance.overclocked) {
      tuning.damageMultiplier *= 1.25;
      tuning.orbitRadiusMultiplier *= 0.9;
      tuning.orbitRepeatIntervalMultiplier *= 0.78;
      tuning.orbitSpeedMultiplier *= 1.2;
    }
  } else if (instance.equipmentId === 'pulse-coil') {
    if (instance.specialization === 'a') {
      tuning.damageMultiplier *= 1.45;
      tuning.radiusMultiplier *= 0.73;
      tuning.attackIntervalMultiplier *= 1.2;
    } else if (instance.specialization === 'b') {
      tuning.damageMultiplier *= 0.78;
      tuning.radiusMultiplier *= 1.23;
    }
    if (instance.overclocked) {
      tuning.echoDamageMultiplier = 0.55;
      tuning.attackIntervalMultiplier *= 1.32;
    }
  } else if (instance.equipmentId === 'crystal-shield') {
    if (instance.specialization === 'a') {
      tuning.shieldDamageReduction += 0.1;
      tuning.moveSpeedMultiplier = 0.92;
    } else if (instance.specialization === 'b') {
      tuning.shieldDamageReduction -= 0.04;
      tuning.moveSpeedMultiplier = 1.08;
    }
    if (instance.overclocked) {
      tuning.shieldDamageReduction += 0.08;
      tuning.maxHpMultiplier = 0.88;
    }
  } else if (instance.equipmentId === 'sentry-node') {
    if (instance.specialization === 'a') {
      tuning.damageMultiplier *= 1.35;
      tuning.rangeMultiplier *= 1.35;
      tuning.turretMaximumCount = 1;
      tuning.turretLifetimeMultiplier *= 1.65;
      tuning.deployIntervalMultiplier *= 1.45;
    } else if (instance.specialization === 'b') {
      tuning.damageMultiplier *= 0.7;
      tuning.rangeMultiplier *= 0.78;
      tuning.turretMaximumCount = 3;
      tuning.turretLifetimeMultiplier *= 0.62;
      tuning.deployIntervalMultiplier *= 0.42;
    }
    if (instance.overclocked) {
      tuning.fireRateMultiplier *= 1.5;
      tuning.turretLifetimeMultiplier *= 0.7;
    }
  } else if (instance.equipmentId === 'rift-railgun') {
    if (instance.specialization === 'a') {
      tuning.damageMultiplier *= 1.4;
      tuning.rangeMultiplier *= 1.1;
      tuning.projectileRadiusMultiplier *= 0.75;
      tuning.pierceBonus += 2;
      tuning.attackIntervalMultiplier *= 1.25;
    } else if (instance.specialization === 'b') {
      tuning.damageMultiplier *= 0.8;
      tuning.projectileRadiusMultiplier *= 1.4;
      tuning.pierceBonus -= 1;
      tuning.splashRadius = 80;
      tuning.splashDamageMultiplier = 0.55;
    }
    if (instance.overclocked) {
      tuning.damageMultiplier *= 1.2;
      tuning.projectileSpeedMultiplier *= 1.25;
      tuning.attackIntervalMultiplier *= 1.4;
    }
  } else if (instance.equipmentId === 'slag-shotgun') {
    if (instance.specialization === 'a') {
      tuning.damageMultiplier *= 1.6;
      tuning.projectileCountBonus -= 2;
      tuning.spreadMultiplier *= 0.55;
      tuning.pierceBonus += 1;
      tuning.rangeMultiplier *= 1.1;
    } else if (instance.specialization === 'b') {
      tuning.damageMultiplier *= 0.65;
      tuning.projectileCountBonus += 4;
      tuning.spreadMultiplier *= 1.55;
      tuning.rangeMultiplier *= 0.82;
    }
    if (instance.overclocked) {
      tuning.damageMultiplier *= 1.25;
      tuning.projectileCountBonus += 5;
      tuning.attackIntervalMultiplier *= 1.8;
    }
  } else if (instance.equipmentId === 'forge-sprayer') {
    if (instance.specialization === 'a') {
      tuning.damageMultiplier *= 1.35;
      tuning.rangeMultiplier *= 1.45;
      tuning.coneMultiplier *= 0.55;
      tuning.attackIntervalMultiplier *= 1.12;
    } else if (instance.specialization === 'b') {
      tuning.damageMultiplier *= 0.7;
      tuning.rangeMultiplier *= 1.15;
      tuning.coneMultiplier *= 1.65;
      tuning.fireRateMultiplier *= 1.15;
    }
    if (instance.overclocked) {
      tuning.damageMultiplier *= 1.5;
      tuning.rangeMultiplier *= 1.3;
      tuning.attackIntervalMultiplier *= 1.6;
    }
  } else if (instance.equipmentId === 'arc-coil') {
    if (instance.specialization === 'a') {
      tuning.damageMultiplier *= 1.4;
      tuning.rangeMultiplier *= 0.78;
      tuning.chainJumpsBonus -= 2;
      tuning.chainFalloff = 0.9;
    } else if (instance.specialization === 'b') {
      tuning.damageMultiplier *= 0.8;
      tuning.rangeMultiplier *= 1.25;
      tuning.chainJumpsBonus += 3;
      tuning.chainFalloff = 0.58;
    }
    if (instance.overclocked) {
      tuning.damageMultiplier *= 0.85;
      tuning.fireRateMultiplier *= 1.35;
      tuning.chainJumpsBonus += 2;
    }
  } else if (instance.overclocked) {
    tuning.damageMultiplier *= 1.15;
    tuning.fireRateMultiplier *= 1.12;
  }

  return tuning;
}

export function equipmentInstancesOf(instances: readonly CombatEquipmentRuntime[], equipmentId: EquipmentId): CombatEquipmentRuntime[] {
  return instances.filter((instance) => instance.equipmentId === equipmentId);
}
