# 个人网站总计划（PLAN）

> 本文件是两边共同的依据。Claude Code 读 `CLAUDE.md`，Gemini 读 `GEMINI.md`，进度都记在 `HANDOFF.md`。
> 需求原文：Claude Doc「个人网站需求文档」。本文第 1 节是摘要，有冲突以需求文档为准。
> 本文件由 Claude Code 或用户修改；Gemini 想改，写在 HANDOFF 的「待议」里。

## 1. 需求摘要

- 首页 4 台 3D 设备，左右切换，顺序：初代 iPod → NDS Lite → F1 方向盘 → 哈苏 500C。默认 iPod。顺序和默认设备是配置项。
- 往下滑：一镜到底。镜头推进，设备屏幕一路放大成页面开头，内容用同样的底色接在下面，中间不换画面（内容待定，先占位）。
  - iPod：屏幕放大到铺满。
  - NDSL：先打开翻盖，再推进屏幕。
  - F1：推进到方向盘中间的小屏。
  - 哈苏：顶上的腰平取景器遮光罩弹开，镜头从上往下推进方形毛玻璃。
- 首页角度（用户 2026-12-25 定）：哈苏是侧视图，其他三台是正视图（NDSL 为正对合上的盖子）。NDSL 开盖时要伴随运镜。
- 往上滑：动画倒放回到设备。常驻小导航：跳到任一设备、静音开关、中/EN 切换。
- 切换设备：手机左右划；电脑方向键、触控板横滑、鼠标拖动。
- 按钮是模型的一部分，射线检测点中，只做按下动画。
- iPod 转盘固定不转；沿转盘划动每转过一格响一声咔嗒；四周 4 键 + 中间键有按下动画。
- 全站唯一音效是 iPod 咔嗒，默认开，可静音。
- 背景默认浅色，可在 iPod 里改成深色或跟随系统；中英双语；PBR 材质；加载动画；系统“减少动态效果”时用简化过渡。
- 性能：约 iPhone 11 档手机流畅（可略放宽），首屏约 5 MB（可略放宽），手机也要完整动效。
- 纯静态，GitHub Pages（Actions 部署）。开发期用免费地址，最后绑自己的域名。
- CC BY 模型必须在网站上署名。

## 2. 技术选型

- Vite + 原生 JavaScript（ES modules）+ Three.js。类型用 JSDoc 注释，不用 TypeScript（Gemini 不用编译也能写对接口）。
- 不用 GSAP 等动画库：所有进入动画都是 `p ∈ [0,1]` 的纯函数，天然可倒放。
- 模型：`.glb`，网格用 meshopt 压缩（`EXT_meshopt_compression`），贴图用 KTX2（`KHR_texture_basisu`）。KTX2 在 Windows 上配不通时退回 WebP。
- 光照：先用 Three.js 自带的 `RoomEnvironment`（零下载）做环境反射，不做实时阴影；接触阴影用代码画的径向渐变平面。
- 声音：WebAudio 现场合成咔嗒声，不需要音频文件。
- 字体：用系统字体。不加载中文网络字体（太大）。iPod 界面如需像素字体，只用拉丁子集，≤ 30 KB。
- `vite.config.js` 里 `base: './'`，同一份构建既能放 GitHub Pages 子路径也能放自定义域名。

## 3. 仓库结构与文件归属

归属的意思是：只有归属方新建和修改这些文件。另一方要改，先在 HANDOFF 里说；例外见第 3.1 节。

