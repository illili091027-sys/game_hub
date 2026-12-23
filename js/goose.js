/* ---------------- 🦆 구구덕 (온라인 4~12명 · 소셜 추리) ----------------
   거위(시민) · 오리(마피아) · 중립이 작은 마을에서 미션 · 추리 · 투표를 해요.
   - 위에서 내려다보는 2D. 벽에 가려지는 시야(레이캐스팅 안개). 가까이 있는 사람 말풍선만 보여요.
   - 거위: 미션(미니게임) 다 하거나 오리·위험한 중립을 모두 쫓아내면 승리
   - 오리: 거위 수만큼 남거나, 시계탑 폭주를 못 막으면 승리 · 방해공작
   - 중립: 광대(투표로 쫓겨나면 승리) · 전염병(모두 감염) · 펠리컨(마지막 2명)
   저장: 방 공용 roomKey('goose') = 방장만 씀 (역할 · 생존 · 회의 · 승패)
         내 상태 roomKey('gd_'+내id) = 나만 씀 (위치 · 말풍선 · 행동 메시지) — 0.2초마다
   캐릭터 · 맵 그림은 전부 캔버스로 새로 그렸어요. */

var GD_MIN = 4, GD_MAX = 12, GD_W = 2400, GD_H = 1600, GD_SPEED = 230, GD_R = 18;
var GD_VIEW = 360, GD_VIEW_DARK = 140, GD_CHAT_R = 400, GD_KILL_R = 95, GD_USE_R = 80, GD_REPORT_R = 130;
var GD_KILL_CD = 25000, GD_START_CD = 12000, GD_SAB_CD = 45000, GD_DARK_MS = 40000, GD_CLOCK_MS = 50000, GD_MEET_MS = 90000, GD_EJECT_MS = 6000;
var GD_MORPH_MS = 25000, GD_MORPH_CD = 40000, GD_SILENCE_CD = 30000, GD_INFECT_S = 3, GD_INFECT_R = 110;

/* ---- 맵: 걸어 다닐 수 있는 사각형들(방 + 길). 벽은 이 모양의 바깥 테두리에서 자동으로 만들어요 ---- */
/* 저택 맵: 가운데(부엌 · 안뜰 · 식당)를 복도가 빙 둘러싸고, 바깥에 방들이 붙어 있어요 */
var GD_ROOMS = [
  { id: 'kitchen', n: '부엌', x: 860, y: 430, w: 290, h: 260, floor: 'tile' },
  { id: 'court', n: '안뜰', x: 1180, y: 430, w: 300, h: 260, floor: 'grass' },
  { id: 'dining', n: '식당', x: 860, y: 710, w: 620, h: 240, floor: 'wood' },
  { id: 'study', n: '서재', x: 250, y: 150, w: 400, h: 330, floor: 'carpet' },
  { id: 'reading', n: '독서실', x: 250, y: 520, w: 400, h: 260, floor: 'wood' },
  { id: 'yard', n: '마당', x: 200, y: 820, w: 500, h: 620, floor: 'grass' },
  { id: 'sun', n: '일광욕실', x: 1000, y: 120, w: 300, h: 170, floor: 'tile2' },
  { id: 'bath', n: '화장실', x: 1700, y: 180, w: 230, h: 250, floor: 'tile2' },
  { id: 'pond', n: '연못', x: 1800, y: 480, w: 450, h: 520, floor: 'pond' },
  { id: 'music', n: '연주실', x: 1700, y: 1030, w: 320, h: 260, floor: 'carpet2' },
  { id: 'lounge', n: '휴게실', x: 2060, y: 1100, w: 250, h: 220, floor: 'plank' },
  { id: 'west', n: '서쪽 거실', x: 760, y: 1130, w: 280, h: 240, floor: 'plank' },
  { id: 'lobby', n: '로비', x: 1060, y: 1130, w: 300, h: 300, floor: 'stone' },
  { id: 'east', n: '동쪽 거실', x: 1380, y: 1130, w: 280, h: 240, floor: 'plank' }
];
/* 복도(빙 두른 길) + 문(두 곳에 걸쳐 겹치는 작은 사각형) */
var GD_HALLS = [[700, 300, 940, 110], [700, 980, 940, 110], [700, 300, 130, 790], [1510, 300, 130, 790]];
var GD_PATHS = GD_HALLS.concat([
  [960, 380, 80, 80], [1290, 380, 80, 80], [1000, 930, 80, 80], [1350, 930, 80, 80], [800, 760, 80, 80], [1460, 760, 80, 80],
  [620, 330, 110, 80], [620, 600, 110, 80], [660, 1000, 80, 80], [1110, 260, 80, 70], [1610, 300, 120, 90], [1620, 700, 200, 80],
  [1620, 1040, 100, 80], [1990, 1150, 90, 80], [860, 1070, 80, 80], [1170, 1070, 80, 80], [1480, 1070, 80, 80], [1020, 1200, 60, 80], [1340, 1200, 60, 80]
]);
var GD_WALK = GD_ROOMS.map(function (r) { return [r.x, r.y, r.w, r.h]; }).concat(GD_PATHS);
var GD_SPAWN = { x: 1170, y: 840 }, GD_BELL = { x: 1170, y: 770 };
var GD_STATIONS = [
  { id: 0, room: 'kitchen', x: 920, y: 480, type: 'timing', n: '빵 굽기', ic: '🍞' },
  { id: 1, room: 'study', x: 560, y: 200, type: 'order', n: '책 번호 순서대로 꽂기', ic: '📚' },
  { id: 2, room: 'yard', x: 320, y: 1320, type: 'hold', n: '꽃에 물 주기', ic: '🌷' },
  { id: 3, room: 'pond', x: 2160, y: 920, type: 'timing2', n: '물고기 낚기', ic: '🎣' },
  { id: 4, room: 'reading', x: 320, y: 700, type: 'sort', n: '편지 분류하기', ic: '✉️' },
  { id: 5, room: 'bath', x: 1870, y: 230, type: 'wires', n: '환풍기 전선 잇기', ic: '🔌' },
  { id: 6, room: 'sun', x: 1250, y: 175, type: 'code', n: '금고 번호 맞추기', ic: '🔐' },
  { id: 7, room: 'dining', x: 1430, y: 910, type: 'hold2', n: '쓰레기 버리기', ic: '🗑️' },
  { id: 8, room: 'court', x: 1430, y: 480, type: 'order2', n: '달걀 순서대로 모으기', ic: '🥚' },
  { id: 9, room: 'music', x: 1960, y: 1240, type: 'sort2', n: '악보 색깔별 정리', ic: '🎼' },
  { id: 10, room: 'lounge', x: 2250, y: 1270, type: 'code', n: '자판기 번호 누르기', ic: '🥤' },
  { id: 11, room: 'west', x: 820, y: 1320, type: 'hold2', n: '쿠션 먼지 털기', ic: '🛋️' }
];
var GD_FIX = { dark: { x: 300, y: 200, n: '서재 두꺼비집' }, clock: { x: 1210, y: 1180, n: '로비 괘종시계' } };
var GD_VENTS = [];   /* 땅굴은 이번 버전에서 빼기로 했어요 */
var GD_COLORS = ['#f2394a', '#4a8fe0', '#ffc95a', '#2fae6e', '#f0b0f0', '#ff7a2f', '#b89282', '#ffffff', '#5a5a5a', '#8a55c9', '#9dfa76', '#a8dcf5', '#d65ac6', '#a8a8a8', '#7a4220', '#3f5f6f', '#7d7d12', '#2a2a2a', '#850e10', '#f6e3c3'];
var GD_ROLES = {
  goose: { n: '거위', team: 'goose', e: '🪿', d: '미션을 끝내고, 회의에서 오리를 찾아 쫓아내요.' },
  undertaker: { n: '장의사', team: 'goose', e: '🪦', d: '시체 옆에서 [조사]를 누르면 그 사람의 직업을 알 수 있어요.' },
  sheriff: { n: '보안관', team: 'goose', e: '🔫', kill: 1, d: '누구든 처치할 수 있어요. 하지만 거위를 처치하면 나도 같이 죽어요!' },
  canada: { n: '캐나다 거위', team: 'goose', e: '🍁', d: '오리에게 처치당하면, 처치한 오리가 그 자리에서 자동으로 신고해요.' },
  duck: { n: '오리', team: 'duck', e: '🦆', kill: 1, vent: 1, d: '거위를 처치하고 방해공작을 해요. 들키지 않게 미션하는 척해요.' },
  silencer: { n: '침묵 오리', team: 'duck', e: '🤐', kill: 1, vent: 1, d: '근처 사람에게 [침묵]을 걸면 다음 회의에서 그 사람은 채팅을 못 해요.' },
  assassin: { n: '암살 오리', team: 'duck', e: '🎯', kill: 1, vent: 1, d: '회의 중 누군가의 직업을 정확히 맞히면 바로 처치! 틀리면 내가 죽어요.' },
  morph: { n: '변신 오리', team: 'duck', e: '🎭', kill: 1, vent: 1, d: '근처 사람 모습으로 25초 동안 변신해요.' },
  eater: { n: '먹보 오리', team: 'duck', e: '🍖', kill: 1, vent: 1, d: '게임당 한 번, 시체를 먹어서 증거를 없앨 수 있어요.' },
  jester: { n: '광대', team: 'neutral', e: '🤡', d: '투표로 쫓겨나면 혼자 승리해요! 일부러 의심받게 행동해요.' },
  plague: { n: '전염병', team: 'neutral', e: '🦠', d: '내 근처에 3초 머문 사람은 감염돼요. 살아 있는 모두를 감염시키면 승리!' },
  pelican: { n: '펠리컨', team: 'neutral', e: '🦤', kill: 1, vent: 1, d: '사람을 통째로 삼켜요. 회의가 열리면 뱃속 사람은 죽고, 내가 먼저 죽으면 풀려나요. 마지막 2명이 되면 승리!' }
};
var GD = null;   /* 이 화면의 모든 상태 */

function gdKey() { return roomKey('goose'); }
function gdMyKey() { return roomKey('gd_' + myPlayerId); }
function gdIsHost() { return myPlayerId === roomHostId; }
/* 서 있을 수 있는 곳인지: 몸(원) 둘레 8곳이 전부 걸을 수 있는 사각형 안이면 OK.
   (예전엔 몸 전체가 사각형 '하나' 안에 들어가야 해서, 방과 문이 겹치는 폭이 좁은 곳은 못 지나가 통로가 막혀 있었어요) */
function gdInRect(x, y, m) { for (var i = 0; i < GD_WALK.length; i++) { var r = GD_WALK[i]; if (x >= r[0] + m && x <= r[0] + r[2] - m && y >= r[1] + m && y <= r[1] + r[3] - m) return true; } return false; }
function gdInWalk(x, y, m) {
  m = m == null ? GD_R : m;
  if (m <= 0) return gdInRect(x, y, m);
  if (!gdInRect(x, y, 0)) return false;
  for (var k = 0; k < 8; k++) { var a = k * Math.PI / 4; if (!gdInRect(x + Math.cos(a) * m, y + Math.sin(a) * m, 0)) return false; }
  return true;
}
function gdRoomAt(x, y) { for (var i = 0; i < GD_ROOMS.length; i++) { var r = GD_ROOMS[i]; if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) return r; } return null; }
function gdDist(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); }

/* ---- 벽 선분: 걸을 수 있는 사각형 테두리 중, 바로 바깥이 걸을 수 없는 곳만 벽 ---- */
var GD_SEGS = (function () {
  var segs = [], step = 10;
  function inside(x, y) { for (var i = 0; i < GD_WALK.length; i++) { var r = GD_WALK[i]; if (x > r[0] && x < r[0] + r[2] && y > r[1] && y < r[1] + r[3]) return true; } return false; }
  GD_WALK.forEach(function (r) {
    var edges = [[r[0], r[1], r[0] + r[2], r[1], 0, -1], [r[0], r[1] + r[3], r[0] + r[2], r[1] + r[3], 0, 1], [r[0], r[1], r[0], r[1] + r[3], -1, 0], [r[0] + r[2], r[1], r[0] + r[2], r[1] + r[3], 1, 0]];
    edges.forEach(function (e) {
      var len = Math.hypot(e[2] - e[0], e[3] - e[1]), n = Math.round(len / step), run = null;
      for (var k = 0; k < n; k++) {
        var t0 = k / n, t1 = (k + 1) / n, mx = e[0] + (e[2] - e[0]) * (t0 + t1) / 2, my = e[1] + (e[3] - e[1]) * (t0 + t1) / 2;
        var wall = !inside(mx + e[4] * 3, my + e[5] * 3) && !inside(mx - e[4] * 3 + e[4] * 0, my - e[5] * 3 + e[5] * 0) === false;
        wall = !inside(mx + e[4] * 3, my + e[5] * 3);
        if (wall) { if (!run) run = [e[0] + (e[2] - e[0]) * t0, e[1] + (e[3] - e[1]) * t0]; run[2] = e[0] + (e[2] - e[0]) * t1; run[3] = e[1] + (e[3] - e[1]) * t1; }
        else if (run) { segs.push(run); run = null; }
      }
      if (run) segs.push(run);
    });
  });
  return segs;
})();
/* 시야 다각형: 내 위치에서 사방으로 광선을 쏴서 처음 닿는 벽까지 */
function gdVisPoly(px, py, R) {
  var pts = [], N = 160;
  for (var i = 0; i < N; i++) {
    var a = i / N * Math.PI * 2, dx = Math.cos(a), dy = Math.sin(a), best = R;
    for (var s = 0; s < GD_SEGS.length; s++) {
      var g = GD_SEGS[s], ex = g[2] - g[0], ey = g[3] - g[1], den = dx * ey - dy * ex;
      if (Math.abs(den) < 1e-9) continue;
      var qx = g[0] - px, qy = g[1] - py, t = (qx * ey - qy * ex) / den, u = (qx * dy - qy * dx) / den;
      if (t > 0 && t < best && u >= 0 && u <= 1) best = t;
    }
    pts.push([px + dx * best, py + dy * best]);
  }
  return pts;
}
function gdSeen(px, py, qx, qy, R) {
  var d = Math.hypot(qx - px, qy - py); if (d > R) return false;
  var dx = qx - px, dy = qy - py;
  for (var s = 0; s < GD_SEGS.length; s++) {
    var g = GD_SEGS[s], ex = g[2] - g[0], ey = g[3] - g[1], den = dx * ey - dy * ex;
    if (Math.abs(den) < 1e-9) continue;
    var ax = g[0] - px, ay = g[1] - py, t = (ax * ey - ay * ex) / den, u = (ax * dy - ay * dx) / den;
    if (t > 0.02 && t < 0.98 && u >= 0 && u <= 1) return false;
  }
  return true;
}

