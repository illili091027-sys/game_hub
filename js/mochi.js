/* ============================================================
   🍡 찹쌀떡 공방 — 손님 주문대로 과일 찹쌀떡을 만들어요
   반죽(물 붓고 조물조물 → 3개로 나누기) → 손님마다: 과일 손질 → 소 → 과일 넣기
   → 조물조물 감싸기 → 가루 묻히기 → 반으로 자르기 → 내기
   그림은 js/mochi_art.js 에서 캔버스로 직접 그려요
   ============================================================ */
var MC = null, MC_RAF = null, MC_AC = null;
var MC_KEY = 'gamehub_mochi_v2';
var MC_BATCHES = 2;          /* 하루 = 반죽 2번 = 손님 6명 */
var MC_PER_DAY = 6;          /* 손님은 한 명씩 들어와요 (좋은 피자, 위대한 피자처럼) */
var MC_W = 600, MC_H = 480;

var MC_FILLS = {
  none: { n: '소 없음', c: '#eee' },
  pat: { n: '팥앙금', c: '#5a3330' },
  yog: { n: '요거트 크림', c: '#fbf8f0' },
  blue: { n: '블루베리 요거트', c: '#bba6d8' },
  yuzu: { n: '유자 요거트', c: '#fff3d6' },
  kada: { n: '카다이프 초코', c: '#5e4329' }
};
var MC_FRUITS = {
  straw: { n: '딸기', prep: '꼭지 자르기' },
  blueb: { n: '블루베리', prep: null },
  muscat: { n: '샤인머스캣', prep: null },
  mandarin: { n: '통귤', prep: '껍질 벗기기' },
  kiwi: { n: '골드키위', prep: '껍질 벗기기' },
  pine: { n: '파인애플', prep: '껍질 자르기' },
  persim: { n: '홍시', prep: '꼭지 떼기' }
};
/* 메뉴 10가지: 소(몇 숟갈) · 과일(몇 개) · 값(원) · 몇 일차부터 */
var MC_MENU = [
  { id: 'straw', n: '생딸기 찹쌀떡', fill: 'pat', sc: 2, fruit: 'straw', cnt: 1, price: 4500, day: 1 },
  { id: 'mand', n: '통귤 찹쌀떡', fill: 'pat', sc: 2, fruit: 'mandarin', cnt: 1, price: 4500, day: 1 },
  { id: 'persim', n: '홍시 찹쌀떡', fill: 'none', sc: 0, fruit: 'persim', cnt: 1, price: 4500, day: 1 },
  { id: 'kiwi', n: '골드키위 찹쌀떡', fill: 'pat', sc: 2, fruit: 'kiwi', cnt: 1, price: 4500, day: 2 },
  { id: 'pine', n: '허니골드 파인애플 찹쌀떡', fill: 'pat', sc: 2, fruit: 'pine', cnt: 1, price: 4000, day: 2 },
  { id: 'strawyog', n: '생딸기 요거트 찹쌀떡', fill: 'yog', sc: 2, fruit: 'straw', cnt: 1, price: 6000, day: 3 },
  { id: 'muscat', n: '샤인머스캣 요거트 찹쌀떡', fill: 'yog', sc: 2, fruit: 'muscat', cnt: 3, price: 6000, day: 3 },
  { id: 'blue', n: '블루베리 요거트 찹쌀떡', fill: 'blue', sc: 2, fruit: 'blueb', cnt: 4, price: 6000, day: 3 },
  { id: 'yuzu', n: '통귤 유자 요거트 찹쌀떡', fill: 'yuzu', sc: 2, fruit: 'mandarin', cnt: 1, price: 6000, day: 4 },
  { id: 'dubai', n: '두바이 초코 찹쌀떡', fill: 'kada', sc: 3, fruit: 'none', cnt: 0, price: 6500, day: 5 }
];
var MC_BATCH_STEPS = ['water', 'knead', 'divide'];
var MC_STEPS = ['prep', 'fill', 'fruit', 'wrap', 'powder', 'cut', 'serve'];
var MC_STEP_NAME = { water: '물 붓기', knead: '조물조물 반죽', divide: '3개로 나누기', prep: '과일 손질', fill: '소', fruit: '과일 넣기', wrap: '조물조물 감싸기', powder: '가루 묻히기', cut: '반 자르기', serve: '내기' };
var MC_GUEST_COLS = ['#ffd6c9', '#ffe7a8', '#d6ecff', '#e3d9ff', '#d8f2df', '#ffd9ea', '#f5e1cf'];
/* 손님 그림 (img/mochi/이름.webp 앞모습 + 이름_spin.webp 한 바퀴 12장) */
var MC_GUEST_IMGS = ['monkey', 'capy', 'pig', 'dog1', 'dog2', 'bunny', 'lion', 'frog', 'panda', 'chick', 'bear', 'dog3', 'otter', 'cat1', 'elephant', 'cat2', 'hamster', 'penguin', 'dog4', 'bear2'];
var MC_IMG = {};
function mcImg(name) {
  if (MC_IMG[name]) return MC_IMG[name].ok ? MC_IMG[name] : null;
  var o = MC_IMG[name] = { ok: false, front: new Image(), spin: new Image(), n: 0 };
  o.front.onload = function () { o.ok = true; }; o.front.src = 'img/mochi/' + name + '.webp';
  o.spin.onload = function () { o.spinOk = true; }; o.spin.src = 'img/mochi/' + name + '_spin.webp';
  return null;
}
MC_GUEST_IMGS.forEach(mcImg);

function mcSave() { try { localStorage.setItem(MC_KEY, JSON.stringify({ day: MC.day, money: MC.money, best: MC.best, made: MC.madeTotal })); } catch (e) {} }
function mcLoad() { try { return JSON.parse(localStorage.getItem(MC_KEY) || 'null') || {}; } catch (e) { return {}; } }
function mcWon(n) { return Math.round(n).toLocaleString('ko-KR') + '원'; }
function mcIdeal(m) { return { skin: 'rice', fill: m.fill, sc: m.sc, fruit: m.fruit, cnt: m.cnt, wrap: 1.1, cutOff: 0, cutAng: 0, powder: .7 }; }
function mcEaseOut(t) { return 1 - Math.pow(1 - t, 3); }
function mcEaseBack(t) { var c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); }

function stopMochiGame() { cancelAnimationFrame(MC_RAF); MC_RAF = null; if (MC) MC.stopped = true; }
function startMochiGame() {
  stopMochiGame();
  var sv = mcLoad();
  MC = { day: sv.day || 1, money: sv.money || 0, best: sv.best || 0, madeTotal: sv.made || 0, stopped: false };
  mcInitCanvas();
  mcShowIntro();
  MC_RAF = requestAnimationFrame(mcLoop);
}

/* ---------- 메뉴판 (하루 시작 전) ---------- */
function mcShowIntro() {
  MC.phase = 'intro';
  var menu = MC_MENU.filter(function (m) { return m.day <= MC.day; });
  var newOnes = MC_MENU.filter(function (m) { return m.day === MC.day; });
  document.getElementById('mc-panel').innerHTML = '<div class="mc-intro"><div class="mc-intro-day">' + MC.day + '일차</div>' +
    '<div class="mc-intro-sub">손님이 한 명씩 와서 주문해요 · 반죽 한 번에 찹쌀떡 3개 · 오늘은 손님 ' + MC_PER_DAY + '명 · 지금까지 번 돈 ' + mcWon(MC.money) + '</div>' +
    (newOnes.length && MC.day > 1 ? '<div class="mc-new">✨ 새 메뉴: ' + newOnes.map(function (m) { return m.n; }).join(', ') + '</div>' : '') +
    '<div class="mc-menu-grid">' + menu.map(function (m) { return '<div class="mc-menu-item"><canvas class="mc-mini" data-menu="' + m.id + '"></canvas><b>' + m.n + '</b><span>' + mcWon(m.price) + '</span><small>' + mcRecipeText(m) + '</small></div>'; }).join('') + '</div>' +
    '<button class="btn btn-primary mc-big" onclick="mcStartDay()">가게 문 열기 🍡</button>' +
    (MC.day > 1 ? ' <button class="btn btn-ghost" onclick="mcResetAll()">처음부터 다시</button>' : '') + '</div>';
  var cs = document.querySelectorAll('canvas.mc-mini');
  for (var i = 0; i < cs.length; i++) {
    var m = MC_MENU.find(function (x) { return x.id === cs[i].getAttribute('data-menu'); });
    cs[i].width = 280; cs[i].height = 250; cs[i].style.width = '140px'; cs[i].style.height = '125px';
    var g = cs[i].getContext('2d'), mini = typeof m3Mini === 'function' && m3Ok() ? m3Mini(m, 140, 125) : null;
    if (mini) g.drawImage(mini, 0, 0, 280, 250); else { g.scale(2, 2); mcaCut(g, 70, 112, 0.5, mcIdeal(m), 1); }
  }
  document.getElementById('mc-stage').style.display = 'none';
  mcHud();
}
function mcRecipeText(m) {
  return (m.fill === 'none' ? '소 없음' : MC_FILLS[m.fill].n + ' ' + m.sc + '숟갈') + (m.fruit === 'none' ? '' : ' · ' + MC_FRUITS[m.fruit].n + (m.cnt > 1 ? ' ' + m.cnt + '개' : ''));
}
function mcResetAll() { if (!confirm('1일차부터 다시 할까요? 번 돈도 처음으로 돌아가요.')) return; MC.day = 1; MC.money = 0; mcSave(); mcShowIntro(); }

