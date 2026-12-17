/* ☁️ Supabase 계정 · 저장 · 분필 · 프로필
   js/cloud-config.js 에 Supabase 주소와 anon 키를 넣으면 켜져요. (비어 있으면 예전 계정 방식 그대로)

   1) 로그인: 이메일+비밀번호 가입/로그인, 구글 로그인, 이메일 인증, 비밀번호 재설정, 로그인 상태 유지
   2) 게임 기록: 브라우저 저장소의 'gamehub_*' 항목(최고 기록 · 진행 상황 · 설정 등)을 서버에 자동 저장.
      항목마다 바꾼 시각을 같이 저장해서, 기기 여러 대에서 놀아도 더 최근 것이 남아요.
   3) 분필: 서버(Supabase 함수)만 분필 개수를 바꿀 수 있어요. 게임에서 분필을 받거나 쓰면
      '분필 장부(큐)'에 넣고 서버로 보내요. 같은 기록은 ref로 한 번만 처리돼요.
      연결이 끊겨도 큐가 이 기기에 남아 있다가 다시 연결되면 이어서 보내요.
   4) 프로필 페이지: 닉네임 · 사진 · 캐릭터 · 테두리 · 배경 · 레벨 · 배지 · 분필 내역 */

var CLOUD = {
  on: false, sb: null, ready: false, user: null, profile: null, inv: [], ach: [], items: [], badges: [], att: null,
  serverBal: null, q: [], qBusy: false, fail: 0, retryT: null, pushT: null, dirty: {}, saving: false, saveFail: false,
  view: 'login', msg: '', msgOk: false, busy: false, recovery: false, pendingEmail: '', chan: null, pollT: null,
  pfOpen: false, pfTab: 'set', ledger: null, purchases: null, adminList: null, adminQ: '', applying: false
};
var CLOUD_SKIP = ['gamehub_wallet_v1', 'gamehub_attend', 'gamehub_cloud_q', 'gamehub_cloud_meta', 'gamehub_keep_login', 'gamehub_admin_coin_rev'];

(function cloudBoot() {
  var cfg = window.CLOUD_CONFIG || {};
  if (!cfg.url || !cfg.anonKey || !window.supabase || !window.supabase.createClient) return;
  CLOUD.on = true;
  CLOUD_SKIP.forEach(function (k) { ACC_SKIP[k] = 1; });
  /* 로그인 상태 유지: 켜면 브라우저를 닫아도 로그인돼 있고, 끄면 이 창(탭)을 닫을 때 로그아웃돼요 */
  var store = {
    getItem: function (k) { try { return localStorage.getItem(k) || sessionStorage.getItem(k); } catch (e) { return null; } },
    setItem: function (k, v) {
      try {
        if (cloudKeep()) { localStorage.setItem(k, v); sessionStorage.removeItem(k); }
        else { sessionStorage.setItem(k, v); localStorage.removeItem(k); }
      } catch (e) {}
    },
    removeItem: function (k) { try { localStorage.removeItem(k); sessionStorage.removeItem(k); } catch (e) {} }
  };
  CLOUD.sb = window.supabase.createClient(cfg.url, cfg.anonKey, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, storage: store }
  });
  cloudUrlError();
  /* account.js 의 화면 · 저장 함수를 Supabase 버전으로 바꿔요 */
  window.accGateOn = function () { return !CLOUD.ready || !CLOUD.user || CLOUD.recovery; };
  window.accRender = cloudAccRender;
  window.accMenu = cloudAccMenu;
  window.accDirty = function () {};
  window.accPush = function () { return cloudPushSaves(); };
  window.accPull = function () {};
  window.accLogout = cloudLogout;
  window.accExpire = function () { cloudSetMsg('로그인이 풀렸어요. 다시 로그인해 주세요.'); };
  /* 저장소에 쓰는 순간: 바꾼 시각을 적어 두고 1.5초 뒤 서버로 */
  var orig = Storage.prototype.setItem;
  Storage.prototype.setItem = function (k) {
    var r = orig.apply(this, arguments);
    try { if (this === window.localStorage && CLOUD.user && !CLOUD.applying && accSyncable(k)) cloudMarkDirty(k); } catch (e) {}
    return r;
  };
  window.addEventListener('pagehide', function () { if (CLOUD.user && Object.keys(CLOUD.dirty).length) cloudPushSaves(); });
  document.addEventListener('visibilitychange', function () {
    if (!CLOUD.user) return;
    if (document.visibilityState === 'hidden') { if (Object.keys(CLOUD.dirty).length) cloudPushSaves(); }
    else { cloudRefreshProfile(); cloudFlush(); }
  });
  window.addEventListener('online', function () { if (CLOUD.user) { cloudFlush(); cloudPushSaves(); } });
  CLOUD.sb.auth.onAuthStateChange(function (ev, session) {
    if (ev === 'PASSWORD_RECOVERY') { CLOUD.recovery = true; CLOUD.view = 'newpw'; CLOUD.msg = ''; }
    var u = session && session.user;
    if (u && (!CLOUD.user || CLOUD.user.id !== u.id)) setTimeout(function () { cloudStart(u); }, 0);
    else if (u) CLOUD.user = u;
    if (!u && CLOUD.user && ev === 'SIGNED_OUT') { cloudStop(); }
    if (ev === 'INITIAL_SESSION') { CLOUD.ready = true; if (!u) accRender(); }
    if (ev === 'PASSWORD_RECOVERY' || ev === 'USER_UPDATED') accRender();
  });
  setTimeout(function () { if (!CLOUD.ready) { CLOUD.ready = true; accRender(); } }, 6000);
  accRender();
})();

function cloudKeep() { try { return localStorage.getItem('gamehub_keep_login') !== '0'; } catch (e) { return true; } }
function cloudEsc(s) { return typeof esc === 'function' ? esc(s) : String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }
function cloudRef(p) { return p + ':' + Date.now().toString(36) + Math.random().toString(36).slice(2, 10); }
function cloudToast(t) { if (typeof coinToast === 'function') coinToast(t); }
function cloudRedirect() { return location.origin + location.pathname; }

/* 메일 링크가 만료됐을 때 주소에 붙어 오는 오류를 알려 줘요 */
function cloudUrlError() {
  var s = (location.hash || '') + '&' + (location.search || '');
  var m = s.match(/error_description=([^&]+)/), code = s.match(/error_code=([^&]+)/);
  if (!m && !code) return;
  var c = code ? decodeURIComponent(code[1]) : '';
  CLOUD.msg = c === 'otp_expired' ? '메일 링크가 만료됐거나 이미 쓴 링크예요. 다시 요청해 주세요.' : '로그인 링크에 문제가 있어요: ' + decodeURIComponent(m ? m[1] : c).replace(/\+/g, ' ');
  try { history.replaceState(null, '', location.pathname); } catch (e) {}
}

/* Supabase 오류를 쉬운 말로 */
function cloudErr(e) {
  var code = (e && (e.code || e.error_code)) || '', m = String((e && (e.message || e.error_description || e)) || '');
  if (/fetch|network|Load failed/i.test(m)) return '서버에 연결이 안 돼요. 인터넷 연결을 확인해 주세요.';
  if (code === 'invalid_credentials' || /Invalid login credentials/i.test(m)) return '이메일 또는 비밀번호가 맞지 않아요.';
  if (code === 'email_not_confirmed' || /Email not confirmed/i.test(m)) return '아직 이메일 인증을 안 했어요. 메일함의 인증 링크를 눌러 주세요.';
  if (code === 'user_already_exists' || code === 'email_exists' || /already registered/i.test(m)) return '이미 가입된 이메일이에요. 로그인해 주세요.';
  if (code === 'weak_password' || /Password should/i.test(m)) return '비밀번호가 너무 쉬워요. 6글자 이상으로, 숫자와 글자를 섞어 주세요.';
  if (code === 'same_password' || /different from the old/i.test(m)) return '지금 비밀번호와 다른 비밀번호로 정해 주세요.';
  if (/rate limit|over_email_send_rate_limit|too many/i.test(code + m)) return '요청을 너무 자주 했어요. 잠시 뒤에 다시 해 주세요.';
  if (code === 'validation_failed' || /valid email|Unable to validate email/i.test(m)) return '이메일 주소 형식을 확인해 주세요.';
  if (code === 'signup_disabled' || /Signups not allowed/i.test(m)) return '지금은 새로 가입할 수 없어요.';
  if (code === 'provider_disabled' || /provider is not enabled|Unsupported provider/i.test(m)) return '구글 로그인이 아직 켜져 있지 않아요. (Supabase 설정 필요)';
  if (/banned/i.test(m)) return '이용이 정지된 계정이에요. 관리자에게 문의해 주세요.';
  if (/not_owned/.test(m)) return '아직 갖고 있지 않은 꾸미기예요.';
  if (/nickname_empty/.test(m)) return '닉네임을 써 주세요.';
  if (/JWT|session/i.test(m)) return '로그인이 풀렸어요. 다시 로그인해 주세요.';
  if (/relation .* does not exist|Could not find the function|schema cache/i.test(m)) return 'Supabase 데이터베이스 설정이 아직 안 돼 있어요. (schema.sql 실행 필요)';
  return '잘 안 됐어요: ' + m;
}

