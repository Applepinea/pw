<!--
收藏清单怎么写（library.json）

四个分类：anime 动漫、films 电影、games 游戏、music 音乐。每个分类是一个列表，网页按列表里的顺序摆。
一项写一行。放哪种实体版由 format 决定，只有数字版就写 digital（只有一张封面，没有盒子）。

必填
  id       小写字母、数字、连字符，全表不能重复。封面文件用它命名，定了就别改
  title    名字。一种写法就够时写 "名字"，中英文不同时写 { "zh": "中文名", "en": "English name" }
  format   实体版，见下表

选填
  year     年份，数字
  by       开发商、导演或音乐人。可以和 title 一样分中英文
  rating   评分，0.5 到 5，可以有半分
  note     自己写的一两句话。可以分中英文，换行写 \n。显示在一张白纸上
  genre    类型，如 { "zh": "平台跳跃", "en": "Platformer" }
  about    一句话介绍这部作品，可以分中英文
  release  只给音乐用：发行类型，如 { "zh": "专辑", "en": "Album" }
  tracks   只给音乐用：曲目数，数字
  apple    只给音乐用：Apple Music 的地区和专辑编号，如 "us/1440933849"，页面上会多一个链接
  search   只给游戏用：找封面时搜的词，一般写英文原名
  platform 只给数字版的游戏用：它是哪个平台的，写法和 format 一样，比如 "switch"、"pc"。有盒子的不用写，看盒子就知道
  sgdb     只给游戏用：SteamGridDB 上这个游戏的数字编号（游戏页网址最后的数字）。搜错时用它最准
  sample   true 表示示例，网页上会标“示例”。换成真的清单时，把带 sample 的几项删掉

format 可以写
  任天堂主机  fc（红白机）  nes  sfc（超级任天堂）  snes  n64  gc  wii  wiiu  switch  switch2
  任天堂掌机  gw（Game & Watch）  gb  gbc  gba  ds  3ds  vb（Virtual Boy）
        日版盒子和别处长得不一样的，另有  n64-jp  gc-jp  gb-jp  gbc-jp  gba-jp
  索尼  ps1  ps2  ps3  ps4  ps5  psp  vita
        PS1 日版盒子写 ps1-jp；ps3 是顶上一条黑边的盒子，2009 年以前左边一条黑边的写 ps3-old
  世嘉  saturn  md（Mega Drive）  dc（Dreamcast），日版盒子  saturn-jp  md-jp  dc-jp
  其他游戏  xbox  pc（光盘版）
  影视  bluray  uhd（4K）  dvd
  音乐  cd  vinyl（黑胶）  cassette（磁带）
  商店  steam  epic  dmm  dlsite（只有一张封面，没有盒子）
  都行  digital
  游戏架子上面有一排平台按钮，按清单里有的平台自动生成，名字是全称；日版、早期的盒子和普通的算同一个平台。
  要加新的：在 formats.js 里照样子添一行，里面的卡带在 media.js，盒子上的小标志在 signs.js，尺寸单位是毫米。

例子
  { "id": "my-game", "title": { "zh": "游戏名", "en": "Game Name" }, "format": "switch", "year": 2020,
    "by": "开发商", "rating": 4.5, "note": "一句感想。", "search": "Game Name" }
  { "id": "my-album", "title": "专辑名", "format": "vinyl", "year": 1975 }

  JSON 里每项之间要有逗号，最后一项后面没有逗号。某个分类留空就写 []。

改完清单，在项目根目录运行一次  node tools/pipeline/ndsl-font.mjs
  网页自带的粗体字只含清单里用到的字，这一步把新名字的字加进去（没跑也能看，缺的字会用系统字体）。

封面
  游戏：在 https://www.steamgriddb.com 登录，到 Preferences 的 API 页生成密钥，在项目根目录建 .env.local，写一行
          STEAMGRIDDB_API_KEY=你的密钥
        然后运行  node tools/content/covers.mjs
        先看看会找到什么、不下载：加 --dry。某一张不满意要重下：--force <id>
        密钥只留在自己电脑上，不要写进别的文件。
        想指定用哪张，在 tools/content/cover-sources.json 里给这个 id 写一行，这样不需要密钥：
          "steam:620"                    Steam 商店 app/620 的竖版封面
          "box:gba/Mother 3 (Japan)"     github.com/libretro-thumbnails 里那个平台的盒子扫描，写文件名、不带 .png
        扫描图会原样铺满盒子正面，网页就不再画自己的平台条。
  动漫、电影、音乐，以及想用自己图片的游戏：把图片放到 assets-src/covers/<id>.jpg（png、webp 也行），再运行同一条命令。
        自己放的图片优先。多数盒子用竖图（约 2:3），CD、黑胶、GB、GBC（gbc-jp 除外）、GBA、DS、3DS、VB、PS1、DC、saturn-jp 用方图。
        横着的盒子（fc、snes、n64、gba-jp、gw）用横图最好（约 3:2），脚本自己找的是方图，上下会被裁掉一些。
  每张图都统一压成两份：<id>.webp 打开时用，<id>-s.webp 架子上用。改了尺寸或画质，加 --redo 全部重做，不用重新下载。
  处理好的图在 public/covers/，来源和作者记在 covers.json，这两处都由脚本写，要一起提交。
  还没有封面的，网页会按名字画一张。
-->

# 收藏清单说明

说明都在本文件开头的注释里，用文本编辑器打开就能看到。清单本身在 `library.json`。
