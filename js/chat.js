/* ---------------- 공용 채팅: 말풍선(좌/우) · 링크 · 파일 업로드 · 위젯 드래그 ---------------- */
/* 오른쪽 채팅 위젯(core.js의 group*)과 0번 채널 라운지(channels.js)가 같은 화면 그리기/전송 코드를
   같이 씁니다.
   - 내 메시지는 오른쪽(노란 말풍선), 다른 사람 메시지는 왼쪽(프로필 동그라미 + 이름 + 말풍선).
     같은 사람이 2분 안에 연달아 보내면 이름/프로필을 한 번만 보여주고, 시간은 그 묶음의 마지막
     말풍선 옆에만 표시합니다. 날짜가 바뀌면 가운데에 날짜 구분선이 들어갑니다.
   - http(s):// 또는 www. 로 시작하는 글자는 자동으로 링크가 되어 누르면 새 탭에서 열립니다.
   - 파일/사진: 메시지 목록과 따로 roomKey('cfile_'+파일id) 에 저장하고(서버 요청 한 번에 1MB
     제한이 있어서 파일은 700KB까지), 메시지에는 파일 id만 넣습니다. 사진은 올리기 전에 자동으로
     줄여서(최대 1280px) 용량을 아낍니다. 오래된 메시지가 밀려나면 그 파일도 같이 지웁니다. */
var CHAT_MAX_FILE_BYTES = 700 * 1024;
var CHAT_MAX_MESSAGES = 60;
var CHAT_MAX_TEXT = 500;
var CHAT_FILE_CACHE = {};
var CHAT_FILE_LOADING = {};
var CHAT_AVATAR_COLORS = ['#F2C744', '#6FC3DF', '#F2836B', '#B79CE8', '#6FC364', '#E89CC8', '#F2A65A', '#7FD8BE'];
var CHAT_WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];

function chatFileKey(fid) { return roomKeyBase('cfile_' + fid); }
function chatNewId() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 8); }

function chatAvatarColor(pid) {
  var h = 0;
  String(pid || '').split('').forEach(function (c) { h = (h * 31 + c.charCodeAt(0)) >>> 0; });
  return CHAT_AVATAR_COLORS[h % CHAT_AVATAR_COLORS.length];
}

function chatFmtTime(ts) {
  var d = new Date(ts);
  var h = d.getHours();
  var m = d.getMinutes();
  return (h < 12 ? '오전 ' : '오후 ') + (h % 12 || 12) + ':' + (m < 10 ? '0' : '') + m;
}
function chatDayKey(ts) { var d = new Date(ts); return d.getFullYear() + '-' + d.getMonth() + '-' + d.getDate(); }
function chatDayLabel(ts) {
  var d = new Date(ts);
  return d.getFullYear() + '년 ' + (d.getMonth() + 1) + '월 ' + d.getDate() + '일 ' + CHAT_WEEKDAYS[d.getDay()] + '요일';
}
function chatFmtSize(n) {
  if (n < 1024) return n + 'B';
  if (n < 1024 * 1024) return Math.round(n / 1024) + 'KB';
  return (n / 1024 / 1024).toFixed(1) + 'MB';
}

/* 글자를 안전하게 이스케이프한 뒤 주소처럼 생긴 부분만 링크로 바꿉니다. 따옴표/꺾쇠는 주소에
   포함하지 않아서 href 속성 밖으로 새어나가지 않고, http/https 주소만 링크가 됩니다. */
function chatLinkify(text) {
  return esc(text).replace(/(https?:\/\/[^\s<>"']+|www\.[^\s<>"']+)/gi, function (url) {
    var trail = '';
    var m = url.match(/[).,!?:]+$/);
    if (m) { trail = m[0]; url = url.slice(0, -trail.length); }
    var href = /^www\./i.test(url) ? 'https://' + url : url;
    return '<a class="cmsg-link" href="' + href + '" target="_blank" rel="noopener noreferrer">' + url + '</a>' + trail;
  });
}

