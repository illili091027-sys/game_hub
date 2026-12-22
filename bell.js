/* ---------------- 🔔 할리갈리 (온라인 2~6명) ----------------
   과일 카드 56장(딸기 · 라임 · 자두 · 바나나가 1~5개씩)을 똑같이 나눠 뒤집어 쌓아요.
   - 차례대로 내 더미 맨 위 카드를 앞에 뒤집어 놓아요 (모두 보이는 건 각자 맨 위 카드).
   - 보이는 카드에서 같은 과일이 '딱 5개'가 되면 🔔 종을 먼저 친 사람이 바닥 카드를 전부 가져가요.
   - 5개가 아닌데 치면 오타종! 다른 사람들에게 카드를 1장씩 나눠 줘요.
   - 더미가 다 떨어지면 탈락, 마지막까지 남은 사람이 승리!
   방 공용 상태 roomKey('bell'): 방장만 씀 / 내 메시지 roomKey('hb_'+내id): 나만 씀 */
var HB_MIN = 2, HB_MAX = 6, HB_TURN_MS = 7000, HB_SHOW_MS = 1800;
var HB_FRUITS = [
  { n: '딸기', k: 'straw', c: '#e53935' }, { n: '라임', k: 'lime', c: '#7cb342' },
  { n: '자두', k: 'plum', c: '#6a1b9a' }, { n: '바나나', k: 'banana', c: '#fbc02d' }
];
/* 과일 그림 (직접 그린 SVG) */
var HB_SVG = {
  straw: '<svg viewBox="0 0 40 46"><path d="M20 44C9 38 3 28 4 19c1-6 6-8 16-8s15 2 16 8c1 9-5 19-16 25z" fill="#e8322b" stroke="#7a1410" stroke-width="1.6"/><path d="M9 18c3-3 7-4 11-4" stroke="#ff8a80" stroke-width="2.4" fill="none" stroke-linecap="round" opacity=".7"/><g fill="#ffe08a"><ellipse cx="13" cy="22" rx="1" ry="1.6"/><ellipse cx="20" cy="20" rx="1" ry="1.6"/><ellipse cx="27" cy="22" rx="1" ry="1.6"/><ellipse cx="16" cy="29" rx="1" ry="1.6"/><ellipse cx="24" cy="29" rx="1" ry="1.6"/><ellipse cx="20" cy="36" rx="1" ry="1.6"/><ellipse cx="11" cy="28" rx=".9" ry="1.4"/><ellipse cx="29" cy="28" rx=".9" ry="1.4"/></g><path d="M20 13c-4-1-9-1-12 2 4 1 7 1 9 0-2 2-3 4-3 6 3-1 5-3 6-5 1 2 3 4 6 5 0-2-1-4-3-6 2 1 5 1 9 0-3-3-8-3-12-2z" fill="#3fa34d" stroke="#1d5e27" stroke-width="1.2" stroke-linejoin="round"/><path d="M20 13V6" stroke="#2e7d32" stroke-width="2" stroke-linecap="round"/></svg>',
  lime: '<svg viewBox="0 0 46 40"><ellipse cx="23" cy="21" rx="19" ry="15" fill="#9ccc3c" stroke="#3d6b12" stroke-width="1.6"/><path d="M41 19c2 0 4 1 4 2s-2 2-4 2" fill="#8bbb2e" stroke="#3d6b12" stroke-width="1.4"/><ellipse cx="16" cy="15" rx="7" ry="3.5" fill="#d7f08a" opacity=".8" transform="rotate(-15 16 15)"/><g fill="#7ba62a" opacity=".5"><circle cx="28" cy="25" r=".9"/><circle cx="20" cy="27" r=".9"/><circle cx="31" cy="18" r=".9"/><circle cx="14" cy="23" r=".9"/></g></svg>',
  plum: '<svg viewBox="0 0 40 42"><path d="M20 6c11 0 17 8 17 18s-7 16-17 16S3 34 3 24 9 6 20 6z" fill="#5b2a8c" stroke="#2a0f45" stroke-width="1.6"/><path d="M20 7c-2 7-2 20 1 32" stroke="#3b1660" stroke-width="1.6" fill="none" opacity=".7"/><ellipse cx="12" cy="17" rx="4" ry="6" fill="#a37ad6" opacity=".55" transform="rotate(15 12 17)"/><path d="M20 7c0-3 1-5 3-6" stroke="#6d4c2b" stroke-width="2" fill="none" stroke-linecap="round"/></svg>',
  banana: '<svg viewBox="0 0 48 34"><path d="M5 9c4 14 18 20 36 13 2-1 3 0 3 1-3 6-14 10-24 8C10 29 3 20 3 10c0-2 2-3 2-1z" fill="#ffd83b" stroke="#8a6200" stroke-width="1.6" stroke-linejoin="round"/><path d="M7 12c5 9 15 13 28 10" stroke="#f5b800" stroke-width="2" fill="none" opacity=".8"/><path d="M3 10l-1-4 3 1z" fill="#5d4100"/><path d="M44 23l3 0-1 2z" fill="#5d4100"/></svg>'
};
var HB_POLL = null, HB_HOST = null, HB_TICK = null, HB_STATE = null, HB_HOST_BUSY = false;
var HB_MY = { gameId: null, msgs: [], s: 0 }, HB_KEYH = null;

