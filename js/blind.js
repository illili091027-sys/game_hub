/* ---------------- 모른 채 설명하기 (온라인, 2~8명) ----------------
   돌아가면서 한 명이 '설명하는 사람'이 돼요. 설명하는 사람만 물건을 못 보고, 나머지는 다 봐요.
   친구들이 "그거 어디에 써요?" 같은 질문을 던지면, 설명하는 사람은 뭔지도 모른 채 그럴듯하게 대답해요.
   엉뚱한 대답에 다 같이 웃다가, 감이 오면 '정답 외치기'(한 판에 3번)!
   - 방 공용 상태 roomKey('blind'): 방장만 씀
   - 내 메시지 roomKey('bl_'+내id): 나만 씀 → 방장이 모아서 채팅 기록에 넣어요 */
var BL_MIN = 2, BL_MAX = 8, BL_TURN_S = 100, BL_GUESSES = 3, BL_GAP_MS = 4000;
var BL_EMOJI = {
  강아지: '🐶', 고양이: '🐱', 토끼: '🐰', 코끼리: '🐘', 기린: '🦒', 사자: '🦁', 호랑이: '🐯', 펭귄: '🐧', 돼지: '🐷', 거북이: '🐢', 상어: '🦈', 고래: '🐳', 문어: '🐙', 뱀: '🐍', 개구리: '🐸', 나비: '🦋', 달팽이: '🐌', 오리: '🦆', 닭: '🐔', 부엉이: '🦉', 원숭이: '🐵', 판다: '🐼', 곰: '🐻', 말: '🐴', 소: '🐮', 양: '🐑', 하마: '🦛', 악어: '🐊', 캥거루: '🦘', 다람쥐: '🐿️', 햄스터: '🐹', 앵무새: '🦜', 낙타: '🐫', 얼룩말: '🦓', 공작새: '🦚', 박쥐: '🦇', 해파리: '🪼', 오징어: '🦑', 거미: '🕷️',
  사과: '🍎', 바나나: '🍌', 수박: '🍉', 딸기: '🍓', 포도: '🍇', 피자: '🍕', 햄버거: '🍔', 라면: '🍜', 김밥: '🍙', 떡볶이: '🌶️', 치킨: '🍗', 아이스크림: '🍦', 케이크: '🎂', 초콜릿: '🍫', 만두: '🥟', 도넛: '🍩', 샌드위치: '🥪', 스파게티: '🍝', 초밥: '🍣', 감자튀김: '🍟', 핫도그: '🌭', 팥빙수: '🍧', 탕후루: '🍡', 우동: '🍲', 계란말이: '🍳', 붕어빵: '🐟',
  연필: '✏️', 지우개: '🧽', 가위: '✂️', 시계: '⏰', 안경: '👓', 우산: '☂️', 모자: '🧢', 신발: '👟', 양말: '🧦', 가방: '🎒', 휴대폰: '📱', 컴퓨터: '💻', 텔레비전: '📺', 냉장고: '🧊', 선풍기: '🌀', 침대: '🛏️', 의자: '🪑', 거울: '🪞', 칫솔: '🪥', 수건: '🧺', 베개: '🛌', 열쇠: '🔑', 지갑: '👛', 카메라: '📷', 헤드폰: '🎧', 자전거: '🚲', 풍선: '🎈', 인형: '🧸', 공책: '📓', 달력: '📅', 손전등: '🔦', 리모컨: '🎮', 킥보드: '🛴', 필통: '🖊️', 치약: '🦷', 이불: '🛏️', 에어컨: '❄️', 세탁기: '🫧', 전자레인지: '♨️', 책상: '🗄️'
};
/* 물건 위주로, 동물 · 음식도 조금 */
var BL_CATS = {
  thing: { name: '✏️ 물건', words: null },
  food: { name: '🍕 음식', words: null },
  animal: { name: '🐶 동물', words: null },
  mix: { name: '🎲 랜덤 (물건 · 음식)', words: null }
};
var BL_ASK = ['그거 어디에 써요?', '보통 어디에 있어요?', '크기는 어느 정도예요?', '무슨 색이에요?', '얼마쯤 해요?', '하루에 몇 번 써요?', '처음 써 본 게 언제예요?', '없으면 어떻게 돼요?', '냄새는 어때요?', '누구한테 선물하고 싶어요?', '집에 몇 개 있어요?', '그거랑 무슨 추억 있어요?'];
var BL_REACT = ['😂 ㅋㅋㅋㅋ', '🔥 가까워요!', '🧊 완전 멀어요', '😮 오 비슷해요', '🙅 그건 아니에요'];

