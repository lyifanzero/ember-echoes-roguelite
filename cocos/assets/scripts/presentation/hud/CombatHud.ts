import type { Label, Node } from 'cc';
import { findEquipment, findPet, findRoute } from '../../content/content-registry';
import type { AppSnapshot } from '../../core/contracts/snapshots';
import { PALETTE, UiKit } from '../UiKit';

export class CombatHud {
  private hudMain: Label | null = null;
  private hudWeapons: Label | null = null;
  private hudHint: Label | null = null;

  public create(uiRoot: Node): void {
    this.hudMain = UiKit.addText(uiRoot, '', -438, 248, 15, 430, 72, PALETTE.ink, 'left');
    this.hudWeapons = UiKit.addText(uiRoot, '', -438, 170, 12, 480, 54, PALETTE.muted, 'left');
    this.hudHint = UiKit.addText(uiRoot, 'WASD / 方向键移动 · 手机任意位置拖动 · N 跳过本关（流程测试）', 0, -254, 11, 760, 20, PALETTE.muted, 'center');
  }

  public clear(): void {
    this.hudMain = null;
    this.hudWeapons = null;
    this.hudHint = null;
  }

  public update(snapshot: AppSnapshot): void {
    const combat = snapshot.combat;
    if (!combat || !this.hudMain || !this.hudWeapons || !this.hudHint) return;
    const stats = combat.stats;
    const remaining = Math.max(0, combat.durationSeconds - stats.elapsed);
    const accuracy = stats.shotsFired > 0 ? Math.round((stats.hits / stats.shotsFired) * 100) : 0;
    const route = findRoute(snapshot.run.route);
    this.hudMain.string = [
      `${findPet(snapshot.build.selectedPet).name}    HP ${Math.ceil(combat.player.hp)} / ${combat.player.maxHp}`,
      `${snapshot.mode === 'endless' ? '无尽协议' : `远征第 ${snapshot.run.stage} 关`}    ${remaining.toFixed(1)}s    击败 ${stats.kills}    命中 ${accuracy}%`,
      `LV.${snapshot.run.level} 经验 ${Math.floor(snapshot.run.experience)}/${snapshot.run.experienceToNextLevel}    货舱 ${snapshot.run.cargoHold.usedSlots}/${snapshot.run.cargoHold.capacity} · 安全 ${snapshot.run.cargoHold.usedSecureSlots}/${snapshot.run.cargoHold.secureCapacity}    技能点 ${snapshot.run.skillPoints}`,
    ].join('\n');
    const equipment = snapshot.build.equipmentSlots
      .filter((slot): slot is NonNullable<typeof slot> => slot !== null)
      .map((slot) => `${findEquipment(slot.equipmentId).name} LV.${slot.level}`);
    const pet = findPet(snapshot.build.selectedPet);
    const petRule = pet.id === 'cat-scout'
      ? `锁定 ${Math.floor(combat.player.petRuleMeter)}%`
      : pet.id === 'dog-warden'
        ? `维修 ${Math.floor(combat.player.repairEnergy)}%`
        : `节拍 ${Math.floor(combat.player.petRuleMeter)}%`;
    this.hudWeapons.string = `外置装备  ${equipment.join('  ·  ')}    ${petRule}`;
    const bossState = combat.boss ? `    Boss ${combat.boss.phase}` : combat.elitePresent ? '    精英已在场' : '';
    this.hudHint.string = `区域异变：${route.name} · ${route.reward}${bossState}    |    WASD / 全屏拖动移动`;
  }
}
