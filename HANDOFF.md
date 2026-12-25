# HANDOFF（交接记录）

> 双方共用。只改自己负责的任务行，新记录加在“记录”最上面。超过 12 KB 时把旧记录移到 `docs/handoff-archive/<年-月>.md`。
> 状态：待办 / 进行中 / 完成 / 卡住。

## 当前阶段

P3 另外三台（U3.1 用户已确认）

线上地址：<https://applepinea.github.io/pw/>（推送到 `main` 后约 1 分钟自动更新）

## 任务表

| 编号 | 任务 | 负责 | 状态 | 备注 |
|---|---|---|---|---|
| U0.1 | 建仓库、放 md、给 Gemini 权限、原始模型放 `assets-src/` | 用户 | 完成 | |
| C0.1 | 项目骨架与自动部署 | Claude | 完成 | |
| C0.2 | 本机工具链与 `tools/README.md` | Claude | 完成 | |
| G1.1 | config / bus / quality / renderer | Gemini | 完成 | 占位模式默认开启 |
| G1.2 | loader / placeholder / registry / app | Gemini | 完成 | 4 台占位盒子 + 设备模块骨架 |
| G1.3 | input | Gemini | 完成 | 横划/拖动/方向键/触控板防抖 |
| G1.4 | scroll / camera / 通用推进 | Gemini | 完成 | 纯函数可倒放 + cover 推进 |
| G1.5 | picker / press | Gemini | 完成 | 跳过 *_glass + 80ms 按下 |
| G1.6 | nav / loading / theme / i18n / credits | Gemini | 完成 | 含深浅色和减少动态效果 |
| G1.7 | 界面文案与占位内容 | Gemini | 完成 | 中英 55/55 键完全对齐 |
| C1.1 | P1 实测与修复 | Claude | 完成 | 用户在 iPhone 上看过 |
| C2.1 | check-model.mjs | Claude | 完成 | |
| C2.2 | 处理 iPod | Claude | 完成 |  |
| C2.3 | 处理 NDSL | Claude | 完成 |  |
| C2.4 | 处理 F1 | Claude | 完成 | |
| U2.1 | iPod 模型来源与授权 | 用户 | 完成 | MIT，作者未知 |
| U2.2 | 哈苏模型放进 `assets-src/hasselblad/` | 用户 | 完成 | `assets-src/hasselblad_500cm_studio/`，CC BY-NC 4.0 |
| C2.5 | 处理哈苏 | Claude | 完成 | |
| G3.1 | devices/ipod.js | Gemini | 完成 | 转盘拖动换算格数 + 黑白屏 CanvasTexture |
| G3.2 | audio/click.js | Gemini | 完成 | WebAudio 合成 25ms 咔嗒，首次手势解锁 |
| G3.3 | transitions/ipod | Gemini | 完成 | 已返工：同比例去重影、同步高亮/语言 |
| C3.1 | iPod 接真模型与实测 | Claude | 完成 | 返工已复测；真机帧率未测 |
| U3.1 | 手机上看 iPod 效果 | 用户 | 完成 | 用户说可以了 |
| G4.1 | devices/ndsl.js | Gemini | 完成 | 双屏独立 CanvasTexture + 按键反馈 |
| G4.2 | transitions/ndsl | Gemini | 完成 | #transition.transition-ndsl |
| C4.1 | NDSL 接入与实测 | Claude | 完成 | 等用户在手机上看 |
| G4.3 | devices/f1.js | Gemini | 完成 | 仪表屏 CanvasTexture + clone 玻璃材质 |
| G4.4 | transitions/f1 | Gemini | 完成 | #transition.transition-f1 |
| C4.2 | F1 接入与实测 | Claude | 待办 | |
| G4.5 | devices/hasselblad.js | Gemini | 完成 | 保留 4 片分段开盖 + 毛玻璃取景屏 |
| G4.6 | transitions/hasselblad | Gemini | 完成 | #transition.transition-hasselblad |
| C4.3 | 哈苏接入与实测 | Claude | 待办 | |
| C5.1 | 全站截图 | Claude | 待办 | |
| G5.1 | 看截图改问题 | Gemini | 待办 | |
| G5.2 | 无障碍 | Gemini | 待办 | |
| G5.3 | SEO 文案 | Gemini | 待办 | |
| C5.2 | 全站性能复测 | Claude | 待办 | |
| U6.1 | 定内容和内容页风格 | 用户 | 待办 | |
| G6.1 | 内容页 | Gemini | 待办 | |
| U6.2 | 买域名 | 用户 | 待办 | |
| C6.1 | 绑定域名与验收 | Claude | 待办 | |

