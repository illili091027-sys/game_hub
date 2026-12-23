/* ---------------- 🎯 빙고 3D 판 ----------------
   bingo.js의 규칙은 그대로, '내 판'만 원목 쟁반 위 상아색 타일로 그려요.
   - 불린 단어엔 빨간 유리 칩이 톡 떨어지고, 방금 부른 단어는 노랗게 빛나요
   - 내 차례엔 부를 수 있는 타일이 살짝 떠올라요 (눌러서 부르기) */
var BG3 = null;
function bg3Init() {
  var wrap = document.querySelector('#bingo .bg-board-wrap');
  if (!wrap || typeof T3 === 'undefined' || !T3.ok()) return null;
  var W = T3.make(wrap, { shadow: 7, tableW: 30, tableD: 30, fov: 32, exposure: 0.95 });
  if (!W) return null;
  wrap.classList.add('bg3d');
  var N = BG_N, step = 2.25, half = (N - 1) / 2 * step, T = N * step + 0.9;
  /* 쟁반 */
  var trayM = new THREE.MeshStandardMaterial({ map: T3.tex(T3.woodCanvas('#b9783e', '#c98a4c', '#ad6d36', 512)), roughness: 0.5 });
  var tray = new THREE.Mesh(new THREE.BoxGeometry(T, 0.35, T), trayM); tray.position.y = 0.175; tray.receiveShadow = tray.castShadow = true; W.S.add(tray);
  [[0, -1], [0, 1], [-1, 0], [1, 0]].forEach(function (q) {
    var rim = new THREE.Mesh(new THREE.BoxGeometry(q[0] ? 0.35 : T + 0.35, 0.45, q[0] ? T : 0.35), trayM);
    rim.position.set(q[0] * T / 2, 0.45, q[1] * T / 2); rim.castShadow = true; W.S.add(rim);
  });
  var pts = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(function (q) { return new THREE.Vector3(q[0] * (T / 2 + 0.2), 0.6, q[1] * (T / 2 + 0.2)); });
  W.fit(pts, function (a) { return a < 1 ? 1.15 : 1.0; }, new THREE.Vector3(0, 0.3, 0.35));
  BG3 = { W: W, N: N, step: step, half: half, tiles: [], chips: {}, sig: '', drops: [], hover: -1,
    chipGeo: new THREE.CylinderGeometry(0.72, 0.72, 0.14, 40),
    chipM: new THREE.MeshPhysicalMaterial({ color: 0xc81e1a, roughness: 0.18, clearcoat: 1, transparent: true, opacity: 0.78, envMapIntensity: 0.8 }) };
  var tileAt = function (e) { var h = W.pick(e, BG3.tiles.map(function (t) { return t.m; })); return h.length ? h[0].object.userData.i : -1; };
  W.cv.addEventListener('pointermove', function (e) { var i = e.pointerType === 'mouse' ? tileAt(e) : -1; BG3.hover = i; W.cv.style.cursor = i >= 0 && BG3.tiles[i] && BG3.tiles[i].can ? 'pointer' : ''; });
  W.cv.addEventListener('pointerleave', function () { BG3.hover = -1; });
  W.cv.addEventListener('click', function (e) { var i = tileAt(e); if (i >= 0) bgCall(i); });
  W.loop('bingo', bg3Frame);
  return BG3;
}
function bg3TileTex(word) {
  var c = T3.canvas(256, 256), g = c.getContext('2d');
  var grd = g.createLinearGradient(0, 0, 0, 256); grd.addColorStop(0, '#fffaf0'); grd.addColorStop(1, '#f1e7d4');
  g.fillStyle = grd; g.fillRect(0, 0, 256, 256);
  g.strokeStyle = 'rgba(120,80,30,.18)'; g.lineWidth = 6; T3.rr(g, 10, 10, 236, 236, 22); g.stroke();
  g.fillStyle = '#3b2a1a'; g.textAlign = 'center'; g.textBaseline = 'middle';
  var w = String(word || ''), fs = w.length <= 2 ? 84 : w.length <= 3 ? 70 : w.length <= 4 ? 56 : w.length <= 6 ? 42 : 34;
  g.font = 'bold ' + fs + 'px "LeeSeoyun","Noto Sans KR",sans-serif';
  if (w.length > 6) { var a = w.slice(0, Math.ceil(w.length / 2)), b = w.slice(Math.ceil(w.length / 2)); g.fillText(a, 128, 104); g.fillText(b, 128, 152); }
  else g.fillText(w, 128, 132);
  return T3.tex(c);
}
/* bgRender가 내 판을 그릴 때 불러요. 3D가 되면 true */
function bg3Sync(cells, marks, lastIdx, myTurn) {
  if (!cells || !cells.length) return false;
  if (!BG3 && !bg3Init()) return false;
  var S = BG3.W.S, now = performance.now(), sig = cells.join('|');
  if (BG3.sig !== sig) {   /* 판이 바뀌면 타일 새로 */
    BG3.tiles.forEach(function (t) { S.remove(t.m); }); BG3.tiles = [];
    Object.keys(BG3.chips).forEach(function (k) { S.remove(BG3.chips[k]); }); BG3.chips = {};
    var side = new THREE.MeshStandardMaterial({ color: 0xeadbc0, roughness: 0.55 });
    cells.forEach(function (w, i) {
      var top = new THREE.MeshStandardMaterial({ map: bg3TileTex(w), roughness: 0.45 });
      var m = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.3, 2.05), [side, side, top, side, side, side]);
      m.position.set((i % BG3.N) * BG3.step - BG3.half, 0.5, Math.floor(i / BG3.N) * BG3.step - BG3.half);
      m.castShadow = m.receiveShadow = true; m.userData.i = i; S.add(m);
      BG3.tiles.push({ m: m, top: top, y: 0.5, can: false });
    });
    BG3.sig = sig; BG3.first = true;
  }
  cells.forEach(function (w, i) {
    var t = BG3.tiles[i]; if (!t) return;
    t.can = myTurn && !marks[i]; t.last = i === lastIdx;
    if (marks[i] && !BG3.chips[i]) {
      var chip = new THREE.Mesh(BG3.chipGeo, BG3.chipM); chip.castShadow = true;
      chip.position.set(t.m.position.x, 0.74, t.m.position.z); S.add(chip); BG3.chips[i] = chip;
      if (!BG3.first) { chip.userData.t0 = now; chip.position.y = 3.2; BG3.drops.push(chip); }
    } else if (!marks[i] && BG3.chips[i]) { S.remove(BG3.chips[i]); delete BG3.chips[i]; }
  });
  BG3.first = false;
  return true;
}
function bg3Frame(now) {
  if (!BG3) return;
  BG3.tiles.forEach(function (t, i) {
    var target = 0.5 + (t.can ? 0.08 : 0) + (t.can && BG3.hover === i ? 0.18 : 0);
    t.m.position.y += (target - t.m.position.y) * 0.2;
    var glow = t.last ? 0.35 + Math.sin(now / 180) * 0.2 : 0;
    t.top.emissive = t.top.emissive || new THREE.Color(0); t.top.emissive.setRGB(glow, glow * 0.8, 0);
    if (BG3.chips[i] && BG3.drops.indexOf(BG3.chips[i]) < 0) BG3.chips[i].position.y = t.m.position.y + 0.24;
  });
  for (var k = BG3.drops.length - 1; k >= 0; k--) {
    var c = BG3.drops[k], q = Math.min(1, (now - c.userData.t0) / 380), y0 = 0.74;
    var e = q < 1 ? q * q : 1;
    c.position.y = y0 + (3.2 - y0) * (1 - e) + (q >= 1 ? 0 : 0);
    c.rotation.x = (1 - q) * 1.2;
    if (q >= 1) { var bt = (now - c.userData.t0 - 380) / 180; if (bt < 1) c.position.y = y0 + Math.sin(bt * Math.PI) * 0.12; else { BG3.drops.splice(k, 1); c.rotation.x = 0; } }
  }
}
