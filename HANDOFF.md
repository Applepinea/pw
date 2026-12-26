# HANDOFF（交接记录）

> 双方共用。只改自己负责的任务行，新记录加在“记录”最上面。超过 12 KB 时把旧记录移到 `docs/handoff-archive/<年-月>.md`。
> 状态：待办 / 进行中 / 完成 / 卡住。

## 当前阶段

P5 内容页。用户已给出大纲（U6.1），**内容页改由 Claude 做，Gemini 不用再写 G6.1**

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
| C5.1 | 全站截图 | Claude | 完成 | `review/2026-12-26/`，`node tools/review.mjs` 可重拍 |
| G5.1 | 看截图改问题 | Gemini | 完成 | 滚动提示/导航底色/留白/署名 |
| G5.2 | 无障碍 | Gemini | 完成 | Label-in-Name + canvas aria-label |
| G5.3 | SEO 文案 | Gemini | 完成 | meta description + OG + theme-color |
| C5.2 | 全站性能复测 | Claude | 完成 | 预算全部达标；iPhone 只有用户的体感确认 |
| U6.1 | 定内容和内容页风格 | 用户 | 完成 | 手写大纲 |
| C6.2 | logo、加载画面、引导、设置、内容页接口 | Claude | 完成 | 顶栏已去掉 |
| C6.3 | iPod 页 | Claude | 完成 | 等“关于本站”的文字 |
| C6.4 | NDSL 页 | Claude | 进行中 | |
| C6.5 | F1 页 | Claude | 进行中 | |
| C6.6 | 哈苏页 | Claude | 完成 | 等照片 |
| U6.3 | 给素材 | 用户 | 待办 | 见“等待中” |
| U6.2 | 买域名 | 用户 | 待办 | |
| C6.1 | 绑定域名与验收 | Claude | 待办 | |

## 等待中

- 用户（U6.3）：书影音清单；照片放 `assets-src/photos/`；iPod neo 和 GBC 摄像头两个项目的资料；“关于本站”的文字。需要域名的话自己购买（U6.2）。

## 待议

（对 `PLAN.md` 的修改建议、需要新增的依赖、接口变动，写在这里，由 Claude 或用户拍板后改 PLAN。）

## 记录

<!-- 新记录写在最上面，格式：

### 2026-12-25 14:00 · Gemini · G1.4 完成
- 改了：src/core/scroll.js、src/core/camera.js
- 对方要做：Claude 在手机上验证下滑推进和上滑倒放
- 注意：未在浏览器验证；camera.js 的 cover 放大系数在 config.js 里可调
-->

### 2026-12-26 · Claude · C6.3 iPod 页
- 菜单：语言、外观、背光、音效、附加功能（打砖块、2048、方块）、关于本站。在机身上只用转盘和按键，推进到底后可以直接点屏幕；两边共用一个状态 `src/devices/ipod-os.js`，页面用 `device.os` 和 `device.watch(fn)`
- 小游戏在 `src/content/ipod/games/`，打开时才下载；最高分存在 localStorage 的 `pw.best`
- 站长自己的话填进 `src/content/ipod/text.js` 的 `personal`，填完跑 `node tools/pipeline/pixel-font.mjs` 重新生成字体
- 手机横屏时 logo 移到左上角，免得盖住屏幕（`base.css`）
- `node tools/test/all.mjs` 全部通过；主包 gzip 244.6 KB。Safari 和真机没测

### 2026-12-26 · Claude · C6.6 哈苏页
- Cuberto 风格的照片页：取景器里的照片在推进到底时离开毛玻璃，翻正、展开成自己的比例，后面按行排列；点开是全屏看图器（拖动、捏合、键盘）。转一圈过片摇柄换下一张
- 代码在 `src/content/hasselblad/`，毛玻璃上画照片的部分在 `src/devices/hasselblad-glass.js`。放照片的方法写在 `src/content/hasselblad/photos.md`：照片放 `assets-src/photos/`，跑 `node tools/content/photos.mjs`，拍摄信息会全部去掉
- 现在是九张画出来的占位图，标着“示例图”；此时相机上的毛玻璃仍是空的
- 顺带改了公共部分：logo 垫底从一团模糊改成贴着字形的描边，页面可用 `--paper` 告诉它底色（`ui/logo.js`）；引导在页面里隐藏后动画也停
- `node tools/test/all.mjs` 全部通过；主包 gzip 243.1 KB，本页 15.4 KB。Safari 和真机没测

### 2026-12-26 · Claude · 开场就加载全部四台
- 用户反馈第一次左右划动很卡。量到的原因：刚进场时另外三台还没加载和预热。现在加载画面盖到四台都备好为止（`core/app.js` 的 `start`），模型和解码器在脚本下载时就提前开始取（`vite.config.js` 的 `fetch-early`）
- 手机尺寸、CPU 降速 4 倍、30 Mbps：头两次划动丢的时间 240 / 510 ms → 30 / 0 ms；进场等待 2.3 → 3.9 秒。网慢时最多等 15 秒就先进场
- 改了 `PLAN.md` 5.3、5.4；测试拆成几部分并行跑：`node tools/test/all.mjs`

