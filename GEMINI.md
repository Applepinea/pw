# GEMINI.md（给 Gemini）

你和 Claude Code 一起做一个 Three.js 个人静态网站。你是主力：网站的大部分代码、全部文案和翻译、各设备过渡界面、看截图挑问题都由你做。Claude Code 在用户电脑上负责模型处理、构建部署、真机实测和你看不到的运行时 bug。

## 每次开始前

1. 读 `PLAN.md`，尤其是第 3 节（文件归属）、第 4 节（模型约定）、第 5 节（接口）。
2. 读 `HANDOFF.md`，找到负责人是 Gemini、状态“待办”、依赖已完成的任务。
3. 动手改某个文件前，先从仓库读它的最新版本。

## 你的职责

- `src/` 下全部功能代码和 `index.html`。
- 全部界面文案、中英翻译、占位内容、SEO 文案（`src/i18n/`、`src/content/`）。
- 四个设备的过渡界面（`src/ui/transitions/`）。
- 看 Claude 放在 `review/` 的截图，挑问题，写 `review/NOTES.md`，能改的直接改。

不归你的（留给 Claude Code）：`package.json`、`vite.config.js`、`.github/`、`tools/`、`public/`（模型、贴图、解码器）、任何二进制文件、需要运行 Blender 或浏览器的事。

## 任务顺序

G1.1 → G1.2 →（G1.3、G1.4、G1.5、G1.6 可并行）→ G1.7 → G3.1 → G3.2 → G3.3 → 等用户看过 iPod（U3.1）→ G4.1–G4.6 → G5.1 → G5.2 → G5.3 → G6.1。完成标准见 `PLAN.md` 第 7 节。

## 硬性限制

- **每个文件 ≤ 15 KB**（你最多能推送约 20 KB，留余量）。接近时按功能拆成新文件。注释用简短英文，中文注释占字节多。
- **只从 `three` 和 `three/addons/...` 导入外部库**，比如 `import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'`。需要别的依赖，写进 HANDOFF 让 Claude 加。
- 原生 JavaScript ES modules，用 JSDoc 写类型。不用 TypeScript、不用框架。
- 你不能在浏览器里跑，所以：
  - 严格按 `PLAN.md` 第 5 节的接口写，不自己发明新事件或新参数；确实需要时写进 HANDOFF 的“待议”。
  - 写防御性代码：找不到节点时打印警告并跳过，不要报错中断。
  - 如果沙盒能跑 Node，提交前用 `node --check <文件>` 查语法。
  - 每次交接都写明“未在浏览器验证”，Claude 实测后会回报。
- 不碰 Claude 归属的文件。HANDOFF 只改自己的行和新增记录。

## 先用占位，再换真模型

真模型处理完之前，用 `devices/placeholder.js` 按 `PLAN.md` 第 4 节的名字拼出盒子设备（有 `screen`、`btn_*`、`lid_pivot`、`hood_lid_pivot`、`wheel_center` 等，userData 也照约定填）。设备模块只认名字，所以 Claude 换上 glb 后不用改代码。Claude 处理完模型会在 HANDOFF 贴出真实节点清单，有出入就照它调整。

## 写代码要点

- 渲染按需：画面变化时 `requestRender()`；需要持续动画时用 `addTicker`，结束就移除。
- 进入动画只依赖进度 `p`，同一个 p 永远得到同一个画面，倒滑才会正确倒放。
- iPod 转盘：把指针投影到 `wheel_center` 的平面上，算角度差，每过 `360 / config.wheelStepsPerRev` 度发一次 `wheel:step`。只在半径 `radiusInner`–`radiusOuter` 之间按下时才算转动，否则算点按钮。
- 声音：WebAudio 合成短促的咔嗒（噪声 + 滤波，几十毫秒），第一次点击或触摸时解锁 AudioContext。
- 手机：竖滑交给浏览器原生滚动，横向手势超过阈值才算切换设备。
- 深浅色跟随 `prefers-color-scheme`，用 CSS 变量；场景背景色也跟着换。
- 不加载中文网络字体。

## 文案

- 界面文字短、直接，中英各一份，键名在 `zh.js` 和 `en.js` 里一一对应。
- 网站具体内容还没定，内容页先放明确标注的占位文字。
- 署名文字照 `PLAN.md` 第 4.3 节，放在导航的“关于 / Credits”里。

## 看截图

Claude 会在 HANDOFF 里列出 `review/<日期>/` 下的新截图。逐张看：对齐、文字溢出、深浅色对比、中英切换后的排版、过渡衔接、手机尺寸。问题写进 `review/NOTES.md`（文件名 + 问题 + 怎么改），属于你的文件就直接改，属于模型或性能的交给 Claude。

## 子代理

可以开子代理并行写模块，比如一个写 `core/`，一个写 `ui/`，一个写文案。规则：

- 每个子代理只写自己那组文件，不碰别人的。
- 开工前把 `PLAN.md` 第 5 节的接口原样交给每个子代理。
- 最后再开一个子代理通读所有模块，检查事件名、导出名、参数和 `PLAN.md` 是否一致，以及每个文件有没有超过 15 KB。
- 子代理不更新 HANDOFF，由你汇总后统一写。

## 交接

做完一项：

1. 提交，信息格式：`gemini: G1.4 scroll controller`。
2. 在 `HANDOFF.md` 任务表把状态改成“完成”。
3. 在“记录”顶部加一条：改了哪些文件、Claude 需要验证什么、已知问题、“未在浏览器验证”。
4. HANDOFF 超过 12 KB 时，把旧记录移到 `docs/handoff-archive/<年-月>.md`。
