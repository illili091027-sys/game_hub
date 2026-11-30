/* ---------------- 🀄 루미큐브 (온라인 2~4명) ----------------
   1~13 숫자 타일 4색 × 2벌 + 조커 2개 = 106개. 14개씩 받고 시작해요.
   - 세트: 같은 색 연속 숫자 3개 이상(줄) / 같은 숫자 다른 색 3~4개(묶음). 조커는 아무 타일이나 대신해요.
   - 처음 내려놓을 때(등록)는 내 타일만으로 만든 세트의 숫자 합이 30 이상이어야 해요.
   - 등록한 뒤에는 바닥 세트를 떼고 붙이고 바꿔도 돼요. 단, 차례가 끝날 때 바닥 세트가 모두 올바라야 해요.
   - 낼 게 없으면 한 장 뽑고 차례 끝. 타일을 다 내려놓으면 승리! (남은 숫자 합 = 벌점, 조커는 30)
   방 공용 상태 roomKey('rummi'): 방장만 씀 / 내 메시지 roomKey('rm_'+내id): 나만 씀 */
var RM_MIN = 2, RM_MAX = 4, RM_TURN_S = 90, RM_JOKER_PEN = 30;
var RM_COLS = [{ n: '빨강', c: '#e53935' }, { n: '파랑', c: '#1e88e5' }, { n: '주황', c: '#fb8c00' }, { n: '검정', c: '#263238' }];
var RM_POLL = null, RM_HOST = null, RM_TICK = null, RM_STATE = null, RM_HOST_BUSY = false;
var RM_MY = { gameId: null, msgs: [], s: 0 };
var RM_W = null;   /* 내 차례 작업판 { turnKey, table:[[id..]], rack:[id..], fromRack:{id:1}, sel:{id, from} } */

function rmKey() { return roomKey('rummi'); }
function rmMyKey() { return roomKey('rm_' + myPlayerId); }
function rmIsHost() { return myPlayerId === roomHostId; }
/* 타일 id: 0~103 = (벌 2) × 색 4 × 숫자 13, 104·105 = 조커 */
function rmJ(id) { return id >= 104; }
function rmCol(id) { return Math.floor((id % 52) / 13); }
function rmNum(id) { return id % 13 + 1; }
function rmPen(rack) { return rack.reduce(function (s, id) { return s + (rmJ(id) ? RM_JOKER_PEN : rmNum(id)); }, 0); }

/* 세트 검사: 올바르면 { ok, kind, vals(각 타일이 나타내는 숫자), sum } */
function rmCheck(set) {
  if (!set || set.length < 3) return { ok: false };
  var nj = set.filter(function (id) { return !rmJ(id); }), jk = set.length - nj.length;
  if (!nj.length) return { ok: set.length <= 13, kind: 'run', sum: 0 };
  /* 묶음: 같은 숫자, 색은 모두 달라요 (최대 4개) */
  var n0 = rmNum(nj[0]);
  if (set.length <= 4 && nj.every(function (id) { return rmNum(id) === n0; })) {
    var cs = {}, dup = false; nj.forEach(function (id) { if (cs[rmCol(id)]) dup = true; cs[rmCol(id)] = 1; });
    if (!dup) return { ok: true, kind: 'group', sum: n0 * set.length };
  }
  /* 줄: 같은 색, 숫자가 이어져요 (조커가 빈칸을 메워요) */
  var c0 = rmCol(nj[0]);
  if (!nj.every(function (id) { return rmCol(id) === c0; })) return { ok: false };
  var ns = nj.map(rmNum).sort(function (a, b) { return a - b; });
  for (var i = 1; i < ns.length; i++) if (ns[i] === ns[i - 1]) return { ok: false };
  var gaps = ns[ns.length - 1] - ns[0] + 1 - ns.length;
  if (gaps > jk) return { ok: false };
  var extra = jk - gaps, lo = ns[0], hi = ns[ns.length - 1];
  /* 남는 조커는 위쪽부터, 13을 넘으면 아래쪽에 붙여요 */
  while (extra > 0 && hi < 13) { hi++; extra--; }
  while (extra > 0 && lo > 1) { lo--; extra--; }
  if (extra > 0) return { ok: false };
  var sum = 0; for (var v = lo; v <= hi; v++) sum += v;
  return { ok: true, kind: 'run', sum: sum, lo: lo, hi: hi };
}
/* 보기 좋게 정렬: 줄은 숫자 순서(조커는 빈자리에), 묶음은 색 순서 */
function rmSort(set) {
  var r = rmCheck(set), nj = set.filter(function (id) { return !rmJ(id); }), jk = set.filter(rmJ);
  if (r.ok && r.kind === 'run' && nj.length) {
    var by = {}, out = []; nj.forEach(function (id) { by[rmNum(id)] = id; });
    for (var v = r.lo; v <= r.hi; v++) out.push(by[v] != null ? by[v] : jk.shift());
    return out;
  }
  if (r.ok && r.kind === 'group') return nj.sort(function (a, b) { return rmCol(a) - rmCol(b); }).concat(jk);
  return set.slice();
}
function rmRackSort(rack, mode) {
  return rack.slice().sort(function (a, b) {
    if (rmJ(a) !== rmJ(b)) return rmJ(a) ? 1 : -1;
    if (rmJ(a)) return a - b;
    return mode === 'num' ? (rmNum(a) - rmNum(b) || rmCol(a) - rmCol(b)) : (rmCol(a) - rmCol(b) || rmNum(a) - rmNum(b));
  });
}

