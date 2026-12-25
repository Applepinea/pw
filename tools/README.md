# 本机工具

2026-12-25 在用户的 Windows 11 电脑上检查过。

| 工具 | 要求 | 本机状态 |
|---|---|---|
| Node | 22.12+（Vite 要求） | 24.22.1 ✓ |
| Blender | 4.2+ | 5.3.1 ✓（Steam 版，不在 PATH，脚本里写了路径） |
| `@gltf-transform/cli` | 4+ | 4.5.1 ✓（项目依赖，用 `npx gltf-transform`） |
| Playwright | — | 1.66.1 ✓（项目依赖，用本机 Chrome，不用另下浏览器） |
| KTX-Software | 4.3+ | ✗ 未安装，暂时用 WebP |

## 安装缺的工具

KTX-Software（只影响贴图格式，不装也能继续）：

1. 打开 <https://github.com/KhronosGroup/KTX-Software/releases/tag/v4.4.2>，下载 `KTX-Software-4.4.2-Windows-x64.exe`（约 6 MB）。
2. 安装时勾选加入 PATH。
3. 重开终端，运行 `ktx --version` 确认。

换电脑时：`npm ci` 装好全部 npm 工具；Blender 从 <https://www.blender.org/download/> 或 Steam 装。Blender 不在默认位置时，设环境变量 `BLENDER` 为 `blender.exe` 的完整路径。

## 命令

```powershell
npm run dev                 # 开发服务器
npm run dev -- --host       # 手机在同一局域网访问
npm run build               # 构建到 dist/
npm run preview             # 预览构建结果
node tools/screenshot.mjs <url> <out.jpg> [--size 1440x900] [--dark] [--mobile] [--wait 1500]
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