/* ================= 시작 / 끝 ================= */
function stopGooseGame() {
  if (!GD) return;
  cancelAnimationFrame(GD.raf); clearInterval(GD.net); clearInterval(GD.host); clearInterval(GD.sp);
  if (GD.kd) { document.removeEventListener('keydown', GD.kd); document.removeEventListener('keyup', GD.ku); }
  GD = null;
}
function startGooseGame() {
  stopGooseGame();
  var err = document.getElementById('gd-error'), n = (roomPlayersList || []).length;
  if (n < 1) return;
  err.style.display = 'none';
  GD = { st: null, me: { x: GD_SPAWN.x, y: GD_SPAWN.y, f: 1, mv: 0, as: null }, others: {}, keys: {}, msgs: [], ms: 0, chat: [], cs: 0,
    joy: null, round: null, morphUntil: 0, morphCd: 0, silCd: 0, hold: null, task: null, toastT: 0, lastPost: 0, seenEv: 0, ateUsed: false };
  gdBuildMap();
  var cv = document.getElementById('gd-cv'); GD.cv = cv; GD.ctx = cv.getContext('2d');
  gdResize();
  GD.kd = function (e) {
    if (!document.getElementById('goose').classList.contains('active')) return;
    var typing = document.activeElement && /INPUT|TEXTAREA/.test(document.activeElement.tagName);
    if (e.key === 'Enter') { var ci = document.getElementById('gd-chatin'); if (typing && document.activeElement === ci) { gdSendChat(); ci.blur(); } else if (!typing) { ci.focus(); } e.preventDefault(); return; }
    if (typing) return;
    GD.keys[e.key.toLowerCase()] = 1;
    var k = e.key.toLowerCase();
    if (k === 'm') gdToggleMap(); else if (k === 'e') gdUse(); else if (k === 'q') gdKill(); else if (k === 'r') gdReport(); else if (k === 'f') gdAbility(); else if (k === 'v') gdVent();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].indexOf(k) >= 0) e.preventDefault();
  };
  GD.ku = function (e) { GD && (GD.keys[e.key.toLowerCase()] = 0); if (GD && GD.hold && e.key.toLowerCase() === 'e') GD.hold = null; };
  document.addEventListener('keydown', GD.kd); document.addEventListener('keyup', GD.ku);
  gdJoystick();
  var starter = gdIsHost() ? DBget(gdKey()).then(function (st) { return gdHostLobby(st && st.order ? st : null); }) : Promise.resolve();
  starter.then(function () {
    gdNetTick(); GD.net = setInterval(gdNetTick, 150);
    if (gdIsHost()) GD.host = setInterval(gdHostTick, 200);
    var last = performance.now();
    (function loop(now) { if (!GD) return; GD.raf = requestAnimationFrame(loop); var dt = Math.min(0.05, (now - last) / 1000); last = now; gdStep(dt); gdDraw(); })(last);
  });
}
function gdResize() { if (!GD) return; var cv = GD.cv, dpr = Math.min(2, window.devicePixelRatio || 1), r = cv.getBoundingClientRect(); cv.width = Math.max(320, r.width * dpr); cv.height = Math.max(240, r.height * dpr); GD.dpr = dpr; }
window.addEventListener('resize', function () { if (GD) gdResize(); });

/* ================= 방장 ================= */
function gdHostLobby(prev) {
  var names = {}, colors = {}, used = {};
  (roomPlayersList || []).forEach(function (p, i) {
    names[p.id] = p.name;
    var c = prev && prev.colors && prev.colors[p.id] != null && !used[prev.colors[p.id]] ? prev.colors[p.id] : null;
    if (c == null) for (var k = 0; k < GD_COLORS.length; k++) if (!used[k]) { c = k; break; }
    colors[p.id] = c; used[c] = 1;
  });
  var st = { gameId: Date.now(), phase: 'lobby', order: (roomPlayersList || []).map(function (p) { return p.id; }), names: names, colors: colors, reveal: prev ? prev.reveal !== false : true, set: (prev && prev.set) || { meet: 90, kcd: 25, tasks: 5 }, seen: {}, ev: [], evN: 0 };
  return DBset(gdKey(), st).then(function () { GD.st = st; gdUI(); });
}
function gdEv(st, k, v) { st.evN = (st.evN || 0) + 1; st.ev.push({ n: st.evN, k: k, v: v || {}, at: Date.now() }); if (st.ev.length > 12) st.ev.shift(); }
function gdHostStart() {
  var st = GD && GD.st; if (!gdIsHost() || !st || st.phase !== 'lobby') return;
  var here = (roomPlayersList || []).map(function (p) { return p.id; }).filter(function (id) { return st.names[id]; });
  (roomPlayersList || []).forEach(function (p) { if (!st.names[p.id]) { st.names[p.id] = p.name; here.push(p.id); } });
  var n = here.length; if (n < GD_MIN) { gdToast('최소 ' + GD_MIN + '명이 필요해요 (지금 ' + n + '명)'); return; }
  /* 역할 나누기 */
  var nd = n <= 5 ? 1 : n <= 8 ? 2 : 3, nn = n >= 10 ? 2 : n >= 6 ? 1 : 0;
  var duckR = shuffleArray(['duck', 'silencer', 'assassin', 'morph', 'eater']).slice(0, nd);
  var neuR = shuffleArray(['jester', 'plague', 'pelican']).slice(0, nn);
  var gooseSpecial = shuffleArray(['undertaker', 'sheriff', 'canada']).slice(0, n >= 7 ? 3 : n >= 5 ? 2 : 1);
  var pool = duckR.concat(neuR), rest = n - pool.length;
  for (var i = 0; i < rest; i++) pool.push(gooseSpecial[i] || 'goose');
  pool = shuffleArray(pool);
  var roles = {}, alive = {}, tasks = {}, done = {}, cd = {}, total = 0, now = Date.now();
  here.forEach(function (pid, k) {
    roles[pid] = pool[k]; alive[pid] = 1; done[pid] = {}; cd[pid] = now + GD_START_CD;
    var nt = (st.set && st.set.tasks) || 5;
    tasks[pid] = shuffleArray(GD_STATIONS.map(function (s) { return s.id; })).slice(0, nt);
    if (GD_ROLES[pool[k]].team === 'goose') total += nt;
  });
  st.order = here; st.phase = 'play'; st.roles = roles; st.alive = alive; st.tasks = tasks; st.done = done; st.total = total; st.cd = cd;
  st.round = now; st.roundStart = now; st.bodies = []; st.sab = null; st.sabCd = now + 20000; st.bellUsed = {}; st.infected = {}; st.inf = {}; st.silenced = {}; st.swallowed = {}; st.meet = null; st.winner = null; st.ate = {}; st.ev = []; st.evN = 0;
  gdEv(st, 'start');
  DBset(gdKey(), st).then(function () { GD.st = st; gdUI(); });
}
function gdHostBack() { var st = GD && GD.st; if (gdIsHost() && st) gdHostLobby(st); }
function gdHostSet(k, v) { var st = GD && GD.st; if (!gdIsHost() || !st || st.phase !== 'lobby') return; st.set = st.set || { meet: 90, kcd: 25, tasks: 5 }; st.set[k] = v; DBset(gdKey(), st).then(gdUI); }
function gdHostReveal() { var st = GD && GD.st; if (!gdIsHost() || !st || st.phase !== 'lobby') return; st.reveal = !st.reveal; DBset(gdKey(), st).then(gdUI); }
function gdTeam(st, pid) { return (GD_ROLES[st.roles[pid]] || {}).team; }
function gdAliveIds(st) { return st.order.filter(function (p) { return st.alive[p] && !st.swallowed[p]; }); }
function gdKillP(st, pid, how, by, x, y) {
  if (!st.alive[pid]) return;
  st.alive[pid] = 0;
  if (how !== 'assn' && how !== 'swallowDie' && how !== 'eject' && x != null) st.bodies.push({ pid: pid, x: x, y: y, at: Date.now(), by: by });
  /* 펠리컨이 죽으면 뱃속 사람들이 풀려나요 */
  if (st.roles[pid] === 'pelican') Object.keys(st.swallowed).forEach(function (q) { if (st.swallowed[q] && st.swallowed[q].by === pid) { delete st.swallowed[q]; gdEv(st, 'free', { pid: q, x: x || GD_SPAWN.x, y: y || GD_SPAWN.y }); } });
}
function gdWin(st, who, ids, why) { st.phase = 'end'; st.winner = { team: who, ids: ids, why: why }; gdEv(st, 'end'); }
function gdCheckWin(st) {
  if (st.phase === 'end') return true;
  var A = gdAliveIds(st), ducks = A.filter(function (p) { return gdTeam(st, p) === 'duck'; }), others = A.filter(function (p) { return gdTeam(st, p) !== 'duck'; });
  var pel = A.filter(function (p) { return st.roles[p] === 'pelican'; }), pla = A.filter(function (p) { return st.roles[p] === 'plague'; });
  if (pla.length) { var pid = pla[0]; if (A.length > 1 && A.every(function (p) { return p === pid || st.infected[p]; })) { gdWin(st, 'plague', [pid], '모두 감염됐어요!'); return true; } }
  if (pel.length && A.length <= 2) { gdWin(st, 'pelican', pel, '펠리컨이 끝까지 살아남았어요!'); return true; }
  if (!ducks.length && !pel.length && !pla.length) { gdWin(st, 'goose', st.order.filter(function (p) { return gdTeam(st, p) === 'goose'; }), '위험한 새들을 모두 찾아냈어요!'); return true; }
  if (ducks.length && ducks.length >= others.length) { gdWin(st, 'duck', st.order.filter(function (p) { return gdTeam(st, p) === 'duck'; }), '오리 수가 거위만큼 많아졌어요!'); return true; }
  var dn = 0; st.order.forEach(function (p) { if (gdTeam(st, p) === 'goose') dn += Object.keys(st.done[p] || {}).length; });
  if (st.total && dn >= st.total) { gdWin(st, 'goose', st.order.filter(function (p) { return gdTeam(st, p) === 'goose'; }), '미션을 모두 끝냈어요!'); return true; }
  return false;
}
function gdStartMeeting(st, by, body) {
  var now = Date.now();
  /* 회의가 열리면 펠리컨 뱃속 사람은 죽어요 */
  Object.keys(st.swallowed).forEach(function (q) { if (st.swallowed[q]) { st.alive[q] = 0; delete st.swallowed[q]; gdEv(st, 'digest', { pid: q }); } });
  st.phase = 'meet'; st.meet = { id: now, by: by, body: body, end: now + ((st.set && st.set.meet) || 90) * 1000, votes: {}, assn: {}, log: [] }; st.sab = null;
  gdEv(st, 'meet', { by: by, body: body });
  gdCheckWin(st);
}
function gdEndMeeting(st) {
  var m = st.meet, tally = {}, A = gdAliveIds(st);
  Object.keys(m.votes).forEach(function (v) { if (!st.alive[v]) return; var t = m.votes[v]; tally[t] = (tally[t] || 0) + 1; });
  var best = null, bn = 0, tie = false;
  Object.keys(tally).forEach(function (t) { if (tally[t] > bn) { best = t; bn = tally[t]; tie = false; } else if (tally[t] === bn) tie = true; });
  var out = tie || !best || best === 'skip' ? null : best;
  st.phase = 'eject'; st.eject = { pid: out, role: out ? st.roles[out] : null, tally: tally, until: Date.now() + GD_EJECT_MS };
  if (out) {
    gdKillP(st, out, 'eject');
    if (st.roles[out] === 'jester') { gdWin(st, 'jester', [out], '광대가 쫓겨나서 혼자 승리했어요!'); return; }
  }
}
function gdHostTick() {
  var st = GD && GD.st; if (!gdIsHost() || !st || GD.hostBusy) return;
  if (!document.getElementById('goose').classList.contains('active')) return;
  if (st.phase === 'lobby') {
    /* 대기실: 새로 온 사람 · 색깔 바꾸기 */
    var changed0 = false;
    (roomPlayersList || []).forEach(function (p) { if (!st.names[p.id]) { st.names[p.id] = p.name; st.order.push(p.id); var used = {}; Object.keys(st.colors).forEach(function (q) { used[st.colors[q]] = 1; }); for (var k = 0; k < GD_COLORS.length; k++) if (!used[k]) { st.colors[p.id] = k; break; } changed0 = true; } });
    var here0 = {}; (roomPlayersList || []).forEach(function (p) { here0[p.id] = 1; });
    st.order = st.order.filter(function (p) { if (!here0[p]) { changed0 = true; return false; } return true; });
  }
  GD.hostBusy = true;
  DBgetPrefix('gd_', st.order).then(function (all) {
    GD.hostBusy = false; var st2 = GD && GD.st; if (!st2 || st2 !== st) return;
    var changed = false, now = Date.now(), pos = {};
    st.order.forEach(function (pid) { var m = all[pid]; if (m && m.gameId === st.gameId) pos[pid] = { x: m.x, y: m.y }; });
    st.order.forEach(function (pid) {
      var m0 = all[pid]; if (!m0 || m0.gameId !== st.gameId || !m0.msgs) return;
      var seen = st.seen[pid] || 0;
      m0.msgs.forEach(function (m) { if (m.s <= seen) return; seen = m.s; if (gdHostMsg(st, pid, m.k, m.v || {}, pos, now)) changed = true; });
      st.seen[pid] = seen;
    });
    if (st.phase === 'play') {
      /* 전염병: 근처에 오래 있으면 감염 */
      st.order.forEach(function (pp) {
        if (st.roles[pp] !== 'plague' || !st.alive[pp] || !pos[pp]) return;
        st.order.forEach(function (q) {
          if (q === pp || !st.alive[q] || st.infected[q] || !pos[q] || st.swallowed[q]) return;
          if (gdDist(pos[pp], pos[q]) < GD_INFECT_R) { st.inf[q] = (st.inf[q] || 0) + 0.2; if (st.inf[q] >= GD_INFECT_S) { st.infected[q] = 1; changed = true; } }
        });
      });
      /* 방해공작 시간 */
      if (st.sab && now > st.sab.until) { if (st.sab.k === 'clock') gdWin(st, 'duck', st.order.filter(function (p) { return gdTeam(st, p) === 'duck'; }), '시계 폭주를 막지 못했어요!'); else st.sab = null; changed = true; }
      /* 캐나다 거위 자동 신고 */
      if (st.autoRep && now >= st.autoRep.at) { var ar = st.autoRep; st.autoRep = null; if (st.alive[ar.by]) gdStartMeeting(st, ar.by, ar.pid); changed = true; }
      /* 나간 사람 */
      var here = {}; (roomPlayersList || []).forEach(function (p) { here[p.id] = 1; });
      st.order.forEach(function (p) { if (st.alive[p] && !here[p]) { gdKillP(st, p, 'left'); gdEv(st, 'left', { pid: p }); changed = true; } });
      if (gdCheckWin(st)) changed = true;
    } else if (st.phase === 'meet') {
      var A = gdAliveIds(st);
      if (now > st.meet.end || A.every(function (p) { return st.meet.votes[p]; })) { gdEndMeeting(st); changed = true; }
    } else if (st.phase === 'eject' && now > st.eject.until) {
      if (!gdCheckWin(st)) { st.phase = 'play'; st.round = now; st.roundStart = now; st.bodies = []; st.meet = null; st.order.forEach(function (p) { st.cd[p] = now + GD_START_CD; }); st.sabCd = now + 20000; }
      changed = true;
    }
    if (changed) DBset(gdKey(), st).then(gdUI);
  }, function () { GD && (GD.hostBusy = false); });
}
function gdHostMsg(st, pid, k, v, pos, now) {
  var role = st.roles ? st.roles[pid] : null, R = GD_ROLES[role] || {}, me = pos[pid];
  if (k === 'color' && st.phase === 'lobby') { var taken = Object.keys(st.colors).some(function (q) { return q !== pid && st.colors[q] === v.c; }); if (!taken && v.c >= 0 && v.c < GD_COLORS.length) { st.colors[pid] = v.c; return true; } return false; }
  if (st.phase === 'play') {
    if (!st.alive[pid] || st.swallowed[pid]) { if (k === 'task' && gdTeam(st, pid) === 'goose' && st.tasks[pid].indexOf(v.id) >= 0) { st.done[pid][v.id] = 1; gdCheckWin(st); return true; } return false; }
    if (k === 'task' && st.tasks[pid].indexOf(v.id) >= 0 && gdTeam(st, pid) === 'goose') { st.done[pid][v.id] = 1; gdCheckWin(st); return true; }
    if ((k === 'kill' || k === 'swallow') && R.kill && now >= (st.cd[pid] || 0)) {
      var t = v.t, tp = pos[t]; if (!t || t === pid || !st.alive[t] || st.swallowed[t] || !tp || !me || gdDist(me, tp) > GD_KILL_R + 40) return false;
      if (gdTeam(st, pid) === 'duck' && gdTeam(st, t) === 'duck') return false;
      st.cd[pid] = now + ((st.set && st.set.kcd) || 25) * 1000;
      if (role === 'pelican') { st.swallowed[t] = { by: pid, at: now }; gdEv(st, 'swallow', { pid: t }); gdCheckWin(st); return true; }
      gdKillP(st, t, 'kill', pid, tp.x, tp.y); gdEv(st, 'kill', { pid: t, by: pid });
      if (role === 'sheriff' && gdTeam(st, t) === 'goose') { gdKillP(st, pid, 'kill', pid, me.x, me.y); gdEv(st, 'sheriffDie', { pid: pid }); }
      if (st.roles[t] === 'canada' && gdTeam(st, pid) === 'duck') st.autoRep = { by: pid, pid: t, at: now + 1000 };
      gdCheckWin(st); return true;
    }
    if (k === 'report') { var b = st.bodies.filter(function (q) { return q.pid === v.b && !q.eaten; })[0]; if (!b || !me || gdDist(me, b) > GD_REPORT_R + 40) return false; gdStartMeeting(st, pid, b.pid); return true; }
    if (k === 'bell') { if (st.bellUsed[pid] || now - st.roundStart < 15000 || !me || gdDist(me, GD_BELL) > GD_USE_R + 50 || (st.sab && st.sab.k === 'clock')) return false; st.bellUsed[pid] = 1; gdStartMeeting(st, pid, null); return true; }
    if (k === 'sab' && R.team === 'duck' && !st.sab && now >= st.sabCd && (v.k === 'dark' || v.k === 'clock')) { st.sab = { k: v.k, until: now + (v.k === 'dark' ? GD_DARK_MS : GD_CLOCK_MS) }; st.sabCd = now + GD_SAB_CD + (v.k === 'dark' ? GD_DARK_MS : GD_CLOCK_MS); gdEv(st, 'sab', { k: v.k }); return true; }
    if (k === 'fix' && st.sab && st.sab.k === v.k && me && gdDist(me, GD_FIX[v.k]) < GD_USE_R + 60) { st.sab = null; gdEv(st, 'fixed', { k: v.k, by: pid }); return true; }
    if (k === 'silence' && role === 'silencer' && st.alive[v.t]) { st.silenced[v.t] = 1; return true; }
    if (k === 'eat' && role === 'eater' && !st.ate[pid]) { var bb = st.bodies.filter(function (q) { return q.pid === v.b && !q.eaten; })[0]; if (!bb || !me || gdDist(me, bb) > GD_REPORT_R + 40) return false; bb.eaten = 1; st.ate[pid] = 1; return true; }
  }
  if (st.phase === 'meet') {
    if (!st.alive[pid]) return false;
    if (k === 'vote' && !st.meet.votes[pid] && (v.t === 'skip' || st.alive[v.t])) { st.meet.votes[pid] = v.t; return true; }
    if (k === 'assn' && role === 'assassin' && !st.meet.assn[pid] && st.alive[v.t] && v.t !== pid) {
      st.meet.assn[pid] = 1;
      var hit = st.roles[v.t] === v.r, victim = hit ? v.t : pid;
      gdKillP(st, victim, 'assn'); delete st.meet.votes[victim];
      st.meet.log.push({ k: 'assn', pid: victim, at: now }); gdEv(st, 'assn', { pid: victim });
      gdCheckWin(st); return true;
    }
  }
  return false;
}

