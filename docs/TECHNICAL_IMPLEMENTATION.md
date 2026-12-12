# 《余火回响》程序实现蓝图

> 目标：把玩家体验转换成单一状态真相、明确模块边界和可自动验证的行为  
> 技术栈：Cocos Creator 3.8.8 + TypeScript；玩法核心禁止依赖 `cc`

## 1. 实现原则

1. 代码服务规格；规格改变时先更新行为和验收条件。
2. 纯 TypeScript 核心裁决规则，Cocos 只发送命令、读取快照和播放表现。
3. 配置定义与运行时实例分离；配置只读，运行时状态有唯一所有者。
4. 所有玩法随机可复现；音效、粒子和 UI 不得消耗玩法随机流。
5. UI 不解析文字或 Cocos Node 反推状态。
6. 新内容优先增加数据；只有出现新“战斗动词”才增加系统代码。

## 2. 分层与依赖

```text
core/contracts
  <- content
  <- core/combat | core/run | core/home | core/profile
  <- application
  <- runtime | presentation | view | input | audio | platform
```

依赖只能从下游指向上游。`core/**` 不得导入 `cc`、浏览器、Steam 或移动 SDK。

## 3. 状态所有权

| 状态 | 唯一所有者 | 生命周期 | 是否永久保存 |
|---|---|---|---|
| 玩家位置、生命、敌人、弹丸、掉落、Boss 阶段 | `CombatWorld` | 单个战斗阶段 | 否 |
| 经验、技能、装备实例、货舱、路线、关卡记录 | `RunState` / `RunSession` | 单次远征 | 否 |
| 当前页面与流程门槛 | `GameCoordinator` | 应用会话 | 否 |
| 仓库、家具、解锁、成就、研究 | `ProfileState` | 跨局 | 是 |
| H1/H2 家具实例、双布局槽、战利品记录、舱装选择、交互焦点、追踪配方 | `FurnitureInventory` / `HomeLayoutSlots` / `RoomModel` / `TrophyCollection` / `ProfileState` | 跨局 | 是，`ProfileSave v8` |
| 最多三只家园宠物的当前行为、预约目标、社交意图/阶段、互动冷却和返航问候 | `PetHomeAgent` / `HomeCoordinator` | 当前家园会话 | 否 |
| 宠物、装备、敌人、区域、技能定义 | `ContentRegistry` | 版本常量 | 随版本发布 |
| 输入、音量、平台能力 | 平台适配层 | 跨启动 | 是 |

音频设置由 `AudioSettings` 负责非有限值、边界与五档循环，`GameCoordinator` 保存并通过 `AppSnapshot.settings` 发布唯一真相。标题页与战斗暂停页发送同一组公开设置命令；暂停设置命令在战斗页面门控之前处理，只改变设置与存档，不触碰保留的 `CombatSimulation`、运行页面或回放摘要。`UiRouter` 在页面同步前把同一设置交给 `AudioDirector`；音乐总线独立使用 `musicVolume`，音效与 UI 总线共用 `sfxVolume`，程序化 WebAudio 增益和实际 `AudioSource.volume` 都消费对应值。总静音拒绝所有请求。Profile、家园和远征的任何保存都必须复用当前设置，不再写死默认值。

禁止在永久存档中保存当前远征战力，也禁止在 UI 层维护第二份装备、货舱或奖励状态。

## 4. 应用合同

### 命令

输入、UI 和平台只能发送意图，例如：选择宠物、移动、拾取掉落、选择技能、处理装备、保护货物、撤离、继续或放置家具。命令必须由领域层验证当前页面、奖励 ID、候选 ID、容量和前置条件；非法命令无副作用。技能选择必须携带具体 `rewardId`，不能通过只提交全局技能 ID 绕过候选；玩家侧不存在独立的 `upgrade.choose` 固定关末强化命令。

`ModeAvailability` 是 A1 模式入口的唯一可用性合同：`expedition` 可玩并公开“三场战斗 / 第二关撤离 / 第三关 Boss”，`endless` 不可玩并解释尚缺路线、撤离与家园闭环。`GameCoordinator` 只在标题页接受可玩模式选择，`run.start` 再做第二道可用性校验；因此注入或未来代码意外留下的无尽草稿也不能从公开入口启动。`RunSession` 保留 180 秒实现作为未来实验层，不等于当前产品功能，不删除也不由 UI 直接判断。

同一可用性表将 `standard` 标为 A1 唯一难度，`veteran/brutal/nightmare` 标为正式难度延期；高难参数继续保留在内容层。`PreparationCommandAccess` 以 `RunScreen × command.type` 纯矩阵裁决 `mode.select / difficulty.select / pet.select / loadout.toggle / run.start`：分别只允许 title、title、pet-select、loadout、loadout。协调器先检查页面权限，再检查模式/难度可用性，最后才调用会修改 `RunSession` 的方法；非法命令零状态、零事件。领域单元测试仍可直接构造未来能力，产品链测试必须走真实页面图。

`ScreenNavigation.canOpenMenuScreen` 是 `screen.open(title/home/pet-select)` 的唯一页面图守卫，并在 `GameCoordinator` 清理编辑草稿、返航问候、奖励反馈或战斗模拟之前执行。允许边为 `title -> title/home/pet-select`、`home -> title/home/pet-select`、`pet-select -> pet-select`、`loadout -> pet-select`、`result -> home/pet-select`；`combat/pause/settlement/route` 没有菜单边。准备流程的来源返回继续由独立 `screen.back-preparation` 处理。非法边必须零状态、零事件，不能先清理再拒绝。

键盘 `Escape` 先由纯规则解析为暂停、继续、返回整备来源、返回角色选择、回主菜单或忽略。`settlement/route/result` 解析为忽略，避免输入层制造一个必然被拒绝的旁路命令；最终安全边界仍由协调器页面图负责，不能只依赖按钮是否可见。

### 事件

玩法层只发布事实，例如：武器发射、敌人死亡、掉落生成、玩家受伤、奖励待处理、阶段完成。表现层可以丢失事件，但不能因此丢失真实状态；持续信息必须能从快照重建。

普通敌人动作开始使用核心 `enemy-attack-telegraphed` 事实，联合类型 `EnemyTelegraphKind = charger-windup / juggernaut-slam / support-summon`。`EnemySystem` 只在对应状态转换成功的分支发布，携带 `enemyId/enemyKind/x/y/duration`；`GameCoordinator.toEnemyTelegraphGameEvent` 只做字段同构映射为 `enemy.attack-telegraphed`，不得重新读取当前敌人或计时。`UiRouter` 通过 `findEnemyTelegraphAudioCue` 映射为三种音频身份并把权威 duration 交给 `AudioDirector`。

玩家攻击命中使用核心 `hit(damage, lethal, enemyId, enemyKind, weaponId, sourceId, x, y)` 事实。`damage` 是以目标剩余生命封顶后的实际扣除量，`lethal` 在扣血后、释放实体前确定；该事件必定先于同次 `enemy-killed`。`GameCoordinator.toCombatHitGameEvent` 只做同构映射，`CombatHitReadability` 统一解析轻击、`damage>=18` 重击和致命击破的半径、时长、环/射线、颜色和音频。`CombatRenderer` 不再为随后到达的 `enemy.killed` 叠第二个近似圆环，`UiRouter` 也只按该解析请求 `combat.enemy-hit / combat.enemy-heavy-hit / combat.enemy-kill`，因此视觉和声音不会各自猜测是否击破。

`UiRouter.dispatch` 在每条公开命令完成并刷新快照后立即消费本次事件，保证整备、路线、结果等没有逐帧循环的页面也不会积压 `reward.resolved / run.ended / home.*`。战斗循环保留额外的空消费调用是幂等安全网；战斗 tick 后再次刷新快照，若页面已离开 `combat` 或模拟为空，必须先切换页面并结束当前帧，不能继续读取 `combat.enemies`、目标或简报。这样阶段完成音效在战斗页发出，终局音效在产生终局命令时发出，均不会延迟到家园。

### 快照