/* =====================================================================
   로그인 화면 (로그인 · 가입 · 비밀번호 찾기 · 새 비밀번호 · 인증 메일 안내)
   ===================================================================== */
function cloudSetMsg(t, ok) {
  CLOUD.msg = t; CLOUD.msgOk = !!ok;
  document.querySelectorAll('.cl-msg').forEach(function (m) { m.textContent = t; m.classList.toggle('ok', !!ok); });
}
function cloudView(v) { CLOUD.view = v; CLOUD.msg = ''; accRender(); setTimeout(function () { var f = document.querySelector('#acc-gate-box input, #acc-box input'); if (f) f.focus(); }, 30); }

function cloudFormHtml(closable) {
  var v = CLOUD.view, h = '<div class="acc-form cl-form">', msg = '<div class="acc-msg cl-msg' + (CLOUD.msgOk ? ' ok' : '') + '">' + cloudEsc(CLOUD.msg) + '</div>';
  var google = '<button type="button" class="cl-google" onclick="cloudGoogle()"><svg viewBox="0 0 48 48" width="18" height="18"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>구글 계정으로 계속하기</button>';
  if (v === 'newpw') {
    h += '<b class="cl-title">🔑 새 비밀번호 정하기</b>' +
      '<input id="cl-pw" type="password" placeholder="새 비밀번호 (6글자 이상)" maxlength="72" autocomplete="new-password" />' +
      '<input id="cl-pw2" type="password" placeholder="새 비밀번호 한 번 더" maxlength="72" autocomplete="new-password" onkeydown="if(event.key===\'Enter\')cloudNewPw()" />' + msg +
      '<div class="acc-actions"><button class="btn btn-primary" onclick="cloudNewPw()"' + (CLOUD.busy ? ' disabled' : '') + '>비밀번호 바꾸기</button></div>';
  } else if (v === 'forgot') {
    h += '<b class="cl-title">비밀번호를 잊었어요</b><div class="acc-hint">가입한 이메일을 쓰면 비밀번호를 다시 정하는 링크를 보내 드려요.</div>' +
      '<input id="cl-email" type="email" placeholder="이메일" maxlength="120" autocomplete="email" value="' + cloudEsc(CLOUD.pendingEmail) + '" onkeydown="if(event.key===\'Enter\')cloudForgot()" />' + msg +
      '<div class="acc-actions"><button class="btn btn-primary" onclick="cloudForgot()"' + (CLOUD.busy ? ' disabled' : '') + '>재설정 메일 받기</button><button class="btn btn-ghost" onclick="cloudView(\'login\')">로그인으로</button></div>';
  } else if (v === 'verify') {
    h += '<b class="cl-title">📮 메일함을 확인해 주세요</b><div class="acc-hint"><b>' + cloudEsc(CLOUD.pendingEmail) + '</b> 으로 인증 메일을 보냈어요.<br>메일의 링크를 누르면 가입이 끝나고 바로 로그인돼요. 메일이 안 보이면 스팸함도 봐 주세요.</div>' + msg +
      '<div class="acc-actions"><button class="btn btn-ghost" onclick="cloudResend()"' + (CLOUD.busy ? ' disabled' : '') + '>인증 메일 다시 보내기</button><button class="btn btn-primary" onclick="cloudView(\'login\')">로그인으로</button></div>';
  } else {
    var reg = v === 'register';
    h += '<div class="acc-tabs"><button class="' + (!reg ? 'on' : '') + '" onclick="cloudView(\'login\')">로그인</button>' +
      '<button class="' + (reg ? 'on' : '') + '" onclick="cloudView(\'register\')">처음이에요 (가입)</button></div>' + google + '<div class="cl-or"><span>또는 이메일로</span></div>' +
      '<input id="cl-email" type="email" placeholder="이메일" maxlength="120" autocomplete="email" value="' + cloudEsc(CLOUD.pendingEmail) + '" />' +
      (reg ? '<input id="cl-nick" type="text" placeholder="닉네임 (12글자까지)" maxlength="12" autocomplete="nickname" />' : '') +
      '<input id="cl-pw" type="password" placeholder="' + (reg ? '비밀번호 (6글자 이상)' : '비밀번호') + '" maxlength="72" autocomplete="' + (reg ? 'new-password' : 'current-password') + '"' + (reg ? '' : ' onkeydown="if(event.key===\'Enter\')cloudSubmit()"') + ' />' +
      (reg ? '<input id="cl-pw2" type="password" placeholder="비밀번호 한 번 더" maxlength="72" autocomplete="new-password" onkeydown="if(event.key===\'Enter\')cloudSubmit()" />' : '') +
      (reg ? '<div class="acc-hint">가입하면 바로 놀 수 있어요. 이메일은 비밀번호를 잊었을 때 쓰여요.</div>'
           : '<label class="cl-keep"><input type="checkbox" id="cl-keep"' + (cloudKeep() ? ' checked' : '') + ' onchange="cloudSetKeep(this.checked)"> 로그인 상태 유지</label>') + msg +
      '<div class="acc-actions"><button class="btn btn-primary" id="acc-go" onclick="cloudSubmit()"' + (CLOUD.busy ? ' disabled' : '') + '>' + (reg ? '가입하기' : '로그인') + '</button>' +
      (closable ? '<button class="btn btn-ghost" onclick="accOpen(false)">닫기</button>' : '') + '</div>' +
      (!reg ? '<button type="button" class="cl-link" onclick="cloudView(\'forgot\')">비밀번호를 잊었어요</button>' : '');
  }
  return h + '</div>';
}
function cloudSetKeep(on) { try { localStorage.setItem('gamehub_keep_login', on ? '1' : '0'); } catch (e) {} }

function cloudAccRender() {
  if (typeof accRenderAdmin === 'function') accRenderAdmin();   /* 🔧 관리자 (자세히) 창도 같이 그려요 */
  var gate = document.getElementById('acc-gate'), gbox = document.getElementById('acc-gate-box'), box = document.getElementById('acc-box');
  var on = accGateOn();
  if (gate) gate.style.display = on ? 'flex' : 'none';
  if (on && gbox) {
    gbox.innerHTML = !CLOUD.ready || (CLOUD.user && !CLOUD.profile && !CLOUD.recovery)
      ? '<div class="acc-form cl-form cl-loading cl-skel">' + (typeof skel === 'function' ? skel('form') : '<span class="cl-spin"></span>') + '<div class="cl-skel-msg">' + (CLOUD.msg ? cloudEsc(CLOUD.msg) : '로그인 정보를 확인하는 중…') + '</div></div>' +
        (CLOUD.user ? '<div class="acc-foot"><button onclick="cloudLogout(true)">다른 계정으로 로그인</button></div>' : '')
      : cloudFormHtml(false) + '<div class="acc-foot"><a class="cl-link" href="privacy.html" target="_blank" rel="noopener">개인정보처리방침</a></div>';
    if (box) { box.innerHTML = ''; box.style.display = 'none'; }
    return;
  }
  if (gbox) gbox.innerHTML = '';
  var chip = document.getElementById('acc-chip-btn');
  if (chip) chip.innerHTML = CLOUD.profile ? cloudAvatarHtml(CLOUD.profile, 'cl-chip-av') + '<span>' + cloudEsc(CLOUD.profile.nickname) + '</span><i class="cl-chip-st">' + cloudStateIcon() + '</i>' : '👤 로그인';
  if (!box) return;
  var h = '';
  if (CLOUD.profile && ACC.menuOpen) {
    var p = CLOUD.profile;
    h = '<div class="acc-menu-head"><b>' + cloudEsc(p.nickname) + '</b><small>Lv.' + p.level + ' · ' + CHALK_IMG + ' ' + walletCoins() + '</small></div>' +
      '<div class="cl-state">' + cloudStateText() + (CLOUD.saveFail || CLOUD.fail ? ' <button class="acc-btn" onclick="cloudRetry()">다시 시도</button>' : '') + '</div>' +
      '<button class="acc-menu-item" onclick="pfOpen()">🪪 내 프로필</button>' +
      /* 🔧 관리자 (자세히): 원래 있던 관리자 창 — 현황 · 사용자 · 방 · 기록 · 백업/복원 · 관리자 모드 (관리자 비밀번호로 들어가요) */
      '<button class="acc-menu-item" onclick="accAdminOpen(true)">🔧 관리자 (자세히)</button>' +
      (p.is_admin ? '<button class="acc-menu-item" onclick="pfOpen(\'admin\');pfAdminLoad()">👥 회원 관리 (분필 · 정지)</button>' +
       '<button class="acc-menu-item" onclick="accAdminOpenTab(\'notice\')">📢 공지 · 전체 메시지</button>' +
        '<button class="acc-menu-item" onclick="adminModeSet(' + (!ADMIN_MODE) + ');accRender()">🛠 관리자 모드 ' + (ADMIN_MODE ? '끄기' : '켜기') + '</button>' : '') +
      '<button class="acc-menu-item" onclick="cloudLogout()">🚪 로그아웃</button>';
  }
  box.innerHTML = h;
  box.style.display = h ? '' : 'none';
}
function cloudAccMenu() {
  if (ACC.admin) { ACC.admin = false; ACC.adminKey = ''; ACC.msg = ''; }
  if (CLOUD.profile) ACC.menuOpen = !ACC.menuOpen;
  accRender();
}
function cloudStateIcon() { return CLOUD.saveFail || CLOUD.fail ? '⚠️' : (CLOUD.saving || CLOUD.qBusy || Object.keys(CLOUD.dirty).length || CLOUD.q.length) ? '⏳' : '☁️'; }
function cloudStateText() {
  if (CLOUD.fail || CLOUD.saveFail) return '⚠️ 저장 실패 · 연결되면 자동으로 다시 저장해요' + (CLOUD.q.length ? ' (분필 기록 ' + CLOUD.q.length + '개 대기)' : '');
  if (CLOUD.saving || CLOUD.qBusy || CLOUD.q.length || Object.keys(CLOUD.dirty).length) return '⏳ 저장 중…';
  return '☁️ 모두 저장됨';
}
function cloudRenderState() {
  var chip = document.querySelector('#acc-chip-btn .cl-chip-st'); if (chip) chip.textContent = cloudStateIcon();
  document.querySelectorAll('.cl-state-live').forEach(function (e) { e.textContent = cloudStateText(); });
  var menu = document.querySelector('#acc-box .cl-state'); if (menu && ACC.menuOpen) accRender();
}