### 2026-12-26 · Claude · C6.2 顶栏去掉，换成 logo 和引导
- 用户的大纲：顶部中央放 CSA logo，点击小球旋转并回到最上方；加载画面用橙色的 A；顶栏完全去掉；所有设置放进 iPod
- 新文件：`ui/logo.js`、`ui/logo-art.js`（由 `tools/brand/logo.mjs` 从原图重新拟合，143 KB 变 3.8 KB）、`ui/guide.js`（圆点、箭头、下划线；第一次来时下一台设备会探头）、`ui/page.js`（内容页按需加载）、`core/settings.js`、`core/glide.js`。删掉 `ui/nav.js`；`credits.js` 移到 `content/ipod/`
- 引导做过一次就不再出现，记在 localStorage 的 `pw.guide`；要重看就清掉它
- iPod 背光：开是黑白屏，关是绿屏；屏幕的 `bg` 现在可以是函数，内容页底色自动跟着变，不用再手动对齐
- 改了 `PLAN.md` 第 3 节文件结构、5.1、5.3，新增 5.8 内容页接口，任务表 P5
- e2e 四组通过，JS gzip 242 KB（预算 250）；真机没测

### 2026-12-26 · Claude · F1 仪表照迈凯伦实车重做，每个操作都有反馈
- 用户点名要做，改了 `src/`：`devices/f1.js` 重写逻辑；新增 `devices/f1-dash.js`（画面，三页 RACE / QUALI / SETUP）和 `devices/f1-lamps.js`（21 颗灯，一次 draw call）；`devices/motion.js` 的 hold 类零件加 `onHold(share)`
- 排版照 motorsport.com 画的 2025、2026 款迈凯伦仪表。平时完全静止，只有操作后才变，几秒内停下
- 操作：`−/+` 翻页，紫旋钮选菜单后 `−/+` 改数值；N 空挡、再按倒挡；PLS 限速并闪灯；OT 和最上面一对拨片用电、充电；按住无线电、离合时一直显示
- 查不到、按常理补的：ACS 的含义、红键当 DRS、浅蓝键当喝水、两个拨杆、最上面的拨片、菜单 14 项的名字、灯的颜色顺序、提示框的样子
- 屏幕文字只用英文，和实车一样；画面里不再有“下滑进入”的提示（页面底部有）。内容页底色仍是 `#0c0f14`，要和 `f1.js` 的 `bg` 一致
- 返工（用户指出 STRAT 档位错乱）：旋钮的窄头是指针，静止时三个都指 9，每格 22.5°；1 和 14 是两端，转不过去，在 14 上再点会往回走。模型里把左右两个刻度盘转正 4.1°，中下四个拨轮转 20°，让 2 正对前方
- 彩蛋（用户要的）：三个旋钮和六个拨轮都停在 4，约半秒后出现法拉利配色的车队无线电画面（16 CHARLES LECLERC / FERRARI），播放 `public/audio/team-radio.mp3`（用户提供，287 KB 压到 20 KB，过半转到 4 才下载），灯随音量跳。新文件 `src/audio/clip.js`，走 `clip:load / clip:play / clip:stop` 事件，静音和切换设备会停；`audio/click.js` 只加了接入那几行。车距表 RUS 改成 HAM
- e2e 新增：27 个操作逐个检查屏幕有反应、之后静止。JS gzip 241.1 KB（预算 250）；真机没测
- 改了 `PLAN.md` 文件结构和 F1 一行；截图 `review/2026-12-26/f1-*`，操作一览 `f1-display-1440-light.jpg`，彩蛋 `f1-radio-1440-dark.jpg`

### 2026-12-26 · Claude · iPod 钢壳、NDSL logo 和下屏
- iPod：钢壳原来每边比正面窄 0.35 mm，中间还夹一段白边；现在与正面同宽，从透明前壳后面直接接上。正面没变
- NDSL logo：两圈凸起的圆边（0.4 mm 高）；网站的光从下方来，凸边会看成凹槽，所以它的法线前后翻转过，看着像光从上方来
- NDSL 下屏：按实物照片重做凸台（等宽弧面升起、钻到转轴下面，用不带清漆的 `matte` 材质，否则展开途中会反出两条亮线；烘焙阴影换成均匀的、细边、低一级的磨砂框、黑边），`screen_bottom` 抬高到接近齐平；十字键刻线改细，按键缝加宽，字母调淡。节点名没变。注意：按键必须是单材质的一个网格，否则会被拆成 `btn_dpad_1` 之类的子块，点击认不出来
- 没改 `src/`。NDSL 13.9k 面、1.57 MB，iPod 17.4k 面、0.81 MB；e2e 四组通过；真机没测
