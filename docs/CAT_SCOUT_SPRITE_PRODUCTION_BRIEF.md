# 猫·瞭望员家园 Sprite 生产规格

> 状态：等待美术风格与图像生成临时 C 盘写入授权。本文只定义生产输入，不代表资源已经生成或接入。

## 1. 目标与边界

首套资产用于验证家园宠物完整生产链：角色锚图 → 五个基础状态与一个家具玩耍状态图集 → 透明背景检查 → Cocos SpriteFrame 切分 → 运行时替换程序化占位。完成后，犬与兔复用同一画布、命名和验收流程。

- 角色：猫·瞭望员（`cat-scout`）。
- 使用场景：尾迹号温暖、磨损的居住舱，不是战斗立绘。
- 推荐风格：**96×96 低分辨率手绘像素风**，清晰剪影、有限色阶、硬边缘，不使用平滑 3D 渲染。
- 身份特征：猫耳与尾巴、暖白毛色、小面积余火橙、旧织物生活服、轻量侦察目镜或通讯附件。
- 禁止：品牌标志、文字、水印、复杂武器、巨大背包、复制其他游戏角色或动作。
- 当前运行时继续标记 `procedural-placeholder`；只有全部切分和验证完成后才改成 `sprite-atlas`。

## 2. 统一资源规格

| 项目 | 规格 |
|---|---|
| 单帧逻辑画布 | 96×96 px |
| 锚点 | `(0.5, 0.18)` |
| 透明背景 | 必须包含真实 Alpha；无底色、投影板、格线和文字 |
| 方向行 | `down`、`up`、`side`；向左由 `side` 水平镜像 |
| 睡眠方向 | `neutral` 单行 |
| 角色占画布 | 高度约 68～76 px，脚底或身体最低点对齐锚线 |
| 外轮廓 | 所有帧保持同一头身比、衣着、配色和附件 |
| 抖动限制 | 躯干中心相邻帧漂移不超过 2 px，除非动作明确需要位移 |
| 图集资源键 | `home/pets/cat-scout/atlas` |
| 图集帧名 | `<state>/<direction>/frame-00`；运行时完整键为 `home/pets/cat-scout/atlas/<state>/<direction>/frame-00` |

## 3. 动画清单

| 状态 | 图集网格 | 帧率 | 动作要求 |
|---|---:|---:|---|
| `idle` | 6 列 × 3 行 | 3 FPS | 呼吸、一次自然眨眼、尾尖轻摆；首尾循环连续 |
| `walk` | 8 列 × 3 行 | 8 FPS | 清晰四拍步态、身体轻微起伏；原地循环，不在画布中平移 |
| `sleep` | 6 列 × 1 行 | 2 FPS | 身体蜷伏、眼睛闭合、缓慢呼吸、尾巴贴身 |
| `observe` | 4 列 × 3 行 | 2 FPS | 身体站定，头或耳朵朝目标轻转，保持侦察感 |
| `play` | 8 列 × 3 行 | 6 FPS | 追逐近处滚动物，前爪探出、重心左右切换；玩具由运行时单独绘制，不画进角色帧 |
| `listen` | 6 列 × 3 行 | 4 FPS | 身体朝通讯目标微微前倾，耳朵或附件有细小响应；信号波纹由运行时单独绘制 |
| `react` | 6 列 × 3 行 | 8 FPS | 被点击后抬头/轻跳/回应，最后一帧可稳定保持 |

行顺序固定为从上到下 `down / up / side`；`sleep` 只有 `neutral`。每格必须完全独立，任何身体、耳朵、尾巴或附件不能跨越格界。

## 4. 图像生成流程

使用内置 `image_gen`，先生成一张角色锚图，再分别生成六张状态图集。后续图集调用必须把锚图作为角色一致性参考；每次只改变一个状态，避免一次生成全部动作造成身份漂移。

### 4.1 角色锚图提示词

