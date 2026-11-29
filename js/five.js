/* ---------------- 54321 게임 (말풍선 54321, 온라인 2~8명) ----------------
   돌아가면서 한 명씩 주제를 받아요. 주제에 맞는 단어를 5글자 → 4글자 → 3글자 → 2글자 → 1글자 순서로 빠르게!
   - 글자 수가 틀리면 보낼 수 없어요(다시 입력). 박자(시간) 안에 못 내면 거기서 끝.
   - 다른 친구들은 주제와 상관없는 대답에 🙅 '땡!'을 눌러요. 친구들 절반 넘게 땡이면 그 대답은 무효.
   - 점수: 처음부터 이어서 인정된 대답 1개당 +1, 다섯 개 다 성공하면 퍼펙트 +3.
   - 방 공용 상태 roomKey('five'): 방장만 씀 / 내 메시지 roomKey('fv_'+내id): 나만 씀 */
var FV_MIN = 2, FV_MAX = 8, FV_BEATS = [10, 9, 8, 7, 7], FV_JUDGE_MS = 6000;
var FV_TOPICS = [
  ['🐾', '동물'], ['🍎', '과일'], ['🥬', '채소'], ['🍚', '음식'], ['🍰', '간식'], ['🥤', '마실 것'], ['🌍', '나라 이름'], ['🏙️', '우리나라 지역'],
  ['🚗', '탈것'], ['🏫', '학교에 있는 것'], ['🏠', '집에 있는 것'], ['🍳', '부엌에 있는 것'], ['🛁', '화장실에 있는 것'], ['👕', '입거나 쓰는 것'],
  ['🧍', '몸의 부분'], ['🌿', '자연에 있는 것'], ['🌦️', '날씨·하늘'], ['🌸', '꽃·나무'], ['🐟', '바다에 사는 것'], ['🐦', '날아다니는 것'],
  ['⚽', '운동·스포츠'], ['🎮', '놀이·게임'], ['🎵', '악기·소리'], ['👩‍🍳', '직업'], ['👪', '가족·사람'], ['🎨', '색깔'],
  ['✏️', '문구·학용품'], ['🧸', '장난감'], ['🏪', '가게·장소'], ['🎄', '명절·기념일'], ['🔢', '숫자·세는 말'], ['📺', '전자제품'],
  ['🍜', '한식'], ['🧂', '맛·양념'], ['💎', '반짝이는 것'], ['🔥', '뜨거운 것'], ['🧊', '차가운 것'], ['🔴', '빨간 것'],
  ['🟡', '노란 것'], ['⚪', '하얀 것'], ['🌙', '밤에 볼 수 있는 것'], ['🏖️', '여름에 생각나는 것'], ['⛄', '겨울에 생각나는 것'], ['🎒', '소풍 갈 때 챙기는 것'],
  ['🦖', '무서운 것'], ['🍬', '달콤한 것'], ['🔊', '시끄러운 것'], ['🧶', '부드러운 것'], ['🪨', '단단한 것'], ['🏃', '빠른 것'],
  ['🎁', '선물로 받고 싶은 것'], ['🌱', '봄에 생각나는 것'], ['🍂', '가을에 생각나는 것'], ['🛒', '마트에서 파는 것'], ['🏥', '병원에 있는 것'], ['🎪', '놀이공원에 있는 것']
];
var FV_POLL = null, FV_HOST = null, FV_TICK = null, FV_STATE = null, FV_HOST_BUSY = false;
var FV_MY = { gameId: null, msgs: [], s: 0 }, FV_SENT = {};

function fvKey() { return roomKey('five'); }
function fvMyKey() { return roomKey('fv_' + myPlayerId); }
function fvIsHost() { return myPlayerId === roomHostId; }
function fvNeed(step) { return 5 - step; }
function fvClean(s) { return String(s || '').replace(/\s+/g, ''); }
/* 한글 글자만 세요 (띄어쓰기는 빼고) */
function fvCheck(v, step, ans) {
  var w = fvClean(v);
  if (!w) return '단어를 입력해요';
  if (!/^[가-힣]+$/.test(w)) return '한글로만 써요 (자음·모음만 쓰거나 영어·숫자는 안 돼요)';
  if (w.length !== fvNeed(step)) return '딱 ' + fvNeed(step) + '글자여야 해요! (지금 ' + w.length + '글자)';
  if ((ans || []).some(function (a) { return a && a.v === w; })) return '이미 말한 단어예요';
  return '';
}

