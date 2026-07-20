/* =========================================================================
 * 合成大数字 · IAA 休闲小游戏原型（Phaser 3）
 * 适配方向1：微信小游戏 IAA（广告变现）休闲品类
 *
 * 玩法：点「投放新块」生成数字块 → 拖动相同数字块合成更大数字 → 得分。
 * 商业化：点「看广告得奖励」模拟激励视频，奖励一个高分块。
 *         >>> 上线微信时把 showAdReward() 内的模拟逻辑替换为
 *             wx.createRewardedVideoAd({ adUnitId }) 的真实回调即可。
 * ========================================================================= */

const CELL = 86;          // 格子边长
const GAP = 10;           // 格子间距
const COLS = 4, ROWS = 4; // 棋盘 4x4
const BOARD_W = COLS * CELL + (COLS - 1) * GAP; // 390
const BOARD_X = (400 - BOARD_W) / 2;            // 5
const BOARD_Y = 210;
const boardW = BOARD_W, boardH = BOARD_W;

// 数字块配色（经典 2048 风格）
const TILE_COLORS = {
  2:    { bg: '#eee4da', fg: '#776e65' },
  4:    { bg: '#ede0c8', fg: '#776e65' },
  8:    { bg: '#f2b179', fg: '#ffffff' },
  16:   { bg: '#f59563', fg: '#ffffff' },
  32:   { bg: '#f67c5f', fg: '#ffffff' },
  64:   { bg: '#f65e3b', fg: '#ffffff' },
  128:  { bg: '#edcf72', fg: '#ffffff' },
  256:  { bg: '#edcc61', fg: '#ffffff' },
  512:  { bg: '#edc850', fg: '#ffffff' },
  1024: { bg: '#edc53f', fg: '#ffffff' },
  2048: { bg: '#edc22e', fg: '#ffffff' },
};
const TILE_DEFAULT = { bg: '#3c3a32', fg: '#ffffff' };

function tileColor(v) {
  return TILE_COLORS[v] || TILE_DEFAULT;
}
function cellX(col) { return BOARD_X + col * (CELL + GAP) + CELL / 2; }
function cellY(row) { return BOARD_Y + row * (CELL + GAP) + CELL / 2; }

class GameScene extends Phaser.Scene {
  constructor() { super('game'); }

  create() {
    this.score = 0;
    this.best = parseInt(localStorage.getItem('mergeBest') || '0', 10);
    this.over = false;
    this.board = [];
    for (let r = 0; r < ROWS; r++) {
      this.board.push(new Array(COLS).fill(null));
    }

    this.drawStaticUI();
    this.drawBoardBg();

    // 初始放两块
    this.spawnTile();
    this.spawnTile();

    this.updateScore();
    this.buildButtons();
    this.buildAdOverlay();
  }

  // ---------- 静态 UI ----------
  drawStaticUI() {
    this.add.text(20, 24, '合成大数字', {
      fontFamily: 'Arial, sans-serif', fontSize: '30px', color: '#776e65', fontStyle: 'bold',
    });
    this.add.text(20, 60, '拖相同数字合成 · 看广告拿高分块', {
      fontFamily: 'Arial, sans-serif', fontSize: '13px', color: '#a89b8d',
    });

    // 分数面板
    const panel = this.add.graphics();
    panel.fillStyle(0xbbada0, 1);
    panel.fillRoundedRect(250, 20, 130, 64, 8);
    this.add.text(315, 30, '分数', { fontFamily: 'Arial', fontSize: '13px', color: '#eee4da' }).setOrigin(0.5, 0);
    this.scoreText = this.add.text(315, 44, '0', { fontFamily: 'Arial', fontSize: '26px', color: '#ffffff', fontStyle: 'bold' }).setOrigin(0.5, 0);
    this.add.text(315, 74, '最高 ' + this.best, { fontFamily: 'Arial', fontSize: '11px', color: '#eee4da' }).setOrigin(0.5, 0.5);
  }

