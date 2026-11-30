/* ---------------- 피자가게 사장님 (혼자 하기 · 경영 시뮬레이션) v3 ----------------
   유명 피자집 바로 앞에 작은 피자가게를 연 사장님 이야기.
   손님들은 주문을 이상하게 해요(별명 · 수수께끼 · 빼 달라기 · 반반 · 바삭하게 · 몇 조각).
   - 💵 손님이 낼 금액이 보여요 → 가격으로 재료를 추리할 수 있어요 (기본 도우 $5 + 소스 $1 + 치즈 $1 + 토핑)
   - 😊 기분 게이지: 기다릴수록, '네?' 하고 되물을수록 줄어요. 0이 되면 그냥 가 버려요.
   - 🔥 오븐: 한 번 = 보통, 두 번 = 바삭(웰던), 세 번부터는 타요
   - 🔪 조각: 말이 없으면 6조각. 2 · 4 · 8조각, '자르지 마세요'(통째로)도 있어요
   - 토핑: 한 판 가득 = 18개(반쪽마다 9개), 반반이면 그 반쪽에만 9개
   - 마음에 안 들면 반값만 내거나 전액 환불! 재료비는 그대로 나가요. 하루 끝에 돈이 마이너스면 파산
   - 돈을 모아 상점에서 토핑 해금 · 소스/치즈/토핑 보조 · 오븐 · 인테리어 업그레이드
   진행은 localStorage(gamehub_pzshop_v3)에 저장돼요. */
var PS = null, PS_RAF = null, PS_R = 150, PS_C = 180, PS_KEY = 'gamehub_pzshop_v3';
/* 가격 = 손님이 내는 돈(한 판 가득 18개 기준), 재료비 = 내가 내는 돈(18개 기준) */
var PS_T = {
  pep: { n: '페퍼로니', e: '🔴', price: 3, cost: 2.6, cat: ['고기', '매운 것', '빨간 것'], buy: 0 },
  sau: { n: '소시지', e: '🌭', price: 3, cost: 2.6, cat: ['고기'], buy: 30 },
  mush: { n: '버섯', e: '🍄', price: 1.6, cost: 1.3, cat: ['버섯', '하얀 것'], buy: 20 },
  olive: { n: '올리브', e: '⚫', price: 1.6, cost: 1.3, cat: ['열매', '까만 것'], buy: 25 },
  onion: { n: '양파', e: '🧅', price: 1.6, cost: 1.3, cat: ['채소', '냄새 나는 것'], buy: 25 },
  pepper: { n: '피망', e: '🫑', price: 1.8, cost: 1.5, cat: ['열매', '초록색'], buy: 35 },
  bacon: { n: '베이컨', e: '🥓', price: 2.2, cost: 1.9, cat: ['고기', '빨간 것'], buy: 45 },
  pine: { n: '파인애플', e: '🍍', price: 1.5, cost: 1.2, cat: ['과일', '노란 것'], buy: 40 }
};
/* 별명 · 수수께끼 (가게만의 표현) */
var PS_ALIAS = {
  pep: ['동글동글 빨간 고기', '매콤한 빨간 동전'], sau: ['핫도그 속에 든 거', '뽀득뽀득 고기 토막'],
  mush: ['숲속 요정 우산', '비 온 뒤에 쏙 나오는 거'], olive: ['까만 반지', '꼬마 까만 도넛'],
  onion: ['썰면 눈물 나는 거', '겹겹이 둥근 채소'], pepper: ['초록색 종', '속이 텅 빈 초록 채소'],
  bacon: ['아침 식사 줄무늬 고기', '지글지글 얇은 고기'], pine: ['왕관 쓴 노란 과일', '가시 옷 입은 달콤이']
};
var PS_BASE = { dough: { price: 5, cost: 2 }, sauce: { price: 1, cost: 0.6 }, cheese: { price: 1, cost: 0.6 } };
var PS_BK = [0, 74, 86, 93, 97, 100];   /* 오븐 횟수별 굽기 정도 */
var PS_FACES = ['🙂', '👩', '👴', '🧑‍🎤', '👧', '👨‍🦰', '👵', '🧔', '👩‍🦱', '🧑‍🚀', '🐱', '🐻', '🤖', '🧛', '👽'];
var PS_UP = {
  sauceBot: { n: '🥄 소스 보조', d: '버튼 한 번에 소스를 꼼꼼히 발라 줘요', p: [40] },
  cheeseBot: { n: '🧀 치즈 보조', d: '버튼 한 번에 치즈를 골고루 뿌려 줘요', p: [40] },
  topBot: { n: '🫒 토핑 보조', d: '반쪽에 고른 토핑 9개를 한 번에 올려요', p: [60] },
  oven: { n: '🔥 고급 오븐', d: '한 번 굽는 시간이 짧아져요', p: [50, 90] },
  deco: { n: '🏠 가게 꾸미기', d: '분위기가 좋아져서 팁이 늘어요', p: [30, 60, 100] }
};
var PS_OVEN_MS = [3600, 2700, 1900];
var PS_STEPS = ['도우', '소스', '치즈', '토핑', '굽기', '자르기', '전달'], PS_SI = { dough: 0, sauce: 1, cheese: 2, top: 3, oven: 4, baked: 4, cut: 5 };
var PS_MAIN = { sauce: '다음: 치즈 ▶', cheese: '다음: 토핑 ▶', top: '🔥 오븐에 넣기', baked: '🔪 자르러 가기', cut: '📦 전달하기' };
var PS_HINT = { dough: '🫓 도우를 눌러 올려요', sauce: '🥄 누른 채 쓱쓱 문질러 소스를 발라요 (소스를 빼 달라면 그냥 다음으로!)', cheese: '🧀 드래그해서 치즈를 솔솔 뿌려요', top: '토핑을 고르고 클릭·드래그로 올려요 (반쪽마다 9개 = 한 판 18개)', oven: '🔥 굽는 중… (한 번 = 보통, 두 번 = 바삭)', baked: '다 구웠어요! 바삭하게 원하면 한 번 더 굽기', cut: '🔪 한쪽 끝에서 반대쪽 끝까지 쭉 드래그! (자르지 말라면 그대로 전달)' };

function psPick(a) { return a[Math.floor(Math.random() * a.length)]; }
function psJ(w, a, b) { var c = w.charCodeAt(w.length - 1) - 44032; return w + ((c >= 0 && c % 28) ? a : b); }
function psUSD(n) { return (n < 0 ? '-$' : '$') + Math.abs(n).toFixed(2); }
function psSave() { try { localStorage.setItem(PS_KEY, JSON.stringify({ day: PS.day, money: PS.money, rep: PS.rep, up: PS.up, own: PS.own, idx: PS.idx, earn: PS.earn, cost: PS.cost, tips: PS.tips, refund: PS.refund, snap: PS.snap })); } catch (e) {} }
function psUnlocked() { return Object.keys(PS_T).filter(function (k) { return PS.own[k]; }); }
function psN() { return 5 + Math.min(PS.day, 5); }
function psNew() {
  var cv = document.createElement('canvas'); cv.width = cv.height = 360;
  var wob = [], bl = [], i; for (i = 0; i < 72; i++) wob.push(Math.random() * 5 - 2.5);
  for (i = 0; i < 28; i++) bl.push({ a: Math.random() * 6.28, d: Math.random() * 8 - 14, s: 1 + Math.random() * 2.2 });
  return { dough: false, scv: cv, sctx: cv.getContext('2d'), sh: [], cg: {}, tops: [], paid: {}, bk: 0, bakes: 0, wob: wob, bl: bl, bub: [], pieces: null, t0: 0 };
}
function psSnd(t) {
  try {
    if (!PS.ac) PS.ac = new (window.AudioContext || window.webkitAudioContext)();
    var ac = PS.ac, n = ac.currentTime, g = ac.createGain(); if (ac.state === 'suspended') ac.resume(); g.connect(ac.destination);
    if (t === 'chop') {
      var b = ac.createBuffer(1, 4800, 24000), d = b.getChannelData(0); for (var i = 0; i < 4800; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / 900);
      var s = ac.createBufferSource(), f = ac.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 1800; s.buffer = b; s.connect(f); f.connect(g); g.gain.value = .3; s.start(n);
    } else if (t === 'cash') {
      [1320, 1760].forEach(function (fq, k) { var o = ac.createOscillator(), gg = ac.createGain(); o.type = 'square'; o.frequency.value = fq; gg.gain.setValueAtTime(.06, n + k * .09); gg.gain.exponentialRampToValueAtTime(.001, n + k * .09 + .2); o.connect(gg); gg.connect(ac.destination); o.start(n + k * .09); o.stop(n + k * .09 + .22); });
    } else if (t === 'bad') {
      var o2 = ac.createOscillator(); o2.connect(g); o2.type = 'sawtooth'; o2.frequency.setValueAtTime(220, n); o2.frequency.exponentialRampToValueAtTime(110, n + .35); g.gain.setValueAtTime(.07, n); g.gain.exponentialRampToValueAtTime(.001, n + .4); o2.start(n); o2.stop(n + .42);
    } else {
      var o = ac.createOscillator(); o.connect(g); o.type = t === 'ding' ? 'sine' : 'triangle';
      o.frequency.setValueAtTime(t === 'ding' ? 880 : 320, n); o.frequency.exponentialRampToValueAtTime(t === 'ding' ? 1320 : 140, n + (t === 'ding' ? .3 : .07));
      g.gain.setValueAtTime(t === 'ding' ? .12 : .1, n); g.gain.exponentialRampToValueAtTime(.001, n + (t === 'ding' ? .45 : .09)); o.start(n); o.stop(n + .5);
    }
  } catch (e) {}
}