/* ---------- 하루 · 반죽 한 판 ---------- */
function mcStartDay() {
  MC.phase = 'play'; MC.batchNo = 0; MC.dayMoney = 0; MC.dayStars = 0; MC.log = []; MC.portions = 0; MC.custNo = 0;
  MC.dough = { water: 0, knead: 0, pour: null, squish: 0 };
  var faces = MC_GUEST_IMGS.slice().sort(function () { return Math.random() - .5; });
  MC.faceQ = faces;
  document.getElementById('mc-panel').innerHTML = '';
  document.getElementById('mc-stage').style.display = '';
  mcResize(); mcAudio();
  mcNextCustomer();
}
/* 손님 말투: 주문을 대화처럼 */
var MC_SAY = [
  '{n} 하나 주세요!', '음~ 오늘은 {n}으로 할래요', '{f} 들어간 거 있죠? {n} 주세요!', '여기 {n} 맛집이라면서요? 하나요!',
  '안녕하세요~ {n} 하나 부탁해요', '친구가 {n} 꼭 먹어 보래서 왔어요', '단면 예쁘게 잘라 주세요! {n}이요', '{n}! 빨리요 배고파요 🥺'
];
var MC_REACT = {
  3: ['우와 단면 미쳤다…! 사진 찍어도 돼요? 📸', '이거 완전 제 스타일이에요! 또 올게요 💕', '말랑말랑 쫀득쫀득! 최고예요!'],
  2: ['음~ 맛있네요! 다음엔 더 예쁘게요?', '괜찮아요, 잘 먹을게요 😊', '나쁘지 않네요~'],
  1: ['음… 제가 주문한 거 맞나요?', '이건 좀 아쉽네요…', '흠… 맛은 있는데…'],
  0: ['이게 뭐예요?! 😠', '주문이랑 완전 달라요!', '…돈 못 내요.']
};
function mcSayOrder(m) {
  var t = MC_SAY[Math.floor(Math.random() * MC_SAY.length)];
  if (m.fruit === 'none' && t.indexOf('{f}') >= 0) t = MC_SAY[0];
  return t.replace('{n}', m.n).replace('{f}', m.fruit !== 'none' ? MC_FRUITS[m.fruit].n : '');
}
function mcNextCustomer() {
  if ((MC.log || []).length >= MC_PER_DAY) { mcEndDay(); return; }
  MC.custNo++;
  var menu = MC_MENU.filter(function (m) { return m.day <= MC.day; });
  var pool = menu.concat(menu.filter(function (m) { return m.day === MC.day; }));
  var base = pool[Math.floor(Math.random() * pool.length)], m = Object.assign({}, base);
  var extra = '';
  /* 가끔은 '팥 듬뿍!' 같은 부탁도 해요 */
  if (m.fill !== 'none' && m.sc < 4 && Math.random() < .25 + MC.day * .04) { m.sc++; extra = MC_FILLS[m.fill].n + ' 듬뿍! (' + m.sc + '숟갈)'; }
  var now = performance.now(), pat = Math.max(110, 170 - MC.day * 8) * 1000 + (MC.portions <= 0 ? 60000 : 0);
  var G = { menu: m, face: MC.faceQ[(MC.custNo - 1) % MC.faceQ.length], col: MC_GUEST_COLS[Math.floor(Math.random() * MC_GUEST_COLS.length)],
    t0: now, pat: pat, enter: now, done: false, gone: false, stars: null, say: mcSayOrder(m) + (extra ? '\n' + extra : ''), accepted: false };
  MC.guests = [G]; MC.active = -1; MC.cur = null;
  MC.step = 'order'; MC.anim = null; MC.result = null;
  mcBeep('drop');
  mcRender();
}
/* "네, 만들어 드릴게요!" → 반죽이 없으면 반죽부터, 있으면 바로 떡 만들기 */
function mcAccept() {
  var G = MC.guests[0]; if (!G) return;
  G.accepted = true; mcBeep('tap');
  if (MC.portions <= 0) {
    MC.batchNo++;
    MC.dough = { water: 0, knead: 0, pour: null, squish: 0 };
    MC.active = -1; MC.step = 'water'; MC.anim = null; mcRender();
  } else mcNextPortion();
}
function mcNextPortion() {
  var G = MC.guests[0];
  if (!G || G.done || G.gone) { mcLeave(); return; }
  if (MC.step === 'dividing') MC.portions = 3;
  MC.portions--;
  MC.active = 0;
  MC.cur = { fruit: null, prepped: false, fill: null, sc: 0, mixed: false, cnt: 0, wrap: 0, powder: 0, pmap: [], pcells: {}, cutOff: null, cutAng: 0 };
  MC.step = 'prep'; MC.anim = { k: 'pop', t: performance.now() }; MC.cutLine = null; MC.swipe = null; MC.result = null;
  mcRender();
}
/* 손님이 나가고 다음 손님 */
function mcLeave() {
  var G = MC.guests[0];
  if (G) G.leaveT = performance.now();
  MC.step = 'leaving'; mcRender();
  setTimeout(function () { if (MC && MC.phase === 'play') mcNextCustomer(); }, 650);
}

