/* ---------------- 🙈 모른 채 설명하기 (온라인, 3~10명) ----------------
   차례가 된 한 명만 제시어를 못 보고, 나머지는 모두 화면에서 제시어를 봐요.
   친구들이 말로 질문을 던지면("그거 어디서 사?", "하루에 몇 번 써?") 모르는 사람이 아는 척 그럴듯하게 대답해요.
   감이 와서 맞히면 친구들이 ⭕ 맞혔어요! → 1점, 바로 다음 제시어. 너무 어려우면 ⏭ 패스.
   제한 시간이 끝나면 다음 사람 차례, 모두 한 번씩 하면 끝!
   - 방 공용 상태 roomKey('blind'): 방장만 씀
   - 내 버튼 누름 roomKey('bl_'+내id) = { gameId, s, act, ws } : 나만 씀 → 방장이 읽어서 처리 */
var BL_MIN = 3, BL_MAX = 10, BL_GAP_MS = 3500;
var BL_TIMES = [60, 90, 120];
var BL_WORDS = [
  '개사료', '수갑', '관장약', '변비약', '틀니', '코딱지', '방귀', '무좀약', '가발', '요강', '똥침', '엉덩이 주사',
  '대장 내시경', '좌약', '치질 방석', '탈모 샴푸', '발냄새', '콧털 가위', '귀지', '비듬', '여드름 패치', '입냄새', '겨드랑이 땀', '뱃살',
  '이중턱', '때밀이 수건', '뚫어뻥', '막힌 변기', '비데', '성인용 기저귀', '틀니 세정제', '쥐덫', '바퀴벌레', '구더기', '끈끈이', '파리채',
  '모기향', '살충제', '쥐약', '전기충격기', '전자발찌', '죄수복', '교도소 밥', '몽타주', '거짓말 탐지기', '압수수색', '보석금', '경찰차 뒷자리',
  '지명수배 전단', '유치장', '사채업자', '압류 딱지', '보이스피싱', '다단계', '로또 꽝', '비트코인 폭락', '신용불량자', '카드 연체', '세무조사', '주차 딱지',
  '음주측정기', '보복운전', '숙취해소제', '해장국', '소주병', '군대 건빵', '화생방', '유격 훈련', '짬밥', '군대리아', '불침번', '전역증',
  '말년 병장', '이등병 편지', '이혼 서류', '위자료', '시댁', '전남친', '양다리', '고백 공격', '읽씹', '흑역사', '번데기', '산낙지',
  '홍어', '청국장', '개구리 뒷다리', '선지 해장국', '엄마 등짝 스매싱', '회초리', '반성문', '학생주임', '교무실 호출', '단톡방 강퇴', '악플', '관종',
  '제모 크림', '다리털', '가슴털', '코털', '사랑니 발치', '수면 내시경', '찜질방 계란', '목욕탕 바나나우유', '때 미는 아저씨', '알몸 사우나', '공중화장실', '휴지 없는 화장실',
  '설사', '급똥', '배탈', '체한 날', '부장님 잔소리', '회식 2차', '유통기한 지난 우유', '곰팡이 핀 빵', '냉장고 속 반찬통', '음식물 쓰레기', '좀비', '귀신 들린 인형',
  '저승사자', '무당', '방귀 쿠션', '똥 모양 젤리', '변기 모양 컵', '털 뭉치', '대머리 가발', '코주부 안경', '할머니 내복', '빤스', '배꼽티', '쫄쫄이',
  '겨털', '똥꼬', '방귀 냄새', '발가락 때', '콧물', '트림', '오줌싸개', '이불에 지도', '팬티 고무줄', '늘어난 런닝', '틀니 빠짐', '가발 벗겨짐',
  '똥 밟음', '개똥', '비둘기 똥', '멀미 봉투', '필름 끊김', '노상방뇨', '탈옥', '전과자', '벌금 고지서', '남은 짜장면', '곱등이', '지렁이',
  '거머리', '똥파리', '하수구', '정화조', '재래식 화장실', '항문외과', '사마귀', '다래끼', '코피', '고름', '발뒤꿈치 각질', '손톱 때',
  '배꼽 때', '엉덩이 뾰루지', '겨드랑이 냄새', '입 냄새 제거제', '코털 삐져나옴', '바지 지퍼 열림', '방귀 참기', '변기 막힘', '엉덩이 낀 바지', '할아버지 메리야스', '사우나 아저씨 배', '목욕탕 때 국물',
  '대변 검사', '소변 검사통', '썩은 이', '생선 눈알', '돼지 코', '소 혓바닥', '번개탄', '압력밥솥 폭발', '카톡 감옥', '흑염룡', '중2병', '오글거리는 손편지',
  '엄마 몰래 본 성적표', '빨간 줄 성적표', '교장선생님 훈화', '담임 쌤 화남', '혼자 웃는 사람', '지하철 쩍벌남', '엘리베이터 방귀'
];

