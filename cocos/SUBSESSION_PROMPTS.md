# 可直接粘贴到 Goal 模式的子会话 Prompt

> **状态：历史 Prompt，暂停下发。** 当前分支已经越过原来的 00～06 波次，但大量功能只完成建模、没有进入玩家闭环。后续任务以 `DELEGATION_PLAN.md` 中的 R00～R05 为准；完成 R01 合同冻结后，再为 R02 各任务生成新的 Goal Prompt。不要继续直接执行本文件中的旧任务 01～15。

使用说明：

1. 本文件只用于追溯旧任务范围，不再直接复制下发。
2. 先按 `DELEGATION_PLAN.md` 执行 R00、R01，并由主会话冻结新合同。
3. 主会话随后为 R02A～R02F 生成新的 Prompt；只有独立 worktree 才能并行。
4. 每个会话只执行一个新 Prompt，不得自行把多个模块合成一次“大版本完成”。

---

## 任务 00：架构底座拆分（必须最先、串行）

```text
目标：在不改变现有可见玩法和数值结果的前提下，把当前 Cocos 客户端拆分成可由多个会话并行开发的稳定架构。

仓库路径为 E:\codex\game\ember-echoes

开始前完整阅读：
- cocos/ARCHITECTURE.md
- cocos/DELEGATION_PLAN.md
- cocos/A1_VERTICAL_SLICE.md
- blueprint.html 中 07 · VERTICAL SLICE 和技术架构章节

必须完成：
1. 建立 core/contracts：稳定 ID、内容 schema、GameCommand、GameEvent、快照、存档 schema。
2. 把 content.ts/config.ts 拆成 content registry 与宠物、装备、敌人、路线、强化数据文件。
3. 保留 CombatSimulation façade，把世界状态和敌人/武器/碰撞/刷怪系统拆开。
4. 建立 GameCoordinator，让 UI 通过 command 驱动状态，不再直接修改 RunSession 字段。
5. 把 GameBootstrap 缩减为初始化、update 和适配器装配；页面布局与战斗绘制迁出。
6. 分离 RunState 与 ProfileState。
7. 保持现有 A1 流程、数值和输入行为不变。
8. 为固定种子增加拆分前后等价的回归摘要测试。

禁止：
- 不新增敌人、武器、宝箱或家园玩法。
- 不修改 Main.scene、任何 prefab、meta、GitHub 工作流和部署脚本。
- 不运行部署，不推送 main。
- 不创建空壳目录或无使用者的抽象。

验收：
- npm test
- npm run build
- git diff --check
- 纯 TS 核心中不存在 from 'cc'
- GameBootstrap 不再包含具体页面卡片布局和敌人绘制

交付：
- 使用独立分支 codex/game-00-architecture
- 显式暂存负责文件，不使用 git add .
- 创建一个本地提交
- 最终报告提交哈希、文件列表、测试结果、兼容性风险和需要主会话检查的点
```

## 任务 01：五类敌人、精英与 Boss

```text
目标：按照 A1 蓝图实现 5 类普通敌人、1 精英和第三关 Boss，并保持固定种子可复现。

开始前阅读 cocos/ARCHITECTURE.md、cocos/DELEGATION_PLAN.md、cocos/A1_VERTICAL_SLICE.md。必须基于已合并的任务 00。

文件所有权：
- core/combat/** 中敌人、刷怪、伤害相关实现
- content/enemies.ts、content/stages.ts
- 对应纯 TS 测试

内容要求：
- 追逐群袭、预警冲锋、保持距离远射、重装缓行、召唤/支援五种普通行为。
- 精英至少组合两种可读行为，死亡发出 elite.killed 并生成装备箱请求。
- 第三关 Boss 至少两个阶段；阶段变化有明确事件，不能只增加生命和尺寸。
- 敌方弹丸在核心中有独立阵营标识。
- 对象池满、召唤上限、Boss 死亡和玩家死亡都必须正确收束。

禁止修改 contracts、GameBootstrap、UI、音频、场景、meta、工作流。

测试必须证明：
- 五种普通敌人的决策行为不同。
- 冲锋与 Boss 攻击存在预警期。
- 同种子生成相同敌人序列和 Boss 阶段摘要。
- 精英只发出一次宝箱事件。
- 敌方弹丸不会被当作友方弹丸。

完成 npm test、npm run build、git diff --check；在 codex/game-01-enemies 分支创建一个本地提交并报告哈希，不部署。
```