```
/
├─ PLAN.md  CLAUDE.md  GEMINI.md        用户 / Claude
├─ HANDOFF.md                           双方（只改自己的行和新增记录）
├─ index.html                           Gemini
├─ package.json  package-lock.json      Claude
├─ vite.config.js                       Claude
├─ .github/workflows/deploy.yml         Claude
├─ .gitignore                           Claude（忽略 assets-src/、node_modules/、dist/）
├─ assets-src/                          不进 git：模型原始文件，只在用户电脑上
├─ tools/                               Claude：Blender 脚本、模型管线、截图脚本
│  ├─ blender/                          每台设备一个 process_<id>.py
│  ├─ pipeline/                         optimize.mjs、check-model.mjs
│  └─ README.md                         本机工具和命令
├─ public/                              Claude
│  ├─ models/ipod.glb ndsl.glb f1.glb hasselblad.glb
│  └─ basis/                            KTX2 解码器（从 three 拷贝）
├─ review/                              Claude 放截图（jpg，每张 ≤ 200 KB）；Gemini 写 review/NOTES.md
├─ docs/handoff-archive/                HANDOFF 旧记录归档
└─ src/                                 Gemini（Claude 只做第 3.1 节的修复）
   ├─ main.js                           入口，组装各模块
   ├─ config.js                         所有可调参数
   ├─ core/
   │  ├─ bus.js                         事件总线
   │  ├─ quality.js                     判断 high / low 档
   │  ├─ renderer.js                    渲染器、场景、相机、按需渲染
   │  ├─ pace.js                        慢设备在运动中降分辨率
   │  ├─ loader.js                      GLTF + meshopt + KTX2 加载
   │  ├─ camera.js                      首页取景、屏幕铺满取景、插值
   │  ├─ app.js                         设备管理：加载、切换、卸载、预取
   │  ├─ carousel.js                    左右切换的滑动过渡，跟手
   │  ├─ input.js                       横划 / 拖动 / 方向键 / 触控板
   │  ├─ scroll.js                      竖向滚动 → 进入进度 p
   │  ├─ picker.js                      射线检测按钮
   │  ├─ follow.js                      平滑追赶滚动位置
   │  ├─ pan.js                         iPhone 上自己处理上下滑和惯性
   │  ├─ glide.js                       自动滚动：回到顶部、进入设备
   │  ├─ settings.js                    访客的设置：语言、外观、背光、音效
   │  └─ press.js                       通用按下动画
   ├─ devices/
   │  ├─ registry.js                    按 config.order 导出设备
   │  ├─ placeholder.js                 用盒子拼出符合模型约定的占位设备
   │  ├─ screen.js                      设备屏幕：贴图和页面共用一套绘制
   │  ├─ ipod-lcd.js ipod-os.js         iPod 的 160×130 点阵屏；菜单状态，设备和页面共用
   │  ├─ ipod-text.js ipod-wheel.js ipod-materials.js
   │  ├─ ndsl-screens.js ndsl-style.js  NDSL 两块屏；两套配色在 `PALETTES`，当前的在 `STYLE`，图案在 `content/ndsl/palette-1.css`、`palette-2.css`。`ndsl-ink.js` 生成墨迹、滴流、网点
   │  ├─ f1-dash.js f1-lamps.js         F1 仪表画面、换挡灯
   │  ├─ hasselblad-hood.js hasselblad-glass.js   取景器联动；毛玻璃上的照片和菲涅尔环纹
   │  └─ ipod.js ndsl.js f1.js hasselblad.js
   ├─ ui/
   │  ├─ logo.js  logo-art.js           顶部 logo；图形由 `tools/brand/logo.mjs` 生成
   │  ├─ guide.js                       四个圆点、左右箭头、下划提示、首次探头
   │  ├─ loading.js  theme.js
   │  ├─ page.js                        按需加载各设备的内容页
   │  └─ screenlayer.js                 屏幕占满窗口后接成页面
   ├─ content/<id>/index.js style.css text.js   内容页，见 5.8；素材怎么填写在各目录的 `.md`
   ├─ audio/click.js clip.js      （clip.js：播放 `public/audio/` 里的短录音）
   ├─ i18n/index.js  zh.js  en.js
   └─ styles/base.css  content.css（各设备内容页的配色和字体）
```

### 3.1 规则

- 每个 Gemini 归属的文件保持在 15 KB 以内（Gemini 最多推送约 20 KB）。接近时拆文件。
- Claude 只在 Gemini 无法发现的运行时 bug 上直接改 `src/`，每次改动尽量小，并在 HANDOFF 写清改了哪个文件、为什么。
- 新增 npm 依赖只能由 Claude 加（`package.json` 归 Claude）。Gemini 需要依赖就在 HANDOFF 里提。
- 代码只从 `three` 和 `three/addons/...` 导入外部库。
- 提交信息前缀：`claude:` 或 `gemini:`，一个任务一个提交，任务编号写在信息里，例如 `gemini: G1.4 scroll controller`。
- 两边都直接提交到 `main`。动手前先拉最新代码，改完立刻提交。

## 4. 模型约定

Gemini 按这里的名字写代码；Claude 在 Blender 里把模型处理成这个样子，并用 `tools/pipeline/check-model.mjs` 检查。占位设备（`devices/placeholder.js`）也必须用同样的名字，这样换上真模型不用改代码。

### 4.1 通用