/* ================= 모두: 네트워크 ================= */
function gdSendMsg(k, v) { GD.ms++; GD.msgs.push({ s: GD.ms, k: k, v: v || {} }); if (GD.msgs.length > 30) GD.msgs.shift(); gdPost(true); }
function gdPost(force) {
  var st = GD.st; if (!st) return;
  var now = Date.now(); if (!force && now - GD.lastPost < 180) return; GD.lastPost = now;
  var me = GD.me;
  DBset(gdMyKey(), { gameId: st.gameId, x: Math.round(me.x), y: Math.round(me.y), f: me.f, mv: me.mv ? 1 : 0, as: GD.morphUntil > now ? me.as : null, chat: GD.chat.slice(-6), msgs: GD.msgs.slice() });
}
function gdNetTick() {
  if (!GD) return;
  var getSt = gdIsHost() ? Promise.resolve(GD.st) : DBget(gdKey());
  getSt.then(function (st) {
    if (!GD || !st || !st.order) return;
    var prev = GD.st;
    if (prev && prev.gameId !== st.gameId) { GD.msgs = []; GD.ms = 0; GD.chat = []; GD.ateUsed = false; }
    GD.st = st;
    /* 새 라운드(게임 시작 · 회의 끝)면 광장으로 */
    if (st.phase === 'play' && GD.round !== st.round) {
      GD.round = st.round; var i = st.order.indexOf(myPlayerId), a = i / Math.max(1, st.order.length) * Math.PI * 2;
      GD.me.x = GD_SPAWN.x + Math.cos(a) * 110; GD.me.y = GD_SPAWN.y + Math.sin(a) * 70; GD.task = null; gdCloseTask();
      if (prev && prev.phase === 'lobby') gdRoleReveal();
    }
    gdEvents(st);
    gdUI();
    gdPost(false);
  });
  DBgetPrefix('gd_', (GD.st && GD.st.order) || (roomPlayersList || []).map(function (p) { return p.id; })).then(function (all) {
    if (!GD || !GD.st) return;
    Object.keys(all).forEach(function (pid) {
      if (pid === myPlayerId) return; var m = all[pid]; if (!m || m.gameId !== GD.st.gameId) return;
      var o = GD.others[pid] || (GD.others[pid] = { x: m.x, y: m.y, rx: m.x, ry: m.y, vx: 0, vy: 0, at: 0 });
      var now = performance.now();
      /* 움직이는 속도를 기억해 두고, 다음 소식이 올 때까지 그 방향으로 이어서 그려요 (친구가 늦게 따라오는 것처럼 안 보이게) */
      if (m.x !== o.x || m.y !== o.y) {
        var dtm = Math.max(60, now - (o.at || now - 200)) / 1000, vx = (m.x - o.x) / dtm, vy = (m.y - o.y) / dtm, L = Math.hypot(vx, vy);
        if (L > GD_SPEED * 1.2) { vx *= GD_SPEED * 1.2 / L; vy *= GD_SPEED * 1.2 / L; }
        if (Math.hypot(m.x - o.x, m.y - o.y) > 200) { vx = vy = 0; o.rx = m.x; o.ry = m.y; }   /* 순간이동(회의 뒤 등)은 바로 */
        o.vx = vx; o.vy = vy;
      }
      if (!m.mv) { o.vx = 0; o.vy = 0; }
      o.at = now;
      o.x = m.x; o.y = m.y; o.f = m.f; o.mv = m.mv; o.as = m.as; o.chat = m.chat || [];
    });
  });
}
function gdEvents(st) {
  (st.ev || []).forEach(function (e) {
    if (e.n <= GD.seenEv) return; GD.seenEv = e.n;
    if (Date.now() - e.at > 8000) return;
    var nm = function (p) { return esc(st.names[p] || '?'); };
    if (e.k === 'meet') { gdSound('alarm'); gdSplash(e.v.body ? '💀 시체 발견!' : '🚨 비상 회의!', e.v.body ? 'body' : 'bell'); }
    else if (e.k === 'sab') { gdToast(e.v.k === 'dark' ? '⚡ 정전! 서재 두꺼비집을 고쳐요' : '⏰ 시계 폭주! 로비 괘종시계를 고쳐요'); gdSound('alarm'); }
    else if (e.k === 'fixed') { gdToast('🔧 ' + nm(e.v.by) + '님이 고쳤어요!'); }
    else if (e.k === 'kill' && e.v.pid === myPlayerId) { gdToast('💀 처치당했어요… 유령이 되어 미션을 도울 수 있어요'); gdSound('kill'); gdSplash('💀 처치당했어요', 'dead'); }
    else if (e.k === 'swallow' && e.v.pid === myPlayerId) { gdToast('🦤 펠리컨에게 삼켜졌어요! 회의가 열리기 전에 펠리컨이 죽어야 살아요'); }
    else if (e.k === 'free' && e.v.pid === myPlayerId) { GD.me.x = e.v.x; GD.me.y = e.v.y; gdToast('🎉 펠리컨 뱃속에서 풀려났어요!'); }
    else if (e.k === 'sheriffDie' && e.v.pid === myPlayerId) { gdToast('🔫 거위를 처치해서 나도 쓰러졌어요…'); }
    else if (e.k === 'assn') { gdToast('🎯 누군가 회의 중에 쓰러졌어요! (' + nm(e.v.pid) + ')'); gdSound('kill'); }
  });
}