function startPizzaShop() {
  stopPizzaShop();
  var s = {}; try { s = JSON.parse(localStorage.getItem(PS_KEY) || 'null') || {}; } catch (e) {}
  PS = { day: s.day || 1, money: s.money == null ? 40 : s.money, rep: s.rep == null ? 30 : s.rep, up: s.up || {}, own: s.own || { pep: 1 },
    idx: s.idx || 0, earn: s.earn || 0, cost: s.cost || 0, tips: s.tips || 0, refund: s.refund || 0, snap: s.snap || null,
    tool: 'sauce', stage: 'none', guide: 6, m: null, wr: 0 };
  Object.keys(PS_UP).forEach(function (k) { PS.up[k] = PS.up[k] || 0; });
  if (!PS.snap || PS.idx === 0) psSnapDay();
  psBuild(); psNext();
  try { if (window.matchMedia('(pointer:coarse)').matches) psLandscape(); } catch (e) {}
  PS_RAF = requestAnimationFrame(psFrame);
}
/* 하루 시작할 때 상태를 기억해 둬요 (파산하면 '오늘 다시 하기') */
function psSnapDay() { PS.snap = { money: PS.money, rep: PS.rep }; }
function psLandscape() {
  try {
    var el = document.documentElement, f = el.requestFullscreen ? el.requestFullscreen() : (el.webkitRequestFullscreen && el.webkitRequestFullscreen());
    Promise.resolve(f).then(function () { if (screen.orientation && screen.orientation.lock) return screen.orientation.lock('landscape'); }).catch(function () {});
  } catch (e) {}
}
function stopPizzaShop() {
  try { if (screen.orientation && screen.orientation.unlock) screen.orientation.unlock(); if (document.fullscreenElement && document.exitFullscreen) document.exitFullscreen(); } catch (e) {}
  cancelAnimationFrame(PS_RAF); PS_RAF = null; if (PS) { clearTimeout(PS.tm); clearTimeout(PS.tm2); if (PS.upH) document.removeEventListener('pointerup', PS.upH); }
}

function psBuild() {
  var root = document.getElementById('ps-app');
  root.innerHTML =
    '<div class="ps-hud"><span id="ps-d"></span><b id="ps-m"></b><span id="ps-e"></span><span id="ps-r"></span></div>' +
    '<div class="ps-main">' +
    '<div class="ps-cust"><div class="ps-bub" id="ps-bub"></div>' +
    '<div class="ps-who"><div class="ps-face" id="ps-face"></div><div class="ps-mood"><i id="ps-hp"></i></div><div class="ps-price" id="ps-price"></div></div>' +
    '<div class="ps-cbtn"><button class="btn btn-primary" id="ps-acc" onclick="psAccept()">주문 받기</button><button class="btn ps-ask" id="ps-ask" onclick="psAsk()">🤔 네?</button></div></div>' +
    '<div class="ps-bench" id="ps-bench"><canvas id="ps-cv" width="360" height="360"></canvas><div class="ps-msg" id="ps-msg"></div></div>' +
    '<div class="ps-oven"><div class="ps-steps" id="ps-steps"></div>' +
    '<div class="ps-bakes" id="ps-bakes"></div>' +
    '<div class="ps-prog" id="ps-prog"></div>' +
    '<button class="btn btn-primary ps-act" id="ps-mainb" onclick="psMain()">…</button>' +
    '<button class="btn ps-act ps-again" id="ps-again" onclick="psBakeAgain()">🔥 한 번 더 굽기</button>' +
    '<div class="ps-help" id="ps-help"></div>' +
    '<div class="ps-gd" id="ps-gd"><button onclick="psGuide(2)">2</button><button onclick="psGuide(4)">4</button><button onclick="psGuide(6)">6</button><button onclick="psGuide(8)">8</button><small>조각 가이드</small></div>' +
    '<button class="btn ps-act" onclick="psUndo()">↩ 이 단계 지우기</button><button class="btn ps-act" onclick="psTrash()">🗑 버리고 새로</button></div>' +
    '</div><div class="ps-tools" id="ps-tools"></div><div class="ps-over" id="ps-over"></div>' +
    '<button class="btn ps-fs" onclick="psLandscape()">⛶ 가로 전체화면</button>' +
    '<div class="ps-rot" id="ps-rot"><div style="font-size:54px">📱↻</div><b>폰을 가로로 돌려주세요!</b>' +
    '<button class="btn btn-primary" onclick="psLandscape()">가로로 전환</button>' +
    '<button class="btn" onclick="document.getElementById(\'ps-rot\').classList.add(\'skip\')">그냥 세로로 할래요</button></div>';
  PS.cv = document.getElementById('ps-cv'); PS.ctx = PS.cv.getContext('2d'); PS.cc = 0;
  for (var i = 0; i < 26; i++) for (var j = 0; j < 26; j++) if (Math.hypot(i * 14 + 7 - PS_C, j * 14 + 7 - PS_C) < PS_R - 22) PS.cc++;
  var cv = PS.cv;
  cv.addEventListener('pointerdown', function (e) {
    e.preventDefault(); try { cv.setPointerCapture(e.pointerId); } catch (_) {}
    var pt = psPt(e), p = PS.pizza, s = PS.stage; PS.m = pt; if (!p) return;
    if (s === 'dough') psDough();
    else if (s === 'sauce') { PS.paint = 1; psSauce(pt, true); }
    else if (s === 'cheese') { PS.paint = 1; PS.ls = pt; psCheese(pt); }
    else if (s === 'top') { PS.drag = pt; psPlace(pt); }
    else if (s === 'cut') PS.cs = { a: pt, b: pt, d: 0 };
  });
  cv.addEventListener('pointermove', function (e) {
    var pt = psPt(e), s = PS.stage; PS.m = pt;
    if (PS.paint && s === 'sauce') psSauce(pt, false);
    else if (PS.paint && s === 'cheese') { if (Math.hypot(pt.x - PS.ls.x, pt.y - PS.ls.y) > 8) { PS.ls = pt; psCheese(pt); } }
    else if (PS.drag && s === 'top' && Math.hypot(pt.x - PS.drag.x, pt.y - PS.drag.y) > 24) { PS.drag = pt; psPlace(pt); }
    else if (PS.cs) { PS.cs.d += Math.hypot(pt.x - PS.cs.b.x, pt.y - PS.cs.b.y); PS.cs.b = pt; }
  });
  cv.addEventListener('pointerleave', function () { if (!PS.cs && !PS.paint) PS.m = null; });
  PS.upH = function (e) {
    var pt = psPt(e);
    if (PS.cs && PS.stage === 'cut') psCutDo(PS.cs.a, pt);
    if (PS.dt && PS.stage === 'top' && PS_T[PS.dt] && document.elementFromPoint(e.clientX, e.clientY) === PS.cv) psPlace(pt);
    if (PS.paint || PS.drag) psProg();
    PS.paint = 0; PS.drag = null; PS.cs = null; PS.dt = null;
  };
  document.addEventListener('pointerup', PS.upH);
  psTools(); psHud();
}
function psPt(e) { var r = PS.cv.getBoundingClientRect(); return { x: (e.clientX - r.left) * 360 / r.width - PS_C, y: (e.clientY - r.top) * 360 / r.height - PS_C }; }
function psAllowed(k) { var s = PS.stage; return (s === 'dough' && k === 'dough') || (s === 'sauce' && k === 'sauce') || (s === 'cheese' && k === 'cheese') || (s === 'top' && !!PS_T[k] && PS.own[k]); }
function psTools() {
  var h = '<button class="ps-tb" data-k="dough" onpointerdown="psTool(\'dough\')">🫓<small>도우</small></button><button class="ps-tb" data-k="sauce" onpointerdown="psTool(\'sauce\')">🍅<small>소스</small></button><button class="ps-tb" data-k="cheese" onpointerdown="psTool(\'cheese\')">🧀<small>치즈</small></button>';
  Object.keys(PS_T).forEach(function (k) {
    var t = PS_T[k];
    h += PS.own[k] ? '<button class="ps-tb" data-k="' + k + '" onpointerdown="psTool(\'' + k + '\')">' + t.e + '<small>' + t.n + '</small></button>' : '<button class="ps-tb lock" disabled>🔒<small>상점</small></button>';
  });
  document.getElementById('ps-tools').innerHTML = h; psUI();
}
function psTool(k) {
  if (!psAllowed(k)) return psMsg('지금은 ' + (PS_STEPS[PS_SI[PS.stage]] || '대기') + ' 단계예요');
  PS.tool = k; PS.dt = k; psUI(); if (k === 'dough') psDough();
}
function psSet(s) {
  PS.stage = s; if (s === 'dough') PS.tool = 'dough'; else if (s === 'sauce') PS.tool = 'sauce'; else if (s === 'cheese') PS.tool = 'cheese'; else if (s === 'top') PS.tool = psUnlocked()[0];
  psUI(); if (PS_HINT[s]) psMsg(PS_HINT[s]); psProg();
}
function psUI() {
  var s = PS.stage, si = PS_SI[s], h = '', i, b = document.querySelectorAll('#ps-tools .ps-tb');
  for (i = 0; i < PS_STEPS.length; i++) h += '<span class="' + (si === i ? 'on' : (si > i ? 'done' : '')) + '">' + (si > i ? '✔' : (i + 1)) + ' ' + PS_STEPS[i] + '</span>';
  document.getElementById('ps-steps').innerHTML = h;
  for (i = 0; i < b.length; i++) { var k = b[i].getAttribute('data-k'); b[i].classList.toggle('on', k === PS.tool && psAllowed(k)); b[i].classList.toggle('dis', !psAllowed(k)); }
  var mb = document.getElementById('ps-mainb'); mb.textContent = PS_MAIN[s] || (s === 'dough' ? '🫓 도우부터!' : s === 'oven' ? '🔥 굽는 중…' : '…'); mb.disabled = !PS_MAIN[s];
  document.getElementById('ps-again').style.display = s === 'baked' ? '' : 'none';
  document.getElementById('ps-gd').style.display = s === 'cut' ? '' : 'none';
  var g = document.querySelectorAll('#ps-gd button'); for (i = 0; i < g.length; i++) g[i].classList.toggle('on', +g[i].textContent === PS.guide);
  /* 굽기 횟수 */
  var bk = PS.pizza ? PS.pizza.bakes : 0, bh = '';
  for (i = 1; i <= 3; i++) bh += '<i class="' + (bk >= i ? (i >= 3 ? 'burn' : 'on') : '') + '">🔥</i>';
  document.getElementById('ps-bakes').innerHTML = bh + '<small>' + (bk === 0 ? '아직 안 구웠어요' : bk === 1 ? '보통으로 구움' : bk === 2 ? '바삭하게(웰던)' : '타 버렸어요…') + '</small>';
  /* 보조 버튼 */
  var hp = '';
  if (s === 'sauce' && PS.up.sauceBot) hp += '<button class="btn ps-act ps-bot" onclick="psAutoSauce()">🤖 소스 한 번에</button>';
  if (s === 'cheese' && PS.up.cheeseBot) hp += '<button class="btn ps-act ps-bot" onclick="psAutoCheese()">🤖 치즈 한 번에</button>';
  if (s === 'top' && PS.up.topBot) hp += '<div class="ps-halfb"><button class="btn ps-act ps-bot" onclick="psAutoTop(\'L\')">◐ 왼쪽 9개</button><button class="btn ps-act ps-bot" onclick="psAutoTop(\'R\')">◑ 오른쪽 9개</button></div>';
  document.getElementById('ps-help').innerHTML = hp;
  var ask = document.getElementById('ps-ask'); if (ask) ask.style.display = PS.cust && s !== 'busy' && s !== 'over' ? '' : 'none';
}
function psGuide(n) { PS.guide = n; psUI(); }
function psHud() {
  document.getElementById('ps-d').textContent = '📅 ' + PS.day + '일차 · ' + Math.min(PS.idx + 1, psN()) + '/' + psN() + '번째 손님';
  var m = document.getElementById('ps-m'); m.textContent = '💰 ' + psUSD(PS.money); m.classList.toggle('neg', PS.money < 0);
  document.getElementById('ps-e').textContent = '오늘 매출 ' + psUSD(PS.earn + PS.tips);
  document.getElementById('ps-r').textContent = '⭐ 평판 ' + PS.rep;
  var a = document.getElementById('ps-app'); if (a) a.setAttribute('data-deco', PS.up.deco);
}
function psMsg(t) { var m = document.getElementById('ps-msg'); if (m) { m.textContent = t; m.classList.remove('show'); void m.offsetWidth; m.classList.add('show'); } }
function psProg() {
  var p = PS.pizza, s = PS.stage, t = '';
  if (p) {
    if (s === 'sauce') t = '🍅 소스 ' + Math.round(psSauceCov(p) * 100) + '%';
    else if (s === 'cheese') t = '🧀 치즈 ' + Math.round(psCheeseCov(p) * 100) + '%';
    else if (s === 'top') { var L = 0, R = 0; p.tops.forEach(function (q) { if (q.x < 0) L++; else R++; }); t = '토핑 ◐ ' + L + ' · ◑ ' + R + '개'; }
    else if (s === 'cut') t = '🔪 ' + (p.pieces ? p.pieces.length : 1) + '조각';
  }
  document.getElementById('ps-prog').textContent = t;
}
/* 재료비 (돈은 마이너스가 될 수도 있어요 → 하루 끝에 마이너스면 파산) */
function psSpend(n) { PS.money = Math.round((PS.money - n) * 100) / 100; PS.cost += n; psHud(); }

