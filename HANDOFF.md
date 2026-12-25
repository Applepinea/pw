# HANDOFF（交接记录）

> 双方共用。只改自己负责的任务行，新记录加在“记录”最上面。超过 12 KB 时把旧记录移到 `docs/handoff-archive/<年-月>.md`。
> 状态：待办 / 进行中 / 完成 / 卡住。

## 当前阶段

P0 准备

线上地址：（C0.1 完成后填写）

## 任务表

| 编号 | 任务 | 负责 | 状态 | 备注 |
|---|---|---|---|---|
| U0.1 | 建仓库、放 md、给 Gemini 权限、原始模型放 `assets-src/` | 用户 | 待办 | |
| C0.1 | 项目骨架与自动部署 | Claude | 待办 | |
| C0.2 | 本机工具链与 `tools/README.md` | Claude | 待办 | |
| G1.1 | config / bus / quality / renderer | Gemini | 待办 | |
| G1.2 | loader / placeholder / registry / app | Gemini | 待办 | |
| G1.3 | input | Gemini | 待办 | |
| G1.4 | scroll / camera / 通用推进 | Gemini | 待办 | |
| G1.5 | picker / press | Gemini | 待办 | |
| G1.6 | nav / loading / theme / i18n / credits | Gemini | 待办 | |
| G1.7 | 界面文案与占位内容 | Gemini | 待办 | |
| C1.1 | P1 实测与修复 | Claude | 待办 | |
| C2.1 | check-model.mjs | Claude | 待办 | |
| C2.2 | 处理 iPod | Claude | 待办 | |
| C2.3 | 处理 NDSL | Claude | 待办 | |
| C2.4 | 处理 F1 | Claude | 待办 | |
| U2.1 | iPod 模型来源与授权 | 用户 | 待办 | |
| U2.2 | 哈苏模型放进 `assets-src/hasselblad/` | 用户 | 待办 | |
| C2.5 | 处理哈苏 | Claude | 待办 | |
| G3.1 | devices/ipod.js | Gemini | 待办 | |
| G3.2 | audio/click.js | Gemini | 待办 | |
| G3.3 | transitions/ipod | Gemini | 待办 | |
| C3.1 | iPod 接真模型与实测 | Claude | 待办 | |
| U3.1 | 手机上看 iPod 效果 | 用户 | 待办 | |
| G4.1 | devices/ndsl.js | Gemini | 待办 | |
| G4.2 | transitions/ndsl | Gemini | 待办 | |
| C4.1 | NDSL 接入与实测 | Claude | 待办 | |
| G4.3 | devices/f1.js | Gemini | 待办 | |
| G4.4 | transitions/f1 | Gemini | 待办 | |
| C4.2 | F1 接入与实测 | Claude | 待办 | |
| G4.5 | devices/hasselblad.js | Gemini | 待办 | |
| G4.6 | transitions/hasselblad | Gemini | 待办 | |
| C4.3 | 哈苏接入与实测 | Claude | 待办 | |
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

- 用户：U0.1 建仓库；U2.1 iPod 模型来源和授权；U2.2 哈苏模型。

## 待议

（对 `PLAN.md` 的修改建议、需要新增的依赖、接口变动，写在这里，由 Claude 或用户拍板后改 PLAN。）

## 记录

<!-- 新记录写在最上面，格式：

### 2026-12-25 14:00 · Gemini · G1.4 完成
- 改了：src/core/scroll.js、src/core/camera.js
- 对方要做：Claude 在手机上验证下滑推进和上滑倒放
- 注意：未在浏览器验证；camera.js 的 cover 放大系数在 config.js 里可调
-->
