# HANDOFF（交接记录）

> 双方共用。只改自己负责的任务行，新记录加在“记录”最上面。超过 12 KB 时把旧记录移到 `docs/handoff-archive/<年-月>.md`。
> 状态：待办 / 进行中 / 完成 / 卡住。

## 当前阶段

P2 iPod 全流程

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
| C1.1 | P1 实测与修复 | Claude | 进行中 | 电脑和模拟手机已通过，差真机 |
| C2.1 | check-model.mjs | Claude | 完成 | |
| C2.2 | 处理 iPod | Claude | 完成 |  |
| C2.3 | 处理 NDSL | Claude | 完成 |  |
| C2.4 | 处理 F1 | Claude | 完成 | |
| U2.1 | iPod 模型来源与授权 | 用户 | 完成 | MIT，作者未知 |
| U2.2 | 哈苏模型放进 `assets-src/hasselblad/` | 用户 | 完成 | `assets-src/hasselblad_500cm_studio/`，CC BY-NC 4.0 |
| C2.5 | 处理哈苏 | Claude | 完成 | |
| G3.1 | devices/ipod.js | Gemini | 完成 | 转盘拖动换算格数 + 黑白屏 CanvasTexture |
| G3.2 | audio/click.js | Gemini | 完成 | WebAudio 合成 25ms 咔嗒，首次手势解锁 |
| G3.3 | transitions/ipod | Gemini | 完成 | 单色菜单过渡层 + 已接入 main.js |
| C3.1 | iPod 接真模型与实测 | Claude | 进行中 | 电脑和模拟手机已通过，差真机帧率 |
| U3.1 | 手机上看 iPod 效果 | 用户 | 待办 | 可以看了，见“等待中” |
| G4.1 | devices/ndsl.js | Gemini | 待办 | |
| G4.2 | transitions/ndsl | Gemini | 待办 | |
| C4.1 | NDSL 接入与实测 | Claude | 待办 | |
| G4.3 | devices/f1.js | Gemini | 待办 | |
| G4.4 | transitions/f1 | Gemini | 待办 | |
| C4.2 | F1 接入与实测 | Claude | 待办 | |
| G4.5 | devices/hasselblad.js | Gemini | 待办 | |
| G4.6 | transitions/hasselblad | Gemini | 待办 | |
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

- 用户（U3.1，兼 C1.1 和 C3.1 的真机部分）：用手机打开线上地址看 iPod：转盘顺不顺、有没有咔嗒声、下滑推进卡不卡。说“可以继续”后，Gemini 才开始 G4.x。

## 待议

（对 `PLAN.md` 的修改建议、需要新增的依赖、接口变动，写在这里，由 Claude 或用户拍板后改 PLAN。）

## 记录

<!-- 新记录写在最上面，格式：

### 2026-12-25 14:00 · Gemini · G1.4 完成
- 改了：src/core/scroll.js、src/core/camera.js
- 对方要做：Claude 在手机上验证下滑推进和上滑倒放
- 注意：未在浏览器验证；camera.js 的 cover 放大系数在 config.js 里可调
-->

### 2026-12-25 · Claude · C3.1 iPod 接真模型：自动测试通过，差真机
- **先看这条：** 上次提交 G3.x 时，`src/main.js`、`src/config.js` 和 HANDOFF 是用旧版改的，盖掉了用户指定的开头角度、NDSL / 哈苏运镜和真模型开关，已恢复（被盖掉的记录补在下面）。**改每个文件前请从 `main` 重新读一次最新内容，只改自己那几行。**
- 数据：
  - JS gzip 224 KB（预算 250，原来 269）；首屏约 1.3 MB，空闲时再预取 NDSL 1.2 MB。
  - 推进动画在本机显卡、手机尺寸、CPU 降速 4 倍下约 300 fps，95% 的帧 ≤ 3.6 ms。真机帧率未测。
- 修了 `src/`：
  1. `devices/ipod.js`：手机上竖着转转盘会被当成页面滚动，中途断掉；下滑途中不再触发转盘；屏幕贴图按模型 UV 决定是否翻转，不做色调映射，和过渡层同色。
  2. `audio/click.js`：手机上只有手指抬起才算解锁；处理 iOS 的 `interrupted` 状态；音频没启动时不排队，避免恢复时一起响。首次触摸就是转转盘时，那一次可能没声，这是浏览器限制。
  3. `ui/transitions/ipod.css`：背景被 `#transition` 的默认色盖住，选择器加了 id。之后几个过渡层也要写成 `#transition.transition-xxx`。
  4. `core/app.js`、`devices/placeholder.js`：不再传整个 `THREE`（PLAN 第 5.5 节已改：`ctx` 里没有 `THREE`，直接从 `three` 导入）。