function hbKey() { return roomKey('bell'); }
function hbMyKey() { return roomKey('hb_' + myPlayerId); }
function hbIsHost() { return myPlayerId === roomHostId; }
/* 카드 = 과일*10 + 개수 (1~5). 과일마다 1개×5, 2개×3, 3개×3, 4개×2, 5개×1 = 14장 → 56장 */
function hbDeck() { var d = []; for (var f = 0; f < 4; f++) [[1, 5], [2, 3], [3, 3], [4, 2], [5, 1]].forEach(function (q) { for (var i = 0; i < q[1]; i++) d.push(f * 10 + q[0]); }); return shuffleArray(d); }
function hbTops(st) { var t = []; st.order.forEach(function (pid) { var u = st.up[pid] || []; if (u.length) t.push(u[u.length - 1]); }); return t; }
function hbFive(st) { var sum = [0, 0, 0, 0]; hbTops(st).forEach(function (c) { sum[Math.floor(c / 10)] += c % 10; }); return sum.indexOf(5); }

function stopBellGame() {
  clearInterval(HB_POLL); HB_POLL = null; clearInterval(HB_HOST); HB_HOST = null; clearInterval(HB_TICK); HB_TICK = null;
  if (HB_KEYH) { document.removeEventListener('keydown', HB_KEYH); HB_KEYH = null; }
}
function startBellGame() {
  stopBellGame();
  HB_STATE = null; HB_MY = { gameId: null, msgs: [], s: 0 };
  var n = (roomPlayersList || []).length, err = document.getElementById('hb-error');
  if (n < HB_MIN || n > HB_MAX) {
    err.style.display = ''; err.textContent = '할리갈리는 ' + HB_MIN + '~' + HB_MAX + '명이 필요해요. 지금 ' + n + '명이에요.';
    document.getElementById('hb-main').style.display = 'none'; return;
  }
  err.style.display = 'none'; document.getElementById('hb-main').style.display = '';
  HB_KEYH = function (e) {
    if (!document.getElementById('bell').classList.contains('active')) return;
    if (document.activeElement && /INPUT|TEXTAREA/.test(document.activeElement.tagName)) return;
    if (e.code === 'Space') { e.preventDefault(); hbRing(); } else if (e.key === 'Enter' || e.key === 'f' || e.key === 'F') hbFlip();
  };
  document.addEventListener('keydown', HB_KEYH);
  var starter = hbIsHost() ? hbHostInit() : Promise.resolve();
  starter.then(function () {
    hbPoll(); HB_POLL = setInterval(hbPoll, 250); HB_TICK = setInterval(hbRenderTimer, 100);
    if (hbIsHost()) HB_HOST = setInterval(hbHostTick, 150);
  });
}

