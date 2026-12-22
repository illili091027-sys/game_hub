/* ---------------- ⚫ 오목 (혼자: 봇 대결 / 같이: 2명 대결 + 나머지는 구경) ----------------
   15×15 판. 가로·세로·대각선으로 같은 돌 5개(이상)를 먼저 이으면 승리. 흑이 먼저 둬요.
   - 혼자: 봇 난이도(쉬움/보통/어려움), 흑·백 고르기, 무르기
   - 같이: roomKey('omok') = 판 상태. 둘 차례인 사람이 직접 한 수를 써요(번갈아 두니까 겹치지 않아요).
           한 수에 45초. 시간이 지나면(또는 나가면) 방장 화면이 대신 한 수 둬 줘요.
           3명 이상이면 이긴 사람은 남고, 다음 사람이 도전해요. */
var OM_N = 15, OM_TURN_S = 45;
var OM = null, OM_POLL = null, OM_HOST = null, OM_TICK = null, OM_BOT_T = null;
var OM_SAVE_KEY = 'gamehub_omok';

function omKey() { return roomKey('omok'); }
function omOnline() { return playMode === 'online' && (roomPlayersList || []).length >= 2; }
function omEmpty() { return new Array(OM_N * OM_N + 1).join('.'); }
function omAt(b, x, y) { return (x < 0 || y < 0 || x >= OM_N || y >= OM_N) ? '#' : b.charAt(y * OM_N + x); }
function omSet(b, i, c) { return b.slice(0, i) + c + b.slice(i + 1); }
/* i 에 c 를 뒀을 때 5개 이상 이어지면 그 줄(시작·끝 칸)을 돌려줘요 */
function omWinLine(b, i, c) {
  var x = i % OM_N, y = Math.floor(i / OM_N), D = [[1, 0], [0, 1], [1, 1], [1, -1]];
  for (var d = 0; d < 4; d++) {
    var dx = D[d][0], dy = D[d][1], a = 0, z = 0;
    while (omAt(b, x + dx * (a + 1), y + dy * (a + 1)) === c) a++;
    while (omAt(b, x - dx * (z + 1), y - dy * (z + 1)) === c) z++;
    if (a + z + 1 >= 5) return [(y - dy * z) * OM_N + (x - dx * z), (y + dy * a) * OM_N + (x + dx * a)];
  }
  return null;
}

/* ---------- 봇 ----------
   빈칸마다 '그 칸을 지나는 5칸짜리 줄'들을 다 살펴봐요.
   상대 돌이 없는 줄에 내 돌이 많을수록 공격 점수, 내 돌이 없는 줄에 상대 돌이 많을수록 막기 점수. */