function stopFiveGame() {
  clearInterval(FV_POLL); FV_POLL = null;
  clearInterval(FV_HOST); FV_HOST = null;
  clearInterval(FV_TICK); FV_TICK = null;
}
function startFiveGame() {
  stopFiveGame();
  FV_STATE = null; FV_MY = { gameId: null, msgs: [], s: 0 }; FV_SENT = {};
  var n = (roomPlayersList || []).length, err = document.getElementById('fv-error');
  if (n < FV_MIN || n > FV_MAX) {
    err.style.display = ''; err.textContent = '54321 게임은 ' + FV_MIN + '~' + FV_MAX + '명이 필요해요. 지금 ' + n + '명이에요.';
    document.getElementById('fv-main').style.display = 'none';
    return;
  }
  err.style.display = 'none';
  document.getElementById('fv-main').style.display = '';
  document.getElementById('fv-input').value = '';
  var starter = fvIsHost() ? fvHostInit() : Promise.resolve();
  starter.then(function () {
    fvPoll();
    FV_POLL = setInterval(fvPoll, 400);
    FV_TICK = setInterval(fvRenderTimer, 100);
    if (fvIsHost()) FV_HOST = setInterval(fvHostTick, 350);
  });
}

/* ---- 방장 ---- */
function fvHostInit() {
  var order = shuffleArray((roomPlayersList || []).map(function (p) { return p.id; }));
  var names = {}, score = {};
  (roomPlayersList || []).forEach(function (p) { names[p.id] = p.name; score[p.id] = 0; });
  var st = { gameId: Date.now(), order: order, names: names, score: score, phase: 'setup', seen: {}, turn: -1, done: 0,
    total: Math.min(16, order.length * (order.length <= 3 ? 3 : 2)), topics: shuffleArray(FV_TOPICS.map(function (t, i) { return i; })), hist: [] };
  return DBset(fvKey(), st).then(function () { FV_STATE = st; fvRender(); });
}
function fvHostRestart() { if (fvIsHost()) fvHostInit(); }
function fvHostStart() {
  if (!fvIsHost() || !FV_STATE || FV_STATE.phase !== 'setup') return;
  var st = FV_STATE; fvHostNext(st);
  DBset(fvKey(), st).then(fvRender);
}
function fvHostNext(st) {
  var here = {};
  (roomPlayersList || []).forEach(function (p) { here[p.id] = 1; });
  while (st.done < st.total) {
    st.turn = (st.turn + 1) % st.order.length;
    if (here[st.order[st.turn]]) break;
    st.done++;
  }
  if (st.done >= st.total) { st.phase = 'end'; return; }
  if (!st.topics.length) st.topics = shuffleArray(FV_TOPICS.map(function (t, i) { return i; }));
  st.phase = 'play';
  st.topic = st.topics.shift();
  st.turnId = st.gameId + '-' + st.done;
  st.step = 0; st.ans = []; st.votes = {}; st.fail = '';
  st.stepEnd = Date.now() + FV_BEATS[0] * 1000;
}
/* 대답이 무효인지: 친구들(대답하는 사람 빼고) 절반 넘게 땡 */
function fvVoid(st, i) {
  var others = Math.max(1, st.order.length - 1), v = (st.votes && st.votes[i]) || {};
  return Object.keys(v).length * 2 > others;
}
function fvHostJudge(st) { st.phase = 'judge'; st.judgeEnd = Date.now() + FV_JUDGE_MS; }
function fvHostSettle(st) {
  var pid = st.order[st.turn], ok = 0;
  for (var i = 0; i < st.ans.length; i++) { if (fvVoid(st, i)) break; ok++; }
  var pts = ok + (ok === 5 ? 3 : 0);
  st.score[pid] = (st.score[pid] || 0) + pts;
  st.hist.push({ pid: pid, topic: st.topic, ans: st.ans.map(function (a, i) { return { v: a.v, x: fvVoid(st, i) ? 1 : 0 }; }), pts: pts, fail: st.fail });
  if (st.hist.length > 20) st.hist.shift();
  st.lastPts = pts;
  st.done++;
}
function fvHostTick() {
  if (!fvIsHost() || FV_HOST_BUSY || !FV_STATE) return;
  if (!document.getElementById('five').classList.contains('active')) return;
  FV_HOST_BUSY = true;
  var st0 = FV_STATE;
  DBgetPrefix('fv_', st0.order).then(function (all) {
    FV_HOST_BUSY = false;
    var st = FV_STATE;
    if (!st || st.gameId !== st0.gameId || st.phase === 'setup' || st.phase === 'end') return;
    var changed = false, now = Date.now(), cur = st.order[st.turn];
    st.order.forEach(function (pid) {
      var m0 = all[pid];
      if (!m0 || m0.gameId !== st.gameId || !m0.msgs) return;
      var seen = st.seen[pid] || 0;
      m0.msgs.forEach(function (m) {
        if (m.s <= seen) return;
        seen = m.s;
        var v = m.v || {};
        if (m.k === 'ans' && st.phase === 'play' && pid === cur && v.t === st.turnId && v.step === st.step && !fvCheck(v.w, st.step, st.ans)) {
          st.ans.push({ v: fvClean(v.w), at: now });
          st.step++; changed = true;
          if (st.step >= 5) fvHostJudge(st);
          else st.stepEnd = now + FV_BEATS[st.step] * 1000;
        } else if (m.k === 'vote' && pid !== cur && v.t === st.turnId && (st.phase === 'play' || st.phase === 'judge') && v.i >= 0 && v.i < st.ans.length) {
          st.votes[v.i] = st.votes[v.i] || {};
          if (v.on) st.votes[v.i][pid] = 1; else delete st.votes[v.i][pid];
          changed = true;
        }
      });
      st.seen[pid] = seen;
    });
    var here = {};
    (roomPlayersList || []).forEach(function (p) { here[p.id] = 1; });
    if (st.phase === 'play' && (now > st.stepEnd || !here[cur])) { st.fail = here[cur] ? 'time' : 'left'; fvHostJudge(st); changed = true; }
    if (st.phase === 'judge' && now > st.judgeEnd) { fvHostSettle(st); fvHostNext(st); changed = true; }
    if (changed) DBset(fvKey(), st).then(fvRender);
  }, function () { FV_HOST_BUSY = false; });
}