var BL_POLL = null, BL_HOST = null, BL_TICK = null, BL_STATE = null, BL_HOST_BUSY = false;
var BL_MY = { gameId: null, s: 0 }, BL_TIME_PICK = 90;

function blKey() { return roomKey('blind'); }
function blMyKey() { return roomKey('bl_' + myPlayerId); }
function blIsHost() { return myPlayerId === roomHostId; }
function blCur(st) { return st && st.order ? st.order[st.turn] : null; }

function stopBlindGame() {
  clearInterval(BL_POLL); BL_POLL = null;
  clearInterval(BL_HOST); BL_HOST = null;
  clearInterval(BL_TICK); BL_TICK = null;
}

function startBlindGame() {
  stopBlindGame();
  BL_STATE = null; BL_MY = { gameId: null, s: 0 };
  var n = (roomPlayersList || []).length, err = document.getElementById('bl-error');
  if (n < BL_MIN || n > BL_MAX) {
    err.style.display = ''; err.textContent = '모른 채 설명하기는 ' + BL_MIN + '~' + BL_MAX + '명이 필요해요. 지금 ' + n + '명이에요.';
    document.getElementById('bl-main').style.display = 'none'; return;
  }
  err.style.display = 'none'; document.getElementById('bl-main').style.display = '';
  blPoll();
  BL_POLL = setInterval(blPoll, 500);
  BL_TICK = setInterval(function () { if (BL_STATE) blRenderTimer(BL_STATE); }, 200);
  if (blIsHost()) BL_HOST = setInterval(blHostTick, 400);
}

