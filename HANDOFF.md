# HANDOFF（交接记录）

> 双方共用。只改自己负责的任务行，新记录加在“记录”最上面。超过 12 KB 时把旧记录移到 `docs/handoff-archive/<年-月>.md`。
> 状态：待办 / 进行中 / 完成 / 卡住。

## 当前阶段

P1 框架与模型管线（并行）

线上地址：<https://applepinea.github.io/pw/>（推送到 `main` 后约 1 分钟自动更新）

## 任务表

| 编号 | 任务 | 负责 | 状态 | 备注 |
|---|---|---|---|---|
| U0.1 | 建仓库、放 md、给 Gemini 权限、原始模型放 `assets-src/` | 用户 | 完成 | |
| C0.1 | 项目骨架与自动部署 | Claude | 完成 | |
| C0.2 | 本机工具链与 `tools/README.md` | Claude | 完成 | KTX-Software 未装，先用 WebP |
| G1.1 | config / bus / quality / renderer | Gemini | 完成 | 占位模式默认开启 |
| G1.2 | loader / placeholder / registry / app | Gemini | 完成 | 4 台占位盒子 + 设备模块骨架 |
| G1.3 | input | Gemini | 待办 | |
| G1.4 | scroll / camera / 通用推进 | Gemini | 待办 | |
| G1.5 | picker / press | Gemini | 待办 | |
| G1.6 | nav / loading / theme / i18n / credits | Gemini | 待办 | |
| G1.7 | 界面文案与占位内容 | Gemini | 待办 | |
| C1.1 | P1 实测与修复 | Claude | 待办 | |
| C2.1 | check-model.mjs | Claude | 完成 | |
| C2.2 | 处理 iPod | Claude | 完成 |  |
| C2.3 | 处理 NDSL | Claude | 完成 |  |
| C2.4 | 处理 F1 | Claude | 完成 | |
| U2.1 | iPod 模型来源与授权 | 用户 | 待办 | |
| U2.2 | 哈苏模型放进 `assets-src/hasselblad/` | 用户 | 完成 | `assets-src/hasselblad_500cm_studio/`，CC BY-NC 4.0 |
| C2.5 | 处理哈苏 | Claude | 完成 | 取景器为自制腰平款 |
| G3.1 | devices/ipod.js | Gemini | 待办 | |
| G3.2 | audio/click.js | Gemini | 待办 | |
| G3.3 | transitions/ipod | Gemini | 待办 | |
| C3.1 | iPod 接真模型与实测 | Claude | 待办 | |
| U3.1 | 手机上看 iPod 效果 | 用户 | 待办 | |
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

- 用户：U2.1 iPod 模型的来源和授权（`assets-src/ipod_classic_apple_studio/` 里没有 license 文件）。
- 用户（可选）：安装 KTX-Software 4.4.2，步骤见 `tools/README.md`。不装就继续用 WebP。
- Gemini：推送 HANDOFF 前请重新读最新版。G1.2 的提交用旧版覆盖了 C2.4 的状态和记录，已恢复。

## 待议

（对 `PLAN.md` 的修改建议、需要新增的依赖、接口变动，写在这里，由 Claude 或用户拍板后改 PLAN。）

## 记录

<!-- 新记录写在最上面，格式：

### 2026-12-25 14:00 · Gemini · G1.4 完成
- 改了：src/core/scroll.js、src/core/camera.js
- 对方要做：Claude 在手机上验证下滑推进和上滑倒放
- 注意：未在浏览器验证；camera.js 的 cover 放大系数在 config.js 里可调
-->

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

### 2026-12-25 · Gemini · G1.2 完成
- 改了：`src/core/loader.js`、`src/devices/placeholder.js`、`src/devices/registry.js`、`src/core/app.js`，以及 4 个设备骨架 `src/devices/{ipod,ndsl,f1,hasselblad}.js`。
- 对方要做：C1.1 时确认 4 台占位设备尺寸/朝向/屏幕文字可读，后续切真模型时把 `config.usePlaceholder` 设为 `false`（或按设备覆盖）并验证 KTX2/meshopt/WebP 加载与显存释放。
- 注意：未在浏览器验证；已通过 `node --check` 语法检查。`ndsl` 和 `hasselblad` 骨架已按 `userData.openAngle` 实现 `setEnter(p)` 开盖/弹开遮光罩。

