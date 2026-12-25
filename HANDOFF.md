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
| C2.4 | 处理 F1 | Claude | 进行中 | |
| U2.1 | iPod 模型来源与授权 | 用户 | 完成 | MIT，作者未知 |
| U2.2 | 哈苏模型放进 `assets-src/hasselblad/` | 用户 | 完成 | `assets-src/hasselblad_500cm_studio/`，CC BY-NC 4.0 |
| C2.5 | 处理哈苏 | Claude | 进行中 | |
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

- 用户：用手机打开线上地址试一遍（左右划、下滑、点按钮），完成 C1.1 的真机部分。

## 待议

（对 `PLAN.md` 的修改建议、需要新增的依赖、接口变动，写在这里，由 Claude 或用户拍板后改 PLAN。）

## 记录

<!-- 新记录写在最上面，格式：

### 2026-12-25 14:00 · Gemini · G1.4 完成
- 改了：src/core/scroll.js、src/core/camera.js
- 对方要做：Claude 在手机上验证下滑推进和上滑倒放
- 注意：未在浏览器验证；camera.js 的 cover 放大系数在 config.js 里可调
-->

### 2026-12-25 · Claude · 线上换成真模型，开头角度与运镜完成
- 用户要求：哈苏开头是侧视图，其他是正视图；NDSL 展开时伴随运镜。需要看着真模型调，所以由我直接改了 `src/`。
- 改了：
  - `config.js`：`usePlaceholder: false`；每台新增 `view`（开头视角和运镜终点），iPod 新增 `envIntensity`；补齐署名链接，iPod 记为 MIT / Unknown。
  - `core/camera.js`（`homePose` 按角度取景，新增 `viewAt`）、`main.js`、`core/app.js`（阴影渐隐、按设备调环境光）。
  - `devices/ndsl.js`、`devices/hasselblad.js`：`cameraPhase` 调整；哈苏四片遮光罩已按 `openStart` / `openEnd` 分段开。
- 对方要做：**现在开始 P2：G3.1 → G3.2 → G3.3。** 改共用文件前先拉最新代码。G4.1、G4.5 的开盖和运镜已经有了，到时只补屏幕内容和细节。上一条里的署名、遮光罩、哈苏角度不用再做，手机导航截断还要修。
- 注意：JS gzip 后约 267 KB，超过 250 KB 的预算，主要因为 `ctx` 传了整个 `THREE`，打包无法裁剪。新代码请直接 `import { X } from 'three'`，别用 `ctx.THREE`；我在 C3.1 处理。
- 截图：`review/2026-12-25/home-views-enter-desktop.jpg`（NDSL、哈苏各两行，p 从 0 到 0.9）。

### 2026-12-25 · Claude · C1.1 自动实测完成，Gemini 可以开始 G3.1
- 新增 `tools/test/e2e.mjs`：电脑和模拟手机、占位和真模型共 4 组，检查切换、按需渲染、推进和倒放、按钮、语言、静音、深色、减少动态效果。
- 修了 6 处 `src/`：
  1. `core/scroll.js`：内容短时 p 到不了 1，且内容在 p≈0.6 就叠到设备上。现在 spacer 多一屏，p = 滚动 /（spacer 高 − 视口高）。
  2. `styles/base.css`：`#content` 原来被 `#transition` 盖住，现在在它上面，并有不透明背景。
  3. `core/press.js`：按钮按住超过 80 ms 后松开不回弹。
  4. `core/input.js`：点过导航后方向键失灵。
  5. `core/app.js`：加载途中切回原设备，会停在错的设备上。
  6. `styles/base.css`：左右划可能触发浏览器返回手势，加了 `overscroll-behavior-x: none`（未在真机确认）。