/* ---------- 로그인 · 가입 ---------- */
function cloudVal(id) { var e = document.getElementById(id); return e ? e.value : ''; }
function cloudSubmit() {
  if (CLOUD.busy) return;
  var reg = CLOUD.view === 'register', email = cloudVal('cl-email').trim().toLowerCase(), pw = cloudVal('cl-pw');
  CLOUD.pendingEmail = email;
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return cloudSetMsg('이메일 주소를 확인해 주세요.');
  if (!pw) return cloudSetMsg('비밀번호를 써 주세요.');
  if (reg) {
    var nick = cloudVal('cl-nick').trim(), pw2 = cloudVal('cl-pw2');
    if (!nick) return cloudSetMsg('닉네임을 써 주세요.');
    if (pw.length < 6) return cloudSetMsg('비밀번호는 6글자 이상이에요.');
    if (pw !== pw2) return cloudSetMsg('비밀번호 두 개가 서로 달라요.');
  }
  CLOUD.busy = true; cloudSetMsg(reg ? '가입하는 중…' : '로그인하는 중…', true);
  var p = reg
    ? CLOUD.sb.auth.signUp({ email: email, password: pw, options: { emailRedirectTo: cloudRedirect(), data: { nickname: nick } } })
    : CLOUD.sb.auth.signInWithPassword({ email: email, password: pw });
  p.then(function (r) {
    CLOUD.busy = false;
    if (r.error) { cloudSetMsg(cloudErr(r.error)); if (/not confirmed/i.test(r.error.message || '') || r.error.code === 'email_not_confirmed') { CLOUD.view = 'verify'; accRender(); cloudSetMsg('아직 이메일 인증을 안 했어요. 메일의 링크를 눌러 주세요.'); } return; }
    if (reg) {
      if (r.data && r.data.user && r.data.user.identities && r.data.user.identities.length === 0) return cloudSetMsg('이미 가입된 이메일이에요. 로그인해 주세요.');
      if (!r.data.session) { CLOUD.view = 'verify'; CLOUD.msg = ''; accRender(); }
    }
  }).catch(function (e) { CLOUD.busy = false; cloudSetMsg(cloudErr(e)); });
}
function cloudGoogle() {
  cloudSetMsg('구글로 이동하는 중…', true);
  CLOUD.sb.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: cloudRedirect() } }).then(function (r) {
    if (r.error) cloudSetMsg(cloudErr(r.error));
  }).catch(function (e) { cloudSetMsg(cloudErr(e)); });
}
function cloudResend() {
  if (!CLOUD.pendingEmail) return cloudView('login');
  CLOUD.busy = true; cloudSetMsg('보내는 중…', true);
  CLOUD.sb.auth.resend({ type: 'signup', email: CLOUD.pendingEmail, options: { emailRedirectTo: cloudRedirect() } }).then(function (r) {
    CLOUD.busy = false; r.error ? cloudSetMsg(cloudErr(r.error)) : cloudSetMsg('인증 메일을 다시 보냈어요 📮', true);
  }).catch(function (e) { CLOUD.busy = false; cloudSetMsg(cloudErr(e)); });
}
function cloudForgot() {
  var email = cloudVal('cl-email').trim().toLowerCase(); CLOUD.pendingEmail = email;
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return cloudSetMsg('이메일 주소를 확인해 주세요.');
  CLOUD.busy = true; cloudSetMsg('보내는 중…', true);
  CLOUD.sb.auth.resetPasswordForEmail(email, { redirectTo: cloudRedirect() }).then(function (r) {
    CLOUD.busy = false;
    r.error ? cloudSetMsg(cloudErr(r.error)) : cloudSetMsg('메일을 보냈어요! 메일의 링크를 누르면 새 비밀번호를 정할 수 있어요.', true);
  }).catch(function (e) { CLOUD.busy = false; cloudSetMsg(cloudErr(e)); });
}
function cloudNewPw(fromProfile) {
  var pw = cloudVal(fromProfile ? 'pf-pw' : 'cl-pw'), pw2 = cloudVal(fromProfile ? 'pf-pw2' : 'cl-pw2');
  var say = fromProfile ? pfMsg : cloudSetMsg;
  if (pw.length < 6) return say('비밀번호는 6글자 이상이에요.');
  if (pw !== pw2) return say('비밀번호 두 개가 서로 달라요.');
  CLOUD.busy = true; say('바꾸는 중…', true);
  CLOUD.sb.auth.updateUser({ password: pw }).then(function (r) {
    CLOUD.busy = false;
    if (r.error) return say(cloudErr(r.error));
    CLOUD.recovery = false; CLOUD.view = 'login';
    if (fromProfile) { say('비밀번호를 바꿨어요 🔑', true); ['pf-pw', 'pf-pw2'].forEach(function (i) { var e = document.getElementById(i); if (e) e.value = ''; }); }
    else { CLOUD.msg = ''; accRender(); cloudToast('비밀번호를 바꿨어요 🔑'); }
  }).catch(function (e) { CLOUD.busy = false; say(cloudErr(e)); });
}

/* =====================================================================
   로그인된 뒤: 프로필 불러오기 · 기록 맞추기 · 분필 큐 보내기
   ===================================================================== */
