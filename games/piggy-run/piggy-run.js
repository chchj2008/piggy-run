/* 猪猪快跑 PiggyRun（带方向版）—— 微信小游戏 IAA 休闲原型 + 调试模式
 * 调试模式开启：URL 带 ?debug=1，或由 debug.html 注入 window.__FORCE_DEBUG=1。
 * 调试面板工具：跳关 / 无限步数 / 显示解法顺序 / 自定义生成 / 强制胜负 / 清存档。
 */
const DEBUG = new URLSearchParams(location.search).get('debug') === '1' || window.__FORCE_DEBUG === 1;

const WIDTH = 480;
const HEIGHT = 800;
const PIG_R = 22;
const SPEED = 200;
const ROWS_Y = [110, 190, 270, 350, 430, 510, 590];
const COLS_X = [60, 150, 240, 330, 410];

const DIRV = { up: { x: 0, y: -1 }, down: { x: 0, y: 1 }, left: { x: -1, y: 0 }, right: { x: 1, y: 0 } };
const GLYPH = { up: '▲', down: '▼', left: '◀', right: '▶' };
const DIRS = ['up', 'down', 'left', 'right'];

function dist(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); }

function reachedExit(x, y, dir) {
  if (dir === 'right') return x > WIDTH + PIG_R;
  if (dir === 'left') return x < -PIG_R;
  if (dir === 'down') return y > HEIGHT + PIG_R;
  if (dir === 'up') return y < -PIG_R;
  return false;
}

// 猪是否“当前就能直接冲出屏幕”（前方路径上没有其它未出栏的猪）
function pathClear(pig, all) {
  const d = DIRV[pig.dir];
  let x = pig.x, y = pig.y;
  for (let i = 0; i < 2000; i++) {
    x += d.x * 4; y += d.y * 4;
    if (reachedExit(x, y, pig.dir)) return true;
    for (const q of all) {
      if (q === pig || q.exited) continue;
      if (dist({ x, y }, q) < PIG_R * 2) return false;
    }
  }
  return false;
}

// 贪心求解：返回解出顺序（猪下标数组），无解返回 null
function solveOrder(spec) {
  const all = spec.map((p, i) => ({ x: p.x, y: p.y, dir: p.dir, exited: false, i }));
  const order = []; let guard = 0;
  while (all.some(p => !p.exited)) {
    const idx = all.findIndex(p => !p.exited && pathClear(p, all));
    if (idx === -1) return null;
    order.push(all[idx].i); all[idx].exited = true;
    if (++guard > 200) return null;
  }
  return order;
}

// 生成一个可解的关卡（随机布猪 + 随机朝向，校验可解性）
function genLevel(level) {
  const n = 3 + level;
  const slots = [];
  ROWS_Y.forEach(y => COLS_X.forEach(x => slots.push({ x, y })));
  for (let attempt = 0; attempt < 400; attempt++) {
    const chosen = Phaser.Utils.Array.Shuffle(slots.slice()).slice(0, n);
    const pigs = chosen.map(s => ({ x: s.x, y: s.y, dir: Phaser.Utils.Array.GetRandom(DIRS) }));
    if (solveOrder(pigs)) return pigs;
  }
  return slots.slice(0, n).map(s => ({ x: s.x, y: s.y, dir: 'right' }));
}

class PiggyRun extends Phaser.Scene {
  constructor() { super('PiggyRun'); }

  init() { this.level = 1; this.score = 0; }

