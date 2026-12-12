import type { HomeRoomStyleDefinition } from '../core/contracts/content-schema';
import type { HomeRoomStyleId } from '../core/contracts/ids';

export const HOME_ROOM_STYLES: readonly HomeRoomStyleDefinition[] = Object.freeze([
  {
    id: 'tailwake-standard',
    name: '尾迹原生舱装',
    description: '保留尾迹号出厂时的深色舱壁、暖灰地板与清晰结构线。',
    unlockHint: '默认拥有',
    unlock: { kind: 'default' },
    visual: {
      shell: [19, 24, 31, 252],
      floor: [42, 38, 37, 255],
      line: [86, 112, 126, 170],
      accent: [255, 163, 78, 46],
      motif: 'bulkhead',
    },
  },
  {
    id: 'return-signal',
    name: '返航信标舱装',
    description: '把第一次安全返航的信号波纹留在舱壁上。',
    unlockHint: '第二关首次主动撤离后解锁',
    unlock: { kind: 'trophy', trophyId: 'return-beacon' },
    visual: {
      shell: [18, 31, 38, 252],
      floor: [31, 47, 49, 255],
      line: [82, 163, 169, 180],
      accent: [111, 221, 216, 54],
      motif: 'signal',
    },
  },
  {
    id: 'companion-constellation',
    name: '并肩星图舱装',
    description: '三处柔光节点记录居民共同完成远征的轨迹。',
    unlockHint: '首次与宠物完成三场远征后解锁',
    unlock: { kind: 'trophy', trophyId: 'companion-medal' },
    visual: {
      shell: [24, 25, 43, 252],
      floor: [38, 38, 58, 255],
      line: [125, 119, 190, 178],
      accent: [166, 157, 255, 54],
      motif: 'constellation',
    },
  },
  {
    id: 'warden-ember',
    name: '看守余烬舱装',
    description: '以余烬看守核心的层叠结构和克制暖光重绘居住舱。',
    unlockHint: '击败第三关 Boss 后解锁',
    unlock: { kind: 'trophy', trophyId: 'warden-core' },
    visual: {
      shell: [38, 23, 24, 252],
      floor: [53, 35, 31, 255],
      line: [181, 103, 77, 184],
      accent: [255, 118, 64, 62],
      motif: 'core',
    },
  },
]);

export function findHomeRoomStyle(id: HomeRoomStyleId): HomeRoomStyleDefinition {
  return HOME_ROOM_STYLES.find((style) => style.id === id) ?? HOME_ROOM_STYLES[0];
}
