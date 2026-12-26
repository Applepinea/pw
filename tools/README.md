# 本机工具

2026-12-25 在用户的 Windows 11 电脑上检查过。

| 工具 | 要求 | 本机状态 |
|---|---|---|
| Node | 22.12+（Vite 要求） | 24.22.1 ✓ |
| Blender | 4.2+ | 5.3.1 ✓（Steam 版，不在 PATH，脚本里写了路径） |
| `@gltf-transform/cli` | 4+ | 4.5.1 ✓（项目依赖，用 `npx gltf-transform`） |
| Playwright | — | 1.66.1 ✓（项目依赖，用本机 Chrome，不用另下浏览器） |
| KTX-Software | 4.3+ | 4.4.2 ✓（不在 PATH，脚本里写了路径） |

## 换电脑

`npm ci` 装好全部 npm 工具；Blender 从 <https://www.blender.org/download/> 或 Steam 装。Blender 不在默认位置时，设环境变量 `BLENDER` 为 `blender.exe` 的完整路径。KTX-Software 从 <https://github.com/KhronosGroup/KTX-Software/releases> 下载 Windows-x64 安装包，不在默认位置时设环境变量 `KTX`。没装时给 `optimize.mjs` 加 `--texture webp`。

## 命令

```powershell
npm run dev                 # 开发服务器
npm run dev -- --host       # 手机在同一局域网访问
npm run build               # 构建到 dist/
npm run preview             # 预览构建结果
node tools/review.mjs       # 先 build；拍全站截图到 review/<日期>/
node tools/screenshot.mjs <url> <out.jpg> [--size 1440x900] [--dark] [--mobile] [--wait 1500]
```

`node tools/test/all.mjs` 分成几部分并行走一遍全站流程（电脑和手机尺寸 × 占位和真模型），约 2 分钟；只跑一部分用 `node tools/test/e2e.mjs --only desktop-real --part devices --ids f1`，截图在 `.tmp/shots/`。

`npm run build` 后跑 `node tools/test/perf.mjs`：首屏大小、加载时间、推进动画帧时间（手机尺寸，CPU 降速 4 倍；显卡仍是本机的，不能代替真机）。

放素材用的脚本（写法见各页目录里的 `.md`）：

```powershell
node tools/content/photos.mjs      # assets-src/photos/ 里的照片 → 哈苏页
node tools/content/covers.mjs      # 收藏的封面 → NDSL 页
node tools/content/projects.mjs    # 用 gh 更新 GitHub 项目的数据 → F1 页
node tools/pipeline/pixel-font.mjs # 改了 iPod 的文字以后：重裁像素字体
node tools/pipeline/ndsl-font.mjs  # 改了收藏清单或 NDSL 页文字以后：重裁粗体字
node tools/pipeline/f1-font.mjs    # F1 页的西文细体字，一般不用重跑
```

截图脚本会打印控制台报错和失败的请求，有问题时退出码为 1。

## 模型原始文件（不进 git）

| id | 目录 |
|---|---|
| `ipod` | `assets-src/ipod_classic_apple_studio/iPod.gltf` |
| `ndsl` | `assets-src/nds_lite_ice_blue_studio/scene.gltf` |
| `f1` | `assets-src/mclaren_f1_wheel_studio/scene.gltf` |
| `hasselblad` | `assets-src/hasselblad_500cm_studio/scene.gltf` |

## 已知情况

`npm audit` 报 4 个 moderate，都来自 `@gltf-transform/cli` 的 `glob` / `minimatch`，只在本机处理模型时用，不进网站。自动修复会降级到 3.5.1，所以不处理。

## 模型管线

```powershell
node tools/pipeline/build.mjs <id>                              # 全流程：Blender → 删看不见的面 → 压缩 → public/models/<id>.glb → 检查
node tools/pipeline/check-model.mjs public/models/<id>.glb      # 只检查，并输出节点清单
node tools/viewer/render.mjs <模型> <out.jpg> [选项]             # 用 three.js 渲染多角度预览
```

- 预览常用选项：`--views front,back,top,iso`、`--open 1`（开盖）、`--press 1`（按下全部按钮）、`--focus <节点>`、`--only a,b`、`--color`（每个零件一种颜色）、`--test-screens`（检查屏幕方向和镜像）。完整说明在文件开头。
- 每台的规则（面数、大小、必需节点、屏幕朝向）在 `tools/pipeline/devices.mjs`。
- `tools/blender/common.py` 是共用函数；坐标换算说明在文件开头。
- 不用 `gltf-transform optimize`：它会拍平层级、合并网格并量化位置，破坏 `*_pivot`、`wheel_center` 和按钮原点。`optimize.mjs` 保留层级，位置不量化，用 meshopt 压缩，贴图转 KTX2（法线用 UASTC，其余默认 ETC1S）。每台的参数在 `devices.mjs` 的 `optimize`。