function cloudStart(u) {
  CLOUD.user = u; CLOUD.profile = null; CLOUD.msg = ''; ACC.token = 'supabase'; accRender();
  /* 방에서 쓰는 내 아이디 = 계정 아이디 (후원할 때 누구에게 줄지 서버가 알 수 있게) */
  try { localStorage.setItem('gamehub_player_id', u.id); } catch (e) {}
  cloudLoadQueue();
  cloudLoadProfile(true).then(function (ok) {
    if (!ok) return;
    ACC.id = CLOUD.profile.nickname;
    cloudSyncSaves(true);
    cloudFlush();
    cloudLoadAttend();
    cloudLoadMeta();
    cloudSubscribe();
    setTimeout(cloudBadges, 2500);
    var nm = document.getElementById('in-name');
    if (nm && !nm.value && typeof me !== 'undefined') { nm.value = CLOUD.profile.nickname; me.name = CLOUD.profile.nickname; }
    accRender();
  });
}
function cloudStop() {
  if (CLOUD.chan) { try { CLOUD.sb.removeChannel(CLOUD.chan); } catch (e) {} CLOUD.chan = null; }
  clearInterval(CLOUD.pollT); clearTimeout(CLOUD.retryT); clearTimeout(CLOUD.pushT);
  CLOUD.user = null; CLOUD.profile = null; CLOUD.q = []; CLOUD.dirty = {}; CLOUD.serverBal = null; CLOUD.fail = 0; CLOUD.saveFail = false;
  ACC.token = ''; ACC.id = ''; ACC.menuOpen = false; CLOUD.view = 'login';
  pfClose(); accRender();
}
function cloudLoadProfile(first) {
  var uid = CLOUD.user && CLOUD.user.id;
  if (!uid) return Promise.resolve(false);
  return CLOUD.sb.from('profiles').select('*').eq('id', uid).maybeSingle().then(function (r) {
    if (r.error || !r.data) {
      CLOUD.msg = r.error ? cloudErr(r.error) : '프로필을 못 찾았어요. Supabase에 schema.sql 을 실행했는지 확인해 주세요.';
      accRender();
      if (first) setTimeout(function () { if (CLOUD.user && !CLOUD.profile) cloudLoadProfile(true).then(function (ok) { if (ok) cloudStart(CLOUD.user); }); }, 5000);
      return false;
    }
    if (r.data.banned) { CLOUD.sb.auth.signOut(); cloudStop(); cloudSetMsg('이용이 정지된 계정이에요. 관리자에게 문의해 주세요.'); return false; }
    cloudSetProfile(r.data);
    return true;
  }).catch(function (e) { CLOUD.msg = cloudErr(e); accRender(); return false; });
}
function cloudSetProfile(p) {
  var oldLv = CLOUD.profile && CLOUD.profile.level;
  CLOUD.profile = p; CLOUD.serverBal = p.coins; ACC.id = p.nickname;
  cloudWalletSync();
  if (oldLv && p.level > oldLv) { cloudToast('🎉 레벨 업! Lv.' + p.level); if (typeof attBurst === 'function') attBurst(16); }
  if (CLOUD.pfOpen) pfRender();
}
function cloudRefreshProfile() { if (CLOUD.user && CLOUD.profile) cloudLoadProfile(false).then(function () { accRender(); }); }
/* 분필이 바뀌면 다른 기기 화면에도 바로 (실시간) + 30초마다 한 번 더 확인 */
function cloudSubscribe() {
  var uid = CLOUD.user.id;
  try {
    CLOUD.chan = CLOUD.sb.channel('pf-' + uid).on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'profiles', filter: 'id=eq.' + uid }, function (pl) {
      if (pl && pl.new) { var before = CLOUD.serverBal; cloudSetProfile(Object.assign({}, CLOUD.profile, pl.new)); if (!CLOUD.q.length && before != null && pl.new.coins > before && !CLOUD.qBusy) walletRender(); accRender(); }
    }).subscribe();
  } catch (e) {}
  clearInterval(CLOUD.pollT);
  CLOUD.pollT = setInterval(function () { if (document.visibilityState === 'visible') { cloudRefreshProfile(); if (CLOUD.q.length) cloudFlush(); } }, 30000);
}

/* ---------- 게임 기록 (gamehub_* 저장소) ---------- */
function cloudMeta() { try { return JSON.parse(localStorage.getItem('gamehub_cloud_meta') || '{}') || {}; } catch (e) { return {}; } }
function cloudMetaSave(m) { try { CLOUD.applying = true; localStorage.setItem('gamehub_cloud_meta', JSON.stringify(m)); } catch (e) {} CLOUD.applying = false; }
function cloudMarkDirty(k) {
  var m = cloudMeta(); m[k] = Date.now(); cloudMetaSave(m);
  CLOUD.dirty[k] = 1; cloudRenderState();
  clearTimeout(CLOUD.pushT); CLOUD.pushT = setTimeout(cloudPushSaves, 1500);
}
function cloudPayload(all) {
  var m = cloudMeta(), out = {}, n = 0;
  try {
    for (var i = 0; i < localStorage.length; i++) {
      var k = localStorage.key(i);
      if (!accSyncable(k) || (!all && !CLOUD.dirty[k])) continue;
      out[k] = { v: localStorage.getItem(k), t: m[k] || 1 }; n++;
    }
  } catch (e) {}
  return n ? out : (all ? {} : null);
}
function cloudApplySaves(data) {
  if (!data) return;
  var m = cloudMeta(), changed = 0;
  CLOUD.applying = true;
  try {
    Object.keys(data).forEach(function (k) {
      var it = data[k]; if (!accSyncable(k) || !it || typeof it.v !== 'string') return;
      if ((m[k] || 0) < it.t || localStorage.getItem(k) === null) { localStorage.setItem(k, it.v); m[k] = it.t; changed++; }
    });
  } catch (e) {}
  CLOUD.applying = false;
  cloudMetaSave(m);
  if (changed) { if (typeof walletRender === 'function') walletRender(); if (typeof attRender === 'function') attRender(); }
}
function cloudSyncSaves(all) {
  if (!CLOUD.user) return Promise.resolve();
  var payload = cloudPayload(all);
  if (!payload) return Promise.resolve();
  var sent = Object.keys(payload);
  sent.forEach(function (k) { delete CLOUD.dirty[k]; });
  CLOUD.saving = true; cloudRenderState();
  return CLOUD.sb.rpc('save_merge', { p_data: payload }).then(function (r) {
    CLOUD.saving = false;
    if (r.error || !r.data || !r.data.ok) throw (r.error || new Error((r.data && r.data.error) || 'save'));
    CLOUD.saveFail = false; CLOUD.lastSave = Date.now();
    cloudApplySaves(r.data.data);
    cloudRenderState();
  }).catch(function (e) {
    CLOUD.saving = false;
    sent.forEach(function (k) { CLOUD.dirty[k] = 1; });
    if (!CLOUD.saveFail) cloudToast('⚠️ 게임 기록 저장에 실패했어요. 잠시 뒤 다시 저장할게요.');
    CLOUD.saveFail = true; cloudRenderState();
    if (/too_big/.test(String(e && e.message))) cloudToast('⚠️ 저장할 기록이 너무 커요');
    clearTimeout(CLOUD.pushT); CLOUD.pushT = setTimeout(cloudPushSaves, 15000);
  });
}
function cloudPushSaves() { clearTimeout(CLOUD.pushT); return cloudSyncSaves(false); }
function cloudRetry() { CLOUD.fail = 0; cloudFlush(); cloudSyncSaves(true); cloudRefreshProfile(); }

/* =====================================================================
   분필 큐: 받기 · 쓰기 · 카지노 · 후원을 서버에 차례로 보내요
   ===================================================================== */