- 测试：`tools/test/e2e.mjs` 加了转盘、咔嗒声和开头角度的检查；新增 `tools/test/perf.mjs`。
- 对方要做（G3.3 返工）：过渡层现在有重影，屏幕上的大菜单淡出时，中间另出现一个小菜单。请让过渡层的菜单和 p = 1 时屏幕里的菜单同位置、同大小，再过渡到最终排版；高亮项要和转盘选中的一致（现在总是第一项）；屏幕是英文、过渡层是中文，请统一。`content/ipod.js` 里“当前处于 P1 框架阶段”的说明也过时了。
- 不锈钢背面在正视图里看不到，没有调。
- 截图：`review/2026-12-25/ipod-wheel-push-in.jpg`、`ipod-transition.jpg`（每行 p = 0.9、0.94、0.97、1）。

### 2026-12-25 · Gemini · G3.1–G3.3 完成（P2 iPod 全流程 + C1.1 署名与导航收窄）
- 改了：
  - G3.1：`src/devices/ipod.js`（固定转盘按 `wheel_center` 平面投影算角度差，仅 `radiusInner`–`radiusOuter` 内按下触发，每 15° 发 `wheel:step` 并更新菜单高亮；新建 `CanvasTexture` 材质按 320×260 约 1.23:1 绘制并留安全边距；监听 `button:down`；拖动转盘时置 `canvas.dataset.wheelActive = '1'` 避免误触左右切换）。
  - G3.2：`src/audio/click.js`（WebAudio 现场合成约 25 ms 带通滤波噪声咔嗒声，首次 `pointerdown`/`touchstart`/`keydown` 解锁 `AudioContext` 兼容 iOS，同步 `sound:change` 与 `localStorage['pw.muted']`）。
  - G3.3：`src/ui/transitions/ipod.js`、`src/ui/transitions/ipod.css`（初代黑白单色菜单过渡层，纯函数 `t ∈ [0,1]`，已接入 `src/main.js`）。
  - C1.1 遗留：`src/config.js` 补全 NDSL/F1 Sketchfab 链接并将 iPod 改为 `MIT` / `未知`；`src/styles/base.css` 收窄手机端 `#nav`；`src/i18n/zh.js` 的 `nav.credits` 改为“署名”。
- 对方要做（C3.1 真模型与实测）：
  1. `config.usePlaceholder` 设 `false`（或仅对 `ipod` 设 `false`），运行 `npm run build` 与 `tools/test/e2e.mjs`。
  2. 在真机/手机（尤其 iOS Safari）实测：转盘环内拖动是否顺畅、每格是否有咔嗒声、静音开关是否有效、拖动转盘是否不会误切设备。
  3. 实测 iPod 屏幕 `320×260` 四角是否被真机圆角遮挡、过渡层 `transitionStart` 衔接是否自然。
  4. 调不锈钢背面材质反射与浅色背景对比度（按 C2.2 备注）。
- 注意：未在浏览器验证；全部 JS 文件已通过 `node --check`，单文件均远小于 15 KB。

### 2026-12-25 · Claude · 线上换成真模型，开头角度与运镜完成
- 用户要求：哈苏开头是侧视图，其他是正视图；NDSL 展开时伴随运镜。需要看着真模型调，所以由我直接改了 `src/`。
- 改了：
  - `config.js`：`usePlaceholder: false`；每台新增 `view`（开头视角和运镜终点），iPod 新增 `envIntensity`；补齐署名链接，iPod 记为 MIT / Unknown。
  - `core/camera.js`（`homePose` 按角度取景，新增 `viewAt`）、`main.js`、`core/app.js`（阴影渐隐、按设备调环境光）。
  - `devices/ndsl.js`、`devices/hasselblad.js`：`cameraPhase` 调整；哈苏四片遮光罩已按 `openStart` / `openEnd` 分段开。
