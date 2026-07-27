# Cocos 客户端目标架构

> 状态：准备冻结  
> 适用范围：A1 三关垂直切片、A2 十关内容首版，以及后续 Web / Steam / 移动端适配  
> 原则：先稳定模块边界，再把实现任务分发给多个会话

## 1. 为什么必须先重构底座

当前实现已经证明 Cocos + TypeScript 路线可行，但还不适合多个会话同时开发：

- `runtime/GameBootstrap.ts` 同时负责页面路由、UI 创建、输入、战斗渲染、流程跳转和特效，已经超过 40 KB。
- `core/CombatSimulation.ts` 同时负责刷怪、敌人 AI、四类武器、炮塔、碰撞、伤害和事件。
- `core/content.ts` 混合宠物、装备、路线与强化定义。
- `RunSession` 直接承担界面状态、局内流程、货物奖励和战斗参数拼装。
- Cocos `.scene` / `.meta` 是序列化资源，多个会话同时修改会产生难以人工合并的冲突。

因此，不能直接给不同会话下达“增加敌人”“增加宝箱”“增加家园 UI”这类宽泛任务。第一项子任务必须是保持行为不变的架构拆分；只有公共合同和目录稳定后，其他任务才可以并行。

## 2. 架构边界

```text
core/contracts
      ↑
content ──────────┐
      ↑            │
core/* systems     │
      ↑            │
application ───────┘
      ↑
runtime / presentation / view / input / audio / platform
```

依赖方向只能从下游指向上游：

1. `core/contracts` 不依赖任何游戏模块或 Cocos API。
2. `content` 只依赖 `core/contracts` 中的 schema 和 ID。
3. `core/combat`、`core/run`、`core/home`、`core/profile` 可以依赖合同与内容定义，但禁止依赖 `cc`。
4. `application` 组合纯 TS 系统，负责命令、事件和页面状态。
5. Cocos 适配层只读取快照、发送命令、播放表现，不能保存独立的玩法真相。
6. 平台 SDK 只能出现在 `platform`，核心玩法禁止直接调用浏览器、Steam、微信或移动端 API。

## 3. 目标目录

```text
cocos/assets/scripts/
├─ core/
│  ├─ contracts/
│  │  ├─ ids.ts
│  │  ├─ content-schema.ts
│  │  ├─ commands.ts
│  │  ├─ events.ts
│  │  ├─ snapshots.ts
│  │  └─ save-schema.ts
│  ├─ random/
│  │  └─ SeededRandom.ts
│  ├─ combat/
│  │  ├─ CombatSimulation.ts
│  │  ├─ CombatWorld.ts
│  │  ├─ CombatFactory.ts
│  │  └─ systems/
│  │     ├─ MovementSystem.ts
│  │     ├─ SpawnSystem.ts
│  │     ├─ EnemySystem.ts
│  │     ├─ WeaponSystem.ts
│  │     ├─ CollisionSystem.ts
│  │     ├─ DamageSystem.ts
│  │     └─ DropSystem.ts
│  ├─ run/
│  │  ├─ RunSession.ts
│  │  ├─ EquipmentLoadout.ts
│  │  ├─ UpgradeResolver.ts
│  │  ├─ LootResolver.ts
│  │  ├─ CargoHold.ts
│  │  └─ RouteGenerator.ts
│  ├─ home/
│  │  └─ HomeModel.ts
│  └─ profile/
│     ├─ ProfileState.ts
│     ├─ AchievementTracker.ts
│     └─ SaveMigration.ts
├─ content/
│  ├─ content-registry.ts
│  ├─ pets.ts
│  ├─ equipment.ts
│  ├─ enemies.ts
│  ├─ stages.ts
│  ├─ routes.ts
│  ├─ upgrades.ts
│  ├─ loot.ts
│  ├─ furniture.ts
│  └─ achievements.ts
├─ application/
│  ├─ GameCoordinator.ts
│  ├─ GameStore.ts
│  └─ ScreenFlow.ts
├─ runtime/
│  ├─ GameBootstrap.ts
│  └─ CocosGameAdapter.ts
├─ presentation/
│  ├─ UiRouter.ts
│  ├─ UiKit.ts
│  ├─ screens/
│  └─ hud/
├─ view/
│  ├─ CombatRenderer.ts
│  ├─ PetRenderer.ts
│  ├─ EquipmentRenderer.ts
│  ├─ EnemyRenderer.ts
│  └─ EffectRenderer.ts
├─ input/
│  ├─ InputAdapter.ts
│  └─ FullscreenJoystick.ts
├─ audio/
│  ├─ AudioDirector.ts
│  ├─ AudioCueMap.ts
│  └─ AudioBus.ts
├─ platform/
│  ├─ PlatformAdapter.ts
│  ├─ WebPlatformAdapter.ts
│  └─ LocalSaveAdapter.ts
└─ diagnostics/
   ├─ DebugHud.ts
   ├─ RunTrace.ts
   └─ ReplaySummary.ts
```

