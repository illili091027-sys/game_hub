/* 🍡 찹쌀떡 공방 — 그림 (전부 캔버스로 직접 그려요)
   반죽 · 통과일/손질한 과일 · 감싼 떡 · 가루 · 반으로 자른 단면 */

/* ---------- 질감용 노이즈 (한 번 만들어서 계속 써요) ---------- */
var MCA_NOISE = null;
function mcaNoise(g) {
  if (!MCA_NOISE) {
    var c = document.createElement('canvas'); c.width = c.height = 160;
    var x = c.getContext('2d'), id = x.createImageData(160, 160), d = id.data;
    for (var i = 0; i < d.length; i += 4) { var v = Math.random(); d[i] = d[i + 1] = d[i + 2] = v > .5 ? 255 : 0; d[i + 3] = Math.random() < .35 ? Math.floor(Math.random() * 60) : 0; }
    x.putImageData(id, 0, 0); MCA_NOISE = c;
  }
  return g.createPattern(MCA_NOISE, 'repeat');
}
var MCA_TEX = 0.12;   /* 질감 세기: 손님 인형처럼 매끈한 점토 느낌 */
function mcaLight(h, k) { var r, g, b; if (h.charAt(0) === 'r') { var m = h.match(/\d+/g); r = +m[0]; g = +m[1]; b = +m[2]; } else { var n = parseInt(h.slice(1), 16); r = n >> 16; g = n >> 8 & 255; b = n & 255; } function f(v) { return Math.max(0, Math.min(255, Math.round(k >= 0 ? v + (255 - v) * k : v * (1 + k)))); } return 'rgb(' + f(r) + ',' + f(g) + ',' + f(b) + ')'; }
function mcaRR(g, x, y, w, h, r) { g.beginPath(); if (g.roundRect) g.roundRect(x, y, w, h, r); else g.rect(x, y, w, h); }
function mcaSeed(n) { var s = n * 9301 + 49297; return function () { s = (s * 9301 + 49297) % 233280; return s / 233280; }; }

var MCA_SKIN = {
  rice: { base: '#f9f0e6', shade: '#e3cfbf', deep: '#c9ad98', face: '#fffaf1', faceEdge: '#f1e3d4', flour: '#f4ecdf', dust: '#fffdf8' },
  ssuk: { base: '#8ea867', shade: '#68813f', deep: '#526a2f', face: '#9fb878', faceEdge: '#86a05e', flour: '#a9b98b', dust: '#e4ecd6' }
};

/* ---------- 바닥 그림자 ---------- */
function mcaShadow(g, x, y, w, h, a) {
  var gr = g.createRadialGradient(x, y, 1, x, y, w);
  gr.addColorStop(0, 'rgba(80,50,30,' + (a || .32) + ')'); gr.addColorStop(1, 'rgba(80,50,30,0)');
  g.save(); g.translate(x, y); g.scale(1, h / w); g.translate(-x, -y); g.fillStyle = gr; g.beginPath(); g.arc(x, y, w, 0, 7); g.fill(); g.restore();
}

/* ---------- 반죽 (가루 → 물 → 조물조물) ----------
   water: 0~1.4 (1 = 딱 좋음), smooth: 0~1 (주무른 정도) */
function mcaDough(g, x, y, r, skin, water, smooth, t, squish) {
  var S = MCA_SKIN[skin], rnd = mcaSeed(7);
  var wet = Math.min(1, water), soggy = Math.max(0, water - 1.1);
  var rough = (1 - smooth) * (0.07 - wet * 0.02) + 0.01;
  squish = squish || 0;
  mcaShadow(g, x, y + r * .55, r * 1.25, r * .35, .3);
  g.save(); g.translate(x, y); g.scale(1 + squish * .18, 1 - squish * .14);
  g.beginPath();
  for (var i = 0; i <= 64; i++) {
    var a = i / 64 * 6.283;
    var n = Math.sin(a * 7 + 1.3) * .5 + Math.sin(a * 13 + 4) * .3 + Math.sin(a * 23 + 2) * .2;
    var rr = r * (1 + n * rough + Math.sin(a * 2 + t * 0.002) * 0.01);
    g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr * (0.72 + smooth * 0.08) - (Math.sin(a) < 0 ? r * .05 * smooth : 0));
  }
  g.closePath();
  var base = wet < 0.3 ? S.flour : S.base;
  var gr = g.createRadialGradient(-r * .35, -r * .45, r * .1, 0, 0, r * 1.1);
  gr.addColorStop(0, mcaLight(base, .55)); gr.addColorStop(.55, base); gr.addColorStop(1, S.shade);
  g.fillStyle = gr; g.fill();
  g.save(); g.clip();
  /* 마른 가루 덩어리 / 주무를수록 매끈 */
  g.globalAlpha = ((1 - smooth) * .9 + .1) * MCA_TEX; g.fillStyle = mcaNoise(g); g.fillRect(-r * 1.3, -r, r * 2.6, r * 2);
  g.globalAlpha = 1;
  if (smooth < .9) {
    for (i = 0; i < 70 * (1 - smooth); i++) { var px = (rnd() - .5) * r * 1.7, py = (rnd() - .5) * r * 1.2, cr = (2 + rnd() * 5) * (r / 100);
      g.fillStyle = 'rgba(255,255,255,' + (0.35 * (1 - smooth)) + ')'; g.beginPath(); g.arc(px, py, cr, 0, 7); g.fill();
      g.fillStyle = 'rgba(120,90,70,' + (0.12 * (1 - smooth)) + ')'; g.beginPath(); g.arc(px + cr * .4, py + cr * .5, cr * .8, 0, 7); g.fill(); }
  }
  /* 촉촉한 광택 */
  var gl = g.createRadialGradient(-r * .35, -r * .45, 1, -r * .3, -r * .4, r * .55);
  gl.addColorStop(0, 'rgba(255,255,255,' + (0.15 + smooth * 0.5 + soggy * .5) + ')'); gl.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gl; g.fillRect(-r, -r, r * 2, r * 2);
  /* 아래쪽 그늘 */
  var ao = g.createLinearGradient(0, r * .1, 0, r * .8); ao.addColorStop(0, 'rgba(0,0,0,0)'); ao.addColorStop(1, 'rgba(60,40,30,.18)');
  g.fillStyle = ao; g.fillRect(-r * 1.2, -r, r * 2.4, r * 2);
  /* 물이 너무 많으면 질척 */
  if (soggy > 0) { g.fillStyle = 'rgba(180,200,230,' + Math.min(.35, soggy) + ')'; g.beginPath(); g.ellipse(r * .2, r * .3, r * .5, r * .18, 0, 0, 7); g.fill(); }
  g.restore();
  g.restore();
}

/* ---------- 펼친 떡피 (위에서 본 모습, 감싸는 정도 close 0~1.3) ---------- */
function mcaFlat(g, x, y, r, skin, close, t) {
  var S = MCA_SKIN[skin], k = Math.min(1, close);
  var R = r * (1 - k * 0.42);
  mcaShadow(g, x, y + R * .25, R * 1.2, R * .5, .25);
  g.save(); g.translate(x, y);
  g.beginPath();
  for (var i = 0; i <= 48; i++) {
    var a = i / 48 * 6.283, w = 1 + Math.sin(a * 5 + 1) * 0.03 + Math.sin(a * 3) * 0.025;
    /* 감쌀수록 가장자리가 안쪽으로 주름지며 모여요 */
    var pinch = k * (0.06 * Math.sin(a * 9 + t * 0.004));
    g.lineTo(Math.cos(a) * R * (w + pinch), Math.sin(a) * R * (w + pinch) * (0.62 + k * 0.25));
  }
  g.closePath();
  var gr = g.createRadialGradient(-R * .3, -R * .35, 4, 0, 0, R * 1.1);
  gr.addColorStop(0, mcaLight(S.base, .5)); gr.addColorStop(.6, S.base); gr.addColorStop(1, S.shade);
  g.fillStyle = gr; g.fill();
  g.save(); g.clip(); g.globalAlpha = (.35) * MCA_TEX; g.fillStyle = mcaNoise(g); g.fillRect(-R * 1.2, -R, R * 2.4, R * 2); g.globalAlpha = 1;
  /* 가장자리 주름 */
  if (k > 0.05) { g.strokeStyle = 'rgba(0,0,0,' + (0.08 * k) + ')'; g.lineWidth = 2; for (i = 0; i < 9; i++) { var a2 = i / 9 * 6.283 + .3; g.beginPath(); g.moveTo(Math.cos(a2) * R * .95, Math.sin(a2) * R * .95 * (0.62 + k * .25)); g.lineTo(Math.cos(a2) * R * (0.95 - .35 * k), Math.sin(a2) * R * (0.95 - .35 * k) * (0.62 + k * .25)); g.stroke(); } }
  g.restore();
  g.restore();
}