function cloudQKey() { return 'gamehub_cloud_q'; }
function cloudLoadQueue() {
  try {
    var d = JSON.parse(localStorage.getItem(cloudQKey()) || 'null');
    CLOUD.q = d && d.uid === CLOUD.user.id && Array.isArray(d.ops) ? d.ops : [];
  } catch (e) { CLOUD.q = []; }
}
function cloudSaveQueue() { try { localStorage.setItem(cloudQKey(), JSON.stringify({ uid: CLOUD.user && CLOUD.user.id, ops: CLOUD.q })); } catch (e) {} }
/* 이 기기 지갑 = 서버 잔액 + 아직 못 보낸 기록 */
function cloudWalletSync() {
  if (CLOUD.serverBal == null) return;
  var pend = CLOUD.q.reduce(function (s, o) { return s + (o.d || 0); }, 0);
  var w = walletLoad(); w.coins = Math.max(0, CLOUD.serverBal + pend);
  try { localStorage.setItem(WALLET_KEY, JSON.stringify(w)); } catch (e) {}
  if (typeof walletRender === 'function') walletRender();
}
function cloudQueue(fn, params, d, cb) {
  CLOUD.q.push({ fn: fn, p: params, d: d, at: Date.now(), cb: cb || undefined });
  cloudSaveQueue(); cloudWalletSync(); cloudRenderState();
  cloudFlush();
}
function cloudFlush() {
  if (!CLOUD.user || !CLOUD.profile || CLOUD.qBusy || !CLOUD.q.length) return;
  CLOUD.qBusy = true; clearTimeout(CLOUD.retryT);
  var op = CLOUD.q[0];
  CLOUD.sb.rpc(op.fn, op.p).then(function (r) {
    if (r.error) {
      var m = String(r.error.message || '');
      if (/banned/.test(m)) { CLOUD.qBusy = false; cloudToast(cloudErr(r.error)); CLOUD.sb.auth.signOut(); return; }
      if (/not_logged_in|JWT/i.test(m)) throw r.error;
      if (r.error.code && /^(22|23|42|P0)/.test(r.error.code)) { CLOUD.q.shift(); cloudSaveQueue(); cloudToast('⚠️ 분필 기록 하나가 서버에서 거절됐어요'); }
      else throw r.error;
    } else {
      var res = r.data || {};
      CLOUD.q.shift(); cloudSaveQueue();
      if (typeof res.balance === 'number') CLOUD.serverBal = res.balance;
      if (!res.ok) {
        if (res.error === 'daily_cap') cloudToast('오늘 받을 수 있는 분필은 다 받았어요 (하루 제한)');
        else if (res.error === 'insufficient') cloudToast('분필이 모자라서 처리하지 못했어요');
        else if (res.error === 'no_user') cloudToast('받을 친구가 계정에 로그인돼 있지 않아요');
        else cloudToast('⚠️ 분필 처리 실패 (' + res.error + ')');
      } else if (op.d > 0 && typeof res.given === 'number' && res.given < op.d && !res.dup && op.cb !== 'cloudCasinoDone') {
        cloudToast('하루 제한 때문에 ' + res.given + '개만 받았어요');
      }
      if (op.cb && window[op.cb]) try { window[op.cb](res); } catch (e) {}
    }
    CLOUD.fail = 0; CLOUD.qBusy = false; cloudWalletSync(); cloudRenderState();
    if (CLOUD.q.length) cloudFlush();
    else { clearTimeout(CLOUD.badgeT); CLOUD.badgeT = setTimeout(cloudBadges, 3000); }
  }).catch(function () {
    CLOUD.qBusy = false; CLOUD.fail++;
    if (CLOUD.fail === 1) cloudToast('⚠️ 분필 저장에 실패했어요. 연결되면 자동으로 다시 보낼게요.');
    cloudRenderState();
    CLOUD.retryT = setTimeout(cloudFlush, Math.min(60000, 2000 * Math.pow(2, CLOUD.fail)));
  });
}
/* 게임에서 부르는 함수들 (livechat.js · casino.js · cozy.js · attend.js) */
function cloudEarn(reason, amount, ref) { if (amount > 0) cloudQueue('coin_earn', { p_reason: reason, p_amount: Math.round(amount), p_ref: ref || cloudRef(reason) }, Math.round(amount)); }
function cloudSpend(reason, amount, ref) { if (amount > 0) cloudQueue('coin_spend', { p_reason: reason, p_amount: Math.round(amount), p_ref: ref || cloudRef(reason) }, -Math.round(amount)); }
function cloudCasino(stake, mult, game, cb) {
  var net = Math.floor(stake * mult) - stake;
  if (cb) { CLOUD.csCb = cb; cloudQueue('casino_settle', { p_stake: stake, p_mult: mult, p_ref: cloudRef('cs'), p_game: game || '' }, net, 'cloudCasinoDone'); }
  else cloudQueue('casino_settle', { p_stake: stake, p_mult: mult, p_ref: cloudRef('cs'), p_game: game || '' }, net);
}
function cloudCasinoDone(res) { var f = CLOUD.csCb; CLOUD.csCb = null; if (f) f(res); }
/* 후원은 바로 서버에서 확인해요 (받는 친구 계정에 바로 들어가요) */
function cloudDonate(to, amount, ref, meta) {
  if (!/^[0-9a-f-]{36}$/i.test(String(to))) { cloudToast('이 친구는 계정으로 로그인돼 있지 않아서 후원할 수 없어요'); return Promise.resolve(false); }
  return CLOUD.sb.rpc('donate_send', { p_to: to, p_amount: amount, p_ref: 'don:' + ref, p_meta: meta || {} }).then(function (r) {
    if (r.error) throw r.error;
    var d = r.data || {};
    if (typeof d.balance === 'number') { CLOUD.serverBal = d.balance; cloudWalletSync(); }
    if (!d.ok) { cloudToast(d.error === 'insufficient' ? '분필이 모자라요 😢' : d.error === 'no_user' ? '받을 친구가 계정에 로그인돼 있지 않아요' : '후원이 안 됐어요 (' + d.error + ')'); return false; }
    setTimeout(cloudBadges, 2000);
    return true;
  }).catch(function (e) { cloudToast('⚠️ 후원을 못 보냈어요: ' + cloudErr(e)); return false; });
}
function cloudBadges() {
  if (!CLOUD.user || !CLOUD.profile) return;
  CLOUD.sb.rpc('badges_refresh').then(function (r) {
    var n = r.data && r.data.new;
    if (n && n.length) {
      cloudLoadMeta().then(function () {
        n.forEach(function (id, i) { var b = cloudBadge(id); if (b) setTimeout(function () { cloudToast('🏅 새 배지! ' + b.emoji + ' ' + b.name); }, 2800 * i); });
        if (CLOUD.pfOpen) pfRender();
      });
    }
  }).catch(function () {});
}
function cloudBadge(id) { for (var i = 0; i < CLOUD.badges.length; i++) if (CLOUD.badges[i].id === id) return CLOUD.badges[i]; return null; }
function cloudLoadMeta() {
  var uid = CLOUD.user && CLOUD.user.id; if (!uid) return Promise.resolve();
  return Promise.all([
    CLOUD.sb.from('shop_items').select('*').order('sort'),
    CLOUD.sb.from('badges').select('*').order('sort'),
    CLOUD.sb.from('inventory').select('item_id,acquired_at').eq('user_id', uid),
    CLOUD.sb.from('achievements').select('badge_id,earned_at').eq('user_id', uid)
  ]).then(function (rs) {
    if (rs[0].data) CLOUD.items = rs[0].data;
    if (rs[1].data) CLOUD.badges = rs[1].data;
    if (rs[2].data) CLOUD.inv = rs[2].data.map(function (x) { return x.item_id; });
    if (rs[3].data) CLOUD.ach = rs[3].data;
  }).catch(function () {});
}

/* ---------- 출석체크 · 분필 상자 (서버가 뽑아요) ---------- */
function cloudDay(s) { var p = String(s || '').split('-'); return p.length === 3 ? (+p[0]) + '-' + (+p[1]) + '-' + (+p[2]) : ''; }
function cloudLoadAttend() {
  CLOUD.sb.from('attendance').select('*').eq('user_id', CLOUD.user.id).maybeSingle().then(function (r) {
    if (!r.data || typeof attLoad !== 'function') return;
    var a = r.data, d = attLoad();
    d.last = cloudDay(a.last_day); d.streak = a.streak; d.total = a.total; d.lastGot = a.last_got;
    d.boxDay = cloudDay(a.box_day); d.boxN = a.box_n;
    attSave(d); attRender();
  }).catch(function () {});
}
function cloudAttendCheck() {
  var b = document.querySelector('#att-box .att-btn'); if (b) b.disabled = true;
  CLOUD.sb.rpc('attend_check').then(function (r) {
    if (r.error) throw r.error;
    var x = r.data || {}, d = attLoad();
    if (typeof x.balance === 'number') { CLOUD.serverBal = x.balance; cloudWalletSync(); }
    if (!x.ok && x.error !== 'already') throw new Error(x.error);
    d.last = attDay(); d.streak = x.streak; d.total = x.total; d.lastGot = x.ok ? x.got : x.last_got; attSave(d); attRender();
    if (!x.ok) return cloudToast('오늘은 이미 출석했어요 ✅');
    cloudToast((x.tag ? x.tag + ' ' : '📅 출석 ') + '+' + x.got + ' 🖍️' + (x.bonus ? ' (7일 연속 보너스 포함!)' : ''));
    var bb = document.querySelector('#att-box .att-btn'); if (bb) bb.classList.add('pop');
    if (x.tag) attBurst(x.roll >= 1000 ? 40 : 22);
    cloudRefreshProfile(); setTimeout(cloudBadges, 1500);
  }).catch(function (e) { if (b) b.disabled = false; cloudToast('⚠️ 출석체크를 못 했어요. ' + cloudErr(e)); });
}
function cloudGiftbox(g) {
  g.disabled = true;
  CLOUD.sb.rpc('giftbox_open').then(function (r) {
    if (r.error) throw r.error;
    var x = r.data || {}, d = attLoad();
    d.boxDay = attDay(); d.boxN = x.box_n || d.boxN; attSave(d);
    if (!x.ok) { cloudToast('오늘 분필 상자는 다 열었어요'); g.remove(); return; }
    if (typeof x.balance === 'number') { CLOUD.serverBal = x.balance; cloudWalletSync(); }
    var n = x.got;
    cloudToast((n >= 300 ? '🎰 상자 대박!! ' : n >= 50 ? '🎉 상자 대박! ' : '🎁 분필 상자 ') + '+' + n + ' 🖍️ (오늘 ' + x.box_n + '/' + ATT_BOX_MAX + ')');
    if (n >= 50) attBurst(n >= 300 ? 30 : 14);
    g.classList.add('open'); setTimeout(function () { g.remove(); }, 500);
    cloudRefreshProfile();
  }).catch(function (e) { g.disabled = false; cloudToast('⚠️ 상자를 못 열었어요. ' + cloudErr(e)); });
}

/* ---------- 로그아웃 ---------- */
function cloudLogout(force) {
  var pend = CLOUD.q.length;
  if (!force && !confirm(pend ? '아직 서버에 못 보낸 분필 기록이 ' + pend + '개 있어요.\n지금 로그아웃하면 그 기록은 사라져요. 그래도 로그아웃할까요?' : '로그아웃할까요?\n이 기기에 있는 기록은 지워져요. (계정에는 그대로 저장돼 있어요)')) return;
  var p = CLOUD.user && Object.keys(CLOUD.dirty).length ? cloudPushSaves() : Promise.resolve();
  Promise.resolve(p).catch(function () {}).then(function () { return CLOUD.sb.auth.signOut(); }).catch(function () {}).then(function () {
    cloudStop();
    accWipe();
    try { CLOUD_SKIP.forEach(function (k) { if (k !== 'gamehub_keep_login') localStorage.removeItem(k); }); localStorage.removeItem('gamehub_player_id'); } catch (e) {}
    if (typeof walletRender === 'function') walletRender();
    if (typeof attRender === 'function') attRender();
    accRender();
  });
}