- `CombatSnapshot`：战场对象、掉落、Boss、预警、性能。
- `EnemySnapshot.telegraphDuration/telegraphRemaining`：一次预警的固定总时长与玩法层递减余量；`TelegraphReadability` 只将两者解析为 `remainingRatio/completionRatio/countdownScale`，不保存表现时钟。`CombatRenderer` 让冲锋、精英冲锋、震地、召唤、Boss 锁定射击和环形爆发的附加读秒环单调收束，同时保留锁线、落点、震地外圈和招式身份边界。预警完成或阶段重置时核心清零时长，渲染层不得反推攻击生效帧。
- `CombatSnapshot.primaryTarget`：玩家本体最近一次真实定向攻击的 `enemyId/equipmentId`，或猫当前真实猎手锁定的 `enemyId + focusProgress`。`WeaponSystem` 只在玩家弹丸成功取得、喷射/电弧开始真实结算后调用 `registerPlayerPrimaryTarget`；普通反馈由核心持有 1.25 秒，目标死亡、实体释放或超时即清空。炮塔不登记，脉冲与环刃没有单体入口。`CombatTargetReadability` 只联结同一快照中的敌人并返回细角标参数；猫使用暖色进度弧，普通武器使用青色短时角标，线宽固定低于危险预警。渲染层不能调用最近敌人算法。
- `CombatSnapshot.spawnPressure`：连续普通刷新的 `phase/progress/intervalSeconds/nextSpawnSeconds`。`SpawnPressure.resolveSpawnInterval` 原样拥有 `max(0.55, 1.5 × (1 - progress × 0.72)) / spawnRateMultiplier`，`SpawnSystem` 不再复制公式。非 Boss 自动关按进度三等分解析 `opening / escalating / peak`；手工固定场景返回 `inactive`，Boss 返回 `boss`，后二者不产生间隔或提示。`SpawnPressureNoticeTracker` 只在增压/峰值转换时排队 2.1 秒中央说明；`UiRouter` 先裁决 `StageEntryBriefing`、再裁决 `EncounterBriefing`，压力槽不可用时既不显示也不递减。HUD 常驻威胁区只翻译当前阶段，路线底栏把普通构成称为“持续补充”而非伪造波次编号。计划精英仍只读取 `eliteEncounter`。
- `EnemySnapshot.spawnEdge/spawnRevealRemaining`：`spawnAtEdge` 在实体成功取得后写入真实 `top / right / bottom / left` 与 0.85 秒余量；公开手工 `spawnEnemy` 固定重置为 `none / 0`。`CombatSimulation` 只递减余量，`EnemyArrivalReadability` 将普通敌人解析为朝场内单位向量、剩余比例与同边/多方向摘要；`CombatRenderer` 绘制 2px 青色细环和短箭头，`CombatHud` 仅在 `CombatAttention` 没有招式威胁或受击、且 Boss/精英不占位时显示摘要。精英和 Boss 在解析入口即排除。该字段不参与 `SpawnSystem`、`MovementSystem`、`EnemySystem` 或 `CollisionSystem`，也不延迟实体出现。
- `resolveEnemyStackPresentations`：只读取 `CombatSnapshot.enemies`，对 `approach / ranged / support` 普通敌人按“中心距离 ≤ 较小半径 × 0.9”建立连通分组；每组选择半径最大、同半径 ID 最小的真实实体为锚点，输出总数、最多 4 个附加层点和溢出标记。`CombatRenderer` 在全部敌人身体之后、目标角标之前绘制浅色层点。精英、Boss、`telegraphRemaining > 0` 与非自由移动阶段在入口排除。解析器没有 `CombatWorld` 引用，不写位置、速度、阶段或随机流；曾验证的 4px 物理分离会让残骸旷野猫构筑从 1/3 降为 0/3，已明确舍弃，不得以可读性名义恢复。
- `EnemyState.arenaBounded + EnemyArenaBounds`：真实边缘生成通过 `shouldEnemyRemainArenaBounded` 给追击、远射、重装、支援和 Boss 标记受限，统一使用半径 + 12px 的边界解析；冲锋与精英为 `false`，保留越界突进。内部 `CombatWorld.spawnEnemy` 默认受限，支援召唤因此自动继承；公开测试入口 `CombatSimulation.spawnEnemy` 显式传 `false`，保证场外目标夹具不会被下一帧拉回。`EnemySystem.moveEnemyBy` 只为受限实体收边并返回本次意图是否被截断。远射兽在贴边且玩家仍处于 `preferredRange × 1.15` 内、支援兽在 `× 1.25` 内时不调用普通 `fireAtPlayer`；支援召唤状态机先于该分支，Boss 不消费该停火规则。精英的突进仍可越界，但恢复/接近阶段必须先通过 `isEnemyInsideArena` 才能调用远射入口。专项矩阵证明仅收边会破坏路线安全栏，因此同时把远射弹从 8 收敛到 6.5、加固舱外服生命从 +8 提到 +12；弹速、射击间隔、敌人生命、刷新和路线权重不变。
- `CombatSnapshot.boss.attackPattern/target`：Boss 当前攻击语言、锁定落点与预警剩余时间；渲染层只表现该事实，不能重新选择目标。
- `BuildSnapshot`：宠物、六格装备实例、最终属性及来源。
- `RunSnapshot`：阶段、路线、经验、技能点、货舱、待处理奖励、撤离资格和唯一结果状态。
- `SettlementRewardQueue`：只读取 `RunSnapshot.pendingRewards`，返回总数、第一项类型、技能/装备/货物计数和一行状态文案；不保存队列游标，不改变既有“技能 → 装备 → 货物”排序，专精/替换/超频等子状态仍按同一奖励 ID 计为一项。
- `RunSnapshot.extractionDecision`：检查点资格、立即撤离总量、安全/风险数量及槽位、下一关；表现层不得自行重复推导撤离损失。
- `RunSnapshot.outcome`：`active/victory/defeat/extracted` 四态唯一事实源；不得再维护第二个胜利布尔值，表现层也不得用页面或关卡号猜测结果。
- `RunOutcomeFeedback`：从上述唯一结果解析眉题、标题、说明、成功语义和音效。`victory/extracted/defeat` 分别使用 `combat.victory/combat.extract/combat.defeat`，`active` 不产生终局音效；结果页与事件音频必须消费同一结果，不得各写一套三分支。
- `HomePetRuntimeSnapshot.returnText`：只由 `GameCoordinator` 在真实 `previousScreen=result + screen.open(home) + terminal outcome` 边界启动；标题直达和结果页转整备先清理，不从收藏、关卡号或成功布尔值猜测。`HomeCoordinator` 只保存焦点宠物、结果和 3.6 秒会话计时，表现层按“直接点击回应 > 返航问候 > 社交 > 家具活动”显示，不进入 `ProfileSave v8`。
- `AppSnapshot.successfulReturnSummary`：仅在当前会话最近一次合法 `victory/extracted` 结算后存在，包含结果、统一 `earnedAt`、本事务真实发布的装备与收藏解锁 ID。`GameCoordinator` 从结算前事件游标之后的 `equipment.unlocked/home.trophy-unlocked` 收集并去重，Boss 收藏必须等独立 Boss 解锁步骤完成后再封口；新远征开始时清空，`ProfileSave v8` 不保存。结果页因此可以同时展示研究和收藏，又不会把旧待陈列记录当成本局奖励。
- `ProfileSnapshot`：仓库、解锁、家具、成就和研究。
- `AppSnapshot`：页面和以上快照的统一只读入口。
- `AppSnapshot.preparationReturnScreen`：会话级 `title/home/result` 三态，只在从这些合法来源执行 `screen.open(pet-select)` 时更新；`loadout -> pet-select` 保留旧值。`screen.back-preparation` 仅在角色选择页消费该值，其他页面零修改；返回结果还要求唯一 `RunSnapshot.outcome` 已终局。字段不进入 `RunState` 或 `ProfileSave v8`。
- `GameCoordinator.terminalBuildSnapshot`：在合法撤离、Boss 胜利或战败切入 `result` 的同一事务中深拷贝 `BuildSnapshot`，包含宠物、已选装备、最终六槽、技能、属性、装备倍率和来源。`AppSnapshot.build` 仅在结果页返回该冻结副本，角色/装备页继续返回下一局实时草稿；`run.start` 成功后清空。注入一个已终局 `RunSession` 的测试构造也会立即冻结，字段不持久化。

## 5. 远征状态机

```text
title
  -> pet-select
  -> loadout
  -> combat
       <-> pause
  -> settlement
       -> resolve skill rewards
       -> resolve equipment rewards
       -> resolve cargo rewards
       -> extract -> result(extracted) -> home/pet-select
       -> continue -> route -> combat
       -> final clear -> result(victory) -> home/pet-select
  -> defeat -> result(defeat) -> home/pet-select
```

状态转换必须由命令触发并满足门槛。存在待处理奖励时不能跳过整备、选路线或撤离；继续深入时不能提前提交货舱。

暂停是 `RunState.screen` 的显式 `combat <-> pause` 转换，`CombatSimulation` 的所有权仍留在 `GameCoordinator`，不得销毁、复制或序列化成第二份临时战场。`combat.pause` 只在活跃战斗且模拟存在时接受，切页并把移动归零；`combat.resume` 只在暂停态接受。协调器在公开入口统一把 `combat.move / combat.tick / combat.collect` 限定为 `screen=combat`，界面主循环也只在该状态推进模拟，所以暂停期间战斗时间、敌人、弹丸、掉落寿命、自动拾取和 `RunSnapshot.replay` 量化输入摘要全部冻结。`currentRouteBriefing` 在 combat 与 pause 两态读取同一当前路线/阶段/回收物，候选路线预览仍只属于路线页。`Escape` 只解析为暂停、继续或原有返回标题意图，重复 keydown 不触发连续切换；触控先命中战斗 HUD 按钮，未命中才启动摇杆。

经验构筑链遵循单一状态合同：`gainExperience` 每次升级只创建一条 `experience-level-up` 待处理奖励，`RunState.skillPoints` 由这类奖励的数量派生，不单独增减。进入结算时，奖励稳定排序为经验技能、装备、密封货物；合法技能选择原子移除指定奖励、加入一层技能并发布 `reward.resolved`。无待处理奖励时可以直接继续，UI 和 `GameCoordinator` 不得维护“本关是否另领免费强化”的第二份布尔状态。

`RunSession.resolveSkillRewardChoice` 在调用原子 `chooseSkill` 前以当前 `BuildSnapshot` 调用 `resolveSkillChoicePreview`；只有奖励 ID 与候选都合法时，才把 `currentStacks/nextStacks + relatedEquipmentIds + changes(before/after)` 冻结成事务结果。`GameCoordinator` 发布 `skill.chosen(stacks)` 与 `skill.reward-resolved`，不得再把远征 `level` 冒充技能层数；最近事实写入非存档 `AppSnapshot.settlementRewardFeedback(kind=skill)`。`SkillRewardFeedback` 对装备伤害同值项按装备名合并，整备页最多直接展示两项变化并声明剩余项，保留正负变化，以 `ui.confirm` 确认。技能、装备、货舱三类结果互相替换，只保留最新；继续、撤离、新战斗或离开流程统一清空。该反馈不修改候选、叠层、属性公式、奖励顺序或存档。

装备奖励在保留旧布尔/字符串入口兼容测试的同时，由 `resolveEquipmentRewardChoice / Calibration / Replacement / Specialization / LevelFive / RewardAbandon` 包装为统一事务结果。成功结果携带实例 ID、槽位、装备 ID 与该分支所需的前后等级、被替换装备、A/B 或稳定/超频事实；`needs-resolution/rejected` 不发布成功事件。`GameCoordinator` 只在成功后发布 `equipment.reward-resolved`，真实构筑变化才同时发布 `equipment.changed`，放弃不得伪造变化；最近事实写入非存档 `AppSnapshot.settlementRewardFeedback(kind=equipment)`，由 `EquipmentRewardFeedback` 翻译并以 `ui.confirm` 播放确认。新装备事实会替换旧货舱确认，反之亦然；继续、撤离、离开或新战斗统一清空。该链不修改装备参数、候选、掉落、成长门槛或存档。

密封物资也使用显式待处理状态机。`PendingRewardSnapshot/sealed-cargo` 公开 `selectedCargoId + choose/replace + previews + replacementPreviews`；候选预览由 `CargoHold.previewAdd` 动态读取当前货舱，替换预览由 `previewReplace` 对具体风险物资计算 `removedQuantity/freedSlots`。两格新物资在满舱替换一格堆叠时只移除两份一格单位；已有一个空风险格时只需移除一份。`CargoHold.replace` 必须先完整预检再原子执行，安全物资或空间仍不足的目标返回 `full` 且零修改。`cargo.replace` 只接受当前冻结的候选身份；`cargo.reward-abandon` 只删除该奖励并发布 `reward.resolved`，不发布 `cargo.changed`、不改变现有货舱。候选、最多六个风险目标与放弃按钮均使用共享 44px/52px 布局，确保奖励无论容量如何都能结束。

货舱事务不能只返回布尔值给应用层。`RunSession.resolveCargoRewardChoice` 返回可判别的 `added / stacked / replaced / needs-resolution / rejected`，其中替换结果携带 `removedCargoId + removedQuantity`；`resolveCargoRewardAbandon` 返回冻结候选与已选身份。`GameCoordinator` 只在事务成功后发布结构化 `cargo.reward-resolved`，真实变更才额外发布 `cargo.changed`，并把最近事实写入非存档的 `AppSnapshot.settlementRewardFeedback(kind=cargo)`。`CargoRewardFeedback` 将事实翻译成整备确认文案，`UiRouter` 以 `ui.confirm` 确认；进入新战斗、继续结算、撤离或离开流程时清空。该反馈不重算货舱、不修改奖励、容量、物资价值或存档。

三类关末确认不能建模成三个独立 nullable 字段。`SettlementRewardFeedbackSnapshot` 是 `skill / equipment / cargo` 的可判别联合，`GameCoordinator` 只拥有一个 `settlementRewardFeedback`；每次成功事务直接替换整个联合值，快照按具体 kind 深拷贝数组。这样类型系统从结构上禁止“技能、装备、货舱同时都是最近结果”，表现层也只需按 kind 翻译，不再依赖手动清空另外两个字段来维持互斥。

`SkillResolver` 是技能候选和技能效果的唯一解析边界。装备内容显式声明 `precision / close-area / defense / deployment` 家族；技能内容显式声明 `general / equipment-synergy / new-direction` 角色、适用家族和结构化效果。每级候选按三种角色固定占位，联动席必须与当前实例装备家族相交；新方向席同时排除已选技能与已发出但尚未处理的方向，直到两项方向都已出现。候选不读取 UI 文案、装备中文分类或战利品随机流。

`resolveSkillEffects` 同时供 `BuildSnapshot` 与 `RunSession.getCombatOptions` 使用，取代两处手写技能分支。全局属性、逐装备伤害倍率、击杀回血、低血阈值和低血伤害倍率都进入只读构筑事实；`CombatWorld.weaponDamageMultiplier` 才在真实武器伤害处应用家族/低血倍率，真实击杀才触发维修和 `skill.triggered`。当前八项技能允许重复叠加，候选卡显示层数，战斗 HUD 显示已选技能并标记临界电容是否激活。

`resolveSkillChoicePreview(skillId, BuildSnapshot)` 是技能候选预览的唯一规则入口：用当前快照给出 `currentStacks/nextStacks`、相关装备 ID 和逐项 `before/after`，覆盖最大生命、移动、全伤、攻速、减伤、逐装备伤害、击杀恢复与低血窗口。表现层只负责单位与名称格式化，不得重算倍率。技能可用 `synergyFamilies` 决定联动席资格，并用更窄的 `equipmentDamageFamilies` 声明真正接受伤害倍率的装备；阵地指挥链可由防御/部署装备进入候选，但逐装备伤害只命中部署，护盾只通过真实全局减伤受益。预览测试必须证明重复层从当前值继续叠加、相关装备名称完整、无攻击护盾不会生成假伤害变化。

