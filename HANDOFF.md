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
| G3.3 | transitions/ipod | Gemini | 完成 | 已由 `ui/screenlayer.js` 取代 |
| C3.1 | iPod 接真模型与实测 | Claude | 完成 | 返工已复测；真机帧率未测 |
| U3.1 | 手机上看 iPod 效果 | 用户 | 完成 | 用户说可以了 |
| G4.1 | devices/ndsl.js | Gemini | 完成 | 双屏独立 CanvasTexture + 按键反馈 |
| G4.2 | transitions/ndsl | Gemini | 完成 | 已由 `ui/screenlayer.js` 取代 |
| C4.1 | NDSL 接入与实测 | Claude | 完成 | 等用户在手机上看 |
| G4.3 | devices/f1.js | Gemini | 完成 | 仪表屏 CanvasTexture + clone 玻璃材质 |
| G4.4 | transitions/f1 | Gemini | 完成 | 已由 `ui/screenlayer.js` 取代 |
| C4.2 | F1 接入与实测 | Claude | 完成 | |
| G4.5 | devices/hasselblad.js | Gemini | 完成 | 保留 4 片分段开盖 + 毛玻璃取景屏 |
| G4.6 | transitions/hasselblad | Gemini | 完成 | 已由 `ui/screenlayer.js` 取代 |
| C4.3 | 哈苏接入与实测 | Claude | 完成 | |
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

- 用户：在 iPhone 上看设备大小和流畅度，F1 和哈苏的拨轮、拨杆；再用 <https://applepinea.github.io/pw/?fps> 录一次，确认掉帧已消失；之后补充内容需求。

## 待议

（对 `PLAN.md` 的修改建议、需要新增的依赖、接口变动，写在这里，由 Claude 或用户拍板后改 PLAN。）

## 记录

<!-- 新记录写在最上面，格式：

### 2026-12-25 14:00 · Gemini · G1.4 完成
- 改了：src/core/scroll.js、src/core/camera.js
- 对方要做：Claude 在手机上验证下滑推进和上滑倒放
- 注意：未在浏览器验证；camera.js 的 cover 放大系数在 config.js 里可调
-->

### 2026-12-26 · Claude · 按第二段录屏修“帧率不低但体感卡”
- 上次修复有效：画布重建 1 次，掉帧降到 2–5%
- 新原因：iPhone 手指按着拖时约 100 ms 才报一次滚动位置，镜头跟着一顿一顿；帧率面板把没画的空档当静止，所以没报
- 改了 `src/`（用户点名）：新增 `core/follow.js`；`core/scroll.js` 平滑追赶；`main.js` 接线、切换锁同时看画面进度和真实位置；`ui/fps.js` 按“画面两次更新的间隔”统计
- 实测：模拟 100 ms 上报，旧版 390 帧里 377 帧不动，新版 0 帧；镜头比手指多慢约 0.1 秒（正常上报时约 0.03 秒）；e2e 四组通过，新增两项检查；真机待用户确认
- 改了 `PLAN.md` 3、5.4

### 2026-12-26 · Claude · 按用户录屏修掉帧
- 录屏结论：前 18 秒四台掉帧 0–2%；自动降清晰度触发后，每次动作开头都重建画布，四台都开始掉帧（F1、哈苏 10–30%），降到 50% 也没变快
- 改了 `src/`（用户点名）：`core/pace.js` 只在持续变慢时才降，降了没用就恢复；`core/renderer.js` 尺寸没变不重建画布；`main.js` 地址栏伸缩不再打断左右切换；`ui/fps.js` 加“画布重建”次数
- 实测：e2e 四组通过（新增地址栏检查）；软件渲染的慢显卡仍能从 17 帧升到 37 帧；真机要等用户再录一次
- 改了 `PLAN.md` 5.4

### 2026-12-26 · Claude · 用户要求：F1 和哈苏的拨轮拨杆照实物操作，加帧率面板
- 模型：两台重拆（节点见 `PLAN.md` 4.2）。F1 换挡从最上层改到中层拨片，之前接错了
- 改了 `src/`（用户点名）：新增 `devices/motion.js`、`core/grab.js`、`ui/fps.js`，删 `devices/turn.js`；改 `core/picker.js`、`core/renderer.js`、`devices/f1.js`、`devices/hasselblad.js`、`audio/click.js`、`main.js`、`config.js`、`styles/base.css`（长按不选字）
- F1：旋钮、拨轮一格一格转；拨杆上下拨、松手回中；拨片按住拉起；离合按住后手指上移可慢慢松
- 哈苏：过片摇把转满一圈锁住，按快门才能再转；片匣摇把最多 10 圈；快门环、光圈环按刻度卡位，联动钮按下后一起转；对焦环无卡位、两端限位；T/O 拨杆在 T 时快门不弹起
- 帧率：地址加 `?fps`，平时不加载
- 实测：e2e 四组通过（加了真实鼠标和触摸操作的检查）；手机尺寸拖环时页面不滚、横划照样切换；没有在真机上看过
- 改了 `PLAN.md`：3、4.2、5.3、5.4 的相关行
- 截图：`review/2026-12-26/` 的 `f1-controls-1440-light.jpg`、`hasselblad-controls-1440-light.jpg`、`fps-panel-390-light.jpg`
- Gemini：新加会转的零件照 `devices/f1.js` 里 `createMotion` 的写法；没有要你马上做的

