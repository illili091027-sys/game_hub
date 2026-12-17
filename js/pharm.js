/* ============================================================
   💊 꼼꼼 약사 — 막대(스크래퍼)로 알약을 밀어서 색깔별 종이 위에 정리하는 물리 퍼즐
   - 알약을 집거나 하나씩 끌기 없음. 오직 막대로 밀기만!
   - 물리: Matter.js (js/matter.min.js)
   ============================================================ */
var PH = null, PH_RAF = null, PH_KEYS = {}, PH_AC = null;
var PH_SUB = 6;                 /* 한 프레임에 물리 6번 (빠르게 밀어도 막대를 뚫고 지나가지 않게) */
var PH_EASE_MS = 60;             /* 막대가 손가락을 따라가는 부드러움 (ms, 클수록 더 미끄러지듯) */
var PH_STEP_MAX = 7.5;          /* 물리 한 번에 막대가 움직일 수 있는 최대 거리 */
var PH_VMAX = 0.6;              /* 알약 최고 속도 (물리 한 번마다) — 작을수록 덜 튕겨요 */
var PH_DAMP = 0.9;              /* 물리 한 번마다 남는 속도 비율 — 작을수록 막대에서 떨어지면 바로 멈춰요 */

var PH_COLORS = [
  { n: '분홍', p: '#e79a9a', paper: '#e8a7a3' },
  { n: '하양', p: '#f3f1ec', paper: '#fbfaf7' },
  { n: '하늘', p: '#9cc3e0', paper: '#c3d8ea' },
  { n: '노랑', p: '#ecd27a', paper: '#ecdba0' },
  { n: '민트', p: '#9dcbb5', paper: '#c4e0d2' },
  { n: '주황', p: '#e8a774', paper: '#eec4a2' }
];
/* 단계: 색 수 · 알약 수 · 모양 · 약병 장애물 · 처음부터 엉뚱한 종이에 놓인 알약 · 무더기 수 */
var PH_STAGES = [
  null,
  { name: '첫 출근', c: 2, n: 50, shape: 'capsule', obs: 0, wrong: 0, piles: 1 },
  { name: '동글동글', c: 3, n: 80, shape: 'round', obs: 0, wrong: 0, piles: 1 },
  { name: '캡슐 정리', c: 3, n: 105, shape: 'capsule', obs: 0, wrong: 4, piles: 1 },
  { name: '타원 정제', c: 4, n: 125, shape: 'oval', obs: 0, wrong: 6, piles: 2 },
  { name: '약병 조심', c: 4, n: 140, shape: 'mix', obs: 1, wrong: 6, piles: 1 },
  { name: '바쁜 오후', c: 5, n: 160, shape: 'round', obs: 2, wrong: 8, piles: 2 },
  { name: '네모 알약', c: 5, n: 175, shape: 'square', obs: 2, wrong: 10, piles: 2 },
  { name: '조제실 대란', c: 5, n: 190, shape: 'capsule', obs: 3, wrong: 12, piles: 3 },
  { name: '여섯 가지 처방', c: 6, n: 205, shape: 'mix', obs: 2, wrong: 14, piles: 2 },
  { name: '약국 마감', c: 6, n: 225, shape: 'mix', obs: 3, wrong: 18, piles: 3 }
];
var PH_MAX = PH_STAGES.length - 1;
var PH_SHAPE_NAME = { capsule: '캡슐약', round: '동그란 알약', oval: '타원형 정제', square: '네모 정제', mix: '여러 모양' };
/* 모양별 크기 (스프라이트 단위, 나중에 PS 배 커짐) */
var PH_DIM = { capsule: [14, 8.2], round: [10.8, 10.8], oval: [14, 8.4], square: [9.5, 9.5] };

function phProg() { try { return JSON.parse(localStorage.getItem('gamehub_pharm') || 'null') || { cleared: 0, best: {} }; } catch (e) { return { cleared: 0, best: {} }; } }
function phProgSave(p) { try { localStorage.setItem('gamehub_pharm', JSON.stringify(p)); } catch (e) {} }
function phSoundOn() { try { return localStorage.getItem('gamehub_pharm_snd') !== '0'; } catch (e) { return true; } }

function stopPharmGame() {
  cancelAnimationFrame(PH_RAF); PH_RAF = null; PH_KEYS = {};
  if (PH && PH.fric) { try { PH.fric.g.gain.value = 0; } catch (e) {} }
  if (PH && PH.engine) { try { Matter.Engine.clear(PH.engine); } catch (e) {} }
  PH = null;
}
function startPharmGame() {
  stopPharmGame();
  document.getElementById('ph-select').style.display = '';
  document.getElementById('ph-game').style.display = 'none';
  phRenderLevels();
}
function phRenderLevels() {
  var g = document.getElementById('ph-lv-grid'); if (!g) return;
  var pr = phProg(), cl = pr.cleared, html = '';
  for (var lv = 1; lv <= PH_MAX; lv++) {
    var c = PH_STAGES[lv], open = lv <= cl + 1, b = pr.best && pr.best[lv];
    html += '<button class="cat-btn diff-btn' + (open ? '' : ' locked') + (lv <= cl ? ' cleared' : '') + '" ' + (open ? 'onclick="phChoose(' + lv + ')"' : 'disabled') + '>' +
      '<span class="diff-lv">' + (open ? lv : '🔒') + '</span><span class="diff-text"><span class="diff-name">' + c.name + (lv <= cl ? ' ✅' : '') + '</span>' +
      '<span class="diff-info">' + c.c + '색 · ' + c.n + '알 · ' + PH_SHAPE_NAME[c.shape] + (c.obs ? ' · 약병' : '') + (b ? ' · 최고 ' + phFmt(b) : '') + '</span></span></button>';
  }
  g.innerHTML = html;
}
function phFmt(s) { s = Math.max(0, Math.round(s)); return Math.floor(s / 60) + ':' + ('0' + (s % 60)).slice(-2); }
function phChoose(lv) {
  document.getElementById('ph-select').style.display = 'none';
  document.getElementById('ph-game').style.display = '';
  phNewStage(lv);
}
function phRestart() { if (PH) phNewStage(PH.lv); }
function phNextStage() { if (PH && PH.lv < PH_MAX) phNewStage(PH.lv + 1); else startPharmGame(); }

/* ---------- 작은 도구들 ---------- */
var phR = Math.random;
function phMix(h, k) { var n = parseInt(h.slice(1), 16); function f(v) { return Math.max(0, Math.min(255, k > 1 ? v + (255 - v) * (k - 1) : v * k)) | 0; } return 'rgb(' + f(n >> 16) + ',' + f(n >> 8 & 255) + ',' + f(n & 255) + ')'; }
function phHexLight(h, k) { var n = parseInt(h.slice(1), 16), r = n >> 16, g = n >> 8 & 255, b = n & 255; function f(v) { v = Math.round(v + (255 - v) * k); return ('0' + v.toString(16)).slice(-2); } return '#' + f(r) + f(g) + f(b); }
function phRR(x, X, y, w, h, r) { x.beginPath(); if (x.roundRect) x.roundRect(X, y, w, h, r); else x.rect(X, y, w, h); }
function phInRect(px, py, z, pad) {
  var dx = px - z.x, dy = py - z.y, c = Math.cos(-z.rot), s = Math.sin(-z.rot);
  var u = dx * c - dy * s, v = dx * s + dy * c; pad = pad || 0;
  return Math.abs(u) < z.w / 2 - pad && Math.abs(v) < z.h / 2 - pad;
}