- 看不见的面已由 `tools/pipeline/cull-hidden.mjs` 删除（按真实镜头路线判断），不透明材质全部改成单面。会转的零件写在设备模块的 `motion` 里（`devices/motion.js`），新加或改行程时也要重跑。**改了 `view`、运镜、切换时的转动幅度或开盖角，要对受影响的设备重跑 `node tools/pipeline/build.mjs <id> --skip-blender`，否则可能露出缺口。**

- 格式 `.glb`；Y 轴朝上；设备正面（使用者看的那面）朝 +Z；单位米，按真实尺寸。
- 根节点叫 `device`，原点在静止姿态包围盒的中心。
- 静止姿态 = 首页展示时的样子：NDSL 合盖，哈苏遮光罩合上。首页展示的倾角由代码里的 `pose` 决定，模型本身摆正。
- 名字只用小写字母、数字、下划线。约定之外的零件可以合并以减少 draw call。
- 自定义数据写成 Blender 自定义属性，导出时勾选 Include Custom Properties；在 Three.js 里位于 `object.userData`。
- **按钮** `btn_<名字>`：独立网格，原点在按钮中心。`userData.pressAxis`：本地坐标里的按下方向（单位向量）；`userData.pressDepth`：按下深度（米）。没有这两项时代码默认沿 -Z 按 0.0006 米。可选 `userData.pressTilt`：按到底时的旋转向量（弧度），按键往一侧倾。
- **可转动部件**：一个空物体 `<名字>_pivot`，原点在转轴上，转轴是它的本地 X 轴，部件网格挂在它下面。`userData.openAngle`：打开时的 `rotation.x`（弧度，带正负号）。代码把 `rotation.x` 从 0 插值到 `openAngle`。`_pivot` 自身没有基础旋转；转轴需要朝别的方向时，由固定的父节点 `<名字>_mount` 承担，代码不用管它。可选 `userData.openStart` / `openEnd`（0–1，缺省 0 和 1）：开启进度 `h` 中该部件转动的区间，角度 = `openAngle * clamp((h - openStart) / (openEnd - openStart), 0, 1)`。
- **屏幕** `screen`：单独一个矩形平面（两个三角形），正好盖住可见显示区，紧贴玻璃下方，法线朝外。节点本地轴：X = 画面右，Y = 画面上，Z = 法线，`screenPose` 靠它取方向。UV 铺满 0–1，(0,0) 在显示内容的左下角。代码会把它的材质换成 `CanvasTexture`，推进镜头时以它为目标。
- **玻璃** `<名字>_glass`：透明，推进到最后代码会把它淡出。

### 4.2 各设备

| 设备 id | 真实尺寸（约） | 必需节点 | 推进目标 |
|---|---|---|---|
| `ipod` | 102×62×20 mm | `screen`；`wheel`（转盘本体，不可按）；`wheel_center`（空物体，在转盘圆心，本地 Z = 转盘法线，`userData.radiusInner` / `radiusOuter` 米）；`btn_menu`（上）`btn_prev`（左）`btn_next`（右）`btn_play`（下）`btn_select`（中） | `screen` |
| `ndsl` | 合盖 133×74×22 mm | `base`；`lid_pivot`（铰链轴，带 `openAngle`）及其下的 `lid`；`screen_top`（在 lid 里）、`screen_bottom`；`btn_a` `btn_b` `btn_x` `btn_y` `btn_dpad` `btn_start` `btn_select` `btn_l` `btn_r` | `screen_top` |
| `f1` | 约 280×150 mm | `screen`、`screen_glass`；按钮 `btn_l1…btn_lN`、`btn_r1…btn_rN`（各侧从上到下编号）；`knob_1…3`、拨轮 `roller_l1…l3` `roller_r1…r3`、拨杆 `toggle_l` `toggle_r`、背后拨片从上到下 `paddle_top_l/r`、`paddle_l/r`（换挡）、`clutch_l/r`（离合），都带 `turnAxis` | `screen` |
| `hasselblad` | 机身约 90 mm 方 + 镜头 | `screen`（毛玻璃方形，法线 +Y）；取景器是一套联动机构：`hood_lid_pivot`（翻盖，内侧带放大镜）→ `hood_side_l/r_front_pivot` → `hood_side_l/r_rear_pivot`（侧板前后两半，中间合叶）→ `hood_back_slide`（后板，始终与翻盖平行）→ `hood_link_pivot`（后板外的短连杆，`userData.chain` 存尺寸）。只能用 `src/devices/hasselblad-hood.js` 的 `createHood(root)(t)` 摆姿势，不要单独转某一片；`btn_shutter` `btn_mirror`（预释放）`btn_link`（在 `ring_aperture` 下，联动钮）；带 `turnAxis` 的 `crank` `crank_film` `ring_shutter` `ring_aperture` `knob_focus` `lever_time`。镜头朝 +Z | `screen` |