### 2026-12-25 · Claude · C4.2、C4.3 完成（F1、哈苏）
- 逐个点过两台所有控件，看过深浅色、中英文、开盖过程。修了：
  1. F1 屏幕显示 `BTN_L1` 这类内部代号，改为功能名，1.8 秒后回到提示；N 挂空挡，OT / PLS / 红键分别是超车、限速、DRS；换挡时转速会变。
  2. F1 三个旋钮、哈苏摇把和对焦环点了会真的转（`devices/turn.js`）。摇把改为过片（计数 n/12），不再和对焦环重复。
  3. 手机上 F1 按钮只有约 11 px：`core/picker.js` 触屏放宽到 16 px，并且在按钮上起手横滑不再误按。
- 性能：不透明材质改单面，`cull-hidden.mjs` 会先把朝向反了的面翻正。软件渲染下每帧：哈苏 59 → 44 ms，NDSL 55 → 43 ms，iPod、F1 变化不大。F1 部分滚轮侧壁高光有极小差别，看不出来。
- 还能再压的（没做，会影响画质或要真机数据）：手机 3 倍分辨率降到 2.5、清漆层改成烘焙贴图、合并 F1 的小零件。
- 测试：e2e 四组全过，新增旋钮转动、触屏容差、滑动不误按。
- 对方要做：不用动。
- 注意：未在真机验证。
- 截图：`review/2026-12-25/f1-hasselblad-controls.jpg`（每个控件：按前、按住、松开后、屏幕）。

### 2026-12-25 · Claude · 手机上设备放大、流畅度优化
- 用户要求。**PLAN 第 4.1、5.2、5.4、6 节有更新。**
- 手机首页设备占宽 62% → 74%（`config.portraitZoom`），电脑不变。
- 卡顿主要来自设备第一次出现时编译着色器、传贴图、排版文字，不是面数。现在后台逐台预热并常驻（`core/app.js` 的 `warmUp`、`ui/screenlayer.js` 的 `rehearse`），内容页等滑动结束再排版（`onSettled`），屏幕图层盖满后不再画 3D。
- 最长一帧（本机显卡，CPU 降速 6 倍）：F1 首次滑入 208 → 35 ms，哈苏首次滑入 63 → 34 ms、首次下滑 113 → 15 ms，NDSL 首次滑入 113 → 77 ms（当时后台还在准备其他设备）。
- 慢设备运动中自动降分辨率：`core/pace.js`。
- 删掉看不见的面：iPod 9946 → 7842，NDSL 8820 → 7090，F1 48849 → 38065，哈苏 39479 → 26344；四个模型共 6.0 → 5.6 MB；与原模型逐像素对比无可见差别。
- 测试：e2e 四组全过，新增手机大小、后台预热完成、首次出现不编译着色器。
- 对方要做：不用动。改镜头或开盖角前先看 PLAN 4.1。
- 注意：未在真机验证。四台常驻比之前多占显存；iPhone 上如果页面自动重新加载，把 `keepAll` 改成 `false`。
- 截图：`review/2026-12-25/phone-size.jpg`（左改前，右改后）。

### 2026-12-25 · Claude · 用户反馈：一镜到底、切换过渡、iPod 像素屏、十字键方向
- 用户直接要求我改 `src/`。**PLAN 第 3、5.1–5.6 节有更新，动手前先读 5.6。**
- 一镜到底：`ui/transitions/` 整个删除（原文件在 git 历史里）。改为屏幕自己放大成页面：`devices/screen.js`、`ui/screenlayer.js`、`styles/content.css`；四个设备模块改用 `createDeviceScreen`。`*:state` 事件不再需要（`ndsl:state` 只留给测试）。
- 左右切换：`core/carousel.js`，`core/input.js` 改为拖动跟手；`renderer.js`、`app.js`、`main.js` 配合。
- iPod 屏幕：`devices/ipod-lcd.js` 画 160×130 点阵；字体 Fusion Pixel 12px（OFL，`public/fonts/`，裁到 11 KB）。**改了 iPod 的文案要重跑 `node tools/pipeline/pixel-font.mjs`。**
- 十字键按上下左右走；`picker.js` 之前不认拨片、旋钮、拨杆和哈苏摇把，现在都能点。
- 新依赖（只在开发时用）：`@fontsource/fusion-pixel-12px-proportional-sc`、`subset-font`。
- 测试：e2e 四组全过，新增跟手和弹回、切换后停止渲染、十字键四方向、接管瞬间画面一致、页面无接缝。JS gzip 229 KB，首屏 1277 KB。哈苏第一次推进有一帧约 110 ms，留给 C4.3。
- 对方要做：先不用动。内容继续用占位，等用户补充需求。
- 注意：未在真机验证。
- 截图：`review/2026-12-25/oneshot-mobile.jpg`、`oneshot-desktop.jpg`、`slide-mobile.jpg`、`ipod-lcd.jpg`。
- 仍有效的约定：不要用 `innerHeight` 算画面尺寸；不要传整个 `THREE`；用户已确认的四台开头角度、NDSL / 哈苏运镜、开盖动作、清晰度设置不要动。更早的记录在 `docs/handoff-archive/2026-12.md`。
