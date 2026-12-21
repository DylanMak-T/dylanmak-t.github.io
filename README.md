# 麦浩天 · Dylan

[打开中英文作品集](https://dylanmak-t.github.io/) · [GitHub 主页](https://github.com/DylanMak-T)

这是一个用 HTML、CSS 和 JavaScript 写的静态个人网站。点开信封后，可以在轮盘里浏览项目、Skills & Tools 和文章。

GitHub 个人主页的信封链接使用 [#open](https://dylanmak-t.github.io/#open)，进入网站即播放拆信动画。分享 [项目](https://dylanmak-t.github.io/#projects)、[Skills & Tools](https://dylanmak-t.github.io/#skills-tools) 或 [文章](https://dylanmak-t.github.io/#articles) 的链接时，访客会直接进入该分类。

## 更新作品

编辑 [content.js](content.js) 中相应分类的 `items`。每项用 `repo` 指定 GitHub 仓库名，用 `name` 和 `summary` 填写中英文标题和介绍。可选的 `image` 指向 `assets` 下的本地图片。

空分类显示「待更新」。一个仓库显示单卡，两个或更多仓库启用纵深轮播，可用左右方向键、按钮或拖动切换。

## 本地预览

用浏览器打开 `index.html` 即可。运行 `node build.mjs` 可以生成单文件版 `output/Portfolio.html`。
