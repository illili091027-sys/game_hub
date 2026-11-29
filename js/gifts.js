/* 🎁 후원 선물 (틱톡 선물처럼)
   후원할 때 선물을 고르면 그 값만큼 분필이 가고, 방 모두의 화면에 고양이 영상이 크게 떠요.
   영상이 길고 화려할수록 비싸요. 제일 싼 건 분필 10개.
   - GIFTS: 선물 목록 (id, 이름, 값, 보여주는 시간 ms, 화려함 단계 lv)
   - giftPlay(id, host): host(보통 화면 전체) 위에 선물 연출을 띄워요
   - 이미지: img/gifts/*.webp (움직이는 webp) */

/* 그룹: 고양이 · 치이카와 (후원 창에서 탭으로 골라요). 값이 싼 것부터 보여줘요 */
var GIFT_GROUPS = [{ id: 'cat', label: '🐱 고양이' }, { id: 'chii', label: '🐹 치이카와' }];
var GIFTS = [
  { id: 'heart', grp: 'cat', price: 10, dur: 3200, lv: 1 },
  { id: 'punch', grp: 'cat', price: 30, dur: 4600, lv: 2 },
  { id: 'wiggle', grp: 'cat', price: 50, dur: 4800, lv: 2 },
  { id: 'sniff', grp: 'cat', price: 80, dur: 6400, lv: 3 },
  { id: 'clap', grp: 'cat', price: 100, dur: 6400, lv: 3 },
  { id: 'dance', grp: 'cat', price: 200, dur: 7400, lv: 4 },
  { id: 'ballet', grp: 'cat', price: 300, dur: 7000, lv: 4 },
  { id: 'cat05', grp: 'cat', price: 10, dur: 3500, lv: 1 },
  { id: 'cat11', grp: 'cat', price: 15, dur: 3500, lv: 1 },
  { id: 'cat07', grp: 'cat', price: 20, dur: 3500, lv: 1 },
  { id: 'cat03', grp: 'cat', price: 25, dur: 6798, lv: 1 },
  { id: 'cat02', grp: 'cat', price: 30, dur: 7000, lv: 2 },
  { id: 'cat06', grp: 'cat', price: 40, dur: 7598, lv: 2 },
  { id: 'cat09', grp: 'cat', price: 50, dur: 7998, lv: 2 },
  { id: 'cat04', grp: 'cat', price: 60, dur: 9000, lv: 2 },
  { id: 'cat08', grp: 'cat', price: 70, dur: 9000, lv: 2 },
  { id: 'cat10', grp: 'cat', price: 90, dur: 9000, lv: 3 },
  { id: 'cat14', grp: 'cat', price: 120, dur: 9000, lv: 3 },
  { id: 'cat12', grp: 'cat', price: 150, dur: 9000, lv: 3 },
  { id: 'cat13', grp: 'cat', price: 180, dur: 9000, lv: 3 },
  { id: 'cat01', grp: 'cat', price: 250, dur: 9000, lv: 4 },
  { id: 'cat15', grp: 'cat', price: 350, dur: 9000, lv: 4 },
  { id: 'ch15', grp: 'chii', price: 10, dur: 3500, lv: 1 },
  { id: 'ch17', grp: 'chii', price: 10, dur: 3500, lv: 1 },
  { id: 'ch18', grp: 'chii', price: 20, dur: 3500, lv: 1 },
  { id: 'ch08', grp: 'chii', price: 20, dur: 3500, lv: 1 },
  { id: 'ch01', grp: 'chii', price: 30, dur: 3500, lv: 2 },
  { id: 'ch09', grp: 'chii', price: 30, dur: 3500, lv: 2 },
  { id: 'ch07', grp: 'chii', price: 40, dur: 3500, lv: 2 },
  { id: 'ch04', grp: 'chii', price: 50, dur: 3732, lv: 2 },
  { id: 'ch06', grp: 'chii', price: 50, dur: 3732, lv: 2 },
  { id: 'ch14', grp: 'chii', price: 60, dur: 3864, lv: 2 },
  { id: 'ch10', grp: 'chii', price: 80, dur: 4664, lv: 3 },
  { id: 'ch03', grp: 'chii', price: 80, dur: 4798, lv: 3 },
  { id: 'ch05', grp: 'chii', price: 100, dur: 5198, lv: 3 },
  { id: 'ch11', grp: 'chii', price: 120, dur: 5332, lv: 3 },
  { id: 'ch13', grp: 'chii', price: 150, dur: 5580, lv: 3 },
  { id: 'ch12', grp: 'chii', price: 200, dur: 5600, lv: 4 },
  { id: 'ch16', grp: 'chii', price: 250, dur: 7380, lv: 4 },
  { id: 'ch02', grp: 'chii', price: 300, dur: 9000, lv: 4 }
].sort(function (a, b) { return a.grp === b.grp ? a.price - b.price : 0; });
var GIFT_IMG = {};
GIFTS.forEach(function (g) { g.thumb = g.id; GIFT_IMG[g.id] = 'img/gifts/' + g.id + '.webp'; });
function giftById(id) { for (var i = 0; i < GIFTS.length; i++) if (GIFTS[i].id === id) return GIFTS[i]; return null; }
/* 따로 띄운 채팅 창(about:blank)에서도 이미지가 보이게 절대 주소로 */
function giftSrc(k) { try { return new URL(GIFT_IMG[k], location.href).href; } catch (e) { return GIFT_IMG[k]; } }