/* ---------- 알약 그림 (미리 그려두고 돌려서 붙여요) ---------- */
var PH_SPR = {};
function phSprite(shape, col, alt) {
  var key = shape + col.p + (alt || ''); if (PH_SPR[key]) return PH_SPR[key];
  var sc = 5, sz = 30, cv = document.createElement('canvas'); cv.width = cv.height = sz * sc;
  var x = cv.getContext('2d'); x.scale(sc, sc); x.translate(sz / 2, sz / 2);
  var base = col.p, lite = phMix(base, 1.35), dark = phMix(base, .72), i, a, d;
  if (shape === 'capsule') {
    var L = 14, r = 4.1;
    var half = function (x0, x1, c1, c2, c3, grow) {
      x.save(); x.beginPath(); x.arc(-L / 2 + r, 0, r + grow, Math.PI / 2, Math.PI * 1.5); x.arc(L / 2 - r, 0, r + grow, -Math.PI / 2, Math.PI / 2); x.closePath(); x.clip();
      var gr = x.createLinearGradient(0, -r, 0, r); gr.addColorStop(0, c1); gr.addColorStop(.35, c2); gr.addColorStop(.8, c3); gr.addColorStop(1, phMix(c3, 1.15));
      x.fillStyle = gr; x.fillRect(x0, -r - 1, x1 - x0, 2 * r + 2); x.restore();
    };
    var other = alt || (col.n === '하양' ? '#e9e6df' : phHexLight(base, 0.3));   /* 반쪽은 같은 색의 연한 색 → 캡슐 색이 헷갈리지 않게 */
    half(-L / 2 - 1, 0.6, phMix(base, 1.25), base, phMix(base, .7), .25);
    half(0.6, L / 2 + 1, phMix(other, 1.15), other, phMix(other, .74), 0);
    x.strokeStyle = 'rgba(0,0,0,.22)'; x.lineWidth = .45; x.beginPath(); x.moveTo(.6, -r); x.lineTo(.6, r); x.stroke();
    x.strokeStyle = 'rgba(255,255,255,.5)'; x.lineWidth = .35; x.beginPath(); x.moveTo(1.1, -r + .6); x.lineTo(1.1, r - .6); x.stroke();
    var gl = x.createLinearGradient(0, -r, 0, -r * .1); gl.addColorStop(0, 'rgba(255,255,255,0)'); gl.addColorStop(.45, 'rgba(255,255,255,.85)'); gl.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = gl; phRR(x, -L / 2 + 2.2, -r * .78, L - 4.4, r * .5, 1.5); x.fill();
    x.fillStyle = 'rgba(255,255,255,.18)'; phRR(x, -L / 2 + 2, r * .35, L - 4, r * .25, 1); x.fill();
  } else if (shape === 'round') {
    var rr = 5.4;
    var e = x.createRadialGradient(-1.5, -2, rr * .2, 0, 0, rr); e.addColorStop(0, lite); e.addColorStop(.75, base); e.addColorStop(1, dark);
    x.beginPath(); x.arc(0, 0, rr, 0, 7); x.fillStyle = e; x.fill();
    var f = x.createLinearGradient(-rr, -rr, rr, rr); f.addColorStop(0, phMix(base, 1.18)); f.addColorStop(1, phMix(base, .94));
    x.beginPath(); x.arc(0, 0, rr * .78, 0, 7); x.fillStyle = f; x.fill();
    for (i = 0; i < 40; i++) { a = phR() * 6.28; d = phR() * rr * .75; x.fillStyle = 'rgba(0,0,0,' + (phR() * .06) + ')'; x.fillRect(Math.cos(a) * d, Math.sin(a) * d, .35, .35); }
    x.strokeStyle = 'rgba(0,0,0,.25)'; x.lineWidth = .55; x.beginPath(); x.moveTo(-rr * .68, -.2); x.lineTo(rr * .68, -.2); x.stroke();
    x.strokeStyle = 'rgba(255,255,255,.55)'; x.lineWidth = .4; x.beginPath(); x.moveTo(-rr * .66, .35); x.lineTo(rr * .66, .35); x.stroke();
    x.strokeStyle = 'rgba(255,255,255,.45)'; x.lineWidth = .5; x.beginPath(); x.arc(0, 0, rr * .8, Math.PI * 1.05, Math.PI * 1.6); x.stroke();
  } else if (shape === 'oval') {
    var rx = 7, ry = 4.2;
    var e2 = x.createLinearGradient(0, -ry, 0, ry); e2.addColorStop(0, lite); e2.addColorStop(.5, base); e2.addColorStop(1, dark);
    x.beginPath(); x.ellipse(0, 0, rx, ry, 0, 0, 7); x.fillStyle = e2; x.fill();
    var f2 = x.createLinearGradient(0, -ry, 0, ry); f2.addColorStop(0, phMix(base, 1.15)); f2.addColorStop(1, base);
    x.beginPath(); x.ellipse(0, -.2, rx * .82, ry * .72, 0, 0, 7); x.fillStyle = f2; x.fill();
    var gl2 = x.createLinearGradient(0, -ry, 0, 0); gl2.addColorStop(0, 'rgba(255,255,255,0)'); gl2.addColorStop(.5, 'rgba(255,255,255,.6)'); gl2.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = gl2; x.beginPath(); x.ellipse(-.5, -ry * .45, rx * .6, ry * .22, 0, 0, 7); x.fill();
  } else {
    var s = 9.5;
    var e3 = x.createLinearGradient(-s / 2, -s / 2, s / 2, s / 2); e3.addColorStop(0, lite); e3.addColorStop(1, dark);
    phRR(x, -s / 2, -s / 2, s, s, 2.8); x.fillStyle = e3; x.fill();
    var f3 = x.createLinearGradient(-s / 2, -s / 2, s / 2, s / 2); f3.addColorStop(0, phMix(base, 1.15)); f3.addColorStop(1, phMix(base, .95));
    phRR(x, -s / 2 + 1.1, -s / 2 + 1.1, s - 2.2, s - 2.2, 2); x.fillStyle = f3; x.fill();
    for (i = 0; i < 30; i++) { x.fillStyle = 'rgba(0,0,0,' + (phR() * .06) + ')'; x.fillRect((phR() - .5) * s * .8, (phR() - .5) * s * .8, .35, .35); }
  }
  return (PH_SPR[key] = cv);
}
function phShadow(shape) {
  var key = 'sh' + shape; if (PH_SPR[key]) return PH_SPR[key];
  var sc = 4, sz = 34, cv = document.createElement('canvas'); cv.width = cv.height = sz * sc;
  var x = cv.getContext('2d'); x.scale(sc, sc); x.translate(sz / 2, sz / 2);
  function path(k) { x.beginPath(); if (shape === 'capsule') phRR(x, -7 * k, -4.1 * k, 14 * k, 8.2 * k, 4.1 * k); else if (shape === 'round') x.arc(0, 0, 5.4 * k, 0, 7); else if (shape === 'oval') x.ellipse(0, 0, 7 * k, 4.2 * k, 0, 0, 7); else phRR(x, -4.75 * k, -4.75 * k, 9.5 * k, 9.5 * k, 2.8 * k); }
  x.filter = 'blur(1.6px)'; x.fillStyle = 'rgba(50,40,30,.28)'; path(1.05); x.fill();
  x.filter = 'blur(.5px)'; x.fillStyle = 'rgba(30,20,10,.36)'; path(.92); x.fill();
  return (PH_SPR[key] = cv);
}