行为技能反馈继续由核心事实驱动：残骸维修只在 `healPlayer` 实际恢复大于零后发布 `skill.triggered/kill-repair + amount`；临界电容在 `damagePlayer` 比较伤害前后阈值，只对 `inactive → active` 发布 `skill.triggered/critical-enter + multiplier`。`CombatRewardFeedbackTracker` 把两者转换为短提示，同名维修提示存续期间拒绝重置时钟；`CombatRenderer` 分别绘制维修回路和临界内收警示，`combat.skill-trigger` 使用独立音频身份。表现层不得从当前 HP 每帧伪造触发事件，HUD 持续态可以从同一快照阈值派生。

`resolveCombatSkillDisplay` 先按技能 ID 聚合层数，再以激活项、最后取得项、较新项排序；战斗 HUD 默认只取前两项并公开 `hiddenCount`，暂停页读取同一结果的完整 `all`。隐藏数按唯一技能而非选择次数计算。暂停页的实际属性直接读取 `BuildSnapshot.stats`，逐装备伤害用同一快照中的装备 ID 反查名称，不重新执行技能公式。

## 6. 确定性随机

每次远征生成并保存 `runSeed`，再派生独立随机流：

```text
routeSeed   = hash(runSeed, stage, "route")
combatSeed  = hash(runSeed, stage, "combat")
lootSeed    = hash(runSeed, stage, "loot")
upgradeSeed = hash(runSeed, level, "upgrade")
```

当前实现使用持久化的 `runsStarted` 分配 `runSeed`；开局成功后立即保存序号。`RunSnapshot.replay` 同时公开模式、难度、宠物、初始装备、升级、当前关卡/路线、各随机流种子、战利品抽取次数以及量化输入摘要，供缺陷报告和固定输入重放使用。`formatReplayDiagnostics` 将这些字段和逐关结果按稳定顺序输出为紧凑文本，种子与输入摘要使用固定宽度十六进制，便于人工比对。结果页只请求 `ClipboardPort`，现代剪贴板、浏览器兼容回退与平台不可用由 `RuntimeClipboardAdapter` 隔离，失败必须给玩家可见反馈。

路线选择也遵守单一解析边界：`RouteDefinition` 保存三项基础压力倍率、必填 `clearCargoId`，以及可选敌种权重、经验、恢复、精英时机和额外回收数量。`RouteEffects.resolveRouteEffects(route, stage)` 负责战斗合并，`RouteSalvage.resolveRouteSalvage(route, extraQuantity)` 负责稳定回收物的 ID、策划名和数量；`resolveRouteCargoCapacityPreview(cargoHold, salvage)` 再以 `capacity - usedRiskSlots` 和真实单件槽宽解析 `fitQuantity/blockedQuantity`。`RunSession.getCombatOptions` 只转交战斗结果，`finishCombat` 只按回收解析结果写入六格货舱，记录实际放入数量，满舱时不伪报奖励。路线屏必须使用同一容量预览显示完整、部分或零装入；`findCraftingMaterialGoalForRoute` 命中内容来源后，仍只有 `fitQuantity > 0` 才允许标记配方推进，推进量为 `min(缺口, fitQuantity)`。安全槽占用不计入风险容量，保护物资释放风险格后预览应立即变化。`SpawnSystem` 从加权后的重复敌种池确定性抽取，`CombatWorld` 在真实击杀时计算经验数量与恢复概率。精英密封箱保留跨路线随机奖励身份，不再是家具配方可达的唯一来源。精英/Boss ID 不进入普通波次，Boss 关强制只保留 Boss 并回收电路核心。路线屏直接显示同一 `clearCargoId`，不能维护第二套“看起来更丰富”的文案。

`RouteDefinition.sceneTheme` 同时指定路线的程序化场景身份，`RouteSceneReadability.resolveRouteSceneProfile` 将其解析为底色、强调色和只含线/环/框的背景图元。当前 12 条路线各有唯一主题与几何标签；所有 profile 固定 `decorativeOnly: true / affectsCollision: false`。图元必须位于竞技场内，装饰线宽不超过 3，而冲锋与 Boss 预警使用 4～5；`CombatRenderer` 在掉落、炮塔、效果、敌人、弹丸、玩家和 HUD 之前绘制场景。渲染层不得从路线名称临时选颜色，也不得把装饰当作未建模障碍。

`RouteChoicePreview` 是路线威胁信息的单一派生边界。`resolveRoutePressure` 计算生命 × 速度 × 刷新的既有压力分数并冻结 `≤0.96 / ≤1.12 / >1.12` 三档；`RouteGenerator` 用它组装低/中/高三卡，路线 UI 只读取 `AppSnapshot.routeDecisionPreviews.pressureTier` 选文字和颜色。预览再次调用 `RouteEffects`，把后续普通刷新池压缩成 `enemyId + weight + share`，剔除计划精英以免污染普通比例；`eliteArrivalSeconds` 直接复用同一精英时机。`GameCoordinator.snapshot` 仅在 `screen=route` 时根据 `run.stage + 1` 与当前 `routeChoices` 原序生成候选预览；进入战斗后候选数组清空，并根据 `run.stage + run.route` 生成单个 `currentRouteBriefing`，再合并 `RouteSalvage` 的真实物资 ID、名称和数量。表现层只按 share 与既有敌人教学优先级挑出两项并联结玩家名称；文案固定称为“后续波次”，因为开场五敌仍走保护规则。Boss 结果只含 `boss: 100%` 且没有额外精英。`CombatWorld.snapshot` 另以 `eliteEncounter.state + arrivalSeconds` 裁决局内生命周期：路线没有有限精英计划为 `not-planned`，计划未成功生成前为 `scheduled`，实体存在为 `active`，成功生成后实体消失为 `resolved`；对象池拒绝不会提前翻转 `eliteSpawned`，HUD 不得只根据计时器猜测到场。`SpawnSystem` 只有在 `spawnAtEdge('elite')` 返回真实实体后才发布一次 `elite-spawned(enemyId,x,y)`，应用层原样转成 `elite.entered`；渲染和音频只消费该事实，失败重试不产生假警报。专项回归覆盖三档内容池、通讯阵列 3/7 远射与 2/7 支援、36.4/34.58 秒精英差异、无精英阶段、Boss 隔离、路线页一对一顺序、落地后候选清理、当前路线/阶段/回收物接线，以及精英生成拒绝重试、单次入场和清除四态。

`SpawnSystem.primeInitialEnemies` 不直接连续抽取五次完整权重：非默认普通关先从加权池中的非拾荒/冲锋类型抽取一个标志敌人，余下四个位置使用当前池允许的基础敌人；池中缺少某类时回退到真实可用类型。后续刷新才使用完整重复权重。路线压力矩阵固定三套 A1 构筑、11 条普通路线和三个种子，以 50ms 步长运行第二关完整时长；输入策略只读取快照中的敌人、冲锋阶段与敌方弹丸。安全栏要求全部 33 个“宠物 × 路线”组合各至少有一个存活种子，并要求全部 99 个样本至少击杀一敌，用于阻止任一路线稳定封锁某一合法构筑，不作为外部平衡验收替代品。

- 玩法核心禁止 `Math.random()` 和 `Date.now()`。
- 同种子、同输入应产生同一目标序列、敌人摘要、奖励候选和结算。
- 音频和粒子使用独立的非玩法随机或纯表现噪声。
- Bug 报告至少保存版本、种子、宠物、装备、路线和关键输入摘要。
- 测试必须证明消费战利品随机不会改变路线或升级候选，而不只是证明同一函数重复调用返回相同值。

`ExpeditionCraftingPreview` 是远征临时货舱与家园永久仓库的唯一预览边界。它接收已存物资、`CargoHoldSnapshot`、配方表和 Boss 稳定回收物，分别合并“现在撤离”与“Boss 胜利”的假设库存，只输出新增可制作家具 ID 和实际能放入的 Boss 物资数量。Boss 容量使用 `capacity - usedRiskSlots`，不得用总占用格数错误吞掉安全槽的独立容量。`GameCoordinator.snapshot` 每次重算该结果，所以 `cargo.protect` 成功后不需缓存失效逻辑；表现层只负责把家具/物资 ID 联结为玩家名称。

`RunSession.resolveCargoProtection(slotIndex)` 在 `settlement + pendingRewards=0` 下冻结目标副本，再调用 `CargoHold.secureCurrentItem`；成功返回 `CargoProtectionFeedbackSnapshot(cargoId, quantity=1, freedRiskSlots, remainingSecureSlots)`，失败只返回 rejected。堆叠拆分继续由 `CargoHold` 原子完成；两格物资面对一格安全槽、安全槽已满、已安全/越界目标都零修改。协调器成功时发布 `cargo.changed + cargo.protected`，把事实写入唯一 `SettlementRewardFeedbackSnapshot(kind=cargo)` 并请求 `ui.confirm`；失败不发事件且保留上一条成功反馈。`resolveCargoProtectionGuidancePresentation(CargoHoldSnapshot)` 是按钮可用性与原因文案的唯一表现解析：可执行时显示保护入口，容量为零时显示“安全槽已满”，最小物资仍过宽时显示“至少需要 N 格”，逐按钮显示“需 N 格、仅余 M 格”。撤离数量、Boss 容量和配方预览全部随下一快照重算，不新增缓存或第二套容量公式，也不改变安全槽容量、失败损失、物资槽宽或经济价值。

同一模块的 `resolveTrackedRecipeDecisionPreview` 把 `trackedRecipeProgress` 与上述远征预览组合为 `ready/missing` 的返航状态，以及 `already-ready/completed/progressed/blocked/unchanged` 的 Boss 状态。`HomeCraftingGuidance.resolveCraftingMaterialGoals` 合并永久仓库与当局货舱后返回全部缺料及内容表来源；`nextMaterialGoal` 只是其中第一项的兼容行动焦点。Boss 解析按奖励材料查找任意缺料，因此可以表达“核心已补齐、仍缺织物”，不会把后置材料进度误报为无关；路线页通过 `findCraftingMaterialGoalForRoute` 对任一匹配缺料标记实际推进量，当前候选全不匹配时明确降级说明。全部规则只比较权威材料 ID、剩余数量、新可制作差集和真实可装入 Boss 数量，不从家具名称或说明文案猜测。撤离 UI 的 Boss 时限读取 `StageDefinition.durationSeconds`，生命和十向弹幕读取 `EnemyDefinition`；长货物摘要只做按 ID 聚合和显示截断，风险/安全数量仍以 `RunSnapshot.extractionDecision` 为准。

`core/ui/TouchTarget` 冻结 `MIN_TOUCH_TARGET_HEIGHT=44`、`TOUCH_TARGET_VERTICAL_GAP=8` 和 52px 纵向中心步长。`UiKit.addButton` 用同一最小值兜底命中区；`FlowScreens` 的密封物资、装备候选、校准、替换、专精、超频、放弃、保护物资和路线按钮同时把可见高度提升到该值。重复校准、替换和保护入口必须通过 `resolveVerticalTouchCenter` 排列，纯规则 `touchTargetsOverlap` 验证相邻 44px 区域不重叠。不能以“视觉按钮 30px、透明命中 44px”作为验收，因为中心距不足时输入层倒序命中会让后注册按钮夺走触点。

## 7. 功能到模块的映射

