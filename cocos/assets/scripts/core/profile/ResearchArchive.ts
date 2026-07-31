import type { CargoId, EquipmentId, PetId } from '../contracts/ids';
import type { ResearchSave } from '../contracts/save-schema';
import type { ResearchSnapshot } from '../contracts/snapshots';

export class ResearchArchive {
  public runsCompleted = 0;
  public readonly weaponsSeen: EquipmentId[] = [];
  public readonly petsCompleted: PetId[] = [];
  public readonly discoveredCargo: CargoId[] = [];

  public constructor(save?: ResearchSave) {
    this.runsCompleted = save?.runsCompleted ?? 0;
    this.weaponsSeen.push(...(save?.weaponsSeen ?? []));
    this.petsCompleted.push(...(save?.petsCompleted ?? []));
    this.discoveredCargo.push(...(save?.discoveredCargo ?? []));
  }

  public recordRun(petId: PetId, equipment: readonly EquipmentId[], cargo: readonly CargoId[]): void {
    this.runsCompleted += 1;
    if (!this.petsCompleted.includes(petId)) this.petsCompleted.push(petId);
    for (const id of equipment) if (!this.weaponsSeen.includes(id)) this.weaponsSeen.push(id);
    for (const id of cargo) if (!this.discoveredCargo.includes(id)) this.discoveredCargo.push(id);
  }

  public snapshot(): ResearchSnapshot {
    return {
      runsCompleted: this.runsCompleted,
      weaponsSeen: [...this.weaponsSeen],
      petsCompleted: [...this.petsCompleted],
      discoveredCargo: [...this.discoveredCargo],
    };
  }

  public toSave(): ResearchSave {
    return {
      runsCompleted: this.runsCompleted,
      weaponsSeen: [...this.weaponsSeen],
      petsCompleted: [...this.petsCompleted],
      discoveredCargo: [...this.discoveredCargo],
    };
  }
}
