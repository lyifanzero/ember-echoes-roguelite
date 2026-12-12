import { TAILWAKE_HABITAT } from '../assets/scripts/content/content-registry';
import {
  HOME_VIEWPORT,
  HOME_WALL_ANCHOR_TOUCH_HEIGHT,
  HOME_WALL_ANCHOR_TOUCH_WIDTH,
  homeFloorTouchBounds,
  projectGridCell,
  unprojectFloorCell,
  type HomeViewMode,
} from '../assets/scripts/core/home/HomeSceneProjection';
import { layoutHomeBubbles } from '../assets/scripts/presentation/home/HomeBubble';

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

for (const mode of ['side', 'top-down'] as const satisfies readonly HomeViewMode[]) {
  const bounds = homeFloorTouchBounds(HOME_VIEWPORT, mode);
  assert(bounds.width >= 44 && bounds.height >= 44, `${mode} editing must use one touch surface that meets the 44px minimum in both dimensions`);
  for (let x = 0; x < TAILWAKE_HABITAT.gridWidth; x++) {
    for (let y = 0; y < TAILWAKE_HABITAT.gridHeight; y++) {
      const projected = projectGridCell(TAILWAKE_HABITAT, HOME_VIEWPORT, mode, x, y);
      const resolved = unprojectFloorCell(TAILWAKE_HABITAT, HOME_VIEWPORT, mode, projected.x, projected.y);
      assert(resolved?.x === x && resolved.y === y, `${mode} projected cell ${x},${y} must round-trip through the same authoritative floor transform`);
      assert(Math.abs(projected.x - bounds.x) <= bounds.width / 2 && Math.abs(projected.y - bounds.y) <= bounds.height / 2, `${mode} projected cells must remain inside the continuous touch surface`);
    }
  }
}

const sideBottom = projectGridCell(TAILWAKE_HABITAT, HOME_VIEWPORT, 'side', 5, 0);
const sideTop = projectGridCell(TAILWAKE_HABITAT, HOME_VIEWPORT, 'side', 5, TAILWAKE_HABITAT.gridHeight - 1);
assert(sideTop.y - sideBottom.y > 50, 'the side-view floor must preserve enough visible depth to distinguish all six rows instead of compressing them into 34px');
assert(HOME_WALL_ANCHOR_TOUCH_WIDTH >= 44 && HOME_WALL_ANCHOR_TOUCH_HEIGHT >= 44, 'each wall anchor must meet the shared minimum touch target');

const requests = [
  { petId: 'cat-scout' as const, x: -108, y: -70 },
  { petId: 'dog-warden' as const, x: -105, y: -70 },
  { petId: 'rabbit-scavenger' as const, x: -102, y: -70 },
];
const firstLayout = layoutHomeBubbles(requests, HOME_VIEWPORT);
const secondLayout = layoutHomeBubbles(requests, HOME_VIEWPORT);
assert(JSON.stringify(firstLayout) === JSON.stringify(secondLayout), 'three-pet bubble separation must be deterministic for the same projected scene');
assert(firstLayout.length === 3 && new Set(firstLayout.map((bubble) => bubble.petId)).size === 3, 'each talking pet must retain one identity-bound bubble');
for (let index = 0; index < firstLayout.length; index++) {
  const bubble = firstLayout[index];
  assert(bubble.x - bubble.width / 2 >= HOME_VIEWPORT.left && bubble.x + bubble.width / 2 <= HOME_VIEWPORT.left + HOME_VIEWPORT.width, 'bubble layout must stay horizontally inside the room viewport');
  assert(bubble.y - bubble.height / 2 >= HOME_VIEWPORT.bottom && bubble.y + bubble.height / 2 <= HOME_VIEWPORT.bottom + HOME_VIEWPORT.height, 'bubble layout must stay vertically inside the room viewport');
  for (let otherIndex = index + 1; otherIndex < firstLayout.length; otherIndex++) {
    const other = firstLayout[otherIndex];
    const separated = Math.abs(bubble.x - other.x) >= (bubble.width + other.width) / 2
      || Math.abs(bubble.y - other.y) >= (bubble.height + other.height) / 2;
    assert(separated, 'simultaneous pet bubbles must not cover one another');
  }
}

console.log('Cocos H2 interaction readability test passed: continuous 44px floor input, six-row side depth, wall targets and three-pet bubble separation are deterministic.');