  create() {
    this.cameras.main.setBackgroundColor('#aee7ff');
    this.god = false;
    this.solutionOrder = null;
    this.solMap = null;
    this.solLabels = null;
    this.over = false;
    this.won = false;

    this.add.text(16, 14, '🐷 猪猪快跑', { fontFamily: 'Arial', fontSize: '22px', color: '#1b3a4b', fontStyle: 'bold' });
    this.add.text(16, 42, '点猪让它朝箭头方向冲出去，赶出屏幕即过关', { fontFamily: 'Arial', fontSize: '12px', color: '#3a5a6b' });
    this.levelText = this.add.text(WIDTH - 16, 16, '', { fontFamily: 'Arial', fontSize: '16px', color: '#1b3a4b' }).setOrigin(1, 0);
    this.tapsText  = this.add.text(16, 62, '', { fontFamily: 'Arial', fontSize: '16px', color: '#b3402a', fontStyle: 'bold' });
    this.scoreText = this.add.text(WIDTH - 16, 62, '', { fontFamily: 'Arial', fontSize: '16px', color: '#1b3a4b' }).setOrigin(1, 0);

    const hint = this.add.graphics();
    hint.lineStyle(3, 0x2ecc71, 0.5);
    hint.strokeRect(4, 84, WIDTH - 8, HEIGHT - 150);

    this.makeButton(16, HEIGHT - 56, 120, 40, '↺ 重来', 0x34495e, () => this.scene.restart());
    this.adBtn = this.makeButton(WIDTH - 156, HEIGHT - 56, 140, 40, '🎁 看广告+3步', 0xe67e22, () => this.watchAd());

    if (DEBUG) {
      this.debugGfx = this.add.graphics().setDepth(90);
      this.exposeDebug();
    }

    this.input.on('pointerdown', (p) => this.onTap(p.x, p.y));
    this.buildLevel();
  }

  spawnPig(s) {
    const sprite = this.add.text(s.x, s.y, '🐷', { fontSize: '34px' }).setOrigin(0.5);
    const d = DIRV[s.dir];
    const arrow = this.add.text(s.x + d.x * (PIG_R + 12), s.y + d.y * (PIG_R + 12),
      GLYPH[s.dir], { fontFamily: 'Arial', fontSize: '18px', color: '#c0392b', fontStyle: 'bold' }).setOrigin(0.5);
    return { x: s.x, y: s.y, dir: s.dir, sprite, arrow, moving: false, saved: false };
  }

  buildLevel() {
    this.pigs = [];
    this.saved = 0;
    this.over = false;
    this.won = false;
    this.solutionOrder = null; this.solMap = null;
    if (this.solLabels) { this.solLabels.forEach(t => t.destroy()); this.solLabels = null; }

    const spec = genLevel(this.level);
    const buffer = Math.max(1, 4 - Math.floor((this.level - 1) / 2));
    this.taps = spec.length + buffer;
    spec.forEach((s) => this.pigs.push(this.spawnPig(s)));
    this.refreshHUD();
  }

  onTap(px, py) {
    if (this.over || this.won || this.taps <= 0) return;
    const pig = this.pigs.find(p => !p.moving && !p.saved && dist({ x: px, y: py }, p) <= PIG_R + 8);
    if (!pig) return;
    pig.moving = true;
    if (!this.god) this.taps -= 1;
    this.refreshHUD();
  }

  update(time, delta) {
    if (this.over || this.won) return;
    const dt = delta / 1000;
    const d = (pig) => DIRV[pig.dir];
    let movingCount = 0;

    this.pigs.forEach((p) => {
      if (p.saved || !p.moving) return;
      movingCount++;
      const v = d(p);
      p.x += v.x * SPEED * dt;
      p.y += v.y * SPEED * dt;
      this.pigs.forEach((q) => {
        if (q === p || q.saved) return;
        if (dist(p, q) < PIG_R * 2) {
          p.moving = false;
          if (v.x !== 0) p.x = q.x - v.x * PIG_R * 2;
          else p.y = q.y - v.y * PIG_R * 2;
        }
      });
      if (reachedExit(p.x, p.y, p.dir)) {
        p.saved = true;
        p.sprite.destroy(); p.arrow.destroy();
        this.saved += 1; this.score += 10;
      }
    });

    this.pigs.forEach((p) => {
      if (p.saved) return;
      p.sprite.x = p.x; p.sprite.y = p.y;
      const v = d(p);
      p.arrow.x = p.x + v.x * (PIG_R + 12);
      p.arrow.y = p.y + v.y * (PIG_R + 12);
    });

    if (this.solLabels) this.solLabels.forEach((t, idx) => {
      const p = this.pigs[idx];
      if (!p || p.saved) { t.setVisible(false); return; }
      t.setPosition(p.x, p.y - PIG_R - 6).setVisible(true);
    });

    if (DEBUG && this.debugGfx) this.drawDebug();
    this.refreshHUD();
    if (this.saved === this.pigs.length) { this.win(); return; }
    if (this.taps <= 0 && movingCount === 0 && this.saved < this.pigs.length) this.lose();
  }

