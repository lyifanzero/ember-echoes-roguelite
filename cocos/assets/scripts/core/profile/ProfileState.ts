import { HomeModel } from '../home/HomeModel';
import { FurnitureInventory } from '../home/FurnitureInventory';
import { RoomModel } from '../home/RoomModel';
import { TrophyCollection, type TrophyRecord } from '../home/TrophyCollection';
import { HomeLayoutSlots } from '../home/HomeLayoutSlots';
import type { RoomPlacement } from '../home/RoomModel';
import { FURNITURE_RECIPES, HOME_ROOM_STYLES, TAILWAKE_HABITAT } from '../../content/content-registry';
import { AchievementTracker } from './AchievementTracker';
import { ResearchArchive } from './ResearchArchive';
import type { AchievementId, CargoId, DifficultyId, EquipmentId, FurnitureId, HomeLayoutId, HomeRoomStyleId, HomeSlotId, PetId } from '../contracts/ids';
import type { ProfileSave } from '../contracts/save-schema';
import type { HomeProfileSnapshot, ProfileSnapshot } from '../contracts/snapshots';
import { deriveSeed } from '../math';
import { buildHomeRoomStyleOptions, isHomeRoomStyleUnlocked, resolveHomeRoomStyleId } from '../home/HomeRoomStyle';

const STARTER_HOME_FURNITURE: readonly FurnitureId[] = ['crew-bench', 'star-map-table'];

export class ProfileState {
  public cargoStored = 0;
  public runsStarted = 0;
  public readonly home: HomeModel;
  public readonly homeInventory: FurnitureInventory;
  public homeRoom: RoomModel;
  public readonly homeLayouts: HomeLayoutSlots;
  public readonly trophyCollection: TrophyCollection;
  public homeRoomStyleId: HomeRoomStyleId;
  public readonly unlockedPets: PetId[];
  public homeResidentPetId: PetId;
  public readonly unlockedEquipment: EquipmentId[];
  public readonly achievements: AchievementId[];
  public readonly difficultyCompletions: DifficultyId[];
  public readonly ownedFurniture: FurnitureId[];
  public trackedFurnitureRecipeId: FurnitureId | null;
  public readonly achievementTracker: AchievementTracker;
  public readonly research: ResearchArchive;
  private readonly cargoInventory: Array<{ id: CargoId; quantity: number }>;