| 玩家功能 | 核心模块 | 内容定义 | 应用/表现 | 必须测试 |
|---|---|---|---|---|
| 自动锁敌和攻击 | `core/combat`, `WeaponSystem` | `equipment.ts` | `CombatRenderer`, `CombatHud`, audio | 固定目标、失效换目标、伤害摘要 |
| 敌人行为可读性 | `EnemySystem`, `EnemyArenaBounds`, `EnemyReadability`, `EnemyArrivalReadability`, `resolveEnemyStackPresentations`, `StageEntryBriefingTracker`, `EncounterBriefingTracker` | `stages.ts`, `enemies.ts` | 关卡落地简报、七类程序化剪影、持续攻击者驻场、普通边缘入场方向、重叠层数点、具体威胁名称、首次遭遇短提示 | 每关一次/暂停冻结/新局重置、半径边界/贴边停火/冲锋例外、四边方向/0.85 秒失效/多方向摘要、90% 较小半径阈值/层点上限/零坐标修改、行为映射、轮廓互异、去重/排队/抢占、精英/Boss 层级、原预警保留 |
| 受击归因反馈 | `CombatWorld`, `DamageFeedback`, `CombatAttention`, `ThreatAssessment` | 伤害类型合同 | 八向场内箭头/原地双环、威胁区来源与方位、紧急预警抢占 | 八向、零距离、衰减、三级严重度、真实伤害记录、Boss/冲锋/敌弹竞争、过期恢复 |
| 三宠物规则 | 宠物规则系统或 `CombatWorld` 子系统 | `pets.ts` | 角色状态 HUD、特效 | 触发、失效、上限、装备联动 |
| 经验与回血 | Drop/Collect/Progression 系统、`CombatRewardFeedbackTracker` | 技能与掉落表 | 经验条、同源收束拾取、分级事实提示、升级脉冲、按奖励 ID 选择技能、恢复可用态与真实治疗波纹 | 溢出升级、提示优先级/暂停/跨关、奖励顺序、非法候选零副作用、重复提交拒绝、真实击杀到跨关属性变化、满血不消耗恢复、移除前坐标 |
| 六格装备 | `EquipmentLoadout`, `EquipmentSpecialization`, `EquipmentVisualReadability`, `LootResolver`, 实例级 `WeaponSystem` / `equipment-effect` | 装备成长表、返航解锁表 | 3+3 六格 HUD、安装/校准槽位、A/B 收益代价、稳定/超频 LV.5 双选、十种挂载轮廓、A/B 图形、超频危险环、研究进度 | 重复实例独立冷却、发现/校准双候选、锁池过滤、120 种子 LV.5 节奏、满槽、A/B 与 LV.5 原子流程、非法目标零副作用、40 态视觉、裂隙/贯穿/扇面/连锁、空槽稳定性 |
| 精英奖励 | 战斗掉落 + `LootResolver` + `DropReadability` | 敌人与战利品表 | 四类独立轮廓、拾取目标、价值加权收束反馈、装备/密封物资待处理状态机 | 生成、四类映射、优先级、反馈时长/音效、关卡截止时间、拾取一次、候选固定、密封物资满舱替换/放弃、结算 |
| 货舱撤离 | `CargoHold`, `RunSession`, `ExpeditionCraftingPreview` | 物资与家具配方表 | 货舱/安全槽/风险对比/最少单位替换/撤离与 Boss 制作预览/独立撤离结算 | 满仓、一格/两格候选、最少堆叠损失、安全槽隔离、放弃、保护后动态空位、新配方差集、Boss 物资装不下、撤离、失败、胜利、单次提交、结果互斥 |
| 区域路线 | `RouteGenerator`, `RouteEffects`, `RouteChoicePreview`, `RouteSalvage` | 路线、阶段与货舱快照 | 三卡路线屏、后续波次比例、精英时机、稳定回收名称、容量可装量、战斗 HUD | 固定派生种子、路线/回收物去重；每组三卡各含低压、中压、高压一项；128 局覆盖全路线；压力同源、敌群权重/比例、经验/恢复、精英时机、空/部分/满容量、一格阻挡两格物资、安全槽释放、配方星标与 Boss 隔离 |
| 局内目标反馈 | `CombatObjective` | 关卡/Boss 合同 | HUD 目标文本、全局进度条 | 普通生存进度、精英可选奖励、Boss HP/阶段、超时失败 |
| A1 兼容家园存档 | `HomeModel`, `ProfileState` | 家具表 | 无运行时入口 | 旧固定槽位读取、迁移、损坏回退；不得绕过 H2 编辑事务写入 |
| H1/H2 家园房间、双布局与多宠物 | `HomeCoordinator`, `HomeDialogue`, `HomeLayoutSlots`, `HomeAtmosphere`, `HomeRoomStyle`, `HomeCraftingGuidance`, `RoomModel`, `FurnitureInventory`, `TrophyCollection`, `PetHomeAgent` | 房间、舱装、家具、家具/社交短句、行为/动画表 | 双槽、里程碑舱装、氛围灯光、配方追踪/路线星标、家具使用高亮、多 Sprite/气泡、双宠物会合和动态命中区 | v5→v6→v7→v8、舱装门槛/回退、追踪合法性/自动清理、槽位独立、草稿隔离、氛围、三代理、预约/占用、对白优先级、社交确定性/玩家优先、重启恢复 |

## 8. A1 实现顺序

### T0：冻结产品合同

- 确认 A1 阶段节奏、正式工作名和 A1 内容清单。
- 为关键流程写产品链路测试，先证明当前缺口。
- 禁止继续增加 A2 内容。

### T1：规则与状态闭环

- 审计命令、事件、快照与领域状态是否一一对应。
- 冻结六格装备、待处理奖励、货舱和撤离的非法状态。
- 补齐 runSeed 与独立随机流。

### T2：三条核心产品链

1. 构筑链：击杀 → 经验 → 升级 → 技能 → 战斗变化。
2. 装备链：精英 → 实体箱 → 选择 → 六格处理 → 行为变化。
3. 撤离链：物资 → 满仓取舍 → 安全槽 → 撤离/深入 → 永久仓库。

### T3：三宠物和 Boss 检验

- 猫、犬、兔规则各自能在战斗中被看见并改变至少两类装备。
- Boss 至少拥有两种可读攻击和一次阶段变化，用于检验单体、清群、机动与生存构筑。

### T4：Cocos 表现与设备证据

- UI 只读统一快照。
- 关键掉落、弹丸、预警、装备与宠物剪影可读。
- 实际音频、Web 构建、移动视口和真机证据齐全。

### T5：家园陪伴切片

- 仅在 T4 的战斗垂直切片完成首轮打磨后开始。
- 按 [`HOME_MODE_SPEC.md`](./HOME_MODE_SPEC.md) 依次实现房间合法布局、家具/战利品陈列、单宠物状态机，再扩展到三代理独立行为、焦点和家具预约。
- 家园核心继续遵守命令、事件、快照和表现层隔离，不把 Cocos 动画节点写入存档模型。

## 9. 测试结构

### 纯 TypeScript 单元测试

- 数值边界、状态转换、对象池、敌人 AI、武器、角色规则。
- 六格装备、奖励候选、货舱、路线、公平性和存档迁移。

### 产品链路测试

- 只能通过公开命令驱动，通过快照断言结果。
- 禁止直接修改领域字段制造测试前置状态。
- 至少覆盖构筑、装备、撤离、家园四条链。
- 装备奖励测试必须覆盖 `added`、`merged`、`replace`、`specialize`、`maxed` 和显式放弃；替换与放弃后分别断言旧槽变化或完全不变，并确认 `reward.resolved` 只出现一次。
- 撤离链必须从同一个第二关检查点事实出发，分别验证：立即撤离提交全部、继续后 Boss 失败只提交安全槽、继续后胜利提交全部；每条分支都要验证永久仓库只写入一次。
- `CargoHoldSnapshot.usedRiskSlots` 与 `usedSecureSlots` 分别服务普通舱和安全槽显示；总占用 `usedSlots` 不能冒充普通舱占用。

### 固定战斗场景

