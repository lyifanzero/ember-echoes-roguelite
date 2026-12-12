import { FURNITURE, TAILWAKE_HABITAT } from '../assets/scripts/content/content-registry';
import type { HomePlacementSnapshot } from '../assets/scripts/core/contracts/snapshots';
import {
  HOME_VIEWPORT,
  HOME_WALL_ANCHOR_TOUCH_HEIGHT,
  HOME_WALL_ANCHOR_TOUCH_WIDTH,
  nearestWallAnchor,
  projectHomeFurniture,
  projectWallAnchor,
  resolveHomePlacementPointerTarget,
  type HomeViewMode,
} from '../assets/scripts/core/home/HomeSceneProjection';

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

const modes = ['side', 'top-down'] as const satisfies readonly HomeViewMode[];
for (const mode of modes) {
  const projected = TAILWAKE_HABITAT.wallAnchors.map((anchor) => projectWallAnchor(TAILWAKE_HABITAT, HOME_VIEWPORT, mode, anchor.id));
  assert(projected.every((point) => point !== null), `${mode} must project every declared wall anchor`);
  for (let index = 0; index < TAILWAKE_HABITAT.wallAnchors.length; index++) {
    const anchor = TAILWAKE_HABITAT.wallAnchors[index];
    const point = projected[index]!;
    assert(nearestWallAnchor(TAILWAKE_HABITAT, HOME_VIEWPORT, mode, point.x, point.y) === anchor.id, `${mode} anchor center must resolve to its exact ID`);
    assert(nearestWallAnchor(
      TAILWAKE_HABITAT,
      HOME_VIEWPORT,
      mode,
      point.x + HOME_WALL_ANCHOR_TOUCH_WIDTH / 2 - 0.1,
      point.y + HOME_WALL_ANCHOR_TOUCH_HEIGHT / 2 - 0.1,
    ) === anchor.id, `${mode} visible touch-rectangle corner must remain a legal drag target`);
    assert(nearestWallAnchor(
      TAILWAKE_HABITAT,
      HOME_VIEWPORT,
      mode,
      point.x + HOME_WALL_ANCHOR_TOUCH_WIDTH / 2 + 0.1,
      point.y,
    ) === null, `${mode} point outside the visible touch rectangle must not snap invisibly`);

    const placement: HomePlacementSnapshot = {
      instanceId: `frame-${mode}-${index}`,
      furnitureId: 'archive-frame',
      roomId: TAILWAKE_HABITAT.id,
      layer: 'wall',
      x: anchor.x,
      y: anchor.y,
      rotation: 0,
      anchorId: anchor.id,
      displayItemId: null,
    };
    const furniture = projectHomeFurniture(placement, TAILWAKE_HABITAT, FURNITURE, HOME_VIEWPORT, mode);
    assert(furniture?.x === point.x && furniture.y === point.y, `${mode} wall furniture, anchor marker, click target and drag resolver must share one projected center`);
  }
  for (let index = 1; index < projected.length; index++) {
    assert(Math.abs(projected[index]!.x - projected[index - 1]!.x) > HOME_WALL_ANCHOR_TOUCH_WIDTH, `${mode} adjacent wall-anchor touch rectangles must not overlap`);
  }
}

const sideCenter = projectWallAnchor(TAILWAKE_HABITAT, HOME_VIEWPORT, 'side', 'wall-center');
const topDownCenter = projectWallAnchor(TAILWAKE_HABITAT, HOME_VIEWPORT, 'top-down', 'wall-center');
assert(sideCenter && topDownCenter && sideCenter.y > topDownCenter.y, 'side and top-down wall anchors must retain their intentionally distinct visible wall heights');
assert(projectWallAnchor(TAILWAKE_HABITAT, HOME_VIEWPORT, 'side', 'missing-anchor') === null, 'unknown wall anchors must not fabricate a screen target');

for (const mode of modes) {
  const floorCenter = resolveHomePlacementPointerTarget(
    TAILWAKE_HABITAT,
    HOME_VIEWPORT,
    mode,
    'floor',
    HOME_VIEWPORT.left + HOME_VIEWPORT.width / 2,
    mode === 'side' ? HOME_VIEWPORT.bottom + 48 : HOME_VIEWPORT.bottom + HOME_VIEWPORT.height / 2,
  );
  assert(floorCenter.onSurface && floorCenter.anchorId === null && floorCenter.x >= 0 && floorCenter.y >= 0, `${mode} floor pointer must resolve to one legal grid target`);
  const outsideFloor = resolveHomePlacementPointerTarget(TAILWAKE_HABITAT, HOME_VIEWPORT, mode, 'floor', HOME_VIEWPORT.left - 200, HOME_VIEWPORT.bottom - 200);
  assert(!outsideFloor.onSurface && outsideFloor.x === -1 && outsideFloor.y === -1 && outsideFloor.anchorId === null, `${mode} floor pointer outside the placement surface must retain an explicit invalid target`);

  const wallCenter = projectWallAnchor(TAILWAKE_HABITAT, HOME_VIEWPORT, mode, TAILWAKE_HABITAT.wallAnchors[0].id);
  assert(wallCenter, `${mode} wall target fixture must project`);
  const validWall = resolveHomePlacementPointerTarget(TAILWAKE_HABITAT, HOME_VIEWPORT, mode, 'wall', wallCenter.x, wallCenter.y);
  assert(validWall.onSurface && validWall.anchorId === wallCenter.id, `${mode} wall pointer must resolve through the shared anchor projection`);
  const outsideWall = resolveHomePlacementPointerTarget(TAILWAKE_HABITAT, HOME_VIEWPORT, mode, 'wall', HOME_VIEWPORT.left - 200, HOME_VIEWPORT.bottom - 200);
  assert(!outsideWall.onSurface && outsideWall.x === 0 && outsideWall.y === 0 && outsideWall.anchorId === null, `${mode} wall pointer outside every anchor must retain an explicit invalid target`);
}

console.log('Cocos H2 wall-anchor projection test passed: rendering, click, pointer targets, rectangular drag snapping and both views share one authoritative center.');
