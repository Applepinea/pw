# HANDOFF（交接记录）

> 双方共用。只改自己负责的任务行，新记录加在“记录”最上面。超过 12 KB 时把旧记录移到 `docs/handoff-archive/<年-月>.md`。
> 状态：待办 / 进行中 / 完成 / 卡住。

## 当前阶段

P5 内容页。四页的框架都已上线，等用户给素材（U6.3）。**内容页由 Claude 做，Gemini 不用再写 G6.1**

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
| U2.1 | iPod 模型来源与授权 | 用户 | 完成 | Antonio Gomez，CC BY-NC 4.0，仅限非商业 |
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
| C6.4 | NDSL 页 | Claude | 完成 | 等书影音清单 |
| C6.5 | F1 页 | Claude | 完成 | 等两个在做的项目的资料 |
| C6.6 | 哈苏页 | Claude | 完成 | 等照片 |
| C6.7 | 内容页第一轮修改 | Claude | 完成 | 等用户看；真机没测 |
| C6.8 | iPod 错字、F1 磁贴动效 | Claude | 完成 | 动效已由 C6.9 取代 |
| C6.9 | F1 页照锤子录屏重做动效，网格铺满三个页面 | Claude | 完成 | 等用户看 |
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

### 2026-12-26 · Claude · C6.9 F1 页照锤子录屏重做
- 用户给了锤子手机的录屏。解锁：整面方块墙在暗处从中间向外亮起，每块深浅不同，起伏几下后压平（`upshift.js` 的 `BLOCKS`、`DEEP`，曲线在 `motion.js` 的 `swing`）。换主题：每格是立方体，转 90° 换面（`turnBox`），用在磁贴翻面和列表逐行出现
- 网格铺满整个窗口，磁贴之间不留缝（`grid.js`），列表和项目页接着同一张网格往下排，尺寸由 `index.js` 的 `arrange()` 写成 `--wide`、`--cell`、`--left`、`--first`、`--top`。横屏手机的格子太小，这两页另算一套。点空格会有一圈波浪
- 首次进入时方块亮起那一下会卡 100 毫秒：显卡第一次画渐变要现编译。`base.css` 的 `#loading.is-first::after` 在加载时先画两个像素。圆形渐变是另一种，量到也要约 40 毫秒，所以这页没用
- `base.css` 的“减弱动态效果”从极短过渡改成没有过渡：以前改完尺寸马上量，量到的是旧值，项目页会排错
- 测试加了空格波浪、网格对齐、小窗口下项目页从顶部开始；全套通过。主包 gzip 248.9 KB，本页 JS 13.6、CSS 4.3 KB。`review/2026-12-26/f1-<1440|414>-<light|dark>.jpg` 已重拍。Safari 和真机没测

### 2026-12-26 · Claude · C6.8 iPod 错字、F1 磁贴动效
- 电脑上“这个网站”的“这”“网”笔画错位：浏览器还缓存着旧的 `pixel.woff2`，里面没有这两个字，改用了系统字体。字体从 `public/fonts/` 移到 `src/fonts/`，打包后文件名带内容哈希，内容一变就会重新下载（授权文件仍在 `public/fonts/`）。**以后加字体也放 `src/fonts/`，CSS 里写相对路径**
- F1 磁贴的入场动效做了一版，已由 C6.9 取代。图标、配色、材质没有动，用户说不要改
- `src/content/ndsl/item.css` 的 `.is-on path` 会影响别的页，已限定在 `.nds-rating` 里

### 2026-12-26 · Claude · C6.7 F1 页
- 去掉安卓感：深色磁贴、细体字（Titillium Web，`node tools/pipeline/f1-font.mjs`）、项目列表做成计时塔，项目页由磁贴的面板和名称飞成页头，关闭时原路飞回
- 仪表到磁贴的过渡重做：换挡灯扫过，挡位数字冲出屏幕，其余格子跟着飞过，磁贴从深处归位。全部只按 h 定位（`src/content/f1/upshift.js`，`holdVh: 130`），所以往回滚就是倒放，停在半路也行
- 每列项目滚到时逐行进场，往回逐行退场
- `ctx.hold()` 是新的，给出当前 h（PLAN 5.8）