## 任务 02：六格装备、装备箱与合并成长

```text
目标：实现蓝图规定的六格统一外置装备、实体装备箱、同名合并、LV.3 专精和 LV.5 可选超频骨架。

开始前阅读 cocos/ARCHITECTURE.md、DELEGATION_PLAN.md 和蓝图武器章节。必须基于任务 00。

文件所有权：
- core/run/EquipmentLoadout.ts
- core/run/LootResolver.ts 中战斗装备部分
- content/equipment.ts
- content/upgrades.ts 中装备专精数据
- 对应测试

规则：
- 攻击、防御、部署共用六格。
- 技能点不能升级武器。
- 攻击武器允许同名多把；防御与部署同名唯一。
- 重复装备按明确规则合并，不允许无限等级。
- LV.3 二选一专精；LV.5 可选带代价超频或保留稳定版。
- 满槽时必须替换、合并或放弃，不能静默丢失。
- A1 只实现 4 攻击 + 1 防御 + 1 部署，不提前填满九武器。

禁止修改敌人系统、contracts、UI、GameBootstrap、场景、meta 和平台代码。

测试覆盖空槽、满槽、重复攻击武器、重复防御模块、合并、专精互斥、拒绝第七格、技能点与武器成长分离。

完成 npm test、npm run build、git diff --check；在 codex/game-02-equipment 分支提交，不部署。
```

## 任务 03：路线、货舱、物资与撤离风险

```text
目标：实现轻度搜打撤的纯 TS 核心，支持 A1 第三关撤离，并为 A2 第 3/6/10 关预留数据驱动规则。

开始前阅读 cocos/ARCHITECTURE.md、DELEGATION_PLAN.md 和蓝图 04 · EXPEDITION。必须基于任务 00。

文件所有权：
- core/run/CargoHold.ts
- core/run/RouteGenerator.ts
- core/run/LootResolver.ts 中密封物资部分
- content/routes.ts、content/loot.ts、content/stages.ts 的路线字段
- 对应测试

规则：
- 安全槽和普通货舱分离。
- 成功撤离带回全部；战败只保留安全槽。
- 所有区域共享基础物资机会，不存在家园专属路线。
- 幸运作用于整局基础机会，但八宠物长期物资产出期望不能分裂。
- 普通箱揭示 1 件；精英物资箱 2 选 1。
- 满仓才要求替换；未满自动入舱。
- A1 第三关撤离；数据结构能表达 A2 第 3/6/10 关。
- 同一生态、场地或规则不得连续超过两关。

禁止修改 contracts、战斗 AI、装备成长、UI、GameBootstrap、场景、meta。

测试覆盖成功撤离、战败、安全槽、满仓替换、共享物资池、固定种子路线、连续重复限制。

完成 npm test、npm run build、git diff --check；在 codex/game-03-expedition 分支提交，不部署。
```

## 任务 04：家园、仓库、存档和一件家具

```text
目标：实现 A1 最小家园闭环：物资入库、固定舱室槽位、摆放一件家具、版本化存档；家园不能阻塞下一局。

开始前阅读 cocos/ARCHITECTURE.md、DELEGATION_PLAN.md 和蓝图 06 · HOME。必须基于任务 00。

文件所有权：
- core/home/**
- core/profile/**
- platform/LocalSaveAdapter.ts 的纯存储部分
- content/furniture.ts
- 对应测试

要求：
- ProfileState 只保存仓库、家具摆放、解锁、成就和设置。
- RunState 不进入永久存档。
- 永久伤害、生命、攻速等字段不得存在。
- 首版一个居住舱、固定槽位和一件可摆放纪念家具。
- 家具放置可替换、可移除，移动端只需点击槽位。
- 任何时候都能跳过家园并开始下一局。
- SaveEnvelope 有版本号和至少一条迁移测试。
- 存档损坏时安全回退，不阻塞游戏启动。

禁止修改 UI、GameBootstrap、场景、meta、战斗和装备系统。

完成 npm test、npm run build、git diff --check；在 codex/game-04-home-save 分支提交，不部署。
```