function chatFileIcon(name, mime) {
  var ext = (String(name).split('.').pop() || '').toLowerCase();
  if (/^image\//.test(mime)) return '🖼️';
  if (/^video\//.test(mime)) return '🎬';
  if (/^audio\//.test(mime)) return '🎵';
  if (ext === 'pdf') return '📕';
  if (/^(zip|rar|7z|tar|gz)$/.test(ext)) return '🗜️';
  if (/^(ppt|pptx|key)$/.test(ext)) return '📊';
  if (/^(xls|xlsx|csv)$/.test(ext)) return '📗';
  if (/^(doc|docx|hwp|hwpx|txt)$/.test(ext)) return '📝';
  return '📄';
}

function chatBubbleInner(m) {
  if (m.type === 'file') {
    if (m.isImage) {
      var cached = CHAT_FILE_CACHE[m.fileId];
      var iw = m.iw || (cached && cached.iw), ih = m.ih || (cached && cached.ih);
      var ratio = iw && ih ? ' style="aspect-ratio:' + iw + '/' + ih + '"' : '';
      return '<div class="cmsg-img' + (ratio ? ' sized' : '') + '" data-fid="' + esc(m.fileId) + '"' + ratio + '>' +
        (cached ? '<img src="' + cached.data + '" alt="' + esc(m.fname) + '" />' : '<div class="cmsg-img-loading">' + (typeof skel === 'function' ? skel('block') : '🖼️ 사진 불러오는 중...') + '</div>') +
        '</div>';
    }
    return '<button type="button" class="cmsg-file" data-fid="' + esc(m.fileId) + '">' +
      '<span class="cmsg-file-icon">' + chatFileIcon(m.fname, m.fmime) + '</span>' +
      '<span class="cmsg-file-meta"><span class="cmsg-file-name">' + esc(m.fname) + '</span>' +
      '<span class="cmsg-file-size">' + chatFmtSize(m.fsize || 0) + ' · 눌러서 저장</span></span>' +
      '</button>';
  }
  if (m.type === 'pending') {
    return '<div class="cmsg-pending">⏳ ' + esc(m.fname) + ' 올리는 중...</div>';
  }
  return chatLinkify(m.text || '');
}

/* tracker: 채팅창마다 하나씩 갖는 상태 객체 { lastSig, pending: [] } - 같은 내용이면 다시 안 그립니다.
   예전엔 메시지 "개수"만 비교해서, 개수가 상한(50개)에 걸린 뒤로는 새 메시지가 와도 화면이 안 바뀌는
   문제가 있었는데, 이제는 마지막 메시지 id까지 같이 비교합니다. */
function chatRenderInto(el, messages, tracker, emptyText) {
  if (!el) return;
  messages = messages.filter(chatVisible);
  var all = messages.concat(tracker.pending || []);
  var last = all[all.length - 1];
  /* 수정/삭제도 화면에 반영되도록 각 메시지의 id+수정번호+삭제여부로 비교 */
  var sig = all.map(function (m) { return m.id + (m.ev ? '~' + m.ev : '') + (m.del ? 'x' : ''); }).join(',');
  if (sig === tracker.lastSig) return;
  var firstRender = tracker.lastSig == null;
  var prevLastId = tracker.lastId;
  tracker.lastSig = sig;
  tracker.lastId = last ? last.id : '';
  chatWatchScroll(el, tracker);
  if (firstRender) tracker.stick = true;
  var nearBottom = tracker.stick !== false;
  if (!all.length) {
    el.innerHTML = '<div class="cmsg-empty">' + esc(emptyText || '아직 대화가 없어요. 첫 메시지를 남겨보세요!') + '</div>';
    return;
  }
  var html = '';
  all.forEach(function (m, i) {
    var prev = all[i - 1];
    var next = all[i + 1];
    var mine = m.pid === myPlayerId;
    if (!prev || chatDayKey(prev.ts) !== chatDayKey(m.ts)) {
      html += '<div class="cmsg-day"><span>' + chatDayLabel(m.ts) + '</span></div>';
      prev = null;
    }
    var cont = prev && prev.pid === m.pid && (m.ts - prev.ts < 120000);
    var sameMinuteNext = next && next.pid === m.pid && chatDayKey(next.ts) === chatDayKey(m.ts) &&
      Math.floor(next.ts / 60000) === Math.floor(m.ts / 60000);
    var editedHtml = m.edited && !m.del ? '<span class="cmsg-edited">수정됨</span>' : '';
    var timeHtml = (sameMinuteNext && !editedHtml) ? '' : '<span class="cmsg-time">' + editedHtml + (sameMinuteNext || m.type === 'pending' ? '' : chatFmtTime(m.ts)) + '</span>';
    var isMedia = m.type === 'file' && !m.del;
    var inner = m.del ? '<span class="cmsg-deleted">🚫 삭제된 메시지예요</span>' : chatBubbleInner(m);
    var wh = m.to && !m.del ? '<span class="cmsg-wh">🤫 ' + (mine ? esc(m.toName || '') + '님에게 귓속말' : '나에게 귓속말') + '</span>' : '';
    var bubble = '<div class="cmsg-bubble' + (isMedia ? ' media' : '') + (m.del ? ' deleted' : '') + (m.to ? ' whisper' : '') + '">' + wh + inner + '</div>';
    if (mine) {
      var canMenu = !m.del && m.type !== 'pending';
      var more = canMenu ? '<button type="button" class="cmsg-more" data-mid="' + esc(m.id) + '" title="수정/삭제">⋯</button>' : '';
      html += '<div class="cmsg mine' + (cont ? ' cont' : '') + '"' + (canMenu ? ' data-mid="' + esc(m.id) + '" data-kind="' + (m.type === 'file' ? 'file' : 'text') + '"' : '') + '><div class="cmsg-line">' + more + timeHtml + bubble + '</div></div>';
    } else {
      var initial = esc((m.name || '?').trim().charAt(0) || '?');
      html += '<div class="cmsg other' + (cont ? ' cont' : '') + '">' +
        (cont ? '<div class="cmsg-avatar ghost"></div>' : '<div class="cmsg-avatar" style="background:' + chatAvatarColor(m.pid) + '">' + initial + '</div>') +
        '<div class="cmsg-body">' + (cont ? '' : '<div class="cmsg-name">' + esc(m.name || '') + '</div>') +
        '<div class="cmsg-line">' + bubble + timeHtml + '</div></div></div>';
    }
  });
  el.innerHTML = html;
  chatHydrateImages(el);
  var newMineAtEnd = last && last.pid === myPlayerId && last.id !== prevLastId;
  if (nearBottom || newMineAtEnd) chatScrollBottom(el, tracker);
}

/* 맨 아래를 보고 있었는지 기억해 둡니다. 사진이 늦게 불러와져서 높이가 늘어나도
   '맨 아래 보는 중'이면 계속 맨 아래로 따라 내려가요. (사진 때문에 채팅이 멈춘 것처럼 보이던 문제 수정) */
function chatScrollBottom(el, tracker) {
  el.scrollTop = el.scrollHeight;
  if (tracker) tracker.stick = true;
  requestAnimationFrame(function () { if (!tracker || tracker.stick) el.scrollTop = el.scrollHeight; });
}
function chatWatchScroll(el, tracker) {
  if (el._chatTracker === tracker) return;
  el._chatTracker = tracker;
  if (el._chatWatched) return;
  el._chatWatched = true;
  el.addEventListener('scroll', function () {
    var tr = el._chatTracker;
    if (tr) tr.stick = el.scrollHeight - el.scrollTop - el.clientHeight < 120;
  }, { passive: true });
  /* 사진(img)이 다 불러와지면(load는 버블링이 안 돼서 capture로 받음) 맨 아래로 */
  el.addEventListener('load', function (e) {
    if (e.target && e.target.tagName === 'IMG') {
      var tr = el._chatTracker;
      if (tr && tr.stick) el.scrollTop = el.scrollHeight;
    }
  }, true);
}

function chatLoadFile(fid) {
  if (CHAT_FILE_CACHE[fid]) return Promise.resolve(CHAT_FILE_CACHE[fid]);
  if (CHAT_FILE_LOADING[fid]) return CHAT_FILE_LOADING[fid];
  CHAT_FILE_LOADING[fid] = DBget(chatFileKey(fid)).then(function (f) {
    delete CHAT_FILE_LOADING[fid];
    if (f && f.data) CHAT_FILE_CACHE[fid] = f;
    return f;
  });
  return CHAT_FILE_LOADING[fid];
}

function chatHydrateImages(el) {
  el.querySelectorAll('.cmsg-img[data-fid]').forEach(function (box) {
    if (box.querySelector('img')) return;
    var fid = box.getAttribute('data-fid');
    chatLoadFile(fid).then(function (f) {
      if (!box.isConnected) return;
      if (!f || !f.data) { box.innerHTML = '<div class="cmsg-img-loading">사진이 만료됐어요</div>'; return; }
      var img = document.createElement('img');
      img.alt = f.name || '';
      img.onload = function () { f.iw = img.naturalWidth; f.ih = img.naturalHeight; };
      img.src = f.data;
      box.innerHTML = '';
      box.appendChild(img);
    });
  });
}

function chatDataUrlToBlob(dataUrl) {
  var parts = dataUrl.split(',');
  var mime = (parts[0].match(/data:([^;]+)/) || [])[1] || 'application/octet-stream';
  var bin = atob(parts[1] || '');
  var arr = new Uint8Array(bin.length);
  for (var i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
  return new Blob([arr], { type: mime });
}

function chatDownload(fid) {
  chatLoadFile(fid).then(function (f) {
    if (!f || !f.data) { alert('파일을 찾을 수 없어요. (서버가 다시 켜지면 예전 파일은 사라져요)'); return; }
    var url = URL.createObjectURL(chatDataUrlToBlob(f.data));
    var a = document.createElement('a');
    a.href = url;
    a.download = f.name || 'file';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
  });
}

function chatOpenLightbox(src, name) {
  var box = document.getElementById('chat-lightbox');
  if (!box) {
    box = document.createElement('div');
    box.id = 'chat-lightbox';
    box.className = 'chat-lightbox';
    box.innerHTML = '<img alt="" /><div class="chat-lightbox-bar"><span class="chat-lightbox-name"></span><button type="button" class="btn btn-ghost" data-act="close">닫기 ✕</button></div>';
    box.addEventListener('click', function (e) {
      if (e.target === box || (e.target.getAttribute && e.target.getAttribute('data-act') === 'close')) box.style.display = 'none';
    });
    document.body.appendChild(box);
  }
  box.querySelector('img').src = src;
  box.querySelector('.chat-lightbox-name').textContent = name || '';
  box.style.display = 'flex';
}

/* 메시지 영역 하나에 클릭(사진 크게 보기/파일 저장)과 파일 끌어다 놓기를 연결합니다. */
function chatBindMessageArea(el, onDropFiles, getKey, onChanged) {
  if (!el || el.getAttribute('data-chat-bound')) return;
  el.setAttribute('data-chat-bound', '1');
  if (getKey) {
    /* 내 메시지: ⋯ 버튼, 오른쪽 클릭, 길게 누르기 → 수정/삭제 메뉴 */
    var openFor = function (row, x, y) {
      if (!row) return;
      chatOpenMsgMenu(row, x, y, getKey(), onChanged);
    };
    el.addEventListener('contextmenu', function (e) {
      var row = e.target.closest && e.target.closest('.cmsg.mine[data-mid]');
      if (!row) return;
      e.preventDefault();
      openFor(row, e.clientX, e.clientY);
    });
    var lpTimer = null, lpX = 0, lpY = 0;
    el.addEventListener('touchstart', function (e) {
      var row = e.target.closest && e.target.closest('.cmsg.mine[data-mid] .cmsg-bubble');
      if (!row || !e.touches[0]) return;
      lpX = e.touches[0].clientX; lpY = e.touches[0].clientY;
      clearTimeout(lpTimer);
      lpTimer = setTimeout(function () { openFor(row.closest('.cmsg'), lpX, lpY); }, 550);
    }, { passive: true });
    var cancelLp = function () { clearTimeout(lpTimer); };
    el.addEventListener('touchend', cancelLp);
    el.addEventListener('touchmove', function (e) {
      if (e.touches[0] && Math.abs(e.touches[0].clientX - lpX) + Math.abs(e.touches[0].clientY - lpY) > 10) cancelLp();
    }, { passive: true });
  }
  el.addEventListener('click', function (e) {
    var moreBtn = e.target.closest && e.target.closest('.cmsg-more');
    if (moreBtn && getKey) {
      var r = moreBtn.getBoundingClientRect();
      chatOpenMsgMenu(moreBtn.closest('.cmsg'), r.left, r.bottom, getKey(), onChanged);
      return;
    }
    var img = e.target.closest && e.target.closest('.cmsg-img img');
    if (img) { chatOpenLightbox(img.src, img.alt); return; }
    var fileBtn = e.target.closest && e.target.closest('.cmsg-file');
    if (fileBtn) chatDownload(fileBtn.getAttribute('data-fid'));
  });
  el.addEventListener('dragover', function (e) {
    if (!e.dataTransfer || Array.prototype.indexOf.call(e.dataTransfer.types || [], 'Files') === -1) return;
    e.preventDefault();
    el.classList.add('drop-hover');
  });
  el.addEventListener('dragleave', function () { el.classList.remove('drop-hover'); });
  el.addEventListener('drop', function (e) {
    el.classList.remove('drop-hover');
    if (!e.dataTransfer || !e.dataTransfer.files || !e.dataTransfer.files.length) return;
    e.preventDefault();
    onDropFiles(e.dataTransfer.files);
  });
}

/* ---------------- 내 메시지 수정 / 삭제 ---------------- */
function chatUpdateMessage(key, id, fn) {
  return DBget(key).then(function (state) {
    if (!state || !state.messages) return false;
    var m = null;
    for (var i = 0; i < state.messages.length; i++) if (state.messages[i].id === id) { m = state.messages[i]; break; }
    if (!m || m.pid !== myPlayerId || m.del) return false;
    fn(m);
    return DBset(key, state).then(function () { return true; });
  });
}

function chatEditMessage(key, id, text) {
  text = String(text || '').trim().slice(0, CHAT_MAX_TEXT);
  if (!text) return Promise.resolve(false);
  return chatUpdateMessage(key, id, function (m) {
    m.text = text;
    m.edited = true;
    m.ev = (m.ev || 0) + 1;
  });
}

function chatDeleteMessage(key, id) {
  return chatUpdateMessage(key, id, function (m) {
    if (m.type === 'file' && m.fileId) { DBset(chatFileKey(m.fileId), null); delete CHAT_FILE_CACHE[m.fileId]; }
    m.del = true;
    m.text = '';
    m.type = 'text';
    delete m.fileId; delete m.fname; delete m.fsize; delete m.fmime; delete m.isImage;
  });
}

function chatCloseMsgMenu() {
  var mm = document.getElementById('chat-msg-menu');
  if (mm) mm.style.display = 'none';
}

function chatOpenMsgMenu(row, x, y, key, onChanged) {
  if (!row || !key) return;
  var id = row.getAttribute('data-mid');
  var kind = row.getAttribute('data-kind');
  var menu = document.getElementById('chat-msg-menu');
  if (!menu) {
    menu = document.createElement('div');
    menu.id = 'chat-msg-menu';
    menu.className = 'chat-msg-menu';
    document.body.appendChild(menu);
    document.addEventListener('pointerdown', function (e) {
      if (menu.style.display !== 'none' && !menu.contains(e.target)) chatCloseMsgMenu();
    }, true);
  }
  menu.innerHTML = (kind === 'text' ? '<button type="button" data-act="edit">✏️ 수정</button>' : '') +
    '<button type="button" data-act="del" class="danger">🗑️ 삭제</button>';
  menu.style.display = 'flex';
  var mw = menu.offsetWidth, mh = menu.offsetHeight;
  menu.style.left = Math.max(6, Math.min(window.innerWidth - mw - 6, x - mw / 2)) + 'px';
  menu.style.top = Math.max(6, Math.min(window.innerHeight - mh - 6, y + 6)) + 'px';
  menu.onclick = function (e) {
    var act = e.target.getAttribute && e.target.getAttribute('data-act');
    if (!act) return;
    chatCloseMsgMenu();
    var done = function () { if (onChanged) onChanged(); };
    if (act === 'del') {
      chatConfirmBox('이 메시지를 삭제할까요?', '삭제하면 모두의 화면에서 "삭제된 메시지"로 바뀌어요.', '삭제', function () {
        chatDeleteMessage(key, id).then(done);
      });
    } else if (act === 'edit') {
      var bubble = row.querySelector('.cmsg-bubble');
      DBget(key).then(function (state) {
        var msg = ((state && state.messages) || []).filter(function (m) { return m.id === id; })[0];
        var cur = msg ? msg.text : (bubble ? bubble.textContent : '');
        chatEditBox(cur || '', function (text) { chatEditMessage(key, id, text).then(done); });
      });
    }
  };
}

function chatModal(html) {
  var box = document.getElementById('chat-modal');
  if (!box) {
    box = document.createElement('div');
    box.id = 'chat-modal';
    box.className = 'chat-modal';
    document.body.appendChild(box);
    box.addEventListener('click', function (e) { if (e.target === box) box.style.display = 'none'; });
  }
  box.innerHTML = '<div class="chat-modal-card">' + html + '</div>';
  box.style.display = 'flex';
  return box;
}

function chatEditBox(text, onSave) {
  var box = chatModal(
    '<div class="chat-modal-title">✏️ 메시지 수정</div>' +
    '<textarea class="chat-modal-input" maxlength="' + CHAT_MAX_TEXT + '"></textarea>' +
    '<div class="chat-modal-btns"><button type="button" class="btn btn-ghost" data-act="cancel">취소</button><button type="button" class="btn btn-primary" data-act="save">저장</button></div>');
  var ta = box.querySelector('textarea');
  ta.value = text;
  setTimeout(function () { ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length); }, 30);
  var save = function () {
    var v = ta.value.trim();
    if (!v) { ta.focus(); return; }
    box.style.display = 'none';
    if (v !== text) onSave(v);
  };
  ta.addEventListener('keydown', function (e) {
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); save(); }
    if (e.key === 'Escape') box.style.display = 'none';
  });
  box.querySelector('[data-act="save"]').onclick = save;
  box.querySelector('[data-act="cancel"]').onclick = function () { box.style.display = 'none'; };
}

function chatConfirmBox(title, sub, okText, onOk) {
  var box = chatModal(
    '<div class="chat-modal-title">' + esc(title) + '</div>' +
    '<div class="chat-modal-sub">' + esc(sub) + '</div>' +
    '<div class="chat-modal-btns"><button type="button" class="btn btn-ghost" data-act="cancel">취소</button><button type="button" class="btn btn-danger" data-act="ok">' + esc(okText) + '</button></div>');
  box.querySelector('[data-act="ok"]').onclick = function () { box.style.display = 'none'; onOk(); };
  box.querySelector('[data-act="cancel"]').onclick = function () { box.style.display = 'none'; };
}

/* 메시지 하나를 목록에 추가합니다. 상한을 넘어서 밀려난 오래된 파일 메시지의 파일 데이터도 같이 지웁니다. */
function chatPushMessage(key, msg) {
  return DBget(key).then(function (state) {
    state = state || { messages: [] };
    state.messages = state.messages || [];
    state.messages.push(msg);
    if (state.messages.length > CHAT_MAX_MESSAGES) {
      var removed = state.messages.splice(0, state.messages.length - CHAT_MAX_MESSAGES);
      removed.forEach(function (r) { if (r && r.type === 'file' && r.fileId) DBset(chatFileKey(r.fileId), null); });
    }
    return DBset(key, state);
  });
}

/* ---------------- 귓속말 ----------------
   '/닉네임 할 말' 로 보내면 그 사람과 나한테만 보여요. ( / 를 누르면 방에 있는 친구 목록이 떠요 )
   메시지에 to(받는 사람 id)·toName 이 붙고, 화면에 그릴 때 나와 받는 사람만 볼 수 있게 걸러요. */
function chatVisible(m) { return !m || !m.to || m.pid === myPlayerId || m.to === myPlayerId; }
function chatWhisperTargets() {
  var list = (typeof roomPlayersList !== 'undefined' && roomPlayersList) || [];
  return list.filter(function (p) { return p && p.id !== myPlayerId && p.name; });
}
function chatParseWhisper(text) {
  var rest = text.slice(1), best = null;
  function find(r) {
    var found = null;
    chatWhisperTargets().forEach(function (p) {
      var n = String(p.name);
      if (r.indexOf(n) === 0 && /^\s/.test(r.slice(n.length)) && (!found || n.length > String(found.name).length)) found = p;
    });
    return found;
  }
  best = find(rest) || find(rest.replace(/^(w|귓|귓속말|whisper)\s+/i, ''));
  if (!best) return null;
  var after = rest.indexOf(best.name) === 0 ? rest.slice(best.name.length) : rest.replace(/^(w|귓|귓속말|whisper)\s+/i, '').slice(best.name.length);
  return { to: best.id, toName: best.name, text: after.trim() };
}
function chatNotice(msg) { if (typeof coinToast === 'function') coinToast(msg); }

function chatSendText(key, text) {
  text = String(text || '').trim();
  if (!text) return Promise.resolve();
  var msg = { id: chatNewId(), pid: myPlayerId, name: me.name, text: text.slice(0, CHAT_MAX_TEXT), ts: Date.now() };
  if (text.charAt(0) === '/') {
    var w = chatParseWhisper(text);
    /* 못 보낸 글은 입력칸에 되돌려 놓아요 */
    var back = function () { var a = document.activeElement; if (a && /^(TEXTAREA|INPUT)$/.test(a.tagName) && !a.value) { a.value = text; chatAutoGrow(a); } };
    if (!w) { chatNotice('귓속말 받을 친구를 못 찾았어요. / 를 누르면 목록이 나와요'); back(); return Promise.resolve(); }
    if (!w.text) { chatNotice('보낼 말도 적어주세요 (예: /' + w.toName + ' 안녕)'); back(); return Promise.resolve(); }
    msg.to = w.to; msg.toName = w.toName; msg.text = w.text.slice(0, CHAT_MAX_TEXT);
  }
  return chatPushMessage(key, msg);
}

/* '/' 를 치면 귓속말 받을 친구를 고르는 목록이 입력칸 위에 떠요 (↑↓ + Enter/Tab, 또는 눌러서 고르기) */
var WH = { pop: null, input: null, items: [], sel: 0 };
function whClose() { if (WH.pop && WH.pop.parentNode) WH.pop.parentNode.removeChild(WH.pop); WH.pop = null; WH.input = null; WH.items = []; }
function whRender() {
  if (!WH.pop) return;
  var h = '<div class="wh-head">🤫 귓속말 받을 친구</div>';
  if (!WH.items.length) h += '<div class="wh-empty">' + (chatWhisperTargets().length ? '그런 이름의 친구가 없어요' : '방에 다른 친구가 없어요') + '</div>';
  WH.items.forEach(function (p, i) {
    h += '<button type="button" class="wh-item' + (i === WH.sel ? ' on' : '') + '" data-i="' + i + '">' + esc(p.name) + '</button>';
  });
  WH.pop.innerHTML = h;
}
function whOpen(inp) {
  var m = /^\/([^\s]*)$/.exec(inp.value);
  if (!m) { whClose(); return; }
  var q = m[1].toLowerCase();
  var items = chatWhisperTargets().filter(function (p) { return String(p.name).toLowerCase().indexOf(q) > -1; });
  if (WH.input !== inp || !WH.pop) {
    whClose();
    WH.pop = document.createElement('div'); WH.pop.className = 'wh-pop';
    WH.pop.addEventListener('mousedown', function (e) {
      e.preventDefault();
      var b = e.target.closest && e.target.closest('.wh-item');
      if (b) whPick(+b.getAttribute('data-i'));
    });
    document.body.appendChild(WH.pop);
  }
  WH.input = inp; WH.items = items; WH.sel = Math.min(WH.sel, Math.max(0, items.length - 1));
  var r = inp.getBoundingClientRect();
  WH.pop.style.left = Math.max(8, Math.min(r.left, window.innerWidth - 228)) + 'px';
  WH.pop.style.width = Math.max(180, Math.min(r.width, 280)) + 'px';
  WH.pop.style.bottom = (window.innerHeight - r.top + 6) + 'px';
  whRender();
}
function whPick(i) {
  var p = WH.items[i], inp = WH.input;
  if (!p || !inp) return;
  inp.value = '/' + p.name + ' ';
  whClose();
  inp.focus();
  try { inp.setSelectionRange(inp.value.length, inp.value.length); } catch (e) {}
  chatAutoGrow(inp);
}
document.addEventListener('input', function (e) {
  var t = e.target;
  if (t && t.matches && t.matches('.chat-textarea, .lc-input')) { WH.sel = 0; whOpen(t); }
}, true);
document.addEventListener('keydown', function (e) {
  if (!WH.pop || e.target !== WH.input || e.isComposing) return;
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    if (!WH.items.length) return;
    e.preventDefault(); e.stopImmediatePropagation();
    WH.sel = (WH.sel + (e.key === 'ArrowDown' ? 1 : WH.items.length - 1)) % WH.items.length; whRender();
  } else if ((e.key === 'Enter' || e.key === 'Tab') && WH.items.length) {
    e.preventDefault(); e.stopImmediatePropagation(); whPick(WH.sel);
  } else if (e.key === 'Escape') {
    e.preventDefault(); whClose();
  } else if (e.key === 'Enter') { whClose(); }
}, true);
document.addEventListener('focusout', function (e) { if (WH.pop && e.target === WH.input) setTimeout(whClose, 120); }, true);

