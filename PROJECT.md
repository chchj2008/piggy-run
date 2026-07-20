# 项目说明 · 小游戏工厂（Piggy Run 等微信小游戏 IAA 方向）

> 这是一份「给任何接手者（包括未来的你、其它 AI 工具、协作伙伴）快速看懂项目」的说明。
> 读这一篇，就能知道：我们要做什么、现在做到哪、目录怎么放、怎么本地跑/调试、下一步干什么。

---

## 1. 我们要做什么（一句话）

**用「个人 + AI Agent」的方式，低成本量产轻休闲微信小游戏，靠广告（IAA）变现。**

目前 1 号产品是 **《猪猪快跑 PiggyRun》**——点一下带方向的小猪，让它朝箭头方向冲出屏幕，所有猪出栏即过关。这是个天然适合 IAA 的解谜玩法（卡关时「看广告 +步数」就是标准激励视频插入点）。

## 2. 商业逻辑（为什么做这个）

- 赛道：微信小游戏 + IAA（纯广告变现）。2026 平台红利大——IAA 分成最高 90%、IAP 新游首发 5000 万内不分成、AI 把「想法→原型」压到数小时。
- 优势：开发 100% 本地、零外部依赖；个人/个体工商户主体即可开通流量主，**纯 IAA 休闲大多免版号**。
- 风险与对策见 `docs/策划案_微信小游戏IAA休闲.*` 第八、九节（合规、留存、同质化）。

## 3. 当前进度（截至本说明更新时）

| 项目 | 状态 |
|---|---|
| 《猪猪快跑》可玩原型（程序化美术 + 玩法） | ✅ 已完成，待试玩反馈 |
| 合成大数字原型 | ✅ 已完成（备选玩法） |
| 调试模式（跳关/无限步/解法顺序） | ✅ 已就绪 |
| 10 款小游戏计划 | ✅ 已写 `docs/10款小游戏计划.md` |
| 商业策划案 | ✅ 已写 `docs/策划案_微信小游戏IAA休闲.*` |
| 真实微信广告 SDK / 提审上线 | ⬜ 未做（需先注册个体工商户 + 软著 + ICP 备案） |

## 4. 目录结构（务必按此约定扩展新游戏）

```
piggy-run/
├── index.html                    ← 项目中枢首页（链接游戏/调试/文档）
├── PROJECT.md                    ← 本说明
├── README.md                     ← 快速入口（部署/试玩）
├── .gitignore                    ← 仅排除 .workbuddy/ 与 *.zip
├── games/
│   ├── piggy-run/
│   │   ├── index.html            ← 正常游玩入口
│   │   ├── debug.html            ← 🛠 调试模式入口（设 window.__FORCE_DEBUG）
│   │   └── piggy-run.js          ← 游戏逻辑（含程序化美术 + window.__piggy 调试接口）
│   └── merge/                    ← 合成大数字（同结构：index.html + game.js）
├── shared/
│   └── debug-tools.js            ← 可复用调试工具（悬浮面板 + 画布绘制）
└── docs/
    ├── 10款小游戏计划.md
    ├── 策划案_微信小游戏IAA休闲.md
    └── 策划案_微信小游戏IAA休闲.html
```

**约定**：每款新游戏在 `games/<游戏名>/` 下建 `index.html` + `<游戏名>.js`，调试页用 `debug.html` 并 `window.__FORCE_DEBUG=1`。通用调试能力放 `shared/`。文档一律进 `docs/`。**不要把策划/计划当临时文件删**，它们已纳入 Git，换电脑 clone 即全在。

## 5. 本地运行 / 试玩

纯前端，无需后端、无需安装依赖（Phaser 走 CDN）。任选其一：

- **直接打开**：双击 `games/piggy-run/index.html`，浏览器即玩；手机竖屏体验最佳。
- **本地服务器**（推荐，避免个别浏览器 file:// 限制）：
  ```bash
  # 在项目根目录
  python3 -m http.server 8080
  # 浏览器打开 http://localhost:8080/games/piggy-run/index.html
  ```