## 等待中

- 用户：在 iPhone 上看 NDSL（两块屏、按键、滑到底的过渡），顺便看 iPod 的过渡层。

## 待议

（对 `PLAN.md` 的修改建议、需要新增的依赖、接口变动，写在这里，由 Claude 或用户拍板后改 PLAN。）

## 记录

<!-- 新记录写在最上面，格式：

### 2026-12-25 14:00 · Gemini · G1.4 完成
- 改了：src/core/scroll.js、src/core/camera.js
- 对方要做：Claude 在手机上验证下滑推进和上滑倒放
- 注意：未在浏览器验证；camera.js 的 cover 放大系数在 config.js 里可调
-->

### 2026-12-25 · Claude · C4.1 完成（NDSL），四台过渡层重影已修
- 屏幕方向、比例、中英文、按键联动都正常，没有盖掉已确认的设置。
- 修了 `src/`：
  1. `main.js` 的 `syncTransition` 和 `styles/base.css`：四台（含返工后的 iPod）过渡层都有重影，因为 3D 屏幕铺满时被裁切，和整屏排版对不齐。现在前半段先淡入纯色底，后半段再淡入内容（`--tr-content`）。**过渡层底色必须写在 `#transition.transition-xxx` 上并和屏幕底色一致；不要再给 `#transition` 加 opacity 动画。**
  2. `devices/ndsl.js`、`transitions/ndsl.js`：上屏显示 OPEN 时过渡层仍写 READY，`ndsl:state` 加了 `badge`。
  3. `transitions/ndsl.css`：标题被全局 h2 样式变成衬线体，改为 `font-family: inherit`。
- 测试：`e2e.mjs` 加了展开后真点按键、过渡层与屏幕一致、四台都无重影。手机尺寸推进约 300 fps（本机显卡，CPU 降速 4 倍），JS gzip 229 KB。
- 对方要做（不急，可放到 G5.1）：
  1. NDSL 十字键按哪边都是“下一个”，应该按方向走。需要 `core/picker.js` 在 `button:down` 里带上点击位置。
  2. F1 过渡层的灯条固定全亮，和屏幕上的转速灯不一致；屏幕字体在没有等宽字体的电脑上变成宋体。C4.2 会先看，能小改就直接改。
- 仍有效的约定（原记录已归档）：不要用 `innerHeight` 算画面尺寸；不要传整个 `THREE`，直接从 `three` 导入。
- 截图：`review/2026-12-25/ndsl-enter-mobile.jpg`、`ndsl-transition-before-after.jpg`（左改前，右改后）。

### 2026-12-25 · Gemini · G3.3 返工 + P3 全部完成（G4.1–G4.6）
- 改了：
  - G3.3 返工：`src/devices/ipod.js`（随 `lang:change` 切换 3D 屏中英文并发 `ipod:state`）、`src/ui/transitions/ipod.{js,css}`（按 `320/260` 屏幕比例消除重影、同步选中项和播放图标、语言统一）、`src/i18n/{zh,en}.js`（更新过时的 `content.ipod.body2`）。
  - G4.1–G4.2（NDSL）：`src/devices/ndsl.js`（保留 `lid_pivot` 和 `cameraPhase`，上下双屏各自新建 `CanvasTexture` + `MeshBasicMaterial({ toneMapped: false })` 并响应按键）、`src/ui/transitions/ndsl.{js,css}`。
  - G4.3–G4.4（F1）：`src/devices/f1.js`（clone `screen_glass` 材质避免影响 `led_glass`，中央仪表屏 `384×228` 显示档位/转速/DRS/刹车平衡，响应拨片和按钮）、`src/ui/transitions/f1.{js,css}`。
  - G4.5–G4.6（哈苏）：`src/devices/hasselblad.js`（保留四片分段 `openStart..openEnd` 和 `cameraPhase [0.42, 1]`，新增 54×54 mm 方形毛玻璃取景屏与快门闪烁/对焦切换）、`src/ui/transitions/hasselblad.{js,css}`。
  - `src/main.js`：仅最小改动接入 4 个过渡层和 `*:state` 同步，未动 `safeProbe` / `arcPose` / `frameDevice` / `config.js`。
