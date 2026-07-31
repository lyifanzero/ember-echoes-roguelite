import type { CargoDefinition } from '../core/contracts/content-schema';

export const LOOT: readonly CargoDefinition[] = Object.freeze([
  { id: 'recovered-parts', name: '回收零件', rarity: 'common', slots: 1, stackable: true, purpose: 'furniture' },
  { id: 'blueprint-chip', name: '蓝图芯片', rarity: 'rare', slots: 1, stackable: false, purpose: 'unlock' },
  { id: 'display-relic', name: '陈列遗物', rarity: 'relic', slots: 2, stackable: false, purpose: 'display' },
  { id: 'alloy-scrap', name: '合金残片', rarity: 'common', slots: 1, stackable: true, purpose: 'furniture' },
  { id: 'circuit-core', name: '电路核心', rarity: 'rare', slots: 1, stackable: true, purpose: 'research' },
  { id: 'signal-memory', name: '信号记忆体', rarity: 'rare', slots: 1, stackable: false, purpose: 'unlock' },
  { id: 'habitat-textile', name: '舱室织物', rarity: 'common', slots: 1, stackable: true, purpose: 'furniture' },
  { id: 'colonial-badge', name: '殖民徽章', rarity: 'unique', slots: 1, stackable: false, purpose: 'display' },
  { id: 'star-map-fragment', name: '星图碎片', rarity: 'rare', slots: 1, stackable: false, purpose: 'research' },
  { id: 'reactor-shard', name: '反应堆碎晶', rarity: 'relic', slots: 2, stackable: false, purpose: 'display' },
  { id: 'void-seed', name: '虚空种子', rarity: 'unique', slots: 1, stackable: false, purpose: 'unlock' },
  { id: 'archive-film', name: '档案胶片', rarity: 'unique', slots: 1, stackable: false, purpose: 'research' },
]);

export function findLoot(id: CargoDefinition['id']): CargoDefinition {
  return LOOT.find((item) => item.id === id) ?? LOOT[0];
}