  public constructor(save?: ProfileSave) {
    this.home = new HomeModel();
    this.achievementTracker = new AchievementTracker(save?.achievements ?? []);
    this.research = new ResearchArchive(save?.research);
    this.cargoInventory = save?.cargoInventory?.map((item) => ({ ...item })) ?? [];
    this.ownedFurniture = save?.ownedFurniture ? [...save.ownedFurniture] : [];
    this.trackedFurnitureRecipeId = FURNITURE_RECIPES.some((recipe) => recipe.furnitureId === save?.trackedFurnitureRecipeId)
      ? save?.trackedFurnitureRecipeId ?? null
      : null;
    for (const furnitureId of STARTER_HOME_FURNITURE) {
      if (!this.ownedFurniture.includes(furnitureId)) this.ownedFurniture.push(furnitureId);
    }
    this.homeInventory = new FurnitureInventory(save?.home?.furnitureInstances ?? []);
    for (const furnitureId of this.ownedFurniture) {
      if (!this.homeInventory.snapshot().some((item) => item.furnitureId === furnitureId)) this.homeInventory.unlock(furnitureId);
    }
    const savedRoom = save?.home?.rooms.find((room) => room.roomId === TAILWAKE_HABITAT.id);
    const savedLayoutSlots = (save?.home?.layoutSlots ?? [])
      .filter((slot) => slot.roomId === TAILWAKE_HABITAT.id)
      .map((slot) => ({ layoutId: slot.layoutId, placements: this.ownedHomePlacements(slot.placements) }));
    this.homeLayouts = new HomeLayoutSlots(
      TAILWAKE_HABITAT,
      savedLayoutSlots,
      save?.home?.activeLayoutId,
      {
        'habitat-life': this.ownedHomePlacements(savedRoom?.placements ?? []),
        'habitat-gallery': this.defaultGalleryPlacements(),
      },
    );
    this.homeRoom = new RoomModel(TAILWAKE_HABITAT, this.homeLayouts.activePlacements());
    this.syncHomeInventoryAssignments(this.homeRoom.snapshot().committedPlacements);
    this.trophyCollection = new TrophyCollection(save?.home?.trophyRecords ?? [], save?.home?.trophyDisplays ?? []);
    this.homeRoomStyleId = resolveHomeRoomStyleId(save?.home?.activeRoomStyleId, HOME_ROOM_STYLES, this.trophyCollection.snapshot().records);
    this.unlockedPets = save?.unlockedPets ? [...save.unlockedPets] : ['cat-scout', 'dog-warden', 'rabbit-scavenger'];
    this.homeResidentPetId = save?.homeResidentPetId && this.unlockedPets.includes(save.homeResidentPetId)
      ? save.homeResidentPetId
      : this.unlockedPets[0] ?? 'cat-scout';
    this.unlockedEquipment = save?.unlockedEquipment
      ? [...save.unlockedEquipment]
      : ['ember-repeater', 'star-ring-blade', 'twin-arc', 'pulse-coil', 'crystal-shield', 'sentry-node'];
    this.achievements = this.achievementTracker.snapshot().slice() as AchievementId[];
    this.difficultyCompletions = save?.difficultyCompletions ? [...save.difficultyCompletions] : [];
    this.cargoStored = Math.max(0, save?.cargoStored ?? 0);
    this.runsStarted = Math.max(0, Math.floor(save?.runsStarted ?? 0));
    for (const placement of save?.placedFurniture ?? []) {
      if (!this.ownedFurniture.includes(placement.furnitureId)) this.ownedFurniture.push(placement.furnitureId);
      if (!this.homeInventory.snapshot().some((item) => item.furnitureId === placement.furnitureId)) this.homeInventory.unlock(placement.furnitureId);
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

  public allocateRunSeed(): number {
    this.runsStarted += 1;
    return deriveSeed(0x454d4245, this.runsStarted, 'run');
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
    this.homeInventory.unlock(furnitureId);
    return true;
  }

  public craftFurniture(furnitureId: FurnitureId): ReturnType<FurnitureInventory['unlock']> {
    const recipe = FURNITURE_RECIPES.find((item) => item.furnitureId === furnitureId);
    if (!recipe) return null;
    for (const cost of recipe.costs) {
      const stored = this.cargoInventory.find((item) => item.id === cost.cargoId);
      if (!stored || stored.quantity < cost.quantity) return null;
    }
    const instanceId = this.homeInventory.unlock(furnitureId);
    if (!instanceId) return null;
    for (const cost of recipe.costs) {
      const stored = this.cargoInventory.find((item) => item.id === cost.cargoId)!;
      stored.quantity -= cost.quantity;
    }
    for (let index = this.cargoInventory.length - 1; index >= 0; index--) {
      if (this.cargoInventory[index].quantity <= 0) this.cargoInventory.splice(index, 1);
    }
    this.cargoStored = Math.max(0, this.cargoStored - recipe.costs.reduce((sum, cost) => sum + cost.quantity, 0));
    if (!this.ownedFurniture.includes(furnitureId)) this.ownedFurniture.push(furnitureId);
    if (this.trackedFurnitureRecipeId === furnitureId) this.trackedFurnitureRecipeId = null;
    return instanceId;
  }

  public trackFurnitureRecipe(furnitureId: FurnitureId | null): boolean {
    if (furnitureId !== null && !FURNITURE_RECIPES.some((recipe) => recipe.furnitureId === furnitureId)) return false;
    if (this.trackedFurnitureRecipeId === furnitureId) return false;
    this.trackedFurnitureRecipeId = furnitureId;
    return true;
  }

  public unlockTrophy(record: TrophyRecord): boolean {
    return this.trophyCollection.unlock(record);
  }

  public removeFurniture(slotId: HomeSlotId): boolean {
    return this.home.remove(slotId);
  }

  public unlockPet(id: PetId): boolean {
    if (this.unlockedPets.includes(id)) return false;
    this.unlockedPets.push(id);
    return true;
  }

  public setHomeResidentPet(id: PetId): boolean {
    if (!this.unlockedPets.includes(id) || this.homeResidentPetId === id) return false;
    this.homeResidentPetId = id;
    return true;
  }

  public saveActiveHomeLayout(): void {
    this.homeLayouts.saveActive(this.homeRoom.snapshot().committedPlacements);
  }

  public switchHomeLayout(layoutId: HomeLayoutId): boolean {
    if (this.homeRoom.editing) return false;
    const target = this.homeLayouts.placements(layoutId);
    if (!target || target.length !== this.ownedHomePlacements(target).length) return false;
    const next = this.homeLayouts.switchTo(layoutId, this.homeRoom.snapshot().committedPlacements);
    if (!next) return false;
    this.syncHomeInventoryAssignments(next);
    this.homeRoom = new RoomModel(TAILWAKE_HABITAT, next);
    return true;
  }

  public selectHomeRoomStyle(styleId: HomeRoomStyleId): boolean {
    const style = HOME_ROOM_STYLES.find((candidate) => candidate.id === styleId);
    if (!style || !isHomeRoomStyleUnlocked(style, this.trophyCollection.snapshot().records) || this.homeRoomStyleId === styleId) return false;
    this.homeRoomStyleId = styleId;
    return true;
  }

  public homeRoomStyleOptions(): ReturnType<typeof buildHomeRoomStyleOptions> {
    return buildHomeRoomStyleOptions(HOME_ROOM_STYLES, this.trophyCollection.snapshot().records);
  }

  public homeLayoutSnapshot(): HomeProfileSnapshot['layoutSlots'] {
    return this.homeLayouts.snapshot(this.homeRoom.snapshot().committedPlacements);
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
      runsStarted: this.runsStarted,
      placedFurniture: this.home.snapshot(),
      ownedFurniture: [...this.ownedFurniture],
      trackedFurnitureRecipeId: this.trackedFurnitureRecipeId,
      cargoInventory: this.storedCargo,
      unlockedPets: [...this.unlockedPets],
      homeResidentPetId: this.homeResidentPetId,
      unlockedEquipment: [...this.unlockedEquipment],
      achievements: [...this.achievements],
      difficultyCompletions: [...this.difficultyCompletions],
      research: this.research.snapshot(),
      home: this.homeProfileSnapshot(),
    };
  }

  public toSave(): ProfileSave {
    return {
      cargoStored: this.cargoStored,
      runsStarted: this.runsStarted,
      placedFurniture: this.home.snapshot().map((placement) => ({ ...placement })),
      ownedFurniture: [...this.ownedFurniture],
      trackedFurnitureRecipeId: this.trackedFurnitureRecipeId,
      cargoInventory: this.storedCargo.map((item) => ({ ...item })),
      unlockedPets: [...this.unlockedPets],
      homeResidentPetId: this.homeResidentPetId,
      unlockedEquipment: [...this.unlockedEquipment],
      achievements: [...this.achievements],
      difficultyCompletions: [...this.difficultyCompletions],
      research: this.research.toSave(),
      home: {
        furnitureInstances: this.homeInventory.snapshot().map((item) => ({ ...item })),
        rooms: [{ roomId: this.homeRoom.template.id, placements: this.homeRoom.snapshot().committedPlacements.map((placement) => ({ ...placement })) }],
        activeLayoutId: this.homeLayouts.activeLayoutId,
        activeRoomStyleId: this.homeRoomStyleId,
        layoutSlots: this.homeLayoutSnapshot().map((slot) => ({
          layoutId: slot.layoutId,
          roomId: slot.roomId,
          placements: slot.placements.map((placement) => ({ ...placement })),
        })),
        trophyRecords: this.trophyCollection.snapshot().records.map((record) => ({ ...record })),
        trophyDisplays: this.trophyCollection.snapshot().displays.map((display) => ({ ...display })),
      },
    };
  }

  private homeProfileSnapshot(): HomeProfileSnapshot {
    const trophies = this.trophyCollection.snapshot();
    return {
      furnitureInstances: this.homeInventory.snapshot(),
      rooms: [{ roomId: this.homeRoom.template.id, placements: this.homeRoom.snapshot().committedPlacements }],
      activeLayoutId: this.homeLayouts.activeLayoutId,
      activeRoomStyleId: this.homeRoomStyleId,
      layoutSlots: this.homeLayoutSnapshot(),
      trophyRecords: trophies.records,
      trophyDisplays: trophies.displays,
    };
  }

  private ownedHomePlacements(placements: readonly RoomPlacement[]): RoomPlacement[] {
    const inventory = this.homeInventory.snapshot();
    return placements
      .filter((placement) => {
        const item = inventory.find((candidate) => candidate.instanceId === placement.instanceId);
        return item?.furnitureId === placement.furnitureId
          && (item.assignedRoomId === null || item.assignedRoomId === TAILWAKE_HABITAT.id);
      })
      .map((placement) => ({ ...placement }));
  }

  private defaultGalleryPlacements(): RoomPlacement[] {
    const inventory = this.homeInventory.snapshot();
    const bench = inventory.find((item) => item.furnitureId === 'crew-bench');
    const starMap = inventory.find((item) => item.furnitureId === 'star-map-table');
    const placements: RoomPlacement[] = [];
    if (bench) {
      placements.push({
        instanceId: bench.instanceId,
        furnitureId: bench.furnitureId,
        roomId: TAILWAKE_HABITAT.id,
        layer: 'floor',
        x: 8,
        y: 1,
        rotation: 0,
        anchorId: null,
        displayItemId: null,
      });
    }
    if (starMap) {
      placements.push({
        instanceId: starMap.instanceId,
        furnitureId: starMap.furnitureId,
        roomId: TAILWAKE_HABITAT.id,
        layer: 'floor',
        x: 2,
        y: 1,
        rotation: 0,
        anchorId: null,
        displayItemId: null,
      });
    }
    return placements;
  }

  private syncHomeInventoryAssignments(placements: readonly RoomPlacement[]): void {
    const activeIds = new Set(placements.map((placement) => placement.instanceId));
    for (const item of this.homeInventory.snapshot()) {
      if (item.assignedRoomId === TAILWAKE_HABITAT.id && !activeIds.has(item.instanceId)) this.homeInventory.release(item.instanceId);
    }
    for (const instanceId of activeIds) {
      const item = this.homeInventory.snapshot().find((candidate) => candidate.instanceId === instanceId);
      if (item?.assignedRoomId === null) this.homeInventory.assign(instanceId, TAILWAKE_HABITAT.id);
    }
  }
}