/* ---------- 판 만들기 ---------- */
function phNewStage(lv) {
  stopPharmGame();
  var M = Matter, cfg = PH_STAGES[lv];
  var wrapEl = document.getElementById('ph-canvas-wrap');
  var port = (document.getElementById('ph-game').clientWidth || window.innerWidth) < 700 || window.innerHeight > window.innerWidth * 1.15;
  var WW = port ? 540 : 1200, WH = port ? 790 : 700, PS = port ? 2.0 : 1.9;
  PH = { lv: lv, cfg: cfg, port: port, W: WW, H: WH, PS: PS, pills: [], zones: [], obs: [], sorted: 0, total: cfg.n,
    t0: 0, time: 0, started: false, done: false, frame: 0, doneColors: {}, flashes: [], hits: [], scrapeAmt: 0, lastTick: 0 };
  var engine = M.Engine.create({ positionIterations: 10, velocityIterations: 8 });
  engine.gravity.y = 0; engine.gravity.x = 0;
  PH.engine = engine;
  var world = engine.world;
  /* 테두리 벽 */
  var T = 200;
  M.Composite.add(world, [
    M.Bodies.rectangle(WW / 2, -T / 2 + 6, WW + T * 2, T, { isStatic: true }),
    M.Bodies.rectangle(WW / 2, WH + T / 2 - 6, WW + T * 2, T, { isStatic: true }),
    M.Bodies.rectangle(-T / 2 + 6, WH / 2, T, WH + T * 2, { isStatic: true }),
    M.Bodies.rectangle(WW + T / 2 - 6, WH / 2, T, WH + T * 2, { isStatic: true })
  ]);
  /* 색깔과 종이 */
  var cols = PH_COLORS.slice(0, cfg.c);
  PH.cols = cols;
  var dimAvg = cfg.shape === 'mix' ? 125 : PH_DIM[cfg.shape][0] * PH_DIM[cfg.shape][1];
  var nTot = port ? Math.round(cfg.n * 0.6) : cfg.n;   /* 세로 화면은 판이 작아서 조금 적게 */
  PH.nTot = nTot;
  var need = (nTot / cfg.c) * dimAvg * PS * PS * 4.8;   /* 종이는 넉넉하게 */
  var m = 22, zw, zh, slots;
  if (!port) {
    zw = Math.min(330, Math.max(240, Math.sqrt(need * 1.4))); zh = Math.min(232, Math.max(170, need / zw));
    if (zh >= 232) zw = Math.min(330, need / zh);
    slots = [[m + zw / 2, m + zh / 2], [m + zw / 2, WH - m - zh / 2], [WW - m - zw / 2, m + zh / 2], [WW - m - zw / 2, WH - m - zh / 2], [WW / 2, m + zh / 2], [WW / 2, WH - m - zh / 2]];
  } else if (cfg.c <= 4) {
    zw = (WW - m * 3) / 2; zh = Math.min(250, Math.max(165, need / zw));
    slots = [[m + zw / 2, m + zh / 2], [WW - m - zw / 2, m + zh / 2], [m + zw / 2, WH - m - zh / 2], [WW - m - zw / 2, WH - m - zh / 2]];
  } else {
    zw = (WW - m * 4) / 3; zh = Math.min(250, Math.max(165, need / zw));
    var c1 = m + zw / 2, c2 = WW / 2, c3 = WW - m - zw / 2;
    slots = [[c1, m + zh / 2], [c3, WH - m - zh / 2], [c3, m + zh / 2], [c1, WH - m - zh / 2], [c2, m + zh / 2], [c2, WH - m - zh / 2]];
  }
  if (cfg.c === 2) slots = [slots[0], slots[3]];
  else if (cfg.c === 3) slots = [slots[0], slots[1], slots[3]];
  /* 단계마다 색 배치를 섞어요 */
  var order = cols.map(function (c, i) { return i; }).sort(function () { return phR() - .5; });
  for (var i = 0; i < cfg.c; i++) {
    var sl = slots[i];
    PH.zones.push({ x: sl[0] + (phR() - .5) * 10, y: sl[1] + (phR() - .5) * 10, w: zw, h: zh, rot: (phR() - .5) * .1, ci: order[i], col: cols[order[i]] });
  }
  /* 약병 장애물 */
  var tries = 0;
  while (PH.obs.length < cfg.obs && tries++ < 300) {
    var ol = 110 + phR() * 30, orr = 21, ox = WW * (.22 + phR() * .56), oy = WH * (.2 + phR() * .6), oa = phR() * Math.PI;
    var okO = PH.zones.every(function (z) { return Math.hypot(z.x - ox, z.y - oy) > Math.max(z.w, z.h) / 2 + ol / 2 + 30; }) &&
      PH.obs.every(function (o) { return Math.hypot(o.x - ox, o.y - oy) > ol + 40; }) && Math.hypot(ox - WW / 2, oy - WH / 2) > 60;
    if (!okO) continue;
    var ob = M.Bodies.rectangle(ox, oy, ol, orr * 2, { isStatic: true, angle: oa, chamfer: { radius: orr * .45 } });
    M.Composite.add(world, ob);
    PH.obs.push({ x: ox, y: oy, l: ol, r: orr, a: oa, body: ob });
  }
  /* 알약 무더기 */
  var centers = [];
  if (cfg.piles === 1) centers = [[WW / 2, WH / 2]];
  else if (cfg.piles === 2) centers = port ? [[WW / 2, WH * .36], [WW / 2, WH * .64]] : [[WW * .38, WH / 2], [WW * .62, WH / 2]];
  else centers = port ? [[WW * .4, WH * .32], [WW * .6, WH * .5], [WW * .4, WH * .68]] : [[WW * .34, WH * .42], [WW * .5, WH * .6], [WW * .66, WH * .42]];
  var spread = Math.sqrt(nTot / cfg.piles) * PS * (cfg.shape === 'round' || cfg.shape === 'square' ? 7.4 : 9);
  var longest = cfg.shape === 'round' || cfg.shape === 'square' ? 11.6 : 14.8;   /* 처음부터 겹쳐 있으면 튀어 나가니까 안 겹치게 */
  var placed = [], minD = PS * longest, made = 0, guard = 0;
  var wrongLeft = cfg.wrong;
  while (made < nTot && guard++ < nTot * 400) {
    var ci = made % cfg.c, px, py;
    if (wrongLeft > 0) {
      /* 엉뚱한 종이 위에 미리 놓인 알약 */
      var zz = PH.zones[Math.floor(phR() * PH.zones.length)];
      if (zz.ci === ci) continue;
      var u = (phR() - .5) * (zz.w - 50), v = (phR() - .5) * (zz.h - 50);
      px = zz.x + u * Math.cos(zz.rot) - v * Math.sin(zz.rot); py = zz.y + u * Math.sin(zz.rot) + v * Math.cos(zz.rot);
    } else {
      var cc = centers[made % centers.length], ang = phR() * 6.28, dd = Math.sqrt(phR()) * spread * (guard > nTot * 50 ? 1.6 : 1);
      px = cc[0] + Math.cos(ang) * dd * 1.2; py = cc[1] + Math.sin(ang) * dd * .85;
      if (PH.zones.some(function (z) { return phInRect(px, py, z, -14); })) continue;
    }
    if (px < 20 || py < 20 || px > WW - 20 || py > WH - 20) continue;
    if (PH.obs.some(function (o) { return phNearObs(o, px, py, 16); })) continue;
    var bad = false;
    for (var k = 0; k < placed.length; k++) { var q = placed[k]; if ((q[0] - px) * (q[0] - px) + (q[1] - py) * (q[1] - py) < minD * minD) { bad = true; break; } }
    if (bad) continue;
    placed.push([px, py]);
    var shape = cfg.shape === 'mix' ? ['capsule', 'round', 'oval', 'square'][Math.floor(phR() * 4)] : cfg.shape;
    phAddPill(px, py, phR() * 6.28, ci, shape);
    made++; if (wrongLeft > 0) wrongLeft--;
  }
  PH.total = PH.pills.length;
  /* 막대 */
  var sl2 = port ? 175 : 250, sw = port ? 17 : 18;
  /* 막대는 알약이 없는 빈 자리에서 시작 */
  var best = null;
  for (var gx = 0.25; gx <= 0.75; gx += 0.05) for (var gy = 0.2; gy <= 0.85; gy += 0.05) {
    var cx2 = WW * gx, cy2 = WH * gy, cost = 0;
    if (PH.zones.some(function (z) { return Math.abs(z.x - cx2) < z.w / 2 + sl2 / 2 && Math.abs(z.y - cy2) < z.h / 2 + 20; })) continue;
    if (PH.obs.some(function (o) { return Math.hypot(o.x - cx2, o.y - cy2) < o.l / 2 + sl2 / 2 + 10; })) continue;
    for (var q2 = 0; q2 < placed.length; q2++) { var pp = placed[q2]; if (Math.abs(pp[0] - cx2) < sl2 / 2 + 22 && Math.abs(pp[1] - cy2) < 30) cost += 10; }
    cost += Math.abs(gx - 0.5) * 20 + Math.abs(gy - 0.8) * 10;
    if (!best || cost < best[2]) best = [cx2, cy2, cost];
  }
  var sx = best ? best[0] : WW / 2, sy = best ? best[1] : WH - 60;
  var sc = M.Bodies.rectangle(sx, sy, sl2, sw, { isStatic: true, isSensor: true, chamfer: { radius: 5 } });   /* 막대 밀기는 phPush 가 직접 해요 (더 부드럽게) */
  M.Composite.add(world, sc);
  PH.sc = { body: sc, L: sl2, T: sw, x: sx, y: sy, a: 0, tx: sx, ty: sy, ta: 0, vx: 0, vy: 0 };
  /* 소리용 충돌 감지 */
  M.Events.on(engine, 'collisionStart', function (ev) {
    if (!PH) return;
    for (var i = 0; i < ev.pairs.length; i++) {
      var p = ev.pairs[i], a = p.bodyA, b = p.bodyB;
      if (!a.phPill && !b.phPill) continue;
      var rv = Math.hypot(a.velocity.x - b.velocity.x, a.velocity.y - b.velocity.y);
      if (a === PH.sc.body || b === PH.sc.body) rv = Math.max(rv, Math.hypot(PH.sc.vx, PH.sc.vy));
      if (rv > 0.9) PH.hits.push(rv);
    }
  });
  M.Events.on(engine, 'collisionActive', function (ev) {
    if (!PH) return;
    for (var i = 0; i < ev.pairs.length; i++) { var p = ev.pairs[i]; if (p.bodyA === PH.sc.body || p.bodyB === PH.sc.body) PH.scrapeAmt++; }
  });
  phSetupCanvas();
  phHud();
  phHideClear();
  var lab = document.getElementById('ph-level-label');
  if (lab) lab.textContent = '처방 ' + lv + '단계 · ' + cfg.name;
  PH_RAF = requestAnimationFrame(phLoop);
}
function phNearObs(o, px, py, pad) {
  var dx = px - o.x, dy = py - o.y, c = Math.cos(-o.a), s = Math.sin(-o.a);
  var u = dx * c - dy * s, v = dx * s + dy * c;
  return Math.abs(u) < o.l / 2 + pad && Math.abs(v) < o.r + pad;
}
function phAddPill(x, y, a, ci, shape) {
  var M = Matter, PS = PH.PS, d = PH_DIM[shape], body;
  var opt = { frictionAir: 0.26, friction: 0.12, frictionStatic: 0.5, restitution: 0, density: 0.003, angle: a, slop: 0.02 };   /* 튕기지 않고 스윽 밀리게 */
  if (shape === 'round') body = M.Bodies.circle(x, y, 5.3 * PS, opt);
  else if (shape === 'capsule') { opt.chamfer = { radius: 4 * PS }; body = M.Bodies.rectangle(x, y, d[0] * PS, d[1] * PS, opt); }
  else if (shape === 'oval') { opt.chamfer = { radius: 3.9 * PS }; body = M.Bodies.rectangle(x, y, d[0] * PS, d[1] * PS, opt); }
  else { opt.chamfer = { radius: 2.6 * PS }; body = M.Bodies.rectangle(x, y, d[0] * PS, d[1] * PS, opt); }
  body.phPill = true;
  M.Composite.add(PH.engine.world, body);
  var col = PH.cols[ci];
  var alt = null;
  PH.pills.push({ body: body, ci: ci, shape: shape, spr: phSprite(shape, col, alt), sh: phShadow(shape), ok: false, okT: 0 });
}