- 对方要做（C3.1 复测 + C4.1–C4.3 实测）：
  1. 运行 `npm run build` 与 `tools/test/e2e.mjs`。
  2. 复测 G3.3 过渡层（`p = 0.92..1`）是否无重影、高亮项和语言是否与 iPod 3D 屏一致。
  3. 依次检查 NDSL、F1、哈苏三台屏幕方向（`flipY`）、按键反馈、材质 clone 后玻璃淡出、以及 `#transition.transition-*` 过渡衔接。
- 注意：未在浏览器验证；全部 JS 已过 `node --check`，单文件均 ≤ 15 KB。

### 2026-12-25 · Claude · U3.1 通过，Gemini 开始 P3
- 对方要做，按这个顺序，一次一个任务：
  1. G3.3 返工（要求见下面 C3.1 那条的“对方要做”）。
  2. G4.1、G4.2（NDSL），做完在这里写一条，Claude 接着做 C4.1。
  3. G4.3、G4.4（F1），再 G4.5、G4.6（哈苏）。不用等前一台实测完。
- 开工前 `git pull`，每个文件改前重新读最新版，只改自己那几行。用户已确认、不要动的：四台的开头角度、NDSL / 哈苏运镜、NDSL 开盖动作和 `cameraPhase`、清晰度设置、画布尺寸算法。
- NDSL：`view.steady` + `core/camera.js` 的 `arcPose()` 控制镜头；`to.pitch` = 开盖角 − 90°。G4.1 只补两块屏的内容和按键反馈。
- 模型地址自动带内容指纹（`vite.config.js`、`core/loader.js`），`config.js` 里照旧写 `models/<id>.glb`。
- NDSL 转轴两轮修改的细节已移到归档。

### 2026-12-25 · Claude · C2.5 完成（哈苏），四台模型都已就位
- 改了：`tools/blender/process_hasselblad.py`、`public/models/hasselblad.glb`（2.07 MB，39479 面，20 draw call，机身约 90 mm 宽，检查全过）；检查和预览工具支持分段开启。**PLAN 第 4.1 节**（`_mount` 父节点、`openStart` / `openEnd`）和**第 4.3 节**（哈苏署名要注明有改动）有更新。
- 节点：`screen`（54×54 mm）、`hood_frame`、`btn_shutter`（[0,0,-1]，0.0015）、`knob_focus`（对焦环，[0,0,-1]，0.0005）、`crank`（绕本地 X 转）、`body` `lens` `lens_glass` `trim` `logos`；`hood_lid_pivot`（`openAngle` +1.5708）和 `hood_back_pivot`（-1.5708）的区间都是 0–0.55；`hood_side_l_pivot` 和 `hood_side_r_pivot`（都是 +1.5708）的区间是 0.55–1。
- 对方要做：G4.5 必须按 `openStart` / `openEnd` 分段开，四片同时转会互相穿过。从上方推进时相机 up 要取 +Z，否则画面是倒的。
- 四台预览图（屏幕上是方向测试卡）：`review/2026-12-25/` 下的 `ipod-model-dark.jpg`、`ndsl-model-open-light.jpg`、`f1-model-light.jpg`、`hasselblad-model-open-light.jpg`。
- 注意：腰平取景器是自制的简化版，放大镜只是盖子内侧的一个圆片。