function stopRummiGame() { clearInterval(RM_POLL); RM_POLL = null; clearInterval(RM_HOST); RM_HOST = null; clearInterval(RM_TICK); RM_TICK = null; }
function startRummiGame() {
  stopRummiGame();
  RM_STATE = null; RM_MY = { gameId: null, msgs: [], s: 0 }; RM_W = null;
  var n = (roomPlayersList || []).length, err = document.getElementById('rm-error');
  if (n < RM_MIN || n > RM_MAX) {
    err.style.display = ''; err.textContent = '루미큐브는 ' + RM_MIN + '~' + RM_MAX + '명이 필요해요. 지금 ' + n + '명이에요.';
    document.getElementById('rm-main').style.display = 'none'; return;
  }
  err.style.display = 'none'; document.getElementById('rm-main').style.display = '';
  var starter = rmIsHost() ? rmHostInit() : Promise.resolve();
  starter.then(function () {
    rmPoll(); RM_POLL = setInterval(rmPoll, 500); RM_TICK = setInterval(rmRenderTimer, 250);
    if (rmIsHost()) RM_HOST = setInterval(rmHostTick, 400);
  });
}

/* ---- 방장 ---- */
function rmHostInit() {
  var order = shuffleArray((roomPlayersList || []).map(function (p) { return p.id; })), names = {}, racks = {}, pool = shuffleArray(Array.from({ length: 106 }, function (_, i) { return i; }));
  (roomPlayersList || []).forEach(function (p) { names[p.id] = p.name; });
  order.forEach(function (pid) { racks[pid] = pool.splice(0, 14); });
  var st = { gameId: Date.now(), order: order, names: names, racks: racks, pool: pool, table: [], meld: {}, turn: 0, tseq: 1, seen: {}, phase: 'play', turnEnd: Date.now() + RM_TURN_S * 1000, passes: 0, log: '', winner: null };
  return DBset(rmKey(), st).then(function () { RM_STATE = st; rmRender(); });
}
function rmHostRestart() { if (rmIsHost()) rmHostInit(); }
function rmHostNext(st) {
  st.turn = (st.turn + 1) % st.order.length; st.tseq++; st.turnEnd = Date.now() + RM_TURN_S * 1000;
}
function rmDraw(st, pid) { if (st.pool.length) { st.racks[pid].push(st.pool.shift()); return true; } return false; }
/* 차례 끝내기 제안 검사 (방장) */
function rmValidate(st, pid, prop) {
  var rack = st.racks[pid], all = {}, i;
  var oldIds = []; st.table.forEach(function (s) { s.forEach(function (id) { oldIds.push(id); }); });
  var newIds = []; prop.table.forEach(function (s) { s.forEach(function (id) { newIds.push(id); }); });
  /* 바닥 타일은 하나도 없어지면 안 되고, 새로 생긴 건 내 타일이어야 해요 */
  var inNew = {}; newIds.forEach(function (id) { if (inNew[id]) all.dup = 1; inNew[id] = 1; });
  if (all.dup) return '타일이 겹쳐요';
  for (i = 0; i < oldIds.length; i++) if (!inNew[oldIds[i]]) return '바닥 타일은 손으로 가져올 수 없어요';
  var oldSet = {}; oldIds.forEach(function (id) { oldSet[id] = 1; });
  var played = newIds.filter(function (id) { return !oldSet[id]; });
  if (!played.length) return '낸 타일이 없어요';
  var rk = {}; rack.forEach(function (id) { rk[id] = 1; });
  for (i = 0; i < played.length; i++) if (!rk[played[i]]) return '내 타일이 아니에요';
  for (i = 0; i < prop.table.length; i++) if (!rmCheck(prop.table[i]).ok) return (i + 1) + '번째 줄이 세트가 아니에요';
  if (!st.meld[pid]) {
    /* 등록: 바닥은 그대로 두고, 내 타일로만 만든 새 세트들의 합이 30 이상 */
    var oldKeys = st.table.map(function (s) { return s.slice().sort(function (a, b) { return a - b; }).join(','); });
    var sum = 0, bad = false;
    prop.table.forEach(function (s) {
      var key = s.slice().sort(function (a, b) { return a - b; }).join(',');
      var k = oldKeys.indexOf(key);
      if (k >= 0) { oldKeys.splice(k, 1); return; }
      if (s.some(function (id) { return oldSet[id]; })) bad = true;
      sum += rmCheck(s).sum;
    });
    if (bad || oldKeys.length) return '등록 전에는 바닥 세트를 건드릴 수 없어요';
    if (sum < 30) return '첫 등록은 숫자 합이 30 이상이어야 해요 (지금 ' + sum + ')';
  }
  return { played: played };
}
function rmHostTick() {
  if (!rmIsHost() || RM_HOST_BUSY || !RM_STATE) return;
  if (!document.getElementById('rummi').classList.contains('active')) return;
  RM_HOST_BUSY = true;
  var st0 = RM_STATE;
  DBgetPrefix('rm_', st0.order).then(function (all) {
    RM_HOST_BUSY = false;
    var st = RM_STATE; if (!st || st.gameId !== st0.gameId || st.phase !== 'play') return;
    var changed = false, cur = st.order[st.turn];
    st.order.forEach(function (pid) {
      var m0 = all[pid]; if (!m0 || m0.gameId !== st.gameId || !m0.msgs) return;
      var seen = st.seen[pid] || 0;
      m0.msgs.forEach(function (m) {
        if (m.s <= seen) return; seen = m.s;
        if (pid !== cur || !m.v || m.v.tseq !== st.tseq) return;
        if (m.k === 'draw') {
          var ok = rmDraw(st, pid); st.passes = ok ? 0 : st.passes + 1;
          st.log = (st.names[pid] || '?') + (ok ? ' 님이 한 장 뽑았어요' : ' 님이 넘겼어요 (더미가 비었어요)'); st.err = null; rmHostNext(st); changed = true; cur = st.order[st.turn];
        } else if (m.k === 'commit') {
          var r = rmValidate(st, pid, m.v);
          if (typeof r === 'string') { st.err = { pid: pid, msg: r, t: Date.now() }; changed = true; return; }
          var pl = {}; r.played.forEach(function (id) { pl[id] = 1; });
          st.racks[pid] = st.racks[pid].filter(function (id) { return !pl[id]; });
          st.table = m.v.table.map(rmSort); st.meld[pid] = 1; st.passes = 0; st.err = null;
          st.log = (st.names[pid] || '?') + ' 님이 타일 ' + r.played.length + '개를 냈어요' + (st.racks[pid].length ? '' : ' · 루미!');
          if (!st.racks[pid].length) { st.phase = 'end'; st.winner = pid; }
          else rmHostNext(st);
          changed = true; cur = st.order[st.turn];
        }
      });
      st.seen[pid] = seen;
    });
    /* 시간 초과: 한 장 뽑고 넘기기 · 나간 사람은 건너뛰기 */
    var here = {}; (roomPlayersList || []).forEach(function (p) { here[p.id] = 1; });
    if (st.phase === 'play' && (Date.now() > st.turnEnd || !here[cur])) {
      var ok2 = here[cur] ? rmDraw(st, cur) : false; st.passes = ok2 ? 0 : st.passes + 1;
      st.log = (st.names[cur] || '?') + (here[cur] ? ' 님 시간 초과 → 한 장 뽑기' : ' 님이 없어서 건너뛰어요'); rmHostNext(st); changed = true;
    }
    /* 더미도 비고 모두 넘기면: 남은 숫자 합이 가장 적은 사람이 승리 */
    if (st.phase === 'play' && !st.pool.length && st.passes >= st.order.length) {
      st.phase = 'end'; st.winner = st.order.slice().sort(function (a, b) { return rmPen(st.racks[a]) - rmPen(st.racks[b]); })[0];
    }
    if (changed) DBset(rmKey(), st).then(rmRender);
  }, function () { RM_HOST_BUSY = false; });
}