首轮架构任务只创建确实使用到的文件，不为了匹配目录树创建空壳类。

## 4. 核心合同

### 4.1 ID 与内容定义

- 所有实体通过稳定字符串 ID 引用，例如 `pet.cat-scout`、`weapon.ember-repeater`。
- 配置定义和运行时状态必须分离；配置对象只读，不能在战斗中修改。
- 内容表必须通过统一 `ContentRegistry` 读取。
- UI 显示名称不得被当作 ID。
- 新增内容优先增加数据；只有产生新战斗动词时才增加共享 hook。

### 4.2 命令

UI、输入和平台层只能向应用层发送命令。建议的命令联合类型包括：

```ts
type GameCommand =
  | { type: 'mode.select'; modeId: GameModeId }
  | { type: 'pet.select'; petId: PetId }
  | { type: 'loadout.toggle'; equipmentId: EquipmentId }
  | { type: 'run.start' }
  | { type: 'combat.move'; x: number; y: number }
  | { type: 'combat.tick'; deltaSeconds: number }
  | { type: 'upgrade.choose'; upgradeId: UpgradeId }
  | { type: 'loot.choose'; offerId: string }
  | { type: 'route.choose'; routeId: RouteId }
  | { type: 'run.extract' }
  | { type: 'home.place'; furnitureId: FurnitureId; slotId: HomeSlotId };
```

不得让按钮直接修改 `RunSession` 字段。

### 4.3 事件

玩法系统只发出语义事件，不直接播放声音、创建 Cocos 节点或显示弹窗：

```ts
type GameEvent =
  | { type: 'combat.started'; stage: number; seed: number }
  | { type: 'weapon.fired'; weaponId: EquipmentId; sourceId: number }
  | { type: 'enemy.killed'; enemyId: number; enemyKind: EnemyId }
  | { type: 'elite.killed'; enemyId: number; chestId: string }
  | { type: 'boss.phase-changed'; phase: number }
  | { type: 'player.damaged'; amount: number }
  | { type: 'drop.spawned'; dropId: string; dropKind: DropKind }
  | { type: 'stage.cleared'; stage: number }
  | { type: 'cargo.changed' }
  | { type: 'run.ended'; result: RunResult }
  | { type: 'audio.requested'; cueId: AudioCueId };
```

表现层消费事件后可以丢弃；持久状态必须能从快照读取，不能依赖“事件恰好没有漏掉”。

### 4.4 快照

应用层每帧输出只读快照：

- `AppSnapshot`：当前页面、模式、版本。
- `CombatSnapshot`：玩家、敌人、弹丸、炮塔、掉落物、Boss、计时和战斗统计。
- `BuildSnapshot`：角色特性、六格装备、等级、专精、被动和属性来源。
- `RunSnapshot`：关卡、路线、普通货舱、安全槽、未处理奖励和撤离风险。
- `ProfileSnapshot`：解锁、成就、仓库和家园。

Cocos 层不得把 Label 文本反向解析成游戏状态。

## 5. 状态所有权

| 状态 | 唯一所有者 | 生命周期 | 是否存档 |
|---|---|---:|---:|
| 玩家位置、生命、敌人、弹丸 | `CombatWorld` | 单关 | 否 |
| 武器、属性、被动、货舱 | `RunSession` | 单次远征 | 否 |
| 当前页面与待处理选择 | `GameCoordinator` | 应用会话 | 否 |
| 仓库、家具摆放、解锁、成就 | `ProfileState` | 跨局 | 是 |
| 宠物/装备/敌人定义 | `ContentRegistry` | 版本常量 | 随版本发布 |
| 音量与输入偏好 | `PlatformAdapter` | 跨启动 | 是 |

永久存档中禁止出现：

- 永久伤害、永久生命、永久攻速等纵向战斗倍率。
- 当前远征的属性、武器等级和未撤离普通货舱。
- Cocos Node、组件引用或场景 UUID。

## 6. 随机与复现

- 每次远征保存一个 `runSeed`。
- 每个关卡的随机流由 `runSeed + stageIndex + subsystemSalt` 派生。
- 战斗生成、路线、装备箱和密封物资分别使用独立随机流，新增音效或粒子不得改变掉落结果。
- 测试必须能给定种子重放关键摘要。
- `Date.now()`、`Math.random()` 禁止出现在纯 TS 玩法系统。

## 7. 战斗系统边界