/* ---------- 감싼 떡 (옆에서) ---------- */
function mcaDomePath(g, x, y, s) {
  var w = 122 * s, h = 178 * s;
  g.beginPath();
  g.moveTo(x - w * .62, y);
  g.bezierCurveTo(x - w * .98, y - h * .05, x - w * .95, y - h * .55, x - w * .55, y - h * .82);
  g.bezierCurveTo(x - w * .3, y - h * 1.0, x + w * .3, y - h * 1.0, x + w * .55, y - h * .82);
  g.bezierCurveTo(x + w * .95, y - h * .55, x + w * .98, y - h * .05, x + w * .62, y);
  g.quadraticCurveTo(x, y + h * .07, x - w * .62, y);
  g.closePath();
}
/* c = { skin, wrap(0~1.3 감싼 정도), powder(0~1), fruit, fill } */
function mcaWhole(g, x, y, s, c, opt) {
  opt = opt || {};
  var S = MCA_SKIN[c.skin || 'rice'];
  if (!opt.noShadow) mcaShadow(g, x, y + 2 * s, 95 * s, 16 * s, .38);
  mcaDomePath(g, x, y, s);
  var gr = g.createRadialGradient(x - 38 * s, y - 128 * s, 6 * s, x + 5 * s, y - 70 * s, 140 * s);
  gr.addColorStop(0, mcaLight(S.base, .6)); gr.addColorStop(.45, S.base); gr.addColorStop(.85, S.shade); gr.addColorStop(1, S.deep);
  g.fillStyle = gr; g.fill();
  g.save(); mcaDomePath(g, x, y, s); g.clip();
  /* 떡 질감 */
  g.globalAlpha = (.45) * MCA_TEX; g.fillStyle = mcaNoise(g); g.fillRect(x - 100 * s, y - 190 * s, 200 * s, 200 * s); g.globalAlpha = 1;
  /* 오른쪽 가장자리 반사광 */
  var rim = g.createLinearGradient(x + 40 * s, 0, x + 80 * s, 0); rim.addColorStop(0, 'rgba(255,255,255,0)'); rim.addColorStop(1, 'rgba(255,248,240,.35)');
  g.fillStyle = rim; g.fillRect(x, y - 190 * s, 100 * s, 200 * s);
  /* 바닥 쪽 그늘 */
  var ao = g.createLinearGradient(0, y - 40 * s, 0, y + 6 * s); ao.addColorStop(0, 'rgba(0,0,0,0)'); ao.addColorStop(1, 'rgba(70,45,35,.28)');
  g.fillStyle = ao; g.fillRect(x - 100 * s, y - 60 * s, 200 * s, 70 * s);
  /* 반짝 */
  var hl = g.createRadialGradient(x - 32 * s, y - 128 * s, 1, x - 32 * s, y - 128 * s, 34 * s);
  hl.addColorStop(0, 'rgba(255,255,255,.75)'); hl.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = hl; g.beginPath(); g.ellipse(x - 32 * s, y - 128 * s, 34 * s, 22 * s, -.5, 0, 7); g.fill();
  /* 덜 감쌌으면 위에 틈 */
  var w = c.wrap == null ? 1 : c.wrap;
  if (!opt.back && w < 0.95) {
    var gap = (1 - w) * 70 * s;
    g.fillStyle = 'rgba(60,30,25,.35)'; g.beginPath(); g.ellipse(x, y - 170 * s, gap * 1.05, gap * .5, 0, 0, 7); g.fill();
    g.fillStyle = c.fruit && c.fruit !== 'none' ? '#d8453c' : '#4b2a27'; g.beginPath(); g.ellipse(x, y - 169 * s, gap * .8, gap * .36, 0, 0, 7); g.fill();
  }
  /* 너무 주물러서 얇아지면 속이 비쳐요 */
  if (!opt.back && w > 1.25 && c.fruit && c.fruit !== 'none') {
    g.globalAlpha = Math.min(.35, (w - 1.25) * 1.2); g.fillStyle = mcaFruitColor(c.fruit); g.beginPath(); g.ellipse(x, y - 95 * s, 48 * s, 40 * s, 0, 0, 7); g.fill(); g.globalAlpha = 1;
  }
  /* 가루 */
  if (c.powder) mcaPowder(g, x, y, s, c.powder, opt.powderMap, S);
  g.restore();
  g.save(); mcaDomePath(g, x, y, s); g.strokeStyle = 'rgba(80,50,40,.12)'; g.lineWidth = 1.2; g.stroke(); g.restore();
}
function mcaFruitColor(f) { return { straw: '#e03a3a', blueb: '#38407a', muscat: '#b7d34a', mandarin: '#f29a1e', kiwi: '#d8d03a', pine: '#f0d34a', persim: '#ef7514' }[f] || '#c66'; }
/* 가루: powderMap(가루 뿌린 자리 목록)이 있으면 그 자리에만 */
function mcaPowder(g, x, y, s, amt, map, S) {
  var rnd = mcaSeed(3);
  g.fillStyle = S.dust;
  if (map && map.length) {
    for (var i = 0; i < map.length; i++) { var p = map[i]; g.globalAlpha = Math.min(.9, p[2]); g.beginPath(); g.arc(p[0], p[1], p[3], 0, 7); g.fill(); }
    g.globalAlpha = 1;
    return;
  }
  var n = Math.round(40 * amt);
  g.globalAlpha = .35;
  for (i = 0; i < n; i++) { g.beginPath(); g.arc(x + (rnd() - .5) * 190 * s, y - rnd() * 180 * s, (0.6 + rnd() * 1.6) * s, 0, 7); g.fill(); }
  var veil = g.createLinearGradient(0, y - 180 * s, 0, y); veil.addColorStop(0, 'rgba(255,255,255,' + (0.22 * amt) + ')'); veil.addColorStop(1, 'rgba(255,255,255,' + (0.05 * amt) + ')');
  g.globalAlpha = 1; g.fillStyle = veil; g.fillRect(x - 100 * s, y - 190 * s, 200 * s, 200 * s);
}

/* ---------- 반으로 자른 단면 ----------
   c = { skin, fill, sc, fruit, cnt, wrap, cutOff, cutAng, powder } */
