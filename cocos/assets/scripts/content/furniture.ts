import type { FurnitureDefinition } from '../core/contracts/content-schema';

export const FURNITURE: readonly FurnitureDefinition[] = Object.freeze([
  { id: 'memorial-lamp', name: '远征纪念灯', slotId: 'habitat-slot-1', description: '记录第一次成功撤离的暖色灯具。' },
  { id: 'relay-console', name: '旧通讯台', slotId: 'habitat-slot-2', description: '展示从通讯阵列带回的信号设备。' },
  { id: 'salvage-cabinet', name: '回收柜', slotId: 'habitat-slot-3', description: '收纳和展示回收零件。' },
  { id: 'star-map-table', name: '星图桌', slotId: 'habitat-slot-4', description: '把已探索的路线固定在舱室中。' },
  { id: 'reactor-vase', name: '反应堆晶瓶', slotId: 'habitat-slot-1', description: '安全封存一枚反应堆碎晶。' },
  { id: 'crew-bench', name: '乘员长椅', slotId: 'habitat-slot-2', description: '供居民共享待机空间。' },
  { id: 'archive-frame', name: '档案相框', slotId: 'habitat-slot-3', description: '展示档案胶片中的远征记录。' },
  { id: 'signal-lantern', name: '信号提灯', slotId: 'habitat-slot-4', description: '把信号记忆体转成家园灯光。' },
]);