/* ---------- 화면 맞추기 + 배경(책상·종이·약병)은 한 번만 그려두기 ---------- */
function phSetupCanvas() {
  if (!PH) return;
  var cv = document.getElementById('ph-canvas'), wrap = document.getElementById('ph-canvas-wrap');
  var availW = (document.getElementById('ph-game').clientWidth || wrap.clientWidth) || 360;
  var top = wrap.getBoundingClientRect().top;
  var availH = Math.max(320, window.innerHeight - Math.max(0, top) - (PH.port ? 130 : 48));
  var s = Math.min(availW / PH.W, availH / PH.H);
  var cw = Math.floor(PH.W * s), ch = Math.floor(PH.H * s);
  var dpr = Math.min(2, window.devicePixelRatio || 1);
  cv.style.width = cw + 'px'; cv.style.height = ch + 'px';
  cv.width = Math.floor(cw * dpr); cv.height = Math.floor(ch * dpr);
  PH.scale = s; PH.dpr = dpr; PH.k = s * dpr;
  PH.ctx = cv.getContext('2d');
  phDrawBg();
}
function phDrawBg() {
  var W = PH.W, H = PH.H, k = PH.k;
  var bg = document.createElement('canvas'); bg.width = Math.ceil(W * k); bg.height = Math.ceil(H * k);
  var g = bg.getContext('2d'); g.scale(k, k);
  var gr = g.createLinearGradient(0, 0, W, H); gr.addColorStop(0, '#f6f4f0'); gr.addColorStop(1, '#e4e1db'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
  /* 책상 결 */
  try {
    var id = g.getImageData(0, 0, bg.width, bg.height), dt = id.data;
    for (var i = 0; i < dt.length; i += 4) { var n = (Math.random() - .5) * 7; dt[i] += n; dt[i + 1] += n; dt[i + 2] += n; }
    g.putImageData(id, 0, 0);
  } catch (e) {}
  var lt = g.createRadialGradient(W * .3, H * .05, 0, W * .3, H * .05, W * .9); lt.addColorStop(0, 'rgba(255,250,240,.55)'); lt.addColorStop(1, 'rgba(255,250,240,0)'); g.fillStyle = lt; g.fillRect(0, 0, W, H);
  var vg = g.createRadialGradient(W / 2, H / 2, Math.min(W, H) * .35, W / 2, H / 2, Math.max(W, H) * .75); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(40,30,20,.16)'); g.fillStyle = vg; g.fillRect(0, 0, W, H);
  /* 색종이 */
  PH.zones.forEach(function (z) {
    g.save(); g.translate(z.x, z.y); g.rotate(z.rot); var w = z.w, h = z.h;
    g.save(); g.filter = 'blur(3px)'; g.fillStyle = 'rgba(40,30,20,.16)'; g.fillRect(-w / 2 + 1, -h / 2 + 2.5, w, h); g.restore();
    g.save(); g.filter = 'blur(.6px)'; g.fillStyle = 'rgba(40,30,20,.18)'; g.fillRect(-w / 2, -h / 2 + .6, w, h); g.restore();
    g.fillStyle = z.col.paper; g.fillRect(-w / 2, -h / 2, w, h);
    var sh = g.createLinearGradient(-w / 2, -h / 2, w / 2, h / 2); sh.addColorStop(0, 'rgba(255,255,255,.2)'); sh.addColorStop(.6, 'rgba(255,255,255,0)'); sh.addColorStop(1, 'rgba(0,0,0,.05)'); g.fillStyle = sh; g.fillRect(-w / 2, -h / 2, w, h);
    for (var j = 0; j < 900; j++) { g.fillStyle = (Math.random() < .5 ? 'rgba(0,0,0,' : 'rgba(255,255,255,') + (Math.random() * .05) + ')'; g.fillRect(-w / 2 + Math.random() * w, -h / 2 + Math.random() * h, .8, .8); }
    g.restore();
  });
  /* 누워 있는 약병 */
  PH.obs.forEach(function (o) {
    g.save(); g.translate(o.x, o.y); g.rotate(o.a);
    var L = o.l, r = o.r;
    g.save(); g.filter = 'blur(6px)'; g.fillStyle = 'rgba(40,25,10,.3)'; phRR(g, -L / 2 + 3, -r + 7, L, r * 2, r * .4); g.fill(); g.restore();
    var bgr = g.createLinearGradient(0, -r, 0, r); bgr.addColorStop(0, '#c98a3e'); bgr.addColorStop(.25, '#e4a85b'); bgr.addColorStop(.6, '#a8621f'); bgr.addColorStop(1, '#7a4410');
    phRR(g, -L / 2, -r, L * .8, r * 2, r * .35); g.fillStyle = bgr; g.fill();
    g.fillStyle = 'rgba(255,240,215,.5)'; phRR(g, -L / 2 + 6, -r * .7, L * .8 - 12, r * .25, 3); g.fill();
    g.fillStyle = '#f5f2ea'; g.fillRect(-L / 2 + 14, -r + 1, L * .4, r * 2 - 2);
    g.fillStyle = 'rgba(0,0,0,.12)'; for (var q = 0; q < 4; q++) g.fillRect(-L / 2 + 20, -r * .5 + q * 6, L * .25, 1.6);
    var cg = g.createLinearGradient(0, -r, 0, r); cg.addColorStop(0, '#fdfdfb'); cg.addColorStop(.5, '#e6e4df'); cg.addColorStop(1, '#b9b6b0');
    phRR(g, L * .3 - 2, -r - 2, L * .2 + 2, r * 2 + 4, 4); g.fillStyle = cg; g.fill();
    g.strokeStyle = 'rgba(0,0,0,.12)'; g.lineWidth = 1; for (q = 0; q < 6; q++) { g.beginPath(); g.moveTo(L * .3 + 2 + q * 3.6, -r); g.lineTo(L * .3 + 2 + q * 3.6, r); g.stroke(); }
    g.restore();
  });
  PH.bg = bg;
}

/* ---------- 조작 ---------- */
function phWorldDelta(dx, dy) { return [dx / PH.scale, dy / PH.scale]; }
var PH_PTRS = {};
function phInitInput() {
  var cv = document.getElementById('ph-canvas'); if (!cv || cv.phInit) return; cv.phInit = true;
  cv.addEventListener('pointerdown', function (e) {
    if (!PH || PH.done) return; e.preventDefault(); phAudio();
    try { cv.setPointerCapture(e.pointerId); } catch (er) {}
    PH_PTRS[e.pointerId] = { x: e.clientX, y: e.clientY };
    if (!PH.started) { PH.started = true; PH.t0 = performance.now(); }
  });
  cv.addEventListener('pointermove', function (e) {
    if (!PH || PH.done) return; var p = PH_PTRS[e.pointerId]; if (!p) return; e.preventDefault();
    var ids = Object.keys(PH_PTRS);
    if (ids.length >= 2) {
      var a = PH_PTRS[ids[0]], b = PH_PTRS[ids[1]];
      var ang0 = Math.atan2(b.y - a.y, b.x - a.x), mx0 = (a.x + b.x) / 2, my0 = (a.y + b.y) / 2;
      p.x = e.clientX; p.y = e.clientY;
      var ang1 = Math.atan2(b.y - a.y, b.x - a.x), mx1 = (a.x + b.x) / 2, my1 = (a.y + b.y) / 2;
      var da = ang1 - ang0; if (da > Math.PI) da -= Math.PI * 2; if (da < -Math.PI) da += Math.PI * 2;
      PH.sc.ta += da;
      var w2 = phWorldDelta(mx1 - mx0, my1 - my0); PH.sc.tx += w2[0]; PH.sc.ty += w2[1];
    } else {
      var w = phWorldDelta(e.clientX - p.x, e.clientY - p.y);
      PH.sc.tx += w[0]; PH.sc.ty += w[1];
      p.x = e.clientX; p.y = e.clientY;
    }
    phClampTarget();
  });
  function up(e) { delete PH_PTRS[e.pointerId]; }
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up); cv.addEventListener('lostpointercapture', up);
  cv.addEventListener('wheel', function (e) { if (!PH || PH.done) return; e.preventDefault(); PH.sc.ta += (e.deltaY > 0 ? 1 : -1) * 0.13; }, { passive: false });
  document.addEventListener('keydown', function (e) {
    var v = document.getElementById('pharm'); if (!v || !v.classList.contains('active') || !PH) return;
    if (e.target && /INPUT|TEXTAREA/.test(e.target.tagName)) return;
    var k = (e.key || '').toLowerCase();
    if (k === 'q' || k === 'ㅂ' || k === 'e' || k === 'ㄷ') { PH_KEYS[k === 'ㅂ' ? 'q' : k === 'ㄷ' ? 'e' : k] = true; e.preventDefault(); phAudio(); if (!PH.started) { PH.started = true; PH.t0 = performance.now(); } }
    if (k === 'r' || k === 'ㄱ') phRestart();
  });
  document.addEventListener('keyup', function (e) {
    var k = (e.key || '').toLowerCase();
    if (k === 'q' || k === 'ㅂ') PH_KEYS.q = false; if (k === 'e' || k === 'ㄷ') PH_KEYS.e = false;
  });
  window.addEventListener('blur', function () { PH_KEYS = {}; PH_PTRS = {}; });
  /* 휴대폰 회전 버튼 (누르고 있는 동안 계속 돌아요) */
  [['ph-rot-l', 'bl'], ['ph-rot-r', 'br']].forEach(function (b) {
    var el = document.getElementById(b[0]); if (!el) return;
    el.addEventListener('pointerdown', function (e) { e.preventDefault(); PH_KEYS[b[1]] = true; phAudio(); if (PH && !PH.started) { PH.started = true; PH.t0 = performance.now(); } });
    ['pointerup', 'pointerleave', 'pointercancel'].forEach(function (t) { el.addEventListener(t, function () { PH_KEYS[b[1]] = false; }); });
  });
}
function phClampTarget() {
  var s = PH.sc, m = 12;
  s.tx = Math.max(m, Math.min(PH.W - m, s.tx)); s.ty = Math.max(m, Math.min(PH.H - m, s.ty));
}