/* 선물 고르는 칸 (후원 창 · 채팅 후원 바 공용): 위에 그룹 탭, 아래에 고른 그룹의 선물들 */
function giftGridHtml(cls, selId) {
  var sel = giftById(selId) || GIFTS[0], grp = sel.grp;
  var tabs = '<div class="gift-tabs">' + GIFT_GROUPS.map(function (t) {
    return '<button type="button" class="gift-tab' + (t.id === grp ? ' on' : '') + '" data-grp="' + t.id + '">' + t.label + '</button>';
  }).join('') + '</div>';
  return tabs + GIFTS.map(function (g) {
    return '<button type="button" class="gift-tile ' + (cls || '') + (g.id === sel.id ? ' on' : '') + '" data-gift="' + g.id + '" data-grp="' + g.grp + '"' + (g.grp !== grp ? ' style="display:none"' : '') + '>' +
      '<span class="gift-thumb"><img src="' + giftSrc(g.thumb) + '" alt="" loading="lazy"></span>' +
      '<span class="gift-price">' + CHALK_IMG + g.price + '</span></button>';
  }).join('');
}
/* 탭 누르면 그 그룹만 보이고, 그 그룹의 첫 선물이 골라져요 */
function giftTabClick(t) {
  var box = t.parentNode.parentNode, grp = t.getAttribute('data-grp'), first = null;
  box.querySelectorAll('.gift-tab').forEach(function (x) { x.classList.toggle('on', x === t); });
  box.querySelectorAll('.gift-tile').forEach(function (x) {
    var show = x.getAttribute('data-grp') === grp;
    x.style.display = show ? '' : 'none';
    if (x.classList.contains('on') && !show) x.classList.remove('on');
    if (show && !first) first = x;
  });
  if (first && !box.querySelector('.gift-tile.on')) first.classList.add('on');
  var cu = box.parentNode && box.parentNode.querySelector('#donate-custom, .lc-amt-custom'); if (cu) cu.value = '';
}
document.addEventListener('click', function (e) { var t = e.target.closest && e.target.closest('.gift-tab'); if (t && t.ownerDocument === document) giftTabClick(t); }, true);