/* ---------- 아래쪽 버튼들 ---------- */
function mcRender() {
  var s = MC.step, c = MC.cur, h = '';
  var list = MC.active < 0 ? MC_BATCH_STEPS : MC_STEPS;
  if (s === 'order' || s === 'leaving') list = [];
  var steps = list.map(function (k) { var i = list.indexOf(k), j = list.indexOf(s); return '<span class="mc-st' + (i === j ? ' on' : '') + (i < j || s === 'result' ? ' done' : '') + '">' + MC_STEP_NAME[k] + '</span>'; }).join('');
  steps = '<span class="mc-st-who">' + (MC.custNo || 1) + '번째 손님</span>' + (MC.active < 0 && list.length ? '<span class="mc-st-who mc-st-dough">반죽 만들기</span>' : '') + steps + '<span class="mc-st-left">반죽 ' + Math.max(0, MC.portions || 0) + '개 남음</span>';
  if (s === 'order') {
    var G0 = MC.guests[0];
    h = '<div class="mc-hint">' + (MC.portions <= 0 ? '반죽이 없어요! 주문을 받으면 <b>반죽부터</b> 만들어요' : '주문을 잘 보고 받아요 · 남은 반죽 ' + MC.portions + '개') + '</div>' +
      '<div class="mc-btns"><button class="btn btn-primary mc-big" onclick="mcAccept()">🙋 네, 만들어 드릴게요!</button></div>';
  } else if (s === 'leaving') {
    h = '';
  } else if (s === 'water') {
    h = '<div class="mc-hint">찹쌀가루에 물을 부어요. 버튼을 <b>꾹 누르고</b> 있다가 초록 칸에서 떼요</div>' + mcGauge('mc-g', MC.dough.water / 1.5, 0.85 / 1.5, 1.1 / 1.5) +
      '<div class="mc-btns"><button class="mc-hold" id="mc-pour">💧 꾹 눌러서 물 붓기</button></div>';
  } else if (s === 'knead') {
    h = '<div class="mc-hint">반죽 위를 <b>문질러서 조물조물</b> 치대요. 매끈해질 때까지!</div>' + mcGauge('mc-g', MC.dough.knead, 1, 1, true) +
      (MC.dough.knead >= 1 ? '<div class="mc-btns"><button class="btn btn-primary" onclick="mcGo(\'divide\')">다 됐어요 →</button></div>' : '');
  } else if (s === 'divide') {
    h = '<div class="mc-hint">매끈한 반죽을 3개로 똑같이 나눠요</div><div class="mc-btns"><button class="btn btn-primary mc-big" onclick="mcDivide()">✂️ 3개로 나누기</button></div>';
  } else if (s === 'prep') {
    if (!c.fruit) h = '<div class="mc-hint">손님 주문에 맞는 과일을 골라요 · 과일 없는 메뉴면 바로 다음</div><div class="mc-btns">' +
      Object.keys(MC_FRUITS).map(function (k) { return '<button class="mc-pick" onclick="mcPickFruit(\'' + k + '\')"><span class="mc-fic" data-f="' + k + '"></span>' + MC_FRUITS[k].n + '</button>'; }).join('') +
      '</div><div class="mc-btns mc-sub"><button class="btn btn-ghost" onclick="mcGo(\'fill\')">과일 없이 다음 →</button></div>';
    else if (MC_FRUITS[c.fruit].prep && !c.prepped) h = '<div class="mc-hint">🔪 칼로 과일 위를 <b>쓱 그어서</b> ' + MC_FRUITS[c.fruit].prep + '</div><div class="mc-btns mc-sub"><button class="btn btn-ghost" onclick="mcUnpick()">↺ 다른 과일</button></div>';
    else h = '<div class="mc-hint">손질 끝! 이제 떡피에 소를 올려요</div><div class="mc-btns"><button class="btn btn-ghost" onclick="mcUnpick()">↺ 다른 과일</button><button class="btn btn-primary" onclick="mcGo(\'fill\')">다음 →</button></div>';
  } else if (s === 'fill') {
    h = '<div class="mc-hint">소를 숟갈로 떠서 올려요 · 소 없는 메뉴면 바로 다음</div><div class="mc-btns">' +
      ['pat', 'yog', 'blue', 'yuzu', 'kada'].map(function (k) { return '<button class="mc-pick" onclick="mcAddFill(\'' + k + '\')"><i style="background:' + MC_FILLS[k].c + '"></i>' + MC_FILLS[k].n + '</button>'; }).join('') +
      '</div><div class="mc-btns mc-sub"><span class="mc-count">' + (c.sc ? MC_FILLS[c.fill].n + ' ' + c.sc + '숟갈' : '아직 안 올렸어요') + '</span><button class="btn btn-ghost" onclick="mcClearFill()">↺ 덜어내기</button><button class="btn btn-primary" onclick="mcGo(\'fruit\')">다음 →</button></div>';
  } else if (s === 'fruit') {
    h = c.fruit ? '<div class="mc-hint">손질한 ' + MC_FRUITS[c.fruit].n + '를 소 위에 올려요</div><div class="mc-btns"><button class="mc-pick mc-pick-big" onclick="mcAddFruit()"><span class="mc-fic" data-f="' + c.fruit + '"></span>' + MC_FRUITS[c.fruit].n + ' 올리기</button></div>' +
      '<div class="mc-btns mc-sub"><span class="mc-count">' + c.cnt + '개 올림</span><button class="btn btn-ghost" onclick="mcClearFruit()">↺ 내려놓기</button><button class="btn btn-primary" onclick="mcGo(\'wrap\')">다음 →</button></div>'
      : '<div class="mc-hint">과일 없이 만들어요</div><div class="mc-btns"><button class="btn btn-primary" onclick="mcGo(\'wrap\')">다음 →</button></div>';
  } else if (s === 'wrap') {
    h = '<div class="mc-hint">떡피를 <b>문질러서 조물조물</b> 감싸요 · 초록 칸에서 멈춰요 (너무 주무르면 얇아져요)</div>' + mcGauge('mc-g', c.wrap / 1.5, 1 / 1.5, 1.25 / 1.5) +
      '<div class="mc-btns"><button class="btn btn-primary" id="mc-wrap-done" onclick="mcWrapDone()"' + (c.wrap < 0.3 ? ' disabled' : '') + '>다 감쌌어요 ✋</button></div>';
  } else if (s === 'powder') {
    h = '<div class="mc-hint">체를 들고 떡 위를 <b>문질러서</b> 가루를 골고루 묻혀요</div>' + mcGauge('mc-g', mcPowderCover(), 0.85, 1, true) +
      '<div class="mc-btns"><button class="btn btn-primary" onclick="mcGo(\'cut\')">다 묻혔어요 →</button></div>';
  } else if (s === 'cut') {
    h = '<div class="mc-hint">떡 위를 <b>위에서 아래로 쓱</b> 그어서 반으로! 가운데를 곧게 자를수록 단면이 예뻐요</div>';
  } else if (s === 'serve') {
    h = '<div class="mc-hint">단면을 확인하고 손님에게 내요</div><div class="mc-btns"><button class="btn btn-primary mc-big" onclick="mcServe()">🍡 내기</button></div>';
  } else if (s === 'result') {
    var r = MC.result, more = MC.guests.some(function (g) { return !g.done && !g.gone; });
    h = '<div class="mc-result"><div class="mc-stars">' + '★★★'.slice(0, r.stars) + '<span>' + '★★★'.slice(r.stars) + '</span></div>' +
      '<div class="mc-pay">+' + mcWon(r.pay) + (r.tip ? ' <small>(팁 ' + mcWon(r.tip) + ')</small>' : '') + '</div>' +
      '<div class="mc-why">' + (r.notes.length ? r.notes.map(function (x) { return '<span>' + x + '</span>'; }).join('') : '<span class="good">완벽해요! 사진 찍고 싶은 단면이에요 📸</span>') + '</div>' +
      '<button class="btn btn-primary" onclick="mcLeave()">' + ((MC.log || []).length >= MC_PER_DAY ? '오늘 정산 보기' : '👋 다음 손님 받기 →') + '</button></div>';
  }
  document.getElementById('mc-steps').innerHTML = steps;
  document.getElementById('mc-ctrl').innerHTML = h;
  var fics = document.querySelectorAll('.mc-fic');
  for (var i = 0; i < fics.length; i++) mcFruitIcon(fics[i], fics[i].getAttribute('data-f'));
  if (s === 'water') mcBindHold('mc-pour');
  mcHud();
}
function mcGauge(id, v, a, b, full) {
  return '<div class="mc-gauge">' + (full ? '' : '<div class="mc-gauge-ok" style="left:' + (a * 100) + '%;width:' + ((b - a) * 100) + '%"></div>') +
    '<div class="mc-gauge-fill' + (full ? ' full' : '') + '" id="' + id + '" style="width:' + Math.min(100, v * 100) + '%"></div></div>';
}
function mcSetGauge(v) { var f = document.getElementById('mc-g'); if (f) f.style.width = Math.min(100, v * 100) + '%'; }
function mcFruitIcon(el, f) {
  var cv = document.createElement('canvas'); cv.width = 64; cv.height = 64; cv.style.width = '32px'; cv.style.height = '32px';
  var g = cv.getContext('2d'); g.scale(2, 2); mcaFruitWhole(g, 16, 14, 0.24, f, false, 6);
  el.appendChild(cv);
}
function mcGo(step) { MC.step = step; MC.anim = { k: step, t: performance.now() }; mcBeep('tap'); mcRender(); }

/* 물 붓기: 꾹 누르기 */
function mcBindHold(id) {
  var b = document.getElementById(id); if (!b) return;
  var down = function (e) { e.preventDefault(); if (MC.dough.pour) return; MC.dough.pour = { t: performance.now(), v0: MC.dough.water }; mcBeep('pour'); };
  var up = function (e) {
    if (!MC.dough.pour) return; e.preventDefault(); MC.dough.pour = null;
    var w = MC.dough.water;
    mcToast(w < 0.85 ? '물이 부족해서 퍽퍽해요' : w > 1.1 ? '물이 많아서 질척해요' : '물 양 딱 좋아요!');
    mcBeep(w >= 0.85 && w <= 1.1 ? 'good' : 'tap');
    setTimeout(function () { if (MC && MC.step === 'water') mcGo('knead'); }, 700);
  };
  b.addEventListener('pointerdown', down); b.addEventListener('pointerup', up); b.addEventListener('pointerleave', up); b.addEventListener('pointercancel', up);
}
function mcDivide() { MC.anim = { k: 'divide', t: performance.now() }; mcBeep('cut'); MC.step = 'dividing'; mcRender(); setTimeout(function () { if (MC && MC.step === 'dividing') mcNextPortion(); }, 1100); }

function mcPickFruit(k) { MC.cur.fruit = k; MC.cur.prepped = !MC_FRUITS[k].prep; MC.anim = { k: 'pop', t: performance.now() }; mcBeep('drop'); mcRender(); }
function mcUnpick() { MC.cur.fruit = null; MC.cur.prepped = false; MC.cur.cnt = 0; mcRender(); }
function mcAddFill(k) {
  var c = MC.cur;
  if (c.fill && c.fill !== k && c.sc > 0) c.mixed = true;
  if (c.sc >= 4) { mcToast('더는 못 넣어요! 터질 것 같아요'); return; }
  c.fill = k; c.sc++; MC.anim = { k: 'scoop', t: performance.now() }; mcBeep('scoop'); mcRender();
}
function mcClearFill() { MC.cur.fill = null; MC.cur.sc = 0; MC.cur.mixed = false; mcRender(); }
function mcAddFruit() { var c = MC.cur; if (c.cnt >= 5) { mcToast('너무 많아요!'); return; } c.cnt++; MC.anim = { k: 'drop', t: performance.now() }; mcBeep('drop'); mcRender(); }
function mcClearFruit() { MC.cur.cnt = 0; mcRender(); }
function mcWrapDone() {
  var w = MC.cur.wrap;
  mcToast(w < 1 ? '덜 감싸서 틈이 생겼어요' : w > 1.25 ? '너무 주물러서 떡피가 얇아졌어요' : '동글동글 예쁘게 감쌌어요!');
  mcBeep(w >= 1 && w <= 1.25 ? 'good' : 'tap');
  MC.cur.wrapFinal = w;
  mcGo('powder');
}