- 单目标远距、密集清群、近身压力、远射预警、精英奖励、Boss 阶段。
- `StageDefinition.enemyKinds` 中的 `elite` / `boss` 只表示特殊遭遇资格，普通波次必须过滤；计划内精英只有在对象池成功取得实体后才标记已生成，容量不足时下一帧继续尝试。
- Boss 场景使用固定种子和固定 20ms 步长，分别断言 `aimed-shot` 锁点预警、阶段事件、`radial-burst` 十向弹幕，以及单体/清群伤害与机动/生存承伤差异。
- 伤害归因必须在碰撞发生时由核心写入，弹丸创建时就冻结攻击模式、来源敌人与装备实例，禁止界面按坐标反推。`CombatSnapshot` 暴露最近受击、按来源累计的威胁表及每个装备实例的有效伤害/命中/击杀；有效伤害以目标当前生命为上限，不能累计过量伤害。护盾防护同样由核心在受击瞬间计算：对当前生命分别应用“完整构筑”与“移除装备减伤及其直接过载联动”的结果，差额才写入 `preventedDamage/mitigatedHits`；无敌帧、宠物和技能的基础减伤不能算给装备。`StageRecordSnapshot` 对胜利和失败场次都保留最终一击、主要威胁与装备贡献；失败分支还必须在 `CargoHold.onDefeat()` 清空风险物前冻结 `securedCargoRetained/riskCargoLost`，不能从清空后的货舱反推。`DefeatReview` 只按主要威胁与不同的致命招式映射走位或清怪建议，相同来源去重、缺失来源诚实回退，不改变战斗数值。`EquipmentContribution` 只负责确定性排序和占比，表现层按 `instanceId` 联结六格；护盾不进入攻击占比，只显示真实挡伤与次数。
- `BossPhase.resolveBossPhaseFromIndex` 把内容表两个阈值产生的 `phaseIndex 0/1/2+` 唯一映射为 `phase-one/phase-two/phase-three`；`EnemySystem` 写入敌人状态，`CombatWorld` 再从同一索引生成 `BossSnapshot`。活动 Boss 不允许两份阶段推导；实体已释放时 Boss 关快照明确为 `defeated`。`resolveBossPhasePresentation` 为四态提供中文标签、状态词与行动提示，目标和 HUD 共用；渲染层只用阶段选择体色与近身警戒环，不改变碰撞、攻击或随机流。
- `CombatRewardFeedbackTracker` 消费公开 `boss.phase-changed`，复用 `BossPhase` 文案生成 2.2 秒、优先级 6 的 `boss` 横幅；同标题活跃时去抖，低优先级经验/治疗/战利品/升级/技能不能覆盖。UiRouter 只在真实 `combat` tick 推进该时钟，因此暂停冻结。`CombatRenderer` 从同一事件及最新快照定位 Boss，生成阶段 2/3 不同半径与颜色的扩散脉冲；它属于表现状态，不进入快照、存档或随机流。音频将一次性 `combat.boss-transition` 与重复招式 `combat.boss-phase` 分离，前者优先级 9、单并发，程序化回退使用不同频率与波形。
- `DamageFeedback` 只读 `CombatSnapshot.player/stats/lastDamage`，用当前玩家坐标减去核心在受击瞬间冻结的来源坐标，输出单位方向、八向中文标签、近零距离双环、正常/重伤/危急严重度和 1.6 秒线性衰减。`CombatRenderer` 与 `CombatHud` 必须消费同一个结果；前者只绘制箭头或双环，后者通过 `CombatAttention` 决定是否显示具体来源、实际伤害和方位。左上主 HUD 固定三行，不再通过追加“最近受击”制造第四行裁切。历史来源可能已消失，表现层不得通过当前敌人列表重新寻找或吸附。
- `ThreatAssessment` 只读 `CombatSnapshot`，按 Boss 预警 → 冲锋蓄力 → 冲锋突进 → 重装震地 → 紧急来弹 → 支援召唤 → 普通来弹选择一个确定性的最高优先级提示；同优先级先比较剩余时间、再比较玩家距离和实体 ID。敌弹分支以 `relativePosition · velocity` 排除远离弹丸，用速度投影求最近接近时刻，再以玩家半径、弹丸半径和 10px 预警余量验证碰撞走廊；只保留 1.6 秒窗口，实际相交时用二次方程求首次接触，近失则使用最近接近时刻。候选数量只统计这些真实来弹，最早项把稳定 `projectileId` 写入结果，≤0.65 秒先返回 `urgent`；没有紧急来弹时，`summon-windup` 以真实支援兽 ID 和剩余时间返回限时 `urgent`，其后才返回 `active` 普通来弹。`CombatAttention` 统一执行 `urgent threat > damage feedback > active threat`，保证过去伤害不吞掉限时打断、支援提示不遮住立即碰撞的来弹，同时让普通来弹不永久吞掉伤害归因。HUD 只翻译最终结果为行动语言；`CombatRenderer` 也读取这一最终结果，仅给匹配 ID 绘制一层琥珀或两层危险警戒环，不能独立重算优先级、改变敌人状态或高亮整片弹幕。
- 支援召唤由 `EnemySystem` 的显式 `support -> summon-windup -> support` 状态转换拥有。内容表声明 `summonInterval=4.6 / summonWindupSeconds=0.8 / summonLimit=1`；运行时 `summonCount` 只在 `CombatWorld.spawnEnemy` 实际成功后递增。进入蓄能时用增援定义半径加 12px 安全边距钳制并冻结 `telegraphTargetX/Y`，期间不移动、不射击；完成后尝试在同一点生成，容量拒绝只设置 0.35 秒安全重试且不消耗名额。支援兽被击破会自然释放其状态，不存在延迟任务。快照复用 `EnemyPhase/telegraphRemaining/telegraphTarget`，渲染器绘制支援身份色双环；`ThreatAssessment` 从同一快照返回 `support-summon` 与精确 `enemyId`，HUD 显示“集火支援兽，完成前打断”，不建立表现计时器。
- 三种普通敌人预警 cue 分别为 `combat.charger-warning / combat.slam-warning / combat.summon-warning`，全部位于 SFX 总线、priority=7、maxConcurrent=2，同类 cooldown 分别为 0.24/0.3/0.3 秒；Boss 招式 priority=8，因此并发已满时仍可替换普通预警。程序化回退分别使用 275Hz square、105Hz sawtooth、560Hz triangle，避免无正式素材时退化为同一种声音。`AudioBus` 负责冷却与替换，事件不进入快照、存档或随机流；固定双模拟必须证明消费和积压事件产生完全相同的 `CombatSnapshot`。
- 重装震地由 `EnemySystem` 的 `approach -> slam-windup -> slam-recover -> approach` 状态转换拥有。`EnemyDefinition` 明确 `triggerDistance=150 / slamRange=118 / slamDamage=14 / slamWindupSeconds=0.9 / slamRecoverSeconds=1 / slamCooldownSeconds=3.6`；进入预警时把敌人当前位置冻结到 `telegraphTargetX/Y`，同时把权威范围写入 `telegraphRadius`。蓄力与恢复期间均不移动；结算帧只以玩家中心和冻结圆心的距离判定，命中通过 `CombatWorld.damagePlayer` 写入独立 `juggernaut-slam` 来源。`ThreatAssessment` 在冲锋之后、普通来弹之前选择最早震地，`CombatHud`、`CombatRenderer`、`DamageLabels` 与 `DefeatReview` 只消费该快照和来源。固定场景必须证明站桩命中、离圈完全规避、圆心冻结、恢复窗口和中文归因。
- `DropReadability` 只读掉落类型、玩家生命、距离、掉落寿命和关卡剩余时间，统一返回玩家名称、轮廓、颜色语义、拾取时长/音效及一个拾取目标。低血恢复优先于非临期高价值物，进入最后 8 秒的高价值物优先于非临期恢复；同级按距离、截止时间和稳定 ID 排序。普通经验不产生持续 HUD 提示，表现层不得另写一套优先级。`drop.collected` 必须携带被移除实体的 `dropId/dropKind/x/y`；`CombatRenderer` 用该事实从原坐标绘制同色同轮廓收束并飞向当前玩家，`UiRouter` 从同一表现合同请求音效。只有领域层实际发布 `player.healed` 时才画玩家处修复波纹，满血未消费不得制造成功假象。
- `CombatRewardFeedbackTracker` 只消费 `experience.gained / player.healed / reward.pending / level.up` 事实，固定执行“升级 > 装备箱/密封货物 > 治疗 > 普通经验”。低优先级事件不得覆盖仍有效的高优先级解释；提示只由战斗表现时钟递减，所以暂停期间冻结。同一 `runSeed:stage` 重建界面不得清除，新关或新远征必须清空。`level.up` 同时驱动玩家处升级脉冲和高于普通拾取的 `combat.level-up` 音效，不修改经验、等级、技能奖励或结算时机。
- `EnemyReadability` 以 `EnemyId` 映射玩家名称、行为角色、唯一剪影、颜色语义、威胁提示和普通/精英/Boss 层级。测试必须逐项对照 `EnemyDefinition.behavior`，避免美术合同与实际 AI 行为分叉；`CombatRenderer` 只按该剪影键绘制，冲锋锁线与 Boss 攻击预警继续读取权威快照，不得被轮廓重构替换。
- `EncounterBriefingTracker` 是不持久化的表现状态，只观察 `runSeed` 与 `CombatSnapshot.enemies`。它在同一远征内按敌人类型去重，同帧发现按 `briefingPriority` 排队，高于当前类型的精英/Boss 可抢占；被抢占的当前类型必须重新入队，待高层提示结束后按优先级以完整时长恢复，避免已经写入 `seen` 的教学永久丢失。普通提示 2.8 秒、精英/Boss 3.4 秒且不暂停模拟。跨关沿用已见集合，新 `runSeed` 原子清空当前项、队列和集合；HUD 不得自行维护第二套去重表。
- `StageEntryBriefingTracker` 使用 `runSeed:stage` 作为一次性键，首次更新返回完整 2.4 秒窗口，之后只按非负 delta 消耗；同键完成后即使路线表现数据改变也不重启，新关、新远征或显式 reset 才重启。`UiRouter` 从 `ACTIVE_EXPEDITION` 取阶段名称/目标时限，从 `currentRouteBriefing` 取压力和稳定回收物，在战斗更新路径先请求落地简报；有结果时不调用 `EncounterBriefingTracker`，避免教学在不可见期间被计时或标记。暂停状态不进入战斗更新路径，所以两个表现计时器同时冻结，但 `CombatSimulation` 的时钟规则不因此改变。
- `EnemyState.telegraphTargetX/Y` 是 Boss 与冲锋共享的权威预警目标。冲锋进入 `windup` 时冻结目标，`dash` 只朝该点移动，持续时间取内容表下限与“到达锁点所需时间”的较大值；渲染器只读同一目标画轨迹和落点。固定场景必须证明最大触发距离站桩受击、横移减伤，精英突进也归因为 `charger-dash`。
- 电弧即时攻击在第一次扣血前冻结首目标 ID 与坐标：即使首目标被本次伤害释放，`arc-discharge` 仍连向该真实命中点，不得在事件发布时从剩余敌人里寻找任意 `hitIds` 成员替代。若首目标死亡，主目标清理优先于表现登记，不能留下幽灵角标。
- Boss 预警开始时由核心记录目标坐标；预警结束后按该坐标发射。表现层不得在每帧把锁线重新吸附到玩家当前位置。
- `CombatObjective` 必须从同一 `CombatSnapshot` 解析过关目标：普通关以时间推进并说明存活即完成；精英只能标成额外奖励；Boss 以生命损失推进，显示阶段与剩余失败时限。HUD 文字和场景进度条不得各自重算另一套规则。
- Boss 关卡只能由初始生成逻辑创建一个 Boss；Boss 存活期间普通波次生成器必须停止，Boss 死亡后也不得自动补生。大体型敌人出生点按自身半径收边，保证完整碰撞体位于战场内。
- 宠物规则场景必须断言真实伤害、射击数量或承伤结果，并检查 `pet.rule-triggered`；只断言计量条大于零不算收益证明。
- `PET_LOADOUT_GUIDANCE` 是三只 A1 宠物开局说明和规则装备集合的唯一内容入口，逐项声明 `trigger/payoff/tradeoff/supportedEquipmentIds/recommendedEquipmentIds`。`supportsPetRuleEquipment` 同时供 `CombatWorld` 的猫伤害、猫触发与兔重复攻击判定，以及选择页的“联动”标记使用；犬的护盾/炮塔分支继续各自执行吸收与命中语义，但 UI 集合同样只来自该表。`resolvePetLoadoutCoverage` 对唯一选择 ID 派生 `empty/inactive/partial/full + supportedCount`，表现层据此显示 0/2、1/2 或 2/2，不自行按装备类别猜测。宠物卡展示同表触发、收益、代价和两件推荐；装备页联结 `EquipmentDefinition.description/tradeoff` 展示已选项的真实功能与成本。专项测试覆盖三宠物内容完整性、准确支持集合、推荐至少含一件规则出口、重复 ID 防膨胀、零/单/双联动，以及猫与兔标记装备的真实触发和未标装备静默。
- `pet-loadout-balance-matrix.test.ts` 将每只 A1 宠物拆成 `full/partial/inactive` 三组开局构筑，在第一关、低压路线和三个固定种子下使用同一躲避策略。所有九组必须存活并产生击杀；非联动组必须保持零就绪/收益事件，联动组必须在种子集合中实际触发；由 `recommendedEquipmentIds` 反查的三组推荐还要求平均击杀不少于 30，并在每个种子中至少产生一次规则就绪事实。犬的默认组合据矩阵改为炮塔 + 连弩，炮塔每四次命中后的过载弹倍率为 2.25；护盾 + 炮塔仍是完整规则覆盖样本，但不因“2/2”被误称为推荐。第二关平衡继续由获得真实技能后的 `route-balance-matrix` 负责。
- `CombatWorld.updatePetRuleReadyState` 把计量跨满从收益触发中分离：只有 `equipmentInstances` 中存在 `supportsPetRuleEquipment` 出口时才锁存并发布一次 `pet-rule-ready`，掉回未满后才允许下一次；`PlayerSnapshot.petRuleReady` 使用同一出口门槛。应用层映射为 `pet.rule-ready`，表现层绘制 0.68 秒双环/四向脉冲但不请求收益音效。猫仍保持 42%/秒、约 2.4 秒、击杀后 45%/1.25 秒原规则，避免为了首战提示改变第二关击杀、掉落和路线时序；真实 `pet.rule-triggered` 仍由攻击或承伤收益发生时独立发布。
- 固定种子和输入序列，输出关键摘要供回归比较。
- 复现摘要必须在同一快照上逐字节稳定，包含构筑、全部随机流、战利品抽取数、输入帧/摘要及逐关结果；v2 的逐关记录增加 `cargo=保留/损失`，v3 再增加每关性能四元组和跨关汇总，避免调试报告丢失风险决策或容量压力。复制成功、权限拒绝后的浏览器回退、无剪贴板平台失败三条路径都要测试。
- 正常三战流程不得用 `run.skip-stage` 代替战斗：通过公开 `combat.move` / `combat.tick`、邻近拾取、奖励处理、路线选择和撤离决策，按 42/52/96 秒合同实际推进；必须在 Boss 死亡后进入胜利结算。猫、犬、兔分别从正常选角/两装备入口完成三战，至少触发一次自身规则，并验证第二关撤离点、三份 cleared 报告和最终物资只入库一次。
- `run.skip-stage` 与 `run.restart-stage` 是自动测试夹具命令，不属于玩家控制合同；正式 `InputAdapter` 不得把任何键盘、鼠标或触控输入映射到它们，HUD 也不得宣传调试快捷键。架构守卫会阻止这两个命令重新接入玩家输入。
- 永久记录需要真实时间时通过 `ClockPort` 获取；浏览器运行使用 `RuntimeClockAdapter`，固定场景注入可复现时间。应用层和核心层不得直接调用 `Date.now()`，因此同一测试输入不会仅因墙钟变化产生不同战利品存档。

### Creator/设备验证

- Preview 控制台、PC 输入、移动安全区、触控取消、多指干扰、音频并发。`PointerRelease` 已把触摸所有权与释放语义从 Cocos 事件中抽离：只有捕获手指能结束手势，第二根手指和合成鼠标事件不得抢占；`TOUCH_CANCEL` 对战斗移动只归零，对家具拖拽只能调用 `onCancel`，绝不能退化成点击或放下。纯规则回归不替代真机系统手势测试。
- 记录帧率、峰值敌人/弹丸、对象池拒绝数和内存。核心已将每关的 `CombatPerformanceSnapshot` 冻结进 `StageRecordSnapshot`：跨关峰值取最大值，对象池拒绝数跨关求和，并随结果页复现摘要一同复制；即使战斗模拟器已释放也不丢失。帧率与内存仍需 Creator/设备实测。
- 当前证据（2026-08-11）：Creator 3.8.8 已分别生成 Web Desktop 与 Web Mobile 调试构建，退出码均为 36；1280×720 PC 首屏及 896×414 PC/移动模板已检查标题、整备、路线、撤离与 Boss 战，页面控制台无错误。
- 本轮真实构建验证已修复 HUD 顶部裁切、路线标题重叠、空白威胁面板、Boss 重复生成和大体型敌人边缘裁切；锁定射击连线、阶段名称和预警倒计时在 896×414 可读。
- 以上只是部分设备证据，不替代 Android 真机、触控取消/多指、真实音频、持续帧率/内存/对象池，以及不使用调试跳关的正常完整一局。

