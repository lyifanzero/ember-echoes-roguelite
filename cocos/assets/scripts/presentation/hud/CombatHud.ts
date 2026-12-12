import type { Label, Node } from 'cc';
import { UPGRADES, findEquipment, findPet, findRoute } from '../../content/content-registry';
import type { AppSnapshot } from '../../core/contracts/snapshots';
import { PALETTE, UiKit } from '../UiKit';
import { describeDamageRecord } from '../DamageLabels';
import { resolveCombatObjective } from '../../core/combat/CombatObjective';
import { resolvePickupGuidance } from '../../core/combat/DropReadability';
import { resolveEnemyPresentation } from '../../core/combat/EnemyReadability';
import type { EncounterBriefingSnapshot } from '../../core/combat/EncounterBriefing';
import { formatCombatLoadoutRows } from '../../core/combat/CombatLoadoutReadability';
import { resolveCombatAttention } from '../../core/combat/CombatAttention';
import type { CombatRewardNotice } from '../../core/combat/CombatRewardFeedback';
import { resolveCombatSkillDisplay } from '../../core/run/SkillResolver';
import { resolveBossPhasePresentation } from '../../core/combat/BossPhase';
import { resolveSpawnPressurePresentation } from '../../core/combat/SpawnPressure';
import { resolveEnemyArrivalSummary } from '../../core/combat/EnemyArrivalReadability';

export class CombatHud {
  private hudMain: Label | null = null;
  private hudWeapons: Label | null = null;
  private hudHint: Label | null = null;
  private hudThreat: Label | null = null;
  private hudObjective: Label | null = null;
  private hudPickup: Label | null = null;
  private hudEncounter: Label | null = null;
  private hudReward: Label | null = null;

  public create(uiRoot: Node): void {
    this.hudMain = UiKit.addText(uiRoot, '', -438, 230, 15, 430, 72, PALETTE.ink, 'left');
    this.hudWeapons = UiKit.addText(uiRoot, '', -438, 140, 11, 540, 88, PALETTE.muted, 'left');
    this.hudHint = UiKit.addText(uiRoot, 'WASD / 方向键移动 · 手机任意位置拖动', 0, -246, 10, 820, 38, PALETTE.muted, 'center');
    this.hudThreat = UiKit.addText(uiRoot, '', 146, 230, 12, 292, 40, PALETTE.ink, 'left');
    this.hudObjective = UiKit.addText(uiRoot, '', 146, 176, 11, 292, 42, PALETTE.emberBright, 'left');
    this.hudPickup = UiKit.addText(uiRoot, '', 146, 118, 11, 292, 40, PALETTE.cyanSoft, 'left');
    this.hudEncounter = UiKit.addText(uiRoot, '', 0, 66, 16, 420, 56, PALETTE.ink, 'center');
    this.hudReward = UiKit.addText(uiRoot, '', 0, -190, 13, 380, 44, PALETTE.cyanSoft, 'center');
  }

  public clear(): void {
    this.hudMain = null;
    this.hudWeapons = null;
    this.hudHint = null;
    this.hudThreat = null;
    this.hudObjective = null;
    this.hudPickup = null;
    this.hudEncounter = null;
    this.hudReward = null;
  }

