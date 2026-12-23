/* ---------------- 🔔 할리갈리 3D 테이블 (three.js) ----------------
   게임 규칙·주고받기는 bell.js 그대로, 보이는 테이블만 3D로 그려요.
   - 나무 테이블 위에 각자 뒤집힌 더미 + 펼친 카드, 가운데 은색 종
   - 카드 뒤집기: 더미에서 들려서 휙 뒤집히며 앞으로 / 종 치기: 버튼이 눌리고 종이 떨려요
   - 정답이면 바닥 카드가 전부 그 사람 더미로 날아가고, 오타종이면 그 사람 카드가 한 장씩 다른 사람에게 날아가요
   WebGL이 안 되면 예전 화면(2D)을 그대로 써요. */
var HB3 = null;
var HB3_CW = 1.3, HB3_CH = 1.85, HB3_TH = 0.014;   /* 카드 크기 · 한 장 두께 */

function hb3Ok() {
  if (typeof THREE === 'undefined') return false;
  if (hb3Ok.v != null) return hb3Ok.v;
  try { var c = document.createElement('canvas'); hb3Ok.v = !!(c.getContext('webgl2') || c.getContext('webgl')); } catch (e) { hb3Ok.v = false; }
  return hb3Ok.v;
}

/* ---- 그림 재료 (캔버스로 직접 그려요) ---- */
function hb3Canvas(w, h) { var c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
function hb3RR(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
function hb3WoodTex() {
  var c = hb3Canvas(1024, 1024), g = c.getContext('2d');
  var grd = g.createLinearGradient(0, 0, 1024, 0); grd.addColorStop(0, '#7a4a26'); grd.addColorStop(.5, '#8f5a30'); grd.addColorStop(1, '#744522');
  g.fillStyle = grd; g.fillRect(0, 0, 1024, 1024);
  /* 판자 */
  for (var p = 0; p < 6; p++) {
    var y0 = p * 1024 / 6;
    g.fillStyle = 'rgba(' + (p % 2 ? '255,230,200' : '90,50,20') + ',0.05)'; g.fillRect(0, y0, 1024, 1024 / 6);
    g.fillStyle = 'rgba(60,30,10,0.35)'; g.fillRect(0, y0, 1024, 2);
  }
  /* 나뭇결 */
  for (var i = 0; i < 520; i++) {
    var y = Math.random() * 1024, a = Math.random() * .08 + .02, amp = 2 + Math.random() * 6, ph = Math.random() * 6;
    g.strokeStyle = 'rgba(70,35,10,' + a + ')'; g.lineWidth = .6 + Math.random() * 1.6;
    g.beginPath(); for (var x = 0; x <= 1024; x += 16) { var yy = y + Math.sin(x / 140 + ph) * amp + Math.sin(x / 37 + ph * 2) * amp * .3; if (x) g.lineTo(x, yy); else g.moveTo(x, yy); } g.stroke();
  }
  for (var k = 0; k < 7; k++) {   /* 옹이 */
    var kx = Math.random() * 1024, ky = Math.random() * 1024;
    for (var r = 18; r > 2; r -= 3) { g.strokeStyle = 'rgba(70,35,10,.18)'; g.lineWidth = 1.4; g.beginPath(); g.ellipse(kx, ky, r * 2.2, r * .7, 0, 0, Math.PI * 2); g.stroke(); }
  }
  var t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1.4, 1.4); t.encoding = THREE.sRGBEncoding; t.anisotropy = 8;
  return t;
}
function hb3FeltTex() {
  var c = hb3Canvas(512, 512), g = c.getContext('2d');
  var grd = g.createRadialGradient(256, 256, 30, 256, 256, 256); grd.addColorStop(0, '#2f8a5a'); grd.addColorStop(1, '#1f6b43');
  g.fillStyle = grd; g.fillRect(0, 0, 512, 512);
  var id = g.getImageData(0, 0, 512, 512), d = id.data;
  for (var i = 0; i < d.length; i += 4) { var n = (Math.random() - .5) * 18; d[i] += n; d[i + 1] += n; d[i + 2] += n; }
  g.putImageData(id, 0, 0);
  var t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; return t;
}
function hb3BackTex() {
  var c = hb3Canvas(256, 364), g = c.getContext('2d');
  g.fillStyle = '#fffdf7'; hb3RR(g, 0, 0, 256, 364, 22); g.fill();
  g.fillStyle = '#d23c3c'; hb3RR(g, 14, 14, 228, 336, 14); g.fill();
  g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 6;
  for (var i = -400; i < 400; i += 26) { g.beginPath(); g.moveTo(14 + i, 14); g.lineTo(14 + i + 336, 350); g.stroke(); }
  g.fillStyle = '#fffdf7'; g.beginPath(); g.ellipse(128, 182, 70, 46, 0, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#d23c3c'; g.font = 'bold 34px "LeeSeoyun","Noto Sans KR",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('할리갈리', 128, 184);
  var t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.anisotropy = 4; return t;
}
var HB3_FRUIT_IMG = {};
function hb3FruitImg(k) {
  if (HB3_FRUIT_IMG[k]) return HB3_FRUIT_IMG[k];
  var im = new Image(), svg = HB_SVG[k].replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" width="120" height="120" ');
  im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  HB3_FRUIT_IMG[k] = im; return im;
}
function hb3FrontTex(c) {
  var cv = hb3Canvas(256, 364), g = cv.getContext('2d'), tex = new THREE.CanvasTexture(cv);
  tex.encoding = THREE.sRGBEncoding; tex.anisotropy = 4;
  var f = HB_FRUITS[Math.floor(c / 10)], n = c % 10;
  var pos = { 1: [[50, 50]], 2: [[34, 28], [66, 72]], 3: [[30, 24], [50, 50], [70, 76]], 4: [[30, 28], [70, 28], [30, 72], [70, 72]], 5: [[30, 24], [70, 24], [50, 50], [30, 76], [70, 76]] }[n];
  var paint = function () {
    g.clearRect(0, 0, 256, 364);
    g.fillStyle = '#fffdf7'; hb3RR(g, 0, 0, 256, 364, 22); g.fill();
    g.strokeStyle = 'rgba(0,0,0,.08)'; g.lineWidth = 3; hb3RR(g, 8, 8, 240, 348, 16); g.stroke();
    var im = hb3FruitImg(f.k), s = n >= 4 ? 104 : n === 1 ? 150 : 124;
    pos.forEach(function (p) {
      var x = p[0] / 100 * 256, y = p[1] / 100 * 364;
      g.fillStyle = 'rgba(0,0,0,.10)'; g.beginPath(); g.ellipse(x + 3, y + s * .4, s * .38, s * .12, 0, 0, Math.PI * 2); g.fill();
      if (im.complete && im.naturalWidth) g.drawImage(im, x - s / 2, y - s / 2, s, s);
      else { g.fillStyle = f.c; g.beginPath(); g.arc(x, y, s * .36, 0, Math.PI * 2); g.fill(); }
    });
    tex.needsUpdate = true;
  };
  paint();
  var im0 = hb3FruitImg(f.k); if (!(im0.complete && im0.naturalWidth)) im0.addEventListener('load', paint);
  return tex;
}
function hb3LabelTex(text, sub, color, on) {
  var c = hb3Canvas(512, 128), g = c.getContext('2d');
  g.font = 'bold 46px "LeeSeoyun","Noto Sans KR",sans-serif';
  var w = Math.min(500, g.measureText(text).width + (sub ? g.measureText(sub).width * .7 + 40 : 0) + 110);
  var x0 = (512 - w) / 2;
  g.shadowColor = 'rgba(0,0,0,.25)'; g.shadowBlur = 10; g.shadowOffsetY = 3;
  g.fillStyle = on ? '#ffca28' : '#ffffff'; hb3RR(g, x0, 18, w, 92, 46); g.fill(); g.shadowColor = 'transparent';
  if (on) { g.strokeStyle = '#fff'; g.lineWidth = 6; hb3RR(g, x0, 18, w, 92, 46); g.stroke(); }
  g.fillStyle = color; g.beginPath(); g.arc(x0 + 46, 64, 30, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#fff'; g.font = 'bold 34px "LeeSeoyun","Noto Sans KR",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text.slice(0, 1), x0 + 46, 66);
  g.textAlign = 'left'; g.fillStyle = on ? '#4a3200' : '#263238'; g.font = 'bold 42px "LeeSeoyun","Noto Sans KR",sans-serif'; g.fillText(text, x0 + 88, 66);
  if (sub) { var tw = g.measureText(text).width; g.font = '30px "LeeSeoyun","Noto Sans KR",sans-serif'; g.fillStyle = on ? '#6b4b00' : '#78909c'; g.fillText(sub, x0 + 100 + tw, 68); }
  var t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; return t;
}

/* ---- 장면 만들기 ---- */
function hb3Init() {
  var wrap = document.querySelector('#bell .hb-table');
  if (!wrap || !hb3Ok()) return null;
  var cv = document.getElementById('hb-3d');
  if (!cv) { cv = document.createElement('canvas'); cv.id = 'hb-3d'; cv.className = 'hb-3d'; wrap.insertBefore(cv, wrap.firstChild); }
  var R;
  try { R = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: true }); } catch (e) { hb3Ok.v = false; return null; }
  R.outputEncoding = THREE.sRGBEncoding; R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.05;
  R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap;
  R.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  var S = new THREE.Scene();
  var cam = new THREE.PerspectiveCamera(36, 1.4, 0.1, 100);
  /* 조명: 따뜻한 위쪽 빛 + 부드러운 주변광 */
  S.add(new THREE.HemisphereLight(0xfff4e6, 0x6b4a2b, 0.75));
  var key = new THREE.DirectionalLight(0xfff1dc, 1.25); key.position.set(-4, 12, 6); key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048); key.shadow.camera.left = -9; key.shadow.camera.right = 9; key.shadow.camera.top = 9; key.shadow.camera.bottom = -9; key.shadow.bias = -0.0004; key.shadow.radius = 4;
  S.add(key);
  var fill = new THREE.PointLight(0xffe0b8, 0.35, 30); fill.position.set(5, 6, -4); S.add(fill);
  /* 반짝이는 반사용 환경 */
  var pm = new THREE.PMREMGenerator(R), envS = new THREE.Scene();
  envS.add(new THREE.Mesh(new THREE.SphereGeometry(10, 16, 8), new THREE.MeshBasicMaterial({ color: 0x9aa4ad, side: THREE.BackSide })));
  var floorE = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), new THREE.MeshBasicMaterial({ color: 0x3a2a1a })); floorE.rotation.x = -Math.PI / 2; floorE.position.y = -3; envS.add(floorE);
  var lp = new THREE.Mesh(new THREE.PlaneGeometry(8, 3), new THREE.MeshBasicMaterial({ color: 0xffffff })); lp.position.set(0, 7, 2); lp.lookAt(0, 0, 0); envS.add(lp);
  var lp2 = lp.clone(); lp2.position.set(-6, 3, -4); lp2.lookAt(0, 0, 0); envS.add(lp2);
  S.environment = pm.fromScene(envS, 0.04).texture;
  /* 테이블 */
  var tableR = 7.4;
  var top = new THREE.Mesh(new THREE.CylinderGeometry(tableR, tableR, 0.4, 96), [
    new THREE.MeshStandardMaterial({ color: 0x8a5a30, roughness: 0.6 }),
    new THREE.MeshStandardMaterial({ map: hb3WoodTex(), roughness: 0.55, metalness: 0 }),
    new THREE.MeshStandardMaterial({ color: 0x5a3a1e })]);
  top.position.y = -0.2; top.receiveShadow = true; S.add(top);
  var felt = new THREE.Mesh(new THREE.CircleGeometry(tableR - 0.7, 96), new THREE.MeshStandardMaterial({ map: hb3FeltTex(), roughness: 0.95 }));
  felt.rotation.x = -Math.PI / 2; felt.position.y = 0.002; felt.receiveShadow = true; S.add(felt);
  var rim = new THREE.Mesh(new THREE.TorusGeometry(tableR - 0.35, 0.36, 16, 128), new THREE.MeshStandardMaterial({ color: 0x6e4021, roughness: 0.45, metalness: 0.05, envMapIntensity: 0.6 }));
  rim.rotation.x = Math.PI / 2; rim.position.y = 0.05; rim.castShadow = true; rim.receiveShadow = true; S.add(rim);
  /* 종 */
  var bell = new THREE.Group();
  var metal = new THREE.MeshStandardMaterial({ color: 0xf4f6f8, metalness: 1, roughness: 0.12, envMapIntensity: 1.6 });
  var dark = new THREE.MeshStandardMaterial({ color: 0x1c1c1c, metalness: 0.3, roughness: 0.35 });
  var base = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.15, 0.26, 64), dark); base.position.y = 0.13; base.castShadow = base.receiveShadow = true; bell.add(base);
  var prof = []; for (var i = 0; i <= 24; i++) { var t = i / 24; prof.push(new THREE.Vector2(Math.max(0.02, 0.95 * Math.sin(Math.acos(t * 0.98)) * (1 - t * 0.08)), t * 0.78)); }
  var dome = new THREE.Mesh(new THREE.LatheGeometry(prof, 64), metal); dome.position.y = 0.26; dome.castShadow = true; bell.add(dome);
  var rod = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.36, 16), metal); rod.position.y = 1.18; bell.add(rod);
  var knob = new THREE.Mesh(new THREE.SphereGeometry(0.2, 32, 16), metal); knob.scale.y = 0.65; knob.position.y = 1.38; knob.castShadow = true; bell.add(knob);
  S.add(bell);
  var ring = new THREE.Mesh(new THREE.RingGeometry(1.1, 1.3, 64), new THREE.MeshBasicMaterial({ color: 0xffe082, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false }));
  ring.rotation.x = -Math.PI / 2; ring.position.y = 0.02; S.add(ring);
  /* 카드 재료 */
  var cardGeo = new THREE.BoxGeometry(HB3_CW, HB3_TH, HB3_CH);
  var edge = new THREE.MeshStandardMaterial({ color: 0xf3eee2, roughness: 0.8 });
  var backM = new THREE.MeshStandardMaterial({ map: hb3BackTex(), roughness: 0.55 });
  HB3 = { R: R, S: S, cam: cam, cv: cv, wrap: wrap, bell: bell, dome: dome, knob: knob, rod: rod, ring: ring, cardGeo: cardGeo, edge: edge, backM: backM,
    frontM: {}, seats: {}, fly: [], last: null, evn: null, raf: null, t0: performance.now(), bellT: -9, bellCol: 0xffe082, ray: new THREE.Raycaster(), N: 0 };
  /* 누르기: 종 → 종 치기, 내 더미 → 카드 뒤집기 */
  cv.addEventListener('pointerdown', function (e) {
    if (!HB3) return;
    var r = cv.getBoundingClientRect(), v = new THREE.Vector2((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1);
    HB3.ray.setFromCamera(v, HB3.cam);
    if (HB3.ray.intersectObject(HB3.bell, true).length) { hbRing(); return; }
    var my = HB3.seats[myPlayerId];
    if (my && HB3.ray.intersectObject(my.deck, true).length) hbFlip();
  });
  cv.addEventListener('pointermove', function (e) {
    if (!HB3) return;
    var r = cv.getBoundingClientRect(), v = new THREE.Vector2((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1);
    HB3.ray.setFromCamera(v, HB3.cam);
    var my = HB3.seats[myPlayerId];
    cv.style.cursor = HB3.ray.intersectObject(HB3.bell, true).length || (my && HB3.ray.intersectObject(my.deck, true).length) ? 'pointer' : '';
  });
  wrap.classList.add('hb3d');
  return HB3;
}
function hb3FrontMat(c) {
  if (!HB3.frontM[c]) HB3.frontM[c] = new THREE.MeshStandardMaterial({ map: hb3FrontTex(c), roughness: 0.5 });
  return HB3.frontM[c];
}
/* 카드 한 장 (위 = 앞면 또는 뒷면) */
function hb3Card(c, faceUp) {
  var top = faceUp ? hb3FrontMat(c) : HB3.backM, bot = faceUp ? HB3.backM : hb3FrontMat(c == null ? 11 : c);
  var m = new THREE.Mesh(HB3.cardGeo, [HB3.edge, HB3.edge, top, bot, HB3.edge, HB3.edge]);
  m.castShadow = true; m.receiveShadow = true;
  return m;
}

/* ---- 자리 배치 ---- */
function hb3SeatPose(j, N) {
  var ang = Math.PI / 2 + j / N * Math.PI * 2, rad = N <= 2 ? 4.1 : N <= 4 ? 4.4 : 4.7;
  var cx = Math.cos(ang) * rad, cz = Math.sin(ang) * rad;
  var face = Math.PI / 2 - ang;   /* 카드 윗부분이 가운데를 보게 */
  var tx = -Math.sin(ang), tz = Math.cos(ang);   /* 옆 방향 */
  var inx = -Math.cos(ang), inz = -Math.sin(ang);
  return {
    ang: ang, rot: face,
    deck: new THREE.Vector3(cx + tx * 0.95 - inx * 0.3, 0, cz + tz * 0.95 - inz * 0.3),
    up: new THREE.Vector3(cx - tx * 0.95 + inx * 0.4, 0, cz - tz * 0.95 + inz * 0.4),
    label: new THREE.Vector3(cx - inx * 1.75, 0.05, cz - inz * 1.75)
  };
}
function hb3BuildSeats(st) {
  var ord = st.order.slice(), mi = ord.indexOf(myPlayerId); if (mi > 0) ord = ord.slice(mi).concat(ord.slice(0, mi));
  var key = st.gameId + ':' + ord.join(',');
  if (HB3.seatKey === key) return;
  Object.keys(HB3.seats).forEach(function (pid) { var s = HB3.seats[pid]; HB3.S.remove(s.g); });
  HB3.seats = {}; HB3.seatKey = key; HB3.N = ord.length; HB3.fly.forEach(function (f) { HB3.S.remove(f.m); }); HB3.fly = [];
  ord.forEach(function (pid, j) {
    var p = hb3SeatPose(j, ord.length), g = new THREE.Group();
    var deck = new THREE.Group(); deck.position.copy(p.deck); deck.rotation.y = p.rot; g.add(deck);
    var up = new THREE.Group(); up.position.copy(p.up); up.rotation.y = p.rot; g.add(up);
    var glow = new THREE.Mesh(new THREE.RingGeometry(1.25, 1.55, 48), new THREE.MeshBasicMaterial({ color: 0xffca28, transparent: true, opacity: 0, depthWrite: false }));
    glow.rotation.x = -Math.PI / 2; glow.position.set((p.deck.x + p.up.x) / 2, 0.006, (p.deck.z + p.up.z) / 2); glow.scale.set(1.5, 1, 1); g.add(glow);
    /* 이름표: 항상 화면을 보는 팻말 (어느 자리든 똑바로 읽혀요) */
    var lab = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthWrite: false, depthTest: false }));
    lab.position.copy(p.label); lab.position.y = 0.9; lab.scale.set(4.2, 1.05, 1); lab.renderOrder = 5;
    g.add(lab);
    HB3.S.add(g);
    HB3.seats[pid] = { g: g, deck: deck, up: up, glow: glow, lab: lab, pose: p, idx: st.order.indexOf(pid), deckN: -1, upSig: '', labSig: '' };
  });
}
/* 더미 높이 · 펼친 카드 다시 그리기 (날아가는 중인 건 빼고) */
function hb3Piles(st) {
  Object.keys(HB3.seats).forEach(function (pid) {
    var s = HB3.seats[pid], dn = Math.max(0, (st.deck[pid] || []).length - (s.flyIn || 0));
    if (s.deckN !== dn) {
      s.deckN = dn;
      while (s.deck.children.length) s.deck.remove(s.deck.children[0]);
      var layers = Math.min(dn, 28);
      for (var i = 0; i < layers; i++) {
        var m = hb3Card(null, false); m.position.y = HB3_TH / 2 + i * HB3_TH * 1.15;
        m.rotation.y = Math.sin(i * 12.9898 + s.idx) * 0.035; m.position.x = Math.sin(i * 7.1) * 0.012; s.deck.add(m);
      }
    }
    var u = (st.up[pid] || []).slice(0, Math.max(0, (st.up[pid] || []).length - (s.hideUp || 0)));
    var show = u.slice(-5), sig = show.join(',') + ':' + u.length;
    if (s.upSig !== sig) {
      s.upSig = sig;
      while (s.up.children.length) s.up.remove(s.up.children[0]);
      show.forEach(function (c, i) {
        var m = hb3Card(c, true), n = u.length - show.length + i;
        m.position.y = HB3_TH / 2 + i * HB3_TH * 1.1; m.rotation.y = Math.sin(n * 3.3 + s.idx) * 0.09;
        m.position.x = Math.sin(n * 5.1) * 0.05; m.position.z = Math.cos(n * 4.3) * 0.05; s.up.add(m);
      });
    }
    var cur = st.order[st.turn], on = cur === pid && st.phase === 'play', out = !!st.out[pid];
    var nm = (st.names[pid] || '?') + (pid === myPlayerId ? ' (나)' : ''), sub = out ? '탈락' : ((st.deck[pid] || []).length + '장');
    var ls = nm + '|' + sub + '|' + on;
    if (s.labSig !== ls) {
      s.labSig = ls;
      if (s.lab.material.map) s.lab.material.map.dispose();
      s.lab.material.map = hb3LabelTex(nm, sub, HB_COLORS[s.idx % HB_COLORS.length], on); s.lab.material.needsUpdate = true;
    }
    s.on = on; s.out = out;
  });
}
/* 그 자리의 '맨 위' 위치 (월드 좌표) */
function hb3TopOf(s, which) {
  var grp = which === 'deck' ? s.deck : s.up, n = which === 'deck' ? Math.min(28, Math.max(0, s.deckN)) : grp.children.length;
  var v = new THREE.Vector3(0, HB3_TH / 2 + n * HB3_TH * 1.15, 0); grp.localToWorld(v); return v;
}
function hb3Fly(m, from, to, r0, r1, dur, delay, h, flip, done) {
  m.position.copy(from); HB3.S.add(m);
  HB3.fly.push({ m: m, a: from.clone(), b: to.clone(), r0: r0, r1: r1, t0: performance.now() + (delay || 0), dur: dur, h: h, flip: flip, done: done });
}

