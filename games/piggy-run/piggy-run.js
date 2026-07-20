// games/piggy-run/piggy-run.js
// 猪猪快跑 PiggyRun —— 程序化美术 + 完善玩法（提示/连击/教程/过关失败/存档）
// 纯前端 Phaser 3，无外部素材依赖；调试模式通过 ?debug=1 或 window.__FORCE_DEBUG 触发。
(function () {
  'use strict';

  const WIDTH = 480, HEIGHT = 800;
  const PIG_R = 24;                 // 猪的视觉半径
  const STOP_DIST = PIG_R * 2;      // 中心间距小于等于此值视为相撞
  const ROWS_Y = [150, 220, 290, 360, 430, 500, 570, 640, 710];
  const COLS_X = [55, 129, 203, 277, 351, 425];
  const DIRS = ['up', 'down', 'left', 'right'];
  const DIRV = { up: { x: 0, y: -1 }, down: { x: 0, y: 1 }, left: { x: -1, y: 0 }, right: { x: 1, y: 0 } };
  const DIRANGLE = { right: 0, down: Math.PI / 2, left: Math.PI, up: -Math.PI / 2 };

  // 猪的配色（统一粉嫩系，区分个体但保持同一种可爱猪的感觉）
  const PALETTE = [
    { body: 0xffc2d6, light: 0xffe9f1, dark: 0xf29bb8, ear: 0xff9fc0, snout: 0xff7da6 },
    { body: 0xffd0e0, light: 0xfff0f6, dark: 0xf7a8c4, ear: 0xffb3cf, snout: 0xff8fb6 },
    { body: 0xffb8d2, light: 0xffe2ee, dark: 0xef8fb4, ear: 0xff9bc2, snout: 0xff7aa6 },
    { body: 0xffc9dd, light: 0xffecf4, dark: 0xf2a3c0, ear: 0xffa9c8, snout: 0xff85ad },
    { body: 0xffd9c2, light: 0xfff1e9, dark: 0xf2b59b, ear: 0xffc2a3, snout: 0xff9f7d },
    { body: 0xffc2cc, light: 0xffeef1, dark: 0xf29bab, ear: 0xff9fb5, snout: 0xff7d95 },
  ];

  // ---------- 音效（WebAudio 程序化生成，无需音频文件） ----------
  let actx = null, muted = (localStorage.getItem('piggy_mute') === '1');
  function ensureAudio() {
    if (!actx) { try { actx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { actx = null; } }
    if (actx && actx.state === 'suspended') actx.resume();
  }
  function beep(freq, dur, type, vol) {
    if (muted || !actx) return;
    type = type || 'sine'; vol = vol == null ? 0.12 : vol;
    const o = actx.createOscillator(), g = actx.createGain();
    o.type = type; o.frequency.value = freq;
    o.connect(g); g.connect(actx.destination);
    const t = actx.currentTime;
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.start(t); o.stop(t + dur);
  }

  // ---------- 关卡可解性 ----------
  function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1));[a[i], a[j]] = [a[j], a[i]]; } return a; }
  function reachedExit(x, y, dir) {
    if (dir === 'right') return x > WIDTH + PIG_R;
    if (dir === 'left') return x < -PIG_R;
    if (dir === 'down') return y > HEIGHT + PIG_R;
    if (dir === 'up') return y < -PIG_R;
    return false;
  }
  function pathClear(pig, all) {
    const d = DIRV[pig.dir]; let x = pig.x, y = pig.y;
    for (let i = 0; i < 3000; i++) {
      x += d.x * 4; y += d.y * 4;
      if (reachedExit(x, y, pig.dir)) return true;
      for (const q of all) { if (q === pig || q.exited) continue; if (Math.hypot(x - q.x, y - q.y) < STOP_DIST) return false; }
    }
    return false;
  }
  function canSolve(spec) {
    const all = spec.map(p => ({ x: p.x, y: p.y, dir: p.dir, exited: false }));
    let guard = 0;
    while (all.some(p => !p.exited)) {
      const idx = all.findIndex(p => !p.exited && pathClear(p, all));
      if (idx === -1) return false;
      all[idx].exited = true;
      if (++guard > 500) return false;
    }
    return true;
  }
  function genLevel(level) {
    const n = Math.min(4 + Math.floor(level * 1.3), 24);
    const slots = []; ROWS_Y.forEach(y => COLS_X.forEach(x => slots.push({ x, y })));
    for (let a = 0; a < 500; a++) {
      const chosen = shuffle(slots.slice()).slice(0, n);
      const pigs = chosen.map(s => ({ x: s.x, y: s.y, dir: DIRS[Math.floor(Math.random() * 4)] }));
      if (canSolve(pigs)) return pigs;
    }
    // 兜底：全部朝右（必可解）
    const chosen = shuffle(slots.slice()).slice(0, n);
    return chosen.map(s => ({ x: s.x, y: s.y, dir: 'right' }));
  }
  function computeTaps(level, nPigs) {
    const extra = level <= 2 ? 3 : level <= 5 ? 2 : 1;
    return nPigs + extra;
  }

  // ---------- 猪对象 ----------
  class Pig {
    constructor(scene, x, y, dir, pi) {
      this.scene = scene; this.x = x; this.y = y; this.dir = dir; this.exited = false; this.pi = pi;
      this.body = scene.add.sprite(x, y, 'pig_' + pi).setDepth(10);
      this.arrow = scene.add.sprite(x, y, 'arrow').setDepth(12);
      this.setDir(dir);
    }
    setDir(d) { this.dir = d; this.arrow.setRotation(DIRANGLE[d]); this.positionArrow(); }
    positionArrow() {
      const d = DIRV[this.dir];
      this.arrow.x = this.x + d.x * (PIG_R + 16);
      this.arrow.y = this.y + d.y * (PIG_R + 16);
    }
    moveTo(x, y) { this.x = x; this.y = y; this.body.x = x; this.body.y = y; this.positionArrow(); }
    destroy() { this.body.destroy(); this.arrow.destroy(); }
  }

  // ---------- 主场景 ----------
  class GameScene extends Phaser.Scene {
    constructor() { super('game'); }

    init() {
      this.debug = !!(window.__FORCE_DEBUG || new URLSearchParams(location.search).get('debug'));
      this.state = 'play'; this.animating = false; this.god = false;
      this.level = 1; this.score = 0; this.hints = 3; this.combo = 0; this.lastExit = 0;
      this.pigs = []; this.solLabels = [];
    }

    create() {
      this.buildTextures();
      this.buildBackground();
      this.buildUI();
      this.debugGfx = this.add.graphics().setDepth(40);
      if (this.debug) this.buildDebugPanel();

      this.input.on('pointerdown', () => ensureAudio());

      this.loadLevel(1);
      this.exposeDebug();
      this.showToast('第 1 关 · 点小猪让它朝箭头跑出去', 2200);
    }

    // ---- 程序化贴图 ----
    buildTextures() {
      PALETTE.forEach((pal, i) => {
        const g = this.make.graphics({ x: 0, y: 0, add: false });
        // 地面阴影
        g.fillStyle(0x000000, 0.12); g.fillEllipse(32, 58, 42, 10);
        // 身体（圆胖，占据大部分，像贴纸猪）
        g.fillStyle(pal.body, 1); g.fillCircle(32, 34, 27);
        // 高光
        g.fillStyle(pal.light, 0.75); g.fillCircle(23, 25, 12);
        // 耳朵（两侧小圆）
        g.fillStyle(pal.ear, 1);
        g.fillCircle(14, 15, 9); g.fillCircle(50, 15, 9);
        g.fillStyle(pal.dark, 0.55); g.fillCircle(14, 15, 4.5); g.fillCircle(50, 15, 4.5);
        // 腮红
        g.fillStyle(0xff8fb0, 0.45); g.fillEllipse(18, 41, 11, 7); g.fillEllipse(46, 41, 11, 7);
        // 鼻子（猪鼻，大椭圆）
        g.fillStyle(pal.snout, 1); g.fillEllipse(32, 42, 24, 17);
        g.fillStyle(0x000000, 0.28); g.fillEllipse(25, 42, 4.5, 6.5); g.fillEllipse(39, 42, 4.5, 6.5);
        // 眼睛（豆豆眼）
        g.fillStyle(0x3a2a2e, 1); g.fillCircle(23, 31, 3.4); g.fillCircle(41, 31, 3.4);
        g.fillStyle(0xffffff, 0.95); g.fillCircle(24.2, 29.8, 1.2); g.fillCircle(42.2, 29.8, 1.2);
        g.generateTexture('pig_' + i, 64, 64); g.destroy();
      });
      // 方向箭头（指向右，运行时旋转）
      const a = this.make.graphics({ x: 0, y: 0, add: false });
      a.fillStyle(0xffffff, 1); a.lineStyle(3, 0x2a3340, 1);
      a.fillTriangle(30, 6, 38, 20, 30, 34); a.strokeTriangle(30, 6, 38, 20, 30, 34);
      a.fillRect(8, 16, 22, 8); a.strokeRect(8, 16, 22, 8);
      a.generateTexture('arrow', 44, 40); a.destroy();
      // 粒子点
      const d = this.make.graphics({ x: 0, y: 0, add: false });
      d.fillStyle(0xffffff, 1); d.fillCircle(6, 6, 6);
      d.generateTexture('dot', 12, 12); d.destroy();
    }

    buildBackground() {
      const g = this.add.graphics().setDepth(-10);
      // 天空
      g.fillGradientStyle(0xcdeeff, 0xcdeeff, 0xeaf6ff, 0xeaf6ff, 1); g.fillRect(0, 0, WIDTH, HEIGHT * 0.32);
      // 草地
      g.fillStyle(0x8ed16a, 1); g.fillRect(0, HEIGHT * 0.3, WIDTH, HEIGHT);
      g.fillStyle(0x7cc257, 1); g.fillRect(0, HEIGHT * 0.3, WIDTH, 14);
      // 草地斑点纹理
      g.fillStyle(0x9bd97a, 0.55);
      for (let i = 0; i < 46; i++) { const x = Math.random() * WIDTH, y = HEIGHT * 0.33 + Math.random() * (HEIGHT * 0.65); g.fillCircle(x, y, 2.5 + Math.random() * 4); }
      // 太阳
      g.fillStyle(0xfff2a8, 1); g.fillCircle(WIDTH - 46, 54, 26);
      g.fillStyle(0xffe46b, 1); g.fillCircle(WIDTH - 46, 54, 18);
      // 云
      g.fillStyle(0xffffff, 0.9); g.fillEllipse(100, 70, 84, 32); g.fillEllipse(140, 62, 64, 26);
      g.fillStyle(0xffffff, 0.75); g.fillEllipse(320, 120, 64, 26);
      // 木栅栏（草地顶边）
      g.fillStyle(0xc98f54, 1);
      for (let x = 6; x < WIDTH; x += 44) g.fillRect(x, HEIGHT * 0.3 - 26, 9, 30);
      g.fillStyle(0xb87f48, 1);
      g.fillRect(0, HEIGHT * 0.3 - 22, WIDTH, 5); g.fillRect(0, HEIGHT * 0.3 - 10, WIDTH, 5);
      // 小花点缀
      const flower = (x, y, c) => { g.fillStyle(0xffffff, 1); g.fillCircle(x, y, 3); g.fillCircle(x + 4, y, 3); g.fillCircle(x - 4, y, 3); g.fillCircle(x, y + 4, 3); g.fillCircle(x, y - 4, 3); g.fillStyle(c, 1); g.fillCircle(x, y, 3); };
      flower(40, HEIGHT * 0.5, 0xffd34d); flower(430, HEIGHT * 0.62, 0xff8fb0); flower(235, HEIGHT * 0.8, 0xffd34d);
    }

    buildUI() {
      // 顶部栏
      const bar = this.add.graphics().setDepth(15);
      bar.fillStyle(0x2a3340, 0.82); bar.fillRect(0, 0, WIDTH, 56);
      bar.fillStyle(0x1f6feb, 0.9); bar.fillRect(0, 56, WIDTH, 3);

      const mk = (x, y, t, size, color) => this.add.text(x, y, t, { fontFamily: 'Arial', fontSize: size, color: color, fontStyle: 'bold' }).setOrigin(0, 0.5).setDepth(20);
      // 左：关卡
      this.levelText = mk(16, 28, '第 1 关', '24px', '#ffffff');
      // 中：金币 + 分数
      this.coinText = this.add.text(WIDTH / 2 - 32, 28, '🪙', { fontSize: '22px' }).setOrigin(0.5).setDepth(20);
      this.scoreText = this.add.text(WIDTH / 2 + 2, 28, '0', { fontFamily: 'Arial', fontSize: '22px', color: '#ffe46b', fontStyle: 'bold' }).setOrigin(0, 0.5).setDepth(20);
      // 右：最高
      this.bestText = this.add.text(WIDTH - 14, 28, '最高 0', '17px', '#cfe3ff').setOrigin(1, 0.5).setDepth(20);
      this.coinX = WIDTH / 2 - 32; this.coinY = 28;

      // 底部按钮区
      const btn = (x, label, cb) => {
        const t = this.add.text(x, HEIGHT - 34, label, { fontFamily: 'Arial', fontSize: '18px', color: '#ffffff', backgroundColor: '#1f6feb', padding: { x: 12, y: 8 } }).setOrigin(0.5).setDepth(20).setInteractive({ useHandCursor: true });
        t.on('pointerdown', cb); return t;
      };
      btn(70, '💡 提示', () => this.useHint());
      btn(WIDTH / 2, '🔊 ' + (muted ? '关' : '开'), (o) => this.toggleSound(o));
      btn(WIDTH - 70, '↺ 重开', () => this.scene.restart());
    }

    // ---- 关卡 ----
    loadLevel(level) {
      this.clearPigs();
      this.level = level;
      this.state = 'play'; this.combo = 0;
      const spec = genLevel(level);
      this.pigs = spec.map((s, i) => new Pig(this, s.x, s.y, s.dir, i % PALETTE.length));
      this.taps = this.god ? 99 : computeTaps(level, this.pigs.length);
      this.tutorial = (level === 1);
      this.updateUI();
      this.levelText.setText('第 ' + level + ' 关');
      this.showToast('第 ' + level + ' 关 · 生猪 ' + this.pigs.length + ' 只 · 步数 ' + this.taps, 1600);
    }

    clearPigs() { this.pigs.forEach(p => p.destroy()); this.pigs = []; this.clearSolution(); }

    updateUI() {
      this.scoreText.setText('' + this.score);
      const best = +(localStorage.getItem('piggy_best') || 0);
      this.bestText.setText('最高 ' + Math.max(best, this.score));
    }

    // ---- 交互 ----
    onPigTap(pig) {
      ensureAudio();
      if (this.state !== 'play' || this.animating || pig.exited) return;
      if (this.taps <= 0) { this.openLose(); return; }
      const stop = this.computeStop(pig);
      if (!stop.exited && stop.x === pig.x && stop.y === pig.y) {
        // 完全卡死，不消耗步数，给个提示音
        beep(160, 0.12, 'square', 0.08);
        this.tweens.add({ targets: pig.body, angle: { from: -8, to: 8 }, yoyo: true, duration: 90, repeat: 1, onComplete: () => pig.body.setAngle(0) });
        return;
      }
      if (!this.god) this.taps--;
      this.animating = true;
      beep(520, 0.08, 'triangle', 0.1);
      const dist = Math.hypot(stop.x - pig.x, stop.y - pig.y);
      const proxy = { x: pig.x, y: pig.y };
      this.tweens.add({
        targets: proxy, x: stop.x, y: stop.y, duration: Math.max(120, dist / 0.7),
        onUpdate: () => { pig.moveTo(proxy.x, proxy.y); },
        onComplete: () => {
          this.tweens.killTweensOf(pig.body);
          pig.body.setScale(1); pig.body.setAngle(0);
          if (stop.exited) this.onPigExit(pig);
          else { beep(300, 0.06, 'sine', 0.08); this.cameras.main.shake(70, 0.005); }
          this.animating = false;
          if (this.tutorial) { this.tutorial = false; this.clearTutorial(); }
          this.afterMove();
        }
      });
      // 跑动小动画（停下/出栏时由 onComplete 统一 kill）
      this.tweens.add({ targets: pig.body, scaleX: 1.12, scaleY: 0.9, yoyo: true, repeat: -1, duration: 90 });
    }

    computeStop(pig) {
      const d = DIRV[pig.dir]; let x = pig.x, y = pig.y; const step = 4;
      for (let i = 0; i < 3000; i++) {
        const nx = x + d.x * step, ny = y + d.y * step;
        if (reachedExit(nx, ny, pig.dir)) return { exited: true, x: nx, y: ny };
        let blocked = false;
        for (const q of this.pigs) { if (q === pig || q.exited) continue; if (Math.hypot(nx - q.x, ny - q.y) < STOP_DIST) { blocked = true; break; } }
        if (blocked) return { exited: false, x, y };
        x = nx; y = ny;
      }
      return { exited: false, x, y };
    }

    onPigExit(pig) {
      pig.exited = true;
      // 快乐跳跃出场
      this.tweens.killTweensOf(pig.body);
      this.tweens.add({ targets: pig.body, scale: 1.3, yoyo: true, duration: 120 });
      this.burst(pig.x, pig.y, PALETTE[pig.pi].body, 10);
      beep(700, 0.1, 'sine', 0.12); beep(900, 0.1, 'sine', 0.1);
      const now = Date.now();
      if (now - this.lastExit < 1500) this.combo++; else this.combo = 1;
      this.lastExit = now;
      const gain = 10 + (this.combo - 1) * 5;
      this.score += gain;
      this.flyCoin(pig.x, pig.y);
      if (this.combo >= 2) this.showCombo(this.combo);
      this.time.delayedCall(160, () => pig.destroy());
      this.updateUI();
    }

    flyCoin(x, y) {
      const c = this.add.text(x, y, '🪙', { fontSize: '20px' }).setOrigin(0.5).setDepth(95);
      this.tweens.add({ targets: c, x: this.coinX, y: this.coinY, scale: 0.5, duration: 520, ease: 'Cubic.easeIn', onComplete: () => { c.destroy(); this.bumpCoin(); } });
    }
    bumpCoin() {
      if (this.coinText) this.tweens.add({ targets: this.coinText, scale: 1.3, yoyo: true, duration: 110 });
    }
    showCombo(n) {
      const t = this.add.text(WIDTH / 2, HEIGHT / 2 - 30, '连击 x' + n + '!', { fontFamily: 'Arial', fontSize: '34px', color: '#ffe46b', fontStyle: 'bold', stroke: '#d2455a', strokeThickness: 5 }).setOrigin(0.5).setDepth(90);
      this.tweens.add({ targets: t, scale: { from: 0.6, to: 1.2 }, alpha: 0, duration: 800, ease: 'Back.easeOut', onComplete: () => t.destroy() });
    }

    afterMove() {
      if (this.pigs.every(p => p.exited)) { this.win(); return; }
      const remaining = this.pigs.filter(p => !p.exited);
      const anyMove = remaining.some(p => { const s = this.computeStop(p); return s.exited || s.x !== p.x || s.y !== p.y; });
      if (this.taps <= 0 || !anyMove) this.openLose(!anyMove);
    }

    // ---- 提示 ----
    useHint() {
      ensureAudio();
      if (this.state !== 'play') return;
      const give = () => {
        const sol = this.computeSolution();
        const next = sol.find(p => !p.exited);
        if (!next) return;
        this.tweens.add({ targets: [next.body, next.arrow], scale: 1.25, yoyo: true, repeat: 3, duration: 160 });
        this.showToast('💡 先点高亮的小猪', 1200);
      };
      if (this.hints > 0) { this.hints--; this.showToast('💡 提示 -1（剩 ' + this.hints + '）', 1000); give(); }
      else this.watchAd(() => { this.showToast('💡 广告奖励：提示', 1000); give(); });
    }

    computeSolution() {
      const all = this.pigs.map(p => ({ ref: p, x: p.x, y: p.y, dir: p.dir, exited: false }));
      const order = []; let guard = 0;
      while (all.some(p => !p.exited)) {
        const idx = all.findIndex(p => !p.exited && pathClear(p, all));
        if (idx === -1) break;
        order.push(all[idx].ref); all[idx].exited = true;
        if (++guard > 500) break;
      }
      return order;
    }

    // ---- 过关 / 失败 ----
    win() {
      this.state = 'won';
      this.score += 50;
      const best = +(localStorage.getItem('piggy_best') || 0);
      if (this.score > best) localStorage.setItem('piggy_best', this.score);
      const maxL = +(localStorage.getItem('piggy_max') || 1);
      if (this.level >= maxL) localStorage.setItem('piggy_max', this.level + 1);
      this.updateUI();
      this.burst(WIDTH / 2, HEIGHT / 2, 0xffe46b, 30);
      beep(660, 0.12, 'sine', 0.12); beep(880, 0.16, 'sine', 0.12);
      const ov = this.overlay('🎉 过关！', '本关得分 ' + this.score);
      this.ovBtn(ov, WIDTH / 2, HEIGHT / 2 + 70, '下一关 ▶', () => { ov.destroy(); this.loadLevel(this.level + 1); });
      this.ovBtn(ov, WIDTH / 2, HEIGHT / 2 + 120, '重玩本关', () => { ov.destroy(); this.loadLevel(this.level); });
    }

    openLose(deadlock) {
      if (this.state !== 'play') return;
      this.state = 'lost';
      beep(200, 0.2, 'sawtooth', 0.1);
      const ov = this.overlay('步数用完', deadlock ? '似乎无解了，重开试试' : '看广告 +3 步继续');
      if (!deadlock) this.ovBtn(ov, WIDTH / 2, HEIGHT / 2 + 70, '🎁 看广告 +3 步', () => { ov.destroy(); this.watchAd(() => { this.taps += 3; this.state = 'play'; this.updateUI(); this.showToast('+3 步！', 1000); }); });
      this.ovBtn(ov, WIDTH / 2, HEIGHT / 2 + 120, deadlock ? '重开本关' : '↺ 重开', () => { ov.destroy(); this.loadLevel(this.level); });
    }

    watchAd(reward) {
      const box = this.add.container(0, 0).setDepth(200);
      box.add(this.add.rectangle(WIDTH / 2, HEIGHT / 2, WIDTH, HEIGHT, 0x0b1220, 0.96));
      const t = this.add.text(WIDTH / 2, HEIGHT / 2, '广告播放中… 3', { fontFamily: 'Arial', fontSize: '24px', color: '#fff' }).setOrigin(0.5);
      box.add(t);
      let n = 3;
      const timer = this.time.addEvent({ delay: 1000, repeat: 2, callback: () => { n--; t.setText('广告播放中… ' + n); if (n <= 0) { box.destroy(); reward(); } } });
    }

    overlay(title, sub) {
      const c = this.add.container(0, 0).setDepth(150);
      c.add(this.add.rectangle(WIDTH / 2, HEIGHT / 2, WIDTH, HEIGHT, 0x0b1220, 0.55));
      c.add(this.add.text(WIDTH / 2, HEIGHT / 2 - 40, title, { fontFamily: 'Arial', fontSize: '40px', color: '#fff', fontStyle: 'bold' }).setOrigin(0.5));
      c.add(this.add.text(WIDTH / 2, HEIGHT / 2 + 10, sub, { fontFamily: 'Arial', fontSize: '18px', color: '#cfe3ff' }).setOrigin(0.5));
      return c;
    }
    ovBtn(ov, x, y, label, cb) {
      const t = this.add.text(x, y, label, { fontFamily: 'Arial', fontSize: '18px', color: '#fff', backgroundColor: '#1f6feb', padding: { x: 14, y: 8 } }).setOrigin(0.5).setInteractive({ useHandCursor: true });
      t.on('pointerdown', cb); ov.add(t);
    }

    toggleSound(o) {
      muted = !muted; localStorage.setItem('piggy_mute', muted ? '1' : '0');
      o.target.setText('🔊 ' + (muted ? '关' : '开'));
      if (!muted) { ensureAudio(); beep(600, 0.08, 'sine', 0.1); }
    }

    burst(x, y, color, count) {
      const em = this.add.particles(x, y, 'dot', { speed: { min: 80, max: 240 }, angle: { min: 0, max: 360 }, lifespan: 700, scale: { start: 1, end: 0 }, tint: color, quantity: count, emitting: false }).setDepth(60);
      em.explode(count, x, y);
      this.time.delayedCall(800, () => em.destroy());
    }

    showToast(msg, ms) {
      const t = this.add.text(WIDTH / 2, 70, msg, { fontFamily: 'Arial', fontSize: '16px', color: '#2a3340', backgroundColor: 'rgba(255,255,255,.85)', padding: { x: 10, y: 6 } }).setOrigin(0.5).setDepth(80);
      this.tweens.add({ targets: t, alpha: 0, delay: ms, duration: 400, onComplete: () => t.destroy() });
    }

    clearTutorial() { if (this.tutText) { this.tutText.destroy(); this.tutText = null; } }

    clearSolution() { this.solLabels.forEach(l => l.destroy()); this.solLabels = []; }

    // ---- 调试 ----
    buildDebugPanel() {
      const D = window.DebugTools;
      const mk = (label, fn) => ({ label, onClick: fn });
      D.panel('🐷 调试面板', [
        mk('跳到第 5 关', () => this.loadLevel(5)),
        mk('跳到第 10 关', () => this.loadLevel(10)),
        mk('跳到第 20 关', () => this.loadLevel(20)),
        mk('无限步数: 关', (e) => { this.god = !this.god; if (!this.god) this.taps = computeTaps(this.level, this.pigs.length); else this.taps = 99; this.updateUI(); e.target.textContent = '无限步数: ' + (this.god ? '开' : '关'); }),
        mk('显示解法顺序', () => this.debugShowSolution()),
        mk('随机 8 猪', () => this.debugSpawn(8, false)),
        mk('全朝右 8 猪', () => this.debugSpawn(8, true)),
        mk('强制过关', () => { this.pigs.forEach(p => p.exited = true); this.win(); }),
        mk('强制失败', () => this.openLose(false)),
        mk('清除存档', () => { localStorage.removeItem('piggy_max'); localStorage.removeItem('piggy_best'); localStorage.removeItem('piggy_mute'); this.showToast('已清除存档', 1000); }),
      ]);
    }

    debugSpawn(n, allRight) {
      this.clearPigs(); this.state = 'play';
      const slots = []; ROWS_Y.forEach(y => COLS_X.forEach(x => slots.push({ x, y })));
      const chosen = shuffle(slots.slice()).slice(0, n);
      this.pigs = chosen.map((s, i) => new Pig(this, s.x, s.y, allRight ? 'right' : DIRS[Math.floor(Math.random() * 4)], i % PALETTE.length));
      this.taps = this.god ? 99 : computeTaps(this.level, n);
      this.updateUI();
    }

    debugShowSolution() {
      this.clearSolution();
      const sol = this.computeSolution();
      sol.forEach((p, i) => {
        const t = this.add.text(p.x, p.y - PIG_R - 30, '' + (i + 1), { fontFamily: 'Arial', fontSize: '16px', color: '#fff', backgroundColor: '#e0405a', padding: { x: 5, y: 2 } }).setOrigin(0.5).setDepth(70);
        this.solLabels.push(t);
      });
      this.showToast('已标出解法顺序（红字=先后）', 1600);
    }

    exposeDebug() {
      window.__piggy = {
        jumpTo: (l) => this.loadLevel(l),
        addTaps: (n) => { this.taps += n; this.updateUI(); },
        toggleGod: () => { this.god = !this.god; this.taps = this.god ? 99 : computeTaps(this.level, this.pigs.length); this.updateUI(); },
        showSolution: () => this.debugShowSolution(),
        spawnRandom: (n) => this.debugSpawn(n || 8, false),
        spawnAllRight: (n) => this.debugSpawn(n || 8, true),
        forceWin: () => { this.pigs.forEach(p => p.exited = true); this.win(); },
        forceLose: () => this.openLose(false),
        clearSave: () => { localStorage.removeItem('piggy_max'); localStorage.removeItem('piggy_best'); },
        getState: () => ({ level: this.level, taps: this.taps, pigs: this.pigs.length, score: this.score, state: this.state }),
      };
    }

    update() {
      if (!this.debug) return;
      this.debugGfx.clear();
      // 槽位网格
      this.debugGfx.lineStyle(1, 0x335577, 0.18);
      ROWS_Y.forEach(y => COLS_X.forEach(x => this.debugGfx.strokeCircle(x, y, PIG_R)));
      // 碰撞圈
      this.debugGfx.lineStyle(1, 0xff5577, 0.5);
      this.pigs.forEach(p => { if (!p.exited) this.debugGfx.strokeCircle(p.x, p.y, PIG_R); });
    }
  }

  const config = {
    type: Phaser.AUTO, width: WIDTH, height: HEIGHT, parent: 'game',
    backgroundColor: '#bfe7ff',
    scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
    scene: [GameScene]
  };
  window.addEventListener('load', () => new Phaser.Game(config));
})();
