# ☁️ Supabase 연결하기 (처음 한 번만)

> ✅ **이미 끝난 것 (2026-11-29):** 프로젝트 `gamehub`(서울) 만들기, `schema.sql` 실행, `js/cloud-config.js` 에 주소 · 키 넣기.
> ✅ 사이트 주소(`https://illili091027-sys.github.io/game_hub/`) 등록, **이메일 인증 끔**(가입하면 바로 로그인).
> ✅ 구글 로그인 연결 (Google Cloud 프로젝트 `game-hub`, OAuth 클라이언트 `웹 클라이언트 1`).
> ✅ 관리자: illili091027@gmail.com (닉네임 수지)
> 남은 것: (필요하면) **5. 메일 서버(SMTP)** — 비밀번호 재설정 메일을 친구들에게 보내려면 필요해요.
> ✅ 구글 로그인 앱 **게시 완료** (누구나 구글로 로그인 가능). 개인정보처리방침: `privacy.html`
> 프로젝트 대시보드: https://supabase.com/dashboard/project/akztygqmnsglgegyebir

이 순서대로 하면 회원가입 · 로그인 · 구글 로그인 · 기기 간 저장 · 분필 서버 저장이 켜져요.
`js/cloud-config.js` 가 비어 있는 동안에는 지금까지 쓰던 아이디/비밀번호 방식 그대로 동작해요.

---

## 1. 프로젝트 만들기
1. https://supabase.com 에 가입하고 **New project** 를 만들어요. (지역은 `Northeast Asia (Seoul)` 추천)
2. 만들어질 때까지 1~2분 기다려요.

## 2. 데이터베이스 만들기
1. 왼쪽 메뉴 **SQL Editor** → **New query**
2. 이 폴더의 `supabase/schema.sql` 내용을 **전부** 복사해서 붙여넣고 **Run**
3. 아래쪽에 `Success. No rows returned` 가 나오면 끝이에요. (여러 번 실행해도 괜찮아요)

## 3. 게임에 주소와 키 넣기
1. **Project Settings → API**(또는 **Data API**)에서 두 값을 복사해요.
   - `Project URL` (예: `https://abcdefgh.supabase.co`)
   - `anon` `public` 키 (긴 글자)
2. `js/cloud-config.js` 를 열어서 넣어요.
   ```js
   var CLOUD_CONFIG = {
     url: 'https://abcdefgh.supabase.co',
     anonKey: 'eyJhbGciOi...'
   };
   ```
   ⚠️ **`service_role` 키는 절대 넣지 마세요.** 그 키는 모든 보안을 무시해요. `anon` 키는 공개돼도 괜찮아요.
3. 바뀐 파일을 깃허브에 올려요.

## 4. 사이트 주소 알려 주기 (메일 링크 · 구글 로그인이 돌아올 곳)
**Authentication → URL Configuration**
- **Site URL**: 게임 사이트 주소 (예: `https://내아이디.github.io/게임판/`)
- **Redirect URLs**: 같은 주소를 추가해요. 컴퓨터에서 시험할 때 쓰는 주소(예: `http://localhost:5500/`)가 있으면 그것도 추가해요.

## 5. 이메일 가입 · 인증 메일
**Authentication → Sign In / Providers → Email**
- **Enable Email provider** 켜기
- **Confirm email** 켜기 (가입하면 인증 메일이 가요)

### ⚠️ 꼭 읽어 주세요: 메일 보내기 제한
Supabase에 기본으로 들어 있는 메일 서버는 **시험용**이에요.
- **한 시간에 2통**밖에 못 보내요.
- **프로젝트 팀원 이메일로만** 보내요. 친구들 이메일로는 인증 메일 · 비밀번호 재설정 메일이 **안 가요**.

그래서 친구들이 가입하려면 **메일 서버(SMTP)를 따로 연결**해야 해요.
- **Authentication → Emails → SMTP Settings → Enable custom SMTP**
- Brevo, Resend, SendGrid 같은 메일 서비스의 무료 요금제를 쓰면 돼요. 그 서비스에서 받은 서버 주소 · 아이디 · 비밀번호를 넣어요.
- 연결한 뒤에는 **Authentication → Rate Limits** 에서 한 시간에 보낼 수 있는 메일 수를 늘릴 수 있어요.
- 메일 서버를 연결하면 **Emails → Templates** 에서 인증 메일 내용을 한국어로 바꿀 수도 있어요.

