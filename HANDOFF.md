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
| U6.3 | 给素材 | 用户 | 待办 | 见“等待中” |
| U6.2 | 买域名 | 用户 | 待办 | |
| C6.1 | 绑定域名与验收 | Claude | 待办 | |

## 等待中

- 用户（U6.3）：动漫、电影、音乐清单，游戏的评分和感想；从 7 套配色 demo 里挑 NDSL 页的配色；“关于本站”的文字。需要域名的话自己购买（U6.2）。

## 待议

（对 `PLAN.md` 的修改建议、需要新增的依赖、接口变动，写在这里，由 Claude 或用户拍板后改 PLAN。）

## 记录

<!-- 新记录写在最上面，格式：

### 2026-12-25 14:00 · Gemini · G1.4 完成
- 改了：src/core/scroll.js、src/core/camera.js
- 对方要做：Claude 在手机上验证下滑推进和上滑倒放
- 注意：未在浏览器验证；camera.js 的 cover 放大系数在 config.js 里可调
-->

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

### 2026-12-26 · Claude · C6.13 NDSL 页：任天堂各代的盒子
- 收藏清单的 `format` 多了 fc、nes、sfc、snes、n64、gc、wii、wiiu、gw、gb、gbc、vb，日版盒子不同的另有 n64-jp、gc-jp、gb-jp、gbc-jp、gba-jp（名单和写法见 `library.md`）。GBA 的侧条从紫色改成银灰，和实物一致
- 尺寸按收藏者量的数据和包装扫描图的比例；Virtual Boy 和 Game & Watch 没查到毫米数，是按图推的。FC、NES 的实物盒子没有平台条，为了好认加了一条
- 里面的卡带搬到 `src/content/ndsl/media.js`；`over` 是画在标签上面的细节，`turned` 是侧着放的（超任卡带比盒子宽，抽出来再横过来）
- 测试分成 `--part shelf` 和 `--part boxes` 并行，新增“平台名没被裁掉”。图在 `review/2026-12-26/ndsl-boxes-<open|shelf>-1440-dark.jpg`（游戏名是测试用的）。真机和 Safari 没测

### 2026-12-26 · Claude · C6.12 F1 页：两个项目、点击、浅色模式
- GBCam:RE 和 iPod Neo 有了介绍、进度和 PCB 图（`public/projects/`，从截图里抠出，透明底）。`progress` 现在也可以写一句话，`images` 要写宽高（`src/content/f1/projects.md`）
- 方块看上去归位就能点（过渡到 0.86 起，以前是 0.998）；各部件最晚在 0.88 停下，之后是静止的停留段（`upshift.js` 的 `END`）
- 浅色模式下墙面是淡青色，规则都在 `src/content/f1/light.css`；仪表屏仍是深色，过渡到一半时灯亮起来
- PLAN 5.3、5.8 改了：新事件 `sheet:change`，页面可用 `--sheet` 告诉 logo 盖住屏幕的是什么颜色
- 重拍 `review/2026-12-26/f1-<1440|414>-<light|dark>.jpg`。真机和 Safari 没测

### 2026-12-26 · Claude · C6.11 哈苏页换成用户的照片
- 11 张，按年份从 2017 到 2026；注释和年份写在本机的 `assets-src/photos/说明.txt`（不进仓库），改完运行 `node tools/content/photos.mjs`。用户要求不留位置和具体时间：注释不写地名，日期只写到年；测试会检查 `public/photos/` 里没有任何拍摄信息。第 1 张按用户意思裁掉了底边的路人
- `review/2026-12-26/hasselblad-1440-*`、`hasselblad-414-*` 四张总览已重拍
- 照片画质降了一档（`tools/content/photos.mjs`），共 3.5 MB，是各种尺寸和格式的总和；从头看到尾，手机下载约 0.42 MB，电脑约 0.57 MB
- 列表里的照片离屏幕不到一屏才下载（`list.js` 的 `AHEAD`、`picture.js` 的 `fetchPicture`），不再用浏览器的 `loading="lazy"`，它会提前两三屏
- 取景器里的数字压在亮天空上看不清，有照片时描边加深（`src/devices/hasselblad-glass.js` 的 `figure`）；空取景器不变。测试里的占位图改由 `samples.js` 直接给；哈苏交接处改成量两边画面错位几像素（应为 0），暗角不再影响结果。Safari 和真机没测