/* ---------- 캔버스 · 손 동작 ---------- */
function mcInitCanvas() {
  var cv = document.getElementById('mc-canvas'); if (!cv) return;
  MC.cv = cv; MC.g = cv.getContext('2d');
  if (cv.mcInit) return; cv.mcInit = true;
  var last = null;
  cv.addEventListener('pointerdown', function (e) {
    if (!MC || MC.phase !== 'play') return;
    e.preventDefault(); try { cv.setPointerCapture(e.pointerId); } catch (er) {}
    var p = mcPt(e); last = p; MC.ptr = p;
    if (MC.step === 'cut' && MC.cur.cutOff == null) MC.cutLine = { a: p, b: p, on: true };
    if (MC.step === 'prep' && MC.cur.fruit && !MC.cur.prepped) MC.swipe = { a: p, b: p };
  });
  cv.addEventListener('pointermove', function (e) {
    if (!MC || MC.phase !== 'play') return;
    var p = mcPt(e); MC.ptr = p;
    if (!last) return; e.preventDefault();
    var d = Math.hypot(p.x - last.x, p.y - last.y); last = p;
    if (MC.step === 'knead' && mcNear(p, 300, 300, 150)) { MC.dough.knead = Math.min(1, MC.dough.knead + d / 1400); MC.dough.squish = Math.min(1, MC.dough.squish + d / 60); mcSetGauge(MC.dough.knead); mcRub(); if (MC.dough.knead >= 1 && !MC.dough.doneMsg) { MC.dough.doneMsg = true; mcToast('반죽이 매끈해졌어요!'); mcBeep('good'); mcRender(); } }
    else if (MC.step === 'wrap' && mcNear(p, 300, 300, 150)) { MC.cur.wrap = Math.min(1.6, MC.cur.wrap + d / 1100); mcSetGauge(MC.cur.wrap / 1.5); mcRub(); var b = document.getElementById('mc-wrap-done'); if (b && MC.cur.wrap >= 0.3) b.disabled = false; }
    else if (MC.step === 'powder') mcDust(p, d);
    else if (MC.step === 'cut' && MC.cutLine && MC.cutLine.on) MC.cutLine.b = p;
    else if (MC.step === 'prep' && MC.swipe) MC.swipe.b = p;
  });
  var end = function () {
    last = null;
    if (!MC) return;
    if (MC.step === 'prep' && MC.swipe) {
      var a = MC.swipe.a, b = MC.swipe.b; MC.swipe = null;
      if (Math.hypot(b.x - a.x, b.y - a.y) > 50 && mcSegNear(a, b, 300, 290, 80)) { MC.cur.prepped = true; MC.anim = { k: 'prep', t: performance.now() }; mcBeep('cut'); mcToast(MC_FRUITS[MC.cur.fruit].prep + ' 끝!'); mcRender(); }
    }
    if (MC.step === 'cut' && MC.cutLine && MC.cutLine.on) mcCutEnd();
  };
  cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end);
  cv.addEventListener('pointerleave', function () { MC && (MC.ptr = null); });
}
function mcNear(p, x, y, r) { return Math.hypot(p.x - x, (p.y - y) * 1.2) < r; }
function mcSegNear(a, b, x, y, r) {
  var dx = b.x - a.x, dy = b.y - a.y, L = dx * dx + dy * dy, t = L ? ((x - a.x) * dx + (y - a.y) * dy) / L : 0; t = Math.max(0, Math.min(1, t));
  return Math.hypot(a.x + dx * t - x, a.y + dy * t - y) < r;
}
var MC_RUB_T = 0;
function mcRub() { var n = performance.now(); if (MC) MC.rubT = n; if (n - MC_RUB_T > 140) { MC_RUB_T = n; mcBeep('rub'); } }
function mcCutEnd() {
  MC.cutLine.on = false;
  var a = MC.cutLine.a, b = MC.cutLine.b, len = Math.hypot(b.x - a.x, b.y - a.y);
  if (len < 60) { MC.cutLine = null; mcToast('조금 더 길게 쓱 그어요'); return; }
  var cx = 300, cy = 300;
  var t = ((cx - a.x) * (b.x - a.x) + (cy - a.y) * (b.y - a.y)) / (len * len);
  var px = a.x + (b.x - a.x) * t, py = a.y + (b.y - a.y) * t;
  if (Math.hypot(px - cx, py - cy) > 110) { MC.cutLine = null; mcToast('떡 위를 지나가게 그어요'); return; }
  var ang = Math.abs(Math.atan2(b.x - a.x, b.y - a.y)); if (ang > Math.PI / 2) ang = Math.PI - ang;
  MC.cur.cutOff = Math.max(-1, Math.min(1, (px - cx) / 90));
  MC.cur.cutAng = Math.min(1, ang / 0.9);
  MC.anim = { k: 'cut', t: performance.now() };
  mcBeep('cut');
  setTimeout(function () { if (MC && MC.step === 'cut') mcGo('serve'); }, 900);
}
/* 가루: 체를 문지르는 자리에 가루가 쌓여요 (떡 위 8x6 칸 중 몇 칸 덮었는지) */
var MC_DOME = { x: 300, y: 405, s: 1.0 };
function mcDust(p, d) {
  var c = MC.cur, D = MC_DOME, top = D.y - 178 * D.s, w = 122 * D.s;
  if (p.y < top - 40 || p.y > D.y + 10 || Math.abs(p.x - D.x) > w + 30) return;
  var n = Math.min(6, 1 + Math.floor(d / 6));
  for (var i = 0; i < n; i++) {
    var x = p.x + (Math.random() - .5) * 46, y = p.y + 14 + (Math.random() - .5) * 30;
    if (c.pmap.length < 900) c.pmap.push([x, y, 0.35 + Math.random() * .5, 0.7 + Math.random() * 1.5]);
    var cx = Math.floor((x - (D.x - w)) / (2 * w) * 8), cy = Math.floor((y - top) / (D.y - top) * 6);
    if (cx >= 0 && cx < 8 && cy >= 0 && cy < 6) c.pcells[cx + ',' + cy] = (c.pcells[cx + ',' + cy] || 0) + 1;
  }
  c.powder = Math.min(1.4, c.powder + d / 4000);
  mcSetGauge(mcPowderCover());
  if (Math.random() < .3) mcBeep('dust');
}
/* 떡 모양 안쪽 칸만 세요 (모서리 빈칸 제외) */
var MC_PCELLS = null;
function mcPowderCells() {
  if (MC_PCELLS) return MC_PCELLS;
  var D = MC_DOME, top = D.y - 178 * D.s, w = 122 * D.s, out = [];
  var cv = document.createElement('canvas'); cv.width = MC_W; cv.height = MC_H; var g = cv.getContext('2d');
  mcaDomePath(g, D.x, D.y, D.s);
  for (var cx = 0; cx < 8; cx++) for (var cy = 0; cy < 6; cy++) {
    var x = D.x - w + (cx + .5) * (2 * w / 8), y = top + (cy + .5) * ((D.y - top) / 6);
    if (g.isPointInPath(x, y)) out.push(cx + ',' + cy);
  }
  return (MC_PCELLS = out);
}
function mcPowderCover() { var cells = mcPowderCells(), n = 0; cells.forEach(function (k) { if ((MC.cur.pcells[k] || 0) >= 3) n++; }); return n / cells.length; }

function mcPt(e) { var r = MC.cv.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width * MC_W, y: (e.clientY - r.top) / r.height * MC_H }; }
function mcResize() {
  if (!MC || !MC.cv) return;
  var wrap = document.getElementById('mc-stage'), w = Math.min(880, (wrap && wrap.clientWidth) || Math.min(600, window.innerWidth - 24), Math.max(320, Math.round((window.innerHeight - 330) * MC_W / MC_H))), dpr = Math.min(2.5, window.devicePixelRatio || 1);   /* 큰 화면에선 더 크게, 선명하게 */
  MC.cv.style.width = w + 'px'; MC.cv.style.height = Math.round(w * MC_H / MC_W) + 'px';
  MC.cv.width = Math.round(w * dpr); MC.cv.height = Math.round(w * MC_H / MC_W * dpr);
  MC.k = MC.cv.width / MC_W;
}
window.addEventListener('resize', function () { var v = document.getElementById('mochi'); if (MC && v && v.classList.contains('active')) mcResize(); });