function mcaCut(g, x, y, s, c, prog) {
  var S = MCA_SKIN[c.skin || 'rice'];
  var off = c.cutOff || 0, ang = c.cutAng || 0;
  var fruitK = Math.max(0.35, 1 - Math.abs(off) * 0.75 - ang * 0.25);
  var w = c.wrap == null ? 1 : c.wrap;
  g.save();
  g.translate(x, y); g.rotate(ang * 0.1 * (off >= 0 ? 1 : -1)); g.translate(-x, -y);
  mcaShadow(g, x, y + 2 * s, 95 * s, 16 * s, .38);
  /* 바깥 껍질 */
  mcaDomePath(g, x, y, s);
  var gr = g.createLinearGradient(x - 90 * s, 0, x + 90 * s, 0);
  gr.addColorStop(0, S.shade); gr.addColorStop(.18, S.base); gr.addColorStop(.75, S.base); gr.addColorStop(1, S.shade);
  g.fillStyle = gr; g.fill();
  if (c.powder) { g.save(); mcaDomePath(g, x, y, s); g.clip(); g.fillStyle = 'rgba(255,255,255,' + (0.25 * c.powder) + ')'; g.fill(); g.restore(); }
  /* 떡피 두께: 많이 주무르면 얇고, 덜 감싸면 위가 얇아요 */
  var thick = w > 1.25 ? 0.87 : 0.8;
  var iy = y - 9 * s, is = s * thick;
  g.save(); mcaDomePath(g, x, iy, is); g.clip();
  g.filter = 'blur(' + Math.max(.4, .9 * s) + 'px)';
  /* 잘린 떡 면 */
  var fc = g.createLinearGradient(0, iy - 170 * is, 0, iy); fc.addColorStop(0, S.face); fc.addColorStop(1, S.faceEdge);
  g.fillStyle = fc; g.fillRect(x - 130 * s, y - 210 * s, 260 * s, 230 * s);
  g.globalAlpha = (.18) * MCA_TEX; g.fillStyle = mcaNoise(g); g.fillRect(x - 130 * s, y - 210 * s, 260 * s, 230 * s); g.globalAlpha = 1;
  /* 소 */
  var fill = c.fill;
  if (fill && fill !== 'none' && c.sc > 0) mcaFillCut(g, x, iy, is, s, fill, c.sc);
  /* 과일 */
  if (c.fruit && c.fruit !== 'none' && c.cnt > 0) mcaFruitCut(g, x, iy - 82 * is, is * fruitK * 1.18, c.fruit, c.cnt);
  g.filter = 'none';
  /* 3D 렌더 같은 부드러운 빛 */
  var soft = g.createRadialGradient(x - 40 * s, iy - 150 * is, 10 * s, x, iy - 70 * is, 150 * s); soft.addColorStop(0, 'rgba(255,255,255,.22)'); soft.addColorStop(.6, 'rgba(255,255,255,0)'); soft.addColorStop(1, 'rgba(60,40,30,.16)'); g.fillStyle = soft; g.fillRect(x - 130 * s, y - 210 * s, 260 * s, 230 * s);
  /* 안쪽 가장자리 그늘 (떡피와 속 사이 경계) */
  g.lineWidth = 14 * s; g.strokeStyle = 'rgba(120,80,60,.10)'; g.filter = 'blur(' + (4 * s) + 'px)'; mcaDomePath(g, x, iy, is); g.stroke(); g.filter = 'none';
  /* 잘린 면 광택 */
  var sh = g.createLinearGradient(x - 60 * s, iy - 160 * is, x + 40 * s, iy - 40 * is); sh.addColorStop(0, 'rgba(255,255,255,.22)'); sh.addColorStop(.5, 'rgba(255,255,255,0)');
  g.fillStyle = sh; g.fillRect(x - 130 * s, y - 210 * s, 260 * s, 230 * s);
  g.restore();
  /* 바깥 테두리 */
  g.save(); mcaDomePath(g, x, y, s); g.strokeStyle = 'rgba(80,50,40,.14)'; g.lineWidth = 1.2; g.stroke(); g.restore();
  if (prog < 1) { g.globalAlpha = (1 - prog) * 0.6; mcaDomePath(g, x, y, s); g.fillStyle = '#fff'; g.fill(); g.globalAlpha = 1; }
  g.restore();
}
function mcaFillCut(g, x, iy, is, s, fill, sc) {
  var F = { pat: ['#5a3330', '#3a1f1d'], yog: ['#fffffb', '#efebe2'], blue: ['#c5b1e0', '#9d86c2'], yuzu: ['#fffbf0', '#efe6d2'], kada: ['#5e4329', '#3a2716'] }[fill];
  var lvl = Math.min(1.2, sc / 3) * 115 * is + 20 * is;
  if (fill === 'kada') lvl = Math.min(1, sc / 3) * 152 * is;
  var fy = iy - lvl, rnd = mcaSeed(fill.length * 13 + sc), i;
  g.save();
  g.beginPath(); g.moveTo(x - 130 * s, iy + 12);
  g.lineTo(x - 130 * s, fy + 10 * is);
  g.bezierCurveTo(x - 60 * s, fy - 10 * is, x + 40 * s, fy + 16 * is, x + 130 * s, fy + 2 * is);
  g.lineTo(x + 130 * s, iy + 12); g.closePath();
  var fg = g.createLinearGradient(0, fy, 0, iy); fg.addColorStop(0, F[0]); fg.addColorStop(1, F[1]); g.fillStyle = fg; g.fill();
  g.clip();
  if (fill === 'pat') {
    /* 통팥 알갱이: 그림자 + 광택이 있는 콩 */
    for (i = 0; i < 46; i++) {
      var px = x + (rnd() - .5) * 230 * s, py = fy + 8 * s + rnd() * (iy - fy), a = rnd() * 3.14, rw = (6 + rnd() * 2.5) * s, rh = rw * .7;
      g.fillStyle = 'rgba(20,8,6,.25)'; g.beginPath(); g.ellipse(px + 1 * s, py + 1.5 * s, rw, rh, a, 0, 7); g.fill();
      g.fillStyle = rnd() < .5 ? '#6e3d37' : '#7a4840'; g.beginPath(); g.ellipse(px, py, rw, rh, a, 0, 7); g.fill();
      g.fillStyle = 'rgba(255,220,210,.35)'; g.beginPath(); g.ellipse(px - rw * .3, py - rh * .35, rw * .35, rh * .25, a, 0, 7); g.fill();
    }
  } else if (fill === 'kada') {
    for (i = 0; i < 60; i++) { var kx = x + (rnd() - .5) * 230 * s, ky = fy + rnd() * (iy - fy);
      g.strokeStyle = rnd() < .5 ? '#b9b46c' : '#97924c'; g.lineWidth = (2.6 + rnd()) * s; g.lineCap = 'round';
      g.beginPath(); g.moveTo(kx, ky); g.quadraticCurveTo(kx + 7 * s, ky - 5 * s * rnd(), kx + 15 * s, ky + (rnd() - .5) * 8 * s); g.stroke(); }
    g.fillStyle = 'rgba(40,25,10,.25)'; for (i = 0; i < 40; i++) { g.beginPath(); g.arc(x + (rnd() - .5) * 230 * s, fy + rnd() * (iy - fy), 3 * s, 0, 7); g.fill(); }
  } else {
    /* 크림: 부드러운 결 + 광택 */
    g.strokeStyle = 'rgba(255,255,255,.45)'; g.lineWidth = 2 * s;
    for (i = 0; i < 2; i++) { var yy = fy + (i + 1) * (iy - fy) / 3; g.beginPath(); g.moveTo(x - 120 * s, yy); g.bezierCurveTo(x - 40 * s, yy - 6 * s, x + 30 * s, yy + 6 * s, x + 120 * s, yy - 2 * s); g.stroke(); }
    if (fill === 'yuzu') { for (i = 0; i < 40; i++) { g.fillStyle = rnd() < .5 ? '#f0b02e' : '#f7c95a'; g.save(); g.translate(x + (rnd() - .5) * 220 * s, fy + 8 * s + rnd() * (iy - fy - 10 * s)); g.rotate(rnd() * 3); g.fillRect(-3 * s, -.8 * s, 6 * s, 1.6 * s); g.restore(); } }
    if (fill === 'blue') { for (i = 0; i < 26; i++) { g.fillStyle = 'rgba(80,50,120,.35)'; g.beginPath(); g.arc(x + (rnd() - .5) * 220 * s, fy + 8 * s + rnd() * (iy - fy), (1 + rnd() * 1.5) * s, 0, 7); g.fill(); } }
  }
  /* 소 윗면 광택 */
  g.fillStyle = 'rgba(255,255,255,' + (fill === 'pat' ? .12 : .3) + ')'; g.beginPath(); g.ellipse(x - 30 * s, fy + 10 * is, 50 * s, 5 * s, -.05, 0, 7); g.fill();
  g.restore();
}
function mcaFruitCut(g, x, y, s, f, n) {
  g.save(); g.translate(x, y);
  var gr, i, k;
  var gloss = function (rx, ry, w2, h2, a) { var gg = g.createRadialGradient(rx, ry, 0, rx, ry, w2); gg.addColorStop(0, 'rgba(255,255,255,' + (a || .55) + ')'); gg.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gg; g.beginPath(); g.ellipse(rx, ry, w2, h2, -.4, 0, 7); g.fill(); };
  g.shadowColor = 'rgba(60,20,20,.25)'; g.shadowBlur = 6 * s;
  if (f === 'straw') {
    for (k = 0; k < Math.min(n, 2); k++) {
      g.save(); if (n > 1) g.translate((k - .5) * 52 * s, 0);
      g.beginPath(); g.moveTo(0, -64 * s); g.bezierCurveTo(50 * s, -54 * s, 54 * s, 26 * s, 0, 54 * s); g.bezierCurveTo(-54 * s, 26 * s, -50 * s, -54 * s, 0, -64 * s);
      gr = g.createRadialGradient(0, 4 * s, 10 * s, 0, 0, 62 * s); gr.addColorStop(0, '#ff9a92'); gr.addColorStop(.55, '#f04848'); gr.addColorStop(.85, '#d42434'); gr.addColorStop(1, '#b01628'); g.fillStyle = gr; g.fill();
      g.shadowColor = 'transparent';
      /* 하얀 속심 (불꽃 모양) */
      g.beginPath(); g.moveTo(0, -46 * s); g.bezierCurveTo(24 * s, -22 * s, 21 * s, 22 * s, 0, 40 * s); g.bezierCurveTo(-21 * s, 22 * s, -24 * s, -22 * s, 0, -46 * s);
      gr = g.createLinearGradient(0, -46 * s, 0, 40 * s); gr.addColorStop(0, '#fff3ef'); gr.addColorStop(.6, '#ffd2cc'); gr.addColorStop(1, '#ffb0a8'); g.fillStyle = gr; g.fill();
      /* 가장자리 씨 자국 */
      
      gloss(-22 * s, -30 * s, 18 * s, 10 * s, .45);
      g.restore();
    }
  } else if (f === 'mandarin') {
    var R = 56 * s;
    g.beginPath(); g.arc(0, 0, R, 0, 7); g.fillStyle = '#f19a2a'; g.fill(); g.shadowColor = 'transparent';
    for (i = 0; i < 8; i++) {
      var a0 = i / 8 * 6.283, a1 = (i + 1) / 8 * 6.283;
      g.beginPath(); g.moveTo(Math.cos((a0 + a1) / 2) * 4 * s, Math.sin((a0 + a1) / 2) * 4 * s); g.arc(0, 0, R * .9, a0 + .06, a1 - .06); g.closePath();
      gr = g.createRadialGradient(0, 0, R * .1, 0, 0, R); gr.addColorStop(0, '#ffd690'); gr.addColorStop(1, '#f7a33a'); g.fillStyle = gr; g.fill();
    }
    g.fillStyle = '#fff6e2'; g.beginPath(); g.arc(0, 0, 6 * s, 0, 7); g.fill();
    gloss(-20 * s, -24 * s, 24 * s, 12 * s, .35);
  } else if (f === 'kiwi') {
    R = 55 * s;
    g.beginPath(); g.arc(0, 0, R, 0, 7); g.fillStyle = '#a88a30'; g.fill(); g.shadowColor = 'transparent';
    g.beginPath(); g.arc(0, 0, R * .94, 0, 7);
    gr = g.createRadialGradient(0, 0, R * .1, 0, 0, R); gr.addColorStop(0, '#fffde0'); gr.addColorStop(.3, '#f6ee80'); gr.addColorStop(.85, '#dcd22c'); gr.addColorStop(1, '#c9bd1e'); g.fillStyle = gr; g.fill();
        g.fillStyle = '#3a2c1a'; for (i = 0; i < 14; i++) { var a4 = i / 14 * 6.283; g.beginPath(); g.ellipse(Math.cos(a4) * R * .42, Math.sin(a4) * R * .42, 3.6 * s, 2.2 * s, a4, 0, 7); g.fill(); }
    g.fillStyle = '#fffbe4'; g.beginPath(); g.ellipse(0, 0, R * .22, R * .18, .3, 0, 7); g.fill();
    gloss(-18 * s, -22 * s, 26 * s, 12 * s, .4);
  } else if (f === 'persim') {
    R = 58 * s;
    g.beginPath(); for (i = 0; i <= 40; i++) { var a5 = i / 40 * 6.283, r5 = R * (1 + Math.sin(a5 * 3 + 1) * .05 + Math.sin(a5 * 5) * .02); g.lineTo(Math.cos(a5) * r5 * 1.05, Math.sin(a5) * r5 * .95); }
    gr = g.createRadialGradient(-8 * s, -8 * s, 4 * s, 0, 0, R); gr.addColorStop(0, '#ffc066'); gr.addColorStop(.6, '#f58a1e'); gr.addColorStop(1, '#d6560c'); g.fillStyle = gr; g.fill();
    g.shadowColor = 'transparent';
    /* 말랑한 젤리 결 */
    g.strokeStyle = 'rgba(255,225,170,.55)'; g.lineWidth = 2.4 * s;
    for (i = 0; i < 7; i++) { var a6 = i / 7 * 6.283; g.beginPath(); g.moveTo(Math.cos(a6) * 6 * s, Math.sin(a6) * 6 * s); g.bezierCurveTo(Math.cos(a6 + .5) * 22 * s, Math.sin(a6 + .5) * 22 * s, Math.cos(a6 - .3) * 34 * s, Math.sin(a6 - .3) * 34 * s, Math.cos(a6) * 48 * s, Math.sin(a6) * 46 * s); g.stroke(); }
    gloss(-22 * s, -26 * s, 26 * s, 13 * s, .55);
  } else if (f === 'blueb' || f === 'muscat') {
    var spots = n <= 1 ? [[0, 0]] : n === 2 ? [[-23, 0], [23, 0]] : n === 3 ? [[-26, 15], [26, 15], [0, -27]] : [[-27, 10], [25, 12], [-2, -22], [6, 36]];
    if (n >= 5) spots.push([32, -26]);
    var r = 27 * s;
    spots.forEach(function (p) {
      g.save(); g.translate(p[0] * s, p[1] * s);
      g.shadowColor = 'rgba(30,20,40,.35)'; g.shadowBlur = 5 * s; g.shadowOffsetY = 2 * s;
      g.beginPath(); g.arc(0, 0, r, 0, 7);
      if (f === 'blueb') {
        gr = g.createRadialGradient(-r * .3, -r * .35, 1, 0, 0, r); gr.addColorStop(0, '#7d8ccc'); gr.addColorStop(.6, '#38427e'); gr.addColorStop(1, '#1d244a'); g.fillStyle = gr; g.fill(); g.shadowColor = 'transparent';
        /* 하얀 분 (블룸) */
        g.globalAlpha = (.35) * MCA_TEX; g.fillStyle = mcaNoise(g); g.fill(); g.globalAlpha = 1;
        gr = g.createRadialGradient(-r * .3, -r * .35, 0, -r * .3, -r * .35, r * .6); gr.addColorStop(0, 'rgba(220,230,255,.45)'); gr.addColorStop(1, 'rgba(220,230,255,0)'); g.fillStyle = gr; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill();
        g.fillStyle = '#141a36'; g.beginPath(); for (var q2 = 0; q2 < 5; q2++) { var ab = q2 / 5 * 6.283 - 1.57; g.lineTo(Math.cos(ab) * r * .28, -r * .5 + Math.sin(ab) * r * .28); g.lineTo(Math.cos(ab + .63) * r * .1, -r * .5 + Math.sin(ab + .63) * r * .1); } g.fill();
      } else {
        g.fillStyle = '#9fc03e'; g.fill(); g.shadowColor = 'transparent';
        g.beginPath(); g.arc(0, 0, r * .9, 0, 7); gr = g.createRadialGradient(0, 0, 1, 0, 0, r); gr.addColorStop(0, '#f4ffc8'); gr.addColorStop(.6, '#d6ef78'); gr.addColorStop(1, '#b5d846'); g.fillStyle = gr; g.fill();
        g.strokeStyle = 'rgba(255,255,235,.85)'; g.lineWidth = 1.1 * s; for (q2 = 0; q2 < 14; q2++) { var ac = q2 / 14 * 6.283; g.beginPath(); g.moveTo(Math.cos(ac) * r * .18, Math.sin(ac) * r * .18); g.lineTo(Math.cos(ac) * r * .82, Math.sin(ac) * r * .82); g.stroke(); }
        g.fillStyle = 'rgba(255,255,240,.9)'; g.beginPath(); g.arc(0, 0, r * .13, 0, 7); g.fill();
        gloss(-r * .35, -r * .4, r * .4, r * .2, .5);
      }
      g.restore();
    });
  } else if (f === 'pine') {
    g.beginPath(); g.moveTo(-28 * s, -60 * s); g.quadraticCurveTo(0, -66 * s, 28 * s, -60 * s); g.quadraticCurveTo(60 * s, 18 * s, 52 * s, 48 * s); g.quadraticCurveTo(0, 54 * s, -52 * s, 48 * s); g.quadraticCurveTo(-60 * s, 18 * s, -28 * s, -60 * s);
    gr = g.createLinearGradient(0, -60 * s, 0, 50 * s); gr.addColorStop(0, '#fff7be'); gr.addColorStop(.5, '#f8e070'); gr.addColorStop(1, '#ecc935'); g.fillStyle = gr; g.fill();
    g.shadowColor = 'transparent';
    g.save(); g.clip();
    for (i = -14; i <= 14; i++) { g.strokeStyle = i % 2 ? 'rgba(210,165,25,.45)' : 'rgba(255,255,220,.55)'; g.lineWidth = (i % 2 ? 1.4 : 1) * s; g.beginPath(); g.moveTo(i * 2.2 * s, -62 * s); g.quadraticCurveTo(i * 3.2 * s, 0, i * 3.9 * s, 52 * s); g.stroke(); }
    g.restore();
    gloss(-14 * s, -30 * s, 22 * s, 30 * s, .35);
  }
  g.restore();
}

