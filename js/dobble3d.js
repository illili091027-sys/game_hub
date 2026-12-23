/* ---------------- 🃏 얼른 버려! 3D 테이블 ----------------
   dobble.js 규칙은 그대로, 카드만 초록 천 테이블 위 두꺼운 동그란 카드로 그려요.
   - 위: 가운데 카드 / 아래: 내 카드. 카드 위 그림을 직접 눌러요
   - 누가 먼저 찾으면 그 사람 자리에서 카드가 휙 날아와 가운데에 탁 놓여요
   - 틀리면 내 카드가 부르르 떨려요 */
var DB3 = null, DB3_R = 3.1;
function db3Init() {
  var wrap = document.getElementById('db-table');
  if (!wrap || typeof T3 === 'undefined' || !T3.ok()) return null;
  var W = T3.make(wrap, { shadow: 9, tableW: 40, tableD: 40, felt: ['#2f7f8a', '#1f5a66'], fov: 34, exposure: 0.98 });
  if (!W) return null;
  wrap.classList.add('db3d');
  var side = new THREE.MeshStandardMaterial({ color: 0xf2ece0, roughness: 0.7 });
  var back = new THREE.MeshStandardMaterial({ map: db3BackTex(), roughness: 0.6 });
  function card(z) {
    var g = new THREE.Group();
    var body = new THREE.Mesh(new THREE.CylinderGeometry(DB3_R, DB3_R, 0.14, 72), [side, back, back]);
    body.castShadow = body.receiveShadow = true; g.add(body);
    var face = new THREE.Mesh(new THREE.CircleGeometry(DB3_R * 0.985, 72), new THREE.MeshBasicMaterial({ toneMapped: false }));   /* 그림 색이 바래지 않게 */
    face.rotation.x = -Math.PI / 2; face.position.y = 0.072; face.receiveShadow = true; g.add(face);
    g.position.set(0, 0.07, z); W.S.add(g);
    return { g: g, face: face, id: null, lay: null, t0: -9, kind: '' };
  }
  var narrow = function () { return W.w && W.h && W.w / W.h < 0.9; };
  DB3 = { W: W, side: side, back: back, center: card(-3.4), mine: card(3.4), stacks: {}, fly: [], narrow: narrow, shakeT: -9 };
  DB3.cLab = T3.label('가운데 카드', { s: 3.2 }); W.S.add(DB3.cLab); DB3.mLabS = '';
  var pts = [new THREE.Vector3(-DB3_R - 0.3, 0, -3.4 - DB3_R - 2.2), new THREE.Vector3(DB3_R + 0.3, 0, -3.4 - DB3_R - 2.2), new THREE.Vector3(-DB3_R - 0.3, 0, 3.4 + DB3_R + 0.3), new THREE.Vector3(DB3_R + 0.3, 0, 3.4 + DB3_R + 0.3)];
  W.fit(pts, 1.25, new THREE.Vector3(0, 0, -0.6));
  /* 누르기: 카드 위 그림 찾기 */
  W.cv.addEventListener('pointerdown', function (e) {
    e.preventDefault();
    [DB3.center, DB3.mine].some(function (c) {
      if (!c.lay) return false;
      var h = W.pick(e, [c.face]); if (!h.length) return false;
      var p = h[0].point, nx = (p.x - c.g.position.x) / DB3_R, nz = (p.z - c.g.position.z) / DB3_R;
      var X = (nx + 1) / 2 * 100, Y = (nz + 1) / 2 * 100, best = null, bd = 1e9;
      c.lay.forEach(function (q) { var d = Math.hypot(q.x - X, q.y - Y); if (d < bd) { bd = d; best = q; } });
      if (best && bd < best.size * 0.75) { dbTap(best.s, null); if (DB_LOCK_UNTIL > Date.now() + 1000) DB3.shakeT = performance.now(); }
      return true;
    });
  });
  W.loop('dobble', db3Frame);
  return DB3;
}
function db3BackTex() {
  var c = T3.canvas(512, 512), g = c.getContext('2d');
  g.fillStyle = '#f7f1e5'; g.beginPath(); g.arc(256, 256, 256, 0, 7); g.fill();
  g.fillStyle = '#e8553e'; g.beginPath(); g.arc(256, 256, 230, 0, 7); g.fill();
  g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 10;
  for (var r = 60; r < 230; r += 34) { g.beginPath(); g.arc(256, 256, r, 0, 7); g.stroke(); }
  g.fillStyle = '#fff'; g.font = 'bold 74px "LeeSeoyun","Noto Sans KR",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('얼른 버려!', 256, 262);
  return T3.tex(c);
}
function db3FaceTex(lay) {
  var c = T3.canvas(1024, 1024), g = c.getContext('2d');
  var grd = g.createRadialGradient(512, 440, 80, 512, 512, 512); grd.addColorStop(0, '#fffdf8'); grd.addColorStop(1, '#f1eadb');
  g.fillStyle = grd; g.beginPath(); g.arc(512, 512, 512, 0, 7); g.fill();
  g.strokeStyle = 'rgba(160,120,60,.25)'; g.lineWidth = 10; g.beginPath(); g.arc(512, 512, 490, 0, 7); g.stroke();
  g.textAlign = 'center'; g.textBaseline = 'middle';
  lay.forEach(function (q) {
    var px = q.x / 100 * 1024, py = q.y / 100 * 1024, fs = q.size / 100 * 1024;
    g.save(); g.translate(px, py); g.rotate(q.rot * Math.PI / 180);
    g.font = Math.round(fs) + 'px "Segoe UI Emoji","Apple Color Emoji","Noto Color Emoji",sans-serif';
    g.shadowColor = 'rgba(0,0,0,.18)'; g.shadowBlur = 8; g.shadowOffsetY = 4;
    g.fillText(DB_SYMBOLS[q.s][0], 0, fs * 0.05);
    g.restore();
  });
  var t = T3.tex(c); t.anisotropy = 8; return t;
}
function db3SetFace(c, id, started) {
  if (c.face.material.map && c.face.material.map !== DB3.back.map) c.face.material.map.dispose();
  if (id == null || !started) { c.lay = null; c.face.material.map = null; c.face.material.color.setHex(id == null ? 0xdfeee2 : 0xffffff); if (id != null) c.face.material.map = DB3.back.map; }
  else { c.lay = dbCardLayout(id); c.face.material.map = db3FaceTex(c.lay); c.face.material.color.setHex(0xffffff); }
  c.face.material.needsUpdate = true;
}
/* 다른 사람 자리 (테이블 위쪽에 쭉) */
function db3Seat(i, n) { var span = Math.min(14, n * 3.4), x = n <= 1 ? 0 : -span / 2 + i / (n - 1) * span; return new THREE.Vector3(x, 0, DB3 && DB3.seatZ != null ? DB3.seatZ : -3.4 - DB3_R - 1.4); }
/* 넓은 화면은 가운데 카드 | 내 카드를 옆으로, 좁은 화면(휴대폰)은 위아래로 */
function db3Layout() {
  var w = DB3.W.wrap.clientWidth, h = DB3.W.wrap.clientHeight, wide = w && h && w / h > 1.1;
  if (DB3.wide === wide) return; DB3.wide = wide;
  DB3.cpos = wide ? new THREE.Vector3(-3.5, 0.07, 0.9) : new THREE.Vector3(0, 0.07, -3.4);
  DB3.mpos = wide ? new THREE.Vector3(3.5, 0.07, 0.9) : new THREE.Vector3(0, 0.07, 3.4);
  DB3.seatZ = wide ? 0.9 - DB3_R - 1.5 : -3.4 - DB3_R - 1.4;
  DB3.center.g.position.copy(DB3.cpos); DB3.mine.g.position.copy(DB3.mpos);
  var R = DB3_R + 0.3, pts = wide
    ? [new THREE.Vector3(-3.5 - R, 0, DB3.seatZ - 1.2), new THREE.Vector3(3.5 + R, 0, DB3.seatZ - 1.2), new THREE.Vector3(-3.5 - R, 0, 0.9 + R + 0.8), new THREE.Vector3(3.5 + R, 0, 0.9 + R + 0.8)]
    : [new THREE.Vector3(-R, 0, DB3.seatZ - 1.2), new THREE.Vector3(R, 0, DB3.seatZ - 1.2), new THREE.Vector3(-R, 0, 3.4 + R + 0.8), new THREE.Vector3(R, 0, 3.4 + R + 0.8)];
  DB3.W.fit(pts, 1.2, new THREE.Vector3(0, 0, wide ? 0 : -0.6));
  Object.keys(DB3.stacks).forEach(function (k, i, arr) { DB3.stacks[k].g.position.copy(db3Seat(i, arr.length)); });
}
function db3Sync(st) {
  if (!DB3 && !db3Init()) return false;
  db3Layout();
  var started = Date.now() >= st.startAt, mine = st.hands[myPlayerId] || [], top = mine.length ? mine[mine.length - 1] : null, now = performance.now();
  var others = st.order.filter(function (p) { return p !== myPlayerId; });
  /* 다른 사람 더미 + 이름표 */
  var okeys = others.join(',');
  if (DB3.okeys !== okeys) {
    Object.keys(DB3.stacks).forEach(function (k) { DB3.W.S.remove(DB3.stacks[k].g); }); DB3.stacks = {}; DB3.okeys = okeys;
    others.forEach(function (pid, i) {
      var g = new THREE.Group(); g.position.copy(db3Seat(i, others.length)); DB3.W.S.add(g);
      DB3.stacks[pid] = { g: g, n: -1, lab: null, labS: '' };
    });
  }
  others.forEach(function (pid) {
    var sk = DB3.stacks[pid], n = (st.hands[pid] || []).length;
    if (sk.n !== n) {
      sk.n = n; while (sk.g.children.length) sk.g.remove(sk.g.children[0]);
      for (var k = 0; k < Math.min(n, 8); k++) { var m = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.0, 0.08, 40), [DB3.side, DB3.back, DB3.back]); m.position.y = 0.04 + k * 0.09; m.position.x = Math.sin(k * 2.1) * 0.05; m.castShadow = true; sk.g.add(m); }
      sk.labS = '';
    }
    var ls = (st.names[pid] || '?') + ' · ' + n + '장';
    if (sk.labS !== ls) { if (sk.lab) sk.g.remove(sk.lab); sk.lab = T3.label(ls, { s: 2.8 }); sk.lab.position.set(0, 1.4, -0.9); sk.g.add(sk.lab); sk.labS = ls; }
  });
  /* 가운데 카드: 바뀌면 (누가 버렸으면) 그 사람 자리에서 날아와요 */
  var ck = st.center + ':' + started + ':' + st.gameId;
  if (DB3.center.key !== ck) {
    var from = null;
    if (DB3.center.key && st.last && started) from = st.last.pid === myPlayerId ? DB3.mine.g.position.clone() : (DB3.stacks[st.last.pid] ? DB3.stacks[st.last.pid].g.position.clone() : null);
    DB3.center.key = ck; db3SetFace(DB3.center, st.center, started);
    if (from) { DB3.center.flyFrom = from; DB3.center.t0 = now; }
  }
  var mk = (top === null ? 'none' : top) + ':' + started + ':' + st.gameId;
  var mls = '내 카드 · ' + mine.length + '장';
  if (DB3.mLabS !== mls) { if (DB3.mLab) DB3.W.S.remove(DB3.mLab); DB3.mLab = T3.label(mls, { s: 3.2, bg: '#263238', fg: '#fff' }); DB3.W.S.add(DB3.mLab); DB3.mLabS = mls; }
  if (DB3.mine.key !== mk) { var had = !!DB3.mine.key; DB3.mine.key = mk; db3SetFace(DB3.mine, top, started); if (had) { DB3.mine.flipT = now; } }
  return true;
}
function db3Frame(now) {
  if (!DB3) return;
  db3Layout();
  var c = DB3.center, base = DB3.cpos;
  DB3.cLab.position.set(base.x, 0.4, base.z + DB3_R + 0.35); if (DB3.mLab) DB3.mLab.position.set(DB3.mpos.x, 0.4, DB3.mpos.z + DB3_R + 0.35);
  if (c.flyFrom) {
    var k = Math.min(1, (now - c.t0) / 320), e = 1 - Math.pow(1 - k, 3);
    c.g.position.lerpVectors(c.flyFrom, base, e); c.g.position.y = 0.07 + Math.sin(k * Math.PI) * 1.6;
    c.g.rotation.set(Math.sin(k * Math.PI) * -0.4, (1 - e) * 2.2, 0);
    if (k >= 1) { c.flyFrom = null; c.g.position.copy(base); c.g.rotation.set(0, 0, 0); }
  } else c.g.position.copy(base);
  var m = DB3.mine, mb = DB3.mpos;
  if (m.flipT) {
    var q = Math.min(1, (now - m.flipT) / 300);
    m.g.position.copy(mb); m.g.position.y = 0.07 + Math.sin(q * Math.PI) * 0.8; m.g.scale.setScalar(1 + Math.sin(q * Math.PI) * 0.06);
    if (q >= 1) { m.flipT = 0; m.g.scale.setScalar(1); }
  }
  var st = (now - DB3.shakeT) / 1000;
  if (!m.flipT) m.g.position.copy(mb);
  m.g.position.x = mb.x + (st < 0.45 ? Math.sin(st * 60) * 0.18 * (1 - st / 0.45) : 0);
}
