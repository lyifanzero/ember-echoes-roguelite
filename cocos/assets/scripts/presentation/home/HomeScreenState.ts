import type { GameEvent } from '../../core/contracts/events';
import type { FurnitureInstanceId, HomeRoomStyleId, TrophyId } from '../../core/contracts/ids';
import type { HomeRuntimeSnapshot } from '../../core/contracts/snapshots';
import type { HomeViewMode } from '../../core/home/HomeSceneProjection';

export class HomeScreenState {
  public viewMode: HomeViewMode = 'side';
  public selectedInstanceId: FurnitureInstanceId | null = null;
  public selectedTrophyId: TrophyId | null = null;
  public selectedDisplaySlotIndex: number | null = null;
  public panelMode: 'life' | 'workshop' | 'styles' | 'collection' = 'life';
  public workshopPage = 0;
  public editInventoryPage = 0;
  public collectionPage = 0;
  public recentCraftedInstanceId: FurnitureInstanceId | null = null;
  private trophySelectionExplicit = false;

  public get explicitlySelectedTrophyId(): TrophyId | null {
    return this.trophySelectionExplicit ? this.selectedTrophyId : null;
  }

  public observeGameEvent(event: GameEvent, home: HomeRuntimeSnapshot): void {
    if (event.type === 'home.furniture-crafted') {
      this.recentCraftedInstanceId = event.instanceId;
      return;
    }
    if (event.type !== 'home.pet-directed' || !this.recentCraftedInstanceId) return;
    const interaction = home.interactions.find((candidate) => candidate.pointId === event.pointId);
    if (interaction?.furnitureInstanceId === this.recentCraftedInstanceId) this.recentCraftedInstanceId = null;
  }

  public toggleView(): void {
    this.viewMode = this.viewMode === 'side' ? 'top-down' : 'side';
  }

  public select(instanceId: FurnitureInstanceId | null): void {
    this.selectedInstanceId = this.selectedInstanceId === instanceId ? null : instanceId;
    this.selectedDisplaySlotIndex = null;
  }

  public setSelection(instanceId: FurnitureInstanceId): void {
    if (this.selectedInstanceId !== instanceId) this.selectedDisplaySlotIndex = null;
    this.selectedInstanceId = instanceId;
  }

  public setDisplaySlotSelection(instanceId: FurnitureInstanceId, slotIndex: number): void {
    this.selectedInstanceId = instanceId;
    this.selectedDisplaySlotIndex = Math.max(0, Math.floor(slotIndex));
  }

  public resolveDisplaySlotSelection(slotCount: number, defaultIndex = 0): number | null {
    const count = Math.max(0, Math.floor(slotCount));
    if (count === 0) {
      this.selectedDisplaySlotIndex = null;
      return null;
    }
    if (this.selectedDisplaySlotIndex !== null && this.selectedDisplaySlotIndex >= 0 && this.selectedDisplaySlotIndex < count) {
      return this.selectedDisplaySlotIndex;
    }
    this.selectedDisplaySlotIndex = Math.max(0, Math.min(count - 1, Math.floor(defaultIndex)));
    return this.selectedDisplaySlotIndex;
  }

  public selectNextDisplaySlot(slotCount: number): number | null {
    const current = this.resolveDisplaySlotSelection(slotCount);
    if (current === null) return null;
    this.selectedDisplaySlotIndex = (current + 1) % Math.max(1, Math.floor(slotCount));
    return this.selectedDisplaySlotIndex;
  }

  public resetSelection(): void {
    this.selectedInstanceId = null;
    this.selectedDisplaySlotIndex = null;
  }

  public resetForLayoutSwitch(): void {
    this.resetSelection();
    this.clearTrophySelection();
  }

  public resetForExit(): void {
    this.panelMode = 'life';
    this.workshopPage = 0;
    this.editInventoryPage = 0;
    this.collectionPage = 0;
    this.resetSelection();
    this.clearTrophySelection();
    this.recentCraftedInstanceId = null;
  }

  public resetEditInventory(): void {
    this.editInventoryPage = 0;
    this.resetSelection();
  }

  public openEditAt(instanceIds: readonly FurnitureInstanceId[], instanceId: FurnitureInstanceId, pageSize = 4): void {
    const safePageSize = Math.max(1, Math.floor(pageSize));
    const itemIndex = Math.max(0, instanceIds.indexOf(instanceId));
    this.panelMode = 'life';
    this.editInventoryPage = Math.floor(itemIndex / safePageSize);
    this.selectedInstanceId = instanceId;
    this.selectedDisplaySlotIndex = null;
    this.clearTrophySelection();
  }