  public update(
    snapshot: AppSnapshot,
    briefing: Pick<EncounterBriefingSnapshot, 'title' | 'detail' | 'hierarchy'> | null = null,
    rewardNotice: CombatRewardNotice | null = null,
  ): void {
    const combat = snapshot.combat;
    if (!combat || !this.hudMain || !this.hudWeapons || !this.hudHint || !this.hudThreat || !this.hudObjective || !this.hudPickup || !this.hudEncounter || !this.hudReward) return;
    const stats = combat.stats;
    const remaining = Math.max(0, combat.durationSeconds - stats.elapsed);
    const accuracy = stats.shotsFired > 0 ? Math.round((stats.hits / stats.shotsFired) * 100) : 0;
    const route = findRoute(snapshot.run.route);
    const objective = resolveCombatObjective(combat, snapshot.mode);
    this.hudObjective.color = objective.urgency === 'resolved'
      ? PALETTE.green
      : objective.urgency === 'critical'
        ? PALETTE.danger
        : objective.urgency === 'closing'
          ? PALETTE.cyanSoft
          : PALETTE.emberBright;
    this.hudObjective.string = `${objective.title}\n${objective.detail}`;
    const pickup = resolvePickupGuidance(combat);
    this.hudPickup.color = pickup?.urgent ? PALETTE.danger : PALETTE.cyanSoft;
    this.hudPickup.string = pickup ? `${pickup.label} · 距离 ${Math.round(pickup.distance)}\n${pickup.detail}` : '';
    this.hudEncounter.color = briefing?.hierarchy === 'boss'
      ? PALETTE.danger
      : briefing?.hierarchy === 'elite'
        ? PALETTE.emberBright
        : PALETTE.cyanSoft;
    this.hudEncounter.string = briefing ? `${briefing.title}\n${briefing.detail}` : '';
    this.hudReward.color = rewardNotice?.tone === 'boss'
      ? PALETTE.danger
      : rewardNotice?.tone === 'level-up'
      ? PALETTE.emberBright
      : rewardNotice?.tone === 'skill'
        ? PALETTE.violet
      : rewardNotice?.tone === 'healing'
        ? PALETTE.green
        : rewardNotice?.tone === 'loot'
          ? PALETTE.violet
          : PALETTE.cyanSoft;
    this.hudReward.string = rewardNotice ? `${rewardNotice.title}\n${rewardNotice.detail}` : '';
    this.hudMain.string = [
      `${findPet(snapshot.build.selectedPet).name}    HP ${Math.ceil(combat.player.hp)} / ${combat.player.maxHp}`,
      `${snapshot.mode === 'endless' ? '无尽协议' : `远征第 ${snapshot.run.stage} 关`}    ${remaining.toFixed(1)}s    击败 ${stats.kills}    命中 ${accuracy}%`,
      `LV.${snapshot.run.level} 经验 ${Math.floor(snapshot.run.experience)}/${snapshot.run.experienceToNextLevel}    普通舱 ${snapshot.run.cargoHold.usedRiskSlots}/${snapshot.run.cargoHold.capacity} · 安全槽 ${snapshot.run.cargoHold.usedSecureSlots}/${snapshot.run.cargoHold.secureCapacity}    技能点 ${snapshot.run.skillPoints}`,
    ].join('\n');
    const equipmentRows = formatCombatLoadoutRows(snapshot.build.equipmentSlots, (equipmentId) => findEquipment(equipmentId).name);
    const pet = findPet(snapshot.build.selectedPet);
    const petRule = pet.id === 'cat-scout'
      ? `锁定 ${Math.floor(combat.player.petRuleMeter)}%`
      : pet.id === 'dog-warden'
        ? `维修 ${Math.floor(combat.player.repairEnergy)}%`
        : `节拍 ${Math.floor(combat.player.petRuleMeter)}%`;
    const criticalActive = snapshot.build.stats.lowHealthThreshold > 0
      && combat.player.hp / Math.max(1, combat.player.maxHp) <= snapshot.build.stats.lowHealthThreshold;
    const skillDisplay = resolveCombatSkillDisplay(
      snapshot.build.upgrades,
      criticalActive ? ['critical-capacitor'] : [],
    );
    const skillSummary = skillDisplay.visible.map((entry) => {
      const name = UPGRADES.find((skill) => skill.id === entry.skillId)?.name ?? entry.skillId;
      return `${name}×${entry.stacks}${entry.active ? '［激活］' : entry.latest ? '［新］' : ''}`;
    }).join(' · ') || '无';
    const hiddenSkills = skillDisplay.hiddenCount > 0 ? ` · 另 ${skillDisplay.hiddenCount} 项（暂停查看）` : '';
    this.hudWeapons.string = `外置装备（★ 超频）\n${equipmentRows[0]}\n${equipmentRows[1]}\n宠物规则 · ${petRule}${combat.player.petRuleReady ? ' · 已就绪' : ''}\n局内技能 · ${skillSummary}${hiddenSkills}`;
    const bossAttack = combat.boss?.attackPattern === 'aimed-shot'
      ? ` · 锁定射击 ${combat.boss.telegraphRemaining.toFixed(1)}s`
      : combat.boss?.attackPattern === 'radial-burst'
        ? ` · 环形爆发 ${combat.boss.telegraphRemaining.toFixed(1)}s`
        : '';
    const bossPhase = combat.boss ? resolveBossPhasePresentation(combat.boss.phase) : null;
    const spawnPressure = resolveSpawnPressurePresentation(combat.spawnPressure);
    const arrivalSummary = resolveEnemyArrivalSummary(combat);
    const bossState = bossPhase ? `    Boss ${bossPhase.label} · ${bossPhase.status}${bossAttack}` : combat.elitePresent ? '    精英已在场' : '';
    const attention = resolveCombatAttention(combat);
    const threat = attention?.kind === 'threat' ? attention.threat : null;
    const threatEnemy = threat && 'enemyKind' in threat && threat.enemyKind
      ? resolveEnemyPresentation(threat.enemyKind).label
      : '敌人';
    const threatText = threat?.kind === 'boss-aimed-shot'
      ? `锁定射击 · ${threat.remainingSeconds.toFixed(1)}s\n离开锁点，不要折返`
      : threat?.kind === 'boss-radial-burst'
        ? `环形爆发 · ${threat.remainingSeconds.toFixed(1)}s\n拉开距离，寻找弹幕间隙`
        : threat?.kind === 'charger-windup'
          ? `${threatEnemy}蓄力 · ${threat.remainingSeconds.toFixed(1)}s\n横向移动，离开冲锋路线`
          : threat?.kind === 'charger-dash'
            ? `${threatEnemy}突进 · ${Math.round(threat.distanceToPlayer)} 距离\n避开轨迹，不要正面对冲`
            : threat?.kind === 'juggernaut-slam'
              ? `重装震地 · ${threat.remainingSeconds.toFixed(1)}s\n立即离开红圈，恢复期再输出`
              : threat?.kind === 'support-summon'
                ? `支援召唤 · ${threat.remainingSeconds.toFixed(1)}s\n集火支援兽，完成前打断`
                : threat?.kind === 'ranged-projectiles'
                  ? `来弹逼近 · ${threat.projectileCount} 发 · ${threat.remainingSeconds.toFixed(1)}s\n横向闪避，别沿弹道后退`
              : combat.boss
                ? `Boss 威胁 · ${bossPhase?.label ?? '阶段未知'} · ${bossPhase?.status ?? '观测'}\n${bossPhase?.cue ?? '观察动作，等待下一次预警'}`
                : combat.elitePresent
                  ? `精英威胁已进入战场\n敌人 ${combat.enemyCount} · 保持移动`
                  : arrivalSummary
                    ? `敌群进入 · ${arrivalSummary.directionLabel} · ${arrivalSummary.count} 个\n调整位置，避免被边缘包夹`
                    : `区域威胁 · ${route.risk} · ${spawnPressure?.title ?? '补充关闭'}\n敌人 ${combat.enemyCount} · 保持移动`;
    const damageFeedback = attention?.kind === 'damage' ? attention.damage : null;
    this.hudThreat.color = damageFeedback
      ? damageFeedback.severity === 'critical' ? PALETTE.danger : PALETTE.emberBright
      : threat?.urgency === 'urgent' ? PALETTE.danger : arrivalSummary && !threat && !combat.boss && !combat.elitePresent ? PALETTE.cyanSoft : PALETTE.ink;
    this.hudThreat.string = damageFeedback && combat.lastDamage
      ? `刚刚受击 · ${describeDamageRecord(combat.lastDamage)}\n来源方位：${damageFeedback.directionLabel}`
      : threatText;
    const routeBriefing = snapshot.currentRouteBriefing;
    const pressure = routeBriefing?.pressureTier === 'low'
      ? '低压'
      : routeBriefing?.pressureTier === 'high'
        ? '高压'
        : '中压';
    const dominantEnemies = [...(routeBriefing?.waveComposition ?? [])]
      .sort((left, right) => right.share - left.share
        || resolveEnemyPresentation(right.enemyId).briefingPriority - resolveEnemyPresentation(left.enemyId).briefingPriority)
      .slice(0, 2);
    const fixedBoss = dominantEnemies.length === 1 && dominantEnemies[0]?.enemyId === 'boss';
    const waveText = fixedBoss
      ? '固定目标 · 单一余烬看守'
      : dominantEnemies.length > 0
        ? `持续补充 · ${dominantEnemies.map((enemy) => `${resolveEnemyPresentation(enemy.enemyId).label}${Math.round(enemy.share * 100)}%`).join(' / ')}`
        : '持续补充 · 扫描待同步';
    const eliteArrivalRemaining = Math.max(0, Math.ceil((combat.eliteEncounter.arrivalSeconds ?? stats.elapsed) - stats.elapsed));
    const eliteText = fixedBoss || combat.eliteEncounter.state === 'not-planned'
      ? fixedBoss ? '' : ' · 本关无计划精英'
      : combat.eliteEncounter.state === 'active'
        ? ' · 精英已进入战场'
        : combat.eliteEncounter.state === 'resolved'
          ? ' · 精英威胁已清除'
          : eliteArrivalRemaining > 0
            ? ` · 计划精英约 ${eliteArrivalRemaining} 秒后到场`
            : ' · 精英正在接近 · 等待战场空位';
    this.hudHint.string = routeBriefing
      ? [
        `路线简报 · ${route.name} · ${pressure} · 稳定回收 ${routeBriefing.salvage.cargoName} ×${routeBriefing.salvage.quantity}${bossState}`,
        `${waveText}${eliteText}    |    WASD / 全屏拖动移动 · Esc 暂停`,
      ].join('\n')
      : `区域异变：${route.name} · ${route.reward}${bossState}    |    WASD / 全屏拖动移动 · Esc 暂停`;
  }
}