/* ---------- 연출 ---------- */
var GIFT_CSS = '\
.gift-layer{position:fixed;inset:0;z-index:9690;pointer-events:none;overflow:hidden;display:flex;align-items:center;justify-content:center;animation:gfIn .35s ease-out both}\
.gift-layer.out{animation:gfOut .6s ease-in both}\
@keyframes gfIn{from{opacity:0}to{opacity:1}}@keyframes gfOut{to{opacity:0}}\
.gift-bg{position:absolute;inset:0}\
.gift-bg.dim{background:radial-gradient(circle at 50% 55%,rgba(40,10,60,.25),rgba(10,0,25,.72))}\
.gift-bg.rainbow{background:linear-gradient(120deg,rgba(255,94,98,.45),rgba(255,195,0,.4),rgba(76,217,100,.4),rgba(52,170,220,.45),rgba(175,82,222,.45));background-size:400% 400%;animation:gfRain 3s linear infinite}\
@keyframes gfRain{0%{background-position:0 50%}100%{background-position:400% 50%}}\
.gift-glow{position:absolute;width:min(520px,90vw);height:min(520px,90vw);border-radius:50%;background:radial-gradient(circle,rgba(255,236,150,.85),rgba(255,180,80,.35) 45%,transparent 70%);animation:gfPulse 1.2s ease-in-out infinite}\
@keyframes gfPulse{50%{transform:scale(1.12)}}\
.gift-rays{position:absolute;width:min(900px,160vw);height:min(900px,160vw);border-radius:50%;background:repeating-conic-gradient(rgba(255,230,120,.42) 0 10deg,transparent 10deg 24deg);animation:gfSpin 6s linear infinite;-webkit-mask:radial-gradient(circle,#000 20%,transparent 68%);mask:radial-gradient(circle,#000 20%,transparent 68%)}\
@keyframes gfSpin{to{transform:rotate(360deg)}}\
.gift-spot{position:absolute;top:-10%;width:34vw;height:130%;background:linear-gradient(to bottom,rgba(255,255,220,.65),rgba(255,255,200,0));clip-path:polygon(45% 0,55% 0,100% 100%,0 100%);transform-origin:50% 0;mix-blend-mode:screen}\
.gift-spot.l{left:8%;animation:gfSweepL 3.2s ease-in-out infinite}.gift-spot.r{right:8%;animation:gfSweepR 3.2s ease-in-out infinite}\
@keyframes gfSweepL{0%,100%{transform:rotate(-25deg)}50%{transform:rotate(20deg)}}@keyframes gfSweepR{0%,100%{transform:rotate(25deg)}50%{transform:rotate(-20deg)}}\
.gift-cat{position:relative;display:block;filter:drop-shadow(0 10px 18px rgba(0,0,0,.35));animation:gfPop .7s cubic-bezier(.2,1.6,.4,1) both}\
.gift-cat.bob{animation:gfPop .7s cubic-bezier(.2,1.6,.4,1) both,gfBob 1.1s ease-in-out .7s infinite}\
@keyframes gfPop{from{transform:scale(.1) rotate(-12deg);opacity:0}to{transform:scale(1);opacity:1}}\
@keyframes gfBob{50%{transform:translateY(-14px)}}\
.gift-cat.peek{position:absolute;bottom:-6px;animation:gfPeek 1s cubic-bezier(.2,1.3,.4,1) both}\
@keyframes gfPeek{from{transform:translateY(105%)}to{transform:translateY(0)}}\
.gift-row{position:relative;display:flex;align-items:flex-end;justify-content:center;gap:min(18px,2vw)}\
.gift-row .gift-cat:nth-child(2n){animation-delay:.15s,.85s}.gift-row .gift-cat:nth-child(3n){animation-delay:.3s,1s}\
.gift-parade{position:absolute;bottom:4%;left:0;display:flex;gap:40px;animation:gfParade 7s linear infinite;white-space:nowrap}\
.gift-parade img{height:min(150px,22vh)}\
@keyframes gfParade{from{transform:translateX(100vw)}to{transform:translateX(-110%)}}\
.gift-banner{position:absolute;top:9%;left:50%;transform:translateX(-50%);font-weight:900;font-size:min(46px,8vw);color:#fff;white-space:nowrap;text-shadow:0 3px 0 #d81b60,0 6px 18px rgba(0,0,0,.4);animation:gfBanner 1s cubic-bezier(.2,1.6,.4,1) both,gfWobble 1.4s ease-in-out 1s infinite}\
@keyframes gfBanner{from{transform:translateX(-50%) scale(0)}to{transform:translateX(-50%) scale(1)}}\
@keyframes gfWobble{50%{transform:translateX(-50%) scale(1.07) rotate(-2deg)}}\
.gift-banner.low{top:auto;bottom:5%;animation:gfBannerB 1s cubic-bezier(.2,1.6,.4,1) both,gfWobble 1.4s ease-in-out 1s infinite}\
.gift-banner.low2{bottom:calc(min(150px,22vh) + 7%)}\
@keyframes gfBannerB{from{transform:translateX(-50%) scale(0)}to{transform:translateX(-50%) scale(1)}}\
.gift-p{position:absolute;font-size:28px;line-height:1;will-change:transform}\
.gift-p.up{bottom:-40px;animation:gfUp linear forwards}\
.gift-p.down{top:-40px;animation:gfDown linear forwards}\
.gift-p.burst{animation:gfBurst ease-out forwards}\
@keyframes gfUp{to{transform:translate(var(--dx),-115vh) rotate(var(--rot));opacity:.2}}\
@keyframes gfDown{to{transform:translate(var(--dx),115vh) rotate(var(--rot))}}\
@keyframes gfBurst{0%{transform:translate(0,0) scale(.3);opacity:1}80%{opacity:1}100%{transform:translate(var(--dx),var(--dy)) scale(1);opacity:0}}\
.gift-conf{position:absolute;top:-20px;width:10px;height:16px;border-radius:2px;animation:gfDown linear forwards}\
.gift-tag{position:absolute;bottom:6%;left:50%;transform:translateX(-50%);background:rgba(255,255,255,.92);color:#3b2300;border-radius:99px;padding:6px 18px;font-weight:800;font-size:min(18px,4.4vw);white-space:nowrap;box-shadow:0 6px 18px rgba(0,0,0,.25)}\
';
function giftEnsureCss(doc) {
  if (doc.getElementById('gift-css')) return;
  var st = doc.createElement('style'); st.id = 'gift-css'; st.textContent = GIFT_CSS;
  (doc.head || doc.body).appendChild(st);
}
function giftR(a, b) { return a + Math.random() * (b - a); }
/* 떠오르는 하트 / 떨어지는 반짝이 / 터지는 불꽃 / 꽃가루 */
var GIFT_FX_OK = false;   /* 날아다니는 이모지 · 꽃가루는 500개 이상 후원일 때만 */
function giftParticles(layer, doc, kind, n, emojis, span) {
  if (!GIFT_FX_OK) return;
  for (var i = 0; i < n; i++) (function (i) {
    setTimeout(function () {
      if (!layer.parentNode) return;
      var p = doc.createElement('span');
      if (kind === 'conf') {
        p.className = 'gift-conf';
        p.style.background = ['#ff5e62', '#ffc300', '#4cd964', '#34aadc', '#af52de', '#ff9ff3'][i % 6];
      } else { p.className = 'gift-p ' + kind; p.textContent = emojis[i % emojis.length]; p.style.fontSize = giftR(20, 42) + 'px'; }
      var dur = kind === 'burst' ? giftR(900, 1400) : giftR(2600, 4600);
      p.style.left = giftR(2, 96) + '%';
      p.style.setProperty('--dx', giftR(-120, 120) + 'px');
      p.style.setProperty('--rot', giftR(-540, 540) + 'deg');
      p.style.animationDuration = dur + 'ms';
      layer.appendChild(p);
      setTimeout(function () { p.remove(); }, dur + 50);
    }, giftR(0, span));
  })(i);
}
/* 불꽃놀이: 한 점에서 사방으로 */
function giftFirework(layer, doc) {
  var cx = giftR(15, 85), cy = giftR(15, 55), cols = ['✨', '💥', '⭐', '💖', '🎇'];
  for (var i = 0; i < 16; i++) {
    var p = doc.createElement('span'), a = i / 16 * Math.PI * 2, d = giftR(90, 170);
    p.className = 'gift-p burst'; p.textContent = cols[i % cols.length];
    p.style.left = cx + '%'; p.style.top = cy + '%'; p.style.fontSize = '22px';
    p.style.setProperty('--dx', Math.cos(a) * d + 'px'); p.style.setProperty('--dy', Math.sin(a) * d + 'px');
    p.style.animationDuration = '1200ms';
    layer.appendChild(p);
    (function (p) { setTimeout(function () { p.remove(); }, 1300); })(p);
  }
}
function giftCat(doc, key, size, cls) {
  var im = doc.createElement('img');
  im.src = giftSrc(key); im.className = 'gift-cat ' + (cls || '');
  im.style.width = size; im.alt = '';
  return im;
}