## 10. AI 任务合同

每个任务必须包含：

```text
来源章节：
玩家可观察结果：
当前事实与缺口：
允许修改文件：
禁止修改文件：
Given/When/Then 验收：
验证命令与固定场景：
需要提交的截图/录像/摘要：
发生冲突时的停手条件：
```

任务不得使用“完善战斗系统”“完成 A1”“增加更多内容”等无法独立验收的描述。

## 11. 2026-08-11 当前代码基线

- 当前基线以工作区实现与本节验证记录为准；未把进行中的改动误写成已发布提交。
- 命令、事件和快照已覆盖经验、技能、六格装备、待处理奖励、货舱和撤离等核心合同。
- 精英装备/物资掉落、三宠物状态、战斗 HUD、输入、音频适配与 Cocos Web 构建已有近期实现。
- `npm run test:cocos-core` 当前通过，包含宠物规则、单 Boss 生成、Boss 锁定射击/环形爆发、构筑差异、撤离三分支与 Cocos 运行时类型检查。
- 完整 `npm test` 被本地生成的未跟踪文件 `cocos/settings/v2/packages/cocos-service.json` 触发架构守卫而中止；这不是玩法测试失败，处理该本地文件前不得擅自删除或提交。
- 当前不能仅凭自动测试宣布 A1 已验收；仍需按 A1 规格完成正常流程、Creator、设备、性能和外部试玩证据。
- 正常三战产品链已延伸到家园与下一局：Boss 胜利入库、纪念灯、首次宠物通关徽章与 Boss 核心解锁、布局提交、完整协调器重建恢复以及第二次 `run.start` 均只经过公开命令；第二关立即撤离分支另行证明首次返航航标解锁与重载。回归同时断言仓库、收藏与运行序号不会重复提交。

H1 家园当前已覆盖网格与墙面锚点、布局事务、唯一家具实例、永久战利品与展示引用、持久居民宠物、确定性宠物状态机、公开命令/事件/快照以及 `ProfileSave v8` 持久化。`homeResidentPetId` 是跨启动事实，只接受已解锁宠物；旧存档由 `ProfileState` 回退第一只已解锁宠物，成功远征则把返航宠物设为居民并同步运行时代理。`HomeSceneProjection` 负责横向剖面/轻俯视的双向坐标转换，点击与拖放最终都只提交网格或墙锚命令；`UiRouter` 在家园页面逐帧发送 `home.tick`。`HomeActivityGraph` 从已提交布局为每个可交互家具实例派生稳定 ID 和相邻坐标，并把端点接入房间静态主干；`HomeRuntimeSnapshot.activityPoints` 是宠物状态与表现投影共用的位置真相，`interactions` 则按家具实例提供浏览动作。`HomeSceneInteraction` 从最新快照派生宠物和家具屏幕命中区，`UiRouter` 每帧替换 `InputAdapter` 的动态区域；普通 UI 按钮优先、房间内部宠物优先于家具。家具点击始终提供实例选择反馈，只有可交互且宠物不忙时才复用 `home.pet-use`；宠物点击复用 `home.pet-react`，编辑和工坊不注册这些区域。家具布局只能经 `home.edit-begin` 开启草稿，再由预览、放置/移动/旋转/撤回和 `home.edit-commit` 原子提交；旧 `home.place/home.remove` 固定槽位指令已退出公开 `GameCommand`，即使由外部脚本注入也不会写档，`HomeModel` 与 `placedFurniture` 字段只承担旧存档读取兼容。`HomeFurnitureDetails` 只读取已提交的活动房间，把实例、家具定义、展示引用与永久记录联结成名称、说明、逐槽占用、来源和稳定 UTC 日期；未显式选槽时仍优先解析所选实例的第一个空槽，实例已满才使用第一个占用槽。`HomeScreenState.selectedDisplaySlotIndex` 是会话级操作焦点：多槽家具显示“操作槽 N/总数”，切换后 `resolveHomeTrophyActionTargets` 必须优先返回该实例该槽的空位、替换和取下目标，不得因其他槽先空或先占用而回退；切换家具、布局或编辑链时清空，不进入 `ProfileSave v8`。槽选择行与返航/新家具指引分别使用 y=88/36 的 44px 命中区，保持 52px 中心步长。浏览 UI 的展示、替换与取下是三个独立语义；`HomeScreenState.selectedTrophyId` 只保存本次界面的待陈列选择，不进入永久存档，并在每次渲染时对权威待陈列 ID 列表校正。收藏册直接设置指定待陈列项；空槽展示后清空，替换后选回换下收藏，取下后也选回该收藏。`HomeCoordinator` 只允许操作已提交家具的真实槽：`home.trophy-display` 拒绝占用槽，`home.trophy-replace` 必须命中占用槽并发出带新旧战利品、实例和槽位的 `home.trophy-replaced`，`home.trophy-remove` 精确取下；失败或不可见实例都不产生假事件。编辑草稿不能改变运行时端点，也不能接受 `home.pet-use`；提交后重建图，撤回目标时 `PetHomeAgent.setRoom` 安全清空失效路线。`PetHomeAgent.requestUse` 在可访问活动点图上用 BFS 建立分段路线，`targetPointId` 是下一站、`destinationPointId` 是最终家具；行走/反应期间拒绝重入。点击反应只在 `PetHomeAgent.react()` 接受时递增运行时 `reactionCount`，`HomeCoordinator` 从内容表选择短句，`HomeRenderer + HomeHud` 共用宠物投影绘制气泡背景和文字；`react` 结束或重载时文本为空，ProfileSave 不保存对话进度。`HomePetAnimationSetDefinition` 声明五个基础状态加家具 `play` 剪辑、96×96 画布、锚点、方向模式、FPS 和图集键；`PetHomeAgent.stateElapsed` 是循环剪辑的状态本地时钟，`HomePetAnimation` 将状态/朝向解析成稳定帧键、镜像与姿态，`HomePetVisual` 是未接正式图集前的程序化适配器。`HomePetSpriteAdapter` 一次加载宠物 `SpriteAtlas`，按合同枚举并校验全帧，全部存在才原子切换；加载中、失败或少帧始终隐藏 Sprite 节点并保留程序化表现。基础剪辑缺失显式回退 `idle`，家具 `play` 缺失回退 `observe`，未来宠物获得自身图集键而不会冒用 A1 资源。`FURNITURE_RECIPES` 只引用真实物资表，`ProfileState.craftFurniture` 先验证全部成本，再扣除并创建唯一实例；编辑失败原因通过运行时快照返回，而不是由 UI 猜测。正式 Sprite 帧、视角冻结和 Creator 移动设备验收尚未完成。

`HomeTrophyCatalog` 把全部内容定义与 `trophyRecords/trophyDisplays/furnitureInstances/layoutSlots` 联结成 `locked/available/displayed` 三态卡片。内容表新增 `unlockHint`，所以锁定条件不由 UI 猜测；获得日期复用 `formatHomeTrophyDate`；已陈列位置从真实实例解析家具名称，并扫描两个布局槽列出包含该实例的布局。已获得但内容定义缺失的旧记录追加到目录末尾，不因版本差异消失。`HomeScreenState` 独立保存 `collectionPage`，每页三项；打开收藏册保留当前家具与收藏选择，方便“先选家具，再选收藏”，但 `HomeSceneInput` 在 `collection` 面板返回空命中区。待陈列卡只更新界面选择并返回生活面板；已陈列卡携带精确实例和槽位，仍调用 `home.trophy-remove`，没有第二条持久化入口。`orderHomeTrophyRecords` 让收藏册、结算和返航指引共用内容顺序，三件里程碑始终先于普通路线纪念物，未知旧记录保持末尾原顺序。专项回归覆盖三态、真实解锁提示、UTC 日期、家具/槽位/布局位置、14 件五页、精确取下、永久记录保留和未知旧记录兼容。

路线纪念物从战斗事实进入既有 `TrophyCollection`，不新增第二套收藏存档。`StageRecordSnapshot` 增加必填 `routeId`，`RunSession.finishCombat` 在胜败两类记录创建时都冻结当前路线，复现摘要同步输出 `stage/routeId`；失败记录因此可诊断但不自动奖励。`GameCoordinator.recordSuccessfulRun` 只在合法 `extracted/victory` 事务中收集 `outcome=cleared` 的唯一路线，通过 `findHomeTrophiesForRoute` 解锁十一条普通路线对应的 `sourceType=expedition` 纪念物；`boss-core` 没有该定义，继续使用独立 Boss 核心。`HomeTrophyVisual` 将 `route-<sceneTheme>` 解析为十一种 `signalGlyph`，`HomeRenderer` 在同一信号菱形内绘制货运轨、裂隙、陨坑、培养体、通讯走线、反应堆、灰层、冰裂、泊位、峡谷和信号环。内容表为每件纪念物提供三身份回忆。重复路线由收藏 ID 去重，不修改路线生成、回收物、属性或收益。

`RoomModel` 在 `beginEdit` 时创建空的运行时撤销栈与重做栈，并在每次合法草稿变更前保存深拷贝；放置、真实移动、旋转和收回共用该边界。移动到同一归一化位置返回 `ok=true, changed=false`，因此 `HomeCoordinator` 不增加历史、不发 `home.layout-changed`，也不把无变化拖放报告成产品变更；验证失败与运行时预览同样不入栈、不清重做。`home.edit-undo` 把当前草稿压入 redo 再恢复最近 undo，`home.edit-redo` 对称地把当前草稿压回 undo 再恢复 redo，分别发出 `action=undo/redo`；任何成功的新修改都会清空已分叉的 redo。快照通过 `editHistory.canUndo/depth/canRedo/redoDepth` 驱动两个按钮，不由 UI 自行记录命令。两栈上限各为 64，超过后移除最早检查点；`commit/cancel` 原子清空，`ProfileSave` 不包含任何历史字段。由于草稿历史操作不调用 `commitLayout`，家具 `assignedRoomId`、`TrophyCollection` 和 live `HomeActivityGraph` 均保持不变。专项回归覆盖双向对称、分支清理、非法/无变化/预览隔离、逆序放置、精确移动/旋转、带收藏家具收回恢复、两侧 64 步边界、提交、取消、离开和完整重载。

桌面快捷键通过纯规则 `HomeEditShortcut.resolveHomeEditHistoryShortcut` 解析，不让 `InputAdapter` 自己维护第二份编辑状态。`UiRouter` 只向输入层提供当前 `HomeRuntimeSnapshot.mode`；仅 `screen=home + mode=edit + Ctrl` 时，Z 解析为 undo，Y 或 Shift+Z 解析为 redo。输入层用 held-key 集合标记重复 keydown，重复事件返回空；合法快捷键先调用 `clearPointer`，使活动拖拽走现有 `onCancel → home.furniture-preview-clear`，再派发正式历史命令并刷新页面。普通按键、非编辑页面与移动触控不受影响，玩家侧仍不存在跳关或免费重开键。

家具拖动预览继续使用同一领域边界，不在表现层复制摆放规则。`InputAdapter.onMove` 把地面反投影格或墙面最近锚点通过 `home.furniture-preview` 送入 `HomeCoordinator`；协调器调用 `RoomModel.previewPlace/previewMove`，把候选位置、`valid` 和精确失败原因放进运行时 `placementPreview`。预览命令不调用 `syncScreen`，避免逐帧重建点击区取消当前拖拽；`UiRouter` 原有逐帧家园渲染会让 `HomeRenderer/HomeHud` 立即读取快照，分别绘制绿色/红色半透明家具、冲突叉号和原因文字。相同预览去重，且不修改 draft、undo/redo history、事件、ProfileSave 或 live 活动图。`home.furniture-preview-clear`、实际落下、撤销/重做、提交与取消负责生命周期清理；实际落下仍走原有 `home.furniture-place/move`，所以预览成功不等于提前提交。专项回归覆盖地面/墙面合法候选、重叠、越界、无墙锚、零草稿/历史/事件/持久化副作用、重复格去重以及取消、撤销、重做、落下和重载清理。