/* ---- 방장 ---- */
function hbHostInit() {
  var order = shuffleArray((roomPlayersList || []).map(function (p) { return p.id; })), names = {}, deck = {}, up = {}, d = hbDeck();
  (roomPlayersList || []).forEach(function (p) { names[p.id] = p.name; });
  order.forEach(function (pid) { deck[pid] = []; up[pid] = []; });
  d.forEach(function (c, i) { deck[order[i % order.length]].push(c); });
  var st = { gameId: Date.now(), order: order, names: names, deck: deck, up: up, out: {}, turn: 0, seq: 0, seen: {}, phase: 'play', turnEnd: Date.now() + HB_TURN_MS + 1500, ev: null, evSeq: 0, rank: [] };
  return DBset(hbKey(), st).then(function () { HB_STATE = st; hbRender(); });
}
function hbHostRestart() { if (hbIsHost()) hbHostInit(); }
function hbActive(st) { return st.order.filter(function (pid) { return !st.out[pid]; }); }
function hbNextTurn(st) {
  for (var k = 1; k <= st.order.length; k++) { var i = (st.turn + k) % st.order.length, pid = st.order[i]; if (!st.out[pid]) { st.turn = i; break; } }
  st.turnEnd = Date.now() + HB_TURN_MS;
}
function hbCheckOut(st) {
  /* 더미가 비면 탈락 (바닥에 펼친 카드는 그대로 둬요) */
  st.order.forEach(function (pid) { if (!st.out[pid] && !(st.deck[pid] || []).length && !(st.up[pid] || []).length) { st.out[pid] = Date.now(); st.rank.unshift(pid); } });
  var act = hbActive(st);
  if (act.length <= 1) { st.phase = 'end'; if (act[0]) st.rank.unshift(act[0]); st.winner = act[0] || null; }
}
function hbEvent(st, ev) { st.evSeq = (st.evSeq || 0) + 1; ev.n = st.evSeq; ev.at = Date.now(); st.ev = ev; }
function hbHostTick() {
  if (!hbIsHost() || HB_HOST_BUSY || !HB_STATE) return;
  if (!document.getElementById('bell').classList.contains('active')) return;
  HB_HOST_BUSY = true;
  var st0 = HB_STATE;
  DBgetPrefix('hb_', st0.order).then(function (all) {
    HB_HOST_BUSY = false;
    var st = HB_STATE; if (!st || st.gameId !== st0.gameId || st.phase !== 'play') return;
    var changed = false, now = Date.now(), cur = st.order[st.turn], bells = [];
    st.order.forEach(function (pid) {
      var m0 = all[pid]; if (!m0 || m0.gameId !== st.gameId || !m0.msgs) return;
      var seen = st.seen[pid] || 0;
      m0.msgs.forEach(function (m) {
        if (m.s <= seen) return; seen = m.s;
        if (m.k === 'flip' && pid === cur && m.v === st.seq && !st.out[pid]) { hbDoFlip(st, pid); changed = true; cur = st.order[st.turn]; }
        else if (m.k === 'bell' && !st.out[pid] && m.v && m.v.seq === st.seq) bells.push({ pid: pid, t: m.v.t || 0 });
      });
      st.seen[pid] = seen;
    });
    if (bells.length) {
      bells.sort(function (a, b) { return a.t - b.t; });
      hbDoBell(st, bells[0].pid); changed = true;
    }
    var here = {}; (roomPlayersList || []).forEach(function (p) { here[p.id] = 1; });
    st.order.forEach(function (pid) { if (!here[pid] && !st.out[pid]) { st.out[pid] = now; st.rank.unshift(pid); hbEvent(st, { k: 'left', pid: pid }); changed = true; } });
    if (st.phase === 'play' && now > st.turnEnd) { cur = st.order[st.turn]; if (!st.out[cur]) hbDoFlip(st, cur, true); else hbNextTurn(st); changed = true; }
    if (changed) { hbCheckOut(st); DBset(hbKey(), st).then(hbRender); }
  }, function () { HB_HOST_BUSY = false; });
}
function hbDoFlip(st, pid, auto) {
  var d = st.deck[pid] || [];
  if (d.length) { st.up[pid].push(d.shift()); st.seq++; hbEvent(st, { k: 'flip', pid: pid, auto: !!auto }); }
  hbNextTurn(st);
}
function hbDoBell(st, pid) {
  var f = hbFive(st);
  if (f >= 0) {
    /* 정답! 바닥 카드 전부 내 더미 아래로 */
    var got = 0;
    st.order.forEach(function (q) { var u = st.up[q] || []; got += u.length; st.deck[pid] = st.deck[pid].concat(shuffleArray(u.slice())); st.up[q] = []; });
    hbEvent(st, { k: 'win', pid: pid, f: f, got: got });
    st.turn = st.order.indexOf(pid); st.turnEnd = Date.now() + HB_TURN_MS + HB_SHOW_MS;
  } else {
    /* 오타종: 다른 사람들에게 1장씩 */
    var gave = 0;
    hbActive(st).forEach(function (q) { if (q === pid) return; var d = st.deck[pid]; if (d.length) { st.deck[q].push(d.shift()); gave++; } });
    hbEvent(st, { k: 'miss', pid: pid, gave: gave });
  }
  st.seq++;
}