function mcLoop() {
  if (!MC || MC.stopped) return;
  MC_RAF = requestAnimationFrame(mcLoop);
  if (MC.phase !== 'play' || !MC.g) return;
  var now = performance.now();
  /* 물 붓는 중 */
  if (MC.dough && MC.dough.pour) { MC.dough.water = Math.min(1.5, MC.dough.pour.v0 + (now - MC.dough.pour.t) / 1700); mcSetGauge(MC.dough.water / 1.5); }
  if (MC.dough) MC.dough.squish *= 0.9;
  /* 기다리다 가는 손님 */
  (MC.guests || []).forEach(function (G, i) {
    if (!G.done && !G.gone && now - G.t0 > G.pat && MC.step !== 'result' && MC.step !== 'serve' && MC.step !== 'leaving') {
      G.gone = true; MC.log.push({ n: G.menu.n, stars: 0, pay: 0, why: '기다리다 갔어요' }); mcToast('😢 손님이 기다리다 갔어요'); mcBeep('bad');
      G.leaveT = now + 900; setTimeout(function () { if (MC && MC.phase === 'play') mcNextCustomer(); }, 1500);
    }
  });
  mcDraw(now);
}

/* ---------- 그리기 ---------- */
function mcDraw(now) {
  var g = MC.g, k = MC.k;
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.drawImage(mcaTable(MC_W, MC_H, k), 0, 0);
  g.setTransform(k, 0, 0, k, 0, 0);
  var an = MC.anim, at = an ? (now - an.t) / 1000 : 9, s = MC.step, c = MC.cur, D = MC.dough;
  var bx = 300, by = 312, items = [], post = [];
  var use3 = typeof m3Render === 'function' && m3Ok();
  if (s === 'order' || s === 'leaving') {
    /* 주문 받는 중: 작업대엔 남은 반죽만 */
    var nP = Math.max(0, MC.portions || 0);
    for (var pi = 0; pi < nP; pi++) { mcaShadow(g, 230 + pi * 70, 398, 40, 8, .3); items.push({ t: 'dough', x: 230 + pi * 70, y: 378, r: 34, water: D ? D.water : 1, knead: 1 }); }
    if (!nP) post.push(function () { g.fillStyle = 'rgba(90,60,40,.45)'; g.font = '20px LeeSeoyun, "Noto Sans KR", sans-serif'; g.textAlign = 'center'; g.fillText('반죽이 다 떨어졌어요', 300, 320); });
  } else if (MC.active < 0) {
    /* 반죽 */
    if (s === 'water' || s === 'knead') {
      mcaShadow(g, bx, by + 75, 150, 22, .3);
      items.push({ t: 'bowl', x: bx, y: by + 30 });
      items.push({ t: 'dough', x: bx, y: by + (s === 'water' ? 30 : 22), r: s === 'water' ? 84 : 92, water: D.water, knead: Math.round(D.knead * 10) / 10, squish: Math.round(D.squish * 3) / 3 });
      post.push(function () {
        if (s === 'water' && D.pour) { g.strokeStyle = 'rgba(170,210,240,.75)'; g.lineWidth = 6; g.lineCap = 'round'; g.beginPath(); g.moveTo(bx + 40, 150); g.quadraticCurveTo(bx + 30, 210, bx + 20, by + 10); g.stroke(); mcJug(g, bx + 70, 140, true); }
        else if (s === 'water') mcJug(g, bx + 130, 180, false);
        if (s === 'knead' && MC.ptr && mcNear(MC.ptr, 300, 300, 150)) mcHand(g, MC.ptr.x, MC.ptr.y);
      });
    } else {
      var dv = an && an.k === 'divide' ? Math.min(1, at / 0.6) : 0, e = mcEaseOut(dv);
      if (dv <= 0) { mcaShadow(g, bx, by + 70, 110, 18, .3); items.push({ t: 'dough', x: bx, y: by + 22, r: 92, water: D.water, knead: 1 }); }
      else for (var i = 0; i < 3; i++) { mcaShadow(g, bx + (i - 1) * 140 * e, by + 70, 110 - 50 * e, 16, .3); items.push({ t: 'dough', x: bx + (i - 1) * 140 * e, y: by + 30, r: Math.round(92 - 40 * e), water: D.water, knead: 1 }); }
    }
  } else if (s === 'prep') {
    mcaShadow(g, 110, 418, 50, 9, .3);
    items.push({ t: 'dough', x: 110, y: 396, r: 40, water: D.water, knead: 1 });
    if (c.fruit) {
      mcaShadow(g, 300, 345, 70, 12, .3);
      items.push({ t: 'fruit', x: 300, y: 292, f: c.fruit, prepped: c.prepped, s: 1.3 });
      post.push(function () {
        if (MC.swipe) { g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineWidth = 4; g.lineCap = 'round'; g.beginPath(); g.moveTo(MC.swipe.a.x, MC.swipe.a.y); g.lineTo(MC.swipe.b.x, MC.swipe.b.y); g.stroke(); }
        if (!c.prepped) mcKnifeHint(g, now);
      });
    } else post.push(function () { g.fillStyle = 'rgba(90,60,40,.5)'; g.font = '19px LeeSeoyun, "Noto Sans KR", sans-serif'; g.textAlign = 'center'; g.fillText('주문을 보고 과일을 골라요', 300, 310); });
  } else if (s === 'fill' || s === 'fruit' || (s === 'wrap' && c.wrap < 1.0)) {
    var close = s === 'wrap' ? Math.round(c.wrap * 20) / 20 : 0, dropT = an && an.k === 'drop' ? Math.min(1, at / 0.26) : 1;
    mcaShadow(g, bx, by + 58, 160 - close * 70, 26 - close * 8, .28);
    items.push({ t: 'flat', x: bx, y: by + 48, s: 1, close: close, fill: c.fill, sc: c.sc, fruit: c.cnt ? c.fruit : null, cnt: c.cnt, drop: Math.round((1 - mcEaseOut(dropT)) * 10) / 10 });
    post.push(function () { if (s === 'wrap' && MC.ptr && mcNear(MC.ptr, 300, 300, 150)) mcHand(g, MC.ptr.x, MC.ptr.y); });
  } else if (s === 'wrap' || s === 'powder' || (s === 'cut' && c.cutOff == null)) {
    var D2 = MC_DOME, wv = c.wrapFinal != null ? c.wrapFinal : c.wrap;
    mcaShadow(g, D2.x, D2.y + 2, 100, 16, .38);
    items.push({ t: 'dome', x: D2.x, y: D2.y, s: D2.s, powder: Math.round(mcPowderCover() * 4) / 4, squish: s === 'wrap' && now - (MC.rubT || 0) < 150 ? 1 + Math.round(Math.sin(now / 70) * 2) / 2 : 0 });
    post.push(function () {
      g.save(); mcaDomePath(g, D2.x, D2.y, D2.s); g.clip();
      if (wv < 0.95) { var gap = (1 - wv) * 70; g.fillStyle = 'rgba(60,30,25,.35)'; g.beginPath(); g.ellipse(D2.x, D2.y - 170, gap * 1.05, gap * .5, 0, 0, 7); g.fill(); g.fillStyle = c.fruit && c.cnt ? '#d8453c' : '#4b2a27'; g.beginPath(); g.ellipse(D2.x, D2.y - 169, gap * .8, gap * .36, 0, 0, 7); g.fill(); }
      g.fillStyle = '#fffdf8'; for (var q = 0; q < c.pmap.length; q++) { var pp = c.pmap[q]; g.globalAlpha = Math.min(.8, pp[2]); g.beginPath(); g.arc(pp[0], pp[1], pp[3], 0, 7); g.fill(); }
      g.globalAlpha = 1; g.restore();
      if (s === 'wrap' && MC.ptr && mcNear(MC.ptr, 300, 300, 150)) mcHand(g, MC.ptr.x, MC.ptr.y);
      if (s === 'powder') mcSieve(g, MC.ptr ? MC.ptr.x : 430, MC.ptr ? MC.ptr.y : 200, now, !MC.ptr);
      if (s === 'cut') {
        g.setLineDash([8, 8]); g.strokeStyle = 'rgba(90,60,40,.35)'; g.lineWidth = 2; g.beginPath(); g.moveTo(300, 190); g.lineTo(300, 410); g.stroke(); g.setLineDash([]);
        if (MC.cutLine) { g.strokeStyle = 'rgba(255,255,255,.95)'; g.lineWidth = 5; g.lineCap = 'round'; g.beginPath(); g.moveTo(MC.cutLine.a.x, MC.cutLine.a.y); g.lineTo(MC.cutLine.b.x, MC.cutLine.b.y); g.stroke(); }
      }
    });
  } else {
    var ct = an && an.k === 'cut' ? Math.min(1, at / 0.7) : 1, sep = mcEaseOut(ct);
    var spec = { skin: 'rice', fill: c.fill, sc: c.sc, fruit: c.fruit, cnt: c.cnt, wrap: c.wrapFinal, cutOff: c.cutOff, cutAng: c.cutAng, powder: Math.min(1, mcPowderCover()) };
    mcaShadow(g, 300, 410, 150, 20, .35);
    items.push({ t: 'dome', x: 300 + 75 * sep, y: 392, s: .96, half: true, ry: Math.PI + .4, z: -60, powder: Math.round(mcPowderCover() * 4) / 4 });
    items.push({ t: 'cut', x: 300 - 42 * sep, y: 407, s: 1.02, spec: spec });
    post.push(function () {
      if (ct < 1) { g.globalAlpha = (1 - ct) * .5; g.fillStyle = '#fff'; mcaDomePath(g, 300 - 42 * sep, 407, 1.02); g.fill(); g.globalAlpha = 1; }
      if (s === 'result') {
        var pk = Math.min(1, (now - MC.resultT) / 600), G = MC.guests[MC.active];
        g.save(); g.globalAlpha = mcEaseOut(pk); mcaWrapped(g, 505, 452 - (1 - mcEaseOut(pk)) * 30, 0.5, mcaPaperColor(c.fruit && c.cnt ? c.fruit : 'none'), G ? G.menu.n : '', now); g.restore();
      }
    });
  }
  if (use3 && items.length) {
    var r3 = m3Render({ items: items }, k);
    if (r3) { g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(r3, 0, 0); g.setTransform(k, 0, 0, k, 0, 0); }
  } else mcDraw2D(g, items, now);
  post.forEach(function (f) { f(); });
  mcDrawGuests(g, now);
  mcaWarm(g, MC_W, MC_H);
}
/* three.js 를 못 쓰는 기기용 2D 그림 */
function mcDraw2D(g, items, now) {
  items.forEach(function (it) {
    if (it.t === 'bowl') mcBowl(g, it.x, it.y, true);
    else if (it.t === 'dough') mcaDough(g, it.x, it.y, it.r, 'rice', it.water, it.knead, now, it.squish || 0);
    else if (it.t === 'board') mcBoard(g, it.x, it.y);
    else if (it.t === 'fruit') mcaFruitWhole(g, it.x, it.y, it.s, it.f, it.prepped, 6);
    else if (it.t === 'flat') { mcaFlat(g, it.x, it.y - 38, 118, 'rice', it.close, now); mcFlatTop(g, it.x, it.y - 38, MC.cur, now, it.close); }
    else if (it.t === 'dome') mcaWhole(g, it.x, it.y, it.s, { skin: 'rice', wrap: 1.1, powder: it.powder }, { back: it.half, powderMap: [] });
    else if (it.t === 'cut') mcaCut(g, it.x, it.y, it.s, it.spec, 1);
  });
}
function mcBowl(g, x, y, front) {
  mcaShadow(g, x, y + 60, 160, 26, .35);
  g.beginPath(); g.ellipse(x, y + 10, 150, 60, 0, 0, Math.PI); g.lineTo(x - 150, y + 10); g.closePath();
  var gr = g.createLinearGradient(x - 150, 0, x + 150, 0); gr.addColorStop(0, '#c9d6da'); gr.addColorStop(.4, '#f4f8f9'); gr.addColorStop(1, '#b7c6cb'); g.fillStyle = gr; g.fill();
  g.beginPath(); g.ellipse(x, y + 10, 150, 22, 0, 0, 7); g.strokeStyle = 'rgba(255,255,255,.8)'; g.lineWidth = 3; g.stroke();
}
function mcJug(g, x, y, tilt) {
  g.save(); g.translate(x, y); g.rotate(tilt ? -0.7 : 0);
  mcaRR(g, -26, -40, 52, 70, 12); var gr = g.createLinearGradient(-26, 0, 26, 0); gr.addColorStop(0, 'rgba(200,225,240,.85)'); gr.addColorStop(.5, 'rgba(255,255,255,.9)'); gr.addColorStop(1, 'rgba(180,210,230,.85)'); g.fillStyle = gr; g.fill();
  g.fillStyle = 'rgba(140,190,225,.55)'; mcaRR(g, -22, -6, 44, 32, 8); g.fill();
  g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineWidth = 6; g.beginPath(); g.arc(30, -6, 14, -1.3, 1.3); g.stroke();
  g.restore();
}
function mcBoard(g, x, y) {
  mcaShadow(g, x, y + 70, 170, 26, .35);
  mcaRR(g, x - 160, y - 85, 320, 170, 22);
  var gr = g.createLinearGradient(0, y - 85, 0, y + 85); gr.addColorStop(0, '#e9c79a'); gr.addColorStop(1, '#cfa572'); g.fillStyle = gr; g.fill();
  g.save(); mcaRR(g, x - 160, y - 85, 320, 170, 22); g.clip(); g.strokeStyle = 'rgba(120,80,40,.12)'; g.lineWidth = 1.2; for (var i = 0; i < 16; i++) { g.beginPath(); g.moveTo(x - 160, y - 80 + i * 11); g.bezierCurveTo(x - 50, y - 84 + i * 11, x + 60, y - 74 + i * 11, x + 160, y - 80 + i * 11); g.stroke(); } g.restore();
}
function mcKnifeHint(g, now) {
  var t = (now % 1600) / 1600, x = 210 + t * 180, y = 230 + t * 110;
  g.save(); g.globalAlpha = Math.sin(t * Math.PI) * .8; g.translate(x, y); g.rotate(.55);
  mcaRR(g, -6, -50, 12, 60, 3); g.fillStyle = '#dfe5e8'; g.fill(); mcaRR(g, -7, 10, 14, 34, 5); g.fillStyle = '#7a5434'; g.fill(); g.restore();
}
/* 손 그림 대신: 누르는 자리에 말랑하게 눌리는 느낌만 (부드러운 빛 + 퍼지는 물결) */
function mcHand(g, x, y) {
  var now = performance.now(), moving = now - (MC.rubT || 0) < 120;
  var gr = g.createRadialGradient(x, y, 0, x, y, 34);
  gr.addColorStop(0, 'rgba(120,90,70,' + (moving ? .16 : .08) + ')'); gr.addColorStop(.6, 'rgba(120,90,70,.05)'); gr.addColorStop(1, 'rgba(120,90,70,0)');
  g.fillStyle = gr; g.beginPath(); g.ellipse(x, y, 34, 26, 0, 0, 7); g.fill();
  g.fillStyle = 'rgba(255,255,255,' + (moving ? .35 : .2) + ')'; g.beginPath(); g.ellipse(x - 6, y - 7, 12, 7, -.4, 0, 7); g.fill();
  if (moving) { var t = (now % 500) / 500; g.strokeStyle = 'rgba(255,255,255,' + (.5 * (1 - t)) + ')'; g.lineWidth = 2; g.beginPath(); g.ellipse(x, y, 16 + t * 26, 12 + t * 18, 0, 0, 7); g.stroke(); }
}
function mcSieve(g, x, y, now, idle) {
  g.save(); g.translate(x, y - 30); if (!idle) g.rotate(Math.sin(now / 60) * .06);
  g.beginPath(); g.ellipse(0, 0, 44, 16, 0, 0, 7); g.fillStyle = 'rgba(210,215,215,.5)'; g.fill(); g.strokeStyle = '#9aa3a6'; g.lineWidth = 4; g.stroke();
  g.strokeStyle = 'rgba(120,130,135,.35)'; g.lineWidth = .8; for (var i = -40; i <= 40; i += 5) { g.beginPath(); g.moveTo(i, -14); g.lineTo(i, 14); g.stroke(); }
  g.fillStyle = 'rgba(255,255,255,.8)'; g.beginPath(); g.ellipse(0, 2, 30, 8, 0, 0, 7); g.fill();
  g.strokeStyle = '#8a6a48'; g.lineWidth = 6; g.lineCap = 'round'; g.beginPath(); g.moveTo(42, -4); g.lineTo(90, -24); g.stroke();
  g.restore();
  if (!idle) { g.fillStyle = 'rgba(255,255,255,.7)'; for (i = 0; i < 6; i++) { g.beginPath(); g.arc(x + (Math.random() - .5) * 50, y - 10 + Math.random() * 40, 1.2, 0, 7); g.fill(); } }
}
/* 펼친 떡피 위의 소와 과일 (위에서) */
function mcFlatTop(g, x, y, c, now, close) {
  var sq = 1 - Math.min(1, close) * .45;
  if (c.fill && c.sc > 0) {
    var col = MC_FILLS[c.fill].c, an = MC.anim, pop = an && an.k === 'scoop' ? Math.min(1, (now - an.t) / 220) : 1;
    var fr = (24 + c.sc * 12) * (0.85 + 0.15 * pop) * sq;
    mcaShadow(g, x, y + 8, fr * 1.1, fr * .5, .3);
    g.beginPath(); for (var i = 0; i <= 28; i++) { var a = i / 28 * 6.283, r = fr * (1 + Math.sin(a * 4 + c.sc) * .07); g.lineTo(x + Math.cos(a) * r, y + 2 + Math.sin(a) * r * .72); }
    var gr = g.createRadialGradient(x - fr * .3, y - fr * .3, 2, x, y, fr); gr.addColorStop(0, mcaLight(col, .35)); gr.addColorStop(1, mcaLight(col, -.18)); g.fillStyle = gr; g.fill();
    if (c.fill === 'pat') { var rnd = mcaSeed(c.sc); for (i = 0; i < c.sc * 16; i++) { var a2 = rnd() * 6.283, d = Math.sqrt(rnd()) * fr * .85; g.fillStyle = '#7a4840'; g.beginPath(); g.ellipse(x + Math.cos(a2) * d, y + 2 + Math.sin(a2) * d * .72, 3.4, 2.2, a2, 0, 7); g.fill(); g.fillStyle = 'rgba(255,220,210,.3)'; g.beginPath(); g.arc(x + Math.cos(a2) * d - 1, y + 1 + Math.sin(a2) * d * .72, 1, 0, 7); g.fill(); } }
    if (c.fill === 'kada') { g.strokeStyle = '#b5b066'; g.lineWidth = 1.2; for (i = 0; i < 40; i++) { var a3 = i * 1.7, d3 = (i * 11 % 10) / 10 * fr * .8; g.beginPath(); g.moveTo(x + Math.cos(a3) * d3, y + Math.sin(a3) * d3 * .72); g.lineTo(x + Math.cos(a3) * d3 + 9 * Math.cos(a3 * 3), y + Math.sin(a3) * d3 * .72 + 4 * Math.sin(a3 * 3)); g.stroke(); } }
    g.fillStyle = 'rgba(255,255,255,.35)'; g.beginPath(); g.ellipse(x - fr * .3, y - fr * .25, fr * .35, fr * .15, -.3, 0, 7); g.fill();
  }
  if (c.fruit && c.cnt > 0) {
    var an2 = MC.anim, dropT = an2 && an2.k === 'drop' ? Math.min(1, (now - an2.t) / 260) : 1;
    var pos = c.cnt === 1 ? [[0, 0]] : [];
    for (i = 0; i < c.cnt && c.cnt > 1; i++) { var a4 = i / c.cnt * 6.283 - 1.2, R = c.fruit === 'blueb' ? 18 : 24; pos.push([Math.cos(a4) * R, Math.sin(a4) * R * .7]); }
    for (i = 0; i < pos.length; i++) {
      var dy = i === pos.length - 1 ? (1 - mcEaseOut(dropT)) * -70 : 0;
      var sc = (c.fruit === 'blueb' ? .42 : c.fruit === 'muscat' ? .5 : .62) * sq;
      if (c.fruit === 'blueb' || c.fruit === 'muscat') mcaFruitWhole(g, x + pos[i][0] * sq, y - 6 + pos[i][1] * sq + dy, sc, c.fruit, true, 1);
      else mcaFruitWhole(g, x + pos[i][0] * sq, y - 10 + pos[i][1] * sq + dy, sc, c.fruit, true, 1);
    }
  }
}