顶层 `GameCoordinator.isHomeCommand` 必须转发全部 `HomeCommand` 变体。当前 `HOME_COMMAND_TYPES` 使用 `satisfies Readonly<Record<HomeCommand['type'], true>>` 建立编译期穷尽表；新增、删除或拼错任一变体都会编译失败，运行时判断只查询该表。它已覆盖 `home.edit-undo/home.edit-redo/home.furniture-preview/home.furniture-preview-clear`，并由使用真实 `GameCoordinator` 的回归证明，不再用直接调用子协调器冒充产品入口。导航同样由顶层收口：当 `screen.open` 从 home 前往 title 或 pet-select 且房间正在编辑时，先派发一次既有 `home.edit-cancel`、收集事实事件，再改变页面；不写存档。同屏打开 home 不触发该保护。`HomeScreenState.resetForExit` 清除面板、页码、家具与收藏选择但保留纯视图偏好，避免返回后出现与领域状态不一致的临时 UI。按钮只负责显示真实 dirty 状态和准确去向，安全性不能依赖特定按钮回调。

`RoomModelSnapshot.dirty` 是草稿持久化需求的唯一事实，不从 `undoDepth` 或 `redoDepth` 推断。比较覆盖有序 placements 的全部耐久字段，所以移动后原样移回可得到 `dirty=false, undoDepth=2`，下一次撤销仍能回到中间位置。`HomeRuntimeSnapshot.editHistory` 同时公开 `canUndo/depth/canRedo/redoDepth/dirty`：表现层用双向深度展示回退能力，用 dirty 决定警告及“保存/完成”文案。`HomeCoordinator.commitLayout` 在 commit 前捕获 dirty；干净事务仍调用 `RoomModel.commit` 关闭编辑、清空双向历史并发出事实事件，但跳过库存归属、收藏解绑、布局槽写入、活动图重建和持久化请求。脏事务保持原有原子提交并只返回一次 `persist=true`。专项回归比较存储写入次数与完整存档字符串，覆盖初始干净、真实移动、净零两步移动、撤销/重做往返以及脏提交一次写入。

H2 在上述边界内把单代理扩展为最多三代理：`homeResidentPetId` 继续保存当前交互焦点，`HomeRuntimeSnapshot.focusedPetId/pets` 是运行时多宠物事实，兼容 `pet` 指向焦点。`HomeCoordinator` 为每个身份保留独立代理和随机流，逐帧更新并从其他代理的当前位置、下一目标和最终目标计算预约；`PetHomeAgent` 区分可穿行主干与可占用目的地，因此中央节点不会形成路径死锁，家具端点仍严格单宠物占用。`home.pet-react/home.pet-use` 的可选 `petId` 允许场景精确路由，省略时继续指挥焦点。宠物动态命中先发送 `home.pet-select`，再按同一命中快照的 `canReact` 决定是否发送 `home.pet-react`；因此行走/冷却只抑制反应，不能吞掉焦点选择，下一次家具命中会自然使用刚选中的 `home.pet`。`HomeSceneProjection/HomeSceneInteraction/HomeRenderer/HomeHud` 均按 `pets` 派生三份投影、命中区、Sprite 适配器与气泡，近距离投影做稳定错位；`HomeRenderer` 只读 `focusedPetId` 绘制光圈，侧栏从同一 `home.pet.state` 显示中文动作，不建立第二份选择状态。自主陪伴在同一边界内增加 `autonomous/furniture/social` 三类运行时意图及 `travel/waiting/together` 三段社交阶段：两个 `purpose: social` 专属节点接入双向活动图但被普通漫游过滤，协调器只邀请无玩家任务且不在行走/反应中的一对居民；双方都进入 waiting 才原子开始 together、校正朝向并解析双向身份短句。玩家家具指令成功后清理整个配对但保留新家具路线，编辑、切槽或配对失配同样清理；社交始终复用 `observe` 剪辑，所有字段和文案均不保存。

H2 的第二项永久扩展由 `HomeLayoutSlots` 独立拥有：v6 保存 `activeLayoutId + layoutSlots[]`，同时保留当前活动房间到旧 `rooms` 字段作为兼容视图。Profile 初始化先用家具库存过滤损坏引用，再由 `RoomModel` 重新验证每个槽的几何合法性；v5 缺槽时将旧房间作为生活槽，并用真实 starter 实例生成陈列槽。`home.layout-switch` 只在非编辑态接受，先保存当前 committed placements，再同步当前布局的 `assignedRoomId`、替换 `homeRoom` 并重建 `HomeActivityGraph`。非活动槽只是位置方案，不额外占有或复制家具；切换不调用 `removeFurnitureDisplays`，所以战利品仍附着于物理实例，只有玩家在编辑中明确收回家具才沿用解绑规则。固定测试覆盖三身份、独立反应/推进、焦点切换不重建、准确点击、家具预约、v5→v6 迁移、双槽独立坐标、战利品保留、公开命令持久化和重载；正式 Sprite 与 Creator 三宠物设备验收仍未完成。

`HomeAtmosphere` 是无副作用的派生规则，只接受当前 committed placements、家具定义和展示引用；输出四个整数维度与文案档位，不接触 Profile 战力、货舱或远征状态。`HomeCoordinator` 还把每个实例端点与三代理快照联结成 `unavailable/free/reserved/occupied` 和准确 `petId`；表现层不再重复猜测占用。家具高亮与按钮共用该状态。`activityText` 只有在代理真实位于家具点且处于 `sleep/observe/play/listen` 时从内容表解析；`socialText` 只在双方都处于 together 时解析；显示优先级固定为点击 `reactionText`、社交 `socialText`、家具 `activityText`，三者都不保存。当前 9 件家具全部有真实互动定义：长椅睡眠，星图桌、回收柜、晶瓶、远征纪念灯、档案相框和信号提灯观察，旧通讯台监听，轨道绒球玩耍。地面端点继续按旋转后占地朝中心派生；墙面观察端点从墙锚最近房间边界向室内偏移 1.15 单位，复用同一寻路、预约、抵达对白与战利品记忆链。

家具活动中的直接触摸不是取消命令。`PetHomeAgent.react` 在当前点的 `kind` 与 `sleep/observe/play/listen` 状态一致且不属于社交时，冻结 `state + stateDuration + stateRemaining`，保留原意图与端点占用；0.8 秒 `react` 结束后恢复精确动画进度和剩余动作时间。`reactionContext` 只在运行时快照中标记 `idle/sleep/observe/play/listen/social`，`HomeCoordinator` 用它从 30 句“身份 × 情境”内容中选句；普通三句仍作为 idle 回退。社交触摸先记录 social 情境，再由既有配对取消链清理双方，不能恢复一个已被玩家打断的配对。完整状态不进入 `ProfileSave v8`，冷却、事件和家具独占规则保持不变。

生活面板的两项家具入口由纯规则 `HomeInteractionShortcuts.resolveHomeInteractionShortcuts` 解析，不再直接对快照 `.slice(0, 2)`。解析器只接受 `HomeRuntimeSnapshot.interactions + selectedInstanceId + limit`：先排除 `available=false/status=unavailable`，再按“精确选中实例 > free > reserved/occupied > 原始索引”稳定排序。选中的忙碌家具仍排第一，使 UI 能显示准确占用宠物并在其恢复空闲后提供同一重试位置；未选择时优先给出立即可执行动作。它不复制端点合法性、预约或宠物可接受指令的判定，按钮最终仍发送原有 `home.pet-use`。专项回归以当前九件家具逐一作为后置选择，证明每个实例都能越过两项容量进入第一位，并覆盖忙碌身份、空闲优先、稳定顺序、隐藏布局过滤和未来容量边界。

`HomeInteractionShortcuts.canFocusedPetUseHomeInteraction` 是房间命中区与生活面板共用的玩家指令可用性边界，只接受权威家园快照中的 browse 模式、端点 `available/status` 和焦点宠物状态。`HomeSceneInteraction` 不再用“其他宠物是否占用”的局部扫描拼出第二套规则；`MainScreens` 也不再单独组合 `petAcceptsDirection + !occupied`。领域层同时把“`intent=furniture`、已在同一 point、无路线且 state 等于端点动作”的 `requestUse` 判为 no-op，确保绕过 UI 的重复命令也不重置计时或制造 `home.pet-directed`。奖杯陈列是不同语义：`HomeCoordinator.directPetToTrophyMemory` 若发现居民已在同一展示端点，以 `reached=true` 建立会话记忆并保持当前 `stateRemaining`，否则才走正常寻路。专项回归使用真实陈列布局证明空闲可点、行走冻结、占用不可重复、另一端点可改派、事件真假和原地奖杯记忆。

`HomeFurnitureInteraction` 现在统一约束内容定义、派生活动点、运行时快照和 UI 标签的 `sleep/observe/play/listen` 枚举，避免只在某层增加家具动作。轨道绒球配方使用真实 `habitat-textile ×2 + circuit-core ×1`；制作仍走先全量验证、再生成实例和扣料的原子边界。`PetHomeAgent.enterPointState('play')` 只在真实到达后进入 2.4～3.6 秒状态，三代理共用原有端点独占。`HomePetAnimation` 为 `play` 声明三方向 8 帧/6 FPS 和独立弹跳/侧倾姿态，程序化表现绘制轨道球提示，正式图集合同从 78 帧扩至 102 帧。`HomeScreenState.resolveEditInventoryPage` 将唯一实例按稳定仓库顺序每页 4 件分页，切页清除选择；因此第九件及重复制作实例仍有可见、可拖放的正常入口。专项回归覆盖三宠物台词、预约抢占、动画与台词同时结束、真实材料消耗、九件库存末页和完整重载。

旧通讯台在同一枚举内声明 `listen`，不新增旁路命令。真实制作、布局提交和 `home.pet-use` 仍决定实例是否存在、端点是否可用与谁获得预约；`PetHomeAgent.enterPointState('listen')` 只在到达后进入 2.6～3.8 秒状态。`HomePetAnimation` 增加三方向 6 帧/4 FPS 循环与专注姿态，`HomePetVisual` 从同一解析结果绘制朝向侧的信号弧，正式图集合同再增加 18 帧至 120 帧；缺失时回退 `observe`。`HomeCoordinator` 将 `listen` 纳入家具对白、占用和战利品记忆的到达窗口；已陈列收藏的身份记忆优先于通讯台普通对白。监听状态、预约和对白不进入 `ProfileSave v8`，制作实例、已提交布局与展示引用继续持久化。专项回归从真实配方与公开命令覆盖三宠物制作、摆放、寻路、独占、身份对白、专用动画、自动结束、陈列记忆优先和完整重载隔离，并断言没有资源、生产或战斗属性收益。

`HOME_PET_FURNITURE_PREFERENCES` 是自主生活差异的唯一内容表。猫的档案相框/星图桌/信号提灯权重为 7/5/3，犬的乘员长椅/旧通讯台/远征纪念灯为 7/5/3，兔的轨道绒球/回收柜/反应堆晶瓶为 8/5/3；未声明家具与普通活动点统一回退权重 1。`HomeCoordinator` 通过函数注入把内容权重交给 `PetHomeAgent`，核心层不反向依赖内容模块；代理每次自主选点只消费一次自身确定性随机流并按总权重抽取。`requestUse/requestSocial/react` 继续走原有显式状态转换，不读取偏好。`HomePetRuntimeSnapshot.favoriteFurnitureIds` 让表现层显示真实第一偏好，而不是从宠物名称或对白猜测。专项回归证明三套偏好覆盖九件家具、相同种子分布一致、偏好访问占比达到可观察阈值、非偏好仍会出现，并且玩家可以直接把猫指派到非偏好的轨道绒球。

