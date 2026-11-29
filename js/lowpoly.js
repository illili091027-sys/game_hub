/* 🔺 로우폴리 테마
   - 화면 뒤에 삼각형으로 이뤄진 풍경(하늘 · 먼 산 · 언덕 · 풀밭)을 그려요. 창 크기가 바뀌면 다시 그려요.
   - 같은 씨앗(seed)을 써서 들어올 때마다 같은 풍경이 나와요.
   - 게임 카드마다 이름으로 색을 정해서(--lp-h) 보석 모양 아이콘 색이 카드마다 달라요.
   색과 모양은 css/lowpoly.css 에서 바꿔요. 이 파일을 빼면 예전 화면으로 돌아가요. */
(function () {
  var LP = { url: null, t: null, w: 0, h: 0 };

  function rng(seed) { return function () { seed |= 0; seed = seed + 0x6D2B79F5 | 0; var t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function mix(a, b, k) { return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]; }
  function hex(h) { return [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]; }
  function css(c, l) { return 'rgb(' + Math.round(Math.min(255, c[0] * l)) + ',' + Math.round(Math.min(255, c[1] * l)) + ',' + Math.round(Math.min(255, c[2] * l)) + ')'; }

  /* 풍경 층: 위에서부터 하늘 → 먼 산 → 가까운 산 → 언덕 → 풀밭 */
  var C = {
    skyTop: hex('#cfe5ea'), skyLow: hex('#f3eedf'),
    far: hex('#a9c6c0'), farLow: hex('#c4d8cf'),
    mid: hex('#8fb5a2'), midLow: hex('#b3cfb6'),
    hill: hex('#a8c98f'), hillLow: hex('#c7dba3'),
    field: hex('#c5d99c'), fieldLow: hex('#e2e6bd')
  };

  function draw() {
    var W = Math.min(window.innerWidth || 1280, 2200), H = Math.min(window.innerHeight || 800, 1400);
    if (W === LP.w && H === LP.h && LP.url) return;
    LP.w = W; LP.h = H;
    var cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    var x = cv.getContext('2d'), R = rng(20261129);
    var cell = W < 600 ? 46 : 64, cols = Math.ceil(W / cell) + 2, rows = Math.ceil(H / cell) + 2, P = [], i, j;
    for (j = 0; j < rows; j++) { P[j] = []; for (i = 0; i < cols; i++) {
      var px = (i - 0.5) * cell + (R() - 0.5) * cell * 0.75, py = (j - 0.5) * cell + (R() - 0.5) * cell * 0.75;
      P[j][i] = [px, py, R()];   /* 세 번째 값 = 높이(빛 계산용) */
    } }
    /* 능선: 산과 언덕의 윤곽 (사인파 몇 개를 겹쳐 자연스럽게) */
    function ridge(px, base, amp, f) { return H * base + Math.sin(px / W * 6.28 * f + 1.3) * H * amp + Math.sin(px / W * 6.28 * f * 2.7 + 0.4) * H * amp * 0.45; }
    function colorAt(cx, cy) {
      var rFar = ridge(cx, 0.42, 0.05, 1.1), rMid = ridge(cx, 0.56, 0.06, 0.8), rHill = ridge(cx, 0.72, 0.04, 1.6), rField = ridge(cx, 0.84, 0.02, 2.3);
      if (cy < rFar) return mix(C.skyTop, C.skyLow, Math.max(0, Math.min(1, cy / rFar)));
      if (cy < rMid) return mix(C.far, C.farLow, (cy - rFar) / Math.max(1, rMid - rFar) * 0.8);
      if (cy < rHill) return mix(C.mid, C.midLow, (cy - rMid) / Math.max(1, rHill - rMid) * 0.8);
      if (cy < rField) return mix(C.hill, C.hillLow, (cy - rHill) / Math.max(1, rField - rHill));
      return mix(C.field, C.fieldLow, Math.min(1, (cy - rField) / Math.max(1, H - rField)));
    }
    /* 빛: 왼쪽 위에서 비춰요. 삼각형마다 기울기로 밝기를 조금씩 다르게 → 각진 면 느낌 */
    var L = [-0.45, -0.6, 0.66], ln = Math.hypot(L[0], L[1], L[2]); L = [L[0] / ln, L[1] / ln, L[2] / ln];
    function tri(a, b, c) {
      var cx = (a[0] + b[0] + c[0]) / 3, cy = (a[1] + b[1] + c[1]) / 3, z = 26;
      var ux = b[0] - a[0], uy = b[1] - a[1], uz = (b[2] - a[2]) * z, vx = c[0] - a[0], vy = c[1] - a[1], vz = (c[2] - a[2]) * z;
      var nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, nl = Math.hypot(nx, ny, nz) || 1;
      if (nz < 0) { nx = -nx; ny = -ny; nz = -nz; }
      var d = (nx * L[0] + ny * L[1] + nz * L[2]) / nl;
      var sky = cy < ridge(cx, 0.42, 0.05, 1.1);
      var shade = sky ? 0.985 + d * 0.035 : 0.9 + d * 0.13;
      x.fillStyle = x.strokeStyle = css(colorAt(cx, cy), shade);
      x.beginPath(); x.moveTo(a[0], a[1]); x.lineTo(b[0], b[1]); x.lineTo(c[0], c[1]); x.closePath(); x.fill(); x.lineWidth = 0.8; x.stroke();
    }
    for (j = 0; j < rows - 1; j++) for (i = 0; i < cols - 1; i++) {
      var p00 = P[j][i], p10 = P[j][i + 1], p01 = P[j + 1][i], p11 = P[j + 1][i + 1];
      if ((i + j) % 2) { tri(p00, p10, p11); tri(p00, p11, p01); } else { tri(p00, p10, p01); tri(p10, p11, p01); }
    }
    /* 해: 각진 다각형 */
    var sx = W * 0.8, sy = H * 0.16, sr = Math.min(W, H) * 0.06;
    x.fillStyle = 'rgba(255,244,214,.9)'; x.beginPath();
    for (i = 0; i < 9; i++) { var an = i / 9 * 6.283 + 0.3; x[i ? 'lineTo' : 'moveTo'](sx + Math.cos(an) * sr, sy + Math.sin(an) * sr); }
    x.closePath(); x.fill();
    /* 글씨가 잘 읽히게 살짝 하얗게 */
    x.fillStyle = 'rgba(255,255,255,.18)'; x.fillRect(0, 0, W, H);
    cv.toBlob(function (bl) {
      if (!bl) return;
      if (LP.url) URL.revokeObjectURL(LP.url);
      LP.url = URL.createObjectURL(bl);
      document.documentElement.style.setProperty('--lp-bg', 'url(' + LP.url + ')');
    }, 'image/png');
  }

  /* 카드마다 색 (이름 → 색상환 위치). 자연스러운 색만 쓰게 범위를 골라요 */
  var HUES = [148, 162, 178, 196, 206, 30, 40, 88, 108, 20];   /* 숲 · 청록 · 하늘 · 모래 · 이끼 · 흙 */
  function hueOf(s) { var h = 0; for (var k = 0; k < s.length; k++) h = (h * 31 + s.charCodeAt(k)) | 0; return HUES[Math.abs(h) % HUES.length]; }
  function tint(root) {
    (root || document).querySelectorAll('.game-card, .mode-btn, .diff-btn').forEach(function (el) {
      if (el.style.getPropertyValue('--lp-h')) return;
      el.style.setProperty('--lp-h', hueOf(el.id || el.textContent || ''));
    });
  }

  function init() {
    if (!document.getElementById('lp-bg')) { var d = document.createElement('div'); d.id = 'lp-bg'; d.setAttribute('aria-hidden', 'true'); document.body.insertBefore(d, document.body.firstChild); }
    draw(); tint();
    window.addEventListener('resize', function () { clearTimeout(LP.t); LP.t = setTimeout(draw, 250); });
    /* 나중에 생기는 카드(난이도 버튼 등)도 색칠 */
    try { new MutationObserver(function () { clearTimeout(LP.mt); LP.mt = setTimeout(tint, 60); }).observe(document.body, { childList: true, subtree: true }); } catch (e) {}
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
