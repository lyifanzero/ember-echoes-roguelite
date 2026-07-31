import type { AchievementId, DifficultyId, EquipmentId, PetId } from '../contracts/ids';

export interface AchievementContext {
  petId: PetId;
  victory: boolean;
  damageTaken: number;
  weapons: readonly EquipmentId[];
  weaponKinds: readonly string[];
  eliteKilledAtLowHealth: boolean;
  difficulty: DifficultyId;
}

export class AchievementTracker {
  private readonly earned = new Set<AchievementId>();

  public constructor(initial: readonly AchievementId[] = []) {
    initial.forEach((id) => this.earned.add(id));
  }

  public evaluate(context: AchievementContext): AchievementId[] {
    const candidates: AchievementId[] = [];
    if (context.victory) candidates.push('pet-victory');
    if (context.damageTaken <= 0 && context.victory) candidates.push('no-damage');
    if (context.weapons.filter((id) => id !== 'crystal-shield').length <= 1 && context.victory) candidates.push('single-weapon');
    if (context.eliteKilledAtLowHealth) candidates.push('elite-low-health');
    if (new Set(context.weaponKinds).size >= 4 && context.victory) candidates.push('four-weapon-types');
    if (context.difficulty === 'brutal' && context.victory) candidates.push('brutal-clear');
    if (context.difficulty === 'nightmare' && context.victory) candidates.push('nightmare-clear');
    return candidates.filter((id) => {
      if (this.earned.has(id)) return false;
      this.earned.add(id);
      return true;
    });
  }

  public recordExtraction(): boolean {
    return this.record('first-extraction');
  }

  public record(id: AchievementId): boolean {
    if (this.earned.has(id)) return false;
    this.earned.add(id);
    return true;
  }

  public has(id: AchievementId): boolean {
    return this.earned.has(id);
  }

  public snapshot(): readonly AchievementId[] {
    return [...this.earned];
  }
}