var OM_ATK = [0, 1, 18, 320, 5200, 1e8], OM_DEF = [0, 1, 14, 260, 4400, 1e7];
function omCellScore(b, i, me, op) {
  var x = i % OM_N, y = Math.floor(i / OM_N), D = [[1, 0], [0, 1], [1, 1], [1, -1]], atk = 0, def = 0, a4 = 0, a3 = 0;
  for (var d = 0; d < 4; d++) {
    var dx = D[d][0], dy = D[d][1], bestA = 0;
    for (var s = -4; s <= 0; s++) {
      var mc = 0, oc = 0, bad = false;
      for (var k = 0; k < 5; k++) {
        var c = omAt(b, x + dx * (s + k), y + dy * (s + k));
        if (c === '#') { bad = true; break; }
        if (c === me) mc++; else if (c === op) oc++;
      }
      if (bad) continue;
      if (!oc) { atk += OM_ATK[mc + 1]; bestA = Math.max(bestA, mc + 1); }
      if (!mc) def += OM_DEF[oc + 1];
    }
    if (bestA >= 4) a4++; else if (bestA === 3) a3++;
  }
  if (a4 >= 2 || (a4 && a3)) atk += 60000;   /* 4-4, 4-3 같은 필승 모양 */
  else if (a3 >= 2) atk += 9000;              /* 3-3 */
  return { atk: atk, def: def };
}
function omCands(b) {
  var out = [], any = false;
  for (var i = 0; i < OM_N * OM_N; i++) {
    if (b.charAt(i) !== '.') { any = true; continue; }
    var x = i % OM_N, y = Math.floor(i / OM_N), near = false;
    for (var dy = -2; dy <= 2 && !near; dy++) for (var dx = -2; dx <= 2; dx++) { var c = omAt(b, x + dx, y + dy); if (c === 'b' || c === 'w') { near = true; break; } }
    if (near) out.push(i);
  }
  if (!any) out.push(7 * OM_N + 7);
  return out;
}
function omRank(b, me, dk) {
  var op = me === 'b' ? 'w' : 'b';
  return omCands(b).map(function (i) { var s = omCellScore(b, i, me, op); return { i: i, v: s.atk + s.def * dk, s: s }; }).sort(function (p, q) { return q.v - p.v; });
}
function omBotMove(b, me, level) {
  var op = me === 'b' ? 'w' : 'b', list = omRank(b, me, level === 'easy' ? 0.7 : 0.95);
  if (!list.length) return -1;
  var i, win = list.filter(function (c) { return omWinLine(omSet(b, c.i, me), c.i, me); })[0];
  if (win) return win.i;                                         /* 이길 수 있으면 바로 */
  if (level === 'easy') {
    var block = list.filter(function (c) { return omWinLine(omSet(b, c.i, op), c.i, op); })[0];
    if (block && Math.random() < 0.75) return block.i;           /* 쉬움은 가끔 못 막아요 */
    var top = list.slice(0, Math.min(6, list.length));
    return top[Math.floor(Math.random() * top.length)].i;
  }
  if (level === 'hard') {
    /* 후보 몇 개를 두어 보고, 상대가 가장 아프게 받아치는 수까지 생각해요 */
    var best = null;
    list.slice(0, 10).forEach(function (c) {
      var nb = omSet(b, c.i, me), rep = omRank(nb, op, 0.95)[0];
      var v = c.v - (rep ? rep.s.atk * 0.85 : 0);
      if (omWinLine(nb, c.i, me)) v = 1e12;
      if (!best || v > best.v) best = { i: c.i, v: v };
    });
    return best.i;
  }
  var tops = list.filter(function (c) { return c.v >= list[0].v * 0.97; });
  return tops[Math.floor(Math.random() * tops.length)].i;
}

