import type { FurnitureRecipeDefinition } from '../core/contracts/content-schema';

export const FURNITURE_RECIPES: readonly FurnitureRecipeDefinition[] = Object.freeze([
  {
    furnitureId: 'relay-console',
    costs: Object.freeze([{ cargoId: 'blueprint-chip', quantity: 1 }, { cargoId: 'circuit-core', quantity: 1 }] as const),
    unlockHint: '从远征终端复原旧通讯协议。',
  },
  {
    furnitureId: 'salvage-cabinet',
    costs: Object.freeze([{ cargoId: 'recovered-parts', quantity: 2 }, { cargoId: 'alloy-scrap', quantity: 1 }] as const),
    unlockHint: '把常见回收件整理为陈列收纳柜。',
  },
  {
    furnitureId: 'reactor-vase',
    costs: Object.freeze([{ cargoId: 'reactor-shard', quantity: 1 }, { cargoId: 'alloy-scrap', quantity: 1 }] as const),
    unlockHint: '封存一枚反应堆碎晶作为暖色摆件。',
  },
  {
    furnitureId: 'archive-frame',
    costs: Object.freeze([{ cargoId: 'archive-film', quantity: 1 }, { cargoId: 'habitat-textile', quantity: 1 }] as const),
    unlockHint: '把远征影像装入墙面档案框。',
  },
  {
    furnitureId: 'signal-lantern',
    costs: Object.freeze([{ cargoId: 'signal-memory', quantity: 1 }, { cargoId: 'recovered-parts', quantity: 1 }] as const),
    unlockHint: '将旧信号记忆转化为居住舱灯光。',
  },
  {
    furnitureId: 'orbit-yarn',
    costs: Object.freeze([{ cargoId: 'habitat-textile', quantity: 2 }, { cargoId: 'circuit-core', quantity: 1 }] as const),
    unlockHint: '用舱室织物包住导航核心，制作会自己滚动的安全玩具。',
  },
]);