- NDSL 方向：底座平放在 XZ 平面，按键面朝 +Y，铰链在 -Z 一侧沿 X 轴。
- F1 的四颗 LED 节点（`Circle.003/008/009`）缩放异常，处理时把变换应用掉。
- Claude 处理完一台，就在 HANDOFF 里贴出该模型实际的节点清单和 `openAngle` 等数值。

### 4.3 署名

`src/config.js` 里每台设备有 `credit` 字段，`content/ipod/credits.js` 把它们显示在 iPod 页最下面的“模型许可”里，和网站介绍分开；随站带的字体也写在那里：

- NDSL：“Nintendo DS Lite - Pokemon White 2” by Christopher Turner，CC BY 4.0，链接见 `assets-src/nds_lite_ice_blue_studio/license.txt`。
- F1：“McLaren Formula 1 Steering Wheel” by dhimasdc9，CC BY 4.0，链接见 `assets-src/mclaren_f1_wheel_studio/license.txt`。
- 哈苏：“Hasselblad 500C/M (highpoly)” by DavidKlein，**CC BY-NC 4.0（不可商用）**，署名里要注明有改动（取景器换成自制腰平取景器，模型已简化），<https://sketchfab.com/3d-models/hasselblad-500cm-highpoly-0df63dfc1f594be9aa2b91f91f509ed1>。
- iPod：iPod (Scroll Wheel)，Antonio Gomez，CC BY-NC 4.0，<https://sketchfab.com/3d-models/none-95c2cdb3812149c88daf1dc8431d1e05>（用户 2026-12-26 找到出处，原先记的 MIT 是错的）。
- 网站不商用（用户 2026-12-25 确认），所以哈苏和 iPod 的 NC 授权可用。

## 5. 代码接口

### 5.1 页面骨架（index.html）

`<canvas id="scene">` 固定铺满；`#logo` 顶部 logo；`#nav` 引导（圆点、箭头、下划线）；`#loading`（标志直接写在 HTML 里，脚本没到就能看到）；`#spacer` 撑出进入动画的滚动距离（高度 = `config.enterScrollVh` + 设备的 `holdVh` + 100 vh，多出的一屏让内容在 p 到 1 时才进入画面），里面有粘性定位的 `#screen-layer` 和盖在它上面的透明层 `#stage`；`#content` 当前设备的内容，在 spacer 之后正常排版。

### 5.2 config.js

```js
export const config = {
  order: ['ipod', 'ndsl', 'f1', 'hasselblad'],
  defaultDevice: 'ipod',
  enterScrollVh: 250,      // 进入动画占多少滚动距离
  wheelStepsPerRev: 24,    // iPod 转盘一圈几格
  prefetchNeighbors: true, // 当前设备显示后，空闲时预取其他设备
  keepAll: true,           // 四台都预热并常驻；low 档和省流量模式只留左右邻居
  portraitZoom: 1.2,       // 竖屏手机首页放大（占宽约 74%）
  maxDpr: { high: 2, low: 1.5 },
  devices: { /* 每台：credit、pose、view、envIntensity 等可调数值 */ },
};
```

### 5.3 事件总线（core/bus.js）

`on(type, fn) → off()`，`emit(type, detail)`。事件：

| 事件 | detail | 谁发 |
|---|---|---|
| `app:progress` / `app:ready` | `{ ratio }` / —：开场加载的进度；全部备好 | app |
| `device:change` | `{ from, to, index }` | app |
| `device:loading` | `{ id, ratio }` | app |
| `device:ready` | `{ id }` | app |
| `enter:progress` | `{ id, p }` | scroll |
| `enter:done` / `enter:back` | `{ id }` | scroll（p 到 1 / 从 1 回落） |
| `button:down` / `button:up` | `{ device, name, point }`（`point` 只有 down 有：点中的位置，按钮本地坐标） | picker |
| `button:release` | `{ device, name }`：设备让一直按着的按钮弹起（哈苏 T 锁） | devices |
| `control:step` | `{ device, name, dir }`：旋钮、拨轮、环、拨杆、拨片过了一格 | devices/motion |
| `wheel:step` | `{ dir: 1 | -1 }` | ipod |
| `lang:change` | `{ lang: 'zh' | 'en' }` | i18n |
| `theme:change` | `{ mode: 'light' | 'dark' }` | theme |
| `sound:change` | `{ muted }` | settings |
| `settings:change` | `{ key, value }`，key 为 lang / theme / backlight / muted / palette | settings |
| `page:ready` | `{ id }`：内容页已挂上 | page |
| `sheet:change` | —：盖在设备屏幕上的那层换了底色（`--sheet`） | 内容页 |
| `render:request` | — | 任何模块 |