var BL_POLL = null, BL_HOST = null, BL_TICK = null, BL_STATE = null, BL_HOST_BUSY = false;
var BL_MY = { gameId: null, msgs: [], s: 0 }, BL_GUESS_MODE = false;

function blKey() { return roomKey('blind'); }
function blMyKey() { return roomKey('bl_' + myPlayerId); }
function blIsHost() { return myPlayerId === roomHostId; }
function blNorm(s) { return String(s || '').replace(/\s+/g, '').toLowerCase(); }
function blEmoji(w) { return BL_EMOJI[w] || '🎁'; }
function blPool(cat) {
  if (typeof YG_CATS === 'undefined') return Object.keys(BL_EMOJI);
  if (cat === 'mix') return YG_CATS.thing.words.concat(YG_CATS.food.words);   /* 랜덤: 물건 + 음식 (동물은 빼요) */
  return YG_CATS[cat].words.slice();
}

function stopBlindGame() {
  clearInterval(BL_POLL); BL_POLL = null;
  clearInterval(BL_HOST); BL_HOST = null;
  clearInterval(BL_TICK); BL_TICK = null;
}
function startBlindGame() {
  stopBlindGame();
  BL_STATE = null; BL_MY = { gameId: null, msgs: [], s: 0 }; BL_GUESS_MODE = false;
  document.getElementById('bl-feed').innerHTML = '';
  var n = (roomPlayersList || []).length, err = document.getElementById('bl-error');
  if (n < BL_MIN || n > BL_MAX) {
    err.style.display = ''; err.textContent = '모른 채 설명하기는 ' + BL_MIN + '~' + BL_MAX + '명이 필요해요. 지금 ' + n + '명이에요.';
    document.getElementById('bl-main').style.display = 'none';
    return;
  }
  err.style.display = 'none';
  document.getElementById('bl-main').style.display = '';
  document.getElementById('bl-ask').innerHTML = BL_ASK.map(function (q) { return '<button class="bl-chip" onclick="blQuick(this.textContent)">' + esc(q) + '</button>'; }).join('');
  document.getElementById('bl-react').innerHTML = BL_REACT.map(function (q) { return '<button class="bl-chip react" onclick="blQuick(this.textContent)">' + esc(q) + '</button>'; }).join('');
  var starter = blIsHost() ? blHostInit() : Promise.resolve();
  starter.then(function () {
    blPoll();
    BL_POLL = setInterval(blPoll, 500);
    BL_TICK = setInterval(blRenderTimer, 200);
    if (blIsHost()) BL_HOST = setInterval(blHostTick, 500);
  });
}