  drawDebug() {
    const g = this.debugGfx; g.clear();
    // 槽位网格
    g.lineStyle(1, 0x335577, 0.25);
    ROWS_Y.forEach(y => COLS_X.forEach(x => g.strokeCircle(x, y, PIG_R)));
    // 每只猪的碰撞圈 + 解法顺序编号
    this.pigs.forEach((p, idx) => {
      if (p.saved) return;
      g.lineStyle(1, 0xff5577, 0.9); g.strokeCircle(p.x, p.y, PIG_R);
      if (this.solMap && this.solMap[idx]) {
        g.fillStyle(0xffea00, 1);
      }
    });
  }

  refreshHUD() {
    this.levelText.setText('第 ' + this.level + ' 关');
    this.tapsText.setText('剩余步数：' + (this.god ? '∞' : this.taps));
    this.scoreText.setText('得分：' + this.score);
  }

  win() {
    this.won = true; this.score += 50; this.refreshHUD();
    this.showOverlay('🎉 过关！', '本关得分 +50', '下一关 ➜', () => { this.level += 1; this.scene.restart(); });
  }
  lose() {
    this.over = true;
    this.showOverlay('😵 步数用完', '还有猪没赶出去', '看广告 +3 步', () => this.watchAd());
  }

  watchAd() {
    this.adBtn.label.setText('广告中…');
    this.time.delayedCall(3000, () => {
      this.over = false; this.taps += 3; this.refreshHUD(); this.hideOverlay();
      this.adBtn.label.setText('🎁 看广告+3步');
      /* 真实接入：
      const ad = wx.createRewardedVideoAd({ adUnitId: 'adunit-xxxx' });
      ad.show().catch(() => ad.load().then(() => ad.show()));
      ad.onRewardExpense(() => { this.taps += 3; this.refreshHUD(); });
      */
    });
  }

  makeButton(x, y, w, h, text, color, cb) {
    const g = this.add.graphics();
    g.fillStyle(color, 1); g.fillRoundedRect(x, y, w, h, 10);
    const label = this.add.text(x + w / 2, y + h / 2, text,
      { fontFamily: 'Arial', fontSize: '15px', color: '#fff', fontStyle: 'bold' }).setOrigin(0.5);
    const zone = this.add.zone(x, y, w, h).setOrigin(0).setInteractive();
    zone.on('pointerdown', cb);
    return { g, label, zone };
  }

  showOverlay(title, sub, btnText, cb) {
    this.overlay = this.add.container(0, 0).setDepth(100);
    const bg = this.add.graphics();
    bg.fillStyle(0x000000, 0.55); bg.fillRect(0, 0, WIDTH, HEIGHT);
    const panel = this.add.graphics();
    panel.fillStyle(0xffffff, 1); panel.fillRoundedRect(60, 300, WIDTH - 120, 200, 16);
    const t = this.add.text(WIDTH / 2, 345, title, { fontFamily: 'Arial', fontSize: '28px', color: '#1b3a4b', fontStyle: 'bold' }).setOrigin(0.5);
    const s = this.add.text(WIDTH / 2, 390, sub, { fontFamily: 'Arial', fontSize: '16px', color: '#5b6675' }).setOrigin(0.5);
    const btn = this.makeButton(WIDTH / 2 - 80, 430, 160, 44, btnText, 0xe8542a, () => { this.hideOverlay(); cb(); });
    this.overlay.add([bg, panel, t, s, btn.g, btn.label, btn.zone]);
  }
  hideOverlay() { if (this.overlay) { this.overlay.destroy(true); this.overlay = null; } }