/* ---------- 통과일 (손질 전) / 손질한 과일 ---------- */
function mcaFruitWhole(g, x, y, s, f, cut, n) {
  g.save(); g.translate(x, y);
  var gr, i;
  mcaShadow(g, 0, 40 * s, 52 * s, 12 * s, .3);
  if (f === 'straw') {
    g.beginPath(); g.moveTo(0, 48 * s); g.bezierCurveTo(-52 * s, 20 * s, -46 * s, -44 * s, 0, -40 * s); g.bezierCurveTo(46 * s, -44 * s, 52 * s, 20 * s, 0, 48 * s);
    gr = g.createRadialGradient(-14 * s, -16 * s, 4 * s, 0, 0, 56 * s); gr.addColorStop(0, '#ff6e66'); gr.addColorStop(.6, '#e1262f'); gr.addColorStop(1, '#a50f1e'); g.fillStyle = gr; g.fill();
    var rs = mcaSeed(11); g.save(); g.clip();
    for (i = 0; i < 14; i++) { var sy = -34 + rs() * 76, half = 44 * Math.max(0, 1 - Math.pow((sy + 8) / 58, 2)), sx = (rs() * 2 - 1) * half * .9;
      g.fillStyle = 'rgba(120,10,20,.35)'; g.beginPath(); g.ellipse(sx * s, sy * s + 1.2 * s, 2.2 * s, 3 * s, 0, 0, 7); g.fill();
      g.fillStyle = '#f7dc84'; g.beginPath(); g.ellipse(sx * s, sy * s, 2 * s, 2.8 * s, 0, 0, 7); g.fill(); }
    g.restore();
    g.fillStyle = 'rgba(255,255,255,.4)'; g.beginPath(); g.ellipse(-18 * s, -16 * s, 9 * s, 14 * s, .3, 0, 7); g.fill();
    if (!cut) { g.fillStyle = '#3f8a3a'; for (i = 0; i < 6; i++) { g.save(); g.translate(0, -40 * s); g.rotate(i / 6 * 3.14 - 1.57 + .26); g.beginPath(); g.ellipse(0, -12 * s, 6 * s, 16 * s, 0, 0, 7); g.fill(); g.restore(); } g.fillStyle = '#2f6d2c'; g.fillRect(-2 * s, -66 * s, 4 * s, 18 * s); }
    else { g.fillStyle = '#ffd9d2'; g.beginPath(); g.ellipse(0, -40 * s, 22 * s, 6 * s, 0, 0, 7); g.fill(); g.fillStyle = '#ffb3a8'; g.beginPath(); g.ellipse(0, -40 * s, 10 * s, 3 * s, 0, 0, 7); g.fill(); }
  } else if (f === 'mandarin') {
    if (!cut) {
      g.beginPath(); g.ellipse(0, 0, 50 * s, 44 * s, 0, 0, 7);
      gr = g.createRadialGradient(-16 * s, -16 * s, 4 * s, 0, 0, 56 * s); gr.addColorStop(0, '#ffb54a'); gr.addColorStop(.7, '#f0800f'); gr.addColorStop(1, '#c95e05'); g.fillStyle = gr; g.fill();
      g.save(); g.clip(); g.globalAlpha = (.5) * MCA_TEX; g.fillStyle = mcaNoise(g); g.fillRect(-60 * s, -60 * s, 120 * s, 120 * s); g.globalAlpha = 1; g.restore();
      g.fillStyle = '#5d7a2a'; g.beginPath(); g.arc(0, -42 * s, 5 * s, 0, 7); g.fill();
      g.fillStyle = 'rgba(255,255,255,.35)'; g.beginPath(); g.ellipse(-18 * s, -18 * s, 12 * s, 7 * s, -.5, 0, 7); g.fill();
    } else {
      g.beginPath(); g.ellipse(0, 0, 47 * s, 41 * s, 0, 0, 7);
      gr = g.createRadialGradient(-14 * s, -14 * s, 4 * s, 0, 0, 52 * s); gr.addColorStop(0, '#ffd486'); gr.addColorStop(.7, '#f8a83a'); gr.addColorStop(1, '#df8617'); g.fillStyle = gr; g.fill();
      g.save(); g.clip();
      g.strokeStyle = 'rgba(200,110,20,.45)'; g.lineWidth = 1.6 * s; for (i = 0; i < 9; i++) { var a = i / 9 * 6.283; g.beginPath(); g.moveTo(0, -2 * s); g.quadraticCurveTo(Math.cos(a + .25) * 30 * s, Math.sin(a + .25) * 26 * s, Math.cos(a) * 50 * s, Math.sin(a) * 44 * s); g.stroke(); }
      g.strokeStyle = 'rgba(255,250,235,.85)'; g.lineWidth = 1 * s; for (i = 0; i < 14; i++) { var a2 = i * .45 + .2; g.beginPath(); g.moveTo(Math.cos(a2) * 4 * s, Math.sin(a2) * 4 * s); g.bezierCurveTo(Math.cos(a2 + .4) * 18 * s, Math.sin(a2 + .4) * 16 * s, Math.cos(a2 - .2) * 30 * s, Math.sin(a2 - .2) * 26 * s, Math.cos(a2 + .1) * 44 * s, Math.sin(a2 + .1) * 38 * s); g.stroke(); }
      g.restore();
      g.fillStyle = '#fff3dc'; g.beginPath(); g.arc(0, -2 * s, 4 * s, 0, 7); g.fill();
      g.fillStyle = 'rgba(255,255,255,.35)'; g.beginPath(); g.ellipse(-16 * s, -16 * s, 12 * s, 6 * s, -.5, 0, 7); g.fill();
    }
  } else if (f === 'kiwi') {
    if (!cut) {
      g.beginPath(); g.ellipse(0, 0, 54 * s, 40 * s, 0, 0, 7);
      gr = g.createRadialGradient(-14 * s, -12 * s, 4 * s, 0, 0, 58 * s); gr.addColorStop(0, '#b38a52'); gr.addColorStop(1, '#6e4f26'); g.fillStyle = gr; g.fill();
      g.save(); g.clip(); g.globalAlpha = (.8) * MCA_TEX; g.fillStyle = mcaNoise(g); g.fillRect(-60 * s, -50 * s, 120 * s, 100 * s); g.globalAlpha = 1; g.restore();
    } else {
      g.beginPath(); g.ellipse(0, 0, 50 * s, 37 * s, 0, 0, 7);
      gr = g.createRadialGradient(-12 * s, -10 * s, 4 * s, 0, 0, 52 * s); gr.addColorStop(0, '#fbf3a0'); gr.addColorStop(.7, '#dcd23a'); gr.addColorStop(1, '#b8ae1e'); g.fillStyle = gr; g.fill();
      g.fillStyle = 'rgba(255,255,255,.45)'; g.beginPath(); g.ellipse(-16 * s, -12 * s, 14 * s, 7 * s, -.4, 0, 7); g.fill();
    }
  } else if (f === 'pine') {
    g.beginPath(); g.moveTo(-40 * s, -34 * s); g.lineTo(40 * s, -34 * s); g.lineTo(46 * s, 34 * s); g.lineTo(-46 * s, 34 * s); g.closePath();
    gr = g.createLinearGradient(0, -34 * s, 0, 34 * s); gr.addColorStop(0, '#fff3a8'); gr.addColorStop(1, '#eccd3c'); g.fillStyle = gr; g.fill();
    g.strokeStyle = 'rgba(200,160,30,.4)'; g.lineWidth = 1.2 * s; for (i = -9; i <= 9; i++) { g.beginPath(); g.moveTo(i * 4.2 * s, -32 * s); g.lineTo(i * 4.8 * s, 32 * s); g.stroke(); }
    if (!cut) { /* 겉껍질 */ g.fillStyle = '#9b7a2e'; g.fillRect(-46 * s, 28 * s, 92 * s, 12 * s); g.fillStyle = '#6f5420'; for (i = 0; i < 8; i++) { g.beginPath(); g.moveTo(-42 * s + i * 12 * s, 40 * s); g.lineTo(-36 * s + i * 12 * s, 30 * s); g.lineTo(-30 * s + i * 12 * s, 40 * s); g.fill(); } g.fillStyle = '#d9c178'; g.fillRect(-40 * s, -38 * s, 80 * s, 8 * s); }
  } else if (f === 'persim') {
    g.beginPath(); g.ellipse(0, 0, 52 * s, 44 * s, 0, 0, 7);
    gr = g.createRadialGradient(-16 * s, -16 * s, 4 * s, 0, 0, 56 * s); gr.addColorStop(0, '#ffa64a'); gr.addColorStop(.7, '#ea600e'); gr.addColorStop(1, '#bf4206'); g.fillStyle = gr; g.fill();
    g.fillStyle = 'rgba(255,255,255,.45)'; g.beginPath(); g.ellipse(-18 * s, -18 * s, 14 * s, 8 * s, -.5, 0, 7); g.fill();
    if (!cut) { g.fillStyle = '#4f5f22'; for (i = 0; i < 4; i++) { g.save(); g.translate(0, -40 * s); g.rotate(i * 1.57 + .4); g.beginPath(); g.ellipse(10 * s, 0, 13 * s, 6 * s, 0, 0, 7); g.fill(); g.restore(); } g.fillStyle = '#3b2a14'; g.fillRect(-2 * s, -52 * s, 4 * s, 10 * s); }
  } else if (f === 'blueb' || f === 'muscat') {
    n = n || 6;
    var pos = [[-22, 8], [0, 12], [22, 8], [-12, -10], [12, -10], [0, -26]];
    for (i = 0; i < Math.min(n, 6); i++) {
      var p = pos[i], r = (f === 'blueb' ? 15 : 19) * s;
      g.beginPath(); g.arc(p[0] * s * (f === 'blueb' ? 1 : 1.25), p[1] * s * (f === 'blueb' ? 1 : 1.2), r, 0, 7);
      gr = g.createRadialGradient(p[0] * s - r * .35, p[1] * s - r * .35, 1, p[0] * s, p[1] * s, r * 1.4);
      if (f === 'blueb') { gr.addColorStop(0, '#8a98d4'); gr.addColorStop(.6, '#3a447e'); gr.addColorStop(1, '#1d2348'); } else { gr.addColorStop(0, '#f0ffb0'); gr.addColorStop(.6, '#b9db4c'); gr.addColorStop(1, '#86a92c'); }
      g.fillStyle = gr; g.fill();
    }
  }
  g.restore();
}

