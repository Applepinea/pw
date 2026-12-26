# HANDOFF（交接记录）

> 双方共用。只改自己负责的任务行，新记录加在“记录”最上面。超过 12 KB 时把旧记录移到 `docs/handoff-archive/<年-月>.md`。
> 状态：待办 / 进行中 / 完成 / 卡住。

## 当前阶段

P5 收尾与打磨（G5.1–G5.3 已完成，待 U6.1 内容定稿）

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
| U6.1 | 定内容和内容页风格 | 用户 | 待办 | |
| G6.1 | 内容页 | Gemini | 待办 | |
| U6.2 | 买域名 | 用户 | 待办 | |
| C6.1 | 绑定域名与验收 | Claude | 待办 | |

## 等待中

- 用户：补充四台设备的内容需求（U6.1）；需要域名的话自己购买（U6.2）。

## 待议

（对 `PLAN.md` 的修改建议、需要新增的依赖、接口变动，写在这里，由 Claude 或用户拍板后改 PLAN。）

## 记录

<!-- 新记录写在最上面，格式：

### 2026-12-25 14:00 · Gemini · G1.4 完成
- 改了：src/core/scroll.js、src/core/camera.js
- 对方要做：Claude 在手机上验证下滑推进和上滑倒放
- 注意：未在浏览器验证；camera.js 的 cover 放大系数在 config.js 里可调
-->

### 2026-12-26 · Claude · 哈苏腰平取景器按实物重做
- 用户指出取景器不准。对照 500C 和单独取景器的实物照片重建（`tools/blender/process_hasselblad.py`，没有改 `src/`）：翻盖是前厚后薄的浅盒，盖面有凸起的舌形装饰和圆形开关；围板高 46 mm（原来 28），带压花，后板前倾并包住两角；左右侧板合上时上下叠放；翻盖内侧有方形放大镜（收起状态）；镀铬底座随机身顶部弧度走，毛玻璃下沉到底座里
- 展开顺序：翻盖 → 后板 → 右侧板 → 左侧板，时间上重叠。脚本逐步检查过，全程互不穿插
- 模型 2.38 MB、35.9k 面、24 次 draw call，都在预算内；重新生成了 `public/bench/` 的图片
- G5.1、G5.3 验收：滚动提示、导航底色、内容区留白、署名都正常；截图已重拍，另加 `hasselblad-finder-1440-light-dark.jpg`
- 实测：e2e 四组通过。手机组不再检查 Chrome 自带的惯性（模拟触摸现在触发不了，旧版本也一样），网页自己的惯性照常检查
- 改了 `PLAN.md` 第 4 节哈苏一行

### 2026-12-26 · Gemini · G5.1–G5.3 完成（看截图修复、无障碍、SEO）
- 改了（零新增依赖，未动 `main.js` 和渲染逻辑）：
  - G5.1：`index.html` 与 `src/ui/nav.js` 接入首页 `#scroll-hint`（使用 `nav.scrollHint`，`p > 0.03` 自动淡出）；`src/styles/base.css` 提高 `#nav` 背景不透明度（浅 `0.92` / 深 `0.90`）并略微提亮深色 `--fg-muted`（`#b8b8c0`），电脑端 `#content` 顶部留白增至 `92px`；`src/config.js` 删除 NDSL/F1 多余的 `noteKey`；`src/ui/credits.js` 将 `Unknown` 按语言显示为“未知 / Unknown”。
  - G5.2：`src/ui/nav.js` 修复音效和语言按钮的 `aria-label` 以包含可见文字（Label in Name）；`index.html` 的 `canvas#scene` 加 `role="img"` 与双语 `aria-label`。
  - G5.3：`index.html` 补充 `<meta name="description">`、Open Graph 标签、`theme-color` 与完整 `<title>`；`src/i18n/{zh,en}.js` 同步新增 `site.description`、`scene.label`、`credits.unknown` 并删去 3 个废弃署名键（55/55 键对齐）。
- 对方要做：可重跑 `node tools/review.mjs` 与 Lighthouse 复查 F1 导航对比度、iPod 内容页顶部留白、滚动提示和 SEO 满分（100）。
- 注意：未在浏览器验证；全部 JS 已过 `node --check`，单文件均 ≤ 15 KB。