  /* ---------------- 调试模式 ---------------- */
  exposeDebug() {
    const api = {
      jump: (n) => { this.level = Math.max(1, n | 0); this.scene.restart(); },
      taps: (n) => { this.taps = Math.max(0, n | 0); this.refreshHUD(); },
      god: (on) => { this.god = !!on; this.refreshHUD(); },
      win: () => this.win(),
      lose: () => this.lose(),
      regen: () => this.scene.restart(),
      solution: () => this.showSolution(),
      spawn: (n, mode) => this.debugSpawn(n, mode),
      clear: () => { localStorage.clear(); alert('本地存储已清除（最高分等）'); },
      state: () => ({ level: this.level, taps: this.taps, saved: this.saved, total: this.pigs.length, score: this.score, god: this.god }),
    };
    window.__piggy = api;
    if (window.DebugTools) {
      window.DebugTools.panel('🛠 猪猪快跑 · 调试面板', [
        { label: '跳到第 5 关', onClick: () => api.jump(5) },
        { label: '跳到第 10 关', onClick: () => api.jump(10) },
        { label: '跳到第 20 关', onClick: () => api.jump(20) },
        { label: '无限步数：开', onClick: () => api.god(true) },
        { label: '无限步数：关', onClick: () => api.god(false) },
        { label: '显示解法顺序', onClick: () => api.solution() },
        { label: '随机生成（8 猪）', onClick: () => api.spawn(8, 'random') },
        { label: '全部朝右（8 猪）', onClick: () => api.spawn(8, 'right') },
        { label: '强制过关', onClick: () => api.win() },
        { label: '强制失败', onClick: () => api.lose() },
        { label: '清除本地存储', onClick: () => api.clear() },
      ]);
    }
  }

  showSolution() {
    const spec = this.pigs.map(p => ({ x: p.x, y: p.y, dir: p.dir }));
    const order = solveOrder(spec);
    if (!order) { alert('当前局面无解（正常关卡不应出现）'); this.solutionOrder = null; return; }
    this.solutionOrder = order;
    this.solMap = {};
    order.forEach((pigIdx, step) => { this.solMap[pigIdx] = step + 1; });
    if (this.solLabels) this.solLabels.forEach(t => t.destroy());
    this.solLabels = this.pigs.map((p, idx) =>
      this.add.text(p.x, p.y - PIG_R - 6, this.solMap[idx] ? String(this.solMap[idx]) : '',
        { fontFamily: 'Arial', fontSize: '13px', color: '#ffea00', fontStyle: 'bold' }).setOrigin(0.5).setDepth(95));
  }

  debugSpawn(n, mode) {
    const slots = [];
    ROWS_Y.forEach(y => COLS_X.forEach(x => slots.push({ x, y })));
    const chosen = Phaser.Utils.Array.Shuffle(slots.slice()).slice(0, Math.max(1, Math.min(n | 0, slots.length)));
    const pigs = chosen.map(s => ({ x: s.x, y: s.y, dir: mode === 'right' ? 'right' : Phaser.Utils.Array.GetRandom(DIRS) }));
    this.pigs.forEach(p => { p.sprite.destroy(); p.arrow.destroy(); });
    if (this.solLabels) { this.solLabels.forEach(t => t.destroy()); this.solLabels = null; }
    this.pigs = []; this.saved = 0; this.over = false; this.won = false;
    this.solutionOrder = null; this.solMap = null;
    this.taps = pigs.length + 3;
    pigs.forEach(s => this.pigs.push(this.spawnPig(s)));
    this.refreshHUD();
  }
}

const config = {
  type: Phaser.AUTO, width: WIDTH, height: HEIGHT, parent: 'game',
  backgroundColor: '#aee7ff',
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  scene: [PiggyRun],
};
new Phaser.Game(config);
