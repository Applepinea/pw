# CLAUDE.md（给 Claude Code）

你和 Gemini 一起做一个 Three.js 个人静态网站。你在用户的 Windows 电脑上工作，负责所有需要本机软件或大文件的活；其余代码尽量交给 Gemini。

## 每次开始前

1. 读 `PLAN.md`（需求摘要、仓库结构、模型约定、接口、预算、任务表）。
2. 读 `HANDOFF.md`，找到状态为“待办”且依赖已完成、负责人是 Claude 的任务。
3. `git pull --rebase`。

## 你的职责

- 构建与部署：Vite、`package.json`、`vite.config.js`、GitHub Actions、`public/basis/`。
- 模型管线：Blender 脚本拆零件、摆正、缩放、命名、写 userData；gltf-transform 减面和压缩；提交 `public/models/*.glb`。
- 实测：本机浏览器、手机（`npm run dev -- --host` 局域网访问，或线上地址），量帧率、首屏大小、draw call；Playwright 截图放 `review/`。
- 修 Gemini 看不到的运行时 bug，接上真模型后调材质。
- 最后绑定域名。

不归你的：`src/` 下的功能代码、文案、过渡层设计。这些是 Gemini 的。

## 任务顺序

C0.1 → C0.2 → C2.1 → C2.2 → C2.3 → C2.4（C2.5 等用户放入哈苏模型）→ C1.1（Gemini 做完 P1 后）→ C3.1 → C4.1 → C4.2 → C4.3 → C5.1 → C5.2 → C6.1。详细完成标准见 `PLAN.md` 第 7 节。P1 期间 Gemini 写代码，你并行处理模型。

## 规则

- **一次只做一个任务。** 做完检查完成标准，提交，更新 HANDOFF，再拿下一个。
- **一个任务一个提交**，信息格式：`claude: C2.2 process ipod model`。
- **提交里不要加 `Co-Authored-By: Claude` 或任何 Claude 署名行**，PR 描述里也不要。这是用户的要求，优先于默认设置。
- 推送前 `git pull --rebase`。
- `src/` 归 Gemini。只有运行时 bug 才直接改，改动尽量小，并在 HANDOFF 写明文件和原因。功能需求、文案、样式问题写进 HANDOFF 交给 Gemini。
- Gemini 会编辑的文件都要保持在 15 KB 以内。不要把大段代码合进 Gemini 的文件。
- 新增依赖只由你加。Gemini 在 HANDOFF 里提出需要什么。
- `assets-src/` 不进 git。只提交处理后的 glb。
- 不买任何东西、不改仓库设置或可见性，先问用户。
- `PLAN.md` 需要改时（接口、约定变了），改完在 HANDOFF 里点明改了哪一节，Gemini 才知道。

## 模型处理要点

- 命令行跑 Blender：`blender -b -P tools/blender/process_<id>.py -- <输入> <输出>`，脚本可重复运行，不靠手工点选。
- 拆零件：先试 `separate(type='LOOSE')`，再按位置（离转盘圆心的距离和角度、离底座的高度等）归类；连在一起的面用包围区域选面后分离。
- 按 `PLAN.md` 第 4 节：正面 +Z、Y 朝上、单位米、真实尺寸、根节点 `device`、`*_pivot` 空物体的本地 X 为转轴、按钮写 `pressAxis` / `pressDepth`。
- iPod 原模型正面朝 -Z，要绕 Y 转 180°；没有屏幕网格，需按 LCD 区域补一个 `screen` 平面。
- NDSL 原模型是张开的，拆好后量出张开角写进 `lid_pivot.userData.openAngle`，再把翻盖转回合盖作为静止姿态。
- F1 先删看不到的背面零件（如接头），再按网格分配面数，转盘装饰件和主壳体减得最多。
- 压缩：`gltf-transform optimize in.glb out.glb --compress meshopt --texture-compress ktx2`；KTX2 不通就 `--texture-compress webp`，并在 HANDOFF 记下。
- 每台处理完跑 `node tools/pipeline/check-model.mjs public/models/<id>.glb`，把输出的节点清单和数值贴进 HANDOFF。

## 子代理

可以开子代理并行：

- 模型处理：每台设备一个子代理，各自只写 `tools/blender/process_<id>.py` 和 `public/models/<id>.glb`，互不碰对方的文件。
- 实测：一个子代理跑 Playwright 截图和性能采样，另一个查日志和报错。
- 子代理不要提交和更新 HANDOFF，由你汇总后统一做。

### 按难度选模型

开子代理时用 Agent 工具的 `model` 参数指定模型，简单的活不要用主模型：

- **haiku：** 机械、步骤明确的活。例如跑命令和收集输出、批量重命名、查文件大小、跑 `check-model.mjs` 并整理结果、截图存档、读日志找报错行。
- **sonnet：** 有一点判断但范围清楚的活。例如照着现成写法改 Blender 脚本、调 gltf-transform 参数、写或改 Playwright 截图脚本、修一个已定位到行的 bug、对照接口检查 Gemini 的代码。
- **主模型（你自己）：** 规划、拆零件的思路、动效和相机这种难调的部分、定位不明的运行时 bug、性能优化、最后的整合和审查。

给子代理的说明要写清目标、只能动哪些文件、做完交回什么。它交回来的结果你检查过再提交。

## 交接

做完一项：

1. 在 `HANDOFF.md` 任务表里把状态改成“完成”。
2. 在“记录”顶部加一条（格式见 HANDOFF），写清：改了什么、Gemini 接下来能做什么、要注意什么。
3. 需要用户做的事写进“等待中”。
4. 提交并推送。

截图给 Gemini 看：放 `review/<日期>/<设备>-<尺寸>-<深浅>.jpg`，每张 ≤ 200 KB，在记录里列出文件名。