/* ---- 모두 ---- */
function fvPoll() {
  if (fvIsHost()) { fvRender(); return; }
  DBget(fvKey()).then(function (st) {
    if (!st || !st.order) return;
    if (FV_STATE && FV_STATE.gameId !== st.gameId) { FV_MY = { gameId: null, msgs: [], s: 0 }; FV_SENT = {}; }
    FV_STATE = st;
    fvRender();
  });
}
function fvSend(kind, v) {
  var st = FV_STATE; if (!st) return;
  if (FV_MY.gameId !== st.gameId) FV_MY = { gameId: st.gameId, msgs: [], s: 0 };
  FV_MY.s++;
  FV_MY.msgs.push({ s: FV_MY.s, k: kind, v: v });
  if (FV_MY.msgs.length > 30) FV_MY.msgs.shift();
  DBset(fvMyKey(), { gameId: st.gameId, msgs: FV_MY.msgs.slice() });
}
function fvSubmit() {
  var st = FV_STATE, inp = document.getElementById('fv-input'), msg = document.getElementById('fv-msg');
  if (!st || st.phase !== 'play' || st.order[st.turn] !== myPlayerId) return;
  var key = st.turnId + ':' + st.step;
  if (FV_SENT[key]) return;
  var e = fvCheck(inp.value, st.step, st.ans);
  if (e) { msg.textContent = e; msg.className = 'fv-msg bad'; inp.classList.remove('fv-shake'); void inp.offsetWidth; inp.classList.add('fv-shake'); return; }
  FV_SENT[key] = fvClean(inp.value);
  fvSend('ans', { t: st.turnId, step: st.step, w: fvClean(inp.value) });
  inp.value = ''; msg.textContent = ''; msg.className = 'fv-msg';
  fvRender();
}
function fvInputChanged() {
  var st = FV_STATE, inp = document.getElementById('fv-input'), msg = document.getElementById('fv-msg');
  if (!st || st.phase !== 'play') return;
  var w = fvClean(inp.value), need = fvNeed(st.step);
  msg.className = 'fv-msg' + (w.length === need && /^[가-힣]+$/.test(w) ? ' good' : '');
  msg.textContent = w ? w.length + ' / ' + need + '글자' : '';
}
function fvVote(i) {
  var st = FV_STATE; if (!st) return;
  var k = st.turnId + ':' + i, on = !(FV_SENT['v' + k]);
  FV_SENT['v' + k] = on;
  fvSend('vote', { t: st.turnId, i: i, on: on });
  fvRender();
}

