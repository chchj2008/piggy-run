/* 猪猪快跑 PiggyRun（带方向版）—— 微信小游戏 IAA 休闲原型
 * 玩法：每只猪有固定朝向（上/下/左/右）。点一下猪，它就朝自己的方向冲出去；
 *       撞到别的猪就停下（贴住对方）；把所有猪都赶出屏幕 = 过关。
 *       步数用尽还没通关 = 失败，可「看广告得额外步数」（IAA 激励视频插入点）。
 * 关卡生成：随机布猪+随机朝向，并用求解器校验「存在可解顺序」，无解则重生成。
 */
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

// 猪是否“当前就能直接冲出屏幕”（前方路径上没有其它未出栏的猪）
function pathClear(pig, all) {
  const d = DIRV[pig.dir];
  let x = pig.x, y = pig.y;
  for (let i = 0; i < 2000; i++) {
    x += d.x * 4; y += d.y * 4;
    if (reachedExit(x, y, pig.dir)) return true;
    for (const q of all) {
      if (q === pig || q.exited) continue;
      if (dist({ x, y }, q) < PIG_R * 2) return false; // 被挡住
    }
  }
  return false;
}
function reachedExit(x, y, dir) {
  if (dir === 'right') return x > WIDTH + PIG_R;
  if (dir === 'left') return x < -PIG_R;
  if (dir === 'down') return y > HEIGHT + PIG_R;
  if (dir === 'up') return y < -PIG_R;
  return false;
}

// 贪心求解器：每步点一只“现在就能出栏”的猪，若能把所有猪清光 => 可解
function canSolve(spec) {
  const all = spec.map(p => ({ x: p.x, y: p.y, dir: p.dir, exited: false }));
  let guard = 0;
  while (all.some(p => !p.exited)) {
    const idx = all.findIndex(p => !p.exited && pathClear(p, all));
    if (idx === -1) return false; // 卡死，无解
    all[idx].exited = true;
    if (++guard > 200) return false;
  }
  return true;
}

// 生成一个可解的关卡（随机布猪 + 随机朝向，校验可解性）
function genLevel(level) {
  const n = 3 + level;
  const slots = [];
  ROWS_Y.forEach(y => COLS_X.forEach(x => slots.push({ x, y })));
  for (let attempt = 0; attempt < 400; attempt++) {
    const chosen = Phaser.Utils.Array.Shuffle(slots.slice()).slice(0, n);
    const pigs = chosen.map(s => ({ x: s.x, y: s.y, dir: Phaser.Utils.Array.GetRandom(DIRS) }));
    if (canSolve(pigs)) return pigs;
  }
  // 兜底：全部朝右（必定可解）
  return slots.slice(0, n).map(s => ({ x: s.x, y: s.y, dir: 'right' }));
}

class PiggyRun extends Phaser.Scene {
  constructor() { super('PiggyRun'); }

  init() { this.level = 1; this.score = 0; }

  create() {
    this.cameras.main.setBackgroundColor('#aee7ff');

    this.add.text(16, 14, '🐷 猪猪快跑', { fontFamily: 'Arial', fontSize: '22px', color: '#1b3a4b', fontStyle: 'bold' });
    this.add.text(16, 42, '点猪让它朝箭头方向冲出去，赶出屏幕即过关', { fontFamily: 'Arial', fontSize: '12px', color: '#3a5a6b' });
    this.levelText = this.add.text(WIDTH - 16, 16, '', { fontFamily: 'Arial', fontSize: '16px', color: '#1b3a4b' }).setOrigin(1, 0);
    this.tapsText  = this.add.text(16, 62, '', { fontFamily: 'Arial', fontSize: '16px', color: '#b3402a', fontStyle: 'bold' });
    this.scoreText = this.add.text(WIDTH - 16, 62, '', { fontFamily: 'Arial', fontSize: '16px', color: '#1b3a4b' }).setOrigin(1, 0);

    // 四边出口提示
    const hint = this.add.graphics();
    hint.lineStyle(3, 0x2ecc71, 0.5);
    hint.strokeRect(4, 84, WIDTH - 8, HEIGHT - 150);

    this.makeButton(16, HEIGHT - 56, 120, 40, '↺ 重来', 0x34495e, () => this.scene.restart());
    this.adBtn = this.makeButton(WIDTH - 156, HEIGHT - 56, 140, 40, '🎁 看广告+3步', 0xe67e22, () => this.watchAd());

    this.input.on('pointerdown', (p) => this.onTap(p.x, p.y));
    this.buildLevel();
  }

  buildLevel() {
    this.pigs = [];
    this.saved = 0;
    this.over = false;
    this.won = false;

    const spec = genLevel(this.level);
    const buffer = Math.max(1, 4 - Math.floor((this.level - 1) / 2));
    this.taps = spec.length + buffer;

    spec.forEach((s) => {
      const sprite = this.add.text(s.x, s.y, '🐷', { fontSize: '34px' }).setOrigin(0.5);
      const d = DIRV[s.dir];
      const arrow = this.add.text(s.x + d.x * (PIG_R + 12), s.y + d.y * (PIG_R + 12),
        GLYPH[s.dir], { fontFamily: 'Arial', fontSize: '18px', color: '#c0392b', fontStyle: 'bold' }).setOrigin(0.5);
      this.pigs.push({ x: s.x, y: s.y, dir: s.dir, sprite, arrow, moving: false, saved: false });
    });

    this.refreshHUD();
  }

  onTap(px, py) {
    if (this.over || this.won || this.taps <= 0) return;
    const pig = this.pigs.find(p => !p.moving && !p.saved &&
      dist({ x: px, y: py }, p) <= PIG_R + 8);
    if (!pig) return;
    pig.moving = true;
    this.taps -= 1;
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

      // 碰撞：撞到其它猪就停下，沿运动轴贴到对方身后
      this.pigs.forEach((q) => {
        if (q === p || q.saved) return;
        if (dist(p, q) < PIG_R * 2) {
          p.moving = false;
          if (v.x !== 0) p.x = q.x - v.x * PIG_R * 2; // 水平运动只改 x
          else p.y = q.y - v.y * PIG_R * 2;            // 垂直运动只改 y
        }
      });

      // 出栏
      if (reachedExit(p.x, p.y, p.dir)) {
        p.saved = true;
        p.sprite.destroy(); p.arrow.destroy();
        this.saved += 1;
        this.score += 10;
      }
    });

    // 同步显示位置
    this.pigs.forEach((p) => {
      if (p.saved) return;
      p.sprite.x = p.x; p.sprite.y = p.y;
      const v = d(p);
      p.arrow.x = p.x + v.x * (PIG_R + 12);
      p.arrow.y = p.y + v.y * (PIG_R + 12);
    });

    this.refreshHUD();
    if (this.saved === this.pigs.length) { this.win(); return; }
    if (this.taps <= 0 && movingCount === 0 && this.saved < this.pigs.length) this.lose();
  }

  refreshHUD() {
    this.levelText.setText('第 ' + this.level + ' 关');
    this.tapsText.setText('剩余步数：' + this.taps);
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

  /* 激励视频：目前 3 秒模拟，上线替换为 wx.createRewardedVideoAd */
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
}

const config = {
  type: Phaser.AUTO, width: WIDTH, height: HEIGHT, parent: 'game',
  backgroundColor: '#aee7ff',
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  scene: [PiggyRun],
};
new Phaser.Game(config);