/* ---------- 가게 배경: 밝은 나무 칸 선반 + 하얀 항아리 + 돌 작업대 (한 번 그려두고 계속 써요) ---------- */
var MCA_TABLE = null;
function mcaJar(g, x, y, w, h) {
  mcaShadow(g, x + 3, y + h * .48, w * .55, h * .1, .22);
  g.beginPath();
  g.moveTo(x - w * .22, y - h * .5);
  g.bezierCurveTo(x - w * .62, y - h * .38, x - w * .6, y + h * .3, x - w * .3, y + h * .5);
  g.lineTo(x + w * .3, y + h * .5);
  g.bezierCurveTo(x + w * .6, y + h * .3, x + w * .62, y - h * .38, x + w * .22, y - h * .5);
  g.closePath();
  var gr = g.createRadialGradient(x - w * .18, y - h * .15, 1, x, y, w * .7);
  gr.addColorStop(0, '#ffffff'); gr.addColorStop(.6, '#ecebe7'); gr.addColorStop(1, '#c9c6bf'); g.fillStyle = gr; g.fill();
  g.fillStyle = '#e2e0da'; mcaRR(g, x - w * .24, y - h * .58, w * .48, h * .12, 2); g.fill();
}
function mcaTable(w, h, k) {
  var key = w + 'x' + h + '@' + k;
  if (MCA_TABLE && MCA_TABLE.key === key) return MCA_TABLE.cv;
  var cv = document.createElement('canvas'); cv.width = Math.round(w * k); cv.height = Math.round(h * k);
  var g = cv.getContext('2d'); g.scale(k, k);
  var rnd = mcaSeed(5), i, j;
  var top = 205;
  /* 벽: 밝은 나무 칸 선반 */
  var wall = g.createLinearGradient(0, 0, 0, top); wall.addColorStop(0, '#d9bf9c'); wall.addColorStop(1, '#cfb28c'); g.fillStyle = wall; g.fillRect(0, 0, w, top);
  var cw = 60, ch = 66, ox = -10, oy = -18;
  for (i = 0; i < 12; i++) for (j = 0; j < 4; j++) {
    var cx = ox + i * cw, cy = oy + j * ch;
    /* 칸 안쪽 (조금 어둡게) */
    var inn = g.createLinearGradient(0, cy, 0, cy + ch); inn.addColorStop(0, '#b8996f'); inn.addColorStop(1, '#c9ab84'); g.fillStyle = inn; g.fillRect(cx + 5, cy + 5, cw - 10, ch - 10);
    g.fillStyle = 'rgba(70,45,20,.18)'; g.fillRect(cx + 5, cy + 5, cw - 10, 6);
    mcaJar(g, cx + cw / 2, cy + ch - 24, 30, 34);
  }
  /* 칸막이 나무 결 */
  g.globalAlpha = (.25) * MCA_TEX; g.fillStyle = mcaNoise(g); g.fillRect(0, 0, w, top); g.globalAlpha = 1;
  for (i = 0; i < 12; i++) { g.fillStyle = 'rgba(255,240,215,.35)'; g.fillRect(ox + i * cw, 0, 2, top); }
  /* 작업대: 밝은 회색 돌 */
  g.save(); g.shadowColor = 'rgba(0,0,0,.25)'; g.shadowBlur = 10; g.shadowOffsetY = -2;
  var st = g.createLinearGradient(0, top, 0, h); st.addColorStop(0, '#f4f3f0'); st.addColorStop(1, '#dddbd6'); g.fillStyle = st; g.fillRect(0, top, w, h - top); g.restore();
  /* 돌 무늬 */
  g.strokeStyle = 'rgba(150,145,138,.16)'; g.lineWidth = 1;
  for (i = 0; i < 14; i++) { var y0 = top + rnd() * (h - top), x0 = rnd() * w; g.beginPath(); g.moveTo(x0, y0); for (j = 0; j < 6; j++) { x0 += 30 + rnd() * 50; y0 += (rnd() - .5) * 30; g.lineTo(x0, y0); } g.stroke(); }
  g.globalAlpha = (.2) * MCA_TEX; g.fillStyle = mcaNoise(g); g.fillRect(0, top, w, h - top); g.globalAlpha = 1;
  /* 작업대 앞쪽 모서리 */
  g.fillStyle = 'rgba(255,255,255,.9)'; g.fillRect(0, top, w, 3); g.fillStyle = 'rgba(0,0,0,.06)'; g.fillRect(0, top + 3, w, 6);
  /* 위에서 떨어지는 부드러운 빛 */
  var lt = g.createRadialGradient(w * .5, top - 40, 10, w * .5, top + 80, w * .7); lt.addColorStop(0, 'rgba(255,246,230,.55)'); lt.addColorStop(1, 'rgba(255,246,230,0)'); g.fillStyle = lt; g.fillRect(0, 0, w, h);
  var vg = g.createRadialGradient(w / 2, h * .55, h * .3, w / 2, h * .55, w * .75); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(40,30,20,.18)'); g.fillStyle = vg; g.fillRect(0, 0, w, h);
  /* 하얀 면보 */
  var mx = w / 2, my = 318;
  g.save(); g.translate(mx, my); g.rotate(-0.03);
  g.save(); g.shadowColor = 'rgba(0,0,0,.14)'; g.shadowBlur = 10; g.shadowOffsetY = 4;
  mcaRR(g, -200, -98, 400, 196, 6); g.fillStyle = '#fbfaf7'; g.fill(); g.restore();
  g.save(); mcaRR(g, -200, -98, 400, 196, 6); g.clip();
  /* 삼베 면보: 가는 실이 엮인 결 + 부드러운 주름 + 가장자리 갈색 줄 */
  for (i = -100; i < 100; i += 2.2) { g.fillStyle = 'rgba(150,135,110,' + (.035 + rnd() * .05) + ')'; g.fillRect(-200, i, 400, .9); }
  for (i = -200; i < 200; i += 2.2) { g.fillStyle = 'rgba(150,135,110,' + (.03 + rnd() * .045) + ')'; g.fillRect(i, -100, .9, 200); }
  for (i = 0; i < 60; i++) { g.fillStyle = 'rgba(120,100,70,.10)'; g.fillRect(-200 + rnd() * 400, -100 + rnd() * 200, 3 + rnd() * 10, .8); }   /* 굵은 실 마디 */
  var fold = g.createLinearGradient(-200, -98, 200, 98); fold.addColorStop(0, 'rgba(255,255,255,.35)'); fold.addColorStop(.35, 'rgba(0,0,0,.03)'); fold.addColorStop(.55, 'rgba(255,255,255,.25)'); fold.addColorStop(.8, 'rgba(0,0,0,.05)'); fold.addColorStop(1, 'rgba(255,255,255,.2)');
  g.fillStyle = fold; g.fillRect(-200, -100, 400, 200);
  g.strokeStyle = 'rgba(150,105,60,.38)'; g.lineWidth = 2; mcaRR(g, -186, -84, 372, 168, 3); g.stroke();
  g.strokeStyle = 'rgba(150,105,60,.22)'; g.lineWidth = 1; mcaRR(g, -181, -79, 362, 158, 2); g.stroke();
  /* 덧가루 */
  g.fillStyle = 'rgba(255,255,255,.9)'; for (i = 0; i < 160; i++) { var a = rnd() * 6.283, r = Math.sqrt(rnd()) * 150; g.beginPath(); g.arc(Math.cos(a) * r, Math.sin(a) * r * .55, .6 + rnd() * 1.4, 0, 7); g.fill(); }
  g.restore(); g.restore();
  MCA_TABLE = { key: key, cv: cv };
  return cv;
}
/* ---------- 포장: 바스락 한지로 감싸고 이름표 ---------- */
function mcaWrapped(g, x, y, s, col, label, t) {
  var rnd = mcaSeed(label.length + 3);
  mcaShadow(g, x, y + 4 * s, 80 * s, 14 * s, .35);
  g.save(); g.translate(x, y);
  /* 아래 둥근 몸통 */
  g.beginPath(); g.moveTo(-70 * s, 0); g.bezierCurveTo(-92 * s, -50 * s, -60 * s, -110 * s, -18 * s, -118 * s); g.lineTo(18 * s, -118 * s); g.bezierCurveTo(60 * s, -110 * s, 92 * s, -50 * s, 70 * s, 0); g.quadraticCurveTo(0, 12 * s, -70 * s, 0);
  var gr = g.createRadialGradient(-25 * s, -70 * s, 5 * s, 0, -50 * s, 100 * s); gr.addColorStop(0, mcaLight(col, .35)); gr.addColorStop(.7, col); gr.addColorStop(1, mcaLight(col, -.3)); g.fillStyle = gr; g.fill();
  /* 구김 */
  g.save(); g.clip();
  for (var i = 0; i < 26; i++) { var ax = (rnd() - .5) * 150 * s, ay = -rnd() * 115 * s, L = (14 + rnd() * 30) * s, an = rnd() * 3.14;
    g.strokeStyle = 'rgba(255,255,255,' + (.18 + rnd() * .2) + ')'; g.lineWidth = 1.2 * s; g.beginPath(); g.moveTo(ax, ay); g.lineTo(ax + Math.cos(an) * L, ay + Math.sin(an) * L); g.stroke();
    g.strokeStyle = 'rgba(0,0,0,' + (.08 + rnd() * .1) + ')'; g.beginPath(); g.moveTo(ax + 1.5 * s, ay + 1.5 * s); g.lineTo(ax + Math.cos(an) * L + 1.5 * s, ay + Math.sin(an) * L + 1.5 * s); g.stroke(); }
  g.restore();
  /* 위로 모은 꽁지 */
  g.beginPath(); g.moveTo(-18 * s, -116 * s); g.bezierCurveTo(-50 * s, -150 * s, -30 * s, -180 * s, 0, -170 * s); g.bezierCurveTo(32 * s, -186 * s, 54 * s, -150 * s, 18 * s, -116 * s); g.closePath();
  gr = g.createLinearGradient(-30 * s, -180 * s, 30 * s, -120 * s); gr.addColorStop(0, mcaLight(col, .2)); gr.addColorStop(1, mcaLight(col, -.25)); g.fillStyle = gr; g.fill();
  g.strokeStyle = 'rgba(0,0,0,.15)'; g.lineWidth = 1.2 * s; for (i = 0; i < 5; i++) { g.beginPath(); g.moveTo((-12 + i * 6) * s, -118 * s); g.lineTo((-20 + i * 10) * s, -165 * s); g.stroke(); }
  /* 묶은 끈 */
  g.fillStyle = mcaLight(col, -.35); mcaRR(g, -22 * s, -122 * s, 44 * s, 8 * s, 4 * s); g.fill();
  /* 이름표 */
  g.save(); g.translate(30 * s, -96 * s); g.rotate(.18 + Math.sin((t || 0) / 700) * .03);
  g.strokeStyle = 'rgba(120,100,80,.6)'; g.lineWidth = 1; g.beginPath(); g.moveTo(-12 * s, -22 * s); g.lineTo(0, 0); g.stroke();
  g.shadowColor = 'rgba(0,0,0,.2)'; g.shadowBlur = 4 * s; g.shadowOffsetY = 2 * s;
  mcaRR(g, -4 * s, 0, 66 * s, 92 * s, 3 * s); g.fillStyle = '#fbf9f4'; g.fill(); g.shadowColor = 'transparent';
  g.fillStyle = '#d8d2c6'; g.beginPath(); g.arc(29 * s, 8 * s, 2.5 * s, 0, 7); g.fill();
  g.fillStyle = '#3d342e'; g.font = (11 * s) + 'px LeeSeoyun, "Noto Sans KR", sans-serif'; g.textAlign = 'center';
  var chars = label.replace(/ /g, '').split(''), lines = Math.ceil(chars.length / 7);
  for (i = 0; i < chars.length && i < 14; i++) { var colI = Math.floor(i / 7), rowI = i % 7; g.fillText(chars[i], (29 + (lines > 1 ? (colI ? -8 : 8) : 0)) * s, (24 + rowI * 10.5) * s); }
  g.restore();
  g.restore();
}
function mcaPaperColor(f) { return { straw: '#e9a3a3', blueb: '#a9a6cf', muscat: '#c7d79a', mandarin: '#f0b47c', kiwi: '#d9d48a', pine: '#ecd58e', persim: '#f0a576', none: '#8a6a5a' }[f] || '#d9c8b8'; }
/* 마지막에 살짝 따뜻한 색감 */
function mcaWarm(g, w, h) {
  g.save(); g.globalCompositeOperation = 'soft-light'; g.fillStyle = 'rgba(255,190,130,.08)'; g.fillRect(0, 0, w, h); g.restore();
}