/* ---- 게임 상태가 바뀔 때마다 (bell.js의 hbRender에서 불러요) ---- */
function hb3Sync(st) {
  if (!hb3Ok()) return;
  if (!HB3 && !hb3Init()) return;
  hb3BuildSeats(st);
  var prev = HB3.last, ev = st.ev;
  if (ev && HB3.evn !== ev.n && prev && prev.gameId === st.gameId && Date.now() - ev.at < 4000) {
    HB3.evn = ev.n;
    var s = HB3.seats[ev.pid];
    if (ev.k === 'flip' && s) {
      /* 더미 맨 위 카드가 들리면서 뒤집혀 앞으로 */
      var u = st.up[ev.pid] || [], c = u[u.length - 1];
      s.hideUp = (s.hideUp || 0) + 1;
      var from = hb3TopOf(s, 'deck'), to = hb3TopOf(s, 'up');
      var m = hb3Card(c, true);
      hb3Fly(m, from, to, s.pose.rot, s.pose.rot + Math.sin(u.length * 3.3 + s.idx) * 0.09, 430, 0, 1.1, 1, function () { s.hideUp = Math.max(0, (s.hideUp || 0) - 1); s.upSig = ''; });
    } else if (ev.k === 'win' && s) {
      HB3.bellT = performance.now(); HB3.bellCol = 0x66e08a;
      /* 바닥 카드가 전부 이긴 사람 더미로 촤르르 */
      var k = 0; s.flyIn = 0;
      prev.order.forEach(function (q) {
        var qs = HB3.seats[q]; if (!qs) return;
        var pu = (prev.up[q] || []).slice(-5);
        pu.forEach(function (cc, i) {
          var mm = hb3Card(cc, true), fromq = new THREE.Vector3(0, HB3_TH / 2 + i * HB3_TH * 1.1, 0); qs.up.localToWorld(fromq);
          s.flyIn++;
          hb3Fly(mm, fromq, hb3TopOf(s, 'deck'), qs.pose.rot, s.pose.rot, 520, 300 + k * 55, 1.6, -1, function () { s.flyIn = Math.max(0, s.flyIn - 1); s.deckN = -1; });
          k++;
        });
        qs.upSig = 'x';
      });
      Object.keys(HB3.seats).forEach(function (q) { HB3.seats[q].hideUp = 0; });
    } else if (ev.k === 'miss' && s) {
      HB3.bellT = performance.now(); HB3.bellCol = 0xff6b5b;
      /* 오타종: 내 카드가 한 장씩 다른 사람에게 */
      var kk = 0;
      st.order.forEach(function (q) {
        if (q === ev.pid || st.out[q] || kk >= (ev.gave || 0)) return;
        var qs2 = HB3.seats[q]; if (!qs2) return;
        qs2.flyIn = (qs2.flyIn || 0) + 1;
        hb3Fly(hb3Card(null, false), hb3TopOf(s, 'deck'), hb3TopOf(qs2, 'deck'), s.pose.rot, qs2.pose.rot, 600, 250 + kk * 120, 1.4, 0, function () { qs2.flyIn = Math.max(0, qs2.flyIn - 1); qs2.deckN = -1; });
        kk++;
      });
    }
  } else if (ev) HB3.evn = ev.n;
  HB3.last = JSON.parse(JSON.stringify({ gameId: st.gameId, order: st.order, up: st.up }));
  hb3Piles(st);
  if (!HB3.raf) HB3.raf = requestAnimationFrame(hb3Frame);
}
/* 내가 종을 쳤을 때 바로 눌리는 모습 */
function hb3Bell() { if (HB3) { HB3.bellT = performance.now(); HB3.bellCol = 0xffe082; } }
function hb3Stop() { if (HB3 && HB3.raf) { cancelAnimationFrame(HB3.raf); HB3.raf = null; } }