/* 채팅방(목록 key)이 통째로 지워질 때 그 안에 있던 파일들도 같이 지웁니다. */
function chatDeleteFilesOf(messages) {
  (messages || []).forEach(function (m) { if (m && m.type === 'file' && m.fileId) DBset(chatFileKey(m.fileId), null); });
}

function chatReadAsDataUrl(file) {
  return new Promise(function (resolve, reject) {
    var r = new FileReader();
    r.onload = function () { resolve(r.result); };
    r.onerror = function () { reject(new Error('read')); };
    r.readAsDataURL(file);
  });
}

function chatDataUrlBytes(dataUrl) { var b64 = dataUrl.split(',')[1] || ''; return Math.floor(b64.length * 3 / 4); }

/* 사진은 화면에서 보기 좋은 크기(최대 1280px)로 줄이고 JPEG로 바꿔서 용량을 확 줄입니다.
   GIF(움짤)는 줄이면 움직임이 사라져서 원본 그대로 보내고, 용량 제한만 확인합니다. */
function chatPrepareFile(file) {
  var isResizable = /^image\/(png|jpeg|jpg|webp|bmp)$/i.test(file.type);
  var isImage = /^image\//i.test(file.type);
  if (!isResizable) {
    if (file.size > CHAT_MAX_FILE_BYTES) return Promise.reject(new Error('too_big'));
    return chatReadAsDataUrl(file).then(function (data) {
      return { data: data, name: file.name || 'file', mime: file.type || 'application/octet-stream', size: file.size, isImage: isImage };
    });
  }
  return chatReadAsDataUrl(file).then(function (src) {
    return new Promise(function (resolve, reject) {
      var img = new Image();
      img.onload = function () {
        var maxSide = 1280;
        var scale = Math.min(1, maxSide / Math.max(img.width, img.height));
        var w = Math.max(1, Math.round(img.width * scale));
        var h = Math.max(1, Math.round(img.height * scale));
        var canvas = document.createElement('canvas');
        var data = null;
        for (var attempt = 0; attempt < 6; attempt++) {
          canvas.width = w; canvas.height = h;
          var ctx = canvas.getContext('2d');
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, w, h);
          ctx.drawImage(img, 0, 0, w, h);
          data = canvas.toDataURL('image/jpeg', 0.84 - attempt * 0.08);
          if (chatDataUrlBytes(data) <= CHAT_MAX_FILE_BYTES) break;
          w = Math.round(w * 0.8); h = Math.round(h * 0.8);
        }
        if (chatDataUrlBytes(data) > CHAT_MAX_FILE_BYTES) { reject(new Error('too_big')); return; }
        var base = (file.name || 'photo').replace(/\.[^.]+$/, '');
        resolve({ data: data, name: base + '.jpg', mime: 'image/jpeg', size: chatDataUrlBytes(data), isImage: true, iw: w, ih: h });
      };
      img.onerror = function () { reject(new Error('bad_image')); };
      img.src = src;
    });
  });
}