/* ---- 화면 ---- */
var FV_COLORS = ['#ef6c57', '#4c8cf0', '#f0a04c', '#4cc38a', '#b14cf0', '#46c4d6', '#c0ca33', '#8d6e63'];
function fvRender() {
  var st = FV_STATE;
  if (!st || !document.getElementById('five').classList.contains('active')) return;
  var me_ = myPlayerId, isHost = fvIsHost(), cur = st.turn >= 0 ? st.order[st.turn] : null, amCur = cur === me_;
  var live = st.phase === 'play' || st.phase === 'judge';
  /* 친구들 + 점수 */
  var av = st.order.map(function (pid, i) {
    var nm = st.names[pid] || '?', on = pid === cur && live;
    return '<div class="bl-av' + (on ? ' turn' : '') + (pid === me_ ? ' me' : '') + '">' + (on ? '<span class="bl-blind">🎤</span>' : '') +
      '<div class="bl-face" style="background:' + FV_COLORS[i % FV_COLORS.length] + '">' + esc(nm.slice(0, 1)) + '</div>' +
      '<div class="bl-name">' + esc(nm) + (pid === me_ ? ' (나)' : '') + '</div><div class="bl-pt">' + (st.score[pid] || 0) + '점</div></div>';
  }).join('');
  var avEl = document.getElementById('fv-avatars');
  if (avEl.getAttribute('data-h') !== av) { avEl.innerHTML = av; avEl.setAttribute('data-h', av); }
  /* 주제 */
  var tp = live ? FV_TOPICS[st.topic] : null, head = '';
  if (st.phase === 'setup') head = '<div class="fv-topic wait"><div class="fv-topic-s">말풍선 54321</div><div class="fv-topic-t">' + (isHost ? '준비되면 시작!' : '방장이 시작하기를 기다려요…') + '</div></div>';
  else if (live) head = '<div class="fv-topic"><div class="fv-topic-s">' + (st.done + 1) + ' / ' + st.total + ' · <b>' + esc(st.names[cur] || '?') + '</b>' + (amCur ? ' (나!)' : '') + ' 차례</div><div class="fv-topic-t"><span>' + tp[0] + '</span> ' + esc(tp[1]) + '</div></div>';
  var hEl = document.getElementById('fv-head');
  if (hEl.getAttribute('data-h') !== head) { hEl.innerHTML = head; hEl.setAttribute('data-h', head); }
  document.getElementById('fv-setup').style.display = st.phase === 'setup' && isHost ? '' : 'none';
  /* 말풍선 5개 */
  var bub = '';
  if (live) {
    var others = Math.max(1, st.order.length - 1), broke = false;
    for (var i = 0; i < 5; i++) {
      var a = st.ans[i], need = fvNeed(i), cls = 'fv-b s' + need, inner = '', under = '';
      if (a) {
        var nv = Object.keys((st.votes && st.votes[i]) || {}).length, vd = fvVoid(st, i);
        if (vd) broke = true;
        cls += vd ? ' void' : (broke ? ' after' : ' ok');
        inner = esc(a.v);
        var mineV = !!FV_SENT['v' + st.turnId + ':' + i];
        under = (!amCur ? '<button class="fv-ding' + (mineV ? ' on' : '') + '" onclick="fvVote(' + i + ')">🙅 땡' + (nv ? ' ' + nv : '') + '</button>' : (nv ? '<span class="fv-dn">🙅 ' + nv + '/' + others + '</span>' : ''));
      } else if (st.phase === 'play' && i === st.step) {
        cls += ' now';
        var sent = amCur && FV_SENT[st.turnId + ':' + i];
        inner = sent ? esc(sent) + '…' : new Array(need + 1).join('<i>○</i>');
      } else if (st.phase === 'judge' && i === st.ans.length && st.fail) {
        cls += ' miss'; inner = st.fail === 'time' ? '⏰ 땡!' : '🚪';
      } else { cls += ' empty'; inner = new Array(need + 1).join('<i>○</i>'); }
      bub += '<div class="fv-col"><div class="' + cls + '"><span class="fv-n">' + need + '</span><span class="fv-w">' + inner + '</span></div><div class="fv-under">' + under + '</div></div>';
    }
  }
  var bEl = document.getElementById('fv-bubbles');
  if (bEl.getAttribute('data-h') !== bub) { bEl.innerHTML = bub; bEl.setAttribute('data-h', bub); }
  bEl.style.display = live ? '' : 'none';
  /* 아래 안내 / 입력 */
  var tip = '';
  if (st.phase === 'play') tip = amCur ? '🎤 <b>' + fvNeed(st.step) + '글자</b> 단어를 쓰고 엔터! 박자 놓치면 끝이에요' : '주제랑 <b>상관없는 대답</b>이면 🙅 땡! 을 눌러요 (친구들 절반 넘게 땡이면 무효)';
  else if (st.phase === 'judge') {
    var okN = 0; for (var j = 0; j < st.ans.length; j++) { if (fvVoid(st, j)) break; okN++; }
    tip = (okN === 5 ? '🎉 <b>퍼펙트!</b> ' : (st.fail === 'time' ? '⏰ 박자를 놓쳤어요! ' : '')) + '지금 인정되는 대답 <b>' + okN + '개</b> → <b>+' + (okN + (okN === 5 ? 3 : 0)) + '점</b> · 땡 판정 마감까지 잠깐!';
  }
  document.getElementById('fv-tip').innerHTML = tip;
  document.getElementById('fv-tip').style.display = tip ? '' : 'none';
  var inRow = document.getElementById('fv-inrow'), showIn = st.phase === 'play' && amCur;
  if (showIn && inRow.style.display === 'none') { inRow.style.display = ''; setTimeout(function () { document.getElementById('fv-input').focus(); }, 30); }
  else if (!showIn) inRow.style.display = 'none';
  if (showIn) {
    var inp = document.getElementById('fv-input'), ph = fvNeed(st.step) + '글자 ' + (FV_TOPICS[st.topic] || ['', ''])[1] + '!';
    if (inp.placeholder !== ph) { inp.placeholder = ph; fvInputChanged(); }
  }
  /* 지난 기록 */
  var hs = (st.hist || []).slice().reverse().map(function (h) {
    var t = FV_TOPICS[h.topic] || ['', ''];
    return '<div class="fv-h"><b>' + esc(st.names[h.pid] || '?') + '</b><span class="fv-h-t">' + t[0] + ' ' + esc(t[1]) + '</span><span class="fv-h-a">' +
      h.ans.map(function (a) { return '<em' + (a.x ? ' class="x"' : '') + '>' + esc(a.v) + '</em>'; }).join('') + (h.fail === 'time' ? '<em class="x">⏰</em>' : '') +
      '</span><span class="fv-h-p">+' + h.pts + '</span></div>';
  }).join('');
  var hEl2 = document.getElementById('fv-hist');
  if (hEl2.getAttribute('data-h') !== hs) { hEl2.innerHTML = hs; hEl2.setAttribute('data-h', hs); }
  document.getElementById('fv-hist-wrap').style.display = hs ? '' : 'none';
  /* 소리 */
  var sig = st.turnId + ':' + (st.ans || []).length + ':' + st.phase;
  if (fvRender.sig !== sig) {
    if (fvRender.sig && typeof mmSound === 'function') {
      if (st.phase === 'judge' && st.fail) mmSound('wrong');
      else if ((st.ans || []).length) mmSound('catch');
    }
    fvRender.sig = sig;
  }
  /* 결과 */
  var res = document.getElementById('fv-result');
  if (st.phase === 'end') {
    res.style.display = '';
    if (res.getAttribute('data-g') !== String(st.gameId)) {
      res.setAttribute('data-g', st.gameId);
      var rows = st.order.slice().sort(function (a, b) { return (st.score[b] || 0) - (st.score[a] || 0); });
      if (typeof celebrateWin === 'function' && (st.score[rows[0]] || 0) > 0) celebrateWin('five:' + st.gameId, rows.filter(function (p) { return st.score[p] === st.score[rows[0]]; }).map(function (p) { return st.names[p]; }), '54321 게임 · ' + st.score[rows[0]] + '점');
      renderRankBoard('fv-result-rank', rows.map(function (pid) { return { name: st.names[pid] || '?', isMe: pid === me_, label: (st.score[pid] || 0) + '점' }; }));
    }
    document.getElementById('fv-restart').style.display = isHost ? '' : 'none';
  } else res.style.display = 'none';
  fvRenderTimer();
}
function fvRenderTimer() {
  var st = FV_STATE, bar = document.getElementById('fv-bar'), num = document.getElementById('fv-bar-num');
  if (!st || !bar) return;
  if (st.phase !== 'play') { bar.style.width = st.phase === 'judge' ? Math.max(0, (st.judgeEnd - Date.now()) / FV_JUDGE_MS * 100).toFixed(1) + '%' : '0%'; bar.classList.remove('hurry'); bar.classList.toggle('judge', st.phase === 'judge'); num.textContent = ''; return; }
  bar.classList.remove('judge');
  var left = Math.max(0, st.stepEnd - Date.now()), total = FV_BEATS[st.step] * 1000;
  bar.style.width = (left / total * 100).toFixed(1) + '%';
  bar.classList.toggle('hurry', left < 3000);
  num.textContent = (left / 1000).toFixed(1);
}
