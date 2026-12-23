/* 🍡 찹쌀떡 공방 — 3D 렌더 (three.js)
   떡 · 반죽 · 과일을 말랑한 3D 인형처럼 부드러운 빛으로 그려서 2D 화면 위에 얹어요.
   화면 좌표(600x480, 위가 0) 그대로 쓰는 직교 카메라라서 손 동작 위치와 딱 맞아요. */
var M3 = null;
function m3Ok() { return typeof THREE !== 'undefined'; }
function m3Init(W, H) {
  if (M3 || !m3Ok()) return M3;
  var cv = document.createElement('canvas');
  var r;
  try { r = new THREE.WebGLRenderer({ canvas: cv, alpha: true, antialias: true, preserveDrawingBuffer: true }); } catch (e) { return null; }
  r.setClearColor(0x000000, 0);
  r.outputEncoding = THREE.sRGBEncoding;
  r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.08;
  var scene = new THREE.Scene();
  var cam = new THREE.OrthographicCamera(0, W, H, 0, -2000, 2000); cam.position.z = 1000;
  /* 따뜻하고 부드러운 스튜디오 조명 */
  scene.add(new THREE.HemisphereLight(0xfff6ec, 0x9a8470, 0.2));
  var key = new THREE.DirectionalLight(0xffeccf, 2.3); key.position.set(-520, 380, 330); scene.add(key);
  var fill = new THREE.DirectionalLight(0xe8f0ff, 0.35); fill.position.set(400, 100, 300); scene.add(fill);
  var rim = new THREE.DirectionalLight(0xffffff, 0.35); rim.position.set(200, 300, -400); scene.add(rim);
  try { scene.environment = m3Env(r); } catch (e) {}
  scene.traverse(function (o) { if (o.isLight) o.layers.enableAll(); });
  M3 = { r: r, cv: cv, scene: scene, cam: cam, W: W, H: H, root: new THREE.Group(), mats: {}, geo: {}, tex: {}, imgs: {} };
  scene.add(M3.root);
  return M3;
}
function m3Size(k) { if (!M3) return; var w = Math.round(M3.W * k), h = Math.round(M3.H * k); if (M3.cv.width !== w || M3.cv.height !== h) { M3.r.setPixelRatio(1); M3.r.setSize(w, h, false); } }
/* 사실적인 재질: 키 이름으로 질감(울퉁불퉁 무늬 · 벨벳 · 코팅 광택)을 정해요 */
var M3_LOOK = {
  skin: { sheen: .35, sheenC: '#fff8f0', sheenR: .5, bump: 'powder', bs: .8, env: .32 },
  dome: { sheen: .4, sheenC: '#fff8f0', sheenR: .5, bump: 'powder', bs: .9, env: .32 },
  dough: { sheen: .3, sheenC: '#fff8f0', sheenR: .6, bump: 'powder', bs: 1.4, env: .32 },
  straw: { cc: .6, ccr: .25, bump: 'dimple', bs: .5 },
  strawin: { cc: .2 },
  seed: { cc: .3 },
  leaf: { sheen: .3, sheenC: '#cfe8b0' },
  mand: { cc: .25, ccr: .45, bump: 'dimple', bs: 1.4 },
  seg: { cc: .5, ccr: .2, bump: 'fiber', bs: .6, trans: 0 },
  kiwi: { sheen: 1, sheenC: '#c9a87a', sheenR: .9, bump: 'fuzz', bs: 1.6 },
  kiwiin: { cc: .7, ccr: .15 },
  pine: { cc: .5, ccr: .25, bump: 'fiber', bs: 1.2 },
  pineskin: { bump: 'fuzz', bs: 2 },
  pers: { cc: .9, ccr: .12 },
  blueb: { sheen: 1, sheenC: '#b9c4e8', sheenR: .5, bump: 'powder', bs: .4 },
  musc: { cc: 1, ccr: .08 },
  bean: { cc: .6, ccr: .2 },
  fill_pat: { bump: 'powder', bs: 1.5, cc: .3, ccr: .4 },
  fill_yog: { cc: .5, ccr: .3 }, fill_blue: { cc: .5, ccr: .3 }, fill_yuzu: { cc: .5, ccr: .3 },
  fill_kada: { bump: 'fiber', bs: 2.5 },
  bowl: { cc: 1, ccr: .05 }
};
var M3_NOISE = {};
function m3Noise(kind) {
  if (M3_NOISE[kind]) return M3_NOISE[kind];
  var S = 256, cv = document.createElement('canvas'); cv.width = cv.height = S;
  var g = cv.getContext('2d'), i, r = mcaSeed(kind.length * 7 + 3);
  g.fillStyle = '#808080'; g.fillRect(0, 0, S, S);
  if (kind === 'powder') { for (i = 0; i < 9000; i++) { var v = (r() * 255) | 0; g.fillStyle = 'rgba(' + v + ',' + v + ',' + v + ',.5)'; g.fillRect(r() * S, r() * S, 1.5, 1.5); } g.filter = 'blur(.6px)'; g.drawImage(cv, 0, 0); }
  else if (kind === 'dimple') { for (i = 0; i < 700; i++) { var x = r() * S, y = r() * S, rr = 1.5 + r() * 2.5; var gr = g.createRadialGradient(x, y, 0, x, y, rr); gr.addColorStop(0, 'rgba(40,40,40,.8)'); gr.addColorStop(1, 'rgba(128,128,128,0)'); g.fillStyle = gr; g.beginPath(); g.arc(x, y, rr, 0, 7); g.fill(); } }
  else if (kind === 'fuzz') { for (i = 0; i < 16000; i++) { var v2 = (r() * 255) | 0; g.strokeStyle = 'rgba(' + v2 + ',' + v2 + ',' + v2 + ',.35)'; var x2 = r() * S, y2 = r() * S, a = r() * 6.28; g.beginPath(); g.moveTo(x2, y2); g.lineTo(x2 + Math.cos(a) * 3, y2 + Math.sin(a) * 3); g.stroke(); } }
  else if (kind === 'fiber') { for (i = 0; i < 260; i++) { var v3 = (90 + r() * 120) | 0; g.strokeStyle = 'rgba(' + v3 + ',' + v3 + ',' + v3 + ',.6)'; g.lineWidth = 1 + r() * 2; var x3 = r() * S; g.beginPath(); g.moveTo(x3, 0); g.bezierCurveTo(x3 + r() * 10 - 5, S * .3, x3 + r() * 10 - 5, S * .7, x3 + r() * 6 - 3, S); g.stroke(); } g.filter = 'blur(.8px)'; g.drawImage(cv, 0, 0); }
  var t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(kind === 'fiber' ? 2 : 4, kind === 'fiber' ? 1 : 4);
  return (M3_NOISE[kind] = t);
}
function m3Mat(key, col, opt) {
  if (M3.mats[key]) return M3.mats[key];
  opt = opt || {};
  var base = key.replace(/[0-9_]+$/, '').replace(/^(dome|dough).*/, '$1');
  var L = M3_LOOK[key] || M3_LOOK[base] || {};
  var m = new THREE.MeshPhysicalMaterial({ color: new THREE.Color(col).convertSRGBToLinear(), roughness: opt.rough == null ? .82 : opt.rough, metalness: opt.metal || 0 });
  if (L.sheen) { m.sheen = L.sheen; m.sheenColor = new THREE.Color(L.sheenC || '#ffffff').convertSRGBToLinear(); m.sheenRoughness = L.sheenR || .6; }
  if (L.cc) { m.clearcoat = L.cc; m.clearcoatRoughness = L.ccr == null ? .3 : L.ccr; }
  if (L.bump) { m.bumpMap = m3Noise(L.bump); m.bumpScale = L.bs || 1; }
  m.envMapIntensity = opt.metal ? 1.2 : (L.env != null ? L.env : .55);   /* 하얀 떡은 반사를 줄여서 입체감(그늘)이 살게 */
  if (opt.emi) { m.emissive = new THREE.Color(opt.emi).convertSRGBToLinear(); m.emissiveIntensity = (opt.ei || .08) * .6; }
  if (opt.map) m.map = opt.map;
  if (opt.side) m.side = opt.side;
  return (M3.mats[key] = m);
}
/* 주변 빛 (스튜디오 반사광): 따뜻한 위쪽 + 창문 같은 밝은 판 */
function m3Env(r) {
  var sc = new THREE.Scene();
  var sphG = new THREE.SphereGeometry(50, 32, 16), cols = [], p = sphG.attributes.position;
  for (var i = 0; i < p.count; i++) { var y = p.getY(i) / 50, c = new THREE.Color().setRGB(.55 + .45 * Math.max(0, y), .5 + .42 * Math.max(0, y), .45 + .35 * Math.max(0, y)); cols.push(c.r, c.g, c.b); }
  sphG.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  sc.add(new THREE.Mesh(sphG, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
  [[-20, 25, 25, 2.2], [25, 15, 20, 1.2], [0, 40, -10, 1.6]].forEach(function (q) { var pl = new THREE.Mesh(new THREE.PlaneGeometry(18, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color(q[3], q[3] * .96, q[3] * .9), side: THREE.DoubleSide })); pl.position.set(q[0], q[1], q[2]); pl.lookAt(0, 0, 0); sc.add(pl); });
  var pm = new THREE.PMREMGenerator(r);
  return pm.fromScene(sc, 0.02).texture;
}
function m3Clear() { var R = M3.root; while (R.children.length) R.remove(R.children[0]); }
/* 화면 좌표 → 3D (y 뒤집기) */
function m3At(obj, x, y, z) { obj.position.set(x, M3.H - y, z || 0); return obj; }
/* 살짝 위에서 내려다보는 각도 */
var M3_TILT = 0.38;
var M3_PAINT = false;   /* true 면 유화 필터 + 과일 테두리 */

/* ---------- 모양 ---------- */
/* 찹쌀떡 옆모습 (아래 → 위), 2D 단면 그림과 같은 모양 */
var M3_DOME = [[0, 0], [.62, 0], [.84, .05], [.95, .18], [.97, .32], [.93, .48], [.85, .62], [.72, .76], [.55, .87], [.34, .95], [.14, .99], [0, 1]];
function m3DomeGeo(key, W, H, close) {
  var k = key + W + 'x' + H + ':' + (close == null ? 1 : close.toFixed(2));
  if (M3.geo[k]) return M3.geo[k];
  var pts = [];
  M3_DOME.forEach(function (p) {
    var r = p[0] * W, y = p[1] * H;
    if (close != null && close < 1) {
      /* 펼친 떡피(납작한 원판) ↔ 동그란 떡 사이 */
      var flatR = p[1] === 0 && p[0] === 0 ? 0 : W * 1.0 * Math.pow(1 - p[1], .4), flatY = p[0] === 0 && p[1] === 0 ? 0 : 8 + 16 * Math.min(1, p[1] * 2.2) * (1 - p[1] * .3);
      r = flatR + (r - flatR) * close; y = flatY + (y - flatY) * close;
      if (p[1] > .5 && close < .98) { r *= 1; }
    }
    pts.push(new THREE.Vector2(r, y));
  });
  var g = new THREE.LatheGeometry(pts, 40);
  g.computeVertexNormals(); m3Smooth(g);
  return (M3.geo[k] = g);
}
function m3Blob(key, r, rough, seed, squash) {
  var k = key + r + ':' + rough.toFixed(2) + ':' + (squash || 1);
  if (M3.geo[k]) return M3.geo[k];
  var g = new THREE.IcosahedronGeometry(r, rough < .03 ? 6 : 5), p = g.attributes.position, v = new THREE.Vector3();
  for (var i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    var n = Math.sin(v.x * .09 + seed) * Math.sin(v.y * .11 + seed * 2) * Math.sin(v.z * .1 + seed * 3) + Math.sin(v.x * .23 + v.z * .19) * .4;
    v.multiplyScalar(1 + n * rough);
    v.y *= (squash || 1);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals(); m3Smooth(g);
  return (M3.geo[k] = g);
}
/* 돌림체 이음새 그늘 없애기: 같은 자리 꼭짓점의 법선을 평균 */
function m3Smooth(g) {
  var p = g.attributes.position, n = g.attributes.normal, map = {}, i, k;
  for (i = 0; i < p.count; i++) { k = Math.round(p.getX(i) * 10) + ',' + Math.round(p.getY(i) * 10) + ',' + Math.round(p.getZ(i) * 10); (map[k] = map[k] || []).push(i); }
  for (k in map) { var ids = map[k]; if (ids.length < 2) continue; var x = 0, y = 0, z = 0; ids.forEach(function (j) { x += n.getX(j); y += n.getY(j); z += n.getZ(j); }); var l = Math.hypot(x, y, z) || 1; ids.forEach(function (j) { n.setXYZ(j, x / l, y / l, z / l); }); }
  n.needsUpdate = true; return g;
}
function m3Sphere(r, sx, sy, sz) { var g = new THREE.SphereGeometry(r, 32, 24); g.scale(sx || 1, sy || 1, sz || 1); return g; }

/* ---------- 과일 (통과일 / 손질한 과일) ---------- */
function m3Fruit(f, prepped, s) {
  var G = new THREE.Group(), m, i;
  if (f === 'straw') {
    var pts = []; for (i = 0; i <= 20; i++) { var t = i / 20, rr0 = t < .72 ? 40 * Math.pow(t / .72, .62) : 40 * Math.pow(Math.cos((t - .72) / .28 * Math.PI / 2), .55); pts.push(new THREE.Vector2(rr0, -50 + t * 92)); }
    var body = new THREE.Mesh(new THREE.LatheGeometry(pts, 36), m3Mat('straw', '#e23a3f', { rough: .45 }));
    G.add(body);
    var prof = function (t) { return t < .72 ? 40 * Math.pow(t / .72, .62) : 40 * Math.pow(Math.cos((t - .72) / .28 * Math.PI / 2), .55); };
    for (i = 0; i < 34; i++) { var th = i * 2.39996, tt2 = .1 + (i + .5) / 34 * .72, rr = prof(tt2) + .4; var sd = new THREE.Mesh(m3Sphere(2.3, 1, 1.5, 1), m3Mat('seed', '#f6dc8c', { rough: .6 })); sd.position.set(Math.cos(th) * rr, -50 + tt2 * 92, Math.sin(th) * rr); G.add(sd); }
    if (!prepped) { for (i = 0; i < 6; i++) { var lf = new THREE.Mesh(m3Sphere(7, 1, .35, 2.4), m3Mat('leaf', '#3f8f3c', { rough: .7 })); var a2 = i / 6 * 6.283; lf.position.set(Math.cos(a2) * 12, 42, Math.sin(a2) * 12); lf.rotation.y = -a2; lf.rotation.z = .2; G.add(lf); } var st = new THREE.Mesh(new THREE.CylinderGeometry(2.5, 3, 18, 8), m3Mat('stem', '#2f6d2c')); st.position.y = 52; G.add(st); }
    else { var cap = new THREE.Mesh(new THREE.CylinderGeometry(20, 20, 2, 32), m3Mat('strawin', '#ffd0c8', { rough: .5 })); cap.position.y = 41; G.add(cap); }
    G.rotation.x = M3_TILT * .6;
  } else if (f === 'mandarin') {
    if (!prepped) { G.add(new THREE.Mesh(m3Sphere(46, 1, .86, 1), m3Mat('mand', '#f08a18', { rough: .55 }))); var dot = new THREE.Mesh(m3Sphere(5), m3Mat('stem2', '#6a7a2a')); dot.position.y = 40; G.add(dot); }
    else { for (i = 0; i < 9; i++) { var seg = new THREE.Mesh(m3Sphere(17, 1, 2.1, 1.5), m3Mat('seg', '#f28a1c', { rough: .5, emi: '#ff8a20', ei: .05 })); var a3 = i / 9 * 6.283; seg.position.set(Math.cos(a3) * 27, 0, Math.sin(a3) * 27); seg.rotation.y = -a3; G.add(seg); } }
  } else if (f === 'kiwi') {
    G.add(new THREE.Mesh(m3Sphere(46, 1.15, .82, .9), prepped ? m3Mat('kiwiin', '#d9d23e', { rough: .4, emi: '#d8d040', ei: .1 }) : m3Mat('kiwi', '#8b6a3c', { rough: 1 })));
  } else if (f === 'pine') {
    var psh = new THREE.Shape(); psh.moveTo(-30, -26); psh.lineTo(30, -26); psh.quadraticCurveTo(40, 6, 26, 30); psh.lineTo(-26, 30); psh.quadraticCurveTo(-40, 6, -30, -26);
    var pg = new THREE.ExtrudeGeometry(psh, { depth: 46, bevelEnabled: true, bevelThickness: 6, bevelSize: 5, bevelSegments: 4, curveSegments: 16 }); pg.translate(0, 0, -23);
    var bx = new THREE.Mesh(pg, m3Mat('pine', '#f2d24c', { rough: .45, emi: '#f0c840', ei: .08 }));
    G.add(bx);
    if (!prepped) { var sk = new THREE.Mesh(new THREE.BoxGeometry(78, 10, 60, 1, 1, 1), m3Mat('pineskin', '#8f6e2c', { rough: .95 })); sk.position.y = -33; G.add(sk); }
    G.rotation.y = .5;
  } else if (f === 'persim') {
    G.add(new THREE.Mesh(m3Sphere(46, 1.04, .84, 1), m3Mat('pers', '#ea6510', { rough: .3, emi: '#ff6a10', ei: .06 })));
    if (!prepped) { for (i = 0; i < 4; i++) { var cl = new THREE.Mesh(m3Sphere(9, 1.6, .3, 1), m3Mat('cal', '#4f6024')); var a4 = i * 1.57; cl.position.set(Math.cos(a4) * 10, 38, Math.sin(a4) * 10); cl.rotation.y = -a4; G.add(cl); } }
  } else if (f === 'blueb' || f === 'muscat') {
    var pos = [[-22, 0, 8], [0, 0, 14], [22, 0, 8], [-12, 0, -12], [12, 0, -12], [0, 22, 0]];
    pos.forEach(function (p) {
      var b = new THREE.Mesh(m3Sphere(f === 'blueb' ? 15 : 20), f === 'blueb' ? m3Mat('blueb', '#3b4684', { rough: .55 }) : m3Mat('musc', '#b9d958', { rough: .3, emi: '#c8e060', ei: .1 }));
      b.position.set(p[0] * (f === 'blueb' ? 1 : 1.3), p[1] * (f === 'blueb' ? 1 : 1.3), p[2] * (f === 'blueb' ? 1 : 1.3)); G.add(b);
    });
  }
  G.scale.setScalar(s || 1);
  G.traverse(function (o) { o.layers.set(1); });
  return G;
}

/* ---------- 단면 텍스처 (2D로 그린 속을 3D 면에 붙여요) ---------- */
function m3FaceTex(spec) {
  var key = [spec.fill, spec.sc, spec.fruit, spec.cnt, (spec.wrap || 1).toFixed(2), (spec.cutOff || 0).toFixed(2), (spec.cutAng || 0).toFixed(2)].join('|');
  if (M3.tex[key]) return M3.tex[key];
  var W = 122, H = 178, k = 3, cv = document.createElement('canvas'); cv.width = 2 * W * k; cv.height = H * k;
  var g = cv.getContext('2d'); g.scale(k, k);
  /* 바깥 떡피 단면 */
  g.fillStyle = '#f3e4d6'; g.fillRect(0, 0, 2 * W, H);
  /* mcaCut 은 (x, y=바닥) 기준이라 그대로 써요 (그림자·바깥선 없이 속만) */
  var S = MCA_SKIN.rice, w = spec.wrap == null ? 1.1 : spec.wrap, thick = w > 1.25 ? .87 : .8, is = thick, iy = H - 9;
  var fruitK = Math.max(0.35, 1 - Math.abs(spec.cutOff || 0) * 0.75 - (spec.cutAng || 0) * 0.25);
  g.save(); mcaDomePath(g, W, iy, is); g.clip();
  var fc = g.createLinearGradient(0, iy - 170 * is, 0, iy); fc.addColorStop(0, S.face); fc.addColorStop(1, S.faceEdge); g.fillStyle = fc; g.fillRect(0, 0, 2 * W, H);
  if (spec.fill && spec.fill !== 'none' && spec.sc > 0) mcaFillCut(g, W, iy, is, 1, spec.fill, spec.sc);
  if (spec.fruit && spec.fruit !== 'none' && spec.cnt > 0) mcaFruitCut(g, W, iy - 82 * is, is * fruitK * 1.18, spec.fruit, spec.cnt);
  g.restore();
  /* 살짝 부드럽게 (렌더 느낌) */
  var cv2 = document.createElement('canvas'); cv2.width = cv.width; cv2.height = cv.height;
  var g2 = cv2.getContext('2d'); g2.filter = 'blur(1.2px)'; g2.drawImage(cv, 0, 0);
  var t = new THREE.CanvasTexture(cv2); t.encoding = THREE.sRGBEncoding; t.anisotropy = 4;
  return (M3.tex[key] = t);
}
/* 단면 모양 (2D 모양 → 3D 평면) */
function m3FaceGeo(W, H) {
  var k = 'face' + W + 'x' + H; if (M3.geo[k]) return M3.geo[k];
  var sh = new THREE.Shape();
  M3_DOME.forEach(function (p, i) { if (i === 0) sh.moveTo(0, 0); sh.lineTo(p[0] * W, p[1] * H); });
  for (var i = M3_DOME.length - 1; i >= 0; i--) sh.lineTo(-M3_DOME[i][0] * W, M3_DOME[i][1] * H);
  var g = new THREE.ShapeGeometry(sh, 24), p = g.attributes.position, uv = g.attributes.uv;
  for (var j = 0; j < p.count; j++) uv.setXY(j, (p.getX(j) / W + 1) / 2, p.getY(j) / H);
  return (M3.geo[k] = g);
}


/* ---------- 유화 느낌 마무리 (붓 터치 필터 + 과일만 손그림 테두리) ---------- */
var M3_POST_VS = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
var M3_POST_FS = [
  'uniform sampler2D tA; uniform sampler2D tB; uniform vec2 px; uniform float rad; varying vec2 vUv;',
  'float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233))) * 43758.5453); }',
  /* 쿠와하라 필터: 붓으로 칠한 것처럼 색 덩어리가 생겨요 */
  'vec4 kuwa(sampler2D t, vec2 uv){',
  '  vec3 m[4]; vec3 s[4]; float a[4]; for(int k=0;k<4;k++){ m[k]=vec3(0.0); s[k]=vec3(0.0); a[k]=0.0; }',
  '  float n = 0.0;',
  '  for(int j=-3;j<=0;j++) for(int i=-3;i<=0;i++){',
  '    vec2 o = vec2(float(i), float(j)) * px * rad / 3.0;',
  '    vec4 c0 = texture2D(t, uv + o); vec4 c1 = texture2D(t, uv + vec2(-o.x, o.y)); vec4 c2 = texture2D(t, uv + vec2(o.x, -o.y)); vec4 c3 = texture2D(t, uv - o);',
  '    m[0]+=c0.rgb; s[0]+=c0.rgb*c0.rgb; a[0]+=c0.a; m[1]+=c1.rgb; s[1]+=c1.rgb*c1.rgb; a[1]+=c1.a;',
  '    m[2]+=c2.rgb; s[2]+=c2.rgb*c2.rgb; a[2]+=c2.a; m[3]+=c3.rgb; s[3]+=c3.rgb*c3.rgb; a[3]+=c3.a; n += 1.0; }',
  '  float best = 1e9; vec4 res = vec4(0.0);',
  '  for(int k=0;k<4;k++){ vec3 mu = m[k]/n; vec3 v = abs(s[k]/n - mu*mu); float sig = v.r+v.g+v.b; if(sig < best){ best = sig; res = vec4(mu, a[k]/n); } }',
  '  return res; }',
  'void main(){',
  '  vec4 A = texture2D(tA, vUv); vec4 B = texture2D(tB, vUv);',
  '  vec4 ka = kuwa(tA, vUv); vec4 kb = kuwa(tB, vUv);',
  /* 색은 붓 터치 결과, 모양(투명도)은 원래 그대로 (가장자리 덜 뭉개지게) */
  '  vec4 ca = vec4(ka.rgb / max(ka.a, 0.001), A.a); vec4 cb = vec4(kb.rgb / max(kb.a, 0.001), B.a);',
  /* 과일 테두리: 투명도 경계 */
  '  float edge = 0.0; for(int k=0;k<8;k++){ float an = float(k) * 0.785398; vec2 d = vec2(cos(an), sin(an)) * px * 2.2; edge = max(edge, texture2D(tB, vUv + d).a); }',
  '  float outline = clamp(edge - B.a * 0.9, 0.0, 1.0);',
  /* 종이 결 + 붓 얼룩 */
  '  float g = hash(floor(vUv / px / 2.0)) * 0.035 - 0.0175;',
  '  vec3 col = mix(ca.rgb, cb.rgb, cb.a) + g;',
  '  float al = max(ca.a, cb.a);',
  '  vec3 lineC = vec3(0.20, 0.14, 0.11);',
  '  al = max(al, outline);',
  '  vec3 x = col * 0.92; col = clamp((x*(2.51*x+0.03))/(x*(2.43*x+0.59)+0.14), 0.0, 1.0);',
  '  col = pow(col, vec3(1.0/2.2));',
  '  col = mix(col, vec3(0.23, 0.16, 0.12), outline);',
  '  gl_FragColor = vec4(col * al, al);',
  '}'].join('\n');
function m3Post(w, h) {
  if (M3.post && M3.post.w === w && M3.post.h === h) return M3.post;
  var opt = { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, format: THREE.RGBAFormat };
  var rtA = new THREE.WebGLRenderTarget(w, h, opt), rtB = new THREE.WebGLRenderTarget(w, h, opt);
  rtA.texture.encoding = THREE.sRGBEncoding; rtB.texture.encoding = THREE.sRGBEncoding;
  var mat = new THREE.ShaderMaterial({ uniforms: { tA: { value: rtA.texture }, tB: { value: rtB.texture }, px: { value: new THREE.Vector2(1 / w, 1 / h) }, rad: { value: Math.max(1.6, w / 600 * 2.0) } }, vertexShader: M3_POST_VS, fragmentShader: M3_POST_FS, transparent: true, premultipliedAlpha: true, depthTest: false, depthWrite: false });
  var q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat), sc = new THREE.Scene(); sc.add(q);
  M3.post = { w: w, h: h, rtA: rtA, rtB: rtB, mat: mat, scene: sc, cam: new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1) };
  return M3.post;
}
function m3Draw() {
  var r = M3.r, w = M3.cv.width, h = M3.cv.height, P = m3Post(w, h);
  r.setClearColor(0x000000, 0);
  M3.cam.layers.set(0); r.setRenderTarget(P.rtA); r.clear(); r.render(M3.scene, M3.cam);
  M3.cam.layers.set(1); r.setRenderTarget(P.rtB); r.clear(); r.render(M3.scene, M3.cam);
  M3.cam.layers.set(0);
  r.setRenderTarget(null); r.clear(); r.render(P.scene, P.cam);
}

