/* ---------------- 🎲 3D 테이블 공용 도구 (three.js) ----------------
   할리갈리처럼 실제 물건 같은 재질(나무 · 종이 · 유리 · 금속)과 부드러운 그림자로 보드게임을 그려요.
   T3.make(감쌀 요소) → { R, S, cam, cv, fit(점들), pick(e, 물체들), loop(콜백) }
   WebGL이 안 되면 null을 돌려주고, 게임은 예전 2D 화면을 그대로 써요. */
var T3 = (function () {
  function ok() {
    if (typeof THREE === 'undefined') return false;
    if (ok.v != null) return ok.v;
    try { var c = document.createElement('canvas'); ok.v = !!(c.getContext('webgl2') || c.getContext('webgl')); } catch (e) { ok.v = false; }
    return ok.v;
  }
  function canvas(w, h) { var c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
  function rr(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
  function tex(c, rep) {
    var t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.anisotropy = 8;
    if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep, rep); }
    return t;
  }
  /* 나뭇결 (진한 원목) */
  function woodCanvas(c0, c1, c2, size) {
    size = size || 1024;
    var c = canvas(size, size), g = c.getContext('2d');
    var grd = g.createLinearGradient(0, 0, size, 0); grd.addColorStop(0, c0); grd.addColorStop(.5, c1); grd.addColorStop(1, c2);
    g.fillStyle = grd; g.fillRect(0, 0, size, size);
    for (var i = 0; i < size / 2; i++) {
      var y = Math.random() * size, a = Math.random() * .08 + .02, amp = 2 + Math.random() * 6, ph = Math.random() * 6;
      g.strokeStyle = 'rgba(60,30,8,' + a + ')'; g.lineWidth = .6 + Math.random() * 1.6;
      g.beginPath(); for (var x = 0; x <= size; x += 16) { var yy = y + Math.sin(x / 140 + ph) * amp + Math.sin(x / 37 + ph * 2) * amp * .3; if (x) g.lineTo(x, yy); else g.moveTo(x, yy); } g.stroke();
    }
    return c;
  }
  function wood(rep) { return tex(woodCanvas('#7a4a26', '#8f5a30', '#744522'), rep || 1); }
  function lightWood(rep) { return tex(woodCanvas('#d9a866', '#e7bb7a', '#d29d58'), rep || 1); }
  function felt(col0, col1) {
    var c = canvas(512, 512), g = c.getContext('2d');
    var grd = g.createRadialGradient(256, 256, 30, 256, 256, 256); grd.addColorStop(0, col0 || '#2f8a5a'); grd.addColorStop(1, col1 || '#1f6b43');
    g.fillStyle = grd; g.fillRect(0, 0, 512, 512);
    var id = g.getImageData(0, 0, 512, 512), d = id.data;
    for (var i = 0; i < d.length; i += 4) { var n = (Math.random() - .5) * 18; d[i] += n; d[i + 1] += n; d[i + 2] += n; }
    g.putImageData(id, 0, 0);
    return tex(c);
  }
  /* 장면 + 조명 + 반사 환경 + 나무 테이블 */
  function make(wrap, opt) {
    opt = opt || {};
    if (!wrap || !ok()) return null;
    var cv = document.createElement('canvas'); cv.className = 't3-canvas';
    wrap.appendChild(cv);
    var R;
    try { R = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: true }); } catch (e) { ok.v = false; cv.remove(); return null; }
    R.outputEncoding = THREE.sRGBEncoding; R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = opt.exposure || 1.05;
    R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap;
    R.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    var S = new THREE.Scene(), cam = new THREE.PerspectiveCamera(opt.fov || 34, 1, 0.1, 200);
    S.add(new THREE.HemisphereLight(0xfff4e6, 0x6b4a2b, 0.75));
    var key = new THREE.DirectionalLight(0xfff1dc, 1.25), sz = opt.shadow || 10;
    key.position.set(-sz * 0.45, sz * 1.3, sz * 0.7); key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048); key.shadow.camera.left = -sz; key.shadow.camera.right = sz; key.shadow.camera.top = sz; key.shadow.camera.bottom = -sz;
    key.shadow.camera.far = sz * 5; key.shadow.bias = -0.0004; key.shadow.radius = 4;
    S.add(key);
    var fill = new THREE.PointLight(0xffe0b8, 0.35, sz * 4); fill.position.set(sz * 0.6, sz * 0.7, -sz * 0.4); S.add(fill);
    var pm = new THREE.PMREMGenerator(R), envS = new THREE.Scene();
    envS.add(new THREE.Mesh(new THREE.SphereGeometry(10, 16, 8), new THREE.MeshBasicMaterial({ color: 0x9aa4ad, side: THREE.BackSide })));
    var fl = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), new THREE.MeshBasicMaterial({ color: 0x3a2a1a })); fl.rotation.x = -Math.PI / 2; fl.position.y = -3; envS.add(fl);
    var lp = new THREE.Mesh(new THREE.PlaneGeometry(8, 3), new THREE.MeshBasicMaterial({ color: 0xffffff })); lp.position.set(0, 7, 2); lp.lookAt(0, 0, 0); envS.add(lp);
    var lp2 = lp.clone(); lp2.position.set(-6, 3, -4); lp2.lookAt(0, 0, 0); envS.add(lp2);
    S.environment = pm.fromScene(envS, 0.04).texture;
    if (opt.table !== false) {
      var tw = opt.tableW || 20, td = opt.tableD || 14;
      var top = new THREE.Mesh(new THREE.BoxGeometry(tw, 0.5, td), [0, 0, 0, 0, 0, 0].map(function (_, i) { return new THREE.MeshStandardMaterial(i === 2 ? { map: wood(1.2), roughness: 0.55 } : { color: 0x5e381c, roughness: 0.6 }); }));
      top.position.y = -0.25; top.receiveShadow = true; S.add(top);
      if (opt.felt) {
        var f = new THREE.Mesh(new THREE.PlaneGeometry(tw - 1.4, td - 1.4), new THREE.MeshStandardMaterial({ map: felt(opt.felt[0], opt.felt[1]), roughness: 0.95 }));
        f.rotation.x = -Math.PI / 2; f.position.y = 0.003; f.receiveShadow = true; S.add(f);
      }
    }
    var W = { R: R, S: S, cam: cam, cv: cv, wrap: wrap, ray: new THREE.Raycaster(), fitPts: null, tilt: opt.tilt || 0.95, look: opt.look || new THREE.Vector3(0, 0, 0), raf: null, onFrame: null, w: 0, h: 0 };
    /* 화면 크기에 맞춰 카메라를 뒤로 물려서, 넘겨준 점들이 전부 보이게 */
    W.fit = function (pts, tilt, look) { if (pts) W.fitPts = pts; if (tilt != null) W.tilt = tilt; if (look) W.look = look; W.w = 0; };
    W.resize = function () {
      var w = wrap.clientWidth, h = wrap.clientHeight;
      if (!w || !h || (W.w === w && W.h === h)) return;
      W.w = w; W.h = h; R.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix();
      if (!W.fitPts) return;
      var v = new THREE.Vector3(), t = typeof W.tilt === 'function' ? W.tilt(w / h) : W.tilt;
      for (var dist = 4; dist < 80; dist += 0.2) {
        cam.position.set(W.look.x, W.look.y + dist * Math.sin(t), W.look.z + dist * Math.cos(t)); cam.lookAt(W.look); cam.updateMatrixWorld();
        if (W.fitPts.every(function (p) { v.copy(p).project(cam); return Math.abs(v.x) < 0.98 && Math.abs(v.y) < 0.97; })) break;
      }
    };
    W.pick = function (e, objs) {
      var r = cv.getBoundingClientRect();
      W.ray.setFromCamera(new THREE.Vector2((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1), cam);
      return W.ray.intersectObjects(objs, true);
    };
    /* 그 화면이 보일 때만 그려요 */
    W.loop = function (viewId, fn) {
      W.onFrame = fn;
      if (W.raf) return;
      var tick = function (now) {
        var v = document.getElementById(viewId);
        if (!v || !v.classList.contains('active') || !wrap.isConnected) { W.raf = null; return; }
        W.raf = requestAnimationFrame(tick);
        W.resize();
        if (W.onFrame) W.onFrame(now);
        R.render(S, cam);
      };
      W.raf = requestAnimationFrame(tick);
    };
    return W;
  }
  /* 화면을 보는 이름표 */
  function label(text, opt) {
    opt = opt || {};
    var c = canvas(512, 128), g = c.getContext('2d');
    g.font = 'bold 46px "LeeSeoyun","Noto Sans KR",sans-serif';
    var w = Math.min(500, g.measureText(text).width + 70), x0 = (512 - w) / 2;
    g.shadowColor = 'rgba(0,0,0,.25)'; g.shadowBlur = 10; g.shadowOffsetY = 3;
    g.fillStyle = opt.bg || '#ffffff'; rr(g, x0, 18, w, 92, 46); g.fill(); g.shadowColor = 'transparent';
    g.fillStyle = opt.fg || '#263238'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 256, 66);
    var sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex(c), transparent: true, depthWrite: false, depthTest: false }));
    sp.scale.set(opt.s || 3, (opt.s || 3) / 4, 1); sp.renderOrder = 5;
    return sp;
  }
  return { ok: ok, make: make, canvas: canvas, rr: rr, tex: tex, wood: wood, lightWood: lightWood, woodCanvas: woodCanvas, felt: felt, label: label };
})();