```text
Use case: stylized-concept
Asset type: 2D game character identity anchor for a home-mode sprite pipeline
Primary request: create the definitive design anchor for Cat Scout, a friendly feline space-colony lookout living aboard a worn but warm migration ship
Subject: compact chibi feline, clear cat ears and tail, warm-white fur, small ember-orange accents, worn practical fabric homewear, one lightweight scouting eyepiece or communication accessory; no weapon
Style/medium: low-resolution hand-painted pixel art, crisp hard-edged clusters, limited color ramps, readable at 96x96, original design
Composition/framing: full body, neutral three-quarter standing pose, centered with generous transparent padding
Lighting/mood: warm cabin light, calm and companionable
Color palette: warm white, charcoal, worn brown, restrained ember orange; tiny cyan information light only
Constraints: genuinely transparent background; one character only; full silhouette visible; no text, logo, watermark, floor, shadow plate, frame, grid, extra props or scenery
Avoid: smooth 3D render, photorealism, excessive detail, combat armor, oversized backpack, copied franchise design
```

### 4.2 状态图集通用提示词

每次调用替换 `<STATE_SPEC>` 与 `<GRID_SPEC>`，并附上角色锚图：

```text
Use case: stylized-concept
Asset type: production 2D game sprite animation sheet
Input images: Image 1 is the exact character identity reference; preserve its species, face, proportions, outfit, palette and accessory
Primary request: create the <STATE_SPEC> animation sheet for the same Cat Scout
Style/medium: the same low-resolution hand-painted pixel art as Image 1; crisp hard-edged pixels; no anti-aliased painterly blur
Composition/framing: exact <GRID_SPEC> uniform grid; every cell contains one full-body frame centered on the same foot/body anchor; no gutters drawn into the image
Constraints: genuinely transparent background; identical character scale and identity in every frame; each frame fully contained in its cell; no text, labels, numbers, grid lines, watermark, floor, shadows, scenery or extra objects
Avoid: frame-to-frame costume changes, color drift, anatomy drift, cropped ears or tail, elements crossing cell boundaries, camera motion
```

状态替换表：

- `idle`：`six-frame seamless idle loop in rows down, up, side`；`6 columns by 3 rows, row order down/up/side`。
- `walk`：`eight-frame in-place walk cycle in rows down, up, side`；`8 columns by 3 rows, row order down/up/side`。
- `sleep`：`six-frame directionless curled sleep breathing loop`；`6 columns by 1 row, neutral direction`。
- `observe`：`four-frame attentive observation loop in rows down, up, side`；`4 columns by 3 rows, row order down/up/side`。
- `play`：`eight-frame playful pounce-and-track loop toward a nearby moving toy, with no toy drawn in the character sheet, rows down, up, side`；`8 columns by 3 rows, row order down/up/side`。
- `listen`：`six-frame attentive communications listening loop leaning subtly toward the signal source, with no radio waves drawn in the character sheet, rows down, up, side`；`6 columns by 3 rows, row order down/up/side`。
- `react`：`six-frame one-shot friendly click reaction ending in a stable hold pose, rows down, up, side`；`6 columns by 3 rows, row order down/up/side`。

## 5. 生成后验收

1. 查看原图并确认真实透明背景，不把棋盘格当作 Alpha。
2. 检查角色身份、衣着、配色与附件在所有图集一致。
3. 检查网格行列数、行顺序和每格边界；任何跨格元素都判失败。
4. 检查首尾循环：`idle/walk/sleep/observe/play/listen` 无跳帧；`react` 末帧可保持。
5. 将选中输出复制到 `cocos/assets/resources/home/pets/cat-scout/`，不得只引用默认生成目录。
6. 将切片合并为资源键 `home/pets/cat-scout/atlas` 的 `SpriteAtlas`；图集内部帧名使用 `<state>/<direction>/frame-00`。运行时会一次加载并验证全部 120 帧，少一帧都不会切换半套资源。
7. 只有图集全帧校验通过后再把内容表 `source` 改为 `sprite-atlas`。
8. 自动验证帧数量与命名；Creator Preview 和移动设备再验证像素过滤、锚点、遮挡、点击区域与 60 FPS。

## 6. 尚需用户确认

1. 是否采用推荐的“96×96 低分辨率手绘像素风”，还是改为“非像素手绘卡通风”。
2. 是否允许内置图像生成器临时写入 `C:\Users\Administrator\.codex\generated_images`？确认后最终选中资产会复制进 `E:\codex\game\ember-echoes`，不会修改或删除其他 C 盘文件。
