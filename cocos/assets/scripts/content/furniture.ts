import type { FurnitureDefinition } from '../core/contracts/content-schema';

export const FURNITURE: readonly FurnitureDefinition[] = Object.freeze([
  { id: 'memorial-lamp', name: '远征纪念灯', slotId: 'habitat-slot-1', description: '记录第一次成功撤离的暖色灯具。', layer: 'floor', category: 'display', footprint: { width: 1, height: 1 }, displaySlots: 1, interaction: 'observe' },
  { id: 'relay-console', name: '旧通讯台', slotId: 'habitat-slot-2', description: '展示从通讯阵列带回的信号设备，也能监听远征留下的微弱频道。', layer: 'floor', category: 'display', footprint: { width: 2, height: 1 }, displaySlots: 2, interaction: 'listen' },
  { id: 'salvage-cabinet', name: '回收柜', slotId: 'habitat-slot-3', description: '收纳和展示回收零件。', layer: 'floor', category: 'display', footprint: { width: 2, height: 1 }, displaySlots: 2, interaction: 'observe' },
  { id: 'star-map-table', name: '星图桌', slotId: 'habitat-slot-4', description: '把已探索的路线固定在舱室中。', layer: 'floor', category: 'pet-interactive', footprint: { width: 2, height: 2 }, displaySlots: 1, interaction: 'observe' },
  { id: 'reactor-vase', name: '反应堆晶瓶', slotId: 'habitat-slot-1', description: '安全封存一枚反应堆碎晶。', layer: 'floor', category: 'decoration', footprint: { width: 1, height: 1 }, displaySlots: 0, interaction: 'observe' },
  { id: 'crew-bench', name: '乘员长椅', slotId: 'habitat-slot-2', description: '供居民共享待机空间。', layer: 'floor', category: 'pet-interactive', footprint: { width: 3, height: 1 }, displaySlots: 0, interaction: 'sleep' },
  { id: 'archive-frame', name: '档案相框', slotId: 'habitat-slot-3', description: '展示档案胶片中的远征记录。', layer: 'wall', category: 'display', footprint: { width: 1, height: 1 }, displaySlots: 1, interaction: 'observe' },
  { id: 'signal-lantern', name: '信号提灯', slotId: 'habitat-slot-4', description: '把信号记忆体转成家园灯光。', layer: 'wall', category: 'decoration', footprint: { width: 1, height: 1 }, displaySlots: 0, interaction: 'observe' },
  { id: 'orbit-yarn', name: '轨道绒球', slotId: 'habitat-slot-4', description: '装有微型导航核心、会沿短轨道滚动的宠物玩具。', layer: 'floor', category: 'pet-interactive', footprint: { width: 1, height: 1 }, displaySlots: 0, interaction: 'play' },
]);
