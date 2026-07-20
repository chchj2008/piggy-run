// games/piggy-run/tests/logic.test.js
// 从真实的 piggy-run.js 中抽取"纯逻辑"部分（关卡生成 / 可解性 / 碰撞 / 出栏），
// 在 Node 中自动验证游戏规则的健壮性。运行：node logic.test.js
const fs = require('fs');
const path = require('path');

const src = fs.readFileSync(path.join(__dirname, '..', 'piggy-run.js'), 'utf8');
const start = src.indexOf('const WIDTH = 480');
const end = src.indexOf('class Pig');
if (start < 0 || end < 0) { console.error('无法定位逻辑代码段'); process.exit(1); }
const logicSrc = src.slice(start, end);

// 浏览器全局 stub（被抽取段里"音频初始化"引用了 localStorage，逻辑本身不依赖）
global.localStorage = { getItem: () => null, setItem: () => {}, removeItem: () => {} };
global.window = {};
global.document = {};

// 在隔离作用域内求值，仅导出纯逻辑符号（不触碰 Phaser）
const L = new Function(logicSrc +
  '\nreturn { WIDTH, HEIGHT, PIG_R, STOP_DIST, ROWS_Y, COLS_X, DIRS, DIRV, DIRANGLE, PALETTE, shuffle, reachedExit, pathClear, canSolve, genLevel, computeTaps };')();

let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.error('  ✗ ' + m); } };

console.log('▶ 测试1：第1~30关，每关生成50次，必须都可解且落在网格内');
for (let lvl = 1; lvl <= 30; lvl++) {
  for (let t = 0; t < 50; t++) {
    const spec = L.genLevel(lvl);
    ok(L.canSolve(spec), `第${lvl}关 trial${t} 应可解 (猪数=${spec.length})`);
    for (const p of spec) {
      ok(L.ROWS_Y.includes(p.y) && L.COLS_X.includes(p.x), `猪(${p.x},${p.y})须在网格上`);
      ok(L.DIRS.includes(p.dir), `猪朝向须合法`);
    }
  }
}

console.log('▶ 测试2：关卡猪数应随难度增长');
ok(L.genLevel(30).length > L.genLevel(1).length, '高关卡猪数应更多');
ok(L.genLevel(1).length >= 4, '第1关至少4只');

console.log('▶ 测试3：出栏检测（猪需完全跑出屏幕外：right 需 x>WIDTH+PIG_R，left 需 x<-PIG_R）');
ok(L.reachedExit(L.WIDTH + L.PIG_R + 5, 400, 'right') === true, '右侧充分越界应出栏');
ok(L.reachedExit(-L.PIG_R - 5, 400, 'left') === true, '左侧充分越界应出栏');
ok(L.reachedExit(240, 400, 'right') === false, '屏幕中间不应判出栏');

console.log('▶ 测试4：碰撞/阻挡（两只猪正面对撞，后者应停下不出栏）');
const a = { x: 200, y: 300, dir: 'right' };
const b = { x: 230, y: 300, dir: 'left' };  // 间距30 < STOP_DIST(40)，撞
const dist = Math.hypot(a.x - b.x, a.y - b.y);
ok(dist < L.STOP_DIST, '摆位须确实处于碰撞距离内');
// 用 canSolve 验证：b 朝左被 a 挡、a 朝右被 b 挡 → 两人互相卡死，整局不可解
ok(L.canSolve([a, b]) === false, '面对面互卡的两猪应判定不可解');

console.log('▶ 测试5：单猪无障碍朝右应可解（直接出栏）');
ok(L.canSolve([{ x: 60, y: 400, dir: 'right' }]) === true, '孤立朝右猪应可解');

console.log('▶ 测试6：步数预算必须 >= 猪数（否则理论无法通关）');
for (let lvl = 1; lvl <= 20; lvl++) {
  const n = L.genLevel(lvl).length;
  ok(L.computeTaps(lvl, n) >= n, `第${lvl}关步数(${L.computeTaps(lvl,n)})须 >= 猪数(${n})`);
}

console.log(`\n结果：${pass} 通过 / ${fail} 失败`);
process.exit(fail === 0 ? 0 : 1);