/* ---- 모두 ---- */
function rmPoll() {
  if (rmIsHost()) { rmRender(); return; }
  DBget(rmKey()).then(function (st) {
    if (!st || !st.order) return;
    if (RM_STATE && RM_STATE.gameId !== st.gameId) { RM_MY = { gameId: null, msgs: [], s: 0 }; RM_W = null; }
    RM_STATE = st; rmRender();
  });
}
function rmSend(kind, v) {
  var st = RM_STATE; if (!st) return;
  if (RM_MY.gameId !== st.gameId) RM_MY = { gameId: st.gameId, msgs: [], s: 0 };
  RM_MY.s++; RM_MY.msgs.push({ s: RM_MY.s, k: kind, v: v }); if (RM_MY.msgs.length > 20) RM_MY.msgs.shift();
  DBset(rmMyKey(), { gameId: st.gameId, msgs: RM_MY.msgs.slice() });
}
function rmMyTurn() { var st = RM_STATE; return st && st.phase === 'play' && st.order[st.turn] === myPlayerId; }
/* 내 차례 작업판: 차례가 바뀌거나 바닥이 바뀌면 새로 */
function rmWork() {
  var st = RM_STATE; if (!st) return null;
  var key = st.gameId + ':' + st.tseq + ':' + JSON.stringify(st.table) + ':' + (st.racks[myPlayerId] || []).length;
  if (!RM_W || RM_W.key !== key) {
    var keepOrder = RM_W && RM_W.rackOrder;
    RM_W = { key: key, table: st.table.map(function (s) { return s.slice(); }), rack: (st.racks[myPlayerId] || []).slice(), fromRack: {}, sel: null, sent: false, rackMode: (RM_W && RM_W.rackMode) || 'col' };
    RM_W.rack = rmRackSort(RM_W.rack, RM_W.rackMode);
  }
  return RM_W;
}
function rmSelect(id, from, si) {
  var w = rmWork(); if (!w || !rmMyTurn() || w.sent) return;
  if (w.sel && w.sel.id === id) { w.sel = null; rmRender(true); return; }
  w.sel = { id: id, from: from, si: si }; rmRender(true);
}
function rmRemoveSel(w) {
  var s = w.sel;
  if (s.from === 'rack') w.rack = w.rack.filter(function (x) { return x !== s.id; });
  else { w.table.forEach(function (set, i) { w.table[i] = set.filter(function (x) { return x !== s.id; }); }); }
}
/* 고른 타일을 세트(줄)에 넣기 · 새 줄 만들기 · 손으로 되돌리기 */
function rmPutSet(si) {
  var w = rmWork(); if (!w || !w.sel || !rmMyTurn()) return;
  var id = w.sel.id, from = w.sel.from;
  rmRemoveSel(w); if (from === 'rack') w.fromRack[id] = 1;
  if (si === -1) w.table.push([id]); else w.table[si].push(id);
  w.table = w.table.filter(function (s) { return s.length; }).map(function (s) { return rmCheck(s).ok ? rmSort(s) : s; });
  w.sel = null; rmRender(true);
}
function rmBackToRack() {
  var w = rmWork(); if (!w || !w.sel) return;
  if (w.sel.from !== 'table' || !w.fromRack[w.sel.id]) { rmToast('바닥에 원래 있던 타일은 손으로 가져올 수 없어요'); return; }
  var id = w.sel.id; rmRemoveSel(w); delete w.fromRack[id]; w.rack.push(id); w.table = w.table.filter(function (s) { return s.length; });
  w.sel = null; rmRender(true);
}
function rmReset() { RM_W = null; rmWork(); rmRender(true); }
function rmSortRack(mode) { var w = rmWork(); if (!w) return; w.rackMode = mode; w.rack = rmRackSort(w.rack, mode); rmRender(true); }
function rmCommit() {
  var w = rmWork(), st = RM_STATE; if (!w || !rmMyTurn() || w.sent) return;
  if (!Object.keys(w.fromRack).length) { rmToast('낸 타일이 없어요. 낼 게 없으면 [한 장 뽑기]'); return; }
  var bad = w.table.findIndex(function (s) { return !rmCheck(s).ok; });
  if (bad >= 0) { rmToast((bad + 1) + '번째 줄이 세트가 아니에요 (빨간 줄)'); return; }
  w.sent = true; rmSend('commit', { tseq: st.tseq, table: w.table }); rmRender(true);
  setTimeout(function () { if (RM_W === w) { w.sent = false; rmRender(true); } }, 4000);
}
function rmDrawBtn() {
  var w = rmWork(), st = RM_STATE; if (!w || !rmMyTurn() || w.sent) return;
  if (Object.keys(w.fromRack).length) { rmReset(); }
  w = rmWork(); w.sent = true; rmSend('draw', { tseq: st.tseq }); rmRender(true);
}
function rmToast(t) { var el = document.getElementById('rm-toast'); el.textContent = t; el.classList.remove('show'); void el.offsetWidth; el.classList.add('show'); }