/* 파일은 서버에 "제대로 저장됐는지"를 꼭 확인해야 해서(용량 초과면 서버가 거절함) 일반 DBset 대신
   응답 코드를 직접 확인합니다. 혼자하기/서버 미연결 상태에서는 내 화면 메모리에만 둡니다. */
function chatStoreFile(fid, obj) {
  var key = chatFileKey(fid);
  memoryStore[key] = obj;
  if (playMode === 'solo' || cloudStatus !== 'connected' || !cloudServerUrl) return Promise.resolve(true);
  var p = keyParts(key);
  return fetch(cloudServerUrl + '/api/state?room=' + encodeURIComponent(p.room) + '&game=' + encodeURIComponent(p.game), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(obj)
  }).then(function (r) { return r.ok; }).catch(function () { return false; });
}

/* 파일 여러 개를 차례대로 올립니다. tracker.pending에 "올리는 중" 말풍선을 잠깐 띄워둡니다.
   onRefresh(): 화면 다시 그리기, onError(msg): 오류 문구 표시 */
function chatSendFiles(key, fileList, tracker, onRefresh, onError) {
  var files = Array.prototype.slice.call(fileList || [], 0, 5);
  if (!files.length) return;
  onError('');
  var chain = Promise.resolve();
  files.forEach(function (file) {
    chain = chain.then(function () {
      var pend = { id: 'pend_' + chatNewId(), pid: myPlayerId, name: me.name, type: 'pending', fname: file.name || '파일', ts: Date.now() };
      tracker.pending = (tracker.pending || []).concat([pend]);
      onRefresh();
      var removePending = function () {
        tracker.pending = (tracker.pending || []).filter(function (p) { return p.id !== pend.id; });
      };
      return chatPrepareFile(file).then(function (prepared) {
        var fid = chatNewId();
        return chatStoreFile(fid, { data: prepared.data, name: prepared.name, mime: prepared.mime, size: prepared.size }).then(function (ok) {
          if (!ok) throw new Error('upload');
          CHAT_FILE_CACHE[fid] = { data: prepared.data, name: prepared.name, mime: prepared.mime, size: prepared.size, iw: prepared.iw, ih: prepared.ih };
          var fmsg = {
            id: chatNewId(), pid: myPlayerId, name: me.name, ts: Date.now(),
            type: 'file', fileId: fid, fname: prepared.name, fsize: prepared.size, fmime: prepared.mime, isImage: prepared.isImage
          };
          if (prepared.iw) { fmsg.iw = prepared.iw; fmsg.ih = prepared.ih; }
          return chatPushMessage(key, fmsg);
        });
      }).then(function () {
        removePending();
        onRefresh();
      }).catch(function (err) {
        removePending();
        onRefresh();
        var msg = err && err.message === 'too_big' ? ('"' + file.name + '" 파일이 너무 커요. 사진은 자동으로 줄여주지만, 다른 파일은 700KB까지만 올릴 수 있어요.')
          : err && err.message === 'bad_image' ? ('"' + file.name + '" 사진을 읽을 수 없어요.')
          : ('"' + file.name + '" 업로드에 실패했어요. 잠시 후 다시 시도해주세요.');
        onError(msg);
      });
    });
  });
}

