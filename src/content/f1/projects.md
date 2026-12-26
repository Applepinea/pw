# 项目页：怎么加、怎么改

方向盘页面上的项目都写在 `projects.json`。`github.json` 是脚本生成的，不用手改。

## 改完以后

加了仓库，或者想更新星标、版本和日期时，在项目根目录运行：

```
node tools/content/projects.mjs
```

它用本机已登录的 `gh` 只读查询 `projects.json` 里列出的公开仓库，结果写进 `github.json`。网页本身不访问 GitHub，所以数字只有运行脚本并重新部署后才会变。

## 一个 GitHub 项目

```json
{
  "repo": "仓库名",
  "color": "blue",
  "icon": "chat",
  "tile": "medium",
  "line": { "zh": "一句话", "en": "One line" },
  "text": { "zh": "一两句介绍。", "en": "One or two sentences." }
}
```

- `line`：用在大磁贴、列表和项目自己的页面里，手机上中文约 16 个字、英文约 28 个字母以内才不会被截断。
- `text`：用在项目自己的页面里。
- `name`：可选，不写就显示仓库名。

## 一个进行中的项目

没有 `repo`，自己起一个 `id`，写上 `name`：

```json
{
  "id": "ipod-neo",
  "name": "iPod Neo",
  "color": "orange",
  "icon": "player"
}
```

只有名字时，页面显示“资料整理中”。材料准备好后加上 `line` 和 `text` 就会换成介绍。做完并放上 GitHub 后，把 `id` 换成 `repo`，它就会移到“项目”里。

## 可选的内容

两种项目都能用，没写的不会显示：

| 字段 | 写法 | 显示 |
| --- | --- | --- |
| `progress` | `42`（百分比），或一句话 `{ "zh": "…", "en": "…" }` | 百分比：进度条，开始屏幕的“进行中”磁贴上也有；一句话：项目页的“进度”一格 |
| `stages` | `[{ "name": { "zh": "外壳", "en": "Shell" }, "done": true }]` | 阶段列表，完成的是白色 |
| `images` | `[{ "src": "projects/a.webp", "width": 600, "height": 500, "alt": { "zh": "说明", "en": "Caption" } }]` | 每张图占一格，`alt` 显示在图下面；宽高照实际像素写；文件放在 `public/projects/`，抠成透明底最好看 |
| `links` | `[{ "label": { "zh": "演示", "en": "Demo" }, "url": "https://…" }]` | 更多按钮 |

文字可以写成 `{ "zh": …, "en": … }`，两种语言一样时直接写一个字符串。

## 可选的值

- `color`：`orange`、`red`、`green`、`blue`、`purple`，或 `"#rrggbb"`。这是磁贴、列表图标格和项目页页头的底色，上面的字是白是黑会按底色自动选；五个名字对应的颜色写在 `data.js` 的 `COLORS`。
- `icon`：`chat`（对话）、`clamshell`（翻盖掌机）、`handheld`（掌机）、`trophy`（奖杯）、`player`（播放器）、`camera`（摄像头）。新图标画在 `icons.js` 里，48 × 48 的细线条。
- `tile`：`small`（只有图标）、`medium`、`wide`。

## 顺序和大磁贴

GitHub 项目按最近一次推送排序，序号 01、02……就是这个顺序；进行中的按文件里的顺序，没有序号。

开始屏幕上最宽的磁贴由方向盘的挡位决定：1 挡是最近更新的项目，2 挡是第二个，依次类推，超过项目数就从头数；空挡和倒挡算 1 挡。磁贴右下角的大字就是挡位。