/* ---------- 손님: 말랑한 3D 느낌 동물 친구들 (직접 그린 그림) ----------
   x, y = 발 아래 가운데, s = 크기 (1이면 키 160 정도), mood: 0 시무룩 1 보통 2 신남 */
var MCA_ANIMALS = {
  bunny: { c: '#f7f4f0', ear: 'long', inner: '#f6c9cf' },
  bear: { c: '#c79f78', ear: 'round', muzzle: '#e8cfb2', nose: '#4a3328' },
  frog: { c: '#86c97c', ear: 'frog' },
  pig: { c: '#f3c3c1', ear: 'tri', snout: '#f7a9ab' },
  chick: { c: '#f6d773', ear: 'tuft', beak: '#f0a24a' },
  panda: { c: '#f8f7f4', ear: 'round', earC: '#2e2b2a', arm: '#2e2b2a', leg: '#2e2b2a' },
  puppy: { c: '#faf8f5', ear: 'flop', earC: '#8a5a3e', patch: '#a9714d', nose: '#2e2422' },
  cat: { c: '#c9c8c6', ear: 'tri', belly: '#f6f4f1', stripes: '#9a9894' },
  elephant: { c: '#a9cbe4', ear: 'big', trunk: true },
  monkey: { c: '#a89889', ear: 'side', face: '#efdccb' }
};
var MCA_ANIMAL_KEYS = Object.keys(MCA_ANIMALS);
function mcaBall(g, x, y, rx, ry, col, light) {
  /* 공처럼 둥근 3D 덩어리: 왼쪽 위 빛 + 아래 그늘 + 테두리 반사광 */
  var gr = g.createRadialGradient(x - rx * .35, y - ry * .45, Math.min(rx, ry) * .08, x, y, Math.max(rx, ry) * 1.05);
  gr.addColorStop(0, mcaLight(col, .45 * (light == null ? 1 : light))); gr.addColorStop(.55, col); gr.addColorStop(1, mcaLight(col, -.28));
  g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, 7); g.fillStyle = gr; g.fill();
  var rim = g.createRadialGradient(x + rx * .35, y + ry * .5, 1, x + rx * .35, y + ry * .5, rx * .7);
  rim.addColorStop(0, 'rgba(255,255,255,.18)'); rim.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = rim; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, 7); g.fill();
}
function mcaAnimal(g, x, y, s, kind, mood, t) {
  var A = MCA_ANIMALS[kind] || MCA_ANIMALS.bear, c = A.c;
  var bob = Math.sin((t || 0) / 380 + x) * 2 * s;
  g.save(); g.translate(x, y); g.scale(s, s);
  mcaShadow(g, 0, 0, 42, 9, .3);
  g.translate(0, bob / s);
  /* 다리 */
  mcaBall(g, -14, -12, 12, 13, A.leg || c); mcaBall(g, 14, -12, 12, 13, A.leg || c);
  /* 몸통 */
  mcaBall(g, 0, -40, 30, 30, c);
  if (A.belly) mcaBall(g, 0, -36, 18, 20, A.belly, .5);
  /* 팔 */
  g.save(); g.translate(-28, -50); g.rotate(.9); mcaBall(g, 0, 0, 9, 16, A.arm || c); g.restore();
  g.save(); g.translate(28, -50); g.rotate(-.9); mcaBall(g, 0, 0, 9, 16, A.arm || c); g.restore();
  if (kind === 'chick') { mcaBall(g, -12, -2, 9, 4, A.beak, .6); mcaBall(g, 12, -2, 9, 4, A.beak, .6); }
  /* 귀 (머리 뒤) */
  var hy = -100, hw = 46, hh = 40;
  if (A.ear === 'long') { [-1, 1].forEach(function (d) { g.save(); g.translate(d * 18, hy - 42); g.rotate(d * .15); mcaBall(g, 0, 0, 12, 30, c); g.fillStyle = A.inner; g.beginPath(); g.ellipse(0, 3, 5.5, 20, 0, 0, 7); g.fill(); g.restore(); }); }
  if (A.ear === 'round') { [-1, 1].forEach(function (d) { mcaBall(g, d * 33, hy - 30, 13, 13, A.earC || c); if (!A.earC) mcaBall(g, d * 33, hy - 29, 7, 7, mcaLight(c, -.15), .3); }); }
  if (A.ear === 'tri') { [-1, 1].forEach(function (d) { g.save(); g.translate(d * 27, hy - 34); g.rotate(d * .3); g.beginPath(); g.moveTo(-15, 12); g.quadraticCurveTo(0, -34, 15, 12); g.closePath(); var gr = g.createLinearGradient(-14, -20, 14, 10); gr.addColorStop(0, mcaLight(c, .3)); gr.addColorStop(1, mcaLight(c, -.2)); g.fillStyle = gr; g.fill(); g.fillStyle = 'rgba(240,170,170,.55)'; g.beginPath(); g.moveTo(-7, 6); g.quadraticCurveTo(0, -16, 7, 6); g.fill(); g.restore(); }); }
  if (A.ear === 'big') { [-1, 1].forEach(function (d) { mcaBall(g, d * 46, hy + 2, 22, 28, c); mcaBall(g, d * 47, hy + 3, 13, 18, mcaLight(c, -.12), .3); }); }
  if (A.ear === 'side') { [-1, 1].forEach(function (d) { mcaBall(g, d * 46, hy + 4, 12, 13, mcaLight(c, .1)); mcaBall(g, d * 47, hy + 4, 7, 8, A.face, .3); }); }
  if (A.ear === 'frog') { [-1, 1].forEach(function (d) { mcaBall(g, d * 22, hy - 30, 15, 13, c); }); }
  if (A.ear === 'tuft') { g.save(); g.translate(2, hy - 38); g.rotate(.3); mcaBall(g, 0, 0, 7, 14, c); g.restore(); }
  /* 머리 */
  mcaBall(g, 0, hy, hw, hh, c);
  if (A.ear === 'flop') { [-1, 1].forEach(function (d) { g.save(); g.translate(d * 40, hy - 10); g.rotate(d * -.35); mcaBall(g, 0, 0, 12, 24, A.earC); g.restore(); }); }
  if (A.patch) { g.save(); g.beginPath(); g.ellipse(0, hy, hw, hh, 0, 0, 7); g.clip(); mcaBall(g, 22, hy - 6, 15, 13, A.patch, .5); g.restore(); }
  if (A.face) mcaBall(g, 0, hy + 6, 32, 26, A.face, .6);
  if (A.stripes) { g.strokeStyle = A.stripes; g.lineWidth = 3; g.lineCap = 'round'; for (var i = -1; i <= 1; i++) { g.beginPath(); g.moveTo(i * 8, hy - 38); g.lineTo(i * 8, hy - 26); g.stroke(); } }
  if (A.muzzle) mcaBall(g, 0, hy + 12, 17, 12, A.muzzle, .5);
  if (A.snout) { mcaBall(g, 0, hy + 10, 14, 10, A.snout, .5); g.fillStyle = 'rgba(150,70,80,.6)'; g.beginPath(); g.ellipse(-4, hy + 10, 2, 3, 0, 0, 7); g.ellipse(4, hy + 10, 2, 3, 0, 0, 7); g.fill(); }
  if (A.trunk) { g.save(); g.translate(0, hy + 16); mcaBall(g, 0, 0, 9, 14, c); g.restore(); }
  /* 볼터치 */
  g.fillStyle = 'rgba(255,150,150,.35)'; g.beginPath(); g.ellipse(-26, hy + 10, 7, 4.5, 0, 0, 7); g.ellipse(26, hy + 10, 7, 4.5, 0, 0, 7); g.fill();
  /* 눈 */
  var ey = kind === 'frog' ? hy - 32 : hy - 2, ex = kind === 'frog' ? 22 : 17;
  g.fillStyle = '#2a201c'; g.strokeStyle = '#2a201c'; g.lineCap = 'round';
  if (mood === 2) { g.lineWidth = 3; [-1, 1].forEach(function (d) { g.beginPath(); g.arc(d * ex, ey + 2, 5, Math.PI * 1.1, Math.PI * 1.9); g.stroke(); }); }
  else { [-1, 1].forEach(function (d) { g.beginPath(); g.arc(d * ex, ey, 4.2, 0, 7); g.fill(); }); g.fillStyle = 'rgba(255,255,255,.85)'; [-1, 1].forEach(function (d) { g.beginPath(); g.arc(d * ex - 1.3, ey - 1.5, 1.3, 0, 7); g.fill(); }); }
  /* 입 (ω) / 부리 / 코 */
  var my = A.muzzle || A.snout ? hy + 22 : hy + 12;
  if (A.nose) { mcaBall(g, 0, A.muzzle ? hy + 8 : hy + 5, 5, 3.6, A.nose, .8); }
  if (kind === 'chick') { mcaBall(g, 0, hy + 10, 9, 5.5, A.beak, .7); my = hy + 20; }
  else if (!A.trunk) {
    g.strokeStyle = '#2a201c'; g.lineWidth = 2.2;
    if (mood === 0) { g.beginPath(); g.moveTo(-5, my + 3); g.quadraticCurveTo(0, my - 2, 5, my + 3); g.stroke(); }
    else { g.beginPath(); g.moveTo(-7, my - 1); g.quadraticCurveTo(-3.5, my + (mood === 2 ? 6 : 4), 0, my); g.quadraticCurveTo(3.5, my + (mood === 2 ? 6 : 4), 7, my - 1); g.stroke(); }
  }
  if (kind === 'cat') { g.strokeStyle = 'rgba(40,30,30,.7)'; g.lineWidth = 1.4; [-1, 1].forEach(function (d) { for (i = 0; i < 2; i++) { g.beginPath(); g.moveTo(d * 30, hy + 8 + i * 6); g.lineTo(d * 50, hy + 5 + i * 9); g.stroke(); } }); }
  if (mood === 0) { g.fillStyle = 'rgba(140,190,240,.85)'; g.beginPath(); g.moveTo(38, hy - 22); g.quadraticCurveTo(45, hy - 10, 38, hy - 6); g.quadraticCurveTo(31, hy - 10, 38, hy - 22); g.fill(); }
  g.restore();
}