## 6. 调试模式（测试各种情况用）

打开 `games/piggy-run/debug.html`（或给 index.html 地址加 `?debug=1`），左上角出现 **调试面板**：

- 跳到第 5 / 10 / 20 关
- 无限步数（开/关）
- **显示解法顺序**（在每只猪头上标红字 1、2、3…，验证关卡确实可解）
- 随机 8 猪 / 全朝右 8 猪（测各种局面）
- 强制过关 / 强制失败 / 清除存档
- 画布上实时显示槽位网格 + 碰撞圈

机制说明：游戏脚本暴露 `window.__piggy`（jumpTo/addTaps/toggleGod/showSolution/spawnRandom/spawnAllRight/forceWin/forceLose/clearSave/getState），调试面板通过 `shared/debug-tools.js` 调用。**新增游戏复用时，只需在各自场景里同样暴露 `window.__piggy` 即可复用面板**。

## 7. 技术栈

- **引擎**：Phaser 3（CDN 加载，纯前端）
- **美术**：当前为程序化绘制（Phaser Graphics 生成贴图 + 粒子 + WebAudio 音效），零外部素材；上线前可换 AI 生成的统一风格 PNG 素材
- **存档**：localStorage（最高分 / 最大关卡 / 静音）
- **广告**：当前为模拟（3 秒「广告播放中」），上线微信替换为 `wx.createRewardedVideoAd`

## 8. 上线前置（重要，别漏）

1. 注册 **个体工商户**（开通流量主必须，个人主体已不可发小游戏）——成本 ≤¥300
2. 申请 **软著**（开发中段就交，1–2 个月，名称/著作权人须与账号一字不差）
3. **ICP 备案**（免费，7–20 工作日，强制）
4. 微信认证（300 元/年）+ 自审报告 + 接入防沉迷/隐私/适龄
5. 把 CDN 版 Phaser 改为本地 `phaser.min.js` + `wx` 适配层；主包 ≤4MB
6. 接真实广告 SDK，提审上线

> 纯 IAA 休闲**免版号**；未来叠加内购（IAP）才需版号，留到验证跑通后再补。

## 9. 下一步（按优先级）

1. **你试玩猪猪快跑** → 反馈手感/难度/Bug（重点：点猪是否跟手、关卡递增是否陡、有没有穿模卡死）
2. 据反馈迭代：加连击/暴击特效、AI 出统一风格美术替换程序化占位
3. 接真实微信广告位 + 微信适配层，准备提审
4. 并行启动慢件：个体工商户 + 软著
5. 跑通一款后，按 `docs/10款小游戏计划.md` 做下一款（推荐「二合花园」）

## 10. 换电脑 / 换工具如何继续

- 仓库：`github.com/chchj2008/piggy-run`；站点：`https://chchj2008.github.io/piggy-run/`
- 换电脑：`git clone https://github.com/chchj2008/piggy-run.git` → 用 WorkBuddy（或任意编辑器）打开该文件夹即可，代码+策划+计划全在
- 内部记忆（`.workbuddy/`）不进 Git（已在 `.gitignore` 排除），仅供本机上下文续接；项目本身的全部知识都在本 `PROJECT.md` 与 `docs/` 里，不依赖记忆也能接手

### 推送更新到 GitHub（免令牌）
本机已装 `gh` CLI 并完成设备码登录（`gh auth login --web`，账号 `chchj2008`），`gh auth setup-git` 已把凭据助手接好。**以后推送不再需要粘贴任何 PAT**：

```bash
git add -A
git commit -m "feat: 描述改动"
git push origin main        # 自动用 gh 的 OAuth 令牌鉴权
```

> 注意：远程默认分支是 `main`（本地若还是 `master` 先 `git branch -M main`）。公司机直连 GitHub 即可（系统代理 127.0.0.1:7897 实测连不通 github，勿用代理）。如换机器，重新 `gh auth login` 一次即可。