/* ---- 방장 ---- */
function blHostInit() {
  var order = shuffleArray((roomPlayersList || []).map(function (p) { return p.id; }));
  var names = {}, score = {};
  (roomPlayersList || []).forEach(function (p) { names[p.id] = p.name; score[p.id] = 0; });
  var st = { gameId: Date.now(), order: order, names: names, score: score, phase: 'setup', feed: [], seen: {}, nid: 0, rv: 0, turn: -1, laps: order.length <= 3 ? 2 : 1, done: 0, used: [] };
  return DBset(blKey(), st).then(function () { BL_STATE = st; blRender(); });
}
function blHostRestart() { if (blIsHost()) blHostInit(); }
function blPickCat(cat) {
  if (!blIsHost() || !BL_STATE || BL_STATE.phase !== 'setup') return;
  var st = BL_STATE;
  st.cat = cat; st.catName = BL_CATS[cat].name;
  st.pool = shuffleArray(blPool(cat));
  st.feed.push({ k: 's', v: '📢 주제는 「' + st.catName + '」! 설명하는 사람만 물건을 못 봐요 🙈' });
  blHostNext(st);
  DBset(blKey(), st).then(blRender);
}
/* 다음 설명하는 사람 + 새 물건 */
function blHostNext(st) {
  var here = {};
  (roomPlayersList || []).forEach(function (p) { here[p.id] = 1; });
  var total = st.order.length * st.laps;
  while (st.done < total) {
    st.turn = (st.turn + 1) % st.order.length;
    if (here[st.order[st.turn]]) break;
    st.done++;
  }
  if (st.done >= total) { st.phase = 'end'; st.word = null; st.feed.push({ k: 's', v: '🎉 게임 끝! 점수를 확인해요' }); return; }
  st.phase = 'play';
  st.word = st.pool.length ? st.pool.shift() : '연필';
  st.left = BL_GUESSES; st.lastAsk = null;
  st.turnEnd = Date.now() + BL_TURN_S * 1000;
  st.feed.push({ k: 'turn', pid: st.order[st.turn], v: (st.done + 1) + ' / ' + total });
}
/* 한 판 끝: 정답 공개 → 잠깐 쉬고 다음 사람 */
function blHostReveal(st, ok, by) {
  st.phase = 'reveal'; st.revealEnd = Date.now() + BL_GAP_MS;
  st.feed.push({ k: 'r', v: st.word, ok: ok ? 1 : 0, pid: st.order[st.turn], by: by || null });
  st.done++;
}
/* 🤖 채점봇: 설명하는 사람의 대답이 (숨은 물건에 비춰) 얼마나 말이 되는지 0~2점
   - 숨은 물건의 종류(음식 · 동물 · 물건)에 어울리는 말이면 +1, 다른 종류 말이면 -0.5
   - 생김새 · 쓰임을 설명하는 말 +0.5, 질문에 바로 답했으면 +0.5, 충분히 길면 +0.5
   - 숨은 낱말과 같은 글자가 들어 있으면 +1 (거의 맞힌 거나 다름없어요!)  · 한 차례 최대 BL_RATE_CAP점 */