  drawBoardBg() {
    const g = this.add.graphics();
    g.fillStyle(0xbbada0, 1);
    g.fillRoundedRect(BOARD_X - 8, BOARD_Y - 8, BOARD_W + 16, BOARD_H + 16, 12);
    const inner = CELL - 8;
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        g.fillStyle(0xcdc1b4, 1);
        g.fillRoundedRect(cellX(c) - inner / 2, cellY(r) - inner / 2, inner, inner, 8);
      }
    }
  }

  updateScore() {
    this.scoreText.setText(String(this.score));
    if (this.score > this.best) {
      this.best = this.score;
      localStorage.setItem('mergeBest', String(this.best));
    }
  }

  // ---------- 方块 ----------
  spawnTile() {
    const empties = [];
    for (let r = 0; r < ROWS; r++)
      for (let c = 0; c < COLS; c++)
        if (!this.board[r][c]) empties.push([r, c]);
    if (empties.length === 0) return null;
    const [r, c] = empties[Math.floor(Math.random() * empties.length)];
    const value = Math.random() < 0.8 ? 2 : 4;
    return this.createTile(r, c, value);
  }

  createTile(row, col, value) {
    const self = this;
    const color = tileColor(value);
    const size = CELL - 8;
    const g = this.add.graphics();
    g.fillStyle(Phaser.Display.Color.HexStringToColor(color.bg).color, 1);
    g.fillRoundedRect(-size / 2, -size / 2, size, size, 10);
    const fontSize = value >= 1000 ? 22 : (value >= 100 ? 26 : 32);
    const label = this.add.text(0, 0, String(value), {
      fontFamily: 'Arial, sans-serif', fontSize: fontSize + 'px',
      color: color.fg, fontStyle: 'bold',
    }).setOrigin(0.5);

    const tile = this.add.container(cellX(col), cellY(row), [g, label]);
    tile.setSize(CELL, CELL);
    tile.setInteractive(new Phaser.Geom.Rectangle(-CELL / 2, -CELL / 2, CELL, CELL), Phaser.Geom.Rectangle.Contains);
    this.input.setDraggable(tile);

    tile.value = value;
    tile.row = row;
    tile.col = col;
    this.board[row][col] = tile;

    tile.on('dragstart', function () { this.setDepth(20); });
    tile.on('drag', function (pointer, dragX, dragY) { this.x = dragX; this.y = dragY; });
    tile.on('dragend', function () {
      this.setDepth(1);
      const srcRow = this.row, srcCol = this.col;
      const col = Math.round((this.x - BOARD_X - CELL / 2) / (CELL + GAP));
      const row = Math.round((this.y - BOARD_Y - CELL / 2) / (CELL + GAP));
      const inBounds = this.x >= BOARD_X && this.x <= BOARD_X + boardW &&
                       this.y >= BOARD_Y && this.y <= BOARD_Y + boardH &&
                       row >= 0 && row < ROWS && col >= 0 && col < COLS;
      if (!inBounds || (row === srcRow && col === srcCol)) { self.placeTile(this, srcRow, srcCol); return; }

      const t = self.board[row][col];
      const src = self.board[srcRow][srcCol];
      if (!t) {
        self.board[row][col] = src; self.board[srcRow][srcCol] = null; self.placeTile(src, row, col);
      } else if (t.value === src.value) {
        const nv = t.value * 2;
        self.score += nv; self.updateScore();
        self.board[srcRow][srcCol] = null; src.destroy(); t.destroy(); self.board[row][col] = null;
        self.createTile(row, col, nv);
        if (nv === 2048) self.showBanner('🎉 合成 2048！');
        self.checkState();
      } else {
        self.board[row][col] = src; self.board[srcRow][srcCol] = t;
        self.placeTile(src, row, col); self.placeTile(t, srcRow, srcCol);
      }
    });
    return tile;
  }

  placeTile(tile, row, col) {
    tile.row = row; tile.col = col;
    tile.x = cellX(col); tile.y = cellY(row);
  }

  hasMoves() {
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        if (!this.board[r][c]) return true;
        const v = this.board[r][c].value;
        if (c + 1 < COLS && this.board[r][c + 1] && this.board[r][c + 1].value === v) return true;
        if (r + 1 < ROWS && this.board[r + 1][c] && this.board[r + 1][c].value === v) return true;
      }
    }
    return false;
  }

  checkState() {
    if (!this.hasMoves()) this.gameOver();
  }

  gameOver() {
    this.over = true;
    const bg = this.add.graphics().setDepth(50);
    bg.fillStyle(0x000000, 0.6); bg.fillRect(0, 0, 400, 720);
    bg.setInteractive(new Phaser.Geom.Rectangle(0, 0, 400, 720), Phaser.Geom.Rectangle.Contains);
    bg.on('pointerdown', () => this.scene.restart());
    this.add.text(200, 340, '游戏结束', { fontFamily: 'Arial', fontSize: '40px', color: '#fff', fontStyle: 'bold' }).setOrigin(0.5).setDepth(51);
    this.add.text(200, 390, '点击任意处重开', { fontFamily: 'Arial', fontSize: '18px', color: '#eee4da' }).setOrigin(0.5).setDepth(51);
  }

  showBanner(msg) {
    const t = this.add.text(200, 150, msg, { fontFamily: 'Arial', fontSize: '20px', color: '#ffffff', backgroundColor: '#00000088', padding: 8 }).setOrigin(0.5).setDepth(60);
    this.time.delayedCall(1200, () => t.destroy());
  }

  // ---------- 按钮 ----------
  buildButtons() {
    this.makeButton(70, 660, 130, 46, '➕ 投放', 0x8f7a66, () => {
      if (this.over) return;
      if (!this.spawnTile()) this.showBanner('棋盘满了！');
      this.checkState();
    });
    this.makeButton(200, 660, 130, 46, '🎁 看广告', 0xf59563, () => this.showAdReward());
    this.makeButton(330, 660, 50, 46, '↺', 0xbbada0, () => this.scene.restart());
  }

  makeButton(x, y, w, h, label, color, cb) {
    const g = this.add.graphics();
    g.fillStyle(color, 1); g.fillRoundedRect(x - w / 2, y - h / 2, w, h, 10);
    const t = this.add.text(x, y, label, { fontFamily: 'Arial', fontSize: '17px', color: '#fff', fontStyle: 'bold' }).setOrigin(0.5);
    g.setInteractive(new Phaser.Geom.Rectangle(x - w / 2, y - h / 2, w, h), Phaser.Geom.Rectangle.Contains);
    g.on('pointerdown', cb);
    g.on('pointerover', () => g.setAlpha(0.85));
    g.on('pointerout', () => g.setAlpha(1));
    return { g, t };
  }

  // ---------- 激励视频广告（IAA 核心插入点）----------
  buildAdOverlay() {
    this.adOverlay = this.add.container(0, 0).setDepth(80).setVisible(false);
    const dim = this.add.graphics();
    dim.fillStyle(0x000000, 0.78); dim.fillRect(0, 0, 400, 720);
    this.adText = this.add.text(200, 340, '', { fontFamily: 'Arial', fontSize: '22px', color: '#fff', align: 'center' }).setOrigin(0.5);
    this.adOverlay.add([dim, this.adText]);
  }

  showAdReward() {
    if (this.over) return;
    if (this.adOverlay.visible) return;

    // ====== 模拟激励视频（开发期）======
    // 真实上线替换为：
    // const ad = wx.createRewardedVideoAd({ adUnitId: 'adunit-xxxx' });
    // ad.show().catch(() => ad.load().then(() => ad.show()));
    // ad.onRewardExpense(() => { /* 发奖励 */ });
    this.adOverlay.setVisible(true);
    let n = 3;
    const tick = () => {
      this.adText.setText('广告播放中...\n' + n + ' 秒后发放奖励');
      if (n <= 0) {
        this.grantAdReward();
        this.adOverlay.setVisible(false);
        return;
      }
      n--;
      this.time.delayedCall(1000, tick);
    };
    tick();
  }

  grantAdReward() {
    // 奖励：随机空格放一个高分块（16 或 32）
    const empties = [];
    for (let r = 0; r < ROWS; r++)
      for (let c = 0; c < COLS; c++)
        if (!this.board[r][c]) empties.push([r, c]);
    if (empties.length === 0) { this.score += 50; this.updateScore(); this.showBanner('+50 分'); return; }
    const [r, c] = empties[Math.floor(Math.random() * empties.length)];
    const reward = Math.random() < 0.5 ? 16 : 32;
    this.createTile(r, c, reward);
    this.showBanner('🎁 获得 ' + reward + ' 块！');
  }
}

const config = {
  type: Phaser.AUTO,
  width: 400,
  height: 720,
  backgroundColor: '#faf8ef',
  parent: 'game',
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  scene: [GameScene],
};
new Phaser.Game(config);