/* ---------- 시작 / 끝 ---------- */
function omLoad() { try { return JSON.parse(localStorage.getItem(OM_SAVE_KEY)) || {}; } catch (e) { return {}; } }
function omSaveStore() { try { localStorage.setItem(OM_SAVE_KEY, JSON.stringify(OM.save)); } catch (e) {} }
function stopOmokGame() {
  clearInterval(OM_POLL); OM_POLL = null; clearInterval(OM_HOST); OM_HOST = null; clearInterval(OM_TICK); OM_TICK = null; clearTimeout(OM_BOT_T); OM_BOT_T = null;
}
function startOmokGame() {
  stopOmokGame();
  var save = omLoad(); save.level = save.level || 'normal'; save.color = save.color || 'b'; save.rec = save.rec || {};
  OM = { save: save, online: omOnline(), st: null, hover: -1, busy: false };
  omSetupCanvas();
  if (OM.online) {
    var starter = myPlayerId === roomHostId ? DBget(omKey()).then(function (st) { return omHostNew(st && st.queue ? st : null); }) : Promise.resolve();
    starter.then(function () { omPoll(); OM_POLL = setInterval(omPoll, 400); if (myPlayerId === roomHostId) OM_HOST = setInterval(omHostTick, 1000); });
    OM_TICK = setInterval(omRenderTimer, 250);
  } else omSoloNew();
  omUi();
}
function omSoloNew() {
  clearTimeout(OM_BOT_T);
  OM.st = { board: omEmpty(), turn: 'b', moves: [], win: null, winner: null, solo: true, me: OM.save.color, bot: OM.save.color === 'b' ? 'w' : 'b', level: OM.save.level };
  omUi(); omDraw();
  if (OM.st.bot === 'b') omBotLater();
}
function omPickLevel(l) { if (!OM) return; OM.save.level = l; omSaveStore(); omSoloNew(); }
function omPickColor(c) { if (!OM) return; OM.save.color = c; omSaveStore(); omSoloNew(); }
function omUndo() {
  var st = OM && OM.st; if (!st || !st.solo || OM.thinking) return;
  var n = st.win ? (st.winner === st.me ? 1 : 2) : (st.turn === st.me ? 2 : 1);
  n = Math.min(n, st.moves.length - (st.bot === 'b' ? 1 : 0));
  if (n <= 0) return;
  for (var k = 0; k < n; k++) { var m = st.moves.pop(); st.board = omSet(st.board, m, '.'); }
  st.win = null; st.winner = null; st.turn = st.moves.length % 2 ? 'w' : 'b';
  omUi(); omDraw();
}
function omBotLater() {
  OM.thinking = true; omUi();
  OM_BOT_T = setTimeout(function () {
    var st = OM && OM.st; if (!st || !st.solo || st.win || st.turn !== st.bot) { if (OM) OM.thinking = false; return; }
    var i = omBotMove(st.board, st.bot, st.level);
    OM.thinking = false;
    if (i >= 0) omPlace(st, i);
  }, 380 + Math.random() * 380);
}
/* 돌 놓기 (혼자: 바로 / 같이: 상태에 써요) */
function omPlace(st, i) {
  if (st.win || st.board.charAt(i) !== '.') return false;
  var c = st.turn;
  st.board = omSet(st.board, i, c); st.moves.push(i);
  var line = omWinLine(st.board, i, c);
  if (line) { st.win = line; st.winner = c; }
  else if (st.moves.length >= OM_N * OM_N) { st.win = [-1, -1]; st.winner = 'draw'; }
  st.turn = c === 'b' ? 'w' : 'b';
  omStoneSound();
  if (st.solo) {
    if (st.win) omSoloEnd();
    else if (st.turn === st.bot) omBotLater();
    omUi(); omDraw();
  }
  return true;
}
function omSoloEnd() {
  var st = OM.st, r = OM.save.rec[st.level] || (OM.save.rec[st.level] = { w: 0, l: 0 });
  if (st.winner === st.me) { r.w++; typeof soloCoin === 'function' && soloCoin({ easy: 5, normal: 15, hard: 35 }[st.level] || 5, '오목 봇(' + omLevelName(st.level) + ') 이김!'); typeof celebrateWin === 'function' && celebrateWin('omok:' + Date.now(), ['나'], '오목 · 봇(' + omLevelName(st.level) + ') 이김!'); }
  else if (st.winner !== 'draw') r.l++;
  omSaveStore();
}
function omLevelName(l) { return { easy: '쉬움', normal: '보통', hard: '어려움' }[l] || l; }
var OM_AC = null;
function omStoneSound() {   /* 바둑돌 '딱' 소리 */
  try {
    OM_AC = OM_AC || new (window.AudioContext || window.webkitAudioContext)(); if (OM_AC.state === 'suspended') OM_AC.resume();
    var ac = OM_AC, t = ac.currentTime, o = ac.createOscillator(), g = ac.createGain(), f = ac.createBiquadFilter();
    o.type = 'triangle'; o.frequency.setValueAtTime(1300, t); o.frequency.exponentialRampToValueAtTime(380, t + 0.06);
    f.type = 'bandpass'; f.frequency.value = 1100; f.Q.value = 1.2;
    g.gain.setValueAtTime(0.32, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
    o.connect(f); f.connect(g); g.connect(ac.destination); o.start(t); o.stop(t + 0.1);
  } catch (e) {}
}

/* ---------- 같이하기 ---------- */
function omHostNew(prev) {
  var ids = (roomPlayersList || []).map(function (p) { return p.id; }), names = {};
  (roomPlayersList || []).forEach(function (p) { names[p.id] = p.name; });
  var q = prev && prev.queue ? prev.queue.filter(function (id) { return ids.indexOf(id) >= 0; }) : [];
  ids.forEach(function (id) { if (q.indexOf(id) < 0) q.push(id); });
  if (!prev || !prev.queue) q = shuffleArray(q);
  /* 3명 이상이면 이긴 사람은 남고, 진 사람은 줄 맨 뒤로 */
  if (prev && prev.winnerId && q.length > 2) {
    var loser = prev.winnerId === prev.black ? prev.white : prev.black;
    q = q.filter(function (id) { return id !== loser; }); q.push(loser);
    q = [prev.winnerId].concat(q.filter(function (id) { return id !== prev.winnerId; }));
  }
  var p1 = q[0], p2 = q[1], swap = prev && prev.black === p1 ? true : Math.random() < 0.5;   /* 같은 사람이 계속 남으면 흑백은 번갈아 */
  var st = { gameId: Date.now(), queue: q, names: names, black: swap ? p2 : p1, white: swap ? p1 : p2, board: omEmpty(), turn: 'b', moves: [], win: null, winner: null, winnerId: null,
    turnEnd: Date.now() + OM_TURN_S * 1000, wins: (prev && prev.wins) || {}, done: false, note: '' };
  return DBset(omKey(), st).then(function () { OM.st = st; omUi(); omDraw(); });
}
function omHostNext() { if (myPlayerId === roomHostId && OM && OM.st && OM.st.win) omHostNew(OM.st); }
function omPoll() {
  if (!OM || OM.busy) return;
  DBget(omKey()).then(function (st) {
    if (!OM || !st || !st.board || OM.busy) return;
    var prev = OM.st;
    if (prev && prev.gameId === st.gameId && st.moves.length < prev.moves.length) return;   /* 늦게 온 옛날 응답 */
    OM.st = st;
    if (!prev || prev.board !== st.board || prev.gameId !== st.gameId || !!prev.win !== !!st.win) {
      if (prev && prev.gameId === st.gameId && st.moves.length > prev.moves.length) omStoneSound();
      if (st.win && (!prev || !prev.win || prev.gameId !== st.gameId)) omOnlineEnd(st);
      omUi(); omDraw();
    }
  });
}
function omOnlineEnd(st) {
  if (!st.winnerId) return;
  var nm = st.names[st.winnerId] || '?';
  typeof celebrateWin === 'function' && celebrateWin('omok:' + st.gameId, [nm], '오목 ' + (st.winnerId === st.black ? '⚫ 흑' : '⚪ 백') + ' 승리!');
}
function omMyColor(st) { return st.black === myPlayerId ? 'b' : st.white === myPlayerId ? 'w' : null; }
function omOnlineMove(i, auto) {
  var st = OM.st; if (!st || st.win) return;
  var c = st.turn, pid = c === 'b' ? st.black : st.white;
  if (!auto && pid !== myPlayerId) return;
  if (st.board.charAt(i) !== '.') return;
  OM.busy = true;
  DBget(omKey()).then(function (cur) {
    if (!cur || cur.gameId !== st.gameId || cur.moves.length !== st.moves.length || cur.turn !== c) { OM.busy = false; omPoll(); return; }
    omPlace(cur, i);
    if (cur.win) { cur.winnerId = cur.winner === 'b' ? cur.black : cur.winner === 'w' ? cur.white : null; if (cur.winnerId) cur.wins[cur.winnerId] = (cur.wins[cur.winnerId] || 0) + 1; }
    cur.turnEnd = Date.now() + OM_TURN_S * 1000;
    cur.note = auto ? '⏰ ' + (cur.names[pid] || '?') + '님 시간 초과 → 자동으로 한 수' : '';
    OM.st = cur; omUi(); omDraw();
    if (cur.win) omOnlineEnd(cur);
    return DBset(omKey(), cur).then(function () { OM.busy = false; }, function () { OM.busy = false; });
  }, function () { OM.busy = false; });
}
/* 방장: 시간 초과면 대신 한 수, 둘 중 한 명이 나가면 남은 사람 승 */
function omHostTick() {
  var st = OM && OM.st; if (!st || st.win || OM.busy || myPlayerId !== roomHostId) return;
  if (!document.getElementById('omok').classList.contains('active')) return;
  var here = {}; (roomPlayersList || []).forEach(function (p) { here[p.id] = 1; });
  var gone = !here[st.black] ? st.black : !here[st.white] ? st.white : null;
  if (gone) {
    OM.busy = true;
    st.win = [-1, -1]; st.winnerId = gone === st.black ? st.white : st.black; st.winner = gone === st.black ? 'w' : 'b';
    st.wins[st.winnerId] = (st.wins[st.winnerId] || 0) + 1; st.note = '🚪 ' + (st.names[gone] || '?') + '님이 나가서 게임이 끝났어요';
    DBset(omKey(), st).then(function () { OM.busy = false; omUi(); omDraw(); }, function () { OM.busy = false; });
    return;
  }
  if (Date.now() > st.turnEnd + 800) { var i = omBotMove(st.board, st.turn, 'normal'); if (i >= 0) omOnlineMove(i, true); }
}

/* ---------- 그리기 ---------- */
var OM_PX = 640, OM_PAD = 34;
function omCell() { return (OM_PX - OM_PAD * 2) / (OM_N - 1); }
function omSetupCanvas() {
  var cv = document.getElementById('om-canvas'), dpr = Math.min(2, window.devicePixelRatio || 1);
  cv.width = OM_PX * dpr; cv.height = OM_PX * dpr;
  OM.ctx = cv.getContext('2d'); OM.dpr = dpr;
  if (!cv.dataset.wired) {
    cv.dataset.wired = 1;
    var pos = function (e) {
      var r = cv.getBoundingClientRect(); if (!r.width) return -1; var k = OM_PX / r.width, x = (e.clientX - r.left) * k, y = (e.clientY - r.top) * k, s = omCell();
      var gx = Math.round((x - OM_PAD) / s), gy = Math.round((y - OM_PAD) / s);
      if (gx < 0 || gy < 0 || gx >= OM_N || gy >= OM_N) return -1;
      if (Math.hypot(x - (OM_PAD + gx * s), y - (OM_PAD + gy * s)) > s * 0.48) return -1;
      return gy * OM_N + gx;
    };
    cv.addEventListener('pointermove', function (e) { if (!OM) return; var i = e.pointerType === 'mouse' ? pos(e) : -1; if (i !== OM.hover) { OM.hover = i; omDraw(); } });
    cv.addEventListener('pointerleave', function () { if (OM && OM.hover !== -1) { OM.hover = -1; omDraw(); } });
    cv.addEventListener('click', function (e) { if (OM) omClick(pos(e)); });
  }
}
function omCanMove() {
  var st = OM && OM.st; if (!st || st.win) return false;
  if (st.solo) return st.turn === st.me && !OM.thinking;
  return omMyColor(st) === st.turn && !OM.busy;
}
function omClick(i) {
  if (!(i >= 0 && i < OM_N * OM_N) || !omCanMove() || OM.st.board.charAt(i) !== '.') return;
  if (OM.st.solo) omPlace(OM.st, i); else omOnlineMove(i, false);
}
function omStone(ctx, x, y, r, c, alpha) {
  ctx.save(); ctx.globalAlpha = alpha == null ? 1 : alpha;
  if (alpha == null) { ctx.fillStyle = 'rgba(0,0,0,.28)'; ctx.beginPath(); ctx.ellipse(x + r * 0.12, y + r * 0.2, r * 0.98, r * 0.92, 0, 0, 7); ctx.fill(); }
  var g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r * 1.05);
  if (c === 'b') { g.addColorStop(0, '#6b6f78'); g.addColorStop(0.35, '#2a2d33'); g.addColorStop(1, '#08090b'); }
  else { g.addColorStop(0, '#ffffff'); g.addColorStop(0.6, '#f1efe9'); g.addColorStop(1, '#c9c4b8'); }
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
  ctx.fillStyle = c === 'b' ? 'rgba(255,255,255,.18)' : 'rgba(255,255,255,.9)';
  ctx.beginPath(); ctx.ellipse(x - r * 0.32, y - r * 0.38, r * 0.32, r * 0.18, -0.6, 0, 7); ctx.fill();
  ctx.restore();
}
function omDraw() {
  if (typeof om3Sync === 'function' && om3Sync()) return;   /* 🎲 3D 바둑판 */
  if (!OM || !OM.ctx || !OM.st) return;
  var ctx = OM.ctx, st = OM.st, s = omCell(), P = OM_PAD, i;
  ctx.setTransform(OM.dpr, 0, 0, OM.dpr, 0, 0);
  /* 나무 판 */
  if (!OM.wood) {
    var wc = document.createElement('canvas'); wc.width = OM_PX * OM.dpr; wc.height = OM_PX * OM.dpr;
    var w = wc.getContext('2d'); w.scale(OM.dpr, OM.dpr);
    var g = w.createLinearGradient(0, 0, OM_PX, OM_PX); g.addColorStop(0, '#f1c983'); g.addColorStop(0.5, '#e3b268'); g.addColorStop(1, '#d39d52');
    w.fillStyle = g; w.fillRect(0, 0, OM_PX, OM_PX);
    for (i = 0; i < 90; i++) {   /* 나뭇결 */
      var yy = (i * 37.3) % OM_PX, amp = 3 + (i % 5) * 1.6;
      w.strokeStyle = 'rgba(140,85,30,' + (0.035 + (i % 4) * 0.018) + ')'; w.lineWidth = 1 + (i % 3);
      w.beginPath(); for (var xx = 0; xx <= OM_PX; xx += 16) w.lineTo(xx, yy + Math.sin(xx / (60 + i % 7 * 9) + i) * amp); w.stroke();
    }
    var vg = w.createRadialGradient(OM_PX / 2, OM_PX / 2, OM_PX * 0.3, OM_PX / 2, OM_PX / 2, OM_PX * 0.75);
    vg.addColorStop(0, 'rgba(255,240,200,.12)'); vg.addColorStop(1, 'rgba(90,50,10,.22)'); w.fillStyle = vg; w.fillRect(0, 0, OM_PX, OM_PX);
    w.strokeStyle = 'rgba(60,35,10,.75)'; w.lineWidth = 1.2;
    for (i = 0; i < OM_N; i++) { w.beginPath(); w.moveTo(P, P + i * s); w.lineTo(P + (OM_N - 1) * s, P + i * s); w.moveTo(P + i * s, P); w.lineTo(P + i * s, P + (OM_N - 1) * s); w.stroke(); }
    w.lineWidth = 2.4; w.strokeRect(P, P, (OM_N - 1) * s, (OM_N - 1) * s);
    w.fillStyle = 'rgba(50,28,8,.85)'; [[3, 3], [11, 3], [7, 7], [3, 11], [11, 11]].forEach(function (p) { w.beginPath(); w.arc(P + p[0] * s, P + p[1] * s, 4.2, 0, 7); w.fill(); });
    OM.wood = wc;
  }
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(OM.wood, 0, 0); ctx.restore();
  /* 돌 */
  var r = s * 0.46, last = st.moves.length ? st.moves[st.moves.length - 1] : -1;
  for (i = 0; i < OM_N * OM_N; i++) { var c = st.board.charAt(i); if (c === 'b' || c === 'w') omStone(ctx, P + (i % OM_N) * s, P + Math.floor(i / OM_N) * s, r, c); }
  /* 놓을 자리 미리보기 */
  if (OM.hover >= 0 && omCanMove() && st.board.charAt(OM.hover) === '.') omStone(ctx, P + (OM.hover % OM_N) * s, P + Math.floor(OM.hover / OM_N) * s, r, st.turn, 0.45);
  /* 마지막 수 표시 */
  if (last >= 0) { ctx.fillStyle = '#ff5a3c'; ctx.beginPath(); ctx.arc(P + (last % OM_N) * s, P + Math.floor(last / OM_N) * s, r * 0.24, 0, 7); ctx.fill(); }
  /* 이긴 줄 */
  if (st.win && st.win[0] >= 0) {
    var a = st.win[0], b = st.win[1];
    ctx.save(); ctx.lineCap = 'round'; ctx.strokeStyle = 'rgba(255,80,60,.85)'; ctx.lineWidth = 7; ctx.shadowColor = 'rgba(255,200,80,.9)'; ctx.shadowBlur = 14;
    ctx.beginPath(); ctx.moveTo(P + (a % OM_N) * s, P + Math.floor(a / OM_N) * s); ctx.lineTo(P + (b % OM_N) * s, P + Math.floor(b / OM_N) * s); ctx.stroke(); ctx.restore();
  }
  if (window.PL) PL.finish(ctx, 0.5);
}