/* ---- 주문 만들기 ---- */
function psOrderPrice(o) {
  var p = PS_BASE.dough.price + (o.sauce ? PS_BASE.sauce.price : 0) + (o.cheese ? PS_BASE.cheese.price : 0);
  Object.keys(PS_T).forEach(function (k) { var f = ((o.L.indexOf(k) >= 0) + (o.R.indexOf(k) >= 0)) / 2; p += PS_T[k].price * f; });
  return Math.round(p * 100) / 100;
}
function psName(k, how) {   /* how: 'n' 이름 · 'a' 별명 · 'c' 분류(그 분류가 하나뿐일 때만) */
  if (how === 'a') return psPick(PS_ALIAS[k]);
  if (how === 'c') {
    var own = psUnlocked(), cats = PS_T[k].cat.filter(function (c) { return own.filter(function (q) { return PS_T[q].cat.indexOf(c) >= 0; }).length === 1; });
    if (cats.length) return psPick(cats);
  }
  return PS_T[k].n;
}
function psOrder() {
  var d = PS.day, own = psUnlocked().slice().sort(function () { return Math.random() - .5; }), a = own[0], b = own[1], c = own[2];
  var modes = ['cheese', 'one', 'one', 'one'];
  if (d >= 2) { modes.push('nosauce', 'nocheese', 'riddle', 'riddle'); if (b) modes.push('two', 'half'); }
  if (d >= 3) { modes.push('bread', 'halfone', 'riddle'); if (b) modes.push('half', 'twohint'); }
  if (d >= 4 && c) modes.push('comboHalf', 'three');
  var m = psPick(modes), o = { sauce: true, cheese: true, L: [], R: [], bakes: 1, slices: 6 }, t = '', how = function () { return d >= 2 ? psPick(['n', 'n', 'a', 'c']) : 'n'; };
  if (m === 'cheese') t = psPick(['기본 중의 기본으로 주세요. 아무것도 더 올리지 말고요!', '치즈 피자요. 딱 치즈만!', '그냥… 제일 평범한 거요.']);
  else if (m === 'one') { o.L = o.R = [a]; var nm = psName(a, how()); t = psPick([psJ(nm, '이', '가') + ' 가득 올라간 피자요!', nm + ' 피자 한 판이요~', psJ(nm, '을', '를') + ' 잔뜩 얹어 주세요.']); }
  else if (m === 'riddle') { o.L = o.R = [a]; var h2 = psPick(['a', 'c']), r = psName(a, h2); t = h2 === 'c' && r !== PS_T[a].n ? psPick([psJ(r, '으로', '로') + ' 한 판 부탁해요. 뭔지는 아시죠?', '오늘은 ' + psJ(r, '이', '가') + ' 당기네요. 그걸로 덮어 주세요!']) : psPick([psJ(r, '을', '를') + ' 올려 주세요!', '그… ' + r + ' 있잖아요. 그거요!']); }
  else if (m === 'two') { o.L = o.R = [a, b]; t = psJ(psName(a, how()), '과', '와') + ' ' + psName(b, how()) + ' 둘 다 듬뿍이요!'; }
  else if (m === 'twohint') { o.L = o.R = [a, b]; t = psPick([psName(a, 'a') + ' 그리고 ' + psName(b, 'a') + '! 둘 다 한 판 가득이요.', '반반 말고요, ' + psJ(PS_T[a].n, '이랑', '랑') + ' ' + PS_T[b].n + ' 섞어서 전부 다요!']); }
  else if (m === 'half') { o.L = [a]; o.R = [b]; t = psPick(['왼쪽 반은 ' + psName(a, how()) + ', 오른쪽 반은 ' + psName(b, how()) + '! 반반이요.', '반반 피자요. ' + psName(a, how()) + ' 반, ' + psName(b, how()) + ' 반.']); }
  else if (m === 'halfone') { o.L = [a]; t = psPick(['왼쪽 반에만 ' + psJ(psName(a, how()), '을', '를') + ' 올려 주세요. 오른쪽은 치즈만요.', '반쪽만 ' + psName(a, how()) + '! 나머지 반은 그냥 두세요.']); }
  else if (m === 'nosauce') { o.sauce = false; if (Math.random() < .6) { o.L = o.R = [a]; t = '소스는 빼고, ' + psJ(psName(a, how()), '만', '만') + ' 올려 주세요.'; } else t = psPick(['빨간 소스는 싫어요. 치즈만요!', '토마토 알레르기가 있어서… 소스 없이 치즈 피자요.']); }
  else if (m === 'nocheese') { o.cheese = false; if (Math.random() < .6) { o.L = o.R = [a]; t = '치즈 없이 ' + psName(a, how()) + ' 피자요. 우유를 못 먹거든요.'; } else t = psPick(['치즈는 빼 주세요. 소스만 발라서요!', '느끼한 건 싫어요. 치즈 없이요.']); }
  else if (m === 'bread') { o.sauce = o.cheese = false; t = psPick(['아무것도 올리지 마세요. 빵만요!', '그냥 구운 빵이요. 진짜 아무것도 없이!', '도우요. 도우만. 진심이에요.']); }
  else if (m === 'comboHalf') { o.L = [a, b]; o.R = [a, c]; t = psJ(psName(a, 'n'), '은', '는') + ' 한 판 가득, 왼쪽 반엔 ' + PS_T[b].n + ', 오른쪽 반엔 ' + PS_T[c].n + '!'; }
  else { o.L = o.R = [a, b, c]; t = PS_T[a].n + ', ' + PS_T[b].n + ', ' + PS_T[c].n + ' 전부 다 올린 푸짐한 거요!'; }
  /* 굽기 · 조각 */
  if (d >= 2 && m !== 'bread' && Math.random() < .25) { o.bakes = 2; t += ' ' + psPick(['아주 바삭하게요!', '오븐에 두 번 돌려 주세요.', '웰던으로요.', '바싹 구워 주세요.']); }
  var sr = Math.random();
  if (d >= 2 && sr < .45) {
    var cut = psPick(d >= 3 ? [2, 4, 8, 0] : [4, 8]); o.slices = cut;
    t += ' ' + ({ 2: psPick(['반으로만 잘라 주세요.', '딱 한 번만 잘라 주세요.']), 4: psPick(['큼직하게 네 조각이요.', '두 번만 잘라 주세요.']), 8: psPick(['작게 여덟 조각이요.', '네 번 잘라 주세요.']), 0: psPick(['자르지 말아 주세요. 통째로 먹을래요.', '조각은 필요 없어요!']) })[cut];
  }
  o.text = t; o.price = psOrderPrice(o);
  /* '네?' 하고 되물으면 들려주는 쉬운 설명 */
  var desc = function (side) { return side.length ? side.map(function (k) { return PS_T[k].n; }).join('+') : '없음'; };
  var tp = !o.L.length && !o.R.length ? '토핑 없음' : (o.L.join() === o.R.join() ? desc(o.L) + ' 한 판 가득' : '◐ ' + desc(o.L) + ' / ◑ ' + desc(o.R));
  o.plain = '그러니까요… 소스 ' + (o.sauce ? 'O' : 'X') + ', 치즈 ' + (o.cheese ? 'O' : 'X') + ', ' + tp + ', ' + (o.bakes === 2 ? '오븐 두 번' : '오븐 한 번') + ', ' + (o.slices ? o.slices + '조각' : '자르지 말기') + '!';
  return o;
}
function psNext() {
  if (PS.idx >= psN()) return psEndDay();
  var f = PS_FACES.slice(0, Math.min(PS_FACES.length, 4 + PS.day * 2));
  PS.cust = { face: psPick(f), order: psOrder(), happy: 1, asked: 0, t: performance.now() }; PS.pizza = psNew(); PS.m = null; psSet('wait');
  var face = document.getElementById('ps-face'); face.textContent = PS.cust.face; face.className = 'ps-face in';
  document.getElementById('ps-bub').textContent = PS.cust.order.text;
  document.getElementById('ps-price').innerHTML = '💵 <b>' + psUSD(PS.cust.order.price) + '</b> 낼게요';
  document.getElementById('ps-acc').style.display = '';
  psMsg(PS.day === 1 && PS.idx === 0 ? '말풍선을 읽고 [주문 받기]! 모르겠으면 [네?]로 다시 물어봐요' : '새 손님이 왔어요!'); psHud(); psSave(); psUI();
}
function psAccept() { if (PS.stage !== 'wait') return; document.getElementById('ps-acc').style.display = 'none'; psSet('dough'); }
/* 되묻기: 쉬운 말로 다시 말해 주지만 기분이 상해요 */
function psAsk() {
  var cu = PS.cust; if (!cu || PS.stage === 'busy' || PS.stage === 'over') return;
  cu.asked++; cu.happy = Math.max(0.02, cu.happy - 0.15);
  var o = cu.order;
  document.getElementById('ps-bub').textContent = cu.asked === 1 ? o.plain : psPick(['또요?! ', '하… ', '귀 좀 파세요! ']) + o.plain;
  var face = document.getElementById('ps-face'); face.className = 'ps-face sad'; void face.offsetWidth;
  psSnd('pop');
}

