/* 🦴 스켈레톤 화면: 내용을 불러오는 동안 회색 모양이 반짝이며 자리를 잡아줘요
   skel('list', 4)  : 동그라미 + 두 줄 (사용자·기록 목록)
   skel('rows', 4)  : 한 줄짜리 목록
   skel('cards', 6) : 카드 칸
   skel('block')    : 큰 네모 하나 (사진·그림 자리)
   skel('form')     : 입력칸 두세 개 + 버튼 */
function skel(kind, n) {
  n = n || 3; var h = '', i;
  if (kind === 'list') for (i = 0; i < n; i++) h += '<div class="sk-row"><i class="skb sk-av"></i><div class="sk-lines"><i class="skb sk-l1" style="width:' + (48 + (i * 17) % 35) + '%"></i><i class="skb sk-l2" style="width:' + (28 + (i * 23) % 40) + '%"></i></div></div>';
  else if (kind === 'rows') for (i = 0; i < n; i++) h += '<i class="skb sk-line" style="width:' + (60 + (i * 19) % 38) + '%"></i>';
  else if (kind === 'cards') { h += '<div class="sk-cards">'; for (i = 0; i < n; i++) h += '<div class="skb sk-card"></div>'; h += '</div>'; }
  else if (kind === 'block') h = '<div class="skb sk-block"></div>';
  else if (kind === 'form') h = '<i class="skb sk-input"></i><i class="skb sk-input"></i><i class="skb sk-btn"></i>';
  return '<div class="skel" aria-busy="true" aria-label="불러오는 중">' + h + '</div>';
}
/* 처음 켤 때: 화면이 다 준비될 때까지 홈 모양 스켈레톤 */
(function () {
  function hide() { var b = document.getElementById('boot-skel'); if (!b) return; b.classList.add('gone'); setTimeout(function () { if (b.parentNode) b.parentNode.removeChild(b); }, 400); }
  if (document.readyState === 'complete') setTimeout(hide, 50); else window.addEventListener('load', function () { setTimeout(hide, 120); });
  setTimeout(hide, 8000);   /* 혹시 뭔가 늦어도 8초 뒤엔 치워요 */
})();
