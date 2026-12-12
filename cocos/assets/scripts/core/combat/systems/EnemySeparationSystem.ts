import type { EnemySnapshot } from '../../contracts/snapshots';

export const ENEMY_STACK_VISIBILITY_RATIO = 0.9;
export const ENEMY_STACK_PIP_LIMIT = 4;

type EnemyStackFact = Readonly<Pick<EnemySnapshot, 'id' | 'kind' | 'phase' | 'x' | 'y' | 'radius' | 'telegraphRemaining'>>;

export interface EnemyStackPresentation {
  anchorEnemyId: number;
  x: number;
  y: number;
  radius: number;
  count: number;
  visiblePips: number;
  overflow: boolean;
}

function isOrdinaryFreeRoaming(enemy: EnemyStackFact): boolean {
  if (enemy.kind === 'elite' || enemy.kind === 'boss' || enemy.telegraphRemaining > 0) return false;
  return enemy.phase === 'approach' || enemy.phase === 'ranged' || enemy.phase === 'support';
}

function isVisuallyHidden(left: EnemyStackFact, right: EnemyStackFact): boolean {
  const dx = right.x - left.x;
  const dy = right.y - left.y;
  const threshold = Math.min(left.radius, right.radius) * ENEMY_STACK_VISIBILITY_RATIO;
  return dx * dx + dy * dy <= threshold * threshold;
}

/** Finds visually collapsed ordinary enemies without changing gameplay coordinates or ordering. */
export function resolveEnemyStackPresentations(enemies: readonly EnemyStackFact[]): readonly EnemyStackPresentation[] {
  const candidates = enemies.filter(isOrdinaryFreeRoaming);
  const parent = candidates.map((_, index) => index);
  const find = (index: number): number => {
    let root = index;
    while (parent[root] !== root) root = parent[root];
    while (parent[index] !== index) {
      const next = parent[index];
      parent[index] = root;
      index = next;
    }
    return root;
  };
  const unite = (left: number, right: number): void => {
    const leftRoot = find(left);
    const rightRoot = find(right);
    if (leftRoot === rightRoot) return;
    if (leftRoot < rightRoot) parent[rightRoot] = leftRoot;
    else parent[leftRoot] = rightRoot;
  };
  for (let left = 0; left < candidates.length; left++) {
    for (let right = left + 1; right < candidates.length; right++) {
      if (isVisuallyHidden(candidates[left], candidates[right])) unite(left, right);
    }
  }
  const groups = new Map<number, EnemyStackFact[]>();
  for (let index = 0; index < candidates.length; index++) {
    const root = find(index);
    const group = groups.get(root) ?? [];
    group.push(candidates[index]);
    groups.set(root, group);
  }
  const presentations: EnemyStackPresentation[] = [];
  for (const group of groups.values()) {
    if (group.length < 2) continue;
    const ordered = [...group].sort((left, right) => right.radius - left.radius || left.id - right.id);
    const anchor = ordered[0];
    const hiddenCount = group.length - 1;
    presentations.push({
      anchorEnemyId: anchor.id,
      x: anchor.x,
      y: anchor.y,
      radius: Math.max(...group.map((enemy) => enemy.radius)),
      count: group.length,
      visiblePips: Math.min(hiddenCount, ENEMY_STACK_PIP_LIMIT),
      overflow: hiddenCount > ENEMY_STACK_PIP_LIMIT,
    });
  }
  return presentations.sort((left, right) => right.count - left.count || left.anchorEnemyId - right.anchorEnemyId);
}