/* ---- 만들기 ---- */
function psDough() {
  var p = PS.pizza; if (PS.stage !== 'dough' || p.dough) return;
  p.dough = true; p.t0 = performance.now(); psSpend(PS_BASE.dough.cost); psSnd('pop'); psMsg('도우 완성! 이제 소스를 발라요');
  clearTimeout(PS.tm2); PS.tm2 = setTimeout(function () { if (PS.stage === 'dough' && PS.pizza === p) psSet('sauce'); }, 600);
}
function psSauce(pt, first) {
  var p = PS.pizza, c = p.sctx, K = PS_C;
  if (!p.paid.sc) { p.paid.sc = 1; psSpend(PS_BASE.sauce.cost); }
  c.save(); c.beginPath(); c.arc(K, K, PS_R - 18, 0, 6.3); c.clip(); c.lineCap = c.lineJoin = 'round'; c.lineWidth = 58; c.strokeStyle = c.fillStyle = '#c8321f'; c.shadowColor = '#c8321f'; c.shadowBlur = 10;
  if (first || !p.lm) { c.beginPath(); c.arc(K + pt.x, K + pt.y, 29, 0, 6.3); c.fill(); p.lm = pt; p.pm = pt; }
  else {
    var mid = { x: (p.lm.x + pt.x) / 2, y: (p.lm.y + pt.y) / 2 };
    c.beginPath(); c.moveTo(K + p.pm.x, K + p.pm.y); c.quadraticCurveTo(K + p.lm.x, K + p.lm.y, K + mid.x, K + mid.y); c.stroke();
    c.shadowBlur = 0; c.strokeStyle = 'rgba(255,130,90,.22)'; c.lineWidth = 5; var o = Math.random() * 14 - 7;
    c.beginPath(); c.moveTo(K + p.pm.x + o, K + p.pm.y + o); c.lineTo(K + mid.x + o, K + mid.y + o); c.stroke();
    p.pm = mid; p.lm = pt;
  }
  c.restore();
}
function psAutoSauce() {
  var p = PS.pizza; if (PS.stage !== 'sauce') return;
  for (var a = 0; a < 6.3; a += 0.35) for (var r = 0; r < PS_R - 30; r += 26) psSauce({ x: Math.cos(a) * r, y: Math.sin(a) * r }, true);
  p.lm = null; psProg(); psSnd('pop'); psMsg('🤖 소스 보조가 꼼꼼히 발랐어요');
}
function psSauceCov(p) {
  var d; try { d = p.sctx.getImageData(0, 0, 360, 360).data; } catch (e) { return 0; }
  var n = 0, t = 0, x, y; for (y = -PS_R; y <= PS_R; y += 9) for (x = -PS_R; x <= PS_R; x += 9) { if (Math.hypot(x, y) > PS_R - 22) continue; t++; if (d[((y + PS_C) * 360 + (x + PS_C)) * 4 + 3] > 100) n++; }
  return t ? n / t : 0;
}
function psCheese(pt) {
  var p = PS.pizza; if (!p.paid.ch) { p.paid.ch = 1; psSpend(PS_BASE.cheese.cost); }
  for (var k = 0; k < 3; k++) {
    var a = Math.random() * 6.28, d = Math.sqrt(Math.random()) * 22, x = pt.x + Math.cos(a) * d, y = pt.y + Math.sin(a) * d;
    if (Math.hypot(x, y) > PS_R - 20 || p.sh.length > 760) continue;
    var ci = ((x + PS_C) / 14 | 0) + ((y + PS_C) / 14 | 0) * 26; if ((p.cg[ci] || 0) >= 5) continue; p.cg[ci] = (p.cg[ci] || 0) + 1;
    p.sh.push({ x: x, y: y, a: Math.random() * 3.14, l: 9 + Math.random() * 8, c: Math.random(), t: performance.now() });
  }
}
function psAutoCheese() {
  if (PS.stage !== 'cheese') return;
  for (var y = -PS_R + 24; y < PS_R - 20; y += 16) for (var x = -PS_R + 24; x < PS_R - 20; x += 16) if (Math.hypot(x, y) < PS_R - 26) psCheese({ x: x + Math.random() * 6 - 3, y: y + Math.random() * 6 - 3 });
  psProg(); psMsg('🤖 치즈 보조가 골고루 뿌렸어요');
}
function psCheeseCov(p) { return Math.min(1, Object.keys(p.cg).length / PS.cc); }
function psPlace(pt) {
  var p = PS.pizza, k = PS.tool; if (PS.stage !== 'top' || !PS_T[k] || !PS.own[k]) return;
  if (Math.hypot(pt.x, pt.y) > PS_R - 14 || p.tops.length > 90) return;
  p.tops.push({ k: k, x: pt.x, y: pt.y, a: Math.random() * 6.28, t0: performance.now() }); psSpend(PS_T[k].cost / 18); psSnd('pop');
}
function psAutoTop(side) {
  var k = PS.tool; if (PS.stage !== 'top' || !PS_T[k]) return psMsg('토핑을 먼저 골라요');
  var sg = side === 'L' ? -1 : 1, spots = [[.32, -.62], [.35, 0], [.32, .62], [.62, -.35], [.62, .35], [.12, -.32], [.12, .32], [.75, 0], [.5, -.75]];
  spots.forEach(function (s) { psPlace({ x: sg * s[0] * (PS_R - 26) + (Math.random() * 8 - 4), y: s[1] * (PS_R - 26) + (Math.random() * 8 - 4) }); });
  psProg();
}
function psMain() {
  var p = PS.pizza, s = PS.stage, o = PS.cust && PS.cust.order, v;
  if (s === 'sauce') { v = psSauceCov(p); if (v > 0 && v < .35) return psMsg('소스가 듬성듬성해요 (' + Math.round(v * 100) + '%) · 더 바르거나 지우기'); psSet('cheese'); }
  else if (s === 'cheese') { v = psCheeseCov(p); if (v > 0 && v < .35) return psMsg('치즈가 듬성듬성해요 (' + Math.round(v * 100) + '%) · 더 뿌리거나 지우기'); psSet('top'); }
  else if (s === 'top' || s === 'baked') psBake();
  else if (s === 'cut') psServe();
  if (s === 'baked' && false) psBake();
}
/* ---- 오븐: 한 번 넣을 때마다 굽기 +1 ---- */
function psBake() {
  var p = PS.pizza, s = PS.stage;
  if (s === 'baked') { psToCut(); return; }
  if (s !== 'top') return;
  PS.ov = { t: performance.now(), from: PS_BK[p.bakes], to: PS_BK[Math.min(5, p.bakes + 1)] }; psSet('oven');
}
function psBakeAgain() {
  var p = PS.pizza; if (PS.stage !== 'baked') return;
  if (p.bakes >= 5) return psMsg('이미 숯이 됐어요…');
  PS.ov = { t: performance.now(), from: PS_BK[p.bakes], to: PS_BK[Math.min(5, p.bakes + 1)] }; psSet('oven');
}
function psOvenDone() {
  var p = PS.pizza; p.bakes++; p.bk = PS_BK[Math.min(5, p.bakes)]; PS.ov = null;
  psSnd('ding'); psSet('baked'); psMsg(p.bakes === 1 ? '노릇노릇! 바삭하게 원하면 한 번 더 굽기' : p.bakes === 2 ? '바삭바삭! (두 번 구움)' : '🔥 타고 있어요!! (' + p.bakes + '번)');
  var b = document.getElementById('ps-bench'); b.classList.remove('slide'); void b.offsetWidth; b.classList.add('slide');
}
function psToCut() {
  var p = PS.pizza;
  var cc = document.createElement('canvas'); cc.width = cc.height = 360; var c = cc.getContext('2d'); c.translate(PS_C, PS_C); psDrawPizza(c, p, p.bk, performance.now(), true); p.cache = cc;
  psResetCuts(); psSet('cut');
}
function psResetCuts() { var poly = [], i; for (i = 0; i < 72; i++) poly.push([Math.cos(i / 72 * 6.2832) * (PS_R + 4), Math.sin(i / 72 * 6.2832) * (PS_R + 4)]); PS.pizza.pieces = [{ poly: poly, ox: 0, oy: 0, tx: 0, ty: 0 }]; PS.flash = null; }
function psUndo() {
  var p = PS.pizza, s = PS.stage; if (!p) return;
  if (s === 'sauce') { p.sctx.clearRect(0, 0, 360, 360); p.lm = null; } else if (s === 'cheese') { p.sh = []; p.cg = {}; } else if (s === 'top') p.tops = []; else if (s === 'cut') psResetCuts(); else return;
  psMsg('지웠어요 (재료비는 돌아오지 않아요)'); psProg();
}
function psTrash() { if (PS_SI[PS.stage] != null && PS.stage !== 'oven') { PS.pizza = psNew(); psSet('dough'); psMsg('피자를 버리고 새로 시작해요 (재료비는 날아갔어요)'); } }