`CombatSimulation` 保留为外部 façade，调用者不需要知道内部系统：

```ts
simulation.update(deltaSeconds, input);
simulation.consumeEvents();
simulation.snapshot();
```

内部执行顺序固定：

1. 输入与移动
2. 关卡刷怪
3. 敌人意图与移动
4. 武器和部署装置
5. 弹道移动
6. 碰撞
7. 伤害与死亡
8. 掉落
9. 事件与快照

任何子任务不得私自改变执行顺序；需要改变时由主会话评审。

## 8. 六格外置装备

- 攻击、防御与部署共用六格。
- 起始选择当前为两格，远征中通过装备箱扩充。
- 攻击武器允许同名副本占多个槽并独立升级。
- 防御模块与部署装置同名唯一；重复获得用于合并升级。
- 技能点只升级基础属性和被动，不直接升级武器。
- 武器通过掉落副本合并，最高 LV.5。
- LV.3 选择互斥专精；LV.5 可选择带代价超频，也可以保留稳定版。

## 9. 关卡、路线与撤离

- A1：3 关，第三关 Boss 后撤离。
- A2：10 关，前九关三选一区域，第十关固定 Boss。
- A2 只允许第 3、6、10 关撤离。
- 所有区域共享密封物资基础机会；不存在“家园专属关”。
- 关卡卡片只改变敌人生态、竞技场、规则、战斗收益和物资倾向。
- 战败只保留安全槽；成功撤离带回普通货舱和安全槽。

## 10. Cocos 适配策略

- 原型阶段继续使用一个 `Main.scene`，避免多个会话产生场景合并冲突。
- 页面切换由 `UiRouter` 管理，不使用多个 Cocos Scene 表示菜单、结算和家园。
- `GameBootstrap` 只负责实例化 coordinator、适配器并驱动 update，不包含页面布局或玩法数值。
- Cocos 碰撞可以用于表现与粗筛，但最终命中和伤害由纯 TS 核心裁决。
- UI 在 A1 可以继续代码生成；A1 通过后，再由单一 UI 会话逐页迁移为 Prefab。
- `.scene`、`.prefab`、`.meta` 只能由指定的“Cocos 序列化资源所有者”修改。

## 11. 音频架构

- 三条总线：`music`、`sfx`、`ui`。
- 音频触发使用稳定 cue ID，不让战斗系统引用文件路径。
- `AudioDirector` 根据页面和 Boss 阶段切换音乐状态。
- 高频武器使用并发上限和节流；不能每颗弹丸无限创建 AudioSource。
- 特殊敌人入场、精英、Boss 阶段变化和撤离倒计时拥有高优先级 cue。

## 12. 存档与迁移

```ts
interface SaveEnvelope {
  version: number;
  profile: ProfileSave;
  settings: SettingsSave;
}
```

- 每次 schema 变化必须增加版本并提供迁移测试。
- Web 首版使用 `LocalSaveAdapter`；Steam、App、小游戏通过同一接口替换。
- 保存失败不能阻止玩家开始下一局。
- 开发构建必须能导出脱敏的存档摘要用于 Bug 复现。

## 13. 多会话硬规则

1. 每个任务使用独立分支和独立 worktree；同一目录禁止并行写。
2. 开始前必须读取本文件、`A1_VERTICAL_SLICE.md` 和蓝图相关章节。
3. 子会话不得修改公共合同，除非任务明确授权。
4. 子会话不得修改 `GameBootstrap.ts`、`Main.scene`、工作流或构建脚本，除非它是这些文件的唯一所有者。
5. 不运行部署，不推送 `main`，只创建一个范围明确的本地提交。
6. 不使用 `git add .`；显式暂存自己负责的文件。
7. 不提交 `library/`、`temp/`、`build/`、`profiles/` 或 `cocos-service.json`。
8. 不手工复制 `.meta` UUID。新增 TS 文件暂不创建 `.meta`，由主会话统一用 Creator 导入。
9. 保留用户和其他会话的未提交改动。
10. 所有新增玩法必须提供确定性纯 TS 测试。

## 14. 架构冻结门槛

只有以下条件全部满足，才开始并行内容开发：

- `GameBootstrap` 不再包含具体页面布局和战斗绘制细节。
- `CombatSimulation` 成为 façade，敌人、武器、碰撞和掉落至少在文件层分开。
- `GameCommand`、`GameEvent`、快照和内容 schema 已存在并通过类型检查。
- `RunState` 与 `ProfileState` 分离。
- 固定种子测试证明拆分前后核心战斗摘要一致。
- `npm test`、`npm run build`、`git diff --check` 全部通过。
- 主会话完成一次 Creator Preview，确认场景引用未丢失。