/* ---- 모두 ---- */
function hbPoll() {
  if (hbIsHost()) { hbRender(); return; }
  DBget(hbKey()).then(function (st) {
    if (!st || !st.order) return;
    if (HB_STATE && HB_STATE.gameId !== st.gameId) HB_MY = { gameId: null, msgs: [], s: 0 };
    HB_STATE = st; hbRender();
  });
}
function hbSend(kind, v) {
  var st = HB_STATE; if (!st) return;
  if (HB_MY.gameId !== st.gameId) HB_MY = { gameId: st.gameId, msgs: [], s: 0 };
  HB_MY.s++; HB_MY.msgs.push({ s: HB_MY.s, k: kind, v: v }); if (HB_MY.msgs.length > 20) HB_MY.msgs.shift();
  DBset(hbMyKey(), { gameId: st.gameId, msgs: HB_MY.msgs.slice() });
}
function hbFlip() {
  var st = HB_STATE; if (!st || st.phase !== 'play' || st.order[st.turn] !== myPlayerId || st.out[myPlayerId]) return;
  if (hbFlip.lock === st.seq) return; hbFlip.lock = st.seq;
  hbSend('flip', st.seq); hbSound('flip');
}
function hbRing() {
  var st = HB_STATE; if (!st || st.phase !== 'play' || st.out[myPlayerId]) return;
  if (hbRing.lock === st.seq) return; hbRing.lock = st.seq;
  hbSend('bell', { seq: st.seq, t: Date.now() }); hbSound('bell');
  if (typeof hb3Bell === 'function') hb3Bell();
  var b = document.getElementById('hb-bell'); b.classList.remove('ring'); void b.offsetWidth; b.classList.add('ring');
}
var HB_AC = null;
function hbSound(k) {
  try {
    HB_AC = HB_AC || new (window.AudioContext || window.webkitAudioContext)(); if (HB_AC.state === 'suspended') HB_AC.resume();
    var ac = HB_AC, t = ac.currentTime;
    var tone = function (f, d, type, v, dl) { var o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.value = f; g.gain.setValueAtTime(v, t + (dl || 0)); g.gain.exponentialRampToValueAtTime(.001, t + (dl || 0) + d); o.connect(g); g.connect(ac.destination); o.start(t + (dl || 0)); o.stop(t + (dl || 0) + d + .02); };
    if (k === 'bell') { tone(1568, .9, 'sine', .22); tone(2349, .6, 'sine', .08); tone(3136, .3, 'sine', .04); }
    else if (k === 'flip') { tone(700, .05, 'triangle', .08); }
    else if (k === 'win') { tone(988, .12, 'square', .05); tone(1319, .2, 'square', .05, .1); }
    else if (k === 'miss') { tone(200, .3, 'sawtooth', .06); }
  } catch (e) {}
}