`route-salvage-economy.test` 另从正常产出边界覆盖该配方：第二关撤离只入库已获织物、不伪造 Boss 核心；两次三战胜利后通过公开家园命令制作轨道绒球，再完整重建 `GameCoordinator` 验证实例与剩余库存。这条回归不依赖精英随机箱或直接 `depositItems`。

`HomeCraftingGuidance.resolveNextCraftingMaterialGoal` 只接收配方、当前仓库和路线表，输出结构化 `cargoId + remaining + routeIds`，不包含 UI 文案。`HomeCoordinator` 把结果放入工坊快照，`MainScreens` 才联结玩家名称。因此材料数量、路线映射或库存改变时，工坊的下一目标会同源更新，不需要同步手写攻略文本。

`HomeArrivalGuidance.resolveHomeArrivalGuidance` 是返航后“下一步做什么”的纯解析器，只接收 `HomeRuntimeSnapshot`、家具/收藏内容表和可选的会话级显式收藏选择。它先用 `findHomeTrophyDisplayTarget` 判断当前布局是否有真实空展示槽；若没有，则扫描另一 `layoutSlots` 中已有展示家具的空槽并返回准确 `layoutId`。只有尚无任何展示记录且所有保存布局都无目标时才返回编辑动作；已经陈列至少一件但展位全满时，有限展示被视为成立，解析器跳过剩余收藏并继续寻找制作、追踪或舱装行动。`HomeScreenState` 额外区分侧栏为可用性自动回退的收藏和玩家点击卡片产生的显式选择：`openCollectionAt` 只导航到准确分页并清除旧显式选择，不能静默选择；卡片点击后才把选择传回解析器。此时解析器用 `findHomeTrophyDisplayTarget/findHomeTrophyReplacementTarget` 返回准确 `furnitureInstanceId + slotIndex` 和 `display/replace` 动作，生活面板指引直接发送唯一公开收藏命令，成功后清除会话选择并继续解析下一行动。结果不保存 seen flag、红点或步骤；任何权威状态变化后重新解析，不能缓存旧建议。

`HomeFurnitureJourney.resolveHomeFurnitureJourney` 解决制作完成后实例丢失在库存中的流程断点。`HomeScreenState.observeGameEvent` 只在当前家园会话记录最新 `home.furniture-crafted.instanceId`；解析器用该实例检查 `furnitureInstances`、当前 `draftPlacements`、两套 `layoutSlots` 和派生 `interactions`，依次返回 `edit/commit/layout/use` 或纯状态说明。`openEditAt` 依据实际库存顺序与每页四件计算准确页码，同时选择该实例并退出工坊面板；草稿提交继续走 `home.edit-commit`，互动继续走携带准确 `pointId` 的 `home.pet-use`。当匹配端点产生 `home.pet-directed` 时，`observeGameEvent` 才清除临时目标；失败命令不能制造完成反馈。切换页面离开家园同样清理它，`ProfileSave v8` 不增加字段。制作、布局提交和宠物指令成功时复用 `ui.confirm`，领域事件、持久化与宠物状态机不增加第二入口。

编辑触控由坐标入口而不是伪按钮枚举收口。`ButtonRegion.action(position)` 接收 `InputAdapter` 已转换到设计分辨率的触点；`homeFloorTouchBounds` 为横剖面和轻俯视提供完整连续地面区域，`MainScreens` 只注册一个区域并把触点交给 `unprojectFloorCell`，最终仍发送既有 `home.furniture-place/move`。横剖面的 `projectRoomPoint/unprojectFloorCell` 共用 64px 地板深度，所以 12×6 格中心往返保持相同格；三个墙锚使用常量化的 72×60 命中区，自定义文字入口统一复用共享 `MIN_TOUCH_TARGET_HEIGHT=44`。该改变不修改 `RoomModel` 的碰撞、边界或事务规则。气泡由 `layoutHomeBubbles` 接收“宠物身份 + 程序化/Sprite 姿态后的可视坐标”，在视口内以 8px 间距确定性装箱；渲染器画背景/尾巴，HUD 放文字标签，但两者按 `petId` 读取同一纯布局算法。专项测试覆盖两视角全部 72 个格中心往返、连续触控面与墙锚尺寸、横剖面可辨深度、三气泡边界、无重叠、身份保留和确定性。

墙锚在同一投影模块中进一步收口。`projectWallAnchor` 以 `room + viewport + viewMode + anchorId` 输出唯一中心；`projectHomeFurniture`、`HomeRenderer` 的锚标记与 `MainScreens.addWallPlacementRegions` 直接消费该中心。`nearestWallAnchor` 不再固定使用 top-down 中心和 30px 圆，而是按当前 `viewMode` 对同一中心执行 `HOME_WALL_ANCHOR_TOUCH_WIDTH=72 / HEIGHT=60` 的矩形命中。`resolveHomePlacementPointerTarget` 再统一预览与松手的地面格/墙锚解析；无效松手仍提交同一放置意图的非法目标，由 `RoomModel` 返回 `out-of-bounds/invalid-anchor`，因此 UI 有明确失败反馈而草稿、撤销历史和存档零变化。纯几何回归逐个覆盖三锚 × 两视角的中心、矩形内右上角、刚越界、相邻不重叠、墙家具同心和未知 ID；横剖面/轻俯视之间允许墙高不同，但任一视角内绘制、点击、预览、落下与吸附没有第二套偏移。

编辑顶部反馈由 `HomeHud` 的单一动态标签负责，不再由 `MainScreens` 创建第二个静态 Label。优先级固定为 `placementPreview > editFeedback > hidden`；前者使用家具名与 `formatHomeEditReason`，后者使用共享 `formatHomeEditFeedback`。`HomeCoordinator` 接受任何家具预览意图时先清空旧 `editFeedback`，并把这次可见状态替换计入 `HomeDispatchResult.changed`；相同指针帧在旧反馈已经清空后仍保持幂等。实际落下会先清空预览，再由既有放置/移动事务记录唯一最终反馈。回归必须证明任一快照不会同时向 UI 暴露预览和旧反馈，同时不改变 redo 分支、布局事件或持久化边界。

页面级触控继续收口到 `TouchTarget.MIN_TOUCH_TARGET_HEIGHT=44` 与 `TOUCH_TARGET_VERTICAL_STEP=52`，不再由家园表现层维护第二份最小高度。纯规则 `HomeControlLayout` 固定 400px 侧栏、五行控制中心、双列位置和编辑提交工具栏；生活页把编辑/摸摸并排，互动、收藏/展示/取下、工坊逐行分离。编辑库存仍按 `HomeScreenState` 每页 4 件，但表现改为 2×2 的 80×44 拖拽卡，分页、旋转/收回和保存/撤销/重做/取消分别占用后三行。舱装卡按 52px 步进，收藏、工坊、宠物选择、装备确认与家园底部导航的可见高度同步到 44px。`touch-target-layout.test` 从同一布局常量构造目标，验证纵向、库存网格、提交工具栏均不重叠且位于侧栏边界内；它不替代 Creator/设备上的文字与手感验收。

战斗页原先用 30px `Label` 叠加 44px 点击区伪装暂停按钮；`UiRouter` 现直接调用 `UiKit.addButton` 并复用共享最小高度，点击优先级仍在全屏摇杆之前。暂停页不再自行用 `run.stage === finalStage` 猜 Boss：目标标题与失败/完成语义直接读取 `resolveCombatObjective`，`resolvePauseStageLabel` 独立区分有限远征与无尽协议并对损坏数字安全归一。通用 `SelectionLayout.resolveCenteredColumnX` 以“卡宽 + 间隔 + 实际列数”计算对称坐标；三张宠物卡因此固定为 `-220/0/220`，六装备的三列继续得到 `-300/0/300`。几何回归同时验证卡组零偏移、无重叠和单卡居中。

`BuildReview.resolveBuildReviewRows` 是暂停与最终结果的构筑文字边界：输入当前 `equipmentSlots` 而不是初始 `selectedEquipment`，复用 `formatCombatLoadoutRows` 固定输出含空槽、等级、分支与超频的两行；技能复用 `resolveCombatSkillDisplay` 聚合同 ID 层数，再由 `TextRows` 每四项分行。暂停页只展示当前六槽中真实存在的装备伤害倍率，避免把技能内容表里未装备的适用对象全部列出。关末贡献卡将“槽位/装备/等级”和“实际伤害或挡伤”拆成两行。`ReviewScreenLayout` 冻结暂停、整备、结果的面板、文字行和操作坐标；最大八技能、六槽与两行联动回归分别验证设计画布边界、严格顺序及与继续按钮、结果反馈、回收标题不重叠。

`DecisionCardLayout` 冻结技能、装备细分操作和路线卡的决策几何。技能卡原先把左锚点名称标签覆盖到 x=163，又把右锚点目标标签从 x=-75 覆盖到 x=175，两者几乎完全重叠；现改为四条 505px 全宽行，继续读取 `resolveSkillChoicePreview` 的准确层数、数值和装备 ID。三张 84px 卡以 94px 步长排列。校准与替换把“槽位/等级”和“下一收益”显式换行，使用 50px 高、58px 步长；放弃入口下移并保持 13px 以上间隔。替换标签同时补回专精字母与超频星标。纯布局回归验证三技能卡、关末按钮、两项校准、三列替换、放弃入口和路线卡动作均不重叠。

`ProfileSave v7` 在 v6 家园形状上只增加可选 `trackedFurnitureRecipeId`。`SaveMigration` 必须用 `FURNITURE_RECIPES` 验证 ID，而不是只验证它属于任意家具。`home.recipe-track` 是唯一写入入口；接受后立即保存并发出 `home.recipe-tracked`，非配方家具、重复追踪和重复取消零副作用。`GameCoordinator.snapshot` 将永久仓库与当局 `cargoHold.items` 合并为同一缺口输入，路线屏只消费派生的 `routeIds`；追踪不进入 `RouteGenerator`。`ProfileState.craftFurniture` 在实例生成和材料扣除都成功后才清除相同追踪 ID。

`ProfileSave v8` 在 `HomeSave` 增加可选 `activeRoomStyleId`。`HOME_ROOM_STYLES` 只声明四种舱装的文案、奖杯门槛、基础色和结构纹样；解锁事实复用 `TrophyCollection.records`，不另存解锁列表。`HomeRoomStyle` 负责“默认可用 / 对应奖杯已存在”的纯规则、损坏或越权选择回退以及快照选项。`home.room-style-select` 是唯一写入入口，只有已解锁、不同于当前选择且房间不在编辑事务中时才保存并发出 `home.room-style-selected`。`HomeScreenState.buildHomeRoomStyleCards` 从同一快照派生 `selected/available/locked` 三态，锁定详情直接使用内容表 `unlockHint`；打开舱装册清空临时家具/收藏选择，`HomeSceneInput` 对 `styles`、`workshop` 与 `collection` 面板都返回空命中区，防止场景穿透。`HomeRenderer` 只消费当前 ID 绘制舱壁、地面、结构线和低对比纹样；`HomeAtmosphere` 的温度、舒适、记忆和活跃仍只读取已提交家具及展示引用，因此换舱装不能伪造家园进度或影响战斗。

奖杯记忆访问复用上述边界，不新增永久状态机类型。`home.trophy-display` 先完成 `TrophyCollection` 的合法陈列事务，再由 `HomeCoordinator` 把 `furnitureInstanceId` 解析为现有 `furniture:<instanceId>` 端点，并按“焦点优先、其余居民兜底”尝试 `PetHomeAgent.requestUse`。没有端点、路径被占用或居民正忙只代表本次陪伴反馈未开始，不得回滚陈列或发出假到达。运行时 `activeTrophyMemories` 只记录被邀请宠物、目标实例、收藏和是否抵达；`activityText` 在抵达后的 `sleep/observe/listen` 窗口优先解析“宠物 × 收藏”短句。离开端点、玩家改派/点击、取下、编辑、切槽及重建活动图会清理该记录，当前 `ProfileSave v8` 仍只保存收藏与展示引用，不保存运行时邀请状态。专项测试覆盖三宠物独占、到达门槛、身份化对白、一次性结束、布局清理和重载隔离。