/* 여러 줄 입력칸: PC는 Enter=보내기, Shift+Enter=줄바꿈 / 휴대폰은 Enter=줄바꿈, 보내기 버튼으로 전송.
   글이 길어지면 입력칸이 최대 5줄까지 저절로 늘어나요. */
function chatAutoGrow(ta) {
  if (!ta) return;
  ta.style.height = 'auto';
  var h = ta.scrollHeight;
  if (!h) return; /* 화면에 안 보이는 상태면 높이를 건드리지 않아요 */
  var cs = getComputedStyle(ta);
  var extra = (parseFloat(cs.borderTopWidth) || 0) + (parseFloat(cs.borderBottomWidth) || 0);
  var full = h + extra;
  ta.style.height = Math.min(full, 120) + 'px';
  ta.style.overflowY = full > 120 ? 'auto' : 'hidden';
}
function chatSetupMultiline(ta, sendFn) {
  if (!ta || ta.getAttribute('data-ml')) return;
  ta.setAttribute('data-ml', '1');
  var touch = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
  ta.addEventListener('keydown', function (e) {
    if (e.key !== 'Enter' || e.isComposing || e.keyCode === 229) return;
    if (e.shiftKey || touch) return; /* 줄바꿈 */
    e.preventDefault();
    sendFn();
  });
  ta.addEventListener('input', function () { chatAutoGrow(ta); });
  chatAutoGrow(ta);
}