/* ---------- 화면 글자 ---------- */
function omUi() {
  if (!OM) return;
  var st = OM.st, $ = function (id) { return document.getElementById(id); };
  $('om-solo').style.display = OM.online ? 'none' : '';
  $('om-online').style.display = OM.online ? '' : 'none';
  if (!st) { $('om-status').textContent = '준비 중…'; return; }
  var stone = function (c) { return '<i class="om-dot ' + c + '"></i>'; }, msg = '';
  if (st.solo) {
    var lv = OM.save.level, rec = OM.save.rec[lv] || { w: 0, l: 0 };
    document.querySelectorAll('#om-levels button').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-l') === lv); });
    document.querySelectorAll('#om-colors button').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-c') === OM.save.color); });
    $('om-rec').textContent = '봇(' + omLevelName(lv) + ') 상대 전적 ' + rec.w + '승 ' + rec.l + '패';
    if (st.win) msg = st.winner === 'draw' ? '🤝 비겼어요!' : st.winner === st.me ? '🎉 내가 이겼어요!' : '🤖 봇이 이겼어요… 다시 도전!';
    else if (OM.thinking) msg = stone(st.bot) + ' 🤖 봇이 생각 중…';
    else msg = stone(st.me) + ' 내 차례! 놓을 곳을 눌러요';
    $('om-players').innerHTML = '<div class="om-pl' + (!st.win && st.turn === st.me ? ' on' : '') + '">' + stone(st.me) + ' 나</div><span class="om-vs">VS</span><div class="om-pl' + (!st.win && st.turn === st.bot ? ' on' : '') + '">' + stone(st.bot) + ' 🤖 봇 · ' + omLevelName(st.level) + '</div>';
  } else {
    var nb = esc(st.names[st.black] || '?'), nw = esc(st.names[st.white] || '?'), my = omMyColor(st), host = myPlayerId === roomHostId;
    if (st.win) msg = st.winnerId ? '🏆 <b>' + esc(st.names[st.winnerId] || '?') + '</b> 승리!' + (st.winnerId === myPlayerId ? ' 🎉' : '') : '🤝 비겼어요!';
    else if (my === st.turn) msg = stone(st.turn) + ' <b>내 차례!</b> 놓을 곳을 눌러요';
    else msg = stone(st.turn) + ' <b>' + (st.turn === 'b' ? nb : nw) + '</b>님 차례' + (my ? '' : ' · 👀 구경 중');
    if (st.note) msg += '<div class="om-note">' + esc(st.note) + '</div>';
    var W = st.wins || {};
    $('om-players').innerHTML = '<div class="om-pl' + (!st.win && st.turn === 'b' ? ' on' : '') + (st.black === myPlayerId ? ' me' : '') + '">' + stone('b') + ' ' + nb + ' <small>' + (W[st.black] || 0) + '승</small></div><span class="om-vs">VS</span>' +
      '<div class="om-pl' + (!st.win && st.turn === 'w' ? ' on' : '') + (st.white === myPlayerId ? ' me' : '') + '">' + stone('w') + ' ' + nw + ' <small>' + (W[st.white] || 0) + '승</small></div>';
    var wait = (st.queue || []).filter(function (id) { return id !== st.black && id !== st.white; });
    $('om-queue').innerHTML = wait.length ? '👀 다음 도전: ' + wait.map(function (id) { return esc(st.names[id] || '?'); }).join(' → ') : '';
    $('om-next').style.display = st.win && host ? '' : 'none';
    $('om-wait').style.display = st.win && !host ? '' : 'none';
  }
  $('om-status').innerHTML = msg;
  $('om-undo').disabled = !st.solo || OM.thinking || !st.moves.length;
  omRenderTimer();
}
function omRenderTimer() {
  var st = OM && OM.st, el = document.getElementById('om-timer');
  if (!el) return;
  if (!st || st.solo || st.win) { el.style.display = 'none'; return; }
  var left = Math.max(0, Math.ceil((st.turnEnd - Date.now()) / 1000));
  el.style.display = ''; el.textContent = '⏱ ' + left + '초'; el.classList.toggle('hurry', left <= 10);
}