/* ---- 자르기: 실제 다각형 분할 ---- */
function psArea(P) { var a = 0, n = P.length, i; for (i = 0; i < n; i++) { var j = (i + 1) % n; a += P[i][0] * P[j][1] - P[j][0] * P[i][1]; } return a / 2; }
function psCent(P) { var x = 0, y = 0; P.forEach(function (v) { x += v[0]; y += v[1]; }); return [x / P.length, y / P.length]; }
function psSplit(P, q, u) {
  var L = [], Rr = [], n = P.length, i, s = P.map(function (v) { return u.x * (v[1] - q.y) - u.y * (v[0] - q.x); });
  if (!s.some(function (x) { return x > .5; }) || !s.some(function (x) { return x < -.5; })) return null;
  for (i = 0; i < n; i++) {
    var j = (i + 1) % n, vi = P[i], vj = P[j], si = s[i], sj = s[j];
    if (si >= 0) L.push(vi); if (si <= 0) Rr.push(vi);
    if ((si > 0 && sj < 0) || (si < 0 && sj > 0)) { var t = si / (si - sj), ip = [vi[0] + (vj[0] - vi[0]) * t, vi[1] + (vj[1] - vi[1]) * t]; L.push(ip); Rr.push(ip); }
  }
  return L.length > 2 && Rr.length > 2 ? [L, Rr] : null;
}
function psCutDo(a, b) {
  var p = PS.pizza; if (!p.pieces) return;
  var dx = b.x - a.x, dy = b.y - a.y, L = Math.hypot(dx, dy); if (L < 25) return;
  var ux = dx / L, uy = dy / L, bq = a.x * ux + a.y * uy, cq = a.x * a.x + a.y * a.y - PS_R * PS_R, disc = bq * bq - cq;
  if (disc <= 0) return psMsg('피자 위를 지나가도록 그어주세요');
  var t1 = -bq - Math.sqrt(disc), t2 = -bq + Math.sqrt(disc), ch = t2 - t1;
  if (ch < 60) return psMsg('피자 위를 지나가도록 그어주세요');
  if (Math.min(L, t2) - Math.max(0, t1) < ch * .85) return psMsg('끝까지 쭉! 반대쪽 끝까지 그어주세요');
  /* 가운데 근처로 그으면 정확히 중심을 지나게 살짝 맞춰 줘요 */
  var q = { x: a.x + t1 * ux, y: a.y + t1 * uy }, u = { x: ux, y: uy }, out = [], did = false;
  var dc = Math.abs(ux * (0 - q.y) - uy * (0 - q.x)); if (dc < 22) q = { x: 0, y: 0 };
  p.pieces.forEach(function (pc) {
    var r = psSplit(pc.poly, q, u);
    if (r && Math.abs(psArea(r[0])) > 40 && Math.abs(psArea(r[1])) > 40) { did = true; r.forEach(function (poly) { out.push({ poly: poly, ox: pc.ox, oy: pc.oy, tx: 0, ty: 0 }); }); } else out.push(pc);
  });
  if (!did) return psMsg('이미 잘린 선이에요');
  if (out.length > 16) return psMsg('너무 많이 잘랐어요!');
  out.forEach(function (pc) { var c = psCent(pc.poly), g = Math.hypot(c[0], c[1]) || 1, l = Math.min(16, g * .13); pc.tx = c[0] / g * l; pc.ty = c[1] / g * l; });
  p.pieces = out; PS.flash = { a: { x: q.x - u.x * PS_R, y: q.y - u.y * PS_R }, b: { x: q.x + u.x * PS_R, y: q.y + u.y * PS_R }, t: performance.now() };
  psSnd('chop'); psMsg(out.length + '조각!'); psProg(); psUI();
}