  public resolveEditInventoryPage(instanceIds: readonly FurnitureInstanceId[], pageSize = 4): { page: number; pageCount: number; instanceIds: readonly FurnitureInstanceId[] } {
    const safePageSize = Math.max(1, Math.floor(pageSize));
    const pageCount = Math.max(1, Math.ceil(instanceIds.length / safePageSize));
    this.editInventoryPage = Math.max(0, Math.min(this.editInventoryPage, pageCount - 1));
    const start = this.editInventoryPage * safePageSize;
    return {
      page: this.editInventoryPage,
      pageCount,
      instanceIds: instanceIds.slice(start, start + safePageSize),
    };
  }

  public nextEditInventoryPage(pageCount: number): void {
    this.editInventoryPage = pageCount <= 1 ? 0 : (this.editInventoryPage + 1) % pageCount;
    this.resetSelection();
  }

  public resolveTrophySelection(availableIds: readonly TrophyId[]): TrophyId | null {
    if (availableIds.length === 0) {
      this.selectedTrophyId = null;
      this.trophySelectionExplicit = false;
      return null;
    }
    if (this.selectedTrophyId && availableIds.includes(this.selectedTrophyId)) return this.selectedTrophyId;
    this.selectedTrophyId = availableIds[0];
    this.trophySelectionExplicit = false;
    return this.selectedTrophyId;
  }

  public selectNextTrophy(availableIds: readonly TrophyId[]): TrophyId | null {
    const current = this.resolveTrophySelection(availableIds);
    if (!current) return null;
    const index = availableIds.indexOf(current);
    this.selectedTrophyId = availableIds[(index + 1) % availableIds.length];
    this.trophySelectionExplicit = true;
    return this.selectedTrophyId;
  }

  public setTrophySelection(trophyId: TrophyId): void {
    this.selectedTrophyId = trophyId;
    this.trophySelectionExplicit = true;
  }

  public clearTrophySelection(): void {
    this.selectedTrophyId = null;
    this.trophySelectionExplicit = false;
  }

  public openWorkshop(): void {
    this.panelMode = 'workshop';
    this.workshopPage = 0;
    this.resetSelection();
    this.clearTrophySelection();
  }

  public openWorkshopAt(itemIndex: number, pageSize = 3): void {
    this.openWorkshop();
    this.workshopPage = Math.max(0, Math.floor(itemIndex / Math.max(1, Math.floor(pageSize))));
  }

  public closeWorkshop(): void {
    this.panelMode = 'life';
  }

  public openRoomStyles(): void {
    this.panelMode = 'styles';
    this.resetSelection();
    this.clearTrophySelection();
  }

  public closeRoomStyles(): void {
    this.panelMode = 'life';
  }

  public openCollection(): void {
    this.panelMode = 'collection';
    this.collectionPage = 0;
  }

  public openCollectionAt(itemIndex: number, pageSize = 3): void {
    this.openCollection();
    this.collectionPage = Math.max(0, Math.floor(itemIndex / Math.max(1, Math.floor(pageSize))));
  }

  public closeCollection(): void {
    this.panelMode = 'life';
  }

  public resolveCollectionPage<T>(items: readonly T[], pageSize = 3): { page: number; pageCount: number; items: readonly T[] } {
    const safePageSize = Math.max(1, Math.floor(pageSize));
    const pageCount = Math.max(1, Math.ceil(items.length / safePageSize));
    this.collectionPage = Math.max(0, Math.min(this.collectionPage, pageCount - 1));
    const start = this.collectionPage * safePageSize;
    return { page: this.collectionPage, pageCount, items: items.slice(start, start + safePageSize) };
  }

  public nextCollectionPage(pageCount: number): void {
    this.collectionPage = pageCount <= 1 ? 0 : (this.collectionPage + 1) % pageCount;
  }

  public nextWorkshopPage(pageCount: number): void {
    this.workshopPage = pageCount <= 1 ? 0 : (this.workshopPage + 1) % pageCount;
  }
}

export interface HomeRoomStyleCard {
  id: HomeRoomStyleId;
  name: string;
  detail: string;
  state: 'selected' | 'available' | 'locked';
  enabled: boolean;
}

export function buildHomeRoomStyleCards(
  styles: HomeRuntimeSnapshot['roomStyles'],
  activeId: HomeRoomStyleId,
): readonly HomeRoomStyleCard[] {
  return styles.map((style) => {
    const state: HomeRoomStyleCard['state'] = style.id === activeId
      ? 'selected'
      : style.unlocked ? 'available' : 'locked';
    return {
      id: style.id,
      name: style.name,
      detail: state === 'selected' ? '当前使用' : state === 'available' ? '点击启用' : style.unlockHint,
      state,
      enabled: state === 'available',
    };
  });
}