/* ================= 움직임 ================= */
function gdCanAct() { var st = GD.st; return st && st.phase === 'play' && !GD.task; }
function gdAlive() { var st = GD.st; return st && st.alive && st.alive[myPlayerId] && !(st.swallowed && st.swallowed[myPlayerId]); }
function gdStep(dt) {
  var st = GD.st, me = GD.me; if (!st) return;
  var k = GD.keys, dx = 0, dy = 0;
  if (st.phase === 'play' && !GD.task && !(st.swallowed && st.swallowed[myPlayerId])) {
    if (k.a || k.arrowleft) dx -= 1; if (k.d || k.arrowright) dx += 1; if (k.w || k.arrowup) dy -= 1; if (k.s || k.arrowdown) dy += 1;
    if (GD.joy && GD.joy.on) { dx = GD.joy.dx; dy = GD.joy.dy; }
  }
  var L = Math.hypot(dx, dy); me.mv = L > 0.1;
  if (me.mv) {
    if (L > 1) { dx /= L; dy /= L; }
    var sp = GD_SPEED * dt, nx = me.x + dx * sp, ny = me.y + dy * sp;
    if (gdInWalk(nx, me.y)) me.x = nx; if (gdInWalk(me.x, ny)) me.y = ny;
    if (Math.abs(dx) > 0.1) me.f = dx > 0 ? 1 : -1;
  }
  var nowP = performance.now();
  Object.keys(GD.others).forEach(function (pid) {
    var o = GD.others[pid], e = Math.min(0.35, Math.max(0, (nowP - (o.at || nowP)) / 1000 + 0.1));
    var tx = o.x + (o.vx || 0) * e, ty = o.y + (o.vy || 0) * e;
    if (!gdInWalk(tx, ty, 4)) { tx = o.x; ty = o.y; }   /* 벽 너머로 예측하지 않게 */
    o.rx += (tx - o.rx) * Math.min(1, dt * 12); o.ry += (ty - o.ry) * Math.min(1, dt * 12);
  });
  /* 꾹 누르기 (방해공작 고치기) */
  if (GD.hold) {
    var h = GD.hold, fx = GD_FIX[h.k];
    if (!st.sab || st.sab.k !== h.k || gdDist(me, fx) > GD_USE_R + 20) GD.hold = null;
    else { h.p += dt / 3; if (h.p >= 1) { gdSendMsg('fix', { k: h.k }); GD.hold = null; } }
  }
  if (me.mv) gdPost(false);
  gdHud();
  if (GD.mapOn && (GD.mapT = (GD.mapT || 0) + dt) > 0.25) { GD.mapT = 0; gdDrawMinimap(); }
}
function gdJoystick() {
  var cv = document.getElementById('gd-cv');
  if (cv.dataset.wired) return; cv.dataset.wired = 1;
  cv.addEventListener('pointerdown', function (e) { if (!GD || e.pointerType === 'mouse') return; GD.joy = { on: true, sx: e.clientX, sy: e.clientY, dx: 0, dy: 0 }; try { cv.setPointerCapture(e.pointerId); } catch (_) {} });
  cv.addEventListener('pointermove', function (e) { if (!GD || !GD.joy || !GD.joy.on) return; var dx = e.clientX - GD.joy.sx, dy = e.clientY - GD.joy.sy, L = Math.hypot(dx, dy); if (L < 8) { GD.joy.dx = GD.joy.dy = 0; return; } GD.joy.dx = dx / Math.max(L, 50); GD.joy.dy = dy / Math.max(L, 50); });
  var end = function () { if (GD && GD.joy) GD.joy.on = false; };
  cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end);
}

/* ================= 행동 ================= */
function gdNearest(list, max) { var me = GD.me, best = null, bd = max; list.forEach(function (o) { var d = gdDist(me, o); if (d < bd) { bd = d; best = o; } }); return best; }
function gdLivingOthers() {
  var st = GD.st; return Object.keys(GD.others).filter(function (p) { return st.alive[p] && !(st.swallowed && st.swallowed[p]); }).map(function (p) { var o = GD.others[p]; return { pid: p, x: o.rx, y: o.ry }; });
}
function gdMyRole() { var st = GD.st; return st && st.roles ? st.roles[myPlayerId] : null; }
function gdNearStation() { var st = GD.st; if (!st.tasks) return null; var mine = st.tasks[myPlayerId] || []; return gdNearest(GD_STATIONS.filter(function (s) { return mine.indexOf(s.id) >= 0 && !(st.done[myPlayerId] || {})[s.id]; }), GD_USE_R); }
function gdUse() {
  if (!gdCanAct()) return;
  var st = GD.st, me = GD.me, role = gdMyRole(), R = GD_ROLES[role] || {};
  /* 방해공작 고치기 */
  if (st.sab && gdAlive() && gdDist(me, GD_FIX[st.sab.k]) < GD_USE_R) { GD.hold = { k: st.sab.k, p: 0 }; return; }
  /* 미션 (오리 · 중립은 가짜 미션이라 시늉만) */
  var s = gdNearStation();
  if (s) { if (R.team === 'goose') gdOpenTask(s); else gdToast('🙈 가짜 미션이에요. 하는 척만!'); return; }
  /* 장의사: 시체 조사 */
  if (role === 'undertaker' && gdAlive()) { var b = gdNearest((st.bodies || []).filter(function (q) { return !q.eaten; }), GD_REPORT_R); if (b) { var rr = GD_ROLES[st.roles[b.pid]]; gdToast('🪦 ' + esc(st.names[b.pid]) + '님은 ' + rr.e + ' ' + rr.n + '이었어요'); return; } }
  /* 비상 종 */
  if (gdAlive() && gdDist(me, GD_BELL) < GD_USE_R) { if (st.bellUsed[myPlayerId]) gdToast('비상 종은 한 번만 칠 수 있어요'); else if (Date.now() - st.roundStart < 15000) gdToast('조금 뒤에 칠 수 있어요'); else gdSendMsg('bell'); return; }
  gdVent();
}
function gdKill() {
  if (!gdCanAct() || !gdAlive()) return;
  var st = GD.st, role = gdMyRole(), R = GD_ROLES[role] || {}; if (!R.kill) return;
  if (Date.now() < (st.cd[myPlayerId] || 0)) { gdToast('아직 쿨타임이에요'); return; }
  var list = gdLivingOthers().filter(function (o) { return !(R.team === 'duck' && gdTeam(st, o.pid) === 'duck'); });
  var t = gdNearest(list, GD_KILL_R); if (!t) { gdToast('가까이 아무도 없어요'); return; }
  gdSendMsg(role === 'pelican' ? 'swallow' : 'kill', { t: t.pid }); gdSound('kill');
}
function gdReport() {
  if (!gdCanAct() || !gdAlive()) return;
  var b = gdNearest((GD.st.bodies || []).filter(function (q) { return !q.eaten; }), GD_REPORT_R); if (!b) { gdToast('근처에 시체가 없어요'); return; }
  gdSendMsg('report', { b: b.pid });
}
function gdAbility() {
  if (!gdCanAct() || !gdAlive()) return;
  var st = GD.st, role = gdMyRole(), now = Date.now();
  if (role === 'morph') {
    if (now < GD.morphCd) { gdToast('변신 쿨타임 ' + Math.ceil((GD.morphCd - now) / 1000) + '초'); return; }
    var t = gdNearest(gdLivingOthers(), 160); if (!t) { gdToast('변신할 사람이 근처에 없어요'); return; }
    GD.me.as = t.pid; GD.morphUntil = now + GD_MORPH_MS; GD.morphCd = now + GD_MORPH_CD; gdToast('🎭 ' + esc(st.names[t.pid]) + '님으로 변신!'); gdPost(true);
  } else if (role === 'silencer') {
    if (now < GD.silCd) { gdToast('침묵 쿨타임 ' + Math.ceil((GD.silCd - now) / 1000) + '초'); return; }
    var t2 = gdNearest(gdLivingOthers(), GD_KILL_R + 20); if (!t2) { gdToast('가까이 아무도 없어요'); return; }
    gdSendMsg('silence', { t: t2.pid }); GD.silCd = now + GD_SILENCE_CD; gdToast('🤐 ' + esc(st.names[t2.pid]) + '님은 다음 회의에서 말을 못 해요');
  } else if (role === 'eater') {
    if (st.ate && st.ate[myPlayerId]) { gdToast('이미 한 번 먹었어요'); return; }
    var b = gdNearest((st.bodies || []).filter(function (q) { return !q.eaten; }), GD_REPORT_R); if (!b) { gdToast('근처에 시체가 없어요'); return; }
    gdSendMsg('eat', { b: b.pid }); gdToast('🍖 냠냠… 증거 인멸!');
  }
}
function gdVent() {
  if (!gdCanAct() || !gdAlive()) return;
  var R = GD_ROLES[gdMyRole()] || {}; if (!R.vent) return;
  var v = gdNearest(GD_VENTS, GD_USE_R); if (!v) return;
  var to = GD_VENTS.filter(function (q) { return q.id === v.to; })[0];
  GD.me.x = to.x; GD.me.y = to.y; gdSound('vent'); gdPost(true);
}
function gdToggleMap() { GD.mapOn = !GD.mapOn; var b = document.getElementById('gd-map'); if (b) b.style.display = GD.mapOn ? '' : 'none'; if (GD.mapOn) gdDrawMinimap(); }
function gdDrawMinimap() {
  var cv = document.getElementById('gd-mapcv'); if (!cv || !GD || !GD.mapOn) return;
  var W = 480, H = Math.round(480 * GD_H / GD_W), x = cv.getContext('2d'), k = W / GD_W; cv.width = W; cv.height = H;
  x.drawImage(GD_BUILT, 0, 0, W, H); x.fillStyle = 'rgba(0,0,0,.25)'; x.fillRect(0, 0, W, H);
  x.font = 'bold 13px "Jua", sans-serif'; x.textAlign = 'center';
  GD_ROOMS.forEach(function (r) { x.fillStyle = '#fff'; x.fillText(r.n, (r.x + r.w / 2) * k, (r.y + r.h / 2) * k); });
  var st = GD.st, mine = (st.tasks && st.tasks[myPlayerId]) || [], dn = (st.done && st.done[myPlayerId]) || {};
  GD_STATIONS.forEach(function (s) { if (mine.indexOf(s.id) < 0 || dn[s.id]) return; x.fillStyle = '#ffeb3b'; x.beginPath(); x.arc(s.x * k, s.y * k, 5, 0, 7); x.fill(); });
  if (st.sab) { var f = GD_FIX[st.sab.k]; x.fillStyle = '#ff5252'; x.beginPath(); x.arc(f.x * k, f.y * k, 7, 0, 7); x.fill(); }
  x.fillStyle = '#fff'; x.strokeStyle = '#e53935'; x.lineWidth = 3; x.beginPath(); x.arc(GD.me.x * k, GD.me.y * k, 6, 0, 7); x.fill(); x.stroke();
}
function gdSab(k) { if (!gdCanAct() || !gdAlive()) return; var st = GD.st; if (st.sab) { gdToast('이미 방해공작 중이에요'); return; } if (Date.now() < st.sabCd) { gdToast('방해공작 쿨타임 ' + Math.ceil((st.sabCd - Date.now()) / 1000) + '초'); return; } gdSendMsg('sab', { k: k }); }
function gdSendChat() {
  var inp = document.getElementById('gd-chatin'), t = inp.value.trim(); if (!t) return; inp.value = '';
  var st = GD.st; if (!st) return;
  if (st.phase === 'meet' && st.silenced && st.silenced[myPlayerId] && st.alive[myPlayerId]) { gdToast('🤐 침묵 상태라 말할 수 없어요'); return; }
  GD.cs++; GD.chat.push({ s: GD.cs, t: Date.now(), txt: t.slice(0, 80), m: st.phase === 'meet' ? st.meet.id : 0, g: st.alive && !st.alive[myPlayerId] ? 1 : 0 });
  if (GD.chat.length > 12) GD.chat.shift();
  gdPost(true); gdUI();
}
function gdPickColor(c) { if (GD && GD.st && GD.st.phase === 'lobby') gdSendMsg('color', { c: c }); }
function gdVote(t) { var st = GD.st; if (!st || st.phase !== 'meet' || !st.alive[myPlayerId] || st.meet.votes[myPlayerId]) return; gdSendMsg('vote', { t: t }); GD.myVote = t; gdUI(); }
function gdAssn() {
  var t = document.getElementById('gd-assn-t').value, r = document.getElementById('gd-assn-r').value;
  if (!t || !r) return; if (!confirm('정말 ' + GD.st.names[t] + '님이 ' + GD_ROLES[r].n + '이라고 확신해요? 틀리면 내가 죽어요!')) return;
  gdSendMsg('assn', { t: t, r: r }); GD.assnSent = GD.st.meet.id; gdUI();
}