### 2026-12-26 · Claude · C6.7 NDSL 页
- 在 P5R 剪报风格里加了斯普拉遁：墨迹、滴墨、网点、荧光黄、胶带（`src/devices/ndsl-ink.js` 生成，颜色仍只在 `COLOR`）
- 粘成一坨的原因是系统字体没有这么粗的中文，浏览器硬加粗。现在自带粗体字 `src/fonts/cut-*.woff2`。**改了收藏清单或本页文字后要跑 `node tools/pipeline/ndsl-font.mjs`**，没跑的新字会用系统字体
- 进出、换分类、拿起和放回都有动画，都比以前长；往回滚时菜单先退场，镜头再动（`holdVh: 60`）。换标题时各部件分层动，大画布只重画两次
- `ctx.place(true)` 是新的（PLAN 5.8）
- 分类条吸顶时背后有墨垫着（`bar.css`），标题和盒子从后面经过不会和字混在一起；英文手机版的字号改小，不再挤到隔壁
- `node tools/test/all.mjs` 全部通过；主包 gzip 248.9 KB，离 250 的上限只剩约 1 KB，下次加公共代码前要先省一些。`review/2026-12-26/` 的 16 张总览已重拍，文件名不变。Safari 和真机没测

### 2026-12-26 · Claude · C6.7 公共部分、iPod、哈苏
- 流畅度：内容页往下滚时，以前每一帧都在重画被盖住的全屏画布，现在画面没变就不画（`src/core/scroll.js`、`src/ui/screenlayer.js`）
- 新增停留段 `holdVh` 和事件 `enter:hold`，给 F1、NDSL 的进出动效用（PLAN 5.8，本条起 5.1、4.3 也改了）
- iPod：菜单“关于”下面分成“这个网站”和“模型许可”，页面上也各占一屏。iPod 模型署名改正为 Antonio Gomez，CC BY-NC 4.0
- 哈苏：标题、编号、“回到相机”都缩小

### 2026-12-26 · Claude · 四页上线后的检查
- 线上按电脑和手机尺寸各走了一遍四页，无报错，约 3 秒进场
- 重拍 `review/2026-12-26/`：`<设备>-<1440|414>-<light|dark>.jpg`，每张从左到右是首页、推进一半、屏幕铺满、往下、页尾，上中文下英文。旧的 `credits-*` 已删，署名现在在 iPod 页
- `tools/review.mjs` 只报真正露出边缘或被切掉的文字，这次一处也没有

### 2026-12-26 · Claude · C6.5 F1 页
- Windows Phone 8 风格的项目页。推进到底时，仪表上的格子原地翻成磁贴：圈数→进行中，车距表→项目（按最近更新排），档位→宽磁贴（几档就是第几个项目）。仪表本身的画面一个像素没变
- 项目清单 `src/content/f1/projects.json`，写法见同目录 `projects.md`。跑 `node tools/content/projects.mjs` 用 `gh` 读公开仓库的语言、星标、版本，写进 `github.json`；网页自己不访问 GitHub，数字不会自动更新
- iPod neo 和 GBC 摄像头只显示名字和“资料整理中”
- 修了公共的 `src/ui/page.js`：快速划过时，页面代码刚到而设备已经换了，会拿错设备而报错
- `node tools/test/all.mjs` 全部通过；主包 gzip 246.2 KB。Safari 和真机没测
- 改了 `PLAN.md` 第 3 节文件结构、4.3、5.6、5.8

### 2026-12-26 · Claude · C6.4 NDSL 页
- P5R 风格的收藏页，主色粉 #fb7299、蓝 #00aeec，全部颜色只在 `src/devices/ndsl-style.js` 的 `COLOR` 里。下屏选动漫、电影、游戏、音乐，进入页面后也能选；两边共用 `device.library`，变化时发 `ndsl:state`
- 点开一件会飞到眼前打开盒子，露出卡带或光盘。22 种实体版写在 `src/content/ndsl/formats.js`；`digital` 只有封面
- 清单是 `src/content/ndsl/library.json`，写法在同目录 `library.md`。现在是 15 件标着“示例”的占位
- 封面：`node tools/content/covers.mjs`。游戏从 SteamGridDB 取，密钥由用户写进根目录 `.env.local`（不进 git）；其他三类把图放进 `assets-src/covers/<id>.jpg`。只对着模拟服务器测过，没用真密钥跑过
- 顺带改 `src/core/picker.js`：手指点下屏边缘时不再被旁边的按键抢走
- `node tools/test/all.mjs` 全部通过；主包 gzip 246.1 KB（预算 250）。Safari 和真机没测