/* ---------- 장면 만들기 ---------- */
/* st = { kind, ... } → 3D 캔버스 */
function m3Render(st, k) {
  if (!m3Init(600, 480)) return null;
  m3Size(k);
  m3Clear();
  var R = M3.root, skinM = m3Mat('skin', '#f6ece0', { rough: .9, emi: '#ffe8d6', ei: .05 });
  (st.items || []).forEach(function (it) {
    var o;
    if (it.t === 'dough') {
      var wet = Math.min(1, it.water || 0), sm = it.knead || 0;
      var col = wet < .3 ? '#eee5d6' : '#f2e6da';
      var mat = m3Mat('dough' + Math.round(wet * 4) + '_' + Math.round(sm * 5), col, { rough: .95 - sm * .25 - (it.water > 1.1 ? .2 : 0), emi: '#ffe8d6', ei: .05 + sm * .06 });
      o = new THREE.Mesh(m3Blob('dough', it.r, (1 - sm) * .09 + .01, 2, .72 - (it.squish || 0) * .08), mat);
      o.scale.x = 1 + (it.squish || 0) * .12; o.scale.z = o.scale.x;
      m3At(o, it.x, it.y, 60); o.rotation.x = M3_TILT;
    } else if (it.t === 'bowl') {
      var bp = []; for (var i = 0; i <= 12; i++) { var tt = i / 12; bp.push(new THREE.Vector2(60 + tt * 95, tt * 70)); } bp.push(new THREE.Vector2(158, 70)); bp.push(new THREE.Vector2(152, 66));
      for (i = 12; i >= 0; i--) { tt = i / 12; bp.push(new THREE.Vector2(54 + tt * 92, 4 + tt * 62)); }
      /* 하얀 유약 도자기 그릇 + 테두리에 청자색 띠 */
      var bm = M3.mats.bowlC || (M3.mats.bowlC = new THREE.MeshPhysicalMaterial({ color: 0xf7f3ea, roughness: .22, metalness: 0, clearcoat: 1, clearcoatRoughness: .08, side: THREE.DoubleSide }));
      o = new THREE.Group();
      o.add(new THREE.Mesh(new THREE.LatheGeometry(bp, 64), bm));
      var rimB = new THREE.Mesh(new THREE.TorusGeometry(156, 3.2, 12, 96), M3.mats.bowlR || (M3.mats.bowlR = new THREE.MeshPhysicalMaterial({ color: 0x7fa9a4, roughness: .25, clearcoat: 1 })));
      rimB.rotation.x = Math.PI / 2; rimB.position.y = 69; o.add(rimB);
      var band = new THREE.Mesh(new THREE.CylinderGeometry(141, 132, 7, 64, 1, true), M3.mats.bowlR); band.position.y = 52; o.add(band);
      var foot = new THREE.Mesh(new THREE.CylinderGeometry(62, 66, 10, 48), bm); foot.position.y = -2; o.add(foot);
      m3At(o, it.x, it.y + 40, -40); o.rotation.x = M3_TILT + .1;
    } else if (it.t === 'board') {
      /* 원목 도마: 나뭇결 그림 + 둥근 모서리 */
      if (!M3.mats.boardW) {
        var wc = document.createElement('canvas'); wc.width = 512; wc.height = 320; var wg = wc.getContext('2d');
        var gr0 = wg.createLinearGradient(0, 0, 512, 0); gr0.addColorStop(0, '#d8ad78'); gr0.addColorStop(.5, '#e3bb86'); gr0.addColorStop(1, '#d4a670'); wg.fillStyle = gr0; wg.fillRect(0, 0, 512, 320);
        for (var q = 0; q < 140; q++) { var yy = Math.random() * 320, am = 2 + Math.random() * 5, ph = Math.random() * 6; wg.strokeStyle = 'rgba(120,70,30,' + (.04 + Math.random() * .08) + ')'; wg.lineWidth = .6 + Math.random() * 1.4; wg.beginPath(); for (var xx = 0; xx <= 512; xx += 16) { var y2 = yy + Math.sin(xx / 120 + ph) * am; if (xx) wg.lineTo(xx, y2); else wg.moveTo(xx, y2); } wg.stroke(); }
        var wt = new THREE.CanvasTexture(wc); wt.encoding = THREE.sRGBEncoding;
        M3.mats.boardW = new THREE.MeshStandardMaterial({ map: wt, roughness: .62 });
        M3.mats.boardS = new THREE.MeshStandardMaterial({ color: 0xc0915c, roughness: .7 });
      }
      o = new THREE.Mesh(new THREE.BoxGeometry(320, 20, 200, 1, 1, 1), [M3.mats.boardS, M3.mats.boardS, M3.mats.boardW, M3.mats.boardS, M3.mats.boardS, M3.mats.boardS]);
      m3At(o, it.x, it.y + 40, -60); o.rotation.x = .55;
    } else if (it.t === 'fruit') {
      o = m3Fruit(it.f, it.prepped, it.s); m3At(o, it.x, it.y, 80);
      if (it.f !== 'straw') o.rotation.x = M3_TILT;
    } else if (it.t === 'flat') {
      /* 펼친 떡피 → 감싸며 동그래짐 (close 0~1) */
      var cl = Math.min(1, it.close || 0);
      o = new THREE.Group();
      var disc = new THREE.Mesh(m3DomeGeo('flat', 122 * it.s, 178 * it.s, Math.max(0.04, cl)), skinM);
      o.add(disc);
      /* 소 · 과일은 감쌀수록 떡 속으로 */
      var vis = Math.max(0, 1 - cl * 1.4);
      if (vis > 0 && it.fill && it.sc > 0) {
        var fm = m3Mat('fill_' + it.fill, { pat: '#5a3330', yog: '#f6efdf', blue: '#b39bd3', yuzu: '#fbe7b8', kada: '#6a4a2c' }[it.fill], { rough: it.fill === 'pat' ? .7 : .35 });
        var fb = new THREE.Mesh(m3Blob('fill', 30 + it.sc * 11, it.fill === 'pat' || it.fill === 'kada' ? .08 : .03, it.sc, .45), fm);
        fb.position.y = 10 + 8 * vis; fb.scale.setScalar(vis); o.add(fb);
        if (it.fill === 'pat') { for (i = 0; i < 12 + it.sc * 8; i++) { var bean = new THREE.Mesh(m3Sphere(5, 1.3, .8, 1), m3Mat('bean', '#7a4640', { rough: .45 })); var a = i * 2.39, d = Math.sqrt((i + .5) / (12 + it.sc * 8)) * (26 + it.sc * 10); bean.position.set(Math.cos(a) * d * vis, 10 + 15 * vis - d * .12, Math.sin(a) * d * vis); bean.scale.setScalar(vis); o.add(bean); } }
      }
      if (vis > 0 && it.fruit && it.cnt > 0) {
        for (i = 0; i < it.cnt; i++) {
          var fr = m3Fruit(it.fruit, true, (it.fruit === 'blueb' ? .5 : it.fruit === 'muscat' ? .48 : .78) * vis);
          var aa = it.cnt === 1 ? 0 : i / it.cnt * 6.283, dd = it.cnt === 1 ? 0 : (it.fruit === 'blueb' ? 16 : 22);
          fr.position.set(Math.cos(aa) * dd * 1.4, 44 * vis + (i === it.cnt - 1 ? (it.drop || 0) * 70 : 0), Math.sin(aa) * dd); o.add(fr);
        }
      }
      m3At(o, it.x, it.y, 0); o.rotation.x = M3_TILT + (1 - cl) * .55;
    } else if (it.t === 'dome') {
      var pw = Math.min(1, it.powder || 0);
      var dm = m3Mat('dome' + Math.round(pw * 4), pw > .1 ? '#f6f1ea' : '#f2e6da', { rough: .85 + pw * .12, emi: '#ffe8d6', ei: .04 });
      o = new THREE.Mesh(m3DomeGeo('dome', 122 * it.s, 178 * it.s), dm);
      if (it.half) { o = new THREE.Mesh(m3Smooth(new THREE.LatheGeometry(M3_DOME.map(function (p) { return new THREE.Vector2(p[0] * 122 * it.s, p[1] * 178 * it.s); }), 40, Math.PI / 2, Math.PI)), dm); }
      m3At(o, it.x, it.y, it.z || 0); o.rotation.x = M3_TILT * .35; o.rotation.y = it.ry != null ? it.ry : Math.PI;
      if (it.squish) o.scale.set(1 + it.squish * .03, 1 - it.squish * .03, 1 + it.squish * .03);
    } else if (it.t === 'cut') {
      /* 앞쪽 반쪽: 둥근 등 + 평평한 단면 */
      o = new THREE.Group();
      var back = new THREE.Mesh(m3Smooth(new THREE.LatheGeometry(M3_DOME.map(function (p) { return new THREE.Vector2(p[0] * 122 * it.s, p[1] * 178 * it.s); }), 40, Math.PI / 2, Math.PI)), m3Mat('dome0', '#f2e6da', { rough: .85, emi: '#ffe8d6', ei: .04 }));
      o.add(back);
      var face = new THREE.Mesh(m3FaceGeo(122 * it.s, 178 * it.s), new THREE.MeshStandardMaterial({ map: m3FaceTex(it.spec), roughness: .7, metalness: 0 }));
      face.position.z = .5; o.add(face);
      m3At(o, it.x, it.y, 100); o.rotation.x = M3_TILT * .2; o.rotation.y = -.18 + (it.ry || 0);
    }
    if (o) R.add(o);
  });
  if (M3_PAINT) m3Draw(); else { M3.cam.layers.enableAll(); M3.r.setRenderTarget(null); M3.r.render(M3.scene, M3.cam); }
  return M3.cv;
}
/* 메뉴판 · 주문 카드용 작은 단면 그림 (한 번 그려서 저장) */
var M3_MINI = {};
function m3Mini(m, w, h) {
  var key = m.id + w + 'x' + h; if (M3_MINI[key]) return M3_MINI[key];
  if (!m3Init(600, 480)) return null;
  var spec = { fill: m.fill, sc: m.sc, fruit: m.fruit, cnt: m.cnt, wrap: 1.1, cutOff: 0, cutAng: 0 };
  var cv = m3Render({ items: [{ t: 'dome', x: 330, y: 400, s: 1, half: true, ry: Math.PI + .4, z: -60 }, { t: 'cut', x: 290, y: 410, s: 1, spec: spec }] }, 1);
  var out = document.createElement('canvas'); out.width = w * 2; out.height = h * 2;
  out.getContext('2d').drawImage(cv, 135, 192, 300, 268, 0, 0, w * 2, h * 2);
  return (M3_MINI[key] = out);
}
