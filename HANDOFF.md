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
| C6.5 | F1 页 | Claude | 完成 | |
| C6.6 | 哈苏页 | Claude | 完成 | |
| C6.7 | 内容页第一轮修改 | Claude | 完成 | 等用户看；真机没测 |
| C6.8 | iPod 错字、F1 磁贴动效 | Claude | 完成 | 动效已由 C6.9 取代 |
| C6.9 | F1 页照锤子录屏重做动效，网格铺满三个页面 | Claude | 完成 | 等用户看 |
| C6.10 | F1 磁贴换成 Windows Phone 色块 | Claude | 完成 | 等用户看 |
| C6.11 | 哈苏页换成用户的 11 张照片 | Claude | 完成 | 等用户看 |
| C6.12 | F1 页：两个进行中项目的资料、方块归位即可点、浅色模式淡青色 | Claude | 完成 | 等用户看 |
| C6.13 | NDSL 页：任天堂各代主机和掌机的盒子 | Claude | 完成 | 等书影音清单 |
| C6.14 | NDSL 页：PlayStation、PSP 和世嘉的盒子，游戏按平台分类 | Claude | 完成 | 等书影音清单 |
| C6.15 | NDSL 页：PS Vita、Switch、Switch 2 的盒子照实物重做 | Claude | 完成 | 等书影音清单 |
| C6.16 | NDSL 页：导入用户的 276 款游戏，封面、简介、中英文 | Claude | 完成 | 动漫、电影、音乐还是示例 |
| C6.17 | NDSL 页换成斯普拉顿 3 配色，其余 7 套各放一个分支 | Claude | 完成 | 用户选定 |
| C6.18 | 哈苏过片掉帧、菲涅尔取景屏、NDSL 两套配色切换、默认浅色 | Claude | 完成 | 真机 Safari 未测 |
| C6.19 | NDSL 页：盒子放回书架的延迟 | Claude | 完成 | 真机 Safari 未测 |
| U6.3 | 给素材 | 用户 | 待办 | 见“等待中” |
| U6.2 | 买域名 | 用户 | 待办 | |
| C6.1 | 绑定域名与验收 | Claude | 待办 | |

## 等待中

- 用户（U6.3）：动漫、电影、音乐清单，游戏的评分和感想；“关于本站”的文字。需要域名的话自己购买（U6.2）。

## 待议

（对 `PLAN.md` 的修改建议、需要新增的依赖、接口变动，写在这里，由 Claude 或用户拍板后改 PLAN。）

## 记录

<!-- 新记录写在最上面，格式：

### 2026-12-25 14:00 · Gemini · G1.4 完成
- 改了：src/core/scroll.js、src/core/camera.js
- 对方要做：Claude 在手机上验证下滑推进和上滑倒放
- 注意：未在浏览器验证；camera.js 的 cover 放大系数在 config.js 里可调
-->

### 2026-12-27 · Claude · C6.19 NDSL 页：放回书架
- `f1/pages.css` 的 `.is-leaving > …` 没限定在 `.f1-project` 里，把 NDSL 放回去的整段动画藏掉了，只剩空架子。**各页样式会同时载入，选择器一定要带自己页的类名。**
- 点了马上起飞，边飞边合盖；从点下到落架 0.77 秒 → 0.43 秒。
- `item.js` 用 popover 代替 modal dialog（没有 popover 的浏览器仍用 dialog）：modal 关闭时浏览器会重算整页样式，落架时卡约 0.1 秒。焦点循环和 Esc 由 `item.js` 自己处理。

### 2026-12-27 · Claude · C6.18 哈苏过片、取景屏、NDSL 配色切换、默认浅色
- 掉帧：点过片摇把时，画面重画和页面重建落在摇把转动的半途，停约 40–60 ms。现在都等部件停下再做（`motion.moving`；取景器合着时 `hasselblad.js` 用 `refresh()`，不用 `redraw()`）。
- 取景屏：`hasselblad-glass.js` 的 `drawFresnel` 在照片上叠同心环纹（间距约 0.28 mm，越往外越明显）和中央微棱镜环，只画在外框以内。
- 配色：`ndsl-style.js` 的 `PALETTES` 有两套（1 斯普拉顿 3，2 孤独摇滚），当前的在 `STYLE`，**用时现读，不要在导入时解构**。图案在 `content/ndsl/palette-1.css`、`palette-2.css`（代替 `skin.css`）。存在 `pw.palette`。下屏最下一行和放大后的菜单都能切换。
- 默认浅色：没选过外观的一律浅色；iPod 里仍可选深色或跟随系统（`settings.js`、`index.html`）。
- 顺手修：选中项的墨迹会挡住旁边按钮；从书架跳回时顶栏没收起，盖住“去书架”。
- PLAN 改了第 1、2、5、6 节的相应几行。截图：`review/2026-12-27/` 的 `ndsl-*`、`hasselblad-*`，新增 `ndsl-palette2-1440.jpg`、`ndsl-palette2-390.jpg`、`hasselblad-finder-1440.jpg`、`hasselblad-finder-414.jpg`。