/* 방송 후원 알림처럼: 알림 위에 뜨는 움짤 (비쌀수록 크게) */
function giftAlertImg(g) {
  var px = Math.round(Math.min(340, 150 + Math.log10(g.price / 10 + 1) * 90));
  if (g.id === 'dance') px = Math.round(px * 1.5);           /* 그림 속 고양이가 작아서 크게 */
  return '<img class="da-gift" src="' + giftSrc(g.thumb) + '" style="width:min(' + px + 'px,62vw)" alt="">';
}
function giftPlay(id, host, label, fxOnly, amount) {
  GIFT_FX_OK = (amount || 0) >= 500;
  var g = giftById(id); if (!g) return 0;
  host = host || document.body;
  var doc = host.ownerDocument || document;
  giftEnsureCss(doc);
  var L = doc.createElement('div'); L.className = 'gift-layer';
  var add = function (el) { L.appendChild(el); return el; };
  var div = function (cls) { var d = doc.createElement('div'); d.className = cls; return d; };
  /* 비쌀수록(lv) 빛 · 햇살 · 꽃가루가 더해져요. 테두리는 씌우지 않아요 */
  var size = ['min(240px,55vw)', 'min(280px,62vw)', 'min(330px,72vw)', 'min(380px,84vw)'][g.lv - 1];
  var emo = g.grp === 'chii' ? ['💗', '✨', '🎵', '🌸'] : ['💗', '🐾', '✨', '💕'];
  if (g.lv >= 4) add(div('gift-rays'));
  if (g.lv >= 3) add(div('gift-glow'));
  if (!fxOnly) add(giftCat(doc, g.thumb, size, g.lv >= 2 ? 'bob' : ''));
  giftParticles(L, doc, 'up', 8 + g.lv * 8, emo, g.dur - 1500);
  if (g.lv >= 3) giftParticles(L, doc, 'down', 10 * g.lv, ['✨', '⭐'], g.dur - 1500);
  if (g.lv >= 4) giftParticles(L, doc, 'conf', 30, null, g.dur - 2000);
  if (label) add(div('gift-tag')).textContent = label;
  host.appendChild(L);
  setTimeout(function () { L.classList.add('out'); }, g.dur - 600);
  setTimeout(function () { L.remove(); }, g.dur);
  return g.dur;
}

/* 분필만 / 사진 · 영상 후원이 500개 이상이면 축하 이모지가 날아다녀요 */
function giftCelebrate(host, amount, ms) {
  if ((amount || 0) < 500) return;
  host = host || document.body; var doc = host.ownerDocument || document; giftEnsureCss(doc);
  var L = doc.createElement('div'); L.className = 'gift-layer'; host.appendChild(L);
  GIFT_FX_OK = true;
  var big = amount >= 3000, n = big ? 70 : amount >= 1000 ? 45 : 28;
  giftParticles(L, doc, 'up', n, ['💖', '🎉', '✨', '🖍️', '⭐', '💸'], (ms || 5000) - 1500);
  giftParticles(L, doc, 'conf', big ? 120 : 50, null, (ms || 5000) - 1500);
  if (big) for (var i = 0; i < 6; i++) setTimeout(function () { if (L.parentNode) giftFirework(L, doc); }, 400 + i * 700);
  setTimeout(function () { L.classList.add('out'); }, (ms || 5000) - 600);
  setTimeout(function () { L.remove(); }, ms || 5000);
}
