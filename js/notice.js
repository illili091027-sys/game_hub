/* 📢 공지사항 + 관리자 전체 메시지
   - 서버 GET /api/notice → { notice: 지금 떠 있는 전체 메시지, notices: 공지 목록 }
   - 안 읽은 공지가 있으면 📢 버튼에 빨간 점
   - 전체 메시지: 일반은 위쪽 띠, 중요는 가운데 창. 닫으면 다시 안 떠요 */
var NT = { notices: [], notice: null, open: false, timer: null, sel: null };

function ntServer() {
  var u = (typeof cloudServerUrl !== 'undefined' && cloudServerUrl) ||
    (typeof loadSavedServerUrl === 'function' ? loadSavedServerUrl() : '') ||
    (typeof ACC_DEFAULT_SERVER !== 'undefined' ? ACC_DEFAULT_SERVER : '');
  return String(u || '').trim().replace(/\/+$/, '');
}
function ntRead() { try { return JSON.parse(localStorage.getItem('gamehub_notice_read') || '{}') || {}; } catch (e) { return {}; } }
function ntReadSave(r) { try { localStorage.setItem('gamehub_notice_read', JSON.stringify(r)); } catch (e) {} }
function ntEsc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
function ntDate(t) { var d = new Date(t); return (d.getMonth() + 1) + '월 ' + d.getDate() + '일'; }

function ntFetch() {
  var sv = ntServer(); if (!sv) return Promise.resolve(null);
  var h = {}; if (/ngrok/i.test(sv)) h['ngrok-skip-browser-warning'] = '1';
  return fetch(sv + '/api/notice', { cache: 'no-store', headers: h })
    .then(function (r) { return r.ok ? r.json() : null; })
    .then(function (j) {
      if (!j) return null;
      NT.loaded = true;
      NT.notices = (j.notices || []).slice().sort(function (a, b) { return (b.pin ? 1 : 0) - (a.pin ? 1 : 0) || b.at - a.at; });
      NT.notice = j.notice || null;
      ntDot(); ntShowBroadcast();
      if (NT.open) ntRender();
      return j;
    }).catch(function () { return null; });
}
function ntUnread() { var r = ntRead(); return NT.notices.filter(function (n) { return !r[n.id] || (n.edited && r[n.id] < n.edited); }).length; }
function ntDot() {
  var d = document.getElementById('nt-dot'), n = ntUnread();
  if (d) { d.style.display = n ? '' : 'none'; d.textContent = n > 9 ? '9+' : n ? String(n) : ''; }
}

/* ---------- 전체 메시지 ---------- */
function ntShowBroadcast() {
  var n = NT.notice, bar = document.getElementById('nt-bar'), pop = document.getElementById('nt-pop');
  var seen = ntRead()['b:' + (n && n.id)];
  if (!n || seen) { if (bar) bar.style.display = 'none'; if (pop) pop.style.display = 'none'; return; }
  if (n.level === 'important') {
    if (bar) bar.style.display = 'none';
    if (pop && pop.getAttribute('data-id') !== n.id) {
      pop.setAttribute('data-id', n.id);
      pop.innerHTML = '<div class="nt-pop-card"><div class="nt-pop-head">📢 관리자 메시지</div><div class="nt-pop-text">' + ntEsc(n.text).replace(/\n/g, '<br>') + '</div>' +
        '<button class="btn btn-primary" onclick="ntCloseBroadcast()">확인했어요</button></div>';
      pop.style.display = 'flex';
      try { if (typeof playJoinSound === 'function') playJoinSound(); } catch (e) {}
    }
  } else if (bar) {
    if (bar.getAttribute('data-id') !== n.id) {
      bar.setAttribute('data-id', n.id);
      bar.innerHTML = '<span class="nt-bar-ic">📢</span><span class="nt-bar-text">' + ntEsc(n.text) + '</span><button class="nt-bar-x" onclick="ntCloseBroadcast()" title="닫기">✕</button>';
      try { if (typeof playJoinSound === 'function') playJoinSound(); } catch (e) {}
    }
    bar.style.display = 'flex';
  }
}
function ntCloseBroadcast() {
  if (NT.notice) { var r = ntRead(); r['b:' + NT.notice.id] = Date.now(); ntReadSave(r); }
  var bar = document.getElementById('nt-bar'), pop = document.getElementById('nt-pop');
  if (bar) bar.style.display = 'none'; if (pop) pop.style.display = 'none';
}

/* ---------- 공지 창 ---------- */
function ntOpen(v) {
  NT.open = v !== false; NT.sel = null;
  var m = document.getElementById('nt-modal'); if (!m) return;
  m.style.display = NT.open ? 'flex' : 'none';
  if (NT.open) { ntRender(); ntFetch(); }
}
function ntPick(id) {
  NT.sel = NT.sel === id ? null : id;
  if (NT.sel) { var r = ntRead(); r[id] = Date.now(); ntReadSave(r); ntDot(); }
  ntRender();
}
function ntReadAll() { var r = ntRead(); NT.notices.forEach(function (n) { r[n.id] = Date.now(); }); ntReadSave(r); ntDot(); ntRender(); }
function ntRender() {
  var m = document.getElementById('nt-modal'); if (!m) return;
  var r = ntRead(), body;
  if (!NT.loaded) body = typeof skel === 'function' ? skel('list', 4) : '<div class="nt-empty">불러오는 중…</div>';
  else if (!NT.notices.length) body = '<div class="nt-empty">📭 아직 공지가 없어요</div>';
  else body = NT.notices.map(function (n) {
    var unread = !r[n.id] || (n.edited && r[n.id] < n.edited), on = NT.sel === n.id;
    return '<div class="nt-item' + (on ? ' on' : '') + '"><button class="nt-row" onclick="ntPick(\'' + n.id + '\')">' +
      (unread ? '<i class="nt-new"></i>' : '') + (n.pin ? '<span class="nt-pin">📌</span>' : '') +
      '<span class="nt-title">' + ntEsc(n.title) + '</span><span class="nt-date">' + ntDate(n.at) + '</span></button>' +
      (on ? '<div class="nt-body">' + (n.text ? ntEsc(n.text).replace(/\n/g, '<br>') : '<i>내용 없음</i>') + '</div>' : '') + '</div>';
  }).join('');
  m.innerHTML = '<div class="nt-card"><div class="nt-head"><b>📢 공지사항</b><span class="hw-spacer"></span>' +
    (ntUnread() ? '<button class="btn btn-ghost" onclick="ntReadAll()">모두 읽음</button>' : '') +
    '<button class="btn btn-ghost" onclick="ntOpen(false)">닫기 ✕</button></div><div class="nt-list">' + body + '</div></div>';
}

function ntInit() {
  if (NT.inited) return; NT.inited = true;
  var b = document.createElement('div'); b.id = 'nt-bar'; b.className = 'nt-bar'; b.style.display = 'none'; document.body.appendChild(b);
  var p = document.createElement('div'); p.id = 'nt-pop'; p.className = 'nt-pop'; p.style.display = 'none'; document.body.appendChild(p);
  var m = document.createElement('div'); m.id = 'nt-modal'; m.className = 'nt-modal'; m.style.display = 'none';
  m.addEventListener('click', function (e) { if (e.target === m) ntOpen(false); });
  document.body.appendChild(m);
  ntDot();
  ntFetch();
  NT.timer = setInterval(function () { if (!document.hidden) ntFetch(); }, 20000);
  document.addEventListener('visibilitychange', function () { if (!document.hidden) ntFetch(); });
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', ntInit); else setTimeout(ntInit, 0);
