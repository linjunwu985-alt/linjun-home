# 吴林骏 · 个人网站

游戏交互设计师吴林骏的个人主页：7 年 MOBA 交互经验，专注复杂实时系统的状态设计、智能座舱 HMI 与 AI 工作流。

**线上地址**：<https://wulinjun007.github.io/linjun-home/>

## 设计

- 纸感底色 + 雾化天空画布，五种氛围色随首屏标签切换
- Canvas 光尘粒子、逐字标题揭示、滚动揭示、逐词点亮、数字滚动、时间线进度、卡片 3D 倾斜
- 作品卡片展示原创项目封面（2026-12-27 起，复刻类站点已替换为原创设计观察站）
- 纯静态：HTML + CSS + 原生 JS，无构建步骤，无外部依赖；字体（Albert Sans、DM Serif Text，均为 SIL OFL）自托管

## 目录

```
index.html            页面结构与文案
css/styles.css        设计变量、雾景、组件、响应式
js/main.js            交互（渐进增强，关闭 JS 内容仍可读）
assets/fonts/         自托管字体（woff2）
assets/img/           头像与 27 张项目首页截图（webp）
favicon.svg           站点图标
```

## 本地预览

```sh
python3 -m http.server 8765
# 打开 http://127.0.0.1:8765/
```

## 修改内容

- 文字、链接、项目卡片：直接改 `index.html`（作品卡片在 `#work` 区块，每张卡片的 `href` 是跳转地址，`assets/img/work-*.webp` 是封面截图）
- 配色与雾景色板：`css/styles.css` 顶部的 `--m-*` 变量与 `[data-mood]` 规则
- 新增作品：复制一张 `<article class="card">`，改 `data-cat`（`case` 在职案例 / `product` 知识库 / `lab` 实验）、标题、描述、标签、图片和链接
- 图片或样式更新后，如浏览器有缓存，可把 `index.html` 里 `styles.css?v=` / `main.js?v=` 的版本号加一

## 部署

GitHub Pages 从 `main` 分支根目录提供站点（已包含 `.nojekyll`）。推送 `main` 后自动更新。

```sh
git add -A && git commit -m "update" && git push
```