/* ---- 평가·전달 ---- */
function psGrade(o, p) {
  var why = [];
  var sc = psSauceCov(p), cc = psCheeseCov(p);
  var sauce = o.sauce ? (sc >= .7 ? 1 : sc >= .5 ? .8 : sc > .05 ? .45 : 0) : (sc < .08 ? 1 : 0);
  var cheese = o.cheese ? (cc >= .7 ? 1 : cc >= .5 ? .8 : cc > .05 ? .45 : 0) : (cc < .08 ? 1 : 0);
  if (!sauce) why.push(o.sauce ? '소스가 없어요' : '소스는 빼 달랬잖아요'); else if (sauce < .8) why.push('소스가 듬성듬성해요');
  if (!cheese) why.push(o.cheese ? '치즈가 없어요' : '치즈는 빼 달랬잖아요'); else if (cheese < .8) why.push('치즈가 부족해요');
  /* 토핑: 반쪽마다 목표 9개 */
  var parts = [], wrong = false, few = false;
  ['L', 'R'].forEach(function (s) {
    var cnt = {}; p.tops.forEach(function (t) { if ((t.x < 0) === (s === 'L')) cnt[t.k] = (cnt[t.k] || 0) + 1; });
    var keys = {}; o[s].forEach(function (k) { keys[k] = 1; }); Object.keys(cnt).forEach(function (k) { keys[k] = 1; });
    Object.keys(keys).forEach(function (k) {
      var want = o[s].indexOf(k) >= 0, c = cnt[k] || 0;
      if (want) { var v = c >= 6 ? 1 : c >= 4 ? .7 : c >= 1 ? .4 : 0; if (v < .7) few = true; if (!c) wrong = true; parts.push(v); }
      else { parts.push(c <= 1 ? .8 : 0); if (c > 1) wrong = true; }
    });
  });
  var top = parts.length ? parts.reduce(function (a, b) { return a + b; }, 0) / parts.length : 1;
  if (wrong) why.push('토핑이 주문이랑 달라요'); else if (few) why.push('토핑이 너무 적어요');
  /* 굽기 */
  var bake = p.bakes === o.bakes ? 1 : (p.bakes >= 3 ? 0 : Math.abs(p.bakes - o.bakes) === 1 ? .45 : 0);
  if (bake < 1) why.push(p.bakes >= 3 ? '탔어요!' : p.bakes === 0 ? '안 구웠어요!' : p.bakes < o.bakes ? '바삭하게 해 달랬는데요' : '너무 바삭해요');
  /* 조각 */
  var n = p.pieces ? p.pieces.length : 1, cut;
  if (o.slices === 0) cut = n === 1 ? 1 : .2;
  else {
    var ar = p.pieces.map(function (x) { return Math.abs(psArea(x.poly)); }), mean = ar.reduce(function (a, b) { return a + b; }, 0) / n;
    var sd = Math.sqrt(ar.reduce(function (a, b) { return a + (b - mean) * (b - mean); }, 0) / n), ev = 1 - Math.min(1, sd / mean * 1.2);
    cut = n === o.slices ? .6 + .4 * ev : Math.abs(n - o.slices) <= 2 ? .35 : .1;
  }
  if (cut < .6) why.push(o.slices === 0 ? '자르지 말랬는데요' : o.slices + '조각이라고 했는데요'); else if (cut < .85) why.push('조각 크기가 들쭉날쭉해요');
  var acc = sauce * .1 + cheese * .1 + top * .35 + bake * .2 + cut * .25;
  if (!sauce || !cheese || wrong || !bake || cut < .3) acc = Math.min(acc, .5);   /* 큰 실수 하나면 환불각 */
  return { acc: acc, why: why, neat: (sauce + cheese) / 2 };
}
function psServe() {
  if (PS.stage !== 'cut') return;
  var cu = PS.cust, o = cu.order, g = psGrade(o, PS.pizza), acc = g.acc, star = acc >= .85 ? 3 : acc >= .7 ? 2 : acc >= .5 ? 1 : 0;
  var pay = star >= 2 ? o.price : star === 1 ? o.price / 2 : 0;
  var tip = star >= 2 ? o.price * (star === 3 ? .35 : .15) * (0.4 + 0.6 * cu.happy) * (0.7 + 0.3 * g.neat) * (1 + PS.up.deco * .1) : 0;
  pay = Math.round(pay * 100) / 100; tip = Math.round(tip * 100) / 100;
  PS.earn += pay; PS.tips += tip; PS.refund += o.price - pay; PS.money = Math.round((PS.money + pay + tip) * 100) / 100;
  PS.rep = Math.max(0, Math.min(100, PS.rep + [-4, -1, 1, 3][star]));
  var line = [psPick(['😠 이게 뭐예요! 전액 환불해 주세요. ', '😡 주문이랑 완전 다르잖아요! 돈 못 내요. ']), psPick(['😒 음… 반값만 낼게요. ', '😐 그럭저럭이네요. 절반만요. ']), psPick(['🙂 맛있겠다! ', '😋 좋아요! ']), psPick(['😍 완벽해요! 팁 받으세요! ', '🤩 바로 이거예요!! '])][star];
  line += (star < 3 && g.why.length ? g.why[0] + '. ' : '') + (pay ? '+' + psUSD(pay) : '환불 ' + psUSD(o.price)) + (tip ? ' (팁 ' + psUSD(tip) + ')' : '');
  var face = document.getElementById('ps-face'); face.textContent = ['😠', '😒', '🙂', '😍'][star]; face.className = 'ps-face ' + (star >= 2 ? 'happy' : 'sad');
  document.getElementById('ps-bub').textContent = line; psMsg('정확도 ' + Math.round(acc * 100) + '%'); psSnd(star >= 2 ? 'cash' : 'bad');
  PS.idx++; PS.cust = null; psSet('busy'); psHud(); psSave(); clearTimeout(PS.tm); PS.tm = setTimeout(psNext, 2600);
}
/* 기분이 바닥나면 그냥 가 버려요 */
function psLeave() {
  var face = document.getElementById('ps-face'); face.textContent = '💢'; face.className = 'ps-face sad';
  document.getElementById('ps-bub').textContent = psPick(['너무 오래 걸려요! 길 건너 피자집 갈래요!', '됐어요, 안 먹어요!']);
  psSnd('bad'); psMsg('손님이 화나서 가 버렸어요… (재료비만 날아갔어요)');
  PS.rep = Math.max(0, PS.rep - 3); PS.idx++; PS.cust = null; psSet('busy'); psHud(); psSave(); clearTimeout(PS.tm); PS.tm = setTimeout(psNext, 2400);
}

/* ---- 하루 정산 · 상점 · 파산 ---- */
function psRent() { return 8 + PS.day * 2; }
function psEndDay() {
  PS.rent = psRent(); PS.idx = psN();
  /* 🖍️ 하루 장사를 잘하면 분필 (순이익 $2당 1 · 최대 30, 하루 한 번) */
  var net = PS.earn + PS.tips - PS.cost - PS.rent;
  if (net > 0 && typeof soloCoin === 'function') soloCoin(Math.min(30, Math.floor(net / 2)), '피자가게 ' + PS.day + '일차 장사 끝!', 'pz_day_' + PS.day + '_' + new Date().toDateString());
  psSave(); psSet('over'); psShop();
}
function psShop() {
  var after = Math.round((PS.money - PS.rent) * 100) / 100, sales = PS.earn + PS.tips, net = sales - PS.cost - PS.rent;
  var h = '<div class="ps-card"><h3>🌙 ' + PS.day + '일차 정산</h3><table>' +
    '<tr><td>피자 매출</td><td>' + psUSD(PS.earn) + '</td></tr><tr><td>팁</td><td>' + psUSD(PS.tips) + '</td></tr>' +
    '<tr><td>환불·못 받은 돈</td><td>' + psUSD(PS.refund) + '</td></tr>' +
    '<tr><td>재료비</td><td>-' + psUSD(PS.cost).replace('$', '$') + '</td></tr><tr><td>가게 운영비</td><td>-' + psUSD(PS.rent) + '</td></tr>' +
    '<tr class="tot"><td>오늘 순이익</td><td>' + (net >= 0 ? '+' : '') + psUSD(net) + '</td></tr></table>';
  if (after < 0) {
    h += '<p class="bad">💸 운영비를 내고 나니 <b>' + psUSD(after) + '</b>… 파산했어요!</p>' +
      '<button class="btn btn-primary" onclick="psRetryDay()">🔁 오늘 다시 하기</button><button class="btn" onclick="psResetSave(true)">처음부터</button></div>';
  } else {
    h += '<p>💰 운영비 정산 후 ' + psUSD(after) + ' · ⭐ 평판 ' + PS.rep + '</p><div class="ps-shop"><div class="ps-shop-t">🛒 토핑 사기</div>';
    Object.keys(PS_T).forEach(function (k) {
      var t = PS_T[k]; if (PS.own[k]) return;
      h += '<button class="btn" ' + (after < t.buy ? 'disabled' : '') + ' onclick="psBuyTop(\'' + k + '\')"><b>' + t.e + ' ' + t.n + '</b><small>손님 가격 ' + psUSD(t.price) + ' · 재료비 ' + psUSD(t.cost) + ' (18개)</small><em>' + psUSD(t.buy) + '</em></button>';
    });
    h += '<div class="ps-shop-t">🧰 보조 · 업그레이드</div>';
    Object.keys(PS_UP).forEach(function (k) {
      var u = PS_UP[k], lv = PS.up[k], max = lv >= u.p.length, pr = max ? 0 : u.p[lv];
      h += '<button class="btn" ' + (max || after < pr ? 'disabled' : '') + ' onclick="psBuy(\'' + k + '\')"><b>' + u.n + (u.p.length > 1 ? ' Lv.' + lv : '') + '</b><small>' + u.d + '</small><em>' + (max ? '✔ 있음' : psUSD(pr)) + '</em></button>';
    });
    h += '</div><button class="btn btn-primary" onclick="psNextDay()">다음 날 시작 ▶</button></div>';
  }
  var ov = document.getElementById('ps-over'); ov.innerHTML = h; ov.classList.add('on');
}
function psBuyTop(k) { var t = PS_T[k]; if (PS.own[k] || PS.money - PS.rent < t.buy) return; PS.money -= t.buy; PS.own[k] = 1; psSave(); psHud(); psTools(); psShop(); }
function psBuy(k) { var u = PS_UP[k], lv = PS.up[k]; if (lv >= u.p.length || PS.money - PS.rent < u.p[lv]) return; PS.money -= u.p[lv]; PS.up[k]++; psSave(); psHud(); psShop(); psUI(); }
function psNextDay() {
  PS.money = Math.round((PS.money - (PS.rent || 0)) * 100) / 100; PS.day++; PS.idx = 0; PS.earn = PS.cost = PS.tips = PS.refund = 0; document.getElementById('ps-over').classList.remove('on');
  psSnapDay(); psTools(); psSave(); psNext();
}
function psRetryDay() {
  if (PS.snap) { PS.money = PS.snap.money; PS.rep = PS.snap.rep; }
  PS.idx = 0; PS.earn = PS.cost = PS.tips = PS.refund = 0; document.getElementById('ps-over').classList.remove('on');
  psSave(); psHud(); psNext();
}
function psResetSave(skip) { if (!skip && !confirm('처음부터 다시 시작할까요?')) return; try { localStorage.removeItem(PS_KEY); } catch (e) {} startPizzaShop(); }