/* 손님 한 명: 걸어 들어와서 말풍선으로 주문해요 */
function mcDrawGuests(g, now) {
  var G = (MC.guests || [])[0]; if (!G) return;
  var ent = Math.max(0, Math.min(1, (now - G.enter) / 700)), lv = G.leaveT ? Math.max(0, Math.min(1, (now - G.leaveT) / 600)) : 0;
  var x = 125 + (1 - mcEaseOut(ent)) * 520 - mcEaseOut(lv) * 380, footY = 200;
  var walking = ent < 1 || lv > 0, left = Math.max(0, 1 - (now - G.t0) / G.pat);
  var mood = G.stars != null ? (G.stars >= 3 ? 2 : G.stars >= 2 ? 1 : 0) : left < .3 ? 0 : 1;
  g.save(); g.globalAlpha = G.gone ? .55 : 1;
  /* 손님 (3D 인형) */
  var IM = mcImg(G.face), hgt = 168, bob = walking ? Math.abs(Math.sin(now / 110)) * 7 : Math.sin(now / 420) * 2;
  if (IM) {
    var wid = IM.front.width / IM.front.height * hgt;
    mcaShadow(g, x, footY - 2, wid * .36, 8, .3);
    var spinT = G.doneT ? (now - G.doneT) / 1100 : 9;
    if (mood === 2 && spinT < 1 && IM.spinOk) {
      var fr = Math.min(11, Math.floor(spinT * 12)), sw = 120, sh = 138, hh2 = hgt * 1.02, ww2 = sw / sh * hh2;
      g.drawImage(IM.spin, fr * sw, 0, sw, sh, x - ww2 / 2, footY - hh2 - Math.sin(spinT * Math.PI) * 22, ww2, hh2);
    } else g.drawImage(IM.front, x - wid / 2, footY - hgt - bob, wid, hgt);
    if (mood === 0 && !G.gone) { var sx = x + 40, sy = footY - hgt + 30; g.fillStyle = 'rgba(130,185,240,.9)'; g.beginPath(); g.moveTo(sx, sy - 18); g.quadraticCurveTo(sx + 10, sy, sx, sy + 5); g.quadraticCurveTo(sx - 10, sy, sx, sy - 18); g.fill(); }
    if (mood === 2 && spinT >= 1) { g.fillStyle = '#ff8fa3'; g.font = '22px sans-serif'; g.textAlign = 'center'; g.fillText('♥', x + 44 + Math.sin(now / 300) * 3, footY - hgt + 10 - ((now / 30) % 14)); }
  } else mcaAnimal(g, x, footY, .9, MCA_ANIMAL_KEYS[MC.custNo % MCA_ANIMAL_KEYS.length], mood, now);
  /* 기다림 막대 */
  if (!G.done && !G.gone && ent >= 1) {
    g.fillStyle = 'rgba(0,0,0,.12)'; mcaRR(g, x - 40, footY + 4, 80, 8, 4); g.fill();
    g.fillStyle = left > .5 ? '#8fd18f' : left > .25 ? '#f2c14e' : '#ef7b6b'; mcaRR(g, x - 40, footY + 4, 80 * left, 8, 4); g.fill();
  }
  g.restore();
  /* 말풍선: 주문 → (다 만들면) 반응 */
  if (ent < 1 || lv > 0) return;
  var text = G.gone ? '너무 오래 걸려서 그냥 갈게요… 😢' : G.react || G.say, pop = Math.min(1, (now - (G.react ? G.doneT : G.enter + 700)) / 300);
  var bx = 228, by = 22, bw = 352, showOrder = !G.react && !G.gone, bh = showOrder ? 150 : 66;
  g.save(); g.translate(bx + 20, by + bh); g.scale(.85 + .15 * mcEaseBack(Math.max(0, pop)), .85 + .15 * mcEaseBack(Math.max(0, pop))); g.translate(-(bx + 20), -(by + bh));
  g.shadowColor = 'rgba(60,30,10,.25)'; g.shadowBlur = 14; g.shadowOffsetY = 4;
  mcaRR(g, bx, by, bw, bh, 22); g.fillStyle = '#fffdf8'; g.fill(); g.shadowColor = 'transparent';
  g.beginPath(); g.moveTo(bx + 10, by + bh - 40); g.lineTo(bx - 22, by + bh - 10); g.lineTo(bx + 28, by + bh - 18); g.closePath(); g.fill();
  g.fillStyle = '#4a3028'; g.textAlign = 'left'; g.font = '17px LeeSeoyun, "Noto Sans KR", sans-serif';
  var lines = String(text).split('\n'), ty = by + 32;
  lines.forEach(function (ln, li) { if (li) { g.fillStyle = '#d0573f'; g.font = '15px LeeSeoyun, "Noto Sans KR", sans-serif'; } mcWrapText(g, ln, bx + 18, ty, bw - 36, 21); ty += 22 * Math.max(1, Math.ceil(g.measureText(ln).width / (bw - 36))); });
  if (showOrder) {
    /* 주문한 떡 단면 + 만드는 법 */
    var mini = typeof m3Mini === 'function' && m3Ok() ? m3Mini(G.menu, 140, 125) : null, my = by + bh - 70;
    g.fillStyle = 'rgba(242,164,143,.14)'; mcaRR(g, bx + 12, my - 4, bw - 24, 64, 14); g.fill();
    if (mini) g.drawImage(mini, bx + 16, my - 6, 76, 68); else mcaCut(g, bx + 54, my + 50, 0.24, mcIdeal(G.menu), 1);
    g.fillStyle = '#5a4038'; g.font = '14px LeeSeoyun, "Noto Sans KR", sans-serif'; mcWrapText(g, mcRecipeText(G.menu), bx + 100, my + 26, bw - 120, 18);
  }
  g.restore();
}
function mcWrapText(g, t, x, y, w, lh) {
  var words = t.split(' '), line = '', lines = [];
  words.forEach(function (wd) { var test = line ? line + ' ' + wd : wd; if (g.measureText(test).width > w && line) { lines.push(line); line = wd; } else line = test; });
  lines.push(line); lines.forEach(function (l, i) { g.fillText(l, x, y + i * lh); });
}