/* ---------- 소리 (도각도각) ---------- */
function phAudio() {
  if (!phSoundOn()) return null;
  try {
    PH_AC = PH_AC || new (window.AudioContext || window.webkitAudioContext)();
    if (PH_AC.state === 'suspended') PH_AC.resume();
    if (!PH_AC.noise) {
      var len = PH_AC.sampleRate * 1.5, buf = PH_AC.createBuffer(1, len, PH_AC.sampleRate), d = buf.getChannelData(0);
      for (var i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      PH_AC.noise = buf;
    }
    if (PH && !PH.fric) {
      /* 막대가 책상을 쓸 때 사각사각 마찰음 (계속 틀어두고 크기만 바꿔요) */
      var src = PH_AC.createBufferSource(); src.buffer = PH_AC.noise; src.loop = true;
      var lp = PH_AC.createBiquadFilter(); lp.type = 'bandpass'; lp.frequency.value = 1400; lp.Q.value = 0.7;
      var g = PH_AC.createGain(); g.gain.value = 0;
      src.connect(lp); lp.connect(g); g.connect(PH_AC.destination); src.start();
      PH.fric = { src: src, f: lp, g: g };
    }
    return PH_AC;
  } catch (e) { return null; }
}
function phTick(v) {
  var ac = PH_AC; if (!ac || !phSoundOn() || !ac.noise) return;
  var t = ac.currentTime, vol = Math.min(0.32, 0.05 + v * 0.035);
  /* 딱딱한 플라스틱끼리 부딪히는 '도각' : 짧은 노이즈 + 짧은 톡 */
  var s = ac.createBufferSource(); s.buffer = ac.noise;
  var bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 2600 + Math.random() * 2600; bp.Q.value = 5;
  var g = ac.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0008, t + 0.035);
  s.connect(bp); bp.connect(g); g.connect(ac.destination); s.start(t, Math.random() * 1.2, 0.05);
  var o = ac.createOscillator(); o.type = 'triangle'; o.frequency.setValueAtTime(900 + Math.random() * 900, t); o.frequency.exponentialRampToValueAtTime(500, t + 0.03);
  var g2 = ac.createGain(); g2.gain.setValueAtTime(vol * 0.5, t); g2.gain.exponentialRampToValueAtTime(0.0008, t + 0.03);
  o.connect(g2); g2.connect(ac.destination); o.start(t); o.stop(t + 0.04);
}
function phChime(big) {
  var ac = PH_AC; if (!ac || !phSoundOn()) return;
  var t = ac.currentTime, notes = big ? [784, 988, 1175, 1568] : [988, 1319];
  notes.forEach(function (f, i) {
    var o = ac.createOscillator(); o.type = 'sine'; o.frequency.value = f;
    var g = ac.createGain(), st = t + i * (big ? 0.11 : 0.08);
    g.gain.setValueAtTime(0.0001, st); g.gain.exponentialRampToValueAtTime(big ? 0.16 : 0.12, st + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, st + 0.7);
    o.connect(g); g.connect(ac.destination); o.start(st); o.stop(st + 0.75);
  });
}
function phToggleSound() {
  var on = !phSoundOn(); try { localStorage.setItem('gamehub_pharm_snd', on ? '1' : '0'); } catch (e) {}
  if (!on && PH && PH.fric) PH.fric.g.gain.value = 0;
  if (on) phAudio();
  phHud();
}

