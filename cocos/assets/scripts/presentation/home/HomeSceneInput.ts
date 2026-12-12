import { FURNITURE, TAILWAKE_HABITAT } from '../../content/content-registry';
import type { GameCommand } from '../../core/contracts/commands';
import type { FurnitureInstanceId } from '../../core/contracts/ids';
import type { HomeRuntimeSnapshot } from '../../core/contracts/snapshots';
import { buildHomeSceneHitRegions, type HomeSceneHitRegion } from '../../core/home/HomeSceneInteraction';
import { HOME_VIEWPORT, type HomeViewMode } from '../../core/home/HomeSceneProjection';

export interface HomeSceneButton {
  x: number;
  y: number;
  width: number;
  height: number;
  enabled: boolean;
  action(): void;
}

export interface HomeSceneInputActions {
  selectFurniture(instanceId: FurnitureInstanceId): void;
  dispatch(command: GameCommand): void;
  syncScreen(): void;
}

export function buildHomeSceneButtons(
  home: HomeRuntimeSnapshot,
  panelMode: 'life' | 'workshop' | 'styles' | 'collection',
  viewMode: HomeViewMode,
  actions: HomeSceneInputActions,
): readonly HomeSceneButton[] {
  if (home.mode !== 'browse' || panelMode !== 'life') return [];
  const hits = buildHomeSceneHitRegions(home, TAILWAKE_HABITAT, FURNITURE, HOME_VIEWPORT, viewMode);
  return hits.map((hit) => ({
    x: hit.x,
    y: hit.y,
    width: hit.width,
    height: hit.height,
    enabled: true,
    action: () => activateHomeSceneHit(hit, actions),
  }));
}

function activateHomeSceneHit(hit: HomeSceneHitRegion, actions: HomeSceneInputActions): void {
  if (hit.kind === 'pet') {
    actions.dispatch({ type: 'home.pet-select', petId: hit.petId });
    if (hit.canReact) actions.dispatch({ type: 'home.pet-react', petId: hit.petId });
  } else {
    actions.selectFurniture(hit.furnitureInstanceId);
    if (hit.canDirect && hit.pointId) actions.dispatch({ type: 'home.pet-use', pointId: hit.pointId });
  }
  actions.syncScreen();
}