/* ---------- 채점 ---------- */
function mcServe() {
  var G = MC.guests[MC.active], m = G.menu, c = MC.cur, notes = [], score = 100, D = MC.dough;
  if (D.water < 0.85) { score -= 10; notes.push('반죽이 퍽퍽해요 (물 부족)'); } else if (D.water > 1.1) { score -= 10; notes.push('반죽이 질척해요 (물 많음)'); }
  var wantFill = m.fill === 'none' ? null : m.fill;
  if ((c.fill || null) !== wantFill && !(wantFill === null && c.sc === 0)) { score -= 25; notes.push(wantFill ? '소가 달라요 (' + MC_FILLS[m.fill].n + ')' : '이 메뉴는 소가 없어요'); }
  else if (wantFill && c.sc !== m.sc) { score -= 10 * Math.abs(c.sc - m.sc); notes.push('소 양이 ' + (c.sc > m.sc ? '많아요' : '적어요') + ' (' + m.sc + '숟갈)'); }
  if (c.mixed) { score -= 10; notes.push('소가 섞였어요'); }
  var wantFruit = m.fruit === 'none' ? null : m.fruit, haveFruit = c.cnt > 0 ? c.fruit : null;
  if (haveFruit !== wantFruit) { score -= 30; notes.push(wantFruit ? '과일이 달라요 (' + MC_FRUITS[m.fruit].n + ')' : '이 메뉴는 과일이 없어요'); }
  else if (wantFruit && c.cnt !== m.cnt) { score -= 12 * Math.abs(c.cnt - m.cnt); notes.push(MC_FRUITS[m.fruit].n + ' 개수가 달라요 (' + m.cnt + '개)'); }
  var w = c.wrapFinal == null ? c.wrap : c.wrapFinal;
  if (w < 1) { score -= Math.round((1 - w) * 40) + 5; notes.push('덜 감싸서 틈이 있어요'); } else if (w > 1.25) { score -= Math.round((w - 1.25) * 40) + 5; notes.push('떡피가 너무 얇아요'); }
  var pc = mcPowderCover(); if (pc < 0.85) { score -= Math.round((0.85 - pc) * 30) + 3; notes.push('가루가 덜 묻었어요'); }
  var cutQ = 1 - Math.min(1, Math.abs(c.cutOff || 0) + (c.cutAng || 0) * 0.6);
  if (cutQ < 0.8) { score -= Math.round((1 - cutQ) * 25); notes.push(Math.abs(c.cutOff || 0) > 0.25 ? '가운데를 못 잘랐어요' : '비스듬히 잘렸어요'); }
  var left = 1 - (performance.now() - G.t0) / G.pat;
  score = Math.max(0, Math.min(100, score));
  var stars = score >= 88 ? 3 : score >= 62 ? 2 : score >= 35 ? 1 : 0;
  var pay = stars === 0 ? 0 : Math.round(m.price * (0.5 + score / 200) / 100) * 100;
  var tip = stars === 3 && left > 0.4 ? Math.round(m.price * 0.2 / 100) * 100 : 0;
  pay += tip;
  G.done = true; G.stars = stars; G.doneT = performance.now();
  var RL = MC_REACT[stars]; G.react = RL[Math.floor(Math.random() * RL.length)];
  MC.result = { stars: stars, pay: pay, tip: tip, notes: notes, score: score };
  MC.money += pay; MC.dayMoney += pay; MC.dayStars += stars; MC.madeTotal++;
  MC.log.push({ n: m.n, stars: stars, pay: pay });
  mcSave();
  mcBeep(stars >= 3 ? 'great' : stars >= 1 ? 'good' : 'bad');
  MC.step = 'result'; MC.resultT = performance.now(); mcRender();
}
function mcEndDay() {
  MC.phase = 'end'; MC.guests = [];
  var avg = MC.log.length ? MC.dayStars / MC.log.length : 0, pass = avg >= 1.5, coin = 0;
  if (typeof soloCoin === 'function') coin = soloCoin(Math.min(30, Math.round(MC.dayMoney / 2000)), '찹쌀떡 공방 ' + MC.day + '일차') || 0;
  if (MC.dayMoney > MC.best) MC.best = MC.dayMoney;
  var dayWas = MC.day; if (pass) MC.day++;
  mcSave();
  document.getElementById('mc-stage').style.display = 'none';
  document.getElementById('mc-panel').innerHTML = '<div class="mc-intro"><div class="mc-intro-day">' + dayWas + '일차 마감</div>' +
    '<div class="mc-end-money">오늘 번 돈 <b>' + mcWon(MC.dayMoney) + '</b></div>' +
    '<div class="mc-end-list">' + MC.log.map(function (l) { return '<div><span>' + l.n + '</span><span class="mc-end-st">' + '★★★'.slice(0, l.stars) + '<i>' + '★★★'.slice(l.stars) + '</i></span><span>' + (l.pay ? mcWon(l.pay) : (l.why || '0원')) + '</span></div>'; }).join('') + '</div>' +
    (coin ? '<div class="mc-new">🧀 분필 ' + coin + '개 받았어요</div>' : '') +
    (pass ? '<div class="mc-new">평균 별 ' + avg.toFixed(1) + '개! 내일은 ' + MC.day + '일차예요</div>' : '<div class="mc-new mc-bad">평균 별이 1.5개보다 적어요. ' + dayWas + '일차를 다시 해요</div>') +
    '<button class="btn btn-primary mc-big" onclick="mcShowIntro()">' + (pass ? '다음 날로 →' : '다시 도전') + '</button></div>';
  mcBeep('great'); mcHud();
}