## 任务 05：音频事件与并发管理

```text
目标：实现不依赖具体音频资产的音频架构合同和 Cocos 音频适配骨架，覆盖页面音乐、武器、特殊敌人和 UI。

开始前阅读 cocos/ARCHITECTURE.md 的音频章节和蓝图音画要求。必须基于任务 00。

文件所有权：
- audio/**
- 音频相关测试

要求：
- music/sfx/ui 三条总线和独立音量。
- 页面状态：主菜单、战斗、整备、家园。
- cue：四攻击武器、护盾、炮塔、受击、击杀、精英入场、Boss 阶段、宝箱、撤离。
- 高频武器具有并发上限、节流和实例复用策略。
- 暂停、静音和页面切换行为明确。
- 核心战斗只发 cue ID 或语义事件，不引用资源路径。
- 无实际音频资产时使用可替换占位映射，但不能在核心生成 WebAudio。

禁止修改 contracts（除非音频合同已在任务 00 明确留出扩展点）、战斗数值、UI、场景和 meta。

测试覆盖并发上限、节流、总线静音、页面音乐切换和高优先级警报。

完成 npm test、npm run build、git diff --check；在 codex/game-05-audio 分支提交，不部署。
```

## 任务 06：Cocos UI、渲染与输入集成

```text
目标：把已合并的 A1 纯 TS 系统接入 Cocos 表现层，恢复旧 HTML 原型的余火工业视觉语言，并完整呈现三关流程。

前置：任务 00–05 已由主会话验收并合并。

文件所有权：
- presentation/**
- view/**
- input/**
- runtime/**
- 相关 Cocos 适配测试

要求：
- GameBootstrap 只装配和驱动，不重新变成 God class。
- 实现主菜单、模式、选宠物、选装备、战斗 HUD、关末整备、装备/物资选择、路线、撤离、家园。
- UI 从 AppSnapshot 渲染，通过 command 操作。
- HUD 显示生命、阶段、计时、经验/技能点、六格装备、敌人生态、Boss 阶段和货舱风险。
- 友方弹丸亮青/白；敌方统一红黑高对比；精英和 Boss 预警明显。
- 宠物外观至少区分猫、犬、兔，实体装备在角色或场景中可见。
- PC 键鼠和移动端全屏动态摇杆都可用。
- 小屏点击目标和安全区可用。
- 接入 AudioDirector，但不修改纯 TS 规则。

禁止修改 core/contracts、核心数值、内容表、Main.scene、meta、工作流。若确需场景变更，在报告中说明，由主会话操作。

完成 npm test、npm run build、git diff --check；在 codex/game-06-presentation 分支提交，不部署。无法自动验证的视觉项目必须列出手工检查步骤。
```

## 任务 07：A1 集成与验收修复

```text
目标：对已经合并的 A1 三关垂直切片做端到端验收，只修复能够被证据证明的问题，不扩 A2 内容。

阅读 cocos/ARCHITECTURE.md 的 A1 验收矩阵和 cocos/DELEGATION_PLAN.md。

必须验证：
- 三宠物各至少两条可行构筑。
- 4 攻击 + 1 防御 + 1 部署。
- 5 普通敌人 + 精英 + 两阶段 Boss。
- 经验技能点与装备合并分离。
- 精英宝箱、密封物资、满仓替换。
- 第三关撤离、战败安全槽。
- 固定槽位家园和一件家具。
- 键鼠、全屏触控、音频 cue。
- 固定种子可复现。
- 存档无永久战斗倍率。

先建立失败清单和复现测试，再做修复。不得为了让测试通过而降低蓝图要求。

完成 npm test、npm run build、git diff --check，并给出 Creator Preview、PC 和移动视口的手工验收结果。在 codex/game-07-a1-qa 分支创建一个提交，不部署。
```

## 任务 08：A2 八宠物