/* 입력칸 하나에 📎 버튼/파일 선택창/사진 붙여넣기(Ctrl+V)를 연결합니다. */
function chatBindComposer(opts) {
  var input = document.getElementById(opts.inputId);
  var attachBtn = document.getElementById(opts.attachBtnId);
  var fileInput = document.getElementById(opts.fileInputId);
  if (attachBtn && fileInput) {
    attachBtn.addEventListener('click', function () { fileInput.click(); });
    fileInput.addEventListener('change', function () {
      if (fileInput.files && fileInput.files.length) opts.onFiles(fileInput.files);
      fileInput.value = '';
    });
  }
  if (input) {
    input.addEventListener('paste', function (e) {
      var files = e.clipboardData && e.clipboardData.files;
      if (files && files.length) { e.preventDefault(); opts.onFiles(files); }
    });
  }
}

/* ---------------- 오른쪽 채팅 위젯: 끌어서 옮기기 ---------------- */
/* 💬 동그라미 버튼을 끌면 버튼이 옮겨지고(살짝 누르기만 하면 예전처럼 열기/닫기), 펼친 채팅창은
   위쪽 손잡이(═)를 끌어서 따로 옮길 수 있습니다. 옮긴 위치는 이 브라우저에 기억해두고, 손잡이를
   두 번 누르면 다시 버튼 옆 기본 위치로 돌아옵니다. */