/* ---------- 화면 글자 · 소리 ---------- */
function mcHud() {
  var h = document.getElementById('mc-hud'); if (!h || !MC) return;
  var done = (MC.log || []).length;
  h.innerHTML = '<span>📅 ' + MC.day + '일차</span>' + (MC.phase === 'play' ? '<span>🍡 ' + done + ' / ' + MC_PER_DAY + '</span>' : '') + '<span>💰 ' + mcWon(MC.money) + '</span>';
}
function mcToast(t) { var el = document.getElementById('mc-toast'); if (!el) return; el.textContent = t; el.classList.remove('show'); void el.offsetWidth; el.classList.add('show'); }
function mcAudio() { try { MC_AC = MC_AC || new (window.AudioContext || window.webkitAudioContext)(); if (MC_AC.state === 'suspended') MC_AC.resume(); } catch (e) {} return MC_AC; }
function mcBeep(kind) {
  var ac = mcAudio(); if (!ac) return;
  var t = ac.currentTime;
  if (kind === 'rub' || kind === 'dust' || kind === 'pour') {
    /* 말랑 조물조물 · 사락사락 · 졸졸 : 짧은 노이즈 */
    var len = kind === 'pour' ? 0.5 : 0.09, buf = ac.createBuffer(1, Math.floor(ac.sampleRate * len), ac.sampleRate), d = buf.getChannelData(0);
    for (var i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
    var src = ac.createBufferSource(); src.buffer = buf;
    var f = ac.createBiquadFilter(); f.type = kind === 'rub' ? 'lowpass' : 'bandpass'; f.frequency.value = kind === 'rub' ? 420 : kind === 'dust' ? 5200 : 1800; f.Q.value = kind === 'pour' ? 2 : 0.8;
    var gn = ac.createGain(); gn.gain.value = kind === 'rub' ? 0.35 : kind === 'dust' ? 0.05 : 0.12;
    src.connect(f); f.connect(gn); gn.connect(ac.destination); src.start(t);
    return;
  }
  var seq = { tap: [[660, .05]], scoop: [[300, .08], [220, .08]], drop: [[880, .05], [660, .06]], cut: [[1800, .04], [900, .06]], good: [[784, .1], [988, .14]], great: [[784, .1], [988, .1], [1319, .2]], bad: [[330, .15], [262, .2]] }[kind] || [[600, .05]];
  var tt = t;
  seq.forEach(function (n) {
    var o = ac.createOscillator(), gn2 = ac.createGain(); o.type = kind === 'scoop' ? 'triangle' : 'sine'; o.frequency.value = n[0];
    gn2.gain.setValueAtTime(0.0001, tt); gn2.gain.exponentialRampToValueAtTime(0.12, tt + 0.01); gn2.gain.exponentialRampToValueAtTime(0.0001, tt + n[1]);
    o.connect(gn2); gn2.connect(ac.destination); o.start(tt); o.stop(tt + n[1] + 0.02); tt += n[1] * 0.8;
  });
}