/* ================= 그리기 ================= */
var GD_FLOOR = {
  stone: ['#d9d3c7', '#cfc8ba'], tile: ['#e8e1d4', '#ddd4c2'], wood: ['#d9a86c', '#cf9c5e'], carpet: ['#b9a7d9', '#ad99d0'],
  tile2: ['#cfe3ea', '#c3d9e1'], plank: ['#c8a47a', '#bd986c'], dirt: ['#c9a77a', '#bf9b6c'], grass: ['#a9d98b', '#9fd07f'], pond: ['#a9d98b', '#9fd07f'], carpet2: ['#d98f8f', '#cf8484']
};
function gdBuildMap() {
  if (GD_BUILT) return;
  var c = document.createElement('canvas'); c.width = GD_W; c.height = GD_H; var x = c.getContext('2d'), R = btRngSafe(9), i;
  /* 풀밭 */
  x.fillStyle = '#7fbf5e'; x.fillRect(0, 0, GD_W, GD_H);
  for (i = 0; i < 2600; i++) { x.fillStyle = 'rgba(' + (R() < .5 ? '60,120,40' : '170,220,120') + ',' + (0.12 + R() * 0.15) + ')'; x.fillRect(R() * GD_W, R() * GD_H, 3 + R() * 4, 2); }
  /* 길 */
  GD_PATHS.forEach(function (p) { x.fillStyle = '#9c4a3f'; x.fillRect(p[0], p[1], p[2], p[3]); });
  GD_HALLS.forEach(function (p) { x.strokeStyle = 'rgba(255,215,150,.35)'; x.lineWidth = 3; x.strokeRect(p[0] + 14, p[1] + 14, p[2] - 28, p[3] - 28); for (var k = 0; k < p[2] * p[3] / 400; k++) { x.fillStyle = 'rgba(60,20,15,' + (0.06 + R() * 0.08) + ')'; x.fillRect(p[0] + R() * p[2], p[1] + R() * p[3], 2, 2); } });
  /* 방 바닥 */
  GD_ROOMS.forEach(function (r) {
    var f = GD_FLOOR[r.floor], ts = 40;
    for (var yy = r.y; yy < r.y + r.h; yy += ts) for (var xx = r.x; xx < r.x + r.w; xx += ts) { x.fillStyle = ((xx - r.x) / ts + (yy - r.y) / ts) % 2 ? f[0] : f[1]; x.fillRect(xx, yy, Math.min(ts, r.x + r.w - xx), Math.min(ts, r.y + r.h - yy)); }
    if (r.floor === 'wood' || r.floor === 'plank') { x.strokeStyle = 'rgba(100,60,20,.18)'; x.lineWidth = 2; for (var y2 = r.y + 20; y2 < r.y + r.h; y2 += 20) { x.beginPath(); x.moveTo(r.x, y2); x.lineTo(r.x + r.w, y2); x.stroke(); } }
    if (r.floor === 'dirt') { x.fillStyle = '#6aa84f'; for (var row = 0; row < 4; row++) for (var col = 0; col < 7; col++) { var cx = r.x + 280 + col * 36, cy = r.y + 60 + row * 70; x.beginPath(); x.ellipse(cx, cy, 10, 6, 0, 0, 7); x.fill(); x.fillStyle = '#e57373'; x.beginPath(); x.arc(cx, cy - 6, 4, 0, 7); x.fill(); x.fillStyle = '#6aa84f'; } }
    if (r.floor === 'pond') { var pg = x.createRadialGradient(r.x + 260, r.y + 260, 20, r.x + 260, r.y + 260, 160); pg.addColorStop(0, '#6ec6ff'); pg.addColorStop(1, '#3b8fd1'); x.fillStyle = pg; x.beginPath(); x.ellipse(r.x + 250, r.y + 250, 150, 110, 0, 0, 7); x.fill(); x.strokeStyle = 'rgba(255,255,255,.5)'; x.lineWidth = 3; x.beginPath(); x.ellipse(r.x + 220, r.y + 230, 50, 14, 0, 0, 7); x.stroke(); x.fillStyle = '#5aa04a'; [[120, 120], [380, 380], [100, 420]].forEach(function (q) { x.beginPath(); x.arc(r.x + q[0], r.y + q[1], 26, 0, 7); x.fill(); }); }
    if (r.id === 'court' || r.id === 'yard') { for (var fl = 0; fl < 26; fl++) { x.fillStyle = ['#ff8a80', '#fff59d', '#ce93d8', '#ffffff'][fl % 4]; x.beginPath(); x.arc(r.x + 20 + R() * (r.w - 40), r.y + 20 + R() * (r.h - 40), 4, 0, 7); x.fill(); } }
    if (r.id === 'yard') { x.fillStyle = '#7b5a3a'; x.fillRect(r.x + 40, r.y + 380, 160, 14); x.fillRect(r.x + 40, r.y + 440, 160, 14); }
    if (r.id === 'study' || r.id === 'reading') { for (var bs = 0; bs < 4; bs++) { x.fillStyle = '#7b4a2a'; x.fillRect(r.x + 30 + bs * 80, r.y + 20, 60, 22); for (var bk = 0; bk < 6; bk++) { x.fillStyle = ['#e57373', '#64b5f6', '#ffd54f', '#81c784'][bk % 4]; x.fillRect(r.x + 33 + bs * 80 + bk * 9, r.y + 22, 7, 16); } } }
    if (r.id === 'kitchen') { x.fillStyle = '#8d6e63'; x.fillRect(r.x + 150, r.y + 20, 120, 60); x.fillStyle = '#ff7043'; x.fillRect(r.x + 175, r.y + 40, 70, 30); x.fillStyle = '#fff3e0'; for (var br = 0; br < 4; br++) { x.beginPath(); x.ellipse(r.x + 60 + br * 40, r.y + r.h - 40, 16, 10, 0, 0, 7); x.fill(); } }
    if (r.id === 'lobby') { x.fillStyle = '#6d4c41'; x.fillRect(r.x + r.w / 2 - 26, r.y + 10, 52, 110); x.fillStyle = '#fff'; x.beginPath(); x.arc(r.x + r.w / 2, r.y + 60, 20, 0, 7); x.fill(); x.strokeStyle = '#5d4037'; x.lineWidth = 6; x.stroke(); x.lineWidth = 4; x.beginPath(); x.moveTo(r.x + r.w / 2, r.y + 60); x.lineTo(r.x + r.w / 2, r.y + 32); x.moveTo(r.x + r.w / 2, r.y + 60); x.lineTo(r.x + r.w / 2 + 20, r.y + 66); x.stroke(); }
    if (r.id === 'lounge') { for (var bx = 0; bx < 4; bx++) { x.fillStyle = '#a1887f'; x.fillRect(r.x + 30 + bx * 60, r.y + r.h - 70, 50, 50); x.strokeStyle = '#6d4c41'; x.lineWidth = 3; x.strokeRect(r.x + 30 + bx * 60, r.y + r.h - 70, 50, 50); x.beginPath(); x.moveTo(r.x + 30 + bx * 60, r.y + r.h - 70); x.lineTo(r.x + 80 + bx * 60, r.y + r.h - 20); x.stroke(); } }
    if (r.id === 'bath') { x.fillStyle = '#e53935'; x.fillRect(r.x + r.w - 70, r.y + 30, 40, 60); x.fillStyle = '#fff'; x.fillRect(r.x + r.w - 64, r.y + 44, 28, 6); }
    if (r.id === 'dining') { x.fillStyle = '#8d5a34'; x.fillRect(r.x + 120, r.y + 95, 380, 60); x.fillStyle = '#fff8e1'; for (var dp = 0; dp < 6; dp++) { x.beginPath(); x.arc(r.x + 160 + dp * 60, r.y + 125, 10, 0, 7); x.fill(); } }
  });
  /* 나무 (걸을 수 없는 곳) */
  for (i = 0; i < 140; i++) {
    var tx = R() * GD_W, ty = R() * GD_H; if (gdInWalk(tx, ty, -30)) continue;
    x.fillStyle = 'rgba(0,0,0,.18)'; x.beginPath(); x.ellipse(tx + 6, ty + 18, 26, 10, 0, 0, 7); x.fill();
    x.fillStyle = '#6d4c41'; x.fillRect(tx - 4, ty, 8, 18);
    x.fillStyle = R() < .5 ? '#3f8f3a' : '#4fa64a'; x.beginPath(); x.arc(tx, ty - 6, 22, 0, 7); x.arc(tx - 14, ty + 2, 15, 0, 7); x.arc(tx + 14, ty + 2, 15, 0, 7); x.fill();
  }
  /* 벽 */
  x.lineCap = 'round'; x.strokeStyle = '#5d4a3a'; x.lineWidth = 10;
  GD_SEGS.forEach(function (s) { x.beginPath(); x.moveTo(s[0], s[1]); x.lineTo(s[2], s[3]); x.stroke(); });
  x.strokeStyle = '#8a6f58'; x.lineWidth = 4;
  GD_SEGS.forEach(function (s) { x.beginPath(); x.moveTo(s[0], s[1] - 2); x.lineTo(s[2], s[3] - 2); x.stroke(); });
  /* 방 이름 */
  x.font = 'bold 26px "Jua", sans-serif'; x.textAlign = 'center';
  GD_ROOMS.forEach(function (r) { x.fillStyle = 'rgba(60,40,30,.35)'; x.fillText(r.n, r.x + r.w / 2, r.y + r.h - 16); });
  GD_BUILT = c;
}
var GD_BUILT = null;
function btRngSafe(seed) { var a = seed >>> 0; return function () { a = (a + 0x6D2B79F5) >>> 0; var t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
/* 동글동글 새 캐릭터 (이 게임용으로 새로 그린 모양) */
/* 🎨 직접 그린 캐릭터 그림 쓰기
   img/goose/ 폴더에 색 이름으로 PNG를 넣으면 그 색 캐릭터는 그 그림으로 나와요 (예: img/goose/red.png).
   그림이 없는 색은 기본 새 그림이 나와요. 투명 배경 · 오른쪽을 보는 옆모습 · 발이 그림 맨 아래에 오게 그려 주세요. */
var GD_SPRITE_FILES = ['red', 'blue', 'yellow', 'green', 'pink', 'orange', 'tan', 'white', 'gray', 'purple', 'lime', 'sky', 'magenta', 'silver', 'brown', 'slate', 'olive', 'black', 'maroon', 'cream'];
var GD_SPRITES = {};
function gdSprite(ci) {
  if (ci == null || ci < 0) return null;
  var sp = GD_SPRITES[ci];
  if (!sp) {
    sp = GD_SPRITES[ci] = { img: new Image(), ok: false, bad: false };
    sp.img.onload = function () { sp.ok = true; GD_PORT = {}; };
    sp.img.onerror = function () { sp.bad = true; };
    sp.img.src = 'img/goose/' + GD_SPRITE_FILES[ci] + '.png';
  }
  return sp.ok ? sp.img : null;
}
function gdBirdImg(c, x, y, img, f, t, mv, opt) {
  c.save(); c.translate(x, y);
  var bob = mv ? Math.abs(Math.sin(t * 12)) * 3 : Math.sin(t * 2) * 0.8, tilt = mv ? Math.sin(t * 12) * 0.06 : 0;
  if (opt.ghost) c.globalAlpha = 0.45;
  if (!opt.ghost) { c.fillStyle = 'rgba(0,0,0,.2)'; c.beginPath(); c.ellipse(0, 18, 18, 6, 0, 0, 7); c.fill(); }
  var H = opt.h || 78, W = H * img.naturalWidth / img.naturalHeight;
  c.translate(0, -bob); c.rotate(tilt); c.scale(f < 0 ? -1 : 1, 1);
  c.drawImage(img, -W / 2, 20 - H, W, H);
  if (opt.dead) { c.strokeStyle = '#2a1f1f'; c.lineWidth = 4; c.lineCap = 'round'; var ey = 20 - H * 0.72; c.beginPath(); c.moveTo(-9, ey - 9); c.lineTo(9, ey + 9); c.moveTo(9, ey - 9); c.lineTo(-9, ey + 9); c.stroke(); }
  if (opt.ghost) { c.strokeStyle = '#fff59d'; c.lineWidth = 2.5; c.beginPath(); c.ellipse(0, 12 - H, 16, 4, 0, 0, 7); c.stroke(); }
  c.restore();
}
function gdBird(c, x, y, col, f, t, mv, opt) {
  opt = opt || {};
  var spr = gdSprite(GD_COLORS.indexOf(col));
  if (spr) return gdBirdImg(c, x, y, spr, f, t, mv, opt);
  c.save(); c.translate(x, y);
  var bob = mv ? Math.abs(Math.sin(t * 12)) * 4 : Math.sin(t * 2) * 1;
  if (opt.ghost) c.globalAlpha = 0.45;
  /* 그림자 */
  if (!opt.ghost) { c.fillStyle = 'rgba(0,0,0,.2)'; c.beginPath(); c.ellipse(0, 18, 18, 6, 0, 0, 7); c.fill(); }
  /* 발 */
  if (!opt.ghost) { c.fillStyle = '#ff9800'; var st = mv ? Math.sin(t * 12) * 4 : 0; c.beginPath(); c.ellipse(-7 + st, 16, 6, 3, 0, 0, 7); c.ellipse(7 - st, 16, 6, 3, 0, 0, 7); c.fill(); }
  c.translate(0, -bob); c.scale(f < 0 ? -1 : 1, 1);
  /* 몸 */
  c.fillStyle = col; c.strokeStyle = 'rgba(40,30,20,.55)'; c.lineWidth = 2;
  c.beginPath(); c.ellipse(0, 0, 18, 17, 0, 0, 7); c.fill(); c.stroke();
  c.fillStyle = 'rgba(255,255,255,.35)'; c.beginPath(); c.ellipse(-5, -6, 7, 5, -0.5, 0, 7); c.fill();
  /* 날개 */
  c.fillStyle = 'rgba(0,0,0,.12)'; c.beginPath(); c.ellipse(-6, 4, 8, 6, 0.4, 0, 7); c.fill();
  /* 머리 */
  c.fillStyle = col; c.beginPath(); c.arc(9, -16, 10, 0, 7); c.fill(); c.stroke();
  /* 부리 · 눈 */
  c.fillStyle = '#ffa726'; c.beginPath(); c.moveTo(17, -18); c.lineTo(26, -15); c.lineTo(17, -12); c.closePath(); c.fill();
  if (opt.dead) { c.strokeStyle = '#333'; c.lineWidth = 2; c.beginPath(); c.moveTo(9, -21); c.lineTo(15, -15); c.moveTo(15, -21); c.lineTo(9, -15); c.stroke(); }
  else { c.fillStyle = '#222'; c.beginPath(); c.arc(12, -18, 2.4, 0, 7); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.arc(12.8, -18.8, .9, 0, 7); c.fill(); }
  if (opt.ghost) { c.strokeStyle = '#fff59d'; c.lineWidth = 2.5; c.beginPath(); c.ellipse(9, -30, 9, 3, 0, 0, 7); c.stroke(); }
  c.restore();
}
/* 회의 · 결과 화면용 작은 초상화 (같은 색이면 한 번만 그려요) */
var GD_PORT = {};
function gdPortrait(ci, dead) {
  var key = ci + (dead ? 'd' : ''); if (GD_PORT[key]) return GD_PORT[key];
  var c = document.createElement('canvas'); c.width = c.height = 96; var x = c.getContext('2d');
  if (gdSprite(ci)) gdBird(x, 48, 72, GD_COLORS[ci] || '#fff', 1, 0, false, { dead: dead, h: 86 });
  else { x.scale(1.9, 1.9); gdBird(x, 22, 34, GD_COLORS[ci] || '#fff', 1, 0, false, { dead: dead }); }
  return (GD_PORT[key] = c.toDataURL());
}
function gdDraw() {
  var st = GD.st, c = GD.ctx, cv = GD.cv; if (!st || !c) return;
  var W = cv.width, H = cv.height, dpr = GD.dpr, t = performance.now() / 1000, me = GD.me;
  var zoom = dpr * Math.min(1.2, Math.max(0.7, Math.min(W / dpr, H / dpr * 1.6) / 900));
  var camX = me.x - W / 2 / zoom, camY = me.y - H / 2 / zoom;
  c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = '#2d4a22'; c.fillRect(0, 0, W, H);
  if (st.phase === 'lobby') { camX = GD_SPAWN.x - W / 2 / zoom; camY = GD_SPAWN.y - H / 2 / zoom; }
  c.setTransform(zoom, 0, 0, zoom, -camX * zoom, -camY * zoom);
  c.drawImage(GD_BUILT, 0, 0);
  var role = gdMyRole(), R = GD_ROLES[role] || {}, dead = st.alive && !st.alive[myPlayerId] && st.phase !== 'lobby';
  var playing = st.phase === 'play' || st.phase === 'meet' || st.phase === 'eject';
  /* 미션 자리 · 땅굴 · 비상 종 · 고칠 곳 */
  if (playing) {
    var mine = (st.tasks && st.tasks[myPlayerId]) || [], dn = (st.done && st.done[myPlayerId]) || {};
    GD_STATIONS.forEach(function (s) {
      var my = mine.indexOf(s.id) >= 0 && !dn[s.id];
      c.fillStyle = my ? 'rgba(255,235,59,' + (0.35 + 0.25 * Math.sin(t * 4)) + ')' : 'rgba(255,255,255,.25)';
      c.beginPath(); c.arc(s.x, s.y, 26, 0, 7); c.fill();
      c.font = '26px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(s.ic, s.x, s.y + 1);
    });
    if (R.vent && !dead) GD_VENTS.forEach(function (v) { c.fillStyle = '#3e2f25'; c.beginPath(); c.ellipse(v.x, v.y, 22, 14, 0, 0, 7); c.fill(); c.strokeStyle = '#8d6e63'; c.lineWidth = 3; c.stroke(); c.strokeStyle = 'rgba(255,255,255,.25)'; c.lineWidth = 2; for (var k = -1; k <= 1; k++) { c.beginPath(); c.moveTo(v.x - 14, v.y + k * 5); c.lineTo(v.x + 14, v.y + k * 5); c.stroke(); } });
    c.font = '30px sans-serif'; c.fillText('🔔', GD_BELL.x, GD_BELL.y);
    if (st.sab) { var fp = GD_FIX[st.sab.k]; c.fillStyle = 'rgba(255,82,82,' + (0.4 + 0.3 * Math.sin(t * 8)) + ')'; c.beginPath(); c.arc(fp.x, fp.y, 32, 0, 7); c.fill(); c.font = '28px sans-serif'; c.fillText(st.sab.k === 'dark' ? '⚡' : '⏰', fp.x, fp.y); }
    /* 시체 */
    (st.bodies || []).forEach(function (b) { if (b.eaten) { c.fillStyle = 'rgba(120,0,0,.25)'; c.beginPath(); c.ellipse(b.x, b.y + 10, 20, 8, 0, 0, 7); c.fill(); return; } c.save(); c.translate(b.x, b.y); c.rotate(Math.PI / 2); gdBird(c, 0, 0, GD_COLORS[st.colors[b.pid]], 1, 0, false, { dead: true }); c.restore(); c.font = '16px sans-serif'; c.fillText('🦴', b.x + 22, b.y - 14); });
  }
  /* 사람들 */
  var view = dead || st.phase === 'lobby' ? 99999 : (st.sab && st.sab.k === 'dark' && R.team !== 'duck' ? GD_VIEW_DARK : GD_VIEW);
  var chatBubbles = [];
  var drawP = function (pid, x, y, f, mv, as, isMe) {
    var aliveP = !st.alive || st.alive[pid] || st.phase === 'lobby';
    if (st.swallowed && st.swallowed[pid]) return;
    if (!aliveP && !dead) return;   /* 유령은 유령끼리만 보여요 */
    if (!isMe && !gdSeen(me.x, me.y, x, y, view)) return;
    var who = as || pid;
    gdBird(c, x, y, GD_COLORS[st.colors[who]] || '#fff', f || 1, t + pid.length, mv, { ghost: !aliveP });
    c.font = 'bold 14px "Jua", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'alphabetic';
    var label = esc(st.names[who] || '?');
    c.lineWidth = 3; c.strokeStyle = 'rgba(0,0,0,.6)'; c.strokeText(st.names[who] || '?', x, y - 34);
    var tm = role && st.roles && GD_ROLES[role].team === 'duck' && st.roles[pid] && GD_ROLES[st.roles[pid]].team === 'duck';
    c.fillStyle = tm ? '#ff8a65' : '#fff'; c.fillText(st.names[who] || '?', x, y - 34);
    if (role === 'plague' && st.infected && st.infected[pid]) { c.font = '14px sans-serif'; c.fillText('🦠', x + 22, y - 30); }
    return label;
  };
  if (playing || st.phase === 'lobby') {
    Object.keys(GD.others).forEach(function (pid) { if (st.order.indexOf(pid) < 0) return; var o = GD.others[pid]; drawP(pid, o.rx, o.ry, o.f, o.mv, o.as, false); });
    if (st.order.indexOf(myPlayerId) >= 0) drawP(myPlayerId, me.x, me.y, me.f, me.mv, GD.morphUntil > Date.now() ? me.as : null, true);
  }
  /* 안개 (벽에 가려지는 시야) */
  if (playing && !dead && st.phase === 'play') {
    var poly = gdVisPoly(me.x, me.y, view);
    if (!GD.fog) GD.fog = document.createElement('canvas');
    var fg = GD.fog; if (fg.width !== W || fg.height !== H) { fg.width = W; fg.height = H; }
    var fx = fg.getContext('2d'); fx.setTransform(1, 0, 0, 1, 0, 0); fx.globalCompositeOperation = 'source-over'; fx.clearRect(0, 0, W, H);
    fx.fillStyle = 'rgba(12,16,30,.93)'; fx.fillRect(0, 0, W, H);
    fx.setTransform(zoom, 0, 0, zoom, -camX * zoom, -camY * zoom); fx.globalCompositeOperation = 'destination-out';
    var rg = fx.createRadialGradient(me.x, me.y, view * 0.55, me.x, me.y, view); rg.addColorStop(0, 'rgba(0,0,0,1)'); rg.addColorStop(1, 'rgba(0,0,0,0)');
    fx.fillStyle = rg; fx.beginPath(); poly.forEach(function (p, i) { if (i) fx.lineTo(p[0], p[1]); else fx.moveTo(p[0], p[1]); }); fx.closePath(); fx.fill();
    c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(fg, 0, 0);
    c.setTransform(zoom, 0, 0, zoom, -camX * zoom, -camY * zoom);
  }
  /* 말풍선: 가까이 있는 사람 것만 (회의 중엔 회의 창에) */
  if (st.phase === 'play' || st.phase === 'lobby') {
    var now = Date.now(), list = [{ pid: myPlayerId, x: me.x, y: me.y, chat: GD.chat }];
    Object.keys(GD.others).forEach(function (pid) { var o = GD.others[pid]; list.push({ pid: pid, x: o.rx, y: o.ry, chat: o.chat || [] }); });
    list.forEach(function (p) {
      var last = (p.chat || []).filter(function (m) { return !m.m && now - m.t < 6000; }).pop(); if (!last) return;
      var ghostMsg = !!last.g; if (ghostMsg && !dead) return; if (!ghostMsg && st.phase !== 'lobby' && dead && false) return;
      if (p.pid !== myPlayerId && st.phase !== 'lobby' && (gdDist(me, p) > GD_CHAT_R || (!dead && !gdSeen(me.x, me.y, p.x, p.y, Math.max(view, GD_CHAT_R))))) return;
      var txt = last.txt, a = Math.min(1, (6000 - (now - last.t)) / 800);
      c.font = '15px "Noto Sans KR", sans-serif'; var w = Math.min(240, c.measureText(txt).width + 20);
      c.globalAlpha = a; c.fillStyle = ghostMsg ? 'rgba(220,230,255,.9)' : '#fff'; c.strokeStyle = 'rgba(0,0,0,.25)'; c.lineWidth = 2;
      var bx = p.x - w / 2, by = p.y - 82; c.beginPath(); if (c.roundRect) c.roundRect(bx, by, w, 28, 12); else c.rect(bx, by, w, 28); c.fill(); c.stroke();
      c.beginPath(); c.moveTo(p.x - 6, by + 28); c.lineTo(p.x, by + 36); c.lineTo(p.x + 6, by + 28); c.fill();
      c.fillStyle = '#333'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(txt.length > 22 ? txt.slice(0, 21) + '…' : txt, p.x, by + 14); c.globalAlpha = 1;
    });
  }
  if (st.swallowed && st.swallowed[myPlayerId]) { c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = 'rgba(80,20,30,.92)'; c.fillRect(0, 0, W, H); c.fillStyle = '#fff'; c.font = 'bold ' + (22 * dpr) + 'px "Jua", sans-serif'; c.textAlign = 'center'; c.fillText('🦤 펠리컨 뱃속이에요… 꿀렁꿀렁', W / 2, H / 2); }
}

/* ================= 화면 (HTML) ================= */
function gdSplash(t, k) { var el = document.getElementById('gd-splash'); if (!el) return; el.textContent = t; el.className = 'gd-splash show ' + (k || ''); clearTimeout(GD.spT); GD.spT = setTimeout(function () { el.className = 'gd-splash'; }, 1800); }
function gdToast(t) { var el = document.getElementById('gd-toast'); if (!el) return; el.innerHTML = t; el.classList.remove('show'); void el.offsetWidth; el.classList.add('show'); }
var GD_AC = null;
function gdSound(k) {
  try {
    GD_AC = GD_AC || new (window.AudioContext || window.webkitAudioContext)(); if (GD_AC.state === 'suspended') GD_AC.resume();
    var ac = GD_AC, t = ac.currentTime, tone = function (f, d, ty, v, dl, f2) { var o = ac.createOscillator(), g = ac.createGain(); o.type = ty; o.frequency.setValueAtTime(f, t + (dl || 0)); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + (dl || 0) + d); g.gain.setValueAtTime(v, t + (dl || 0)); g.gain.exponentialRampToValueAtTime(.001, t + (dl || 0) + d); o.connect(g); g.connect(ac.destination); o.start(t + (dl || 0)); o.stop(t + (dl || 0) + d + .02); };
    if (k === 'alarm') { for (var i = 0; i < 3; i++) { tone(880, .18, 'square', .06, i * .3); tone(660, .18, 'square', .06, i * .3 + .15); } }
    else if (k === 'kill') tone(300, .3, 'sawtooth', .08, 0, 80);
    else if (k === 'task') { tone(660, .1, 'sine', .1); tone(990, .15, 'sine', .1, .1); }
    else if (k === 'vent') tone(200, .2, 'triangle', .1, 0, 600);
  } catch (e) {}
}
function gdRoleReveal() {
  var st = GD.st, r = GD_ROLES[gdMyRole()]; if (!r) return;
  var el = document.getElementById('gd-reveal'), team = { goose: '🪿 거위 팀', duck: '🦆 오리 팀', neutral: '🌀 중립' }[r.team];
  var mates = r.team === 'duck' ? st.order.filter(function (p) { return p !== myPlayerId && gdTeam(st, p) === 'duck'; }).map(function (p) { return esc(st.names[p]); }) : [];
  el.className = 'gd-reveal show t-' + r.team;
  el.innerHTML = '<div class="gd-rv-team">' + team + '</div><div class="gd-rv-ic">' + r.e + '</div><div class="gd-rv-n">나는 <b>' + r.n + '</b></div><div class="gd-rv-d">' + r.d + '</div>' + (mates.length ? '<div class="gd-rv-m">같은 오리: ' + mates.join(', ') + '</div>' : '');
  clearTimeout(GD.rvT); GD.rvT = setTimeout(function () { el.className = 'gd-reveal'; }, 5000);
}
/* 매 프레임 바뀌는 것들 (버튼 켜짐 · 남은 시간) */
function gdHud() {
  var st = GD.st; if (!st || st.phase !== 'play') return;
  var role = gdMyRole(), R = GD_ROLES[role] || {}, alive = gdAlive(), now = Date.now(), me = GD.me;
  var setB = function (id, on, txt) { var b = document.getElementById(id); if (!b) return; b.style.display = txt === null ? 'none' : ''; if (txt) b.querySelector('small').textContent = txt; b.classList.toggle('on', !!on); };
  var useOn = !!gdNearStation() || (st.sab && gdDist(me, GD_FIX[st.sab.k]) < GD_USE_R) || gdDist(me, GD_BELL) < GD_USE_R || (role === 'undertaker' && gdNearest((st.bodies || []).filter(function (q) { return !q.eaten; }), GD_REPORT_R));
  setB('gd-b-use', useOn && !GD.task, '');
  var cdLeft = Math.max(0, Math.ceil((((st.cd && st.cd[myPlayerId]) || 0) - now) / 1000));
  if (R.kill && alive) { var tg = gdNearest(gdLivingOthers().filter(function (o) { return !(R.team === 'duck' && gdTeam(st, o.pid) === 'duck'); }), GD_KILL_R); setB('gd-b-kill', tg && !cdLeft, cdLeft ? cdLeft + '초' : (role === 'pelican' ? '삼키기' : '처치')); } else setB('gd-b-kill', false, null);
  setB('gd-b-rep', alive && gdNearest((st.bodies || []).filter(function (q) { return !q.eaten; }), GD_REPORT_R), alive ? '' : null);
  var ab = role === 'morph' ? (now < GD.morphCd ? Math.ceil((GD.morphCd - now) / 1000) + '초' : '변신') : role === 'silencer' ? (now < GD.silCd ? Math.ceil((GD.silCd - now) / 1000) + '초' : '침묵') : role === 'eater' ? (st.ate && st.ate[myPlayerId] ? '다 먹음' : '먹기') : null;
  setB('gd-b-abl', alive && ab && ab.indexOf('초') < 0 && ab !== '다 먹음', alive ? ab : null);
  var sabBox = document.getElementById('gd-sabbtns'); sabBox.style.display = R.team === 'duck' && alive ? '' : 'none';
  /* 방해공작 알림 */
  var sa = document.getElementById('gd-sab');
  if (st.sab) { var left = Math.max(0, Math.ceil((st.sab.until - now) / 1000)); sa.style.display = ''; sa.innerHTML = (st.sab.k === 'dark' ? '⚡ 정전! 서재 두꺼비집에서 E를 꾹' : '⏰ 시계 폭주! 로비 괘종시계에서 E를 꾹 — ' + left + '초') + (GD.hold ? ' <i style="width:' + Math.round(GD.hold.p * 100) + '%"></i>' : ''); sa.className = 'gd-sab ' + st.sab.k; }
  else sa.style.display = 'none';
  var room = gdRoomAt(me.x, me.y); document.getElementById('gd-room').textContent = room ? '📍 ' + room.n : '📍 길';
}
function gdUI() {
  var st = GD && GD.st; if (!st) return;
  var $ = function (id) { return document.getElementById(id); }, isHost = gdIsHost(), me_ = myPlayerId;
  ['gd-lobby', 'gd-hudwrap', 'gd-meet', 'gd-eject', 'gd-end'].forEach(function (id) { $(id).style.display = 'none'; });
  if (st.phase === 'lobby') {
    $('gd-lobby').style.display = '';
    var ppl = st.order.map(function (p) { return '<div class="gd-lp"><span class="gd-sw" style="background:' + GD_COLORS[st.colors[p]] + '"></span>' + esc(st.names[p]) + (p === roomHostId ? ' 👑' : '') + (p === me_ ? ' (나)' : '') + '</div>'; }).join('');
    var used = {}; Object.keys(st.colors).forEach(function (q) { if (q !== me_) used[st.colors[q]] = 1; });
    var sw = GD_COLORS.map(function (c, i) { return '<button class="gd-swb' + (st.colors[me_] === i ? ' on' : '') + (used[i] ? ' used' : '') + '" style="background:' + c + '" ' + (used[i] ? 'disabled' : 'onclick="gdPickColor(' + i + ')"') + '></button>'; }).join('');
    $('gd-lobby').innerHTML = '<div class="gd-card"><h3>🦆 구구덕 대기실</h3><p class="gd-sub">' + st.order.length + '명 · ' + GD_MIN + '~' + GD_MAX + '명이 필요해요</p><div class="gd-lps">' + ppl + '</div>' +
      '<div class="gd-lab">내 색깔</div><div class="gd-sws">' + sw + '</div>' +
      '<label class="gd-opt"><input type="checkbox" ' + (st.reveal ? 'checked' : '') + (isHost ? ' onchange="gdHostReveal()"' : ' disabled') + '> 쫓겨난 사람 정체 공개</label>' +
      (function () { var S = st.set || { meet: 90, kcd: 25, tasks: 5 }, row = function (lab, k, vals, unit) { return '<div class="gd-setrow"><span>' + lab + '</span>' + vals.map(function (v) { return '<button class="gd-setb' + (S[k] === v ? ' on' : '') + '" ' + (isHost ? 'onclick="gdHostSet(\'' + k + '\',' + v + ')"' : 'disabled') + '>' + v + unit + '</button>'; }).join('') + '</div>'; };
        return '<div class="gd-sets">' + row('회의 시간', 'meet', [60, 90, 120], '초') + row('처치 쿨타임', 'kcd', [20, 25, 35], '초') + row('미션 수', 'tasks', [3, 5, 7], '개') + '</div>'; })() +
      (isHost ? '<button class="btn btn-primary" onclick="gdHostStart()" ' + (st.order.length < GD_MIN ? 'disabled' : '') + '>게임 시작!</button>' : '<p class="gd-sub">방장이 시작하기를 기다려요…</p>') +
      '<p class="gd-tip">WASD/방향키 이동 · E 사용 · Q 처치 · R 신고 · F 능력 · M 지도 · Enter 채팅 (폰은 화면을 끌어서 이동)</p></div>';
  } else if (st.phase === 'play') {
    $('gd-hudwrap').style.display = '';
    var role = gdMyRole(), R = GD_ROLES[role] || {};
    $('gd-role').innerHTML = '<b>' + R.e + ' ' + R.n + '</b><span>' + R.d + '</span>' + (!gdAlive() ? '<em>👻 유령</em>' : '');
    $('gd-role').className = 'gd-role t-' + R.team;
    var mine = st.tasks[me_] || [], dn = st.done[me_] || {};
    $('gd-tasks').innerHTML = '<div class="gd-tt">' + (R.team === 'goose' ? '📋 내 미션' : '🙈 가짜 미션 (하는 척!)') + '</div>' + mine.map(function (id) { var s = GD_STATIONS[id], rm = GD_ROOMS.filter(function (r) { return r.id === s.room; })[0]; return '<div class="gd-ti' + (dn[id] ? ' done' : '') + '">' + s.ic + ' ' + s.n + ' <small>' + rm.n + '</small></div>'; }).join('');
    var tot = 0; st.order.forEach(function (p) { if (gdTeam(st, p) === 'goose') tot += Object.keys(st.done[p] || {}).length; });
    $('gd-prog').style.width = (st.total ? tot / st.total * 100 : 0) + '%';
  } else if (st.phase === 'meet') {
    $('gd-meet').style.display = '';
    gdMeetUI();
  } else if (st.phase === 'eject') {
    $('gd-eject').style.display = '';
    var e = st.eject, txt;
    if (!e.pid) txt = '아무도 쫓겨나지 않았어요 (동점이거나 넘기기)';
    else { var rr = GD_ROLES[e.role]; txt = '<b>' + esc(st.names[e.pid]) + '</b>님이 쫓겨났어요… ' + (st.reveal ? '<br>정체는 ' + rr.e + ' <b>' + rr.n + '</b>' + (rr.team === 'duck' ? ' 🦆' : '') : '<br>(정체는 비밀)'); }
    $('gd-eject').innerHTML = '<div class="gd-ej">' + (e.pid ? '<div class="gd-ejbird" style="--c:' + GD_COLORS[st.colors[e.pid]] + '"></div>' : '') + '<p>' + txt + '</p></div>';
  } else if (st.phase === 'end') {
    $('gd-end').style.display = '';
    var w = st.winner || {}, tn = { goose: '🪿 거위 팀 승리!', duck: '🦆 오리 팀 승리!', jester: '🤡 광대 승리!', plague: '🦠 전염병 승리!', pelican: '🦤 펠리컨 승리!' }[w.team] || '게임 끝';
    var win = (w.ids || []).indexOf(me_) >= 0;
    var list = st.order.map(function (p) { var rr = GD_ROLES[st.roles[p]] || {}; return '<div class="gd-er' + ((w.ids || []).indexOf(p) >= 0 ? ' win' : '') + '"><span class="gd-sw" style="background:' + GD_COLORS[st.colors[p]] + '"></span><b>' + esc(st.names[p]) + '</b> ' + rr.e + ' ' + rr.n + (st.alive[p] ? '' : ' 💀') + '</div>'; }).join('');
    var line = (w.ids || []).map(function (p) { var rr = GD_ROLES[st.roles[p]] || {}; return '<div class="gd-wl"><small>' + rr.n + '</small><b>' + esc(st.names[p]) + '</b><img src="' + gdPortrait(st.colors[p]) + '"></div>'; }).join('');
    $('gd-end').className = 'gd-ov gd-endbg t-' + (w.team === 'goose' ? 'goose' : w.team === 'duck' ? 'duck' : 'neutral');
    $('gd-end').innerHTML = '<div class="gd-winhead">' + tn + '</div><div class="gd-winline">' + line + '</div><div class="gd-card"><h3>' + tn + '</h3><p class="gd-sub">' + esc(w.why || '') + '</p><p class="gd-big">' + (win ? '🎉 이겼어요!' : '😢 졌어요…') + '</p><div class="gd-ers">' + list + '</div>' + (isHost ? '<button class="btn btn-primary" onclick="gdHostBack()">대기실로</button>' : '<p class="gd-sub">방장이 대기실로 돌아가면 다시 시작해요</p>') + '</div>';
    if (GD.endShown !== st.gameId) { GD.endShown = st.gameId; if (win && typeof celebrateWin === 'function') celebrateWin('goose:' + st.gameId, (w.ids || []).map(function (p) { return st.names[p]; }), '구구덕 · ' + tn); }
  }
  gdChatLog();
}
function gdMeetUI() {
  var st = GD.st, m = st.meet, me_ = myPlayerId, alive = st.alive[me_], role = gdMyRole();
  var voted = m.votes[me_], left = Math.max(0, Math.ceil((m.end - Date.now()) / 1000));
  var head = m.body ? '💀 <b>' + esc(st.names[m.by]) + '</b>님이 <b>' + esc(st.names[m.body]) + '</b>님의 시체를 신고했어요' : '🔔 <b>' + esc(st.names[m.by]) + '</b>님이 비상 회의를 열었어요';
  var cnt = {}; Object.keys(m.votes).forEach(function (v) { cnt[m.votes[v]] = (cnt[m.votes[v]] || 0) + 1; });
  var cards = st.order.map(function (p) {
    var a = st.alive[p], v = !!m.votes[p];
    return '<button class="gd-mc' + (a ? '' : ' dead') + (voted === p ? ' my' : '') + '" ' + (a && alive && !voted && p !== me_ ? 'onclick="gdVote(\'' + p + '\')"' : 'disabled') + '><img class="gd-pt" src="' + gdPortrait(st.colors[p], !a) + '"><b>' + esc(st.names[p]) + (p === me_ ? ' (나)' : '') + '</b>' + (a ? '' : '<em>💀</em>') + (st.silenced && st.silenced[p] && a ? '<em>🤐</em>' : '') + (v ? '<i>✔ 투표함</i>' : '') + '</button>';
  }).join('');
  var assn = '';
  if (role === 'assassin' && alive && !m.assn[me_] && GD.assnSent !== m.id) {
    assn = '<div class="gd-assn">🎯 암살: <select id="gd-assn-t"><option value="">누구?</option>' + st.order.filter(function (p) { return p !== me_ && st.alive[p]; }).map(function (p) { return '<option value="' + p + '">' + esc(st.names[p]) + '</option>'; }).join('') + '</select> 직업은 <select id="gd-assn-r"><option value="">직업?</option>' + Object.keys(GD_ROLES).filter(function (k) { return GD_ROLES[k].team !== 'duck'; }).map(function (k) { return '<option value="' + k + '">' + GD_ROLES[k].e + ' ' + GD_ROLES[k].n + '</option>'; }).join('') + '</select><button class="btn" onclick="gdAssn()">저격!</button></div>';
  }
  var html = '<div class="gd-mhead"><span>' + head + '</span><span class="gd-mt">⏱ ' + left + '초</span></div><div class="gd-mgrid">' + cards + '</div>' +
    '<div class="gd-mbar">' + (alive ? (voted ? '투표 완료!' : '<button class="btn" onclick="gdVote(\'skip\')">⏭ 넘기기</button> 의심 가는 사람을 눌러 투표해요') : '👻 유령은 투표할 수 없어요') + '</div>' + assn;
  var box = document.getElementById('gd-meetbox'); if (box.getAttribute('data-h') !== html) { box.innerHTML = html; box.setAttribute('data-h', html); }
}
/* 채팅 기록: 회의 중엔 모두의 회의 채팅 · 평소엔 가까이서 들은 말만 */
function gdChatLog() {
  var st = GD.st, el = document.getElementById('gd-chatlog'); if (!el || !st) return;
  var now = Date.now(), all = [], dead = st.alive && !st.alive[myPlayerId] && st.phase !== 'lobby';
  var src = [{ pid: myPlayerId, x: GD.me.x, y: GD.me.y, chat: GD.chat }];
  Object.keys(GD.others).forEach(function (p) { var o = GD.others[p]; src.push({ pid: p, x: o.rx, y: o.ry, chat: o.chat || [] }); });
  src.forEach(function (p) {
    (p.chat || []).forEach(function (m) {
      if (st.phase === 'meet') { if (m.m !== st.meet.id) return; if (m.g && !dead) return; }
      else { if (m.m) return; if (now - m.t > 20000) return; if (m.g && !dead) return; if (p.pid !== myPlayerId && st.phase !== 'lobby' && gdDist(GD.me, p) > GD_CHAT_R) return; }
      all.push({ t: m.t, pid: p.pid, txt: m.txt, g: m.g });
    });
  });
  all.sort(function (a, b) { return a.t - b.t; });
  var html = all.slice(-30).map(function (m) { return '<div class="gd-cl' + (m.g ? ' g' : '') + '"><span class="gd-sw" style="background:' + GD_COLORS[st.colors[m.pid]] + '"></span><b>' + esc(st.names[m.pid] || '?') + '</b> ' + esc(m.txt) + '</div>'; }).join('');
  if (el.getAttribute('data-h') !== html) { el.innerHTML = html; el.setAttribute('data-h', html); el.scrollTop = el.scrollHeight; }
  var inp = document.getElementById('gd-chatin');
  inp.placeholder = st.phase === 'meet' ? (st.silenced && st.silenced[myPlayerId] && st.alive[myPlayerId] ? '🤐 침묵 상태예요' : '회의 채팅 (Enter)') : (dead ? '👻 유령끼리만 보여요' : '가까이 있는 사람에게만 보여요 (Enter)');
}
setInterval(function () { if (GD && GD.st && GD.st.phase === 'meet') { gdMeetUI(); gdChatLog(); } else if (GD && GD.st) gdChatLog(); }, 500);

/* ================= 미션 미니게임 ================= */
function gdCloseTask() { GD && (GD.task = null); var el = document.getElementById('gd-task'); if (el) { el.style.display = 'none'; el.innerHTML = ''; } }
function gdTaskDone() { var t = GD.task; if (!t) return; gdSendMsg('task', { id: t.id }); gdSound('task'); gdToast('✅ ' + t.n + ' 완료!'); setTimeout(gdCloseTask, 500); }
function gdOpenTask(s) {
  GD.task = s; var el = document.getElementById('gd-task'), body = '', i;
  el.style.display = '';
  var head = '<div class="gd-tk-h">' + s.ic + ' ' + s.n + '<button onclick="gdCloseTask()">✕</button></div>';
  if (s.type === 'order' || s.type === 'order2') {
    var nums = shuffleArray([1, 2, 3, 4, 5, 6, 7, 8]); GD.tk = { next: 1 };
    body = '<p>1부터 8까지 순서대로 눌러요</p><div class="gd-tk-grid">' + nums.map(function (n) { return '<button class="gd-tk-n" onclick="gdTkOrder(this,' + n + ')">' + (s.type === 'order2' ? '🥚' : '📘') + '<b>' + n + '</b></button>'; }).join('') + '</div>';
  } else if (s.type === 'hold' || s.type === 'hold2') {
    GD.tk = { p: 0, on: false };
    body = '<p>' + (s.type === 'hold' ? '물뿌리개 버튼을 꾹 눌러서 게이지를 초록 칸에 맞추고 떼요' : '레버를 꾹 눌러서 쓰레기를 끝까지 내려요') + '</p><div class="gd-tk-bar"><i id="gd-tk-fill"></i>' + (s.type === 'hold' ? '<em style="left:62%;width:22%"></em>' : '') + '</div><button class="btn btn-primary gd-tk-hold" onpointerdown="gdTkHold(1)" onpointerup="gdTkHold(0)" onpointerleave="gdTkHold(0)">' + (s.type === 'hold' ? '🚿 꾹 누르기' : '🗑️ 꾹 누르기') + '</button>';
    GD.tk.loop = setInterval(function () { var t = GD && GD.tk; if (!t || !GD.task) return; if (t.on) t.p = Math.min(1, t.p + 0.025); else if (s.type === 'hold2') t.p = Math.max(0, t.p - 0.01); var f = document.getElementById('gd-tk-fill'); if (f) f.style.width = (t.p * 100) + '%'; if (s.type === 'hold2' && t.p >= 1) { clearInterval(t.loop); gdTaskDone(); } if (s.type === 'hold' && t.p >= 1) { t.p = 0; gdToast('너무 많이 줬어요! 다시'); } }, 50);
  } else if (s.type === 'timing' || s.type === 'timing2') {
    GD.tk = { x: 0, d: 1, hit: 0, need: 3 };
    body = '<p>' + (s.type === 'timing' ? '빵이 노릇할 때(초록 칸) 멈춰요! 3번 성공' : '물고기가 바늘 아래(초록 칸)에 올 때 낚아요! 3번 성공') + '</p><div class="gd-tk-bar"><em id="gd-tk-zone" style="left:40%;width:18%"></em><b id="gd-tk-mk"></b></div><div class="gd-tk-hits" id="gd-tk-hits">○○○</div><button class="btn btn-primary" onclick="gdTkStop()">' + (s.type === 'timing' ? '🍞 멈춰!' : '🎣 낚아!') + '</button>';
    GD.tk.loop = setInterval(function () { var t = GD && GD.tk; if (!t || !GD.task) return; t.x += t.d * (1.6 + t.hit * 0.5); if (t.x > 100 || t.x < 0) { t.d *= -1; t.x = Math.max(0, Math.min(100, t.x)); } var m = document.getElementById('gd-tk-mk'); if (m) m.style.left = t.x + '%'; }, 16);
  } else if (s.type === 'sort' || s.type === 'sort2') {
    var cols = ['#e53935', '#1e88e5', '#43a047', '#fbc02d'], items = shuffleArray([0, 1, 2, 3, 0, 1, 2, 3]); GD.tk = { left: items.length, pick: null };
    body = '<p>' + (s.type === 'sort' ? '편지를 누르고 → 같은 색 우편함을 눌러요' : '책을 누르고 → 같은 색 칸을 눌러요') + '</p><div class="gd-tk-items">' + items.map(function (c, k) { return '<button class="gd-tk-it" data-c="' + c + '" onclick="gdTkPick(this)" style="--c:' + cols[c] + '">' + (s.type === 'sort' ? '✉️' : '📕') + '</button>'; }).join('') + '</div><div class="gd-tk-boxes">' + cols.map(function (c, k) { return '<button class="gd-tk-box" onclick="gdTkPut(' + k + ')" style="background:' + c + '">' + (s.type === 'sort' ? '📮' : '🗄️') + '</button>'; }).join('') + '</div>';
  } else if (s.type === 'wires') {
    var cols2 = ['#e53935', '#1e88e5', '#fbc02d', '#8e24aa'], L = shuffleArray([0, 1, 2, 3]), Rr = shuffleArray([0, 1, 2, 3]); GD.tk = { left: 4, pick: null };
    body = '<p>왼쪽 전선을 누르고 → 같은 색 오른쪽 전선을 눌러요</p><div class="gd-tk-wires"><div>' + L.map(function (c) { return '<button class="gd-tk-w" data-c="' + c + '" onclick="gdTkWire(this,0)" style="--c:' + cols2[c] + '"></button>'; }).join('') + '</div><div class="gd-tk-wmid" id="gd-tk-wmid"></div><div>' + Rr.map(function (c) { return '<button class="gd-tk-w r" data-c="' + c + '" onclick="gdTkWire(this,1)" style="--c:' + cols2[c] + '"></button>'; }).join('') + '</div></div>';
  } else if (s.type === 'code') {
    var code = String(1000 + Math.floor(Math.random() * 9000)); GD.tk = { code: code, in: '' };
    body = '<p>쪽지에 적힌 번호: <b class="gd-tk-code">' + code + '</b></p><div class="gd-tk-disp" id="gd-tk-disp">____</div><div class="gd-tk-pad">' + [1, 2, 3, 4, 5, 6, 7, 8, 9, '←', 0, 'OK'].map(function (k) { return '<button onclick="gdTkKey(\'' + k + '\')">' + k + '</button>'; }).join('') + '</div>';
  }
  el.innerHTML = '<div class="gd-tk">' + head + body + '</div>';
}
function gdTkOrder(b, n) { var t = GD.tk; if (n !== t.next) { b.classList.add('bad'); setTimeout(function () { b.classList.remove('bad'); }, 300); return; } b.classList.add('ok'); b.disabled = true; t.next++; if (t.next > 8) gdTaskDone(); }
function gdTkHold(on) { var t = GD.tk; if (!t) return; t.on = !!on; if (!on && GD.task && GD.task.type === 'hold' && t.p > 0) { if (t.p >= 0.62 && t.p <= 0.84) { clearInterval(t.loop); gdTaskDone(); } else { gdToast(t.p < 0.62 ? '조금 더!' : '너무 많이 줬어요!'); t.p = 0; } } }
function gdTkStop() { var t = GD.tk; var z = document.getElementById('gd-tk-zone'); var zl = parseFloat(z.style.left), zw = parseFloat(z.style.width); if (t.x >= zl && t.x <= zl + zw) { t.hit++; z.style.left = (10 + Math.random() * 70) + '%'; z.style.width = Math.max(10, 18 - t.hit * 3) + '%'; } else { t.hit = Math.max(0, t.hit - 1); gdToast('아까워요!'); } document.getElementById('gd-tk-hits').textContent = '●●●'.slice(0, t.hit) + '○○○'.slice(t.hit); if (t.hit >= t.need) { clearInterval(t.loop); gdTaskDone(); } }
function gdTkPick(b) { document.querySelectorAll('.gd-tk-it').forEach(function (x) { x.classList.remove('sel'); }); b.classList.add('sel'); GD.tk.pick = b; }
function gdTkPut(k) { var t = GD.tk, b = t.pick; if (!b) return; if (+b.dataset.c === k) { b.style.visibility = 'hidden'; b.disabled = true; t.left--; t.pick = null; if (!t.left) gdTaskDone(); } else { b.classList.add('bad'); setTimeout(function () { b.classList.remove('bad'); }, 300); } }
function gdTkWire(b, side) {
  var t = GD.tk; if (b.classList.contains('done')) return;
  if (side === 0) { document.querySelectorAll('.gd-tk-w').forEach(function (x) { x.classList.remove('sel'); }); b.classList.add('sel'); t.pick = b; return; }
  if (!t.pick) return;
  if (t.pick.dataset.c === b.dataset.c) { t.pick.classList.add('done'); b.classList.add('done'); t.pick.classList.remove('sel'); t.pick = null; t.left--; if (!t.left) gdTaskDone(); }
  else { b.classList.add('bad'); setTimeout(function () { b.classList.remove('bad'); }, 300); }
}
function gdTkKey(k) {
  var t = GD.tk; if (k === '←') t.in = t.in.slice(0, -1); else if (k === 'OK') { if (t.in === t.code) gdTaskDone(); else { gdToast('번호가 틀렸어요'); t.in = ''; } } else if (t.in.length < 4) t.in += k;
  document.getElementById('gd-tk-disp').textContent = (t.in + '____').slice(0, 4);
}