```text
目标：A1 验收通过后，把可玩角色扩展为蓝图确定的 8 个宠物；保持角色差异来自规则和代价，不是永久成长。

只修改角色内容表、允许的共享 hook 和角色测试。实现猫、犬、兔及蓝图中的另外五个解锁角色。每名角色必须有两项优势、一项限制、一个规则特性和至少两条可行构筑。新增角色不得与已有角色同时共享主要触发条件和主要收益循环。家园居民与可玩角色分层。

禁止修改 UI 架构、存档结构、敌人、场景和平台。新增 hook 必须至少可被未来另一项内容复用。

验证八角色内容 schema、无永久属性、固定种子行为和构筑差异。在 codex/game-08-pets 分支提交，不部署。
```

## 任务 09：A2 九武器与五级成长

```text
目标：A1 验收通过后，扩展为蓝图九种武器，并完成 LV.1–5、LV.3 互斥专精和 LV.5 可选超频。

只修改装备内容、武器行为插件和测试。实现自动锁敌、侧向齐射、环绕、脉冲多目标、贯穿重炮、近程霰弹、持续喷射、连锁电弧、固定炮塔九种攻击语言。所有攻击自动瞄准具体目标；精准影响伤害实际值，不制造方向偏差。每把武器必须有空间优势、明确弱点和带代价的专精/超频。

禁止修改公共合同、UI、家园、存档、场景和工作流。

验证九种攻击语言确实不同、对象池有界、专精互斥、超频有代价、同种子可复现。在 codex/game-09-weapons 分支提交，不部署。
```

## 任务 10：A2 十关与完整敌人池

```text
目标：将 A1 三关扩展为固定十关；前九关三选一区域，第十关固定 Boss，第 3/6/10 关撤离。

只修改关卡、路线、敌人内容表和相关纯 TS 系统。实现难度分段、避免连续重复、风险奖励匹配、精英节奏、Boss 节点和四档难度数据。不得增加杀戮尖塔连线图或自由房间探索。

所有路线共享物资池；不存在只给家园奖励的卡。第 3/6/10 关撤离规则必须可测试。路线种子必须可复现。

禁止修改 UI、存档 schema、场景、平台和工作流。

在 codex/game-10-ten-stages 分支提交，完成 npm test、npm run build、git diff --check，不部署。
```

## 任务 11：A2 物资、家具与居民展示

```text
目标：扩展为 12 种可撤离物资、8 件家具和固定舱室家园展示，不制作自由建造或居民模拟器。

只修改物资、家具、HomeModel、ProfileState 的兼容扩展和测试。实现回收零件、蓝图芯片、陈列遗物等不同货舱占位与用途；固定家具槽位；居民共享待机动画所需数据；一键入库和跳过家园。

禁止复杂寻路、墙体编辑、自由旋转缩放、居民事件链、永久战斗数值。

验证容量、替换、入库、摆放、存档迁移和跳过家园。在 codex/game-11-home-content 分支提交，不部署。
```

## 任务 12：A2 成就、解锁、难度与研究档案

```text
目标：实现角色通关、特殊挑战、数值条件、难度通关和研究档案；奖励只做横向解锁。

只修改 AchievementTracker、解锁内容表、难度定义、档案快照和测试。覆盖不同宠物通关、无伤、单武器、低生命击杀精英、四类武器、残酷/噩梦通关等。成就不能提供永久伤害或生命。存档版本兼容旧数据。

禁止修改战斗基础倍率、UI 场景和平台 SDK。

在 codex/game-12-achievements 分支提交，完成所有测试，不部署。
```

## 任务 13：发布构建与平台隔离

```text
目标：在完整内容和主会话玩法验收后，验证 Web、Windows、Android 与一个小游戏目标的构建链，并完善平台适配接口。

先只做构建、存档、输入和生命周期适配，不接入支付、广告或正式账号 SDK。核心玩法不得出现平台条件分支。输出每个平台构建命令、结果、包体、已知限制和手工测试清单。

该任务可能修改 platform/**、构建配置和文档，但任何 GitHub Actions、Pages 或生产部署修改都必须先在报告中提出，由主会话批准。不得发布商店版本。

在 codex/game-13-platform-builds 分支提交，不直接部署。
```
