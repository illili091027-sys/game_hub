/* ---------------- ⚫ 오목 3D 바둑판 ----------------
   omok.js의 규칙 · 주고받기는 그대로, 판과 돌만 3D로 그려요.
   - 두꺼운 원목 바둑판(다리 4개) · 유리처럼 반들반들한 돌 · 놓을 때 톡 떨어지는 움직임
   - 마우스를 올리면 반투명 돌로 미리 보여 주고, 마지막 수엔 빨간 점, 이기면 빛나는 줄 */
var OM3 = null;
function om3Init() {
  var box = document.querySelector('#omok .om-board');
  if (!box || typeof T3 === 'undefined' || !T3.ok()) return null;
  var W = T3.make(box, { shadow: 11, felt: null, tableW: 40, tableD: 40, fov: 32, exposure: 0.92 });
  if (!W) return null;
  box.classList.add('om3d');
  var N = OM_N, half = (N - 1) / 2, B = N - 1 + 1.6;
  /* 판 윗면: 원래 2D 나무판 그림을 크게 다시 그려서 붙여요 */
  var c = T3.canvas(1024, 1024), g = c.getContext('2d'), s = 1024 / B, P = 0.8 * s;
  g.drawImage(T3.woodCanvas('#cf9550', '#dba560', '#c68a45', 1024), 0, 0);
  g.strokeStyle = 'rgba(50,28,8,.85)'; g.lineWidth = 2.2;
  for (var i = 0; i < N; i++) { g.beginPath(); g.moveTo(P, P + i * s); g.lineTo(P + (N - 1) * s, P + i * s); g.moveTo(P + i * s, P); g.lineTo(P + i * s, P + (N - 1) * s); g.stroke(); }
  g.lineWidth = 4.5; g.strokeRect(P, P, (N - 1) * s, (N - 1) * s);
  g.fillStyle = 'rgba(40,22,6,.9)'; [[3, 3], [11, 3], [7, 7], [3, 11], [11, 11]].forEach(function (p) { g.beginPath(); g.arc(P + p[0] * s, P + p[1] * s, 8, 0, 7); g.fill(); });
  var side = new THREE.MeshStandardMaterial({ map: T3.tex(T3.woodCanvas('#c48a48', '#d49a55', '#b97f40', 512)), roughness: 0.5 });
  var topM = new THREE.MeshStandardMaterial({ map: T3.tex(c), roughness: 0.42 });
  var board = new THREE.Mesh(new THREE.BoxGeometry(B, 1.1, B), [side, side, topM, side, side, side]);
  board.position.y = 0.55 + 0.9; board.castShadow = true; board.receiveShadow = true; W.S.add(board);
  var legM = new THREE.MeshStandardMaterial({ color: 0x8a5a2c, roughness: 0.5 });
  [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (q) {
    var leg = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.55, 0.9, 24), legM);
    leg.position.set(q[0] * (B / 2 - 1.4), 0.45, q[1] * (B / 2 - 1.4)); leg.castShadow = true; W.S.add(leg);
  });
  var topY = 0.9 + 1.1;
  /* 돌 재료 */
  var geo = new THREE.SphereGeometry(0.46, 40, 20);
  var mats = {
    b: new THREE.MeshPhysicalMaterial({ color: 0x050506, roughness: 0.38, metalness: 0.0, clearcoat: 0.6, clearcoatRoughness: 0.2, envMapIntensity: 0.45 }),
    w: new THREE.MeshPhysicalMaterial({ color: 0xece7dc, roughness: 0.35, clearcoat: 0.7, clearcoatRoughness: 0.25, envMapIntensity: 0.6 })
  };
  var ghostM = { b: mats.b.clone(), w: mats.w.clone() }; ['b', 'w'].forEach(function (k) { ghostM[k].transparent = true; ghostM[k].opacity = 0.45; ghostM[k].depthWrite = false; });
  var ghost = new THREE.Mesh(geo, ghostM.b); ghost.scale.y = 0.42; ghost.visible = false; W.S.add(ghost);
  var lastDot = new THREE.Mesh(new THREE.CircleGeometry(0.11, 20), new THREE.MeshBasicMaterial({ color: 0xff4a2e }));
  lastDot.rotation.x = -Math.PI / 2; lastDot.visible = false; W.S.add(lastDot);
  var winM = new THREE.MeshBasicMaterial({ color: 0xff6a3d, transparent: true, opacity: 0.85 });
  var hit = new THREE.Mesh(new THREE.PlaneGeometry(B, B), new THREE.MeshBasicMaterial({ visible: false }));
  hit.rotation.x = -Math.PI / 2; hit.position.y = topY; W.S.add(hit);
  var pts = []; [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (q) { pts.push(new THREE.Vector3(q[0] * B / 2, topY, q[1] * B / 2)); pts.push(new THREE.Vector3(q[0] * B / 2, 0, q[1] * B / 2)); });
  W.fit(pts, function (a) { return a < 1 ? 1.08 : 0.92; }, new THREE.Vector3(0, 0.9, 0.6));
  OM3 = { W: W, stones: {}, geo: geo, mats: mats, ghost: ghost, ghostM: ghostM, lastDot: lastDot, winM: winM, winMesh: null, hit: hit, topY: topY, half: half, drops: [], sig: '' };
  var cellAt = function (e) {
    var h = W.pick(e, [hit]); if (!h.length) return -1;
    var p = h[0].point, gx = Math.round(p.x + half), gy = Math.round(p.z + half);
    if (gx < 0 || gy < 0 || gx >= N || gy >= N) return -1;
    if (Math.hypot(p.x + half - gx, p.z + half - gy) > 0.48) return -1;
    return gy * N + gx;
  };
  W.cv.addEventListener('pointermove', function (e) { if (!OM) return; var i = e.pointerType === 'mouse' ? cellAt(e) : -1; if (i !== OM.hover) { OM.hover = i; om3Sync(); } W.cv.style.cursor = i >= 0 && omCanMove() ? 'pointer' : ''; });
  W.cv.addEventListener('pointerleave', function () { if (OM && OM.hover !== -1) { OM.hover = -1; om3Sync(); } });
  W.cv.addEventListener('click', function (e) { if (OM) omClick(cellAt(e)); });
  W.loop('omok', om3Frame);
  return OM3;
}
function om3Pos(i) { return new THREE.Vector3(i % OM_N - OM3.half, OM3.topY + 0.19, Math.floor(i / OM_N) - OM3.half); }
/* omDraw 대신 불려요. 3D가 되면 true */
function om3Sync() {
  if (!OM || !OM.st) return false;
  if (!OM3 && !om3Init()) return false;
  var st = OM.st, b = st.board, S = OM3.W.S, now = performance.now();
  /* 돌 맞추기: 없어진 건 빼고(무르기), 새로 생긴 건 톡 떨어뜨려요 */
  Object.keys(OM3.stones).forEach(function (k) { var c = b.charAt(+k); if (c !== OM3.stones[k].c) { S.remove(OM3.stones[k].m); delete OM3.stones[k]; } });
  var fresh = OM3.sig && OM3.sig.split('|')[0] === String(st.gameId || st.solo) ;
  for (var i = 0; i < OM_N * OM_N; i++) {
    var c = b.charAt(i); if ((c !== 'b' && c !== 'w') || OM3.stones[i]) continue;
    var m = new THREE.Mesh(OM3.geo, OM3.mats[c]); m.scale.y = 0.42; m.castShadow = true; m.receiveShadow = true;
    m.position.copy(om3Pos(i)); S.add(m);
    OM3.stones[i] = { m: m, c: c };
    if (fresh) { m.userData.t0 = now; m.position.y += 2.2; OM3.drops.push(m); }
  }
  OM3.sig = String(st.gameId || st.solo) + '|' + st.moves.length;
  /* 미리보기 돌 */
  var hv = OM.hover;
  if (hv >= 0 && omCanMove() && b.charAt(hv) === '.') { OM3.ghost.visible = true; OM3.ghost.material = OM3.ghostM[st.turn]; OM3.ghost.position.copy(om3Pos(hv)); }
  else OM3.ghost.visible = false;
  /* 마지막 수 */
  var last = st.moves.length ? st.moves[st.moves.length - 1] : -1;
  if (last >= 0) { OM3.lastDot.visible = true; OM3.lastDot.position.copy(om3Pos(last)); OM3.lastDot.position.y += 0.2; }
  else OM3.lastDot.visible = false;
  /* 이긴 줄 */
  var wk = st.win && st.win[0] >= 0 ? st.win[0] + ':' + st.win[1] : '';
  if (OM3.winKey !== wk) {
    OM3.winKey = wk;
    if (OM3.winMesh) { S.remove(OM3.winMesh); OM3.winMesh = null; }
    if (wk) {
      var a = om3Pos(st.win[0]), z = om3Pos(st.win[1]); a.y = z.y = OM3.topY + 0.42;
      var len = a.distanceTo(z), tube = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, len, 12), OM3.winM);
      tube.position.copy(a).lerp(z, 0.5); tube.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), z.clone().sub(a).normalize());
      S.add(tube); OM3.winMesh = tube;
    }
  }
  return true;
}
function om3Frame(now) {
  if (!OM3) return;
  for (var i = OM3.drops.length - 1; i >= 0; i--) {
    var m = OM3.drops[i], k = Math.min(1, (now - m.userData.t0) / 260), y0 = OM3.topY + 0.19;
    var e = k < 1 ? 1 - Math.pow(1 - k, 3) : 1;
    m.position.y = y0 + 2.2 * (1 - e) + (k >= 1 ? 0 : 0);
    if (k >= 1) { var bt = (now - m.userData.t0 - 260) / 160; if (bt < 1) m.position.y = y0 + Math.sin(bt * Math.PI) * 0.08; else { m.position.y = y0; OM3.drops.splice(i, 1); } }
  }
  if (OM3.winMesh) OM3.winM.opacity = 0.6 + Math.sin(now / 160) * 0.3;
}