/* ---- 방장 ---- */
function blHostNew(sec) {
  var order = shuffleArray((roomPlayersList || []).map(function (p) { return p.id; })), names = {};
  (roomPlayersList || []).forEach(function (p) { names[p.id] = p.name; });
  var deck = shuffleArray(BL_WORDS.slice());
  var st = { gameId: Date.now(), phase: 'gap', order: order, names: names, turn: 0, sec: sec || 90, deck: deck, word: deck.pop(), ws: 1,
    scores: {}, got: [], seen: {}, until: Date.now() + BL_GAP_MS, endAt: 0 };
  order.forEach(function (p) { st.scores[p] = 0; });
  return DBset(blKey(), st).then(function () { BL_STATE = st; blRender(st); });
}
function blHostStart() { if (blIsHost()) blHostNew(BL_TIME_PICK); }
function blNextWord(st) {
  if (!st.deck.length) st.deck = shuffleArray(BL_WORDS.slice());
  st.word = st.deck.pop(); st.ws++;
}
function blHostTick() {
  if (!blIsHost() || BL_HOST_BUSY) return;
  BL_HOST_BUSY = true;
  DBget(blKey()).then(function (st) {
    if (!st || !st.order || st.phase === 'end' || st.phase === 'setup') { BL_HOST_BUSY = false; return; }
    return DBgetPrefix('bl_', st.order).then(function (all) {
      var now = Date.now(), ch = false;
      /* 버튼 누름 처리: 지금 제시어(ws)에 대한 것만, 한 번씩 */
      if (st.phase === 'play') {
        var cur = blCur(st);
        st.order.forEach(function (pid) {
          var m = all[pid];
          if (!m || m.gameId !== st.gameId || (st.seen[pid] || 0) >= m.s) return;
          st.seen[pid] = m.s; ch = true;
          if (pid === cur || m.ws !== st.ws) return;
          if (m.act === 'ok') { st.scores[cur] = (st.scores[cur] || 0) + 1; st.got.push({ w: st.word, ok: 1, p: cur }); st.flash = { k: 'ok', w: st.word, at: now }; blNextWord(st); }
          else if (m.act === 'pass') { st.got.push({ w: st.word, ok: 0, p: cur }); st.flash = { k: 'pass', w: st.word, at: now }; blNextWord(st); }
        });
      }
      /* 시간 흐름 */
      if (st.phase === 'gap' && now >= st.until) { st.phase = 'play'; st.endAt = now + st.sec * 1000; ch = true; }
      else if (st.phase === 'play' && now >= st.endAt) {
        st.got.push({ w: st.word, ok: 0, p: blCur(st), late: 1 });
        st.flash = { k: 'time', w: st.word, at: now };
        if (st.turn + 1 >= st.order.length) st.phase = 'end';
        else { st.turn++; st.phase = 'gap'; st.until = now + BL_GAP_MS; blNextWord(st); }
        ch = true;
      }
      if (ch) return DBset(blKey(), st).then(function () { BL_STATE = st; blRender(st); });
    });
  }).then(function () { BL_HOST_BUSY = false; }, function () { BL_HOST_BUSY = false; });
}
function blHostRestart() { if (blIsHost()) DBset(blKey(), null).then(function () { BL_STATE = null; blRender(null); }); }

/* ---- 버튼 ---- */
function blAct(act) {
  var st = BL_STATE;
  if (!st || st.phase !== 'play' || blCur(st) === myPlayerId) return;
  if (BL_MY.gameId !== st.gameId) BL_MY = { gameId: st.gameId, s: 0 };
  BL_MY.s++;
  DBset(blMyKey(), { gameId: st.gameId, s: BL_MY.s, act: act, ws: st.ws });
  /* 누른 느낌 바로: 버튼 잠깐 잠그기 (같은 제시어에 두 번 안 눌리게) */
  document.querySelectorAll('#bl-actions button').forEach(function (b) { b.disabled = true; });
  blRender.lockWs = st.ws;
}
function blPickTime(sec) {
  BL_TIME_PICK = sec;
  document.querySelectorAll('#bl-setup .bl-time').forEach(function (b) { b.classList.toggle('on', +b.getAttribute('data-s') === sec); });
}