👉 메일 서버를 바로 준비하기 어려우면, 우선 **Confirm email 을 꺼 두면** 인증 없이 바로 가입돼요. (비밀번호 재설정 메일은 여전히 메일 서버가 필요해요)

## 6. 구글 로그인
1. https://console.cloud.google.com → 프로젝트 만들기
2. **APIs & Services → OAuth consent screen**: 앱 이름 · 이메일을 넣고 **External** 로 만들어요.
3. **APIs & Services → Credentials → Create credentials → OAuth client ID**
   - 종류: **Web application**
   - **Authorized redirect URIs**: Supabase의 **Authentication → Sign In / Providers → Google** 화면에 나오는 **Callback URL** 을 그대로 넣어요.
     (모양: `https://abcdefgh.supabase.co/auth/v1/callback`)
4. 만들어진 **Client ID** 와 **Client secret** 을 Supabase **Google** 칸에 넣고 **Enable** 을 켜요.

구글로 가입하면 구글 이름과 사진이 처음 프로필에 들어가요. (프로필 페이지에서 바꿀 수 있어요)

## 7. 관리자 정하기
나를 관리자로 만들면 프로필 페이지에 **👥 회원 관리** 탭이 생겨요. 회원 분필 개수를 정하거나 이용 정지할 수 있어요.
SQL Editor 에서 (이메일만 바꿔서):
```sql
update public.profiles set is_admin = true where email = '내이메일@gmail.com';
```

## 8. 예전 계정에서 넘어올 때
- 예전 아이디로 놀던 기기에서 새 계정으로 처음 로그인하면, 그 기기에 있던 게임 기록이 새 계정으로 올라가요.
- 다른 기기의 예전 기록은 **프로필 → ⚙️ 설정 → 예전 아이디 기록 가져오기** 로 가져와요.
- **분필은 옮겨지지 않아요.** 분필은 서버만 정할 수 있게 바뀌었기 때문이에요. 관리자가 **👥 회원 관리** 에서 예전 개수로 맞춰 줄 수 있어요.

---

## 어떻게 저장되나요?
| 저장되는 것 | 어디에 |
|---|---|
| 아이디 · 이메일 | Supabase 로그인 (auth.users) |
| 닉네임 · 프로필 사진 · 캐릭터 · 테두리 · 배경 · 레벨 · 경험치 · 분필 | `profiles` |
| 게임 진행 상황 · 최고 기록 · 게임 설정 등 (`gamehub_*` 저장 항목 전부) | `user_saves` |
| 분필 받고 쓴 기록 전부 | `coin_ledger` |
| 꾸미기 아이템 · 구매 내역 | `inventory` · `purchases` |
| 배지 | `achievements` |
| 출석 · 분필 상자 | `attendance` |

## 분필은 어떻게 지켜지나요?
- 분필 개수 칸은 사용자가 직접 바꿀 수 없어요. 브라우저 개발자 도구로 숫자를 바꿔도, 서버에서 다시 불러오면 원래대로 돌아가요.
- 분필은 서버 함수로만 늘고 줄어요. 모든 변화가 `coin_ledger` 에 남아요.
- 같은 보상은 고유 번호(ref)가 같아서 **두 번 지급되지 않아요.**
- 출석체크 · 분필 상자는 **서버가 직접 뽑아요.**
- 후원은 서버가 보내는 사람에게서 빼고, 받는 친구 계정에 수수료 10%를 뗀 만큼 바로 넣어요.
- 게임 보상에는 한 번에 받을 수 있는 최대치와 하루 최대치가 있어요.
  - 혼자 하기 · 힐링: 한 번에 300, 하루 1,000
  - 같이하기 등수: 한 번에 100, 하루 3,000
  - 카지노: 하루에 벌 수 있는 분필 5,000
  - 바꾸려면 `earn_rules` 표를 고쳐요.
- 인터넷이 끊겨도 분필 기록은 기기에 남아 있다가, 다시 연결되면 자동으로 보내요. 화면 오른쪽 위에 ⚠️ 가 보이면 아직 못 보낸 거예요.

> 참고: 게임 자체는 브라우저에서 돌아가요. 그래서 "이 판에서 이겼다"는 결과까지 서버가 확인할 수는 없어요. 대신 위의 제한 덕분에 조작해도 하루에 받을 수 있는 양을 넘을 수 없어요.
