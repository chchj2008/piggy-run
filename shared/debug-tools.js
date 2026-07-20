// shared/debug-tools.js —— 可复用的调试工具（悬浮面板 + 画布绘制辅助）
// 由各游戏的调试入口（如 games/piggy-run/debug.html）在加载游戏脚本前引入。
// 暴露 window.DebugTools：
//   panel(title, buttons)  生成左上角悬浮调试面板，buttons=[{label,onClick}]
//   hitbox(g,x,y,r)        在 Phaser.Graphics g 上画碰撞圈
//   grid(g,rows,cols,r)    在 Phaser.Graphics g 上画槽位网格
window.DebugTools = (function () {
  function panel(title, buttons) {
    const el = document.createElement('div');
    el.style.cssText = 'position:fixed;top:8px;left:8px;z-index:9999;background:rgba(18,26,38,.94);border:1px solid #3a4a5a;border-radius:10px;padding:10px;font:12px/1.4 -apple-system,"PingFang SC",Arial,sans-serif;color:#dfeaff;max-width:200px';
    const h = document.createElement('div');
    h.textContent = title;
    h.style.cssText = 'font-weight:700;margin-bottom:6px;color:#7fd1ff';
    el.appendChild(h);
    buttons.forEach((b) => {
      const btn = document.createElement('button');
      btn.textContent = b.label;
      btn.style.cssText = 'display:block;width:100%;margin:3px 0;padding:6px;background:#1f6feb;color:#fff;border:0;border-radius:6px;cursor:pointer;font-size:12px';
      btn.onclick = b.onClick;
      el.appendChild(btn);
    });
    document.body.appendChild(el);
    return el;
  }
  function hitbox(g, x, y, r) { g.lineStyle(1, 0xff5577, 0.9); g.strokeCircle(x, y, r); }
  function grid(g, rows, cols, r, color, alpha) {
    g.lineStyle(1, color == null ? 0x335577 : color, alpha == null ? 0.25 : alpha);
    rows.forEach((y) => cols.forEach((x) => g.strokeCircle(x, y, r)));
  }
  return { panel, hitbox, grid };
})();