/* ---- 화면 ---- */
var HB_COLORS = ['#ef6c57', '#4c8cf0', '#f0a04c', '#4cc38a', '#b14cf0', '#46c4d6'];
function hbCardHtml(c, big, cls) {
  if (c == null) return '<div class="hb-card empty' + (big ? ' big' : '') + '"></div>';
  var f = HB_FRUITS[Math.floor(c / 10)], n = c % 10, pos = { 1: [[50, 50]], 2: [[34, 28], [66, 72]], 3: [[30, 24], [50, 50], [70, 76]], 4: [[30, 28], [70, 28], [30, 72], [70, 72]], 5: [[30, 24], [70, 24], [50, 50], [30, 76], [70, 76]] }[n];
  return '<div class="hb-card' + (big ? ' big' : '') + (cls ? ' ' + cls : '') + '">' + pos.map(function (p) { return '<i style="left:' + p[0] + '%;top:' + p[1] + '%">' + HB_SVG[f.k] + '</i>'; }).join('') + '</div>';
}
function hbRender() {
  var st = HB_STATE; if (!st || !document.getElementById('bell').classList.contains('active')) return;
  var me_ = myPlayerId, cur = st.order[st.turn], isHost = hbIsHost();
  var ord = st.order.slice(), mi = ord.indexOf(me_); if (mi > 0) ord = ord.slice(mi).concat(ord.slice(0, mi));
  var N = ord.length;
  hbRender.last = hbRender.last || {};
  var seats = ord.map(function (pid, j) {
    var i = st.order.indexOf(pid), ang = Math.PI / 2 + j / N * Math.PI * 2, px = 50 + Math.cos(ang) * 36, py = 50 + Math.sin(ang) * 31;
    var u = st.up[pid] || [], top = u.length ? u[u.length - 1] : null, out = !!st.out[pid];
    /* 방금 뒤집힌 카드만 뒤집히는 움직임 (다른 사람 카드는 가만히) */
    var lk = st.gameId + ':' + pid + ':' + u.length + ':' + top, fresh = hbRender.last[pid] !== undefined && hbRender.last[pid] !== lk && u.length > 0;
    hbRender.last[pid] = lk;
    var rot = (ang * 180 / Math.PI) - 90;
    var under = u.length > 1 ? u.slice(Math.max(0, u.length - 3), u.length - 1).map(function (c, q) { return '<div class="hb-under-card" style="transform:rotate(' + ((q - 1) * 7) + 'deg)"></div>'; }).join('') : '';
    var deckN = (st.deck[pid] || []).length, deckLayers = Math.min(4, Math.ceil(deckN / 5));
    return '<div class="hb-seat' + (pid === cur && st.phase === 'play' ? ' turn' : '') + (out ? ' out' : '') + (pid === me_ ? ' me' : '') + '" style="left:' + px.toFixed(1) + '%;top:' + py.toFixed(1) + '%">' +
      '<div class="hb-who"><span class="hb-av" style="background:' + HB_COLORS[i % HB_COLORS.length] + '">' + esc((st.names[pid] || '?').slice(0, 1)) + '</span><b>' + esc(st.names[pid] || '?') + (pid === me_ ? ' (나)' : '') + '</b></div>' +
      '<div class="hb-piles" style="transform:rotate(' + rot.toFixed(0) + 'deg)"><div class="hb-deck' + (deckN ? '' : ' none') + '" style="--layers:' + deckLayers + '"><i></i><span>' + deckN + '</span></div><div class="hb-uppile">' + under + hbCardHtml(top, false, fresh ? 'new' : '') + '</div></div>' +
      (out ? '<div class="hb-outtag">탈락</div>' : '') + '</div>';
  }).join('');
  var cmp = seats.replace(/ new"/g, '"');
  var se = document.getElementById('hb-seats'); if (se.getAttribute('data-h') !== cmp) { se.innerHTML = seats; se.setAttribute('data-h', cmp); }
  /* 안내 */
  var myTurn = cur === me_ && st.phase === 'play' && !st.out[me_], tip;
  if (st.phase === 'end') tip = '🏆 ' + esc(st.names[st.winner] || '?') + ' 승리!';
  else if (st.out[me_]) tip = '탈락했어요… 구경하면서 응원해요 👀';
  else tip = myTurn ? '<b>내 차례!</b> 카드를 뒤집어요 (Enter)' : '<b>' + esc(st.names[cur] || '?') + '</b>님 차례 · 같은 과일 <b>5개</b>면 🔔 (스페이스바)';
  document.getElementById('hb-tip').innerHTML = tip;
  if (typeof hb3Sync === 'function') hb3Sync(st);   /* 🎲 3D 테이블 */
  var fb = document.getElementById('hb-flip'); fb.disabled = !myTurn || !(st.deck[me_] || []).length; fb.classList.toggle('go', myTurn);
  document.getElementById('hb-bell').disabled = st.phase !== 'play' || !!st.out[me_];
  /* 사건 알림 */
  var ev = st.ev;
  if (ev && hbRender.evn !== ev.n) {
    hbRender.evn = ev.n;
    var bn = document.getElementById('hb-banner'), nm = esc(st.names[ev.pid] || '?'), txt = '', cls = '';
    if (ev.k === 'win') { txt = '🔔 ' + nm + ' 정답! ' + HB_FRUITS[ev.f].n + ' 5개 → 카드 ' + ev.got + '장 획득'; cls = 'good'; hbSound('win'); }
    else if (ev.k === 'miss') { txt = '💥 ' + nm + ' 오타종! 카드 ' + ev.gave + '장 나눠 줘요'; cls = 'bad'; hbSound('miss'); }
    else if (ev.k === 'left') { txt = '🚪 ' + nm + '님이 나갔어요'; }
    else if (ev.k === 'flip' && ev.pid !== me_) hbSound('flip');
    if (txt && Date.now() - ev.at < 4000) { bn.innerHTML = txt; bn.className = 'hb-banner show ' + cls; clearTimeout(hbRender.bt); hbRender.bt = setTimeout(function () { bn.className = 'hb-banner'; }, 2200); }
  }
  /* 결과 */
  var res = document.getElementById('hb-result');
  if (st.phase === 'end') {
    res.style.display = '';
    if (res.getAttribute('data-g') !== String(st.gameId)) {
      res.setAttribute('data-g', st.gameId);
      if (st.winner && typeof celebrateWin === 'function') celebrateWin('bell:' + st.gameId, [st.names[st.winner]], '할리갈리 우승!');
      renderRankBoard('hb-result-rank', st.rank.map(function (pid) { return { name: st.names[pid] || '?', isMe: pid === me_, label: pid === st.winner ? '🏆' : '' }; }));
    }
    document.getElementById('hb-restart').style.display = isHost ? '' : 'none';
  } else res.style.display = 'none';
}
function hbRenderTimer() {
  var st = HB_STATE, bar = document.getElementById('hb-bar'); if (!st || !bar) return;
  if (st.phase !== 'play') { bar.style.width = '0%'; return; }
  var left = Math.max(0, st.turnEnd - Date.now()); bar.style.width = Math.min(100, left / HB_TURN_MS * 100).toFixed(1) + '%';
}
