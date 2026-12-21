# 麦浩天 · Dylan

[打开中英文作品集](https://dylanmak-t.github.io/) · [GitHub 主页](https://github.com/DylanMak-T)

这是一个用 HTML、CSS 和 JavaScript 写的静态个人网站。点开信封后，可以在轮盘里浏览项目、Skills & Tools 和文章。

GitHub 个人主页的信封链接使用 [#open](https://dylanmak-t.github.io/#open)，进入网站即播放拆信动画。分享 [项目](https://dylanmak-t.github.io/#projects)、[Skills & Tools](https://dylanmak-t.github.io/#skills-tools) 或 [文章](https://dylanmak-t.github.io/#articles) 的链接时，访客会直接进入该分类。

## 发布新作品

在 DylanMak-T 账号下发布公开原创仓库即可。访客打开或刷新网站时，网站从 GitHub 读取仓库列表，按创建时间从新到旧排列。一个仓库对应一张卡，点击直达仓库首页。私有仓库、Fork、个人主页仓库和网站自身不收录。

仓库默认放在「项目」。仓库名、简介或主题中有独立的 `skill` 或 `skills` 关键词，或默认分支含 `SKILL.md` 文件时，自动放在「Skills & Tools」。一个仓库包含多个 Skill 时仍显示一张卡。

要指定分类，在仓库主页的 **About → ⚙ → Topics** 添加下表中的一个主题并保存。主题优先于自动识别，移除后恢复自动分类。

| GitHub 主题 | 网站显示 |
| --- | --- |
| `portfolio-project` | 项目 |
| `portfolio-skill` | Skills & Tools |
| `portfolio-article` | 文章 |
| `portfolio-hide` | 从作品集隐藏，仓库仍然公开 |

卡片默认使用仓库名和 About 简介。要定制双语文案或图片，可在 [content.js](content.js) 的 `items` 里指定 `repo`、`name`、`summary` 和可选的 `image`，参考「家庭冰箱」。手动指定的图片优先。

### 三个分类共用的自动封面规则

项目、Skills & Tools 和文章都会从对应公开仓库的默认分支选图，首页和详情卡共用同一张图。网站优先使用根目录的 `cover.jpg` 或 `cover.png` 等封面，其次查找子目录封面、预览图、与仓库或所在文件夹同名的图片，再从示例目录和其他目录选图。常见的图标、徽章和 Logo 会被跳过。找不到合适的图片或图片加载失败时显示分类封面。

支持单张不超过 5 MiB 的 JPG、PNG、WebP、AVIF 和 GIF。没有在 `content.js` 手动指定图片时，把一张 `cover.jpg` 放进对应仓库的根目录，提交到默认分支即可更换封面。下次访客打开或刷新网站时自动同步，无需改动网站。

网站只读取公开信息。GitHub 缓存可能造成短暂延迟。读取文件列表失败时保留已识别的分类，未知仓库暂按项目展示，下次访问重试。仓库列表不可用时，优先显示当前浏览器最近 24 小时内保存的列表，否则使用内置卡片。删除、隐藏或转为私有的仓库在下次成功同步后移除。

空分类显示「待更新」。一个仓库显示单卡，两个或更多仓库启用纵深轮播，可用左右方向键、按钮或拖动切换。

## 本地预览

用浏览器打开 `index.html` 即可。运行 `node build.mjs` 可以生成单文件版 `output/Portfolio.html`。