function hb3Frame(now) {
  if (!HB3) return;
  var view = document.getElementById('bell');
  if (!view || !view.classList.contains('active')) { HB3.raf = null; return; }
  HB3.raf = requestAnimationFrame(hb3Frame);
  /* 크기 맞추기 */
  var w = HB3.wrap.clientWidth, h = HB3.wrap.clientHeight;
  if (w && h && (HB3.w !== w || HB3.h !== h)) {
    HB3.w = w; HB3.h = h; HB3.R.setSize(w, h, false);
    HB3.cam.aspect = w / h;
    /* 테이블이 화면에 꼭 맞게: 가장자리 점들이 다 들어올 때까지 카메라를 뒤로 */
    HB3.cam.fov = 34;
    var tilt = w / h < 1 ? 0.95 : 0.82, pts = [], v = new THREE.Vector3();
    for (var a = 0; a < 16; a++) pts.push(new THREE.Vector3(Math.cos(a / 16 * Math.PI * 2) * 7.3, 0, Math.sin(a / 16 * Math.PI * 2) * 7.3));
    for (var dist = 9; dist < 40; dist += 0.25) {
      HB3.cam.position.set(0, dist * Math.sin(tilt), dist * Math.cos(tilt)); HB3.cam.lookAt(0, 0, 0.35); HB3.cam.updateProjectionMatrix(); HB3.cam.updateMatrixWorld();
      if (pts.every(function (p) { v.copy(p).project(HB3.cam); return Math.abs(v.x) < 0.99 && Math.abs(v.y) < 0.99; })) break;
    }
  }
  var t = (now - HB3.t0) / 1000;
  /* 종: 눌리고 떨리기 */
  var bt = (now - HB3.bellT) / 1000;
  var press = bt < 0.12 ? bt / 0.12 : bt < 0.35 ? 1 - (bt - 0.12) / 0.23 : 0;
  HB3.knob.position.y = 1.38 - press * 0.22; HB3.rod.position.y = 1.18 - press * 0.22;
  var wob = bt < 1.2 ? Math.sin(bt * 48) * Math.exp(-bt * 4) : 0;
  HB3.dome.rotation.z = wob * 0.05; HB3.dome.rotation.x = wob * 0.03;
  HB3.bell.scale.setScalar(1 + (bt < 0.3 ? Math.sin(bt / 0.3 * Math.PI) * 0.05 : 0));
  if (bt < 0.9) { var q = bt / 0.9; HB3.ring.material.opacity = (1 - q) * 0.8; HB3.ring.scale.setScalar(1 + q * 2.2); HB3.ring.material.color.setHex(HB3.bellCol); } else HB3.ring.material.opacity = 0;
  /* 차례 표시 */
  Object.keys(HB3.seats).forEach(function (pid) {
    var s = HB3.seats[pid];
    s.glow.material.opacity = s.on ? 0.35 + Math.sin(t * 5) * 0.2 : 0;
    s.g.visible = true;
  });
  /* 날아가는 카드 */
  for (var i = HB3.fly.length - 1; i >= 0; i--) {
    var f = HB3.fly[i], k = (now - f.t0) / f.dur;
    if (k < 0) { f.m.visible = false; continue; }
    f.m.visible = true;
    if (k >= 1) { HB3.S.remove(f.m); HB3.fly.splice(i, 1); if (f.done) f.done(); if (HB_STATE) hb3Piles(HB_STATE); continue; }
    var e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
    f.m.position.lerpVectors(f.a, f.b, e); f.m.position.y += Math.sin(k * Math.PI) * f.h;
    f.m.rotation.set(0, f.r0 + (f.r1 - f.r0) * e, 0);
    if (f.flip === 1) f.m.rotateZ((1 - e) * Math.PI);   /* 뒷면 → 앞면으로 뒤집히며 */
    else if (f.flip === -1) f.m.rotateZ(e * Math.PI);   /* 앞면 → 뒷면으로 */
    f.m.rotateX(Math.sin(k * Math.PI) * -0.25);
  }
  HB3.R.render(HB3.S, HB3.cam);
}