/* ---------- 매 프레임 ---------- */
function phLoop() {
  if (!PH) return;
  PH_RAF = requestAnimationFrame(phLoop);
  var M = Matter, s = PH.sc, b = s.body;
  /* 회전 입력 */
  var rot = 0;
  if (PH_KEYS.q || PH_KEYS.bl) rot -= 0.055; if (PH_KEYS.e || PH_KEYS.br) rot += 0.055;
  if (rot && !PH.done) s.ta += rot;
  PH.scrapeAmt = 0;
  var moved = 0;
  if (!PH.done) {
    /* 막대는 손가락을 부드럽게 따라가요 (한 프레임 이동량을 물리 6번에 고르게 나눠서 → 끊김 없이) */
    var nowT = performance.now(), dtf = Math.min(50, nowT - (PH.lastT || nowT - 16)); PH.lastT = nowT;
    var ease = 1 - Math.exp(-dtf / PH_EASE_MS);   /* 화면 주사율(60·120·144Hz)과 상관없이 똑같이 부드럽게 */
    var fdx = (s.tx - s.x) * ease, fdy = (s.ty - s.y) * ease, fd = Math.hypot(fdx, fdy), fmax = PH_STEP_MAX * PH_SUB;
    if (fd > fmax) { fdx *= fmax / fd; fdy *= fmax / fd; fd = fmax; }
    if (fd < 0.05) { fdx = 0; fdy = 0; fd = 0; }
    var fda = (s.ta - s.a) * Math.min(1, ease * 1.4); if (fda > 0.12) fda = 0.12; if (fda < -0.12) fda = -0.12;
    for (var i = 0; i < PH_SUB; i++) {
      s.vx = fdx / PH_SUB; s.vy = fdy / PH_SUB; moved += fd / PH_SUB;
      s.x += s.vx; s.y += s.vy; s.a += fda / PH_SUB;
      phPush(s.x - s.vx, s.y - s.vy, s.a - fda / PH_SUB, s.x, s.y, s.a);
      M.Body.setPosition(b, { x: s.x, y: s.y }, true);
      M.Body.setAngle(b, s.a, true);
      M.Engine.update(PH.engine, 1000 / 60 / PH_SUB);
      /* 튕겨 나가지 않게: 물리 한 번 돌 때마다 알약 속도를 꽉 잡아요
         (막대 앞 알약은 속도가 아니라 막대에 밀려서 같이 움직여요) */
      for (var j = 0; j < PH.pills.length; j++) {
        var pb = PH.pills[j].body, v = pb.velocity, sp = Math.hypot(v.x, v.y);
        var k2 = PH_DAMP * (sp > PH_VMAX ? PH_VMAX / sp : 1);
        if (sp > 0.001) M.Body.setVelocity(pb, { x: v.x * k2, y: v.y * k2 });
        var av = pb.angularVelocity * PH_DAMP; if (av > 0.03) av = 0.03; if (av < -0.03) av = -0.03;
        M.Body.setAngularVelocity(pb, av);
      }
    }
    if (!moved) { s.vx = 0; s.vy = 0; }
  }
  /* 소리 */
  if (PH_AC && phSoundOn()) {
    PH.hits.sort(function (a, c) { return c - a; });
    var now = performance.now(), n = Math.min(3, PH.hits.length);
    for (var h = 0; h < n; h++) { if (now - PH.lastTick > 22) { phTick(PH.hits[h]); PH.lastTick = now; } }
    if (PH.fric) {
      var sp2 = Math.hypot(s.vx, s.vy) * PH_SUB;
      var target = PH.done ? 0 : Math.min(0.22, (PH.scrapeAmt / PH_SUB) * sp2 * 0.0035 + (sp2 > 1 ? 0.012 : 0));
      PH.fric.g.gain.setTargetAtTime(target, PH_AC.currentTime, 0.05);
      PH.fric.f.frequency.setTargetAtTime(900 + Math.min(1600, sp2 * 40), PH_AC.currentTime, 0.08);
    }
  }
  PH.hits.length = 0;
  /* 정리 확인 (6프레임마다) */
  PH.frame++;
  if (PH.frame % 6 === 0 && !PH.done) phCheck();
  if (PH.started && !PH.done) PH.time = (performance.now() - PH.t0) / 1000;
  if (PH.frame % 15 === 0) phHud();
  phDraw();
}
/* 막대가 알약을 밀어요: 막대에 겹친 알약을 막대 바깥면으로 딱 붙여서 같이 스윽 움직이게 */
function phPush(ox, oy, oa, nx, ny, na) {
  var M = Matter, L = PH.sc.L / 2, T = PH.sc.T / 2, PS = PH.PS;
  var oc = Math.cos(oa), os = Math.sin(oa), c = Math.cos(na), s = Math.sin(na);
  var hits = 0;
  for (var i = 0; i < PH.pills.length; i++) {
    var p = PH.pills[i], b = p.body, px = b.position.x, py = b.position.y;
    var dx = px - nx, dy = py - ny;
    if (dx * dx + dy * dy > (L + 30) * (L + 30)) continue;
    var u = dx * c + dy * s, v = -dx * s + dy * c;
    /* 알약이 막대 쪽으로 얼마나 두꺼운지 (돌아간 모양까지 계산) */
    var d = PH_DIM[p.shape], hw = d[0] * PS / 2, hh = d[1] * PS / 2, rel = b.angle - na;
    if (p.shape === 'round') { hw = hh = 5.3 * PS; }
    var sup = Math.abs(Math.sin(rel)) * hw + Math.abs(Math.cos(rel)) * hh;
    var supU = Math.abs(Math.cos(rel)) * hw + Math.abs(Math.sin(rel)) * hh;
    if (Math.abs(u) > L + supU * 0.6) continue;
    var lim = T + sup;
    if (Math.abs(v) >= lim) continue;
    /* 막대가 움직이기 전엔 어느 쪽에 있었는지 */
    var odx = px - ox, ody = py - oy, ov = -odx * os + ody * oc;
    var side = ov === 0 ? (v >= 0 ? 1 : -1) : (ov > 0 ? 1 : -1);
    var nv = side * lim;
    var tx = nx + u * c - nv * s, ty = ny + u * s + nv * c;
    var mvx = tx - px, mvy = ty - py;
    M.Body.setPosition(b, { x: tx, y: ty }, false);
    /* 막대가 미는 방향 속도만 넘겨줘요 (튕기지 않게 그대로) */
    var vel = b.velocity, nX = -s * side, nY = c * side, vn = vel.x * nX + vel.y * nY, push = mvx * nX + mvy * nY;
    if (push > vn) M.Body.setVelocity(b, { x: vel.x + (push - vn) * nX, y: vel.y + (push - vn) * nY });
    hits++;
  }
  PH.scrapeAmt += hits;
}
function phCheck() {
  var cnt = 0, per = {}, perOk = {};
  for (var i = 0; i < PH.zones.length; i++) { per[PH.zones[i].ci] = 0; perOk[PH.zones[i].ci] = 0; }
  for (var j = 0; j < PH.pills.length; j++) {
    var p = PH.pills[j], pos = p.body.position, ok = false;
    for (var k = 0; k < PH.zones.length; k++) { var z = PH.zones[k]; if (z.ci === p.ci && phInRect(pos.x, pos.y, z, 2)) { ok = true; break; } }
    if (ok && !p.ok) p.okT = performance.now();
    p.ok = ok; per[p.ci]++; if (ok) { cnt++; perOk[p.ci]++; }
  }
  PH.sorted = cnt;
  /* 한 색을 다 모으면 종이가 반짝 + 띵 */
  PH.zones.forEach(function (z) {
    var full = per[z.ci] > 0 && perOk[z.ci] === per[z.ci];
    if (full && !PH.doneColors[z.ci]) { PH.doneColors[z.ci] = true; PH.flashes.push({ z: z, t: performance.now() }); if (cnt < PH.total) phChime(false); }
    else if (!full && PH.doneColors[z.ci]) PH.doneColors[z.ci] = false;
  });
  if (cnt >= PH.total && PH.started) phWin();
}
function phDraw() {
  var g = PH.ctx, k = PH.k, now = performance.now();
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.drawImage(PH.bg, 0, 0);
  /* 색 하나 끝났을 때 종이 반짝 */
  PH.flashes = PH.flashes.filter(function (f) {
    var t = (now - f.t) / 700; if (t > 1) return false;
    g.setTransform(k, 0, 0, k, 0, 0); g.save(); g.translate(f.z.x, f.z.y); g.rotate(f.z.rot);
    g.fillStyle = 'rgba(255,255,255,' + (0.45 * (1 - t)) + ')'; g.fillRect(-f.z.w / 2, -f.z.h / 2, f.z.w, f.z.h); g.restore();
    return true;
  });
  var PS = PH.PS, i, p, pos, a, c, s;
  /* 그림자 먼저 */
  for (i = 0; i < PH.pills.length; i++) {
    p = PH.pills[i]; pos = p.body.position; a = p.body.angle; c = Math.cos(a) * PS * k; s = Math.sin(a) * PS * k;
    g.setTransform(c, s, -s, c, (pos.x + 1.1 * PS) * k, (pos.y + 1.9 * PS) * k);
    g.drawImage(p.sh, -17, -17, 34, 34);
  }
  for (i = 0; i < PH.pills.length; i++) {
    p = PH.pills[i]; pos = p.body.position; a = p.body.angle; c = Math.cos(a) * PS * k; s = Math.sin(a) * PS * k;
    g.setTransform(c, s, -s, c, pos.x * k, pos.y * k);
    g.drawImage(p.spr, -15, -15, 30, 30);
    if (p.ok && now - p.okT < 380) {   /* 제자리 들어간 순간 살짝 빛남 */
      var t = (now - p.okT) / 380; g.globalAlpha = 0.5 * (1 - t);
      g.beginPath(); g.arc(0, 0, 7 + t * 4, 0, 7); g.strokeStyle = '#fff'; g.lineWidth = 1.2; g.stroke(); g.globalAlpha = 1;
    }
  }
  phDrawScraper(g, k);
}
function phDrawScraper(g, k) {
  var s = PH.sc, L = s.L, T = s.T;
  /* 바닥 그림자는 빛 방향(오른쪽 아래)으로 */
  g.setTransform(k, 0, 0, k, 0, 0);
  g.save(); g.translate(s.x + 3, s.y + 8); g.rotate(s.a);
  g.filter = 'blur(6px)'; g.fillStyle = 'rgba(40,30,20,.28)'; phRR(g, -L / 2, -T / 2, L, T, 4); g.fill(); g.restore();
  g.save(); g.translate(s.x, s.y); g.rotate(s.a);
  g.save(); g.filter = 'blur(1.2px)'; g.fillStyle = 'rgba(30,20,10,.32)'; phRR(g, -L / 2 + 1, -T / 2 + 2.5, L, T, 4); g.fill(); g.restore();
  /* 옆면 두께 */
  phRR(g, -L / 2, -T / 2 + 2.6, L, T, 4); var ed = g.createLinearGradient(0, 0, 0, T); ed.addColorStop(0, '#8ea29e'); ed.addColorStop(1, '#6f827e'); g.fillStyle = ed; g.fill();
  /* 윗면 (무광 파스텔 플라스틱) */
  phRR(g, -L / 2, -T / 2, L, T, 4);
  var tf = g.createLinearGradient(0, -T / 2, 0, T / 2); tf.addColorStop(0, '#d7e3e0'); tf.addColorStop(.18, '#c2d4d0'); tf.addColorStop(.7, '#adc2bd'); tf.addColorStop(1, '#9fb5b0'); g.fillStyle = tf; g.fill();
  var hl = g.createLinearGradient(-L / 2, 0, L / 2, 0); hl.addColorStop(0, 'rgba(255,255,255,.05)'); hl.addColorStop(.35, 'rgba(255,255,255,.35)'); hl.addColorStop(.6, 'rgba(255,255,255,.08)'); hl.addColorStop(1, 'rgba(255,255,255,.02)');
  g.fillStyle = hl; phRR(g, -L / 2 + 3, -T / 2 + 1.2, L - 6, 2.2, 1); g.fill();
  g.strokeStyle = 'rgba(50,70,66,.25)'; g.lineWidth = .8; phRR(g, -L / 2, -T / 2, L, T, 4); g.stroke();
  for (var i = -3; i <= 3; i++) { g.beginPath(); g.arc(i * 6, 0, 1.3, 0, 7); g.fillStyle = 'rgba(60,80,76,.25)'; g.fill(); g.beginPath(); g.arc(i * 6 + .4, .5, 1.1, 0, 7); g.fillStyle = 'rgba(255,255,255,.25)'; g.fill(); }
  g.restore();
}