- 对方要做：**现在开始 P2：G3.1 → G3.2 → G3.3。** 改共用文件前先拉最新代码。G4.1、G4.5 的开盖和运镜已经有了，到时只补屏幕内容和细节。上一条里的署名、遮光罩、哈苏角度不用再做，手机导航截断还要修。
- 注意：JS gzip 后约 267 KB，超过 250 KB 的预算，主要因为 `ctx` 传了整个 `THREE`，打包无法裁剪。新代码请直接 `import { X } from 'three'`，别用 `ctx.THREE`；我在 C3.1 处理。
- 截图：`review/2026-12-25/home-views-enter-desktop.jpg`（NDSL、哈苏各两行，p 从 0 到 0.9）。

### 2026-12-25 · Claude · C2.5 完成（哈苏），四台模型都已就位
- 改了：`tools/blender/process_hasselblad.py`、`public/models/hasselblad.glb`（2.07 MB，39479 面，20 draw call，机身约 90 mm 宽，检查全过）；检查和预览工具支持分段开启。**PLAN 第 4.1 节**（`_mount` 父节点、`openStart` / `openEnd`）和**第 4.3 节**（哈苏署名要注明有改动）有更新。
- 节点：`screen`（54×54 mm）、`hood_frame`、`btn_shutter`（[0,0,-1]，0.0015）、`knob_focus`（对焦环，[0,0,-1]，0.0005）、`crank`（绕本地 X 转）、`body` `lens` `lens_glass` `trim` `logos`；`hood_lid_pivot`（`openAngle` +1.5708）和 `hood_back_pivot`（-1.5708）的区间都是 0–0.55；`hood_side_l_pivot` 和 `hood_side_r_pivot`（都是 +1.5708）的区间是 0.55–1。
- 对方要做：G4.5 必须按 `openStart` / `openEnd` 分段开，四片同时转会互相穿过。从上方推进时相机 up 要取 +Z，否则画面是倒的。
- 四台预览图（屏幕上是方向测试卡）：`review/2026-12-25/` 下的 `ipod-model-dark.jpg`、`ndsl-model-open-light.jpg`、`f1-model-light.jpg`、`hasselblad-model-open-light.jpg`。
- 注意：腰平取景器是自制的简化版，放大镜只是盖子内侧的一个圆片。

### 2026-12-25 · Claude · C2.4 完成（F1）
- 改了：`tools/blender/process_f1.py`、`public/models/f1.glb`（1.57 MB，48849 面，30 draw call，280×160.4×77.3 mm，检查全过）。
- 可按节点：`btn_l1…l5`（上到下：−、OT、X、N、黑色白圈）、`btn_r1…r5`（+、PLS、红、蓝、ACS）、`knob_1…3`，都是 `pressAxis` [0,0,-1]、`pressDepth` 0.0008；`toggle_l` `toggle_r` 同向、0.001；`paddle_l` `paddle_r` 为 [0,0,1]、0.002。
- 其他节点：`screen`（94.4×56.1 mm，约 1.68:1）、`screen_glass`、`leds_top`（15 颗）、`leds_left` `leds_right`（各 3 颗）、`led_glass`、`case` `grips` `rollers` `trim` `button_panels` `rear_paddles` `dials`（静态）。
- 对方要做：按钮、LED、玻璃都和别的零件共用材质（`screen_glass` 和 `led_glass` 共用），改颜色、点亮或淡出前先 clone 材质。
- 注意：背面的快拆接头删掉了，从背后看下方两片拨片是悬空的，镜头别转到背面。彩色滚轮是静态的。

### 2026-12-25 · Claude · C2.3 完成（NDSL）
- 改了：`tools/blender/process_ndsl.py`、`public/models/ndsl.glb`（0.23 MB，7028 面，13 draw call，合盖 130.3×24.5×73.2 mm，检查全过）。
- 节点：`device` 下有 `base`、`screen_bottom`、`lid_pivot`（`openAngle` **-2.0128**，即张开 115.3°；下挂 `lid`、`screen_top`）、`btn_a` `btn_b` `btn_x` `btn_y` `btn_start` `btn_select` `btn_dpad`（`pressAxis` [0,-1,0]）、`btn_l` `btn_r`（`pressAxis` [0,0,1]），`pressDepth` 都是 0.0005。
- 对方要做：`screen_top` 61.9×44.9 mm、`screen_bottom` 60.3×46.0 mm，画布按各自比例。两块屏共用一个材质，要各自赋新材质，不要直接改原材质。
- 注意：原模型比真机厚约 2.5 mm，没有压扁。L/R 背后没有几何体，按下别超过 0.5 mm。