### 2026-12-27 · Claude · C6.17 NDSL 页：斯普拉顿 3 配色
- 蓝紫 #6a45ff 加荧光黄 #eaff3d，图案是干刷笔触。用户从 7 套 demo 里选的，替换原来的粉蓝
- 一套配色只占两个文件：`src/devices/ndsl-style.js`（颜色、剪字、倒墨顺序 `WIPE`、`SHEET`）和 `src/content/ndsl/skin.css`（颜色以外的图案，最后载入）。DS 小屏和页面共用前者。新颜色 `mark` 是黄底上选中项背后的墨，`label` 是标题牌上的胶带
- 变量名 `--pink`、`--blue` 没改，现在表示“第一底色”和“第二底色”
- 其余各套在分支 `ndsl/pink-blue`（原来的）、`ndsl/splatoon2`、`ndsl/raiders`、`ndsl/bocchi`、`ndsl/p5r`、`ndsl/p4`、`ndsl/p3`，每个分支只比 main 多一个提交，只改上面两个文件。想换就把那两个文件拿过来：`git checkout origin/ndsl/p3 -- src/devices/ndsl-style.js src/content/ndsl/skin.css`。推这些分支不会触发部署
- PLAN 第 3 节和任务表里的配色说明已改。`review/2026-12-27/ndsl-*` 已重拍。真机和 Safari 没测

### 2026-12-27 · Claude · C6.16 NDSL 页：游戏清单
- `library.json` 有 276 款游戏，中英文的名字、类型、简介齐全。新字段 `genre`、`about`，新格式 `steam`、`epic`、`dmm`、`dlsite`，写法在 `library.md`
- 封面三种来源：Steam 竖版图、libretro-thumbnails 的盒子扫描、SteamGridDB。前两种在 `tools/content/cover-sources.json` 指定，不要密钥。每张统一压成大小两份（`-s` 给架子用），`--redo` 可全部重做。打开游戏后注明来源并链接
- 盒子扫描铺满正面，自己画的平台条就不出现（`object.js` 的 `front()`）；非日版 DC 的扫描没有平台条，保留我画的
- 架子很长：只有窗口附近的行画隔板和名字，远处的名字用 `hidden="until-found"`，页内搜索照样能找到
- 手机上平台按钮分三行（任天堂；索尼和世嘉；电脑和其他），各自横划
- 粗体字拆出 `cut-t.woff2`（115 KB，游戏名用），进这一页才下载；改清单后重跑 `ndsl-font.mjs`
- 测试加了清单完整性、三种来源的署名、扫描盒子、`cover-sources.json`、`--redo`。截图在 `review/2026-12-27/`。真机没测

### 2026-12-26 · Claude · C6.15 NDSL 页：PS Vita、Switch、Switch 2 的盒子
- 照封面扫描图和卡带照片重做：Vita 顶上是蓝色渐变条，白色 PS 标在前、字标在后；Switch 红角标里有手柄图案；Switch 2 是半透明红壳，顶上红条加高，标志居中。三种卡带也重画了（标头、编号条、箭头）。Vita 盒子的毫米数来自替换用空盒的商品页，不是索尼的数据
- 标志仍是手画的简化版，在 `signs.js`；里面的字用 `textLength` 固定宽度，换字体不会撑开。`format` 的写法没变
- 图：`review/2026-12-26/ndsl-boxes-vita-switch-1440-dark.jpg`（游戏名是测试用的）。真机和 Safari 没测

### 2026-12-26 · Claude · C6.14 NDSL 页：索尼、世嘉的盒子和平台分类
- PS1、PS2、PS3、PSP 的盒子照实物重做，新增 `ps1-jp`、`ps3-old`（2009 年以前的左侧竖条）、`saturn`、`saturn-jp`、`md`、`md-jp`、`dc`、`dc-jp`。名单见 `library.md`
- 尺寸：PSP、PS2、PS3、MD 的盒子有实测来源；美版 Saturn 的长盒和 MD 卡带没查到毫米数，是按图推的。盒子上的标志是手画的简化版，在新文件 `signs.js`
- 游戏架子上多了一排平台按钮（`platforms.js`、`platforms.css`），名字用全称，至少有两个平台才出现；手机上是一条可以横推的带子。平台从 `format` 推出来，数字版可以另写 `platform`。选平台时木板不动，只换上面的东西，页面不会跳
- `formats.js` 的 `name` 从此是全称，窄标签用 `short`。改了平台名字要重跑 `tools/pipeline/ndsl-font.mjs`
- 测试的 boxes 再拆成 `boxes1`、`boxes2`，`all.mjs` 现在 16 部分。图：`review/2026-12-26/ndsl-boxes-sony-sega-1440-dark.jpg`、`ndsl-platforms-<1440|390>-dark.jpg`（游戏名是测试用的）。真机和 Safari 没测

