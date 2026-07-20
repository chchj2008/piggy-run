# 小游戏工厂 · 微信小游戏 IAA 方向

个人副业项目：用 AI Agent 辅助独立开发 + 发行轻休闲微信小游戏，靠广告（IAA）变现。
**1 号产品：猪猪快跑 PiggyRun**（带方向解谜，点猪出栏）。

> 📘 换电脑 / 换工具想快速接手，先读 **[PROJECT.md](PROJECT.md)**（目标、进度、目录约定、调试、上线前置、下一步全在里面）。

## 试玩
- 猪猪快跑：`games/piggy-run/index.html`
- 调试模式：`games/piggy-run/debug.html`（跳关 / 无限步 / 解法顺序）
- 合成大数字：`games/merge/index.html`

双击 HTML 即可在浏览器玩；手机竖屏体验最佳。或本地起服务：`python3 -m http.server 8080` → 打开 `http://localhost:8080/games/piggy-run/index.html`。

## 玩法（猪猪快跑）
每只猪有固定朝向（箭头），点一下它朝自己的方向冲出；撞到别的猪停下，所有猪从任意一边跑出屏幕 = 过关。步数用尽 = 失败，可「看广告 +步数」继续（当前为模拟）。

## 技术
Phaser 3（CDN），纯前端无后端。广告位当前为模拟，上线微信替换为 `wx.createRewardedVideoAd`。

## 文档
- [项目说明 PROJECT.md](PROJECT.md)（必读）
- [10 款小游戏计划](docs/10款小游戏计划.md)
- [商业策划案](docs/策划案_微信小游戏IAA休闲.html)

## 部署（GitHub Pages，已启用）
`https://chchj2008.github.io/piggy-run/`（主分支 / 根目录）。换电脑：`git clone https://github.com/chchj2008/piggy-run.git`。