/* ============================================================
   🔺 로우폴리 + 유화 느낌 필터
   그려 둔 그림을 작은 삼각형 조각으로 나눠서, 조각마다 한 가지 색으로 칠해요.
   손님 3D 인형처럼 면이 깎인 듯한 입체감이 생겨요. (한 번 만든 건 저장해 두고 다시 써요)
   ============================================================ */
function mcaDelaunay(pts) {
  var n = pts.length; if (n < 3) return [];
  var minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity, i;
  for (i = 0; i < n; i++) { var p = pts[i]; if (p[0] < minX) minX = p[0]; if (p[1] < minY) minY = p[1]; if (p[0] > maxX) maxX = p[0]; if (p[1] > maxY) maxY = p[1]; }
  var dx = maxX - minX, dy = maxY - minY, dm = Math.max(dx, dy) * 20, mx = (minX + maxX) / 2, my = (minY + maxY) / 2;
  var P = pts.concat([[mx - dm, my - dm], [mx, my + dm], [mx + dm, my - dm]]);
  function circ(a, b, c) {
    var ax = P[a][0], ay = P[a][1], bx = P[b][0], by = P[b][1], cx = P[c][0], cy = P[c][1];
    var d = 2 * (ax * (by - cy) + bx * (cy - ay) + cx * (ay - by)); if (Math.abs(d) < 1e-9) d = 1e-9;
    var ux = ((ax * ax + ay * ay) * (by - cy) + (bx * bx + by * by) * (cy - ay) + (cx * cx + cy * cy) * (ay - by)) / d;
    var uy = ((ax * ax + ay * ay) * (cx - bx) + (bx * bx + by * by) * (ax - cx) + (cx * cx + cy * cy) * (bx - ax)) / d;
    return [ux, uy, (ax - ux) * (ax - ux) + (ay - uy) * (ay - uy)];
  }
  var tris = [[n, n + 1, n + 2, circ(n, n + 1, n + 2)]];
  for (i = 0; i < n; i++) {
    var x = P[i][0], y = P[i][1], bad = [], keep = [];
    for (var t = 0; t < tris.length; t++) { var T = tris[t], c = T[3], ddx = x - c[0], ddy = y - c[1]; if (ddx * ddx + ddy * ddy < c[2]) bad.push(T); else keep.push(T); }
    var edges = {};
    bad.forEach(function (T) { [[T[0], T[1]], [T[1], T[2]], [T[2], T[0]]].forEach(function (e) { var k = e[0] < e[1] ? e[0] + ',' + e[1] : e[1] + ',' + e[0]; edges[k] = edges[k] ? 0 : e; }); });
    for (var k in edges) { var e = edges[k]; if (e) keep.push([e[0], e[1], i, circ(e[0], e[1], i)]); }
    tris = keep;
  }
  return tris.filter(function (T) { return T[0] < n && T[1] < n && T[2] < n; });
}
function mcaPolyfy(src, cell, seed) {
  var W = src.width, H = src.height, sx = src.getContext('2d'), data = sx.getImageData(0, 0, W, H).data;
  var rnd = mcaSeed(seed || 1), pts = [], x, y;
  function A(px, py) { px = Math.max(0, Math.min(W - 1, px | 0)); py = Math.max(0, Math.min(H - 1, py | 0)); return data[(py * W + px) * 4 + 3]; }
  for (y = -cell; y <= H + cell; y += cell) for (x = -cell; x <= W + cell; x += cell) {
    var jx = x + (rnd() - .5) * cell * .8, jy = y + (rnd() - .5) * cell * .8;
    /* 빈 곳(투명)은 점을 아주 듬성듬성 */
    if (A(jx, jy) < 10 && A(jx + cell, jy) < 10 && A(jx - cell, jy) < 10 && A(jx, jy + cell) < 10 && A(jx, jy - cell) < 10 && rnd() < .7) continue;
    pts.push([jx, jy]);
  }
  /* 테두리를 따라 점을 더 넣어서 모양이 뭉개지지 않게 */
  var h = cell * .8;
  for (y = 0; y < H; y += h) for (x = 0; x < W; x += h) {
    var a0 = A(x, y) > 127, a1 = A(x + h, y) > 127, a2 = A(x, y + h) > 127;
    if (a0 !== a1 || a0 !== a2) pts.push([x + h * .5 + (rnd() - .5) * 2, y + h * .5 + (rnd() - .5) * 2]);
  }
  var tris = mcaDelaunay(pts);
  var out = document.createElement('canvas'); out.width = W; out.height = H;
  var g = out.getContext('2d');
  function S(px, py) { px = Math.max(0, Math.min(W - 1, px | 0)); py = Math.max(0, Math.min(H - 1, py | 0)); var o = (py * W + px) * 4; return [data[o], data[o + 1], data[o + 2], data[o + 3]]; }
  tris.forEach(function (T) {
    var a = pts[T[0]], b = pts[T[1]], c = pts[T[2]];
    var cx = (a[0] + b[0] + c[0]) / 3, cy = (a[1] + b[1] + c[1]) / 3;
    var wsum = 0, r = 0, gg = 0, bb = 0, al = 0, ns = 0;
    /* 삼각형 안 여러 곳의 색을 평균 (매끈한 면) */
    [[1, 1, 1], [3, 1, 1], [1, 3, 1], [1, 1, 3], [2, 2, 1], [2, 1, 2], [1, 2, 2]].forEach(function (w3) {
      var t = w3[0] + w3[1] + w3[2], q = S((a[0] * w3[0] + b[0] * w3[1] + c[0] * w3[2]) / t, (a[1] * w3[0] + b[1] * w3[1] + c[1] * w3[2]) / t);
      al += q[3]; ns++; wsum += q[3]; r += q[0] * q[3]; gg += q[1] * q[3]; bb += q[2] * q[3];
    });
    al /= ns;
    if (al < 100 || !wsum) return;
    r /= wsum; gg /= wsum; bb /= wsum;
    /* 면마다 빛을 살짝 다르게 (깎은 면 느낌) + 유화처럼 약간의 붓 얼룩 */
    var facet = 1 + ((T[0] * 7 + T[1] * 13 + T[2] * 3) % 9 - 4) * 0.007;
    r = Math.min(255, r * facet); gg = Math.min(255, gg * facet); bb = Math.min(255, bb * facet);
    g.fillStyle = 'rgba(' + (r | 0) + ',' + (gg | 0) + ',' + (bb | 0) + ',' + Math.min(1, al / 230).toFixed(3) + ')';
    g.strokeStyle = g.fillStyle; g.lineWidth = .9; g.lineJoin = 'round';
    g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.lineTo(c[0], c[1]); g.closePath(); g.fill(); g.stroke();
  });
  /* 유화 느낌: 아주 살짝 번지게 */
  var out2 = document.createElement('canvas'); out2.width = W; out2.height = H;
  var g2 = out2.getContext('2d'); g2.filter = 'blur(.8px)'; g2.drawImage(out, 0, 0); g2.filter = 'none';
  g2.globalAlpha = .45; g2.drawImage(out, 0, 0); g2.globalAlpha = 1;
  return out2;
}
var MCA_POLY = {}, MCA_POLY_KEYS = [];
/* key 가 같으면 저장해 둔 걸 써요. draw(g) 는 (0,0)~(w,h) 안에 그리는 함수 */
function mcaPoly(g, key, x, y, w, h, k, cell, draw) {
  var full = key + '@' + k.toFixed(2);
  var c = MCA_POLY[full];
  if (!c) {
    var src = document.createElement('canvas'); src.width = Math.ceil(w * k); src.height = Math.ceil(h * k);
    var sg = src.getContext('2d'); sg.scale(k, k); draw(sg);
    c = MCA_POLY[full] = mcaPolyfy(src, Math.max(4, cell * k), key.length * 31 + 7);
    MCA_POLY_KEYS.push(full);
    if (MCA_POLY_KEYS.length > 90) delete MCA_POLY[MCA_POLY_KEYS.shift()];
  }
  g.drawImage(c, x, y, w, h);
}