/* ---- 화면 ---- */
/* 💡 낼 수 있는 타일 찾기: 바닥 세트에 붙일 수 있거나, 내 타일끼리 세트(3개+)를 만들 수 있는 것 */
function rmHints(rack, table) {
  var can = {}, i, j, k;
  rack.forEach(function (id) { table.forEach(function (set) { if (rmCheck(set.concat([id])).ok) can[id] = 1; }); });
  var nj = rack.filter(function (id) { return !rmJ(id); }), jk = rack.filter(rmJ);
  /* 묶음: 같은 숫자 다른 색 */
  var byN = {}; nj.forEach(function (id) { var n = rmNum(id); byN[n] = byN[n] || {}; if (byN[n][rmCol(id)] == null) byN[n][rmCol(id)] = id; });
  Object.keys(byN).forEach(function (n) { var ids = Object.keys(byN[n]).map(function (c) { return byN[n][c]; }); if (ids.length + jk.length >= 3 && ids.length >= 2) { ids.forEach(function (id) { can[id] = 1; }); if (ids.length < 3) jk.forEach(function (id) { can[id] = 1; }); } });
  /* 줄: 같은 색 연속 (조커 1개까지 빈칸 메우기) */
  for (var c = 0; c < 4; c++) {
    var have = {}; nj.forEach(function (id) { if (rmCol(id) === c && have[rmNum(id)] == null) have[rmNum(id)] = id; });
    for (var a = 1; a <= 11; a++) for (var len = 3; len <= 13 - a + 1; len++) {
      var miss = 0, ids = []; for (k = a; k < a + len; k++) { if (have[k] != null) ids.push(have[k]); else miss++; }
      if (ids.length >= 2 && miss <= jk.length) { ids.forEach(function (id) { can[id] = 1; }); for (j = 0; j < miss; j++) can[jk[j]] = 1; }
      if (miss > jk.length) break;
    }
  }
  return can;
}
/* 타일이 움직이는 게 보이게: 바뀌기 전 위치에서 새 위치로 미끄러지듯 (FLIP) */
function rmSnapPos() { var m = {}; document.querySelectorAll('#rummi .rm-tile[data-id]').forEach(function (el) { var r = el.getBoundingClientRect(); m[el.dataset.id] = { x: r.left, y: r.top }; }); return m; }
function rmAnimate(before) {
  if (!before) return;
  document.querySelectorAll('#rummi .rm-tile[data-id]').forEach(function (el) {
    var b = before[el.dataset.id]; if (!b) { el.classList.add('pop'); return; }
    var r = el.getBoundingClientRect(), dx = b.x - r.left, dy = b.y - r.top; if (Math.abs(dx) < 1 && Math.abs(dy) < 1) return;
    el.style.transition = 'none'; el.style.transform = 'translate(' + dx + 'px,' + dy + 'px) scale(1.08)'; el.style.zIndex = 5;
    void el.offsetWidth;
    el.style.transition = 'transform .38s cubic-bezier(.2,.8,.3,1)'; el.style.transform = '';
    setTimeout(function () { el.style.zIndex = ''; el.style.transition = ''; }, 420);
  });
}
function rmTile(id, opt) {
  opt = opt || {};
  var cls = 'rm-tile' + (opt.sel ? ' sel' : '') + (opt.fresh ? ' fresh' : '') + (opt.small ? ' small' : '') + (opt.can ? ' can' : '');
  var on = opt.click ? ' onclick="' + opt.click + '"' : '';
  if (rmJ(id)) return '<span class="' + cls + ' joker" data-id="' + id + '"' + on + '><b>☺</b></span>';
  return '<span class="' + cls + '" data-id="' + id + '" style="--tc:' + RM_COLS[rmCol(id)].c + '"' + on + '><b>' + rmNum(id) + '</b></span>';
}
function rmRender(force) {
  var st = RM_STATE; if (!st || !document.getElementById('rummi').classList.contains('active')) return;
  var before = rmSnapPos();
  var me_ = myPlayerId, cur = st.order[st.turn], mine = rmMyTurn(), w = rmWork();
  /* 위: 사람들 */
  var RMC = ['#ef6c57', '#4c8cf0', '#f0a04c', '#4cc38a'];
  var ppl = st.order.map(function (pid, i) {
    return '<div class="rm-p' + (pid === cur && st.phase === 'play' ? ' turn' : '') + (pid === me_ ? ' me' : '') + '"><span class="rm-av" style="background:' + RMC[i % 4] + '">' + esc((st.names[pid] || '?').slice(0, 1)) + '</span><div><b>' + esc(st.names[pid] || '?') + (pid === me_ ? ' (나)' : '') + '</b><span>🀫 ' + (st.racks[pid] || []).length + (st.meld[pid] ? ' · 등록✔' : '') + '</span></div></div>';
  }).join('');
  var pc = document.getElementById('rm-poolc'); if (pc) pc.textContent = '🀫 ' + st.pool.length;
  document.getElementById('rm-people').innerHTML = ppl;
  /* 바닥 */
  var tb = mine ? w.table : st.table, sel = w && w.sel ? w.sel.id : -1;
  var th = tb.map(function (set, si) {
    var ok = rmCheck(set).ok;
    return '<div class="rm-set' + (ok ? '' : ' bad') + (mine && w.sel ? ' drop' : '') + '"' + (mine ? ' onclick="if(event.target===this)rmPutSet(' + si + ')"' : '') + '>' +
      set.map(function (id) { return rmTile(id, { sel: id === sel, fresh: mine && w.fromRack[id], click: mine ? 'event.stopPropagation();' + (w.sel && w.sel.id !== id ? 'rmPutSet(' + si + ')' : 'rmSelect(' + id + ',\'table\',' + si + ')') : '' }); }).join('') +
      (mine && w.sel ? '<span class="rm-plus" onclick="event.stopPropagation();rmPutSet(' + si + ')">＋</span>' : '') + '</div>';
  }).join('');
  if (mine && w.sel) th += '<div class="rm-set new" onclick="rmPutSet(-1)">＋ 새 줄 만들기</div>';
  if (!tb.length && !(mine && w.sel)) th = '<div class="rm-empty">' + (mine ? '타일을 고른 뒤 ＋ 새 줄 만들기로 내려놓아요' : '아직 바닥에 세트가 없어요') + '</div>';
  var tEl = document.getElementById('rm-table'); if (force || tEl.getAttribute('data-h') !== th) { tEl.innerHTML = th; tEl.setAttribute('data-h', th); }
  /* 내 손 */
  var rack = mine ? w.rack : rmRackSort(st.racks[me_] || [], w ? w.rackMode : 'col');
  var hint = mine ? rmHints(rack, tb) : {};
  var rh = rack.map(function (id) { return rmTile(id, { sel: id === sel, can: mine && hint[id], click: mine ? 'rmSelect(' + id + ',\'rack\')' : '' }); }).join('') || '<span class="rm-empty">타일이 없어요!</span>';
  var rEl = document.getElementById('rm-rack'), changedAny = false; if (force || rEl.getAttribute('data-h') !== rh) { rEl.innerHTML = rh; rEl.setAttribute('data-h', rh); changedAny = true; }
  if (changedAny || tEl.getAttribute('data-anim') !== th) { tEl.setAttribute('data-anim', th); rmAnimate(before); }
  /* 안내 · 버튼 */
  var tip = '';
  if (st.phase === 'end') tip = '🏆 ' + esc(st.names[st.winner] || '?') + ' 승리!';
  else if (mine) {
    var played = Object.keys(w.fromRack).length, need = st.meld[me_] ? '' : ' · 첫 등록은 내 타일 합 30 이상';
    tip = w.sent ? '확인 중…' : '<b>내 차례!</b> 타일을 누르고 → 놓을 줄의 ＋ 를 눌러요' + need + (played ? ' · 이번에 낸 타일 ' + played + '개' : '');
  } else tip = '<b>' + esc(st.names[cur] || '?') + '</b>님 차례예요 · ' + esc(st.log || '');
  if (st.err && st.err.pid === me_ && Date.now() - st.err.t < 6000) tip += '<div class="rm-err">❌ ' + esc(st.err.msg) + '</div>';
  document.getElementById('rm-tip').innerHTML = tip;
  ['rm-commit', 'rm-drawb', 'rm-reset'].forEach(function (id) { var b = document.getElementById(id); b.disabled = !mine || (w && w.sent); });
  document.getElementById('rm-back').style.display = mine && w.sel && w.sel.from === 'table' && w.fromRack[w.sel.id] ? '' : 'none';
  /* 결과 */
  var res = document.getElementById('rm-result');
  if (st.phase === 'end') {
    res.style.display = '';
    if (res.getAttribute('data-g') !== String(st.gameId)) {
      res.setAttribute('data-g', st.gameId);
      if (st.winner && typeof celebrateWin === 'function') celebrateWin('rummi:' + st.gameId, [st.names[st.winner]], '루미큐브 우승!');
      var rows = st.order.slice().sort(function (a, b) { return (a === st.winner ? -1 : b === st.winner ? 1 : 0) || rmPen(st.racks[a]) - rmPen(st.racks[b]); });
      renderRankBoard('rm-result-rank', rows.map(function (pid) { return { name: st.names[pid] || '?', isMe: pid === me_, label: pid === st.winner ? '🏆' : '벌점 ' + rmPen(st.racks[pid]) }; }));
    }
    document.getElementById('rm-restart').style.display = rmIsHost() ? '' : 'none';
  } else res.style.display = 'none';
}
function rmRenderTimer() {
  var st = RM_STATE, el = document.getElementById('rm-timer'); if (!st || !el) return;
  if (st.phase !== 'play') { el.textContent = ''; return; }
  var left = Math.max(0, Math.ceil((st.turnEnd - Date.now()) / 1000)); el.textContent = '⏱ ' + left + '초'; el.classList.toggle('hurry', left <= 15);
}