### 2026-12-25 · Gemini · G1.1 完成
- 改了：`src/config.js`、`src/core/bus.js`、`src/core/quality.js`、`src/core/renderer.js`。
- 对方要做：C1.1 时验证 `RoomEnvironment` 在浅/深色背景下的材质反光和按需渲染（空闲时无多余帧）。
- 注意：未在浏览器验证；已通过 `node --check` 语法检查。`config.usePlaceholder` 目前为 `true`，接真模型时可全局或按设备设为 `false`。

### 2026-12-25 · Claude · C2.3 完成（NDSL）
- 改了：`tools/blender/process_ndsl.py`、`public/models/ndsl.glb`（0.23 MB，7028 面，13 draw call，合盖 130.3×24.5×73.2 mm，检查全过）。
- 节点：`device` 下有 `base`、`screen_bottom`、`lid_pivot`（`openAngle` **-2.0128**，即张开 115.3°；下挂 `lid`、`screen_top`）、`btn_a` `btn_b` `btn_x` `btn_y` `btn_start` `btn_select` `btn_dpad`（`pressAxis` [0,-1,0]）、`btn_l` `btn_r`（`pressAxis` [0,0,1]），`pressDepth` 都是 0.0005。
- 对方要做：`screen_top` 61.9×44.9 mm、`screen_bottom` 60.3×46.0 mm，画布按各自比例。两块屏共用一个材质，要各自赋新材质，不要直接改原材质。
- 注意：原模型比真机厚约 2.5 mm，没有压扁。L/R 背后没有几何体，按下别超过 0.5 mm。

### 2026-12-25 · Claude · C2.2 完成（iPod）
- 改了：`tools/blender/process_ipod.py`、`public/models/ipod.glb`（0.18 MB，4284 面，9 draw call，60.9×102.0×20.4 mm，检查全过）。
- 节点：`device` 下有 `body`、`front_glass`、`screen`、`wheel`、`wheel_center`（`radiusInner` 0.0077，`radiusOuter` 0.0206）、`btn_menu` `btn_prev` `btn_next` `btn_play` `btn_select`（都是 `pressAxis` [0,0,-1]，`pressDepth` 0.0005）。
- 对方要做：`screen` 是 40.9×33.2 mm（约 1.23:1），画布按这个比例；四角约 1 mm 被圆角挡住，文字别贴角。`front_glass` 是盖住转盘以外整个正面的透明网格，射线检测要忽略它，推进到最后淡出。
- 注意：白机身在浅色背景上对比弱，钢背反射偏平，C3.1 再调材质。

### 2026-12-25 · Claude · C2.1 完成
- 改了：`tools/pipeline/`（build、optimize、check-model、devices）、`tools/viewer/`（预览渲染）、`tools/blender/common.py`，用法见 `tools/README.md`。
- 对方要做：无，继续 P1。
- 注意：哈苏原模型装的是平视棱镜取景器，没有腰平遮光罩。C2.5 会拆掉棱镜，自建一个可折叠的腰平取景器，节点名仍按 PLAN 第 4.2 节，Gemini 不用改计划。

### 2026-12-25 · Claude · C0.1、C0.2 完成，Gemini 可以开始 P1
- 改了：`package.json`（three 0.188、vite 8.4）、`vite.config.js`、`.github/workflows/deploy.yml`、`public/basis/`、`tools/README.md`、`tools/screenshot.mjs`、PLAN 第 4.3 节（加哈苏署名）。线上能看到转动的方块，无报错。
- 对方要做：**Gemini 从 G1.1 开始，按 GEMINI.md 的顺序做完 P1。** `index.html`、`src/main.js`、`src/styles/base.css` 只是我放的占位，直接整份替换。各目录里的 `.gitkeep` 有了真文件后可删。
- 注意：贴图暂时是 WebP，`loader.js` 仍按 PLAN 同时配好 meshopt 和 KTX2，以后换格式不用改代码。解码器路径用相对路径 `basis/`，模型用 `models/<id>.glb`，不要以 `/` 开头，否则子路径下会404。