/* ---- 그리기 ---- */
function psLerp(a, b, f) { return a + (b - a) * f; }
function psTint(v) {
  var st = [[0, [243, 220, 174]], [40, [238, 196, 124]], [65, [217, 152, 62]], [85, [128, 74, 32]], [100, [38, 24, 12]]];
  v = Math.max(0, Math.min(100, v));
  for (var i = 1; i < st.length; i++) if (v <= st[i][0]) { var a = st[i - 1], b = st[i], f = (v - a[0]) / (b[0] - a[0]); return 'rgb(' + [0, 1, 2].map(function (j) { return Math.round(psLerp(a[1][j], b[1][j], f)); }).join(',') + ')'; }
  return 'rgb(38,24,12)';
}
function psShape(c, k) {
  var C = function (x, y, r) { c.beginPath(); c.arc(x, y, r, 0, 6.3); c.fill(); };
  if (k === 'pep') { c.fillStyle = '#c62828'; C(0, 0, 13); c.fillStyle = '#a81c1c'; C(-4, -3, 2.2); C(4, 2, 2); C(-1, 5, 1.8); c.strokeStyle = '#8f1414'; c.lineWidth = 1.5; c.beginPath(); c.arc(0, 0, 12, 0, 6.3); c.stroke(); }
  else if (k === 'sau') { c.fillStyle = '#9c4f2c'; c.beginPath(); c.arc(0, 0, 10, 0, 6.3); c.fill(); c.fillStyle = '#b8653a'; c.beginPath(); c.arc(-2, -2, 7, 0, 6.3); c.fill(); c.fillStyle = 'rgba(255,220,180,.6)'; c.beginPath(); c.arc(-3, -4, 2, 0, 6.3); c.arc(3, 1, 1.5, 0, 6.3); c.fill(); }
  else if (k === 'mush') { c.fillStyle = '#e8dcc6'; c.beginPath(); c.ellipse(0, -2, 12, 9, 0, Math.PI, 0); c.fill(); c.fillRect(-4, -2, 8, 11); c.fillStyle = '#cdbd9f'; c.fillRect(-4, 6, 8, 3); }
  else if (k === 'olive') { c.strokeStyle = '#263238'; c.lineWidth = 5; c.beginPath(); c.arc(0, 0, 7, 0, 6.3); c.stroke(); }
  else if (k === 'onion') { c.strokeStyle = '#d9a7e0'; c.lineWidth = 3; c.beginPath(); c.arc(0, 0, 11, 0, 4.2); c.stroke(); }
  else if (k === 'pepper') { c.strokeStyle = '#2e9a43'; c.lineWidth = 5; c.beginPath(); c.arc(0, 0, 11, .3, 2.5); c.stroke(); }
  else if (k === 'bacon') { c.fillStyle = '#b5533c'; c.fillRect(-14, -4, 28, 8); c.fillStyle = '#f0b8a0'; c.fillRect(-14, -1, 28, 2); }
  else if (k === 'pine') { c.fillStyle = '#fdd835'; c.strokeStyle = '#e0a800'; c.lineWidth = 2; c.beginPath(); c.moveTo(-10, 8); c.lineTo(0, -10); c.lineTo(10, 8); c.closePath(); c.fill(); c.stroke(); }
}
/* 피자 한 판 (중심이 원점). v=굽기(0~100) */
function psDrawPizza(c, p, v, now, st) {
  var e = st ? 1 : Math.min(1, (now - p.t0) / 300), r = PS_R * (.65 + .35 * e), i, w = p.wob, melt = Math.max(0, Math.min(1, (v - 28) / 45));
  c.save(); c.globalAlpha = Math.min(1, e * 1.5);
  c.beginPath(); for (i = 0; i < 72; i++) { var a = i / 72 * 6.2832, rr = r + w[i]; c[i ? 'lineTo' : 'moveTo'](Math.cos(a) * rr, Math.sin(a) * rr); } c.closePath();
  c.fillStyle = psTint(v + 12); c.fill();
  c.beginPath(); c.arc(0, 0, r - 15, 0, 6.3); c.fillStyle = psTint(v - 6); c.fill();
  c.strokeStyle = 'rgba(255,246,214,.4)'; c.lineWidth = 3; c.beginPath(); c.arc(0, 0, r - 6, 3.4, 4.9); c.stroke();
  c.fillStyle = 'rgba(110,60,20,' + Math.min(.5, .12 + v / 220) + ')'; p.bl.forEach(function (b) { c.beginPath(); c.arc(Math.cos(b.a) * (r + b.d - 2), Math.sin(b.a) * (r + b.d - 2), b.s, 0, 6.3); c.fill(); });
  c.drawImage(p.scv, -PS_C, -PS_C);
  if (p.sh.length) {
    if (melt > .05) { c.fillStyle = 'rgba(255,208,100,' + (.2 * melt) + ')'; p.sh.forEach(function (s) { c.beginPath(); c.arc(s.x, s.y, 5 + 8 * melt, 0, 6.3); c.fill(); }); }
    c.lineCap = 'round'; c.shadowColor = 'rgba(120,70,0,.3)'; c.shadowBlur = 1.5;
    p.sh.forEach(function (s) {
      var f = st ? 1 : Math.min(1, (now - s.t) / 180), br = Math.max(0, (v - 70) / 30) * (.4 + s.c * .6);
      c.strokeStyle = 'rgb(' + [psLerp(psLerp(255, 243, melt), 185, br), psLerp(psLerp(240, 190, melt), 116, br), psLerp(psLerp(176, 70, melt), 30, br)].map(Math.round).join(',') + ')';
      c.lineWidth = 2.4 + melt * 3 + s.c; c.globalAlpha = Math.min(1, e * 1.5) * f * (.95 - melt * .12);
      var dy = (1 - f) * -10, ca = Math.cos(s.a) * s.l / 2, sa = Math.sin(s.a) * s.l / 2;
      c.beginPath(); c.moveTo(s.x - ca, s.y - sa + dy); c.quadraticCurveTo(s.x + sa * .3, s.y - ca * .3 + dy, s.x + ca, s.y + sa + dy); c.stroke();
    });
    c.shadowBlur = 0; c.globalAlpha = Math.min(1, e * 1.5);
  }
  p.tops.forEach(function (t) {
    var f = st ? 1 : Math.min(1, (now - t.t0) / 170); c.save(); c.translate(t.x, t.y); c.rotate(t.a); c.scale(1 + .5 * (1 - f), 1 + .5 * (1 - f)); c.globalAlpha *= f;
    c.shadowColor = 'rgba(0,0,0,.35)'; c.shadowBlur = 3; c.shadowOffsetY = 2; psShape(c, t.k); c.restore();
  });
  if (v > 88) { c.fillStyle = 'rgba(20,10,0,' + Math.min(.5, (v - 88) / 22) + ')'; c.beginPath(); c.arc(0, 0, r, 0, 6.3); c.fill(); }
  if (p.bub.length) p.bub.forEach(function (b) { var f = (now - b.t) / 700; if (f > 1) return; c.fillStyle = 'rgba(255,244,190,' + (.7 * (1 - f)) + ')'; c.beginPath(); c.arc(b.x, b.y, 2 + 6 * f, 0, 6.3); c.fill(); });
  c.restore();
}
function psTable(c) { c.fillStyle = '#e8c9a0'; c.fillRect(0, 0, 360, 360); c.fillStyle = 'rgba(120,70,30,.08)'; for (var y = 0; y < 360; y += 36) c.fillRect(0, y, 360, 2); }
function psFrame(now) {
  PS_RAF = requestAnimationFrame(psFrame);
  if (!PS || !PS.ctx) return;
  var c = PS.ctx, p = PS.pizza, s = PS.stage, ovf = 0;
  /* 😊 손님 기분: 2분 동안 천천히 줄어요 */
  var cu = PS.cust;
  if (cu && s !== 'busy' && s !== 'over') {
    var dt = Math.min(0.1, (now - (cu.lt || now)) / 1000); cu.lt = now;
    cu.happy -= dt / (130 + PS.rep * 0.4);
    var hp = document.getElementById('ps-hp'); if (hp) { hp.style.width = Math.max(0, cu.happy * 100) + '%'; hp.className = cu.happy > .6 ? '' : cu.happy > .3 ? 'mid' : 'low'; }
    if (cu.happy <= 0) { psLeave(); return; }
  }
  if (s === 'oven' && PS.ov) {
    ovf = Math.min(1, (now - PS.ov.t) / PS_OVEN_MS[PS.up.oven]);
    p.bk = PS.ov.from + (PS.ov.to - PS.ov.from) * ovf;
    if (p.sh.length && Math.random() < .15) { var a = Math.random() * 6.28, d = Math.sqrt(Math.random()) * (PS_R - 30); p.bub.push({ x: Math.cos(a) * d, y: Math.sin(a) * d, t: now }); if (p.bub.length > 14) p.bub.shift(); }
    if (ovf >= 1) { psOvenDone(); }
  }
  var cur = s === 'sauce' || s === 'cheese' || s === 'cut' ? 'none' : (s === 'top' ? 'pointer' : 'default'); if (PS.cv.style.cursor !== cur) PS.cv.style.cursor = cur;
  if (s === 'cut' && p && p.pieces) return psDrawCut(c, p, now);
  psTable(c); if (!p) return;
  if (s === 'oven') {
    var g = c.createRadialGradient(180, 180, 40, 180, 180, 260); g.addColorStop(0, '#ff9a3c'); g.addColorStop(.5, '#b8481a'); g.addColorStop(1, '#3a140a'); c.fillStyle = g; c.fillRect(0, 0, 360, 360);
    c.fillStyle = 'rgba(255,200,80,' + (.07 + .05 * Math.sin(now / 90)) + ')'; c.fillRect(0, 0, 360, 360); c.strokeStyle = 'rgba(0,0,0,.35)'; c.lineWidth = 2; for (var y = 12; y < 360; y += 24) { c.beginPath(); c.moveTo(0, y); c.lineTo(360, y); c.stroke(); }
  }
  c.save(); c.translate(PS_C, PS_C);
  if (!p.dough) { c.setLineDash([8, 8]); c.strokeStyle = 'rgba(120,70,30,.4)'; c.lineWidth = 3; c.beginPath(); c.arc(0, 0, PS_R, 0, 6.3); c.stroke(); c.setLineDash([]); c.fillStyle = 'rgba(120,70,30,.6)'; c.font = 'bold 18px "LeeSeoyun", "Noto Sans KR", "Malgun Gothic", "Apple SD Gothic Neo", "Nanum Gothic", "Segoe UI Emoji", "Apple Color Emoji", "Noto Color Emoji", "Segoe UI Symbol", sans-serif'; c.textAlign = 'center'; c.fillText(s === 'dough' ? '🫓 도우를 눌러 올려요' : '주문을 받아주세요', 0, 6); c.restore(); return; }
  var v = p.bk, sc = Math.min(1, (now - p.t0) / 300);
  if (s === 'oven') { var sl = ovf < .5 ? ovf * 2 : (1 - ovf) * 2; c.translate(0, -sl * 6); c.scale(1 - sl * .08, 1 - sl * .08); }
  c.fillStyle = 'rgba(0,0,0,.18)'; c.beginPath(); c.arc(4, 7, PS_R * (.65 + .35 * sc), 0, 6.3); c.fill();
  psDrawPizza(c, p, v, now, false);
  if (s === 'oven') { c.fillStyle = 'rgba(255,255,255,.9)'; c.font = 'bold 15px "Jua", sans-serif'; c.textAlign = 'center'; c.fillText('🔥 ' + (p.bakes + 1) + '번째 굽는 중… ' + Math.round(ovf * 100) + '%', 0, PS_R + 22); }
  if ((s === 'oven' || s === 'baked') && v > 92) for (var i = 0; i < 4; i++) { c.fillStyle = 'rgba(80,80,80,.22)'; c.beginPath(); c.arc(Math.sin(now / 300 + i * 2) * 30 + (i - 2) * 25, 40 - ((now / 14 + i * 45) % 170), 14 + i * 3, 0, 6.3); c.fill(); }
  c.restore(); psCursor(c, now);
}
function psCursor(c, now) {
  var m = PS.m, s = PS.stage; if (!m) return; var x = PS_C + m.x, y = PS_C + m.y;
  if (s === 'sauce') { c.strokeStyle = '#7b4a22'; c.lineWidth = 6; c.lineCap = 'round'; c.beginPath(); c.moveTo(x, y); c.lineTo(x + 36, y - 36); c.stroke(); c.fillStyle = '#d8dde0'; c.beginPath(); c.arc(x, y, 24, 0, 6.3); c.fill(); c.fillStyle = '#c8321f'; c.beginPath(); c.arc(x, y, 19, 0, 6.3); c.fill(); c.fillStyle = 'rgba(255,255,255,.4)'; c.beginPath(); c.arc(x - 3, y - 3, 3, 0, 6.3); c.fill(); }
  else if (s === 'cheese') { c.font = '30px "LeeSeoyun", "Noto Sans KR", "Malgun Gothic", "Apple SD Gothic Neo", "Nanum Gothic", "Segoe UI Emoji", "Apple Color Emoji", "Noto Color Emoji", "Segoe UI Symbol", sans-serif'; c.textAlign = 'center'; c.fillText('🧀', x + 14, y - 14); if (PS.paint) { c.fillStyle = '#ffe9a0'; for (var i = 0; i < 4; i++) c.fillRect(x + Math.sin(now / 60 + i * 2) * 10, y - 6 + ((now / 8 + i * 9) % 22), 2, 5); } }
}
function psDrawCut(c, p, now) {
  c.fillStyle = '#c89a62'; c.fillRect(0, 0, 360, 360); c.strokeStyle = 'rgba(120,70,30,.18)'; c.lineWidth = 2; for (var y = 10; y < 360; y += 22) { c.beginPath(); c.moveTo(0, y); c.bezierCurveTo(90, y - 5, 250, y + 6, 360, y); c.stroke(); }
  var poly = function (pc, dx, dy) { c.beginPath(); pc.poly.forEach(function (v, i) { c[i ? 'lineTo' : 'moveTo'](PS_C + pc.ox + dx + v[0], PS_C + pc.oy + dy + v[1]); }); c.closePath(); };
  p.pieces.forEach(function (pc) { pc.ox += (pc.tx - pc.ox) * .2; pc.oy += (pc.ty - pc.oy) * .2; poly(pc, 4, 7); c.fillStyle = 'rgba(0,0,0,.2)'; c.fill(); });
  p.pieces.forEach(function (pc) { c.save(); poly(pc, 0, 0); c.clip(); c.drawImage(p.cache, pc.ox, pc.oy); c.restore(); poly(pc, 0, 0); c.strokeStyle = 'rgba(110,60,20,.45)'; c.lineWidth = 1.5; c.stroke(); });
  var n = PS.guide / 2; c.setLineDash([6, 8]); c.strokeStyle = 'rgba(255,255,255,.55)'; c.lineWidth = 2;
  for (var k = 0; k < n; k++) { var a = k * Math.PI / n; c.beginPath(); c.moveTo(PS_C - Math.cos(a) * (PS_R + 10), PS_C - Math.sin(a) * (PS_R + 10)); c.lineTo(PS_C + Math.cos(a) * (PS_R + 10), PS_C + Math.sin(a) * (PS_R + 10)); c.stroke(); }
  c.setLineDash([]);
  if (PS.flash) { var f = (now - PS.flash.t) / 350; if (f < 1) { c.strokeStyle = 'rgba(255,255,255,' + (1 - f) + ')'; c.lineWidth = 5 * (1 - f) + 1; c.beginPath(); c.moveTo(PS_C + PS.flash.a.x, PS_C + PS.flash.a.y); c.lineTo(PS_C + PS.flash.b.x, PS_C + PS.flash.b.y); c.stroke(); } }
  var cs = PS.cs, m = PS.m; if (cs) { c.setLineDash([4, 6]); c.strokeStyle = 'rgba(255,255,255,.9)'; c.lineWidth = 3; c.beginPath(); c.moveTo(PS_C + cs.a.x, PS_C + cs.a.y); c.lineTo(PS_C + cs.b.x, PS_C + cs.b.y); c.stroke(); c.setLineDash([]); PS.wr = cs.d / 10; m = cs.b; }
  if (m) {
    var x = PS_C + m.x, y = PS_C + m.y, ang = cs ? Math.atan2(cs.b.y - cs.a.y, cs.b.x - cs.a.x) : -.8 + Math.sin(now / 400) * .08;
    c.lineCap = 'round'; c.strokeStyle = '#7b4a22'; c.lineWidth = 9; c.beginPath(); c.moveTo(x, y); c.lineTo(x - Math.cos(ang) * 42, y - Math.sin(ang) * 42); c.stroke();
    c.fillStyle = '#e6eaec'; c.strokeStyle = '#7d878d'; c.lineWidth = 2; c.beginPath(); c.arc(x, y, 13, 0, 6.3); c.fill(); c.stroke();
    c.beginPath(); for (var j = 0; j < 4; j++) { c.moveTo(x, y); c.lineTo(x + Math.cos(PS.wr + j * 1.57) * 11, y + Math.sin(PS.wr + j * 1.57) * 11); } c.stroke();
  }
}
