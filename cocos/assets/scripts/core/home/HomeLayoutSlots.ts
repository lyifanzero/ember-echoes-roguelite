import type { RoomTemplateDefinition } from '../contracts/content-schema';
import type { HomeLayoutId } from '../contracts/ids';
import type { HomePlacementSave } from '../contracts/save-schema';
import { RoomModel, type RoomPlacement } from './RoomModel';

export const HOME_LAYOUT_DEFINITIONS: readonly {
  id: HomeLayoutId;
  name: string;
  description: string;
}[] = Object.freeze([
  { id: 'habitat-life', name: '生活布局', description: '保留日常休息与宠物互动空间。' },
  { id: 'habitat-gallery', name: '陈列布局', description: '为战利品和远征记录留出展示区域。' },
]);

export interface HomeLayoutSlotInput {
  layoutId: HomeLayoutId;
  placements: readonly HomePlacementSave[];
}

export interface HomeLayoutSlotSnapshot {
  layoutId: HomeLayoutId;
  name: string;
  description: string;
  roomId: RoomTemplateDefinition['id'];
  placements: readonly RoomPlacement[];
}

export class HomeLayoutSlots {
  private readonly slots = new Map<HomeLayoutId, RoomPlacement[]>();
  private activeId: HomeLayoutId;

  public constructor(
    private readonly room: RoomTemplateDefinition,
    initial: readonly HomeLayoutSlotInput[],
    requestedActiveId: HomeLayoutId | undefined,
    defaults: Readonly<Partial<Record<HomeLayoutId, readonly RoomPlacement[]>>> = {},
  ) {
    for (const definition of HOME_LAYOUT_DEFINITIONS) {
      const saved = initial.find((slot) => slot.layoutId === definition.id)?.placements;
      this.slots.set(definition.id, this.normalize(saved ?? defaults[definition.id] ?? []));
    }
    this.activeId = HOME_LAYOUT_DEFINITIONS.some((definition) => definition.id === requestedActiveId)
      ? requestedActiveId!
      : HOME_LAYOUT_DEFINITIONS[0].id;
  }

  public get activeLayoutId(): HomeLayoutId {
    return this.activeId;
  }

  public activePlacements(): readonly RoomPlacement[] {
    return this.clone(this.slots.get(this.activeId) ?? []);
  }

  public placements(layoutId: HomeLayoutId): readonly RoomPlacement[] | null {
    const placements = this.slots.get(layoutId);
    return placements ? this.clone(placements) : null;
  }

  public saveActive(placements: readonly RoomPlacement[]): void {
    this.slots.set(this.activeId, this.normalize(placements));
  }

  public switchTo(layoutId: HomeLayoutId, currentPlacements: readonly RoomPlacement[]): readonly RoomPlacement[] | null {
    if (layoutId === this.activeId || !this.slots.has(layoutId)) return null;
    this.saveActive(currentPlacements);
    this.activeId = layoutId;
    return this.activePlacements();
  }

  public snapshot(currentPlacements?: readonly RoomPlacement[]): readonly HomeLayoutSlotSnapshot[] {
    return HOME_LAYOUT_DEFINITIONS.map((definition) => ({
      layoutId: definition.id,
      name: definition.name,
      description: definition.description,
      roomId: this.room.id,
      placements: this.clone(definition.id === this.activeId && currentPlacements
        ? this.normalize(currentPlacements)
        : this.slots.get(definition.id) ?? []),
    }));
  }

  private normalize(placements: readonly RoomPlacement[]): RoomPlacement[] {
    return new RoomModel(this.room, placements).snapshot().committedPlacements.map((placement) => ({ ...placement }));
  }

  private clone(placements: readonly RoomPlacement[]): RoomPlacement[] {
    return placements.map((placement) => ({ ...placement }));
  }
}
