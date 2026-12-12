# 从文章走进《守望》

2026-12-12 的本地回归以博客 `ef5d39f` 为对照，使用相邻 `sayori-articles` 仓库里的公开文章。浏览器只读取本地构建，拦截外部请求并模拟站内 API，不向线上提交评论、点赞或统计数据

## 读者路径

- 先读正文。首次访问保留公告未读提示，访客可以随时打开隐私与翻译说明。验收时用键盘依次检查跳到正文、展开和退出菜单、关闭公告后恢复焦点
- 先玩游戏。首页提供浏览器试玩、复盘和其他游戏。两篇开发记录的末尾互相链接，其他文章与第二页没有重复推荐。配图取自作者在 [itch.io](https://amiya-desi.itch.io/watchkeeper) 公开的游戏实机截图
- 查找开发资料。搜索「守望」后切换英文，搜索 Watchkeeper，进入复盘并查看对应语言的开发日志。花园使用 `#topic-godot-gamedev` 筛选节点，浏览器检查选中状态
- 找作者。作者名通往对应语言的主页，作品与联系通往对应语言的履历，GitHub 通往公开开发者资料
- 继续订阅。浏览器用 XML 解析器分别检查九种语言的 RSS 和 Atom。英文和德文中含有 & 的分类曾导致 Atom 无法解析，回归使用真实构建输出

## 复现

先准备相邻内容仓库和 Chromium。若已安装可运行的浏览器，可设置 `CHROMIUM_PATH` 并省略安装浏览器一步

```sh
pnpm install --frozen-lockfile
export CONTENT_DIR=../sayori-articles
export BLOG_SKIP_ANIME_UPDATE=1
pnpm run build
pnpm run verify-build-output
pnpm run check
node --import tsx --test --test-concurrency=2
pnpm exec playwright install chromium
pnpm run test:browser
```

`test:browser` 直接使用 `dist/`，将截图写入 `.codex-tmp/desk-review/`。它会检查首页和复盘的横向溢出、键盘路径、主题、公告、翻页、语言切换、真实 Pagefind 索引、订阅和花园筛选，并运行 axe-core 的 WCAG 2.0 与 2.1 A/AA 自动规则

## 本地观察与测试结果

- 241 项 Node 测试通过。Astro 检查了 391 个文件，0 个错误、0 个警告和 6 个既有提示。九语构建与产物验证通过，Pagefind 索引了 597 个页面，18 份 RSS 和 Atom 文档均可解析，各有 62 条内容

- 对照版在 320px 宽首页和 390px 宽复盘分别有 2 处和 6 处文字对比度问题，翻页箭头在这两个宽度分别被压到 0 和 14px。Chromium 158 复测同一组样本，axe-core 4.14.1 不再检出对比度问题，两处翻页箭头均为 44px 宽
- 迭代时用 320px 德文检查长标签，用日文深色首页检查可访问名称，用 390px 深色复盘检查漂浮按钮是否挡住正文。窄屏将节点、目录、首页和回顶收进同一行。韩语页码的可访问名称曾把数字和文字连写，修复后对照测试未再触发可见标签不匹配
- 自动规则无法替代读屏器和真机验证。第三方评论、统计、联网媒体与生产 CDN 不在此本地测试范围内