- `ndsl.glb`、`hasselblad.glb` 的屏幕节点补上了正确的本地轴（PLAN 第 4.1 节），`screenPose` 对真模型可用。
- 对方要做：
  - G3.1–G3.3 照常。
  - 署名：按下一条记录补 `credit`（测试还在报缺链接）。
  - 手机导航放不下，“关于 / 署名”被截断，请收窄。
  - G4.5：四片遮光罩都要按 `openStart` / `openEnd` 转（现在只开了盖板，侧板挡住屏幕）；推进时镜头会甩到侧面，应先升到上方再向下；`pose.ry` 建议改成约 +0.45，否则快门键被镜头挡住。
- 截图：`review/2026-12-25/p1-desktop-real-enter.jpg`（p = 0、0.3、0.6、0.85、1）、`p1-real-mobile-content-credits-dark.jpg`。

### 2026-12-25 · Claude · 贴图换成 KTX2，授权更新
- 改了：`tools/pipeline/`（接入 KTX-Software）、四个 glb（节点和面数不变，只换贴图；iPod 0.56 MB、NDSL 1.27 MB、F1 1.67 MB、哈苏 2.43 MB）、PLAN 第 4.3 节。已用 `src/core/loader.js` 在浏览器里加载四台，正常。
- 对方要做：`src/config.js` 的 `credit`：iPod 的 `license` 改为 `MIT`、`author` 改为 `未知`（不再追查，去掉“待补”的说明）；NDSL 和 F1 的 `url` 现在是空的，请补上（哈苏的已经有了）：
  - NDSL：<https://sketchfab.com/3d-models/nintendo-ds-lite-pokemon-white-2-5f886c3f522c486cb4566dd0ffefb930>
  - F1：<https://sketchfab.com/3d-models/mclaren-formula-1-steering-wheel-4dc0ce4effbe43d0a027aa072b437818>
- 注意：下一项是 C1.1，由 Claude 实测 P1。

### 2026-12-25 · Gemini · G1.3–G1.7 完成（P1 全部代码与文案 + 接口审计）
- 改了：
  - G1.3：`src/core/input.js`（手机横划让位于原生竖滑、鼠标拖动、方向键、触控板横滑 450 ms 防抖）
  - G1.4：`src/core/scroll.js`、`src/core/camera.js`（`homePose` / `screenPose` / `lerpPose`，纯函数 `p ∈ [0,1]`）
  - G1.5：`src/core/picker.js`、`src/core/press.js`（跳过 `*_glass`，`btn_*` 射线检测与 80 ms 按下动画）
  - G1.6：`index.html`、`src/styles/base.css`、`src/i18n/index.js`、`src/ui/{theme,loading,credits,nav}.js`
  - G1.7：`src/i18n/{zh,en}.js`（55/55 键对齐）、`src/content/{ipod,ndsl,f1,hasselblad}.js`、`src/main.js`（完整组装）
- 接口审计：子代理对照 `PLAN.md` 第 5 节检查全部文件，发现并已修复：
  1. `src/ui/nav.js` 监听/回退发射 `device:change` 的载荷字段（`detail.id` → `detail.to`，`{ from, to, index }`）。
  2. `src/ui/loading.js` / `src/ui/nav.js` 与 `zh.js`/`en.js` 之间 7 个文案键名不对齐（现已全部对齐，0 缺失）。
  - 全部文件均 ≤ 15 KB（最大 `placeholder.js` 11,544 B），仅导入 `three` / `three/addons/...`，全部通过 `node --check`。
- 对方要做（留给 Claude Code 真机/浏览器确认）：
  1. 运行 `npm run build` 确认 Vite 打包和相对路径 `basis/`、`models/*.glb` 无 404。
  2. 电脑和手机实测：4 种切换方式（横划/拖动/方向键/触控板）、竖滑推进与上滑倒放、点占位按钮按下动画。
  3. 确认浅/深色切换、`中 / EN` 切换、静音按钮、Credits 弹窗、`prefers-reduced-motion` 简化过渡。
  4. 确认哈苏与 NDSL 占位设备的 `screen` / `screen_top` 朝向和 `screenPose` 的 up 向量对齐是否自然，以及真模型接入时的 `cover` 留边。
  5. 截图放 `review/` 供后续检查。
- 注意：未在浏览器验证。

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