/* =====================================================================
   🪪 프로필 페이지
   ===================================================================== */
var PF_EMOJI = ['🐱', '🐶', '🐰', '🐹', '🐻', '🐼', '🦊', '🐸', '🐥', '🐧', '🦄', '🐙', '🐯', '🐨', '🐮', '🐷'];
var PF_AV_IMG = { av_ham1: 'img/pets/ham1-3.png', av_ham2: 'img/pets/ham2-2.png', av_ham3: 'img/pets/ham3-1.png', av_duck: 'img/pets/duck1-1.png' };
var PF_AV_CAT = { av_cat1: 'cat1-1', av_cat2: 'cat2-1', av_cat3: 'cat3-1', av_cat4: 'cat4-1' };
var PF_FREE = { f_none: '없음', f_chalk: '분필 점선', bg_board: '칠판' };
var PF_REASON = { welcome: '🎁 가입 선물', solo: '🎮 혼자 하기 · 힐링', rank: '🏆 같이하기 보상', cat_snack: '🍮 고양이 간식', casino: '🎰 분필 카지노',
  donate: '💸 후원 보냄', donate_recv: '💝 후원 받음', attend: '📅 출석체크', giftbox: '🎁 분필 상자', shop: '🛍️ 꾸미기 상점', admin: '🔧 관리자 조정', misc: '🖍️ 사용' };