/* ---------- 화면 글자 ---------- */
function phHud() {
  if (!PH) return;
  var c = document.getElementById('ph-count'); if (c) c.innerHTML = '<b>' + PH.sorted + '</b> / ' + PH.total;
  var f = document.getElementById('ph-progress-fill'); if (f) f.style.width = (PH.total ? PH.sorted / PH.total * 100 : 0) + '%';
  var t = document.getElementById('ph-time'); if (t) t.textContent = '⏱ ' + phFmt(PH.time);
  var sb = document.getElementById('ph-snd'); if (sb) sb.textContent = phSoundOn() ? '🔊' : '🔇';
}
function phHideClear() { var o = document.getElementById('ph-clear'); if (o) o.style.display = 'none'; }
function phWin() {
  if (PH.done) return; PH.done = true; PH_PTRS = {}; PH_KEYS = {};
  phHud(); phChime(true);
  var pr = phProg(), first = PH.lv > pr.cleared;
  if (first) pr.cleared = PH.lv;
  pr.best = pr.best || {};
  var isBest = !pr.best[PH.lv] || PH.time < pr.best[PH.lv];
  if (isBest) pr.best[PH.lv] = Math.round(PH.time);
  phProgSave(pr);
  var coin = 0;
  if (typeof soloCoin === 'function') coin = soloCoin(PH.lv * 4 + 4, PH.lv + '단계 첫 처방 완료!', 'ph_lv_' + PH.lv) || soloCoin(2, '꼼꼼 약사');
  var o = document.getElementById('ph-clear');
  if (o) {
    o.innerHTML = '<div class="ph-clear-card"><div class="ph-clear-big">💊 처방 완료!</div>' +
      '<div class="ph-clear-sub">' + PH.lv + '단계 · ' + PH.cfg.name + '</div>' +
      '<div class="ph-clear-time">⏱ ' + phFmt(PH.time) + (isBest ? ' <span>최고 기록!</span>' : '') + '</div>' +
      '<div class="ph-clear-btns"><button class="btn btn-ghost" onclick="phRestart()">↺ 다시</button>' +
      (PH.lv < PH_MAX ? '<button class="btn btn-primary" onclick="phNextStage()">다음 단계 →</button>' : '<button class="btn btn-primary" onclick="startPharmGame()">👑 모두 깼어요!</button>') +
      '</div></div>';
    o.style.display = 'flex';
  }
}

window.addEventListener('resize', function () {
  var v = document.getElementById('pharm');
  if (PH && v && v.classList.contains('active')) phSetupCanvas();
});
document.addEventListener('DOMContentLoaded', phInitInput);
if (document.readyState !== 'loading') setTimeout(phInitInput, 0);