### 5.4 核心模块

- `renderer.js`：`createRenderer({ canvas, quality, bus })` → `{ renderer, scene, camera, requestRender(), addTicker(fn) → remove() }`。只有 `requestRender()` 或有 ticker 时才渲染一帧，画面不动不渲染。画布高度固定为 `100lvh`，尺寸读 `canvas.clientWidth/Height`，不要用 `innerHeight`（手机地址栏收起时会变，画面会被拉伸）。
- `loader.js`：`loadModel(url, onProgress) → Promise<THREE.Group>`（已配好 meshopt 和 KTX2，解码器路径 `basis/`）；`findNode(root, name)`。
- `camera.js`：`homePose(root, camera, viewport, view)`：从给定方向把设备当前包围盒框进画面；`viewAt(config.devices[id].view, p)`：开头视角 → `to` 的运镜，在 `p` 0 到 `until` 之间完成，可与推进重叠；`view.steady` 时改用 `arcPose`：只取首尾两个取景，中间走一条连续弧线（NDSL 用）；`screenPose(screenObj, camera, viewport)`：屏幕矩形“铺满”视口（cover，多放大 2%）；`lerpPose(a, b, t)`；缓动函数。
- `scroll.js`：`createScroll({ bus, config })` → `{ get p(), reset(), setEnabled(bool) }`。p 只由竖向滚动位置算出，所以倒滑自然倒放。
- `app.js`：`start()` 在加载画面后面把四台全部加载并预热，好了才发 `app:ready` 进场，所以第一次划动不卡；超过 `config.startLimitMs`（15 秒）就先带着第一台进场，其余转到后台。low 档和省流量模式只等第一台。切换由 `carousel.js` 滑入（两台同帧渲染，拖动时跟手，松手滑完或弹回；减少动态效果时直接切换）；空闲时逐台加载、预编译着色器、上传贴图并试画一次（`warmUp`），画面在动时后台工作暂停；`keepAll` 关闭时才释放离开超过一台的设备。p > 0.02 时禁止左右切换。
- `picker.js` + `press.js`：点中 `btn_*`、`paddle_*`、`knob_*`、`toggle_*`、`crank` 就发（触屏会找手指周围 16 px 内最近的按钮；在按钮上起手滑动不算按） `button:down/up`，并按 `pressAxis/pressDepth` 做 80 ms 按下动画。
- 会转的零件：模型写 `turnAxis`（单位向量，零件本地轴），设备模块用 `createMotion()`（`devices/motion.js`）登记卡位、限位、回弹，并在返回值里带上 `motion`；`picker.js` 负责跟手（`core/grab.js`）。有 `turnAxis` 的不用写 `pressAxis`。返回值里可选 `latched(name)`：为真时松手后按钮不弹起。
- `renderer.js`：画布尺寸没变就不重设（重设会让浏览器重建整块画布）；`pace.js` 只在连续约 45 帧都慢时才降清晰度，降了没明显变快就恢复并不再尝试。监听 `resize` 时要先判断画布尺寸真的变了，手机地址栏伸缩也会触发。
- `scroll.js`：下滑进度不直接等于滚动位置，而是由 `follow.js` 平滑追赶（iPhone 手指按着拖时约 100 ms 才报一次位置）。`scroll.p` 是画面上的进度，`scroll.target` 是页面真实位置；`enter:progress` 发的是前者。内容页开始进入时镜头必须已到位（`leastFor`）。
- `pan.js`：只在 iPhone / iPad 上用。手指按着用 Safari 自带滚动时，页面回调会越来越慢（17 → 80–100 ms），所以画布 `touch-action: none`，上下滑和惯性由网页自己做；内容页仍是原生滚动。`?pan=0` 换回旧方式，`?pan=1` 在别的设备上强制打开（e2e 的 mobile-real 用它）。
- `renderer.js` 的主循环每帧只能排一次 `requestAnimationFrame`；ticker 里可以调用 `requestRender()`。改循环后看 e2e 的 “each frame is drawn once”。
- 对比测试 `ui/bench.js`：地址加 `?bench` 才加载，在手机上比较空页面、预渲染图片（`public/bench/`，由 `tools/bench/render-sequence.mjs` 生成）和 3D 的帧率。
- 帧率面板 `ui/fps.js`：地址加 `?fps` 才加载；`?dpr=2`、`?aa=0` 用来对比清晰度和抗锯齿的开销。

