import type { RoomTemplateDefinition } from '../core/contracts/content-schema';

export const TAILWAKE_HABITAT: Readonly<RoomTemplateDefinition> = Object.freeze({
  id: 'tailwake-habitat',
  name: '尾迹号居住舱',
  gridWidth: 12,
  gridHeight: 6,
  entrancePointId: 'habitat-entrance',
  wallAnchors: Object.freeze([
    { id: 'wall-left', x: 2, y: 5 },
    { id: 'wall-center', x: 6, y: 5 },
    { id: 'wall-right', x: 10, y: 5 },
  ] as const),
  activityPoints: Object.freeze([
    { id: 'habitat-entrance', x: 1, y: 1, kind: 'idle', links: ['habitat-center', 'habitat-nook'] },
    { id: 'habitat-center', x: 6, y: 2, kind: 'idle', links: ['habitat-entrance', 'habitat-window', 'habitat-nook', 'habitat-hearth', 'habitat-social-left', 'habitat-social-right'] },
    { id: 'habitat-window', x: 9, y: 3, kind: 'observe', links: ['habitat-center', 'habitat-hearth'] },
    { id: 'habitat-nook', x: 3, y: 3.4, kind: 'idle', links: ['habitat-entrance', 'habitat-center', 'habitat-hearth'] },
    { id: 'habitat-hearth', x: 8, y: 1, kind: 'idle', links: ['habitat-center', 'habitat-window', 'habitat-nook'] },
    { id: 'habitat-social-left', x: 5.25, y: 3.15, kind: 'observe', purpose: 'social', links: ['habitat-center', 'habitat-social-right'] },
    { id: 'habitat-social-right', x: 6.75, y: 3.15, kind: 'observe', purpose: 'social', links: ['habitat-center', 'habitat-social-left'] },
  ] as const),
});

export const ROOM_TEMPLATES: readonly RoomTemplateDefinition[] = Object.freeze([TAILWAKE_HABITAT]);