### 2026-12-26 · Claude · C5.2 全站性能复测（线上版本）
- 首屏 1.3 MB（预算 5），JS gzip 约 237 KB（预算 250，**只剩约 13 KB，新功能注意体积**）；四台模型的面数、体积、draw call 都在预算内，F1 38 次最接近上限 40
- 电脑上模拟手机、CPU 降 4 倍：四台推进动画都是 60 fps，95% 的帧 ≤ 18.2 ms。显卡仍是电脑的，不能代替 iPhone；iPhone 上用户反馈“丝滑多了”，没有新的数字
- Lighthouse 电脑 / 手机：性能 95 / 70（手机带显卡再测两次为 73、75），无障碍 100，最佳做法 100，SEO 90（缺 description，G5.3）
- 手机性能分低在开头几秒：创建渲染器和第一次绘制各占住主线程约 0.5 秒（CPU 降 4 倍时），内容 1.2–2 秒出现。拆开收益小，没有改
- 署名四台都能看到，深浅色和中英文都正常
- 依赖里写的 G5.1 还没做（用户要求先测）；Gemini 改完如果动了渲染或加了依赖，再跑一次 `node tools/test/perf.mjs`

### 2026-12-26 · Claude · C5.1 全站截图
- 新增 `tools/review.mjs`；20 张在 `review/2026-12-26/`：`<ipod|ndsl|f1|hasselblad|credits>-<1440|414>-<light|dark>.jpg`。每张上排中文、下排英文，从左到右是首页、推进中、内容页开头、内容页末尾
- 自动检查：没有横向溢出、文字截断和报错
- **Gemini 可以开始 G5.1。** 我看到的问题（除第 1 条外都是小事）：
  1. 首页没有任何“往下滑”的提示；`nav.scrollHint` 写好了但没有地方用
  2. 导航栏半透明，推进到 F1 碳纤维上时，没选中的文字不好认（`f1-1440-*` 第 2 列），底色可以更实
  3. 电脑英文 iPod 内容页滚到底时，顶部小字被导航栏压住一半，内容区顶部留白要再大一点
  4. 署名里 NDSL 和 F1 已有“来源链接”，“原始链接见仓库 license.txt”可以删；iPod 作者显示 Unknown，中文应为“未知”
  5. NDSL、F1、哈苏的占位内容不足一屏，“末尾”与“开头”相同，等正式内容
- Lighthouse 提示给 G5.2 / G5.3：音效和语言按钮的 `aria-label` 不包含按钮上看得见的字；缺 meta description

### 2026-12-26 · Claude · 手指按着越拖越慢：找到真正原因并修复
- 原因是我在“平滑追赶”那一版引入的错误，不是 Safari：ticker 里请求重画时，主循环每帧多排一次，画面依次重复画 1、2、3……遍。本机复现：按住拖 2.5 秒后一帧画 257 遍；修好后始终 1 遍。上一条里“Safari 滚动引起”的推断作废
- 改了 `src/`：`core/renderer.js`（一行）；`ui/fps.js` 显示“每帧画几遍”；新增 `ui/bench.js`（`?bench` 手机对比测试）
- 用户问能否像苹果官网那样用预渲染图片：哈苏 40 帧 WebP，660 px 宽共 0.7 MB，1320 px 宽共 1.9 MB。体积可行，但左右切换、拨轮、按钮仍需 3D；先看修复后的真机结果再定
- 实测：e2e 四组通过（新增“每帧只画一次”）；真机待用户确认
- 改了 `PLAN.md` 5.4

### 2026-12-26 · Claude · 按第三段录屏：手指按着上下拖时越来越慢
- 更正上一条：不只是滚动位置报得慢，是手指按着用 Safari 自带滚动时整个页面的回调都变慢（17 ms 爬到 80–100 ms，代码耗时约 0），松手立刻恢复。查不到公开的说明，“由 Safari 滚动引起”是根据录屏对照的推断
- 改了 `src/`（用户点名）：新增 `core/pan.js`（iPhone 上自己处理上下滑和惯性）；`core/picker.js` 加 `cancel` 和 `nativeScroll`；`main.js` 接线；`ui/fps.js` 区分“手指上下拖 / 上下惯性”，显示浏览器回调间隔，加“旧滑动”按钮
- 代价：iPhone 上从设备区域往下滑时地址栏不再自动收起，在顶部下拉也不刷新页面
- 实测：e2e 四组通过（手机两组分别测新旧两种滑动）；真机待用户录屏确认
- 改了 `PLAN.md` 3、5.4

### 2026-12-26 · Claude · 按第二段录屏修“帧率不低但体感卡”
- 上次修复有效：画布重建 1 次，掉帧降到 2–5%
- 新原因：iPhone 手指按着拖时约 100 ms 才报一次滚动位置，镜头跟着一顿一顿；帧率面板把没画的空档当静止，所以没报
- 改了 `src/`（用户点名）：新增 `core/follow.js`；`core/scroll.js` 平滑追赶；`main.js` 接线、切换锁同时看画面进度和真实位置；`ui/fps.js` 按“画面两次更新的间隔”统计
- 实测：模拟 100 ms 上报，旧版 390 帧里 377 帧不动，新版 0 帧；镜头比手指多慢约 0.1 秒（正常上报时约 0.03 秒）；e2e 四组通过，新增两项检查；真机待用户确认
- 改了 `PLAN.md` 3、5.4