function cloudLevelInfo(xp) {
  var lv = Math.floor(Math.sqrt(Math.max(0, xp) / 30)) + 1, a = 30 * (lv - 1) * (lv - 1), b = 30 * lv * lv;
  return { lv: lv, cur: xp - a, need: b - a, pct: Math.max(0, Math.min(100, (xp - a) / (b - a) * 100)) };
}
/* 캐릭터 그림 (이모지 · 햄찌 · 오리 · 고양이) */
function cloudCharHtml(id, size) {
  size = size || 56;
  if (!id || id.indexOf('emoji:') === 0) return '<span class="pf-emo" style="font-size:' + Math.round(size * 0.62) + 'px">' + cloudEsc((id || 'emoji:🐱').slice(6)) + '</span>';
  if (PF_AV_IMG[id]) return '<img class="pf-char-img" src="' + PF_AV_IMG[id] + '" alt="">';
  var key = PF_AV_CAT[id], at = typeof CN_ATLAS !== 'undefined' && CN_ATLAS[key];
  if (at) {
    var k = size * 0.9 / Math.max(at[2], at[3]);
    return '<span class="pf-char-cat" style="width:' + Math.round(at[2] * k) + 'px;height:' + Math.round(at[3] * k) + 'px;background-size:' + Math.round(1536 * k) + 'px ' + Math.round(536 * k) + 'px;background-position:' + Math.round(-at[0] * k) + 'px ' + Math.round(-at[1] * k) + 'px"></span>';
  }
  return '<span class="pf-emo">🐱</span>';
}
/* 프로필 사진이 있으면 사진, 없으면 이름 첫 글자를 동그라미에 보여 줘요 */
function cloudAvatarHtml(p, cls, size) {
  if (p && p.avatar_url) return '<span class="pf-av pf-fr-f_none ' + (cls || '') + '"><img class="pf-photo" src="' + cloudEsc(p.avatar_url) + '" alt="" referrerpolicy="no-referrer"></span>';
  var ch = String((p && p.nickname) || '?').trim().charAt(0) || '?';
  return '<span class="pf-av pf-fr-f_none pf-initial ' + (cls || '') + '">' + cloudEsc(ch) + '</span>';
}
function pfOpen(tab) {
  if (!CLOUD.profile) return;
  ACC.menuOpen = false; accRender();
  CLOUD.pfOpen = true; if (tab) CLOUD.pfTab = tab;
  var el = document.getElementById('pf-page');
  if (!el) { el = document.createElement('div'); el.id = 'pf-page'; el.className = 'pf-page'; document.body.appendChild(el); }
  el.style.display = 'block';
  document.body.classList.add('pf-noscroll');
  pfRender();
  cloudLoadMeta().then(pfRender);
  cloudRefreshProfile();
  cloudBadges();
}
function pfClose() {
  CLOUD.pfOpen = false;
  var el = document.getElementById('pf-page'); if (el) el.style.display = 'none';
  document.body.classList.remove('pf-noscroll');
}
function pfMsg(t, ok) { var m = document.getElementById('pf-msg'); if (m) { m.textContent = t; m.classList.toggle('ok', !!ok); } else cloudToast(t); }
function pfTab(t) { CLOUD.pfTab = t; if (t === 'log') pfLoadLog(); if (t === 'admin') pfAdminLoad(); pfRender(); }
function pfRender() {
  var el = document.getElementById('pf-page'); if (!el || !CLOUD.pfOpen || !CLOUD.profile) return;
  var p = CLOUD.profile, L = cloudLevelInfo(p.xp), t = CLOUD.pfTab;
  var tabs = [['set', '✏️ 내 정보'], ['badge', '🏅 배지'], ['log', '🧾 분필 내역']];
  if (p.is_admin) tabs.push(['admin', '👥 회원 관리']);
  var h = '<div class="pf-wrap">' +
    '<div class="pf-top"><button class="back-btn pf-back" onclick="pfClose()">← 게임판으로</button><span class="pf-save cl-state-live">' + cloudStateText() + '</span></div>' +
    '<div class="pf-hero pf-bg-bg_board">' + cloudAvatarHtml(p, 'pf-av-big', 96) +
      '<div class="pf-who"><div class="pf-nick">' + cloudEsc(p.nickname) + '</div><div class="pf-mail">' + cloudEsc(p.email || '') + '</div>' +
      '<div class="pf-lv"><b>Lv.' + p.level + '</b><div class="pf-xp"><i style="width:' + L.pct.toFixed(1) + '%"></i></div><small>경험치 ' + L.cur + ' / ' + L.need + '</small></div></div>' +
      '<div class="pf-coins">' + CHALK_IMG + '<b class="coin-balance">' + walletCoins() + '</b><small>분필</small></div>' +
      '<div class="pf-mini-badges">' + CLOUD.ach.slice(0, 6).map(function (a) { var b = cloudBadge(a.badge_id); return b ? '<span title="' + cloudEsc(b.name) + '">' + b.emoji + '</span>' : ''; }).join('') + '</div>' +
    '</div>' +
    '<div class="pf-tabs">' + tabs.map(function (x) { return '<button class="' + (x[0] === t ? 'on' : '') + '" onclick="pfTab(\'' + x[0] + '\')">' + x[1] + '</button>'; }).join('') + '</div>' +
    '<div class="acc-msg cl-msg" id="pf-msg"></div><div class="pf-body">' +
    (t === 'badge' ? pfBadgeHtml() : t === 'log' ? pfLogHtml() : t === 'admin' ? pfAdminHtml() : pfSetHtml()) +
    '</div></div>';
  el.innerHTML = h;
}
/* 🎨 꾸미기 */
function pfOwned(id) { return PF_FREE[id] !== undefined || CLOUD.inv.indexOf(id) > -1; }
function pfDecoHtml() {
  var p = CLOUD.profile, items = CLOUD.items;
  function tile(kind, id, name, price, prev) {
    var using = kind === 'avatar' ? p.avatar === id && !(p.avatar_url && !(p.settings && p.settings.show === 'char')) : p[kind] === id;
    var own = kind === 'avatar' && id.indexOf('emoji:') === 0 ? true : pfOwned(id);
    return '<button class="pf-item' + (using ? ' using' : '') + (own ? '' : ' locked') + '" onclick="pfPick(\'' + kind + '\',\'' + cloudEsc(id) + '\')">' +
      '<span class="pf-item-prev">' + prev + '</span><span class="pf-item-name">' + cloudEsc(name) + '</span>' +
      '<span class="pf-item-price">' + (using ? '✅ 사용 중' : own ? '보유' : CHALK_IMG + price) + '</span></button>';
  }
  var av = PF_EMOJI.map(function (e) { return tile('avatar', 'emoji:' + e, '기본', 0, cloudCharHtml('emoji:' + e, 52)); }).join('') +
    items.filter(function (i) { return i.kind === 'avatar'; }).map(function (i) { return tile('avatar', i.id, i.name, i.price, cloudCharHtml(i.id, 52)); }).join('');
  var fr = tile('frame', 'f_none', '없음', 0, '<span class="pf-av pf-fr-f_none">' + cloudCharHtml(p.avatar, 40) + '</span>') +
    items.filter(function (i) { return i.kind === 'frame'; }).map(function (i) { return tile('frame', i.id, i.name, i.price, '<span class="pf-av pf-fr-' + i.id + '">' + cloudCharHtml(p.avatar, 40) + '</span>'); }).join('');
  var bg = tile('bg', 'bg_board', '칠판', 0, '<span class="pf-bgprev pf-bg-bg_board"></span>') +
    items.filter(function (i) { return i.kind === 'bg'; }).map(function (i) { return tile('bg', i.id, i.name, i.price, '<span class="pf-bgprev pf-bg-' + i.id + '"></span>'); }).join('');
  return '<div class="pf-sec"><h3>📷 프로필 사진</h3><div class="pf-photo-row">' +
      '<label class="btn btn-ghost">사진 고르기<input type="file" accept="image/*" hidden onchange="pfPhoto(this)"></label>' +
      (p.avatar_url ? '<button class="btn btn-ghost" onclick="pfShow(\'' + (p.settings && p.settings.show === 'char' ? 'photo' : 'char') + '\')">' + (p.settings && p.settings.show === 'char' ? '사진으로 보이기' : '캐릭터로 보이기') + '</button><button class="btn btn-ghost" onclick="pfPhotoDel()">사진 지우기</button>' : '') +
      '<span class="acc-hint">사진이 있으면 캐릭터 대신 사진이 보여요</span></div></div>' +
    '<div class="pf-sec"><h3>🐾 캐릭터</h3><div class="pf-grid">' + av + '</div></div>' +
    '<div class="pf-sec"><h3>🖼️ 테두리</h3><div class="pf-grid">' + fr + '</div></div>' +
    '<div class="pf-sec"><h3>🌈 배경</h3><div class="pf-grid">' + bg + '</div></div>' +
    '<div class="pf-sec"><h3>🎒 내 꾸미기 아이템 (' + CLOUD.inv.length + '개)</h3><div class="pf-inv">' +
      (CLOUD.inv.length ? CLOUD.inv.map(function (id) { var it = items.filter(function (i) { return i.id === id; })[0]; return '<span class="acc-pill">' + cloudEsc(it ? it.name : id) + '</span>'; }).join('') : '<span class="acc-hint">아직 산 아이템이 없어요. 분필로 사 보세요!</span>') +
    '</div></div>';
}
function pfPick(kind, id) {
  var p = CLOUD.profile;
  var own = kind === 'avatar' && id.indexOf('emoji:') === 0 ? true : pfOwned(id);
  if (!own) {
    var it = CLOUD.items.filter(function (i) { return i.id === id; })[0]; if (!it) return;
    if (walletCoins() < it.price) return pfMsg('분필이 모자라요 😢 (' + it.price + '개 필요)');
    if (!confirm('"' + it.name + '" 을(를) 분필 ' + it.price + '개로 살까요?')) return;
    if (CLOUD.q.length) cloudFlush();
    pfMsg('사는 중…', true);
    CLOUD.sb.rpc('shop_buy', { p_item: id }).then(function (r) {
      if (r.error) throw r.error;
      var d = r.data || {};
      if (typeof d.balance === 'number') { CLOUD.serverBal = d.balance; cloudWalletSync(); }
      if (!d.ok && d.error !== 'owned') return pfMsg(d.error === 'insufficient' ? '분필이 모자라요 😢' : '살 수 없어요 (' + d.error + ')');
      if (CLOUD.inv.indexOf(id) < 0) CLOUD.inv.push(id);
      cloudToast('🛍️ ' + it.name + ' 을(를) 샀어요!');
      pfApply(kind, id);
      setTimeout(cloudBadges, 1200);
    }).catch(function (e) { pfMsg(cloudErr(e)); });
    return;
  }
  pfApply(kind, id);
}
function pfApply(kind, id) {
  var up = {}; up[kind] = id;
  if (kind === 'avatar') up.settings = Object.assign({}, CLOUD.profile.settings || {}, { show: 'char' });
  pfUpdate(up, '바꿨어요 ✨');
}
function pfUpdate(up, okText) {
  return CLOUD.sb.from('profiles').update(up).eq('id', CLOUD.user.id).select().single().then(function (r) {
    if (r.error) throw r.error;
    cloudSetProfile(r.data); accRender(); pfRender(); if (okText) pfMsg(okText, true);
    return true;
  }).catch(function (e) { pfMsg(cloudErr(e)); return false; });
}
function pfShow(v) { pfUpdate({ settings: Object.assign({}, CLOUD.profile.settings || {}, { show: v }) }); }
function pfPhoto(inp) {
  var f = inp.files && inp.files[0]; if (!f) return;
  if (!/^image\//.test(f.type)) return pfMsg('사진 파일을 골라 주세요');
  var fr = new FileReader();
  fr.onload = function () {
    var im = new Image();
    im.onload = function () {   /* 가운데를 정사각형으로 잘라 160px로 줄여요 */
      var s = Math.min(im.width, im.height), c = document.createElement('canvas'); c.width = c.height = 160;
      c.getContext('2d').drawImage(im, (im.width - s) / 2, (im.height - s) / 2, s, s, 0, 0, 160, 160);
      var url = c.toDataURL('image/jpeg', 0.82);
      pfUpdate({ avatar_url: url, settings: Object.assign({}, CLOUD.profile.settings || {}, { show: 'photo' }) }, '프로필 사진을 바꿨어요 📷');
    };
    im.onerror = function () { pfMsg('사진을 읽지 못했어요'); };
    im.src = fr.result;
  };
  fr.readAsDataURL(f);
}
function pfPhotoDel() { if (confirm('프로필 사진을 지울까요?')) pfUpdate({ avatar_url: null }, '사진을 지웠어요'); }
/* 🏅 배지 */
function pfBadgeHtml() {
  var got = {}; CLOUD.ach.forEach(function (a) { got[a.badge_id] = a.earned_at; });
  if (!CLOUD.badges.length) return (typeof skel === 'function' ? skel('list', 4) : '<div class="acc-admin-empty">불러오는 중…</div>');
  var list = CLOUD.badges.filter(function (b) { return b.id !== 'shop_1' && b.id !== 'shop_5'; });   /* 꾸미기 상점이 없어서 뺐어요 */
  return '<div class="pf-sec"><h3>모은 배지 ' + list.filter(function (b) { return got[b.id]; }).length + ' / ' + list.length + '</h3><div class="pf-badges">' +
    list.map(function (b) {
      var on = got[b.id];
      return '<div class="pf-badge' + (on ? ' on' : '') + '"><span class="pf-badge-ic">' + (on ? b.emoji : '🔒') + '</span><b>' + cloudEsc(b.name) + '</b><small>' + cloudEsc(b.descr) + '</small>' +
        (on ? '<i>' + accDay(on) + '</i>' : '') + '</div>';
    }).join('') + '</div></div>';
}
/* 🧾 분필 내역 · 구매 내역 */
function pfLoadLog() {
  var uid = CLOUD.user.id;
  Promise.all([
    CLOUD.sb.from('coin_ledger').select('delta,balance,reason,meta,created_at').eq('user_id', uid).order('id', { ascending: false }).limit(80),
    CLOUD.sb.from('purchases').select('item_id,kind,price,created_at').eq('user_id', uid).order('id', { ascending: false }).limit(50)
  ]).then(function (rs) { CLOUD.ledger = rs[0].data || []; CLOUD.purchases = rs[1].data || []; pfRender(); }).catch(function (e) { pfMsg(cloudErr(e)); });
}
function pfLogHtml() {
  if (!CLOUD.ledger) return (typeof skel === 'function' ? skel('list', 4) : '<div class="acc-admin-empty">불러오는 중…</div>');
  var name = function (id) { var it = CLOUD.items.filter(function (i) { return i.id === id; })[0]; return it ? it.name : id; };
  return '<div class="pf-sec"><h3>🖍️ 분필 받고 쓴 기록 (최근 80개)</h3>' + (CLOUD.q.length ? '<div class="acc-hint">⏳ 아직 서버로 보내는 중인 기록 ' + CLOUD.q.length + '개</div>' : '') +
    '<div class="pf-log">' + (CLOUD.ledger.length ? CLOUD.ledger.map(function (l) {
      var extra = l.reason === 'shop' && l.meta && l.meta.item ? ' · ' + name(l.meta.item) : l.reason === 'casino' && l.meta ? ' · ×' + l.meta.mult : '';
      return '<div class="pf-log-row"><span class="pf-log-r">' + (PF_REASON[l.reason] || l.reason) + cloudEsc(extra) + '</span><b class="' + (l.delta >= 0 ? 'plus' : 'minus') + '">' + (l.delta >= 0 ? '+' : '') + l.delta + '</b>' +
        '<small>' + accTime(l.created_at) + ' · 잔액 ' + l.balance + '</small></div>';
    }).join('') : '<div class="acc-admin-empty">아직 기록이 없어요</div>') + '</div></div>' +
    '<div class="pf-sec"><h3>🛍️ 구매 내역</h3><div class="pf-log">' + (CLOUD.purchases.length ? CLOUD.purchases.map(function (x) {
      return '<div class="pf-log-row"><span class="pf-log-r">' + cloudEsc(name(x.item_id)) + '</span><b class="minus">-' + x.price + '</b><small>' + accTime(x.created_at) + '</small></div>';
    }).join('') : '<div class="acc-admin-empty">아직 산 게 없어요</div>') + '</div></div>';
}
/* ⚙️ 설정 */
function pfSetHtml() {
  var p = CLOUD.profile, google = CLOUD.user && CLOUD.user.app_metadata && CLOUD.user.app_metadata.provider === 'google';
  return '<div class="pf-sec"><h3>📷 프로필 사진</h3><div class="pf-photo-row">' + cloudAvatarHtml(p, 'pf-av-mid') +
      '<label class="btn btn-ghost">사진 올리기<input type="file" accept="image/*" hidden onchange="pfPhoto(this)"></label>' +
      (p.avatar_url ? '<button class="btn btn-ghost" onclick="pfPhotoDel()">사진 지우기</button>' : '') +
      '<span class="acc-hint">가운데를 동그랗게 잘라서 작게 줄여 올려요</span></div></div>' +
    '<div class="pf-sec"><h3>✏️ 닉네임</h3><div class="pf-row"><input id="pf-nick" maxlength="12" value="' + cloudEsc(p.nickname) + '"><button class="btn btn-primary" onclick="pfNick()">바꾸기</button></div></div>' +
    '<div class="pf-sec"><h3>📧 계정</h3><div class="acc-hint">' + cloudEsc(p.email || '') + (google ? ' · 구글 계정으로 로그인' : '') + ' · 가입 ' + accDay(p.created_at) + '</div>' +
      '<label class="cl-keep"><input type="checkbox"' + (cloudKeep() ? ' checked' : '') + ' onchange="cloudSetKeep(this.checked)"> 로그인 상태 유지 (다음 로그인부터 적용)</label></div>' +
    '<div class="pf-sec"><h3>🔑 비밀번호 바꾸기</h3>' + (google ? '<div class="acc-hint">구글 계정으로 로그인했다면 비밀번호를 정해 두면 이메일로도 로그인할 수 있어요.</div>' : '') +
      '<div class="pf-row"><input id="pf-pw" type="password" placeholder="새 비밀번호 (6글자 이상)" maxlength="72" autocomplete="new-password"><input id="pf-pw2" type="password" placeholder="한 번 더" maxlength="72" autocomplete="new-password"><button class="btn btn-primary" onclick="cloudNewPw(true)">바꾸기</button></div></div>' +
    '<div class="pf-sec"><h3>💾 저장</h3><div class="acc-hint cl-state-live">' + cloudStateText() + '</div><div class="acc-hint">게임 기록 · 설정 · 분필은 자동으로 서버에 저장돼요. 다른 기기에서 로그인해도 그대로 이어서 할 수 있어요.</div>' +
      '<div class="pf-row"><button class="btn btn-ghost" onclick="cloudRetry();pfMsg(\'지금 저장하는 중…\',true)">지금 저장하기</button></div></div>' +
    '<div class="pf-sec"><h3>📦 예전 아이디 기록 가져오기</h3><div class="acc-hint">예전 아이디/비밀번호 계정의 게임 기록(최고 기록 · 진행 상황 · 설정)을 이 계정으로 옮겨요. 분필은 옮겨지지 않으니 필요하면 관리자에게 말해 주세요.</div>' +
      '<div class="pf-row"><input id="pf-old-id" placeholder="예전 아이디" maxlength="16" autocomplete="off"><input id="pf-old-pw" type="password" placeholder="예전 비밀번호" maxlength="64" autocomplete="off"><button class="btn btn-ghost" onclick="pfImportOld()">가져오기</button></div></div>' +
    '<div class="pf-sec"><button class="btn btn-ghost" onclick="cloudLogout()">🚪 로그아웃</button></div>';
}
function pfNick() {
  var v = cloudVal('pf-nick').trim(); if (!v) return pfMsg('닉네임을 써 주세요');
  pfUpdate({ nickname: v }, '닉네임을 바꿨어요 ✏️').then(function (ok) {
    var nm = document.getElementById('in-name');
    if (ok && nm && !nm.disabled && typeof me !== 'undefined') { nm.value = CLOUD.profile.nickname; me.name = CLOUD.profile.nickname; }
  });
}
function pfImportOld() {
  var id = cloudVal('pf-old-id').trim(), pw = cloudVal('pf-old-pw');
  if (!id || !pw) return pfMsg('예전 아이디와 비밀번호를 써 주세요');
  pfMsg('예전 서버에서 불러오는 중… (서버가 잠들어 있으면 30초쯤 걸려요)', true);
  accApi('/api/auth/login', 'POST', { id: id, password: pw }, false, true).then(function (j) {
    if (j._status !== 200 || !j.blob) return pfMsg(j.message || '불러오지 못했어요 (' + j._status + ')');
    var m = cloudMeta(), now = Date.now(), n = 0;
    CLOUD.applying = true;
    Object.keys(j.blob).forEach(function (k) { if (accSyncable(k) && typeof j.blob[k] === 'string') { localStorage.setItem(k, j.blob[k]); m[k] = now; CLOUD.dirty[k] = 1; n++; } });
    CLOUD.applying = false; cloudMetaSave(m);
    cloudPushSaves().then(function () { pfMsg('기록 ' + n + '개를 가져왔어요 📦 (새로고침하면 모든 게임에 반영돼요)', true); });
  }).catch(function () { pfMsg('예전 서버에 연결이 안 돼요'); });
}
/* 👥 회원 관리 (Supabase 관리자) */
function pfAdminLoad() {
  CLOUD.sb.rpc('admin_users', { p_q: CLOUD.adminQ || '' }).then(function (r) { if (r.error) throw r.error; CLOUD.adminList = r.data || []; pfRender(); }).catch(function (e) { pfMsg(cloudErr(e)); });
}
function pfAdminHtml() {
  var list = CLOUD.adminList;
  return '<div class="pf-sec"><div class="pf-row" style="justify-content:space-between"><span>🛠 <b>관리자 모드</b> · 켜면 힐링 공간의 별 · 물고기 · 고양이를 누구 것이든 지울 수 있어요</span><button class="btn ' + (ADMIN_MODE ? 'btn-primary' : 'btn-ghost') + '" onclick="adminModeSet(' + (!ADMIN_MODE) + ');pfRender()">' + (ADMIN_MODE ? '끄기' : '켜기') + '</button></div></div>' +
    '<div class="pf-sec"><div class="pf-row"><input id="pf-aq" placeholder="닉네임 · 이메일 검색" value="' + cloudEsc(CLOUD.adminQ || '') + '" onkeydown="if(event.key===\'Enter\'){CLOUD.adminQ=this.value.trim();pfAdminLoad()}"><button class="btn btn-ghost" onclick="CLOUD.adminQ=cloudVal(\'pf-aq\').trim();pfAdminLoad()">찾기</button></div>' +
    (!list ? (typeof skel === 'function' ? skel('list', 4) : '<div class="acc-admin-empty">불러오는 중…</div>') : '<div class="acc-admin-list">' + list.map(function (u) {
      return '<div class="acc-admin-row"><div class="acc-admin-who"><b>' + cloudEsc(u.nickname) + (u.is_admin ? ' 👑' : '') + (u.banned ? ' 🚫' : '') + '</b><small>' + cloudEsc(u.email || '') + ' · Lv.' + u.level + ' · 가입 ' + accDay(u.created_at) + '</small></div>' +
        '<div class="acc-admin-coins">' + CHALK_IMG + ' <b>' + accNum(u.coins) + '</b></div>' +
        '<div class="acc-admin-act"><input class="acc-admin-num" type="number" min="0" id="pfa-' + u.id + '" placeholder="분필"><button class="acc-btn" onclick="pfAdminCoins(\'' + u.id + '\')">분필 정하기</button>' +
        (u.is_admin ? '' : '<button class="acc-btn warn" onclick="pfAdminBan(\'' + u.id + '\',' + (!u.banned) + ')">' + (u.banned ? '정지 풀기' : '이용 정지') + '</button>') + '</div></div>';
    }).join('') + '</div>') + '</div>';
}
function pfAdminCoins(id) {
  var v = Math.floor(+cloudVal('pfa-' + id)); if (!(v >= 0) || cloudVal('pfa-' + id) === '') return pfMsg('분필 개수를 써 주세요');
  CLOUD.sb.rpc('admin_set_coins', { p_user: id, p_coins: v, p_note: '프로필 회원 관리' }).then(function (r) {
    if (r.error) throw r.error; pfMsg('분필을 ' + v + '개로 정했어요', true); pfAdminLoad(); if (id === CLOUD.user.id) cloudRefreshProfile();
  }).catch(function (e) { pfMsg(cloudErr(e)); });
}
function pfAdminBan(id, on) {
  if (!confirm(on ? '이 사용자의 이용을 정지할까요?' : '정지를 풀까요?')) return;
  CLOUD.sb.rpc('admin_ban', { p_user: id, p_banned: on }).then(function (r) { if (r.error) throw r.error; pfAdminLoad(); }).catch(function (e) { pfMsg(cloudErr(e)); });
}
document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && CLOUD.pfOpen) pfClose(); });
