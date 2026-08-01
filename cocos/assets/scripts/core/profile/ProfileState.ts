import { HomeModel } from '../home/HomeModel';
import { AchievementTracker } from './AchievementTracker';
import { ResearchArchive } from './ResearchArchive';
import type { AchievementId, CargoId, DifficultyId, EquipmentId, FurnitureId, HomeSlotId, PetId } from '../contracts/ids';
import type { ProfileSave } from '../contracts/save-schema';
import type { ProfileSnapshot } from '../contracts/snapshots';

export class ProfileState {
  public cargoStored = 0;
  public readonly home: HomeModel;
  public readonly unlockedPets: PetId[];
  public readonly unlockedEquipment: EquipmentId[];
  public readonly achievements: AchievementId[];
  public readonly difficultyCompletions: DifficultyId[];
  public readonly ownedFurniture: FurnitureId[];
  public readonly achievementTracker: AchievementTracker;
  public readonly research: ResearchArchive;
  private readonly cargoInventory: Array<{ id: CargoId; quantity: number }>;

  public constructor(save?: ProfileSave) {
    this.home = new HomeModel();
    this.achievementTracker = new AchievementTracker(save?.achievements ?? []);
    this.research = new ResearchArchive(save?.research);
    this.cargoInventory = save?.cargoInventory?.map((item) => ({ ...item })) ?? [];
    this.ownedFurniture = save?.ownedFurniture ? [...save.ownedFurniture] : [];
    this.unlockedPets = save?.unlockedPets ? [...save.unlockedPets] : ['cat-scout', 'dog-warden', 'rabbit-scavenger'];
    this.unlockedEquipment = save?.unlockedEquipment
      ? [...save.unlockedEquipment]
      : ['ember-repeater', 'star-ring-blade', 'twin-arc', 'pulse-coil', 'crystal-shield', 'sentry-node'];
    this.achievements = this.achievementTracker.snapshot().slice() as AchievementId[];
    this.difficultyCompletions = save?.difficultyCompletions ? [...save.difficultyCompletions] : [];
    this.cargoStored = Math.max(0, save?.cargoStored ?? 0);
    for (const placement of save?.placedFurniture ?? []) {
      if (!this.ownedFurniture.includes(placement.furnitureId)) this.ownedFurniture.push(placement.furnitureId);
      this.home.place(placement.furnitureId, placement.slotId);
    }
  }

  public get placedFurniture(): readonly { slotId: HomeSlotId; furnitureId: FurnitureId }[] {
    return this.home.placements;
  }

  public get storedCargo(): readonly { id: CargoId; quantity: number }[] {
    return this.cargoInventory.map((item) => ({ ...item }));
  }

  public depositCargo(amount: number): void {
    if (amount > 0) this.cargoStored += amount;
  }

  public depositItems(items: readonly { id: CargoId; quantity: number }[]): void {
    for (const item of items) {
      const existing = this.cargoInventory.find((stored) => stored.id === item.id);
      if (existing) existing.quantity += item.quantity;
      else this.cargoInventory.push({ ...item });
    }
  }

  public placeFurniture(furnitureId: FurnitureId, slotId: HomeSlotId): boolean {
    if (!this.ownedFurniture.includes(furnitureId)) return false;
    return this.home.place(furnitureId, slotId);
  }

  public unlockFurniture(furnitureId: FurnitureId): boolean {
    if (this.ownedFurniture.includes(furnitureId)) return false;
    this.ownedFurniture.push(furnitureId);
    return true;
  }

  public removeFurniture(slotId: HomeSlotId): boolean {
    return this.home.remove(slotId);
  }

  public unlockPet(id: PetId): boolean {
    if (this.unlockedPets.includes(id)) return false;
    this.unlockedPets.push(id);
    return true;
  }

  public unlockEquipment(id: EquipmentId): boolean {
    if (this.unlockedEquipment.includes(id)) return false;
    this.unlockedEquipment.push(id);
    return true;
  }

  public recordAchievement(id: AchievementId): boolean {
    if (this.achievements.includes(id)) return false;
    this.achievementTracker.record(id);
    this.achievements.push(id);
    return true;
  }

  public recordDifficulty(id: DifficultyId): boolean {
    if (this.difficultyCompletions.includes(id)) return false;
    this.difficultyCompletions.push(id);
    return true;
  }

  public snapshot(): ProfileSnapshot {
    return {
      cargoStored: this.cargoStored,
      placedFurniture: this.home.snapshot(),
      ownedFurniture: [...this.ownedFurniture],
      cargoInventory: this.storedCargo,
      unlockedPets: [...this.unlockedPets],
      unlockedEquipment: [...this.unlockedEquipment],
      achievements: [...this.achievements],
      difficultyCompletions: [...this.difficultyCompletions],
      research: this.research.snapshot(),
    };
  }

  public toSave(): ProfileSave {
    return {
      cargoStored: this.cargoStored,
      placedFurniture: this.home.snapshot().map((placement) => ({ ...placement })),
      ownedFurniture: [...this.ownedFurniture],
      cargoInventory: this.storedCargo.map((item) => ({ ...item })),
      unlockedPets: [...this.unlockedPets],
      unlockedEquipment: [...this.unlockedEquipment],
      achievements: [...this.achievements],
      difficultyCompletions: [...this.difficultyCompletions],
      research: this.research.toSave(),
    };
  }
}