var BL_KW = {
  food: ['먹', '맛', '달', '짜', '맵', '매워', '시큼', '새콤', '고소', '배고', '배불', '식당', '요리', '냉장고', '간식', '부엌', '데우', '굽', '구워', '끓', '씹', '마시', '그릇', '접시', '숟가락', '젓가락', '살찌', '칼로리', '맛있', '디저트', '반찬', '밥', '국물', '튀기', '배달'],
  animal: ['동물', '털', '다리', '꼬리', '울어', '울음', '짖', '키우', '동물원', '먹이', '날개', '헤엄', '수영', '뛰어', '물어', '새끼', '야생', '사냥', '숲', '바다', '산에', '귀엽', '애완', '반려', '발톱', '이빨', '알을', '살아', '기어', '날아'],
  thing: ['쓰', '써', '사용', '집에', '방에', '책상', '손으로', '들고', '가방', '학교', '회사', '가게', '사요', '샀', '전기', '버튼', '고장', '플라스틱', '쇠', '나무로', '종이', '유리', '넣', '꺼내', '충전', '켜', '끄', '닫', '열어', '도구', '물건']
};
var BL_DESC = ['크', '작', '색', '동그', '둥글', '네모', '길', '짧', '무거', '가벼', '부드', '딱딱', '말랑', '뾰족', '반짝', '하얀', '빨간', '노란', '초록', '파란', '검은', '냄새', '소리', '차가', '뜨거', '따뜻', '비싸', '싸요', '많이', '매일', '자주'];
var BL_VERDICT = ['🤨 음… 잘 모르겠어요', '🙂 그럴듯해요', '💯 완전 말 돼요'];
function blWordCat(w) {
  if (typeof YG_CATS !== 'undefined') { if (YG_CATS.food && YG_CATS.food.words.indexOf(w) >= 0) return 'food'; if (YG_CATS.animal && YG_CATS.animal.words.indexOf(w) >= 0) return 'animal'; }
  return 'thing';
}
function blBotJudge(st, fe) {
  var t = String(fe.v || '').replace(/\s+/g, ''), w = st.word || '', raw = 0;
  if (t.length >= 3 && w) {
    var cat = blWordCat(w), has = function (list) { return list.some(function (k) { return t.indexOf(k) >= 0; }); };
    if (has(BL_KW[cat])) raw += 1;
    Object.keys(BL_KW).forEach(function (c) { if (c !== cat && has(BL_KW[c]) && !has(BL_KW[cat])) raw -= 0.5; });
    if (has(BL_DESC)) raw += 0.5;
    if (t.length >= 8) raw += 0.5;
    var last = null; for (var i = st.feed.length - 1; i >= 0 && i >= st.feed.length - 3; i--) { if (st.feed[i].k === 'q') { last = st.feed[i]; break; } if (st.feed[i].k === 'd') break; }
    if (last) raw += 0.5;
    if (w.split('').some(function (ch) { return t.indexOf(ch) >= 0; })) raw += 1;
  }
  var want = raw >= 2 ? 2 : raw >= 1 ? 1 : 0, used = 0;
  st.feed.forEach(function (g) { if (g.k === 'd' && g.pid === fe.pid && g.t === fe.t) used += g.pts || 0; });
  fe.pts = Math.max(0, Math.min(want, BL_RATE_CAP - used)); fe.bot = want;
  if (fe.pts) st.score[fe.pid] = (st.score[fe.pid] || 0) + fe.pts;
}
/* (예전) 친구 평가 방식 — 지금은 쓰지 않아요 */
var BL_RATE_CAP = 6;
function blRecalc(st, f) {
  var others = Math.max(1, st.order.length - 1), sum = 0;
  Object.keys(f.rt).forEach(function (k) { sum += f.rt[k]; });
  var want = Math.round(sum / others * 2) / 2;   /* 0, 0.5 … 2 → 반올림 */
  want = Math.round(want);
  var used = 0;
  st.feed.forEach(function (g) { if (g !== f && g.k === 'd' && g.pid === f.pid && g.t === f.t) used += g.pts || 0; });
  var pts = Math.max(0, Math.min(want, BL_RATE_CAP - used)), dlt = pts - (f.pts || 0);
  if (dlt) { f.pts = pts; st.score[f.pid] = (st.score[f.pid] || 0) + dlt; }
  st.rv = (st.rv || 0) + 1;
}
/* 설명하는 사람이 못 보게: 채팅에 정답이 그대로 나오면 가려요 */
function blMask(st, text) {
  var w = st.word; if (!w || st.phase !== 'play') return text;
  var re = new RegExp(w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').split('').join('\\s*'), 'gi');
  return String(text).replace(re, function (m) { return '🤐'.repeat(Math.min(4, m.replace(/\s/g, '').length)); });
}
function blHostTick() {
  if (!blIsHost() || BL_HOST_BUSY || !BL_STATE) return;
  if (!document.getElementById('blind').classList.contains('active')) return;
  BL_HOST_BUSY = true;
  var st0 = BL_STATE;
  DBgetPrefix('bl_', st0.order).then(function (all) {
    BL_HOST_BUSY = false;
    var st = BL_STATE;
    if (!st || st.gameId !== st0.gameId || st.phase === 'setup') return;
    var changed = false, now = Date.now(), d = st.order[st.turn];
    st.order.forEach(function (pid) {
      var m0 = all[pid];
      if (!m0 || m0.gameId !== st.gameId || !m0.msgs) return;
      var seen = st.seen[pid] || 0;
      m0.msgs.forEach(function (m) {
        if (m.s <= seen) return;
        seen = m.s;
        if (m.k === 'chat') {
          var isD = st.phase === 'play' && pid === d;
          var v = String(m.v).slice(0, 80);
          var fe = { pid: pid, k: isD ? 'd' : 'q', v: isD || st.phase !== 'play' ? v : blMask(st, v) };
          if (isD) { fe.id = st.nid = (st.nid || 0) + 1; fe.t = st.done; blBotJudge(st, fe); }
          st.feed.push(fe);
          if (!isD && st.phase === 'play' && !/^[😂🔥🧊😮🙅]/.test(v)) st.lastAsk = pid;
          changed = true;
        } else if (m.k === 'guess' && st.phase === 'play' && pid === d && st.left > 0) {
          var ok = blNorm(m.v) === blNorm(st.word);
          st.left--;
          st.feed.push({ pid: pid, k: 'g', v: String(m.v).slice(0, 30), ok: ok ? 1 : 0, left: st.left });
          if (ok) {
            var fast = st.turnEnd - now > (BL_TURN_S - 40) * 1000;
            st.score[pid] = (st.score[pid] || 0) + 3 + (fast ? 1 : 0);
            if (st.lastAsk && st.lastAsk !== pid) st.score[st.lastAsk] = (st.score[st.lastAsk] || 0) + 1;
            blHostReveal(st, true, st.lastAsk);
          } else if (st.left <= 0) blHostReveal(st, false);
          changed = true;
        } else if (m.k === 'rate' && m.v && typeof m.v === 'object') {
          /* 설명하는 사람의 대답이 얼마나 말이 되는지 친구들이 매겨요 */
          var tf = st.feed.filter(function (f) { return f.k === 'd' && f.id === m.v.id; })[0];
          if (tf && tf.pid !== pid) { var rv = Math.max(0, Math.min(2, +m.v.v || 0)); if (rv) tf.rt[pid] = rv; else delete tf.rt[pid]; blRecalc(st, tf); changed = true; }
        } else if (m.k === 'pass' && st.phase === 'play' && pid === d) {
          blHostReveal(st, false); changed = true;
        }
      });
      st.seen[pid] = seen;
    });
    var here = {};
    (roomPlayersList || []).forEach(function (p) { here[p.id] = 1; });
    if (st.phase === 'play' && (now > st.turnEnd || !here[d])) {
      if (now > st.turnEnd) st.feed.push({ k: 's', v: '⏰ 시간 끝!' });
      blHostReveal(st, false); changed = true;
    }
    if (st.phase === 'reveal' && now > st.revealEnd) { blHostNext(st); changed = true; }
    if (st.feed.length > 150) st.feed = st.feed.slice(-150);
    if (changed) DBset(blKey(), st).then(blRender);
  }, function () { BL_HOST_BUSY = false; });
}

/* ---- 모두 ---- */
function blPoll() {
  if (blIsHost()) { blRender(); return; }
  DBget(blKey()).then(function (st) {
    if (!st || !st.order) return;
    var prev = BL_STATE;
    if (prev && prev.gameId !== st.gameId) { BL_MY = { gameId: null, msgs: [], s: 0 }; document.getElementById('bl-feed').innerHTML = ''; }
    BL_STATE = st;
    blRender();
  });
}
function blSend(kind, v) {
  var st = BL_STATE; if (!st) return;
  if (BL_MY.gameId !== st.gameId) BL_MY = { gameId: st.gameId, msgs: [], s: 0 };
  BL_MY.s++;
  BL_MY.msgs.push({ s: BL_MY.s, k: kind, v: v });
  if (BL_MY.msgs.length > 30) BL_MY.msgs.shift();
  DBset(blMyKey(), { gameId: st.gameId, msgs: BL_MY.msgs.slice() });
}
function blSubmit() {
  var inp = document.getElementById('bl-input'), v = inp.value.trim();
  if (!v || !BL_STATE) return;
  inp.value = '';
  if (BL_GUESS_MODE) { blSetGuess(false); blSend('guess', v); return; }
  blSend('chat', v);
}
function blQuick(v) { blSend('chat', v); }
var BL_MY_RATE = {};
function blRate(id, v) {
  var key = (BL_STATE && BL_STATE.gameId) + ':' + id;
  if (BL_MY_RATE[key] === v) v = 0;   /* 같은 걸 또 누르면 취소 */
  BL_MY_RATE[key] = v; blSend('rate', { id: id, v: v });
  var fe = document.getElementById('bl-feed'); fe.setAttribute('data-n', ''); blRender();
}
function blPass() { if (confirm('이번 물건은 넘길까요? (점수 없음)')) blSend('pass', 1); }
function blSetGuess(on) {
  BL_GUESS_MODE = !!on;
  var inp = document.getElementById('bl-input');
  inp.classList.toggle('guess', BL_GUESS_MODE);
  inp.placeholder = BL_GUESS_MODE ? '📣 이 물건은…? 정답을 외쳐요!' : blPlaceholder(BL_STATE);
  document.getElementById('bl-guess-btn').classList.toggle('on', BL_GUESS_MODE);
  if (BL_GUESS_MODE) inp.focus();
}
function blPlaceholder(st) {
  if (!st || st.phase !== 'play') return '채팅을 입력하세요';
  return st.order[st.turn] === myPlayerId ? '🙈 모르는 채로 그럴듯하게 대답해요!' : '❓ 설명하는 사람에게 질문을 던져요 (정답은 말하면 안 돼요)';
}

/* ---- 화면 ---- */
var BL_COLORS = ['#b14cf0', '#4c8cf0', '#f0a04c', '#4cc38a', '#f06c8c', '#46c4d6', '#c0ca33', '#8d6e63'];
function blRender() {
  var st = BL_STATE;
  if (!st || !document.getElementById('blind').classList.contains('active')) return;
  var me_ = myPlayerId, isHost = blIsHost(), d = st.turn >= 0 ? st.order[st.turn] : null, amD = d === me_;
  /* 위: 친구들 + 점수 */
  var av = st.order.map(function (pid, i) {
    var nm = st.names[pid] || '?', cls = (pid === d && st.phase !== 'end' ? ' turn' : '') + (pid === me_ ? ' me' : '');
    return '<div class="bl-av' + cls + '">' + (pid === d && st.phase !== 'end' ? '<span class="bl-blind">🙈</span>' : '') +
      '<div class="bl-face" style="background:' + BL_COLORS[i % BL_COLORS.length] + '">' + esc(nm.slice(0, 1)) + '</div>' +
      '<div class="bl-name">' + esc(nm) + (pid === me_ ? ' (나)' : '') + '</div><div class="bl-pt">' + (st.score[pid] || 0) + '점</div></div>';
  }).join('');
  var avEl = document.getElementById('bl-avatars');
  if (avEl.getAttribute('data-h') !== av) { avEl.innerHTML = av; avEl.setAttribute('data-h', av); }
  /* 가운데 물건 카드 */
  var card = '';
  if (st.phase === 'setup') card = '<div class="bl-card wait"><div class="bl-card-ic">🎁</div><div class="bl-card-t">' + (isHost ? '주제를 골라주세요!' : '방장이 주제를 고르는 중…') + '</div></div>';
  else if (st.phase === 'play') {
    card = amD
      ? '<div class="bl-card me"><div class="bl-card-ic">❓</div><div class="bl-card-t">내가 설명할 물건은 <b>비밀!</b></div><div class="bl-card-s">친구들 질문에 모르는 채로 대답하다가, 감이 오면 정답 외치기 (남은 기회 ' + st.left + '번)</div></div>'
      : '<div class="bl-card"><div class="bl-card-ic">' + blEmoji(st.word) + '</div><div class="bl-card-t"><b>' + esc(st.word) + '</b></div><div class="bl-card-s"><b>' + esc(st.names[d] || '?') + '</b>님만 몰라요 🙈 질문을 던져서 엉뚱한 대답을 끌어내요!</div></div>';
  } else if (st.phase === 'reveal') {
    var last = (st.feed || []).filter(function (f) { return f.k === 'r'; }).pop() || {};
    card = '<div class="bl-card reveal ' + (last.ok ? 'ok' : 'no') + '"><div class="bl-card-ic">' + blEmoji(last.v) + '</div><div class="bl-card-t">정답은 <b>' + esc(last.v || '') + '</b></div><div class="bl-card-s">' + (last.ok ? '🎉 맞혔어요!' + (last.by ? ' 명질문 +1 → ' + esc(st.names[last.by] || '') : '') : '😵 아쉬워요!') + ' 곧 다음 사람 차례…</div></div>';
  } else card = '<div class="bl-card"><div class="bl-card-ic">🏆</div><div class="bl-card-t">게임 끝!</div></div>';
  var cEl = document.getElementById('bl-cardbox');
  if (cEl.getAttribute('data-h') !== card) { cEl.innerHTML = card; cEl.setAttribute('data-h', card); }
  document.getElementById('bl-setup').style.display = st.phase === 'setup' && isHost ? '' : 'none';
  /* 결과 */
  var res = document.getElementById('bl-result');
  if (st.phase === 'end') {
    res.style.display = '';
    if (res.getAttribute('data-g') !== String(st.gameId)) {
      res.setAttribute('data-g', st.gameId);
      var rows = st.order.slice().sort(function (a, b) { return (st.score[b] || 0) - (st.score[a] || 0); });
      if (typeof celebrateWin === 'function' && (st.score[rows[0]] || 0) > 0) celebrateWin('blind:' + st.gameId, [st.names[rows[0]]], '모른 채 설명하기 · ' + st.score[rows[0]] + '점');
      renderRankBoard('bl-result-rank', rows.map(function (pid) { return { name: st.names[pid] || '?', isMe: pid === me_, label: (st.score[pid] || 0) + '점' }; }));
    }
    document.getElementById('bl-restart').style.display = isHost ? '' : 'none';
  } else res.style.display = 'none';
  /* 채팅 기록 */
  var feed = document.getElementById('bl-feed'), fl = st.feed || [];
  var fk = fl.length + ':' + st.gameId + ':' + (amD ? 1 : 0) + ':' + (st.rv || 0);
  if (feed.getAttribute('data-n') !== fk) {
    var stick = feed.scrollHeight - feed.scrollTop - feed.clientHeight < 60;
    feed.innerHTML = fl.map(function (f) {
      if (f.k === 's') return '<div class="yg-m sys">' + esc(f.v) + '</div>';
      if (f.k === 'turn') return '<div class="bl-turn">🙈 <b>' + esc(st.names[f.pid] || '?') + '</b>님이 설명할 차례 <small>(' + esc(f.v) + ')</small></div>';
      if (f.k === 'r') return '<div class="yg-m guess ' + (f.ok ? 'ok' : 'no') + '">' + blEmoji(f.v) + ' 정답 공개 : 「' + esc(f.v) + '」</div>';
      var nm = esc(st.names[f.pid] || '?'), mine = f.pid === me_;
      if (f.k === 'g') return '<div class="yg-m guess ' + (f.ok ? 'ok' : 'no') + '">📣 <b>' + nm + '</b> 정답 외치기 : 「' + esc(f.v) + '」 → ' + (f.ok ? '정답! 🎉' : '땡! 😵 (남은 기회 ' + f.left + ')') + '</div>';
      var extra = '';
      if (f.k === 'd' && f.id) {
        var rt = f.rt || {}, c1 = 0, c2 = 0; Object.keys(rt).forEach(function (k) { if (rt[k] === 1) c1++; else if (rt[k] === 2) c2++; });
        var myR = BL_MY_RATE[st.gameId + ':' + f.id] || rt[me_] || 0;
        extra = '<div class="bl-rate"><span class="bl-bot">🤖 ' + BL_VERDICT[f.bot || 0] + '</span>' + (f.pts ? '<span class="bl-rp">+' + f.pts + '점</span>' : (f.bot ? '<span class="bl-rc">(이번 차례 최대치)</span>' : '')) + '</div>';
      }
      return '<div class="yg-m ' + (f.k === 'd' ? 'q' : 'a') + (mine ? ' mine' : '') + '"><span class="yg-who">' + (f.k === 'd' ? '🙈 ' : '') + nm + '</span><span class="yg-bub">' + esc(f.v) + '</span>' + extra + '</div>';
    }).join('');
    feed.setAttribute('data-n', fk);
    if (stick || fl.length < 4) feed.scrollTop = feed.scrollHeight;
    var lastF = fl[fl.length - 1];
    if (lastF && (lastF.k === 'g' || lastF.k === 'r') && typeof mmSound === 'function' && blRender.lastG !== fl.length) { blRender.lastG = fl.length; mmSound(lastF.ok ? 'catch' : 'wrong'); }
  }
  /* 아래: 설명하는 사람은 [정답 외치기][넘기기], 나머지는 [질문 칩][반응 칩] */
  var play = st.phase === 'play';
  document.getElementById('bl-d-tools').style.display = play && amD ? '' : 'none';
  document.getElementById('bl-q-tools').style.display = play && !amD ? '' : 'none';
  if (!(play && amD) && BL_GUESS_MODE) blSetGuess(false);
  if (play && amD) document.getElementById('bl-guess-btn').textContent = '📣 정답 외치기 (' + st.left + ')';
  var inp = document.getElementById('bl-input');
  if (!BL_GUESS_MODE) inp.placeholder = blPlaceholder(st);
  blRenderTimer();
}
function blRenderTimer() {
  var st = BL_STATE, bar = document.getElementById('bl-bar'), num = document.getElementById('bl-bar-num');
  if (!st || !bar) return;
  if (st.phase !== 'play') { bar.style.width = '0%'; num.textContent = ''; return; }
  var left = Math.max(0, st.turnEnd - Date.now()), total = BL_TURN_S * 1000;
  bar.style.width = (left / total * 100).toFixed(1) + '%';
  bar.classList.toggle('hurry', left < 15000);
  num.textContent = Math.ceil(left / 1000);
}