### 5.5 设备模块（devices/<id>.js）

```js
/** @type {DeviceDef} */
export default {
  id: 'ipod',
  model: 'models/ipod.glb',
  placeholder: { /* 给 placeholder.js 的尺寸和零件位置 */ },
  enterTarget: 'screen',
  cameraPhase: [0, 1],          // p 在这段里镜头推进；NDSL 例如 [0.35, 1]
  setup(root, ctx) {            // 需要的类直接 import { X } from 'three'；ctx = { scene, camera, bus, quality, config, requestRender }
    return {
      screen,                   // createDeviceScreen(...)，见 5.6
      setEnter(p) {},           // 设备自己的动画（开盖、遮光罩弹开），只依赖 p
      onPointer(e) {},          // 可选：iPod 转盘拖动
      update(dt) {},            // 可选
      dispose() {},
    };
  },
};
```

镜头由 core 负责：`t = ease(remap(p, cameraPhase))`，相机 = `lerpPose(homePose(viewAt(view, p)), screenPose(当前目标), t)`。`screenPose` 每帧现算，所以开盖后的屏幕位置自然正确。

### 5.6 屏幕与一镜到底（devices/screen.js、ui/screenlayer.js）

```js
const screen = createDeviceScreen(mesh, { w, h, bg, scale, draw(ctx, unitPx) {}, drawBg(ctx, open) {} });
screen.redraw();   // 状态变了就调用
```

- `draw` 只画界面，底色由 `bg` 铺。同一个 `draw` 既画 3D 屏幕的贴图，也画推进结束后的清晰页面，两边不会不一致。
- 推进时界面放大到刚好放进窗口就停，外框继续移出画面。屏幕最外圈像素会向外延伸，所以上下边 `EDGE` 以内只能是底色；要通到两侧的横条用 `BLEED`。
- `bg` 可以是颜色，也可以是返回颜色的函数。内容页的 `--bg` 自动跟着它。

- iPod：初代黑白单色菜单（顶部标题栏、列表、反色高亮）。
- NDSL：上下双屏布局。
- F1：方向盘仪表屏风格，照迈凯伦实车排版；屏幕只在操作时变化，不模拟行驶。
- 哈苏：方形毛玻璃（左右镜像、网格线、菲涅尔环纹、四角暗角）。

### 5.7 其他

- `i18n/index.js`：`t(key)`、`setLang()`、`getLang()`；默认按浏览器语言，存 localStorage。键名扁平，如 `nav.ipod`。
- `audio/click.js`：首次用户手势后解锁 AudioContext；收到 `wheel:step` 且未静音就播一声；静音状态存 localStorage。
- 减少动态效果：`prefers-reduced-motion` 时进入动画改成淡入淡出，不做镜头推进。

### 5.8 内容页（ui/page.js、content/<id>/）

每页一个目录，空闲时才加载，不占首屏的 JS 预算。`index.js` 导出 `mount(ctx)`，返回 `{ dispose() }`（没有要清理的就不返回）。`ctx` 的完整类型写在 `ui/page.js` 的 `PageContext`。

- `ctx.stage`：一屏大的透明层，正好盖在放大后的设备屏幕上；p ≥ 0.93 可见，p 到 1 才能点。`ctx.place()` 给出屏幕画面在上面的位置和放大倍数。要和画布上的图逐像素对齐时用 `ctx.place(true)`（NDSL 标题分层动画）。
- 停留段：`config.devices[id].holdVh` > 0 时，屏幕铺满后画面再停住这么长的滚动距离，期间发 `enter:hold`（`{ id, h }`，h 从 0 到 1）。h 只在 p = 1 之后开始，往回时镜头等 h 回到 0 才退，所以按 h 做的动画天然可以倒放；h 有最高速度，再快地划也看得见。减少动态效果时没有停留段。页面用 `ctx.hold()` 读当前的 h。
- `ctx.page`：下面正常滚动的页面，满宽、没有内边距。底色 `--bg` 自动等于设备屏幕的 `bg`，不要另设。
- `ctx.device`：设备模块 `setup()` 的返回值。各页用到的：iPod `os`、`watch(fn)`；NDSL `library`，变化时发 `ndsl:state`；F1 `dash`；哈苏 `shots`、`setPhoto`、`engrave`。设备和页面要共享的状态放在设备模块里；换语言时页面会拆掉重建。
- 需要自己处理手指的区域（游戏、拖动）加属性 `data-own-touch`，否则上下滑会滚动页面。
- 页面文字放自己的 `text.js`（中英都要）；`i18n/` 只放外壳的文字。样式都写在 `[data-device="<id>"]` 或自己的类名前缀下。
- 顶部中央 60 px 留给 logo；手机上最底部留出安全区。页面底色和设备屏幕不同的话，在 `#content[data-device="<id>"]` 上写 `--paper: #rrggbb`，logo 的描边和明暗会跟着它。盖住设备屏幕的那层颜色不同时写 `--sheet: #rrggbb`，变的时候发 `sheet:change`。

