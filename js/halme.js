/* 💃 할매 스텝 — games/halme 폴더의 리듬 게임을 게임판 안에서 열어요 (iframe) */
function startHalmeGame() {
  var f = document.getElementById('hm-frame'); if (!f) return;
  f.src = 'games/halme/index.html?v=1215c';
  var n = document.getElementById('hm-note'); if (n) n.textContent = '';
  setTimeout(function () { try { f.focus(); } catch (e) {} }, 300);
}
function stopHalmeGame() {
  var f = document.getElementById('hm-frame');
  if (f && f.getAttribute('src')) f.src = 'about:blank';   /* 나가면 노래도 멈춰요 */
}
/* 한 판 끝나면 등급에 따라 분필 */
window.addEventListener('message', function (e) {
  var d = e.data; if (!d || d.hubGame !== 'halme') return;
  var g = String(d.grade || ''), amt = g.indexOf('S') === 0 ? 10 : g === 'A' ? 6 : g === 'B' ? 4 : g === 'C' ? 2 : 0;
  if (amt && typeof soloCoin === 'function') {
    var got = soloCoin(amt, '할매 스텝 ' + g + ' 등급');
    var n = document.getElementById('hm-note'); if (n && got) n.textContent = '🧀 분필 ' + got + '개 받았어요 (' + g + ' 등급)';
  }
});
