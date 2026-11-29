/* ✨ 캔버스 게임 다듬기 도구
   PL.finish(ctx, 세기)  : 화면 마지막에 덮는 은은한 빛(위쪽) + 가장자리 그늘. 같은 크기면 저장해 두고 다시 써요.
   PL.shadow(ctx, x, y, rx, ry, a) : 캐릭터 · 물건 발밑 그림자 (부드럽게 퍼지는 타원)
   PL.gloss(ctx, x, y, w, h, r)    : 윗면 반짝임 */
window.PL = (function () {
  var cache = {};
  function finish(ctx, k) {
    var w = ctx.canvas.width, h = ctx.canvas.height; k = k == null ? 1 : k;
    if (!w || !h) return;
    var key = w + 'x' + h + ':' + k, cv = cache[key];
    if (!cv) {
      cv = document.createElement('canvas'); cv.width = w; cv.height = h;
      var x = cv.getContext('2d');
      var top = x.createLinearGradient(0, 0, 0, h * 0.5);
      top.addColorStop(0, 'rgba(255,250,235,' + 0.14 * k + ')'); top.addColorStop(1, 'rgba(255,250,235,0)');
      x.fillStyle = top; x.fillRect(0, 0, w, h);
      var v = x.createRadialGradient(w / 2, h * 0.48, Math.min(w, h) * 0.35, w / 2, h * 0.48, Math.hypot(w, h) * 0.62);
      v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(20,10,0,' + 0.22 * k + ')');
      x.fillStyle = v; x.fillRect(0, 0, w, h);
      cache[key] = cv;
    }
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; ctx.drawImage(cv, 0, 0, w, h); ctx.restore();
  }
  function shadow(ctx, x, y, rx, ry, a) {
    var g = ctx.createRadialGradient(x, y, 0, x, y, rx);
    g.addColorStop(0, 'rgba(0,0,0,' + (a == null ? 0.25 : a) + ')'); g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.save(); ctx.translate(x, y); ctx.scale(1, ry / rx); ctx.translate(-x, -y);
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, rx, 0, 6.2832); ctx.fill(); ctx.restore();
  }
  function gloss(ctx, x, y, w, h, r) {
    var g = ctx.createLinearGradient(0, y, 0, y + h);
    g.addColorStop(0, 'rgba(255,255,255,.45)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.save(); ctx.fillStyle = g; ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(x, y, w, h, r || 0); else ctx.rect(x, y, w, h);
    ctx.fill(); ctx.restore();
  }
  return { finish: finish, shadow: shadow, gloss: gloss };
})();