## 6. 性能预算

| 项目 | 预算 |
|---|---|
| iPod glb | ≤ 18k 面，≤ 1.2 MB |
| NDSL glb | ≤ 15k 面，≤ 1.6 MB |
| F1 glb | ≤ 50k 面，≤ 2.5 MB |
| 哈苏 glb | ≤ 40k 面，≤ 2.5 MB |
| 贴图 | 主贴图最大 2048，其余 1024；每台 draw call ≤ 40 |
| 首屏（iPod + JS + CSS） | ≤ 5 MB，目标 3 MB；JS gzip 后 ≤ 250 KB |
| 帧率（iPhone 11 档） | 首页稳定 60 fps，推进动画 ≥ 50 fps |
| 清晰度 | high 档 DPR 上限 3、800 万像素；两档都开抗锯齿。iPhone 一律算 high |
| 动态分辨率 | `core/pace.js`：连续掉帧时，运动中降到 0.7 或 0.5 倍，停下恢复；没有改善（如省电模式 30 Hz）就不降 |
| low 档 | DPR 上限 2、200 万像素，关闭清漆层等昂贵材质特性 |

超预算由 Claude 先压模型和贴图；还不够再在 HANDOFF 里和用户商量放宽。

## 7. 阶段与任务

编号：`C` = Claude Code，`G` = Gemini，`U` = 用户。完成标准达到才算完成。

### P0 准备

| 编号 | 任务 | 依赖 | 完成标准 |
|---|---|---|---|
| U0.1 | 在 GitHub 建仓库（免费 Pages 需要 public），把四份 md 放根目录，给 Gemini 读写权限；电脑上 clone，模型原始文件放进 `assets-src/<id>/` | — | 两边都能读写仓库 |
| C0.1 | Vite + Three.js 骨架、`.gitignore`、`vite.config.js`、部署 workflow、`public/basis/`、第 3 节的空目录和占位文件 | U0.1 | Pages 地址能打开一个转动的方块；网址写进 HANDOFF |
| C0.2 | 装好并记录本机工具：Node 20+、Blender 4.2+、`@gltf-transform/cli`、KTX-Software、Playwright | — | `tools/README.md` 写好每条命令 |

### P1 框架（占位设备）与模型管线，两条线并行

| 编号 | 任务 | 依赖 | 完成标准 |
|---|---|---|---|
| G1.1 | `config` `bus` `quality` `renderer` | C0.1 | 按需渲染可用 |
| G1.2 | `loader` `placeholder` `registry` `app` | G1.1 | 4 台占位设备按约定命名，懒加载 |
| G1.3 | `input`：横划、拖动、方向键、触控板 | G1.2 | 四种方式都能切换 |
| G1.4 | `scroll` `camera` + 通用推进 | G1.2 | 下滑推进到 `screen` 铺满，上滑倒放 |
| G1.5 | `picker` `press` | G1.2 | 点占位按钮有按下动画 |
| G1.6 | `nav` `loading` `theme` `i18n` `credits`、减少动态效果 | G1.1 | 跳转、静音、中/EN、深浅色都能用 |
| G1.7 | 全部界面文案（中英）和占位内容页 | G1.6 | 两种语言无缺失键 |
| C1.1 | 本机和手机实测 P1，修运行时 bug，截图放 `review/` | G1.1–G1.7 | 线上版本在电脑和手机上走通完整流程 |
| C2.1 | `check-model.mjs`：按第 4、6 节检查节点名、userData、面数、大小 | C0.2 | 能对任意 glb 输出检查表 |
| C2.2 | 处理 iPod：拆转盘为 `wheel` + 5 键，补 `screen`，摆正、缩放、命名 | C2.1 | 检查通过；节点清单写进 HANDOFF |
| C2.3 | 处理 NDSL：拆底座 / 翻盖 / 铰链 / 按键 / 双屏，做成合盖 | C2.1 | 同上，含 `openAngle` |
| C2.4 | 处理 F1：减面到预算内，拆按钮，应用 LED 变换 | C2.1 | 同上 |
| U2.1 | 补 iPod 模型的来源和授权 | — | 写进 HANDOFF |
| U2.2 | 把哈苏模型放进 `assets-src/hasselblad/` | — | Claude 能读到 |
| C2.5 | 处理哈苏 | U2.2 | 同 C2.2 |