/* ---- 화면 ---- */
function blPoll() {
  DBget(blKey()).then(function (st) {
    if (!document.getElementById('blind').classList.contains('active')) return;
    BL_STATE = st;
    blRender(st);
  });
}
function blRender(st) {
  var $ = function (id) { return document.getElementById(id); };
  var host = blIsHost();
  var setup = !st || !st.order;
  $('bl-setup').style.display = setup ? '' : 'none';
  $('bl-stage').style.display = setup || st.phase === 'end' ? 'none' : '';
  $('bl-end').style.display = !setup && st.phase === 'end' ? '' : 'none';
  if (setup) {
    $('bl-setup-host').style.display = host ? '' : 'none';
    $('bl-setup-wait').style.display = host ? 'none' : '';
    return;
  }
  var cur = blCur(st), meBlind = cur === myPlayerId, curName = esc(st.names[cur] || '?');
  /* 사람 줄 */
  var ppl = st.order.map(function (pid) {
    return '<div class="bl-p' + (pid === cur ? ' on' : '') + (pid === myPlayerId ? ' me' : '') + '">' + (pid === cur ? '<i>🙈</i>' : '') +
      '<b>' + esc(st.names[pid] || '?') + '</b><span>' + (st.scores[pid] || 0) + '점</span></div>';
  }).join('');
  if ($('bl-people').getAttribute('data-h') !== ppl) { $('bl-people').innerHTML = ppl; $('bl-people').setAttribute('data-h', ppl); }
  if (st.phase === 'end') {
    var rows = st.order.slice().sort(function (a, b) { return (st.scores[b] || 0) - (st.scores[a] || 0); });
    renderRankBoard('bl-rank', rows.map(function (pid) { return { name: st.names[pid] || '?', isMe: pid === myPlayerId, label: (st.scores[pid] || 0) + '개 맞힘' }; }));
    $('bl-log').innerHTML = (st.got || []).map(function (g) { return '<span class="' + (g.ok ? 'ok' : '') + '">' + (g.ok ? '⭕ ' : '') + esc(g.w) + '</span>'; }).join('');
    $('bl-restart').style.display = host ? '' : 'none';
    var top = rows[0];
    if (top && typeof celebrateWin === 'function') celebrateWin('blind:' + st.gameId, [st.names[top]], '모른 채 설명하기');
    return;
  }
  /* 제시어 카드 */
  var card = $('bl-card'), sig = st.phase + ':' + st.ws + ':' + (meBlind ? 1 : 0);
  if (card.getAttribute('data-s') !== sig) {
    card.setAttribute('data-s', sig);
    if (st.phase === 'gap') {
      card.className = 'bl-card gap';
      card.innerHTML = '<small>다음 차례</small><div class="bl-who">🙈 ' + curName + '</div><em>' + (meBlind ? '내 차례예요! 제시어는 나만 못 봐요' : curName + '님만 제시어를 못 봐요') + '</em>';
    } else if (meBlind) {
      card.className = 'bl-card blind flip';
      card.innerHTML = '<div class="bl-q">?</div><b>제시어가 안 보여요!</b><em>친구들 질문에 아는 척 대답하다가 감이 오면 말로 맞혀 봐요</em>';
    } else {
      card.className = 'bl-card word flip';
      card.innerHTML = '<small>제시어</small><div class="bl-word">' + esc(st.word) + '</div><em>' + curName + '님한테 질문해 봐요 · 정답은 말하면 안 돼요 🤫</em>';
    }
  }
  /* 버튼 */
  var showAct = st.phase === 'play' && !meBlind;
  $('bl-actions').style.display = showAct ? '' : 'none';
  if (showAct && blRender.lockWs !== st.ws) document.querySelectorAll('#bl-actions button').forEach(function (b) { b.disabled = false; });
  $('bl-blindtip').style.display = st.phase === 'play' && meBlind ? '' : 'none';
  /* 맞힘/패스 알림 */
  var f = st.flash, fe = $('bl-flash');
  if (f && Date.now() - f.at < 1600 && fe.getAttribute('data-at') !== String(f.at)) {
    fe.setAttribute('data-at', f.at);
    fe.className = 'bl-flash show ' + f.k;
    fe.innerHTML = f.k === 'ok' ? '⭕ 정답! <b>' + esc(f.w) + '</b>' : f.k === 'pass' ? '⏭ 패스 · <b>' + esc(f.w) + '</b>였어요' : '⏰ 시간 끝! <b>' + esc(f.w) + '</b>였어요';
    clearTimeout(blRender.ft); blRender.ft = setTimeout(function () { fe.className = 'bl-flash'; }, 1500);
    if (f.k === 'ok' && typeof playGoodSound === 'function') playGoodSound();
  }
  blRenderTimer(st);
}
function blRenderTimer(st) {
  var el = document.getElementById('bl-timer'), bar = document.getElementById('bl-bar');
  if (!st || !st.order || st.phase === 'end') return;
  var now = Date.now();
  if (st.phase === 'gap') { el.textContent = '⏳ ' + Math.max(0, Math.ceil((st.until - now) / 1000)); bar.style.width = '100%'; bar.className = 'bl-bar'; return; }
  var left = Math.max(0, st.endAt - now);
  el.textContent = '⏱ ' + Math.ceil(left / 1000) + '초';
  bar.style.width = (left / (st.sec * 1000) * 100) + '%';
  bar.className = 'bl-bar' + (left < 10000 ? ' hurry' : '');
}