var GW_BTN_POS = null;
var GW_PANEL_POS = null;
var GW_JUST_DRAGGED = false;

function gwLoadPos(k) { try { var v = JSON.parse(localStorage.getItem(k) || 'null'); return v && typeof v.x === 'number' ? v : null; } catch (e) { return null; } }
function gwSavePos(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
function gwClamp(v, min, max) { return Math.max(min, Math.min(max, v)); }

function gwApplyBtnPos() {
  var widget = document.getElementById('group-widget');
  var btn = document.getElementById('group-toggle-btn');
  if (!widget || !btn) return;
  var size = btn.offsetWidth || 48;
  var vw = window.innerWidth, vh = window.innerHeight;
  /* 휴대폰: 기본 위치를 오른쪽 위(제목 줄 옆 빈 곳)로. 게임판·조작 버튼(화면 가운데·아래)을 안 가려요 */
  var mobile = vw <= 600;
  var pos = GW_BTN_POS || (mobile ? { x: vw - size - 10, y: 58 } : { x: vw - size - 10, y: Math.round(vh / 2 - size / 2) });
  var x = gwClamp(pos.x, 4, vw - size - 4);
  var y = gwClamp(pos.y, 4, vh - size - 4);
  widget.style.left = x + 'px';
  widget.style.top = y + 'px';
  widget.style.right = 'auto';
  widget.style.transform = 'none';
}

function gwPlacePanel() {
  var panel = document.getElementById('group-panel');
  var btn = document.getElementById('group-toggle-btn');
  if (!panel || !btn || panel.style.display === 'none') return;
  var vw = window.innerWidth, vh = window.innerHeight;
  var pw = panel.offsetWidth, ph = panel.offsetHeight;
  var x, y;
  if (GW_PANEL_POS) {
    x = GW_PANEL_POS.x; y = GW_PANEL_POS.y;
  } else if (vw <= 600) {
    /* 휴대폰: 화면 아래쪽에 넓게 (버튼 바로 위) */
    var rb = btn.getBoundingClientRect();
    x = (vw - pw) / 2;
    y = rb.top > vh / 2 ? rb.top - ph - 8 : rb.bottom + 8;
  } else {
    var r = btn.getBoundingClientRect();
    var onRight = (r.left + r.width / 2) > vw / 2;
    x = onRight ? r.left - pw - 10 : r.right + 10;
    if (x < 4 || x + pw > vw - 4) x = r.left + r.width / 2 - pw / 2;
    y = r.top + r.height / 2 - ph / 2;
  }
  panel.style.left = gwClamp(x, 4, Math.max(4, vw - pw - 4)) + 'px';
  panel.style.top = gwClamp(y, 4, Math.max(4, vh - ph - 4)) + 'px';
  panel.style.right = 'auto';
  panel.style.transform = 'none';
}

function gwMakeDraggable(handle, getStart, onMove, onEnd) {
  var startX = 0, startY = 0, base = null, dragging = false, active = false;
  handle.addEventListener('pointerdown', function (e) {
    if (e.button !== undefined && e.button !== 0) return;
    if (e.target.closest && e.target !== handle && e.target.closest('button') && e.target.closest('button') !== handle) return;
    active = true; dragging = false;
    startX = e.clientX; startY = e.clientY;
    base = getStart();
    try { handle.setPointerCapture(e.pointerId); } catch (err) {}
  });
  handle.addEventListener('pointermove', function (e) {
    if (!active) return;
    var dx = e.clientX - startX, dy = e.clientY - startY;
    if (!dragging && Math.abs(dx) + Math.abs(dy) < 6) return;
    dragging = true;
    handle.classList.add('dragging');
    onMove(base.x + dx, base.y + dy);
    e.preventDefault();
  });
  function finish() {
    if (!active) return;
    active = false;
    handle.classList.remove('dragging');
    if (dragging) onEnd();
  }
  handle.addEventListener('pointerup', finish);
  handle.addEventListener('pointercancel', finish);
}

(function gwSetupDrag() {
  var btn = document.getElementById('group-toggle-btn');
  var panel = document.getElementById('group-panel');
  var handle = document.getElementById('group-drag-handle');
  if (!btn || !panel) return;
  GW_BTN_POS = gwLoadPos('gamehub_chat_btn_pos');
  GW_PANEL_POS = gwLoadPos('gamehub_chat_panel_pos');
  btn.removeAttribute('onclick');
  btn.addEventListener('click', function () {
    if (GW_JUST_DRAGGED) { GW_JUST_DRAGGED = false; return; }
    toggleGroupPanel();
  });
  gwMakeDraggable(btn, function () {
    var r = btn.getBoundingClientRect();
    return { x: r.left, y: r.top };
  }, function (x, y) {
    GW_BTN_POS = { x: x, y: y };
    gwApplyBtnPos();
    if (!GW_PANEL_POS) gwPlacePanel();
  }, function () {
    GW_JUST_DRAGGED = true;
    setTimeout(function () { GW_JUST_DRAGGED = false; }, 350);
    gwSavePos('gamehub_chat_btn_pos', GW_BTN_POS);
  });
  if (handle) {
    gwMakeDraggable(handle, function () {
      var r = panel.getBoundingClientRect();
      return { x: r.left, y: r.top };
    }, function (x, y) {
      GW_PANEL_POS = { x: x, y: y };
      gwPlacePanel();
    }, function () {
      gwSavePos('gamehub_chat_panel_pos', GW_PANEL_POS);
    });
    handle.addEventListener('dblclick', function () {
      GW_PANEL_POS = null;
      try { localStorage.removeItem('gamehub_chat_panel_pos'); } catch (e) {}
      gwPlacePanel();
    });
  }
  window.addEventListener('resize', function () { gwApplyBtnPos(); gwPlacePanel(); });
  gwApplyBtnPos();
})();

/* 오른쪽 위젯 채팅창에도 파일 올리기/사진 크게 보기를 연결합니다. */
var GROUP_CHAT_TRACKER = { lastSig: null, pending: [] };
(function groupSetupRichChat() {
  var el = document.getElementById('group-chat-messages');
  var onFiles = function (files) {
    if (!roomJoined) return;
    chatSendFiles(groupActiveChatKey(), files, GROUP_CHAT_TRACKER, function () { groupPoll(); }, function (msg) {
      var errEl = document.getElementById('group-upload-err');
      if (errEl) errEl.textContent = msg;
    });
  };
  chatBindMessageArea(el, onFiles, function () { return groupActiveChatKey(); }, function () { groupPoll(); });
  chatSetupMultiline(document.getElementById('group-chat-input'), groupSendChat); /* 오른쪽 채팅창: Shift+Enter 줄바꿈 */
  chatBindComposer({ inputId: 'group-chat-input', attachBtnId: 'group-attach-btn', fileInputId: 'group-file-input', onFiles: onFiles });
})();