### P2 iPod 全流程

| 编号 | 任务 | 依赖 | 完成标准 |
|---|---|---|---|
| G3.1 | `devices/ipod.js`：转盘拖动换算格数、5 键 | G1.4 G1.5 | 占位 iPod 上能用 |
| G3.2 | `audio/click.js` | G1.6 | 每格一声，静音有效，iOS 能响 |
| G3.3 | `transitions/ipod` | G1.4 | 铺满后衔接自然 |
| C3.1 | 接上真模型，调不锈钢反射等材质，手机测帧率和首屏大小 | C2.2 G3.1–G3.3 | 达到第 6 节预算，数据写进 HANDOFF |
| U3.1 | 手机上看 iPod 效果 | C3.1 | 用户说可以继续 |

### P3 另外三台（每台同样三步：G 写设备模块和过渡层 → C 接真模型调材质测性能 → U 看效果）

| 编号 | 任务 | 依赖 |
|---|---|---|
| G4.1 / G4.2 | `devices/ndsl.js`（`cameraPhase` 约 `[0.35, 1]`，前段开盖）/ `transitions/ndsl` | U3.1 |
| C4.1 | NDSL 接入与实测 | C2.3 G4.1 G4.2 |
| G4.3 / G4.4 | `devices/f1.js` / `transitions/f1` | U3.1 |
| C4.2 | F1 接入与实测 | C2.4 G4.3 G4.4 |
| G4.5 / G4.6 | `devices/hasselblad.js`（前段遮光罩弹开，镜头从上方推进）/ `transitions/hasselblad` | U3.1 |
| C4.3 | 哈苏接入与实测 | C2.5 G4.5 G4.6 |

### P4 打磨

| 编号 | 任务 | 依赖 | 完成标准 |
|---|---|---|---|
| C5.1 | 全站截图（电脑 + 手机尺寸，深浅色，中英） | P3 | `review/<日期>/` |
| G5.1 | 看截图挑问题，写 `review/NOTES.md`，能改的直接改 | C5.1 | 问题清单逐条关闭 |
| G5.2 | 无障碍：键盘焦点、aria 标签、减少动态效果复查 | P3 | — |
| G5.3 | SEO：title、description、Open Graph 文案（中英） | P3 | — |
| C5.2 | 全站性能复测、Lighthouse、署名可见 | G5.1 | 达到第 6 节预算 |

### P5 内容与上线

| 编号 | 任务 | 依赖 |
|---|---|---|
| U6.1 | 定内容和内容页风格 | — |
| C6.2 | logo、加载画面、去掉顶栏、引导、设置、内容页接口 | U6.1 |
| C6.3 | iPod 页：像素风；全部设置、小游戏、关于本站 | C6.2 |
| C6.4 | NDSL 页：P5R 风格，斯普拉顿 3 配色；动漫、电影、游戏、音乐的实体收藏 | C6.2 |
| C6.5 | F1 页：Windows Phone 8 风格；GitHub 项目和在做的项目 | C6.2 |
| C6.6 | 哈苏页：Cuberto 风格；照片 | C6.2 |
| C6.7 | 内容页第一轮修改（用户 2026-12-26 的 7 条） | C6.3–C6.6 |
| U6.3 | 给素材：书影音清单、照片、在做的项目、关于文字 | — |
| U6.2 | 买域名 | — |
| C6.1 | 绑定域名（CNAME、DNS 设置说明）、最终验收 | U6.2 C6.3–C6.6 |

内容页改由 Claude 做（用户 2026-12-26 决定），Gemini 不用再写。

## 8. 我先替你定下的默认值（可改）

- NDSL 推进的是上屏，上屏直接变成页面开头。
- 模型原始文件不进 git，只提交处理后的 glb；原始文件留在你电脑的 `assets-src/`。
- 转盘一圈 24 格。
- 哈苏模型到之前用占位盒子，代码照常写。
