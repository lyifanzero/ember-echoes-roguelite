import type { HomeViewport } from '../../core/home/HomeSceneProjection';
import type { PetId } from '../../core/contracts/ids';

export interface HomeBubbleFrame {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface HomeBubbleRequest {
  petId: PetId;
  x: number;
  y: number;
}

export interface LaidOutHomeBubble extends HomeBubbleFrame {
  petId: PetId;
}

export function projectHomeBubble(petX: number, petY: number, viewport: HomeViewport): HomeBubbleFrame {
  const width = 170;
  const height = 38;
  const x = Math.max(viewport.left + width / 2 + 8, Math.min(viewport.left + viewport.width - width / 2 - 8, petX));
  const y = Math.min(viewport.bottom + viewport.height - height / 2 - 8, petY + 58);
  return { x, y, width, height };
}

export function layoutHomeBubbles(requests: readonly HomeBubbleRequest[], viewport: HomeViewport): readonly LaidOutHomeBubble[] {
  const gap = 8;
  const ordered = requests.map((request) => ({ request, base: projectHomeBubble(request.x, request.y, viewport) }))
    .sort((left, right) => left.base.x - right.base.x || left.request.petId.localeCompare(right.request.petId));
  const placed: LaidOutHomeBubble[] = [];
  for (const item of ordered) {
    const horizontalStep = item.base.width + gap;
    const verticalStep = item.base.height + gap;
    const shifts = [0, -horizontalStep, horizontalStep, -horizontalStep / 2, horizontalStep / 2];
    let chosen: LaidOutHomeBubble | null = null;
    for (let row = 0; row < 4 && !chosen; row++) {
      for (const shift of shifts) {
        const candidate: LaidOutHomeBubble = {
          petId: item.request.petId,
          x: clamp(item.base.x + shift, viewport.left + item.base.width / 2 + gap, viewport.left + viewport.width - item.base.width / 2 - gap),
          y: clamp(item.base.y - row * verticalStep, viewport.bottom + item.base.height / 2 + gap, viewport.bottom + viewport.height - item.base.height / 2 - gap),
          width: item.base.width,
          height: item.base.height,
        };
        if (placed.every((existing) => !overlaps(candidate, existing, gap))) {
          chosen = candidate;
          break;
        }
      }
    }
    placed.push(chosen ?? { ...item.base, petId: item.request.petId });
  }
  return placed;
}

function overlaps(left: HomeBubbleFrame, right: HomeBubbleFrame, gap: number): boolean {
  return Math.abs(left.x - right.x) < (left.width + right.width) / 2 + gap
    && Math.abs(left.y - right.y) < (left.height + right.height) / 2 + gap;
}

function clamp(value: number, minimum: number, maximum: number): number {
  return Math.max(minimum, Math.min(maximum, value));
}
