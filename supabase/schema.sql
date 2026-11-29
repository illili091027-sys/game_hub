-- =====================================================================
-- 쉬는 시간 게임판 · Supabase 데이터베이스
-- Supabase 대시보드 → SQL Editor → 이 파일 내용을 전부 붙여넣고 Run.
-- 여러 번 실행해도 괜찮아요 (있는 건 건너뛰고, 함수는 새로 덮어써요).
--
-- 분필(코인)은 이 서버만 바꿀 수 있어요.
--   · profiles.coins 칸은 사용자가 직접 고칠 수 없어요 (칸 단위 권한).
--   · 분필이 늘고 줄어드는 건 아래 함수(coin_earn, coin_spend, casino_settle,
--     donate_send, attend_check, giftbox_open, shop_buy)로만 돼요.
--   · 모든 변화는 coin_ledger 에 남고, 같은 ref 로 두 번 보내면 한 번만 처리돼요.
--   · 획득 종류마다 한 번에 받을 수 있는 최대치와 하루 최대치를 서버가 확인해요.
-- =====================================================================

-- ---------- 테이블 ----------
create table if not exists public.profiles (
  id          uuid primary key references auth.users(id) on delete cascade,
  email       text,
  nickname    text not null default '친구',
  avatar_url  text,                       -- 프로필 사진 (작게 줄인 이미지 data URL)
  avatar      text not null default 'emoji:🐱', -- 캐릭터: emoji:🐱 또는 상점 아이템 id
  frame       text not null default 'f_none',
  bg          text not null default 'bg_board',
  coins       integer not null default 100 check (coins >= 0),   -- 처음엔 분필 100개 선물
  xp          integer not null default 0 check (xp >= 0),
  level       integer not null default 1,
  settings    jsonb not null default '{}'::jsonb,
  is_admin    boolean not null default false,
  banned      boolean not null default false,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

-- 게임 진행 상황 · 최고 기록 · 게임 설정 등 (브라우저 저장소 'gamehub_*' 항목들)
-- data = { "키": { "v": "값(문자열)", "t": 마지막으로 바꾼 시각(ms) } }
create table if not exists public.user_saves (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  data       jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

create table if not exists public.coin_ledger (
  id         bigserial primary key,
  user_id    uuid not null references auth.users(id) on delete cascade,
  delta      integer not null,
  balance    integer not null,
  reason     text not null,
  ref        text not null,
  meta       jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  unique (user_id, ref)
);
create index if not exists coin_ledger_user_time on public.coin_ledger (user_id, created_at desc);

create table if not exists public.shop_items (
  id     text primary key,
  kind   text not null check (kind in ('avatar', 'frame', 'bg')),
  name   text not null,
  price  integer not null check (price >= 0),
  sort   integer not null default 0
);

create table if not exists public.inventory (
  user_id     uuid not null references auth.users(id) on delete cascade,
  item_id     text not null references public.shop_items(id),
  acquired_at timestamptz not null default now(),
  primary key (user_id, item_id)
);

create table if not exists public.purchases (
  id         bigserial primary key,
  user_id    uuid not null references auth.users(id) on delete cascade,
  item_id    text not null,
  kind       text not null,
  price      integer not null,
  created_at timestamptz not null default now()
);

create table if not exists public.badges (
  id    text primary key,
  emoji text not null,
  name  text not null,
  descr text not null,
  sort  integer not null default 0
);

create table if not exists public.achievements (
  user_id   uuid not null references auth.users(id) on delete cascade,
  badge_id  text not null references public.badges(id),
  earned_at timestamptz not null default now(),
  primary key (user_id, badge_id)
);

create table if not exists public.attendance (
  user_id  uuid primary key references auth.users(id) on delete cascade,
  last_day date,
  streak   integer not null default 0,
  total    integer not null default 0,
  last_got integer not null default 0,
  box_day  date,
  box_n    integer not null default 0
);

-- 게임에서 분필을 받는 종류별 규칙 (서버가 확인)
create table if not exists public.earn_rules (
  reason       text primary key,
  max_per_call integer not null,
  daily_cap    integer not null,
  xp           boolean not null default true
);

-- ---------- 기본 데이터 ----------
insert into public.earn_rules (reason, max_per_call, daily_cap) values
  ('solo', 300, 1000),     -- 혼자 하기 · 힐링 공간 (기존 하루 1000 제한과 같아요)
  ('rank', 100, 3000)      -- 친구랑 같이하기 등수 보상 (1등 100 · 2등 70 · 3등 50 · 참가 25)
on conflict (reason) do update set max_per_call = excluded.max_per_call, daily_cap = excluded.daily_cap;

insert into public.shop_items (id, kind, name, price, sort) values
  ('av_ham1', 'avatar', '볼빵빵 햄찌', 150, 1),
  ('av_ham2', 'avatar', '출근 햄찌', 150, 2),
  ('av_ham3', 'avatar', '졸린 햄찌', 150, 3),
  ('av_duck', 'avatar', '산책 오리', 200, 4),
  ('av_cat1', 'avatar', '낮잠 고양이', 250, 5),
  ('av_cat2', 'avatar', '식빵 고양이', 250, 6),
  ('av_cat3', 'avatar', '치즈 고양이', 250, 7),
  ('av_cat4', 'avatar', '턱시도 고양이', 250, 8),
  ('f_chalk',   'frame', '분필 점선',   0, 1),
  ('f_gold',    'frame', '금빛 테두리', 300, 2),
  ('f_heart',   'frame', '하트 뿅뿅',   400, 3),
  ('f_flower',  'frame', '꽃 테두리',   400, 4),
  ('f_star',    'frame', '반짝 별',     500, 5),
  ('f_neon',    'frame', '네온',        600, 6),
  ('f_rainbow', 'frame', '무지개',      800, 7),
  ('bg_pink',   'bg', '분홍 하트',   200, 1),
  ('bg_sunset', 'bg', '노을',        200, 2),
  ('bg_mint',   'bg', '민트 줄무늬', 200, 3),
  ('bg_night',  'bg', '달밤',        500, 4),
  ('bg_grass',  'bg', '밤 풀밭',     500, 5),
  ('bg_sea',    'bg', '바닷속',      500, 6)
on conflict (id) do update set kind = excluded.kind, name = excluded.name, price = excluded.price, sort = excluded.sort;

insert into public.badges (id, emoji, name, descr, sort) values
  ('hello',     '👋', '반가워요',       '게임판에 처음 가입했어요', 1),
  ('att_1',     '📅', '첫 출석',        '처음으로 출석체크를 했어요', 2),
  ('att_7',     '🔥', '7일 연속 출석',  '7일 연속으로 출석했어요', 3),
  ('att_30',    '🗓️', '출석왕',         '출석을 30번 했어요', 4),
  ('lv_5',      '⭐', '레벨 5',         '레벨 5를 찍었어요', 5),
  ('lv_10',     '🌟', '레벨 10',        '레벨 10을 찍었어요', 6),
  ('lv_20',     '💫', '레벨 20',        '레벨 20을 찍었어요', 7),
  ('games_50',  '🎮', '50판 플레이어',  '게임 보상을 50번 받았어요', 8),
  ('rich',      '💰', '분필 부자',      '분필을 1,000개 넘게 모았어요', 9),
  ('earn_10k',  '🏦', '누적 1만 분필',  '지금까지 분필을 10,000개 벌었어요', 10),
  ('donate_1',  '💸', '첫 후원',        '처음으로 친구에게 후원했어요', 11),
  ('donate_1k', '🎁', '큰손',           '후원을 모두 1,000분필 넘게 했어요', 12),
  ('shop_1',    '🛍️', '첫 쇼핑',        '꾸미기 아이템을 처음 샀어요', 13),
  ('shop_5',    '👗', '꾸미기 수집가',  '꾸미기 아이템을 5개 모았어요', 14),
  ('cat_10',    '🐈', '고양이 집사',    '고양이에게 간식을 10번 줬어요', 15),
  ('jackpot',   '🎰', '잭팟',           '야바위 · 슬롯에서 ×30 잭팟이 터졌어요', 16)
on conflict (id) do update set emoji = excluded.emoji, name = excluded.name, descr = excluded.descr, sort = excluded.sort;

-- ---------- 보안 (RLS) ----------
alter table public.profiles     enable row level security;
alter table public.user_saves   enable row level security;
alter table public.coin_ledger  enable row level security;
alter table public.shop_items   enable row level security;
alter table public.inventory    enable row level security;
alter table public.purchases    enable row level security;
alter table public.badges       enable row level security;
alter table public.achievements enable row level security;
alter table public.attendance   enable row level security;
alter table public.earn_rules   enable row level security;

drop policy if exists "own profile read"   on public.profiles;
drop policy if exists "own profile update" on public.profiles;
create policy "own profile read"   on public.profiles for select to authenticated using (id = auth.uid());
create policy "own profile update" on public.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

drop policy if exists "own saves read" on public.user_saves;
create policy "own saves read" on public.user_saves for select to authenticated using (user_id = auth.uid());

drop policy if exists "own ledger read" on public.coin_ledger;
create policy "own ledger read" on public.coin_ledger for select to authenticated using (user_id = auth.uid());

drop policy if exists "shop read" on public.shop_items;
create policy "shop read" on public.shop_items for select to anon, authenticated using (true);

drop policy if exists "own inventory read" on public.inventory;
create policy "own inventory read" on public.inventory for select to authenticated using (user_id = auth.uid());

drop policy if exists "own purchases read" on public.purchases;
create policy "own purchases read" on public.purchases for select to authenticated using (user_id = auth.uid());

drop policy if exists "badges read" on public.badges;
create policy "badges read" on public.badges for select to anon, authenticated using (true);

drop policy if exists "own achievements read" on public.achievements;
create policy "own achievements read" on public.achievements for select to authenticated using (user_id = auth.uid());

drop policy if exists "own attendance read" on public.attendance;
create policy "own attendance read" on public.attendance for select to authenticated using (user_id = auth.uid());

drop policy if exists "rules read" on public.earn_rules;
create policy "rules read" on public.earn_rules for select to authenticated using (true);

-- 사용자가 직접 바꿀 수 있는 칸은 이것뿐이에요 (분필 · 레벨 · 관리자 · 정지는 못 바꿔요)
revoke insert, update, delete on public.profiles from anon, authenticated;
grant select on public.profiles to authenticated;
grant update (nickname, avatar_url, avatar, frame, bg, settings) on public.profiles to authenticated;
-- 읽기 권한 (새 프로젝트에서 '자동 API 권한'이 꺼져 있어도 되게 직접 줘요. 실제로 볼 수 있는 행은 위 RLS가 정해요)
grant usage on schema public to anon, authenticated;
grant select on public.user_saves, public.coin_ledger, public.inventory, public.purchases, public.achievements,
  public.attendance, public.earn_rules, public.shop_items, public.badges to authenticated;
grant select on public.shop_items, public.badges to anon;
revoke insert, update, delete on public.user_saves, public.coin_ledger, public.inventory, public.purchases,
  public.achievements, public.attendance, public.shop_items, public.badges, public.earn_rules from anon, authenticated;

-- ---------- 도우미 ----------
create or replace function public.kst_today() returns date language sql stable as
$$ select (now() at time zone 'Asia/Seoul')::date $$;

create or replace function public.level_of(p_xp integer) returns integer language sql immutable as
$$ select floor(sqrt(greatest(p_xp, 0) / 30.0))::int + 1 $$;

-- 프로필 꾸미기 검사: 닉네임 길이, 가진 아이템만 쓸 수 있게
create or replace function public.profiles_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.nickname := left(btrim(coalesce(new.nickname, '')), 12);
  if new.nickname = '' then raise exception 'nickname_empty'; end if;
  if new.avatar_url is not null and length(new.avatar_url) > 60000 then raise exception 'avatar_too_big'; end if;
  if new.avatar is distinct from old.avatar and new.avatar not like 'emoji:%'
     and not exists (select 1 from inventory where user_id = new.id and item_id = new.avatar) then
    raise exception 'not_owned';
  end if;
  if new.avatar like 'emoji:%' and length(new.avatar) > 16 then raise exception 'bad_avatar'; end if;
  if new.frame is distinct from old.frame and new.frame not in ('f_none', 'f_chalk')
     and not exists (select 1 from inventory where user_id = new.id and item_id = new.frame) then
    raise exception 'not_owned';
  end if;
  if new.bg is distinct from old.bg and new.bg <> 'bg_board'
     and not exists (select 1 from inventory where user_id = new.id and item_id = new.bg) then
    raise exception 'not_owned';
  end if;
  if pg_column_size(new.settings) > 20000 then raise exception 'settings_too_big'; end if;
  new.updated_at := now();
  return new;
end $$;
drop trigger if exists profiles_guard on public.profiles;
create trigger profiles_guard before update on public.profiles for each row execute function public.profiles_guard();

-- 가입하면 프로필 · 저장칸 · 출석칸을 만들어요 (구글 로그인은 이름 · 사진도 가져와요)
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare nick text;
begin
  nick := left(btrim(coalesce(new.raw_user_meta_data->>'nickname', new.raw_user_meta_data->>'name',
                              new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1), '친구')), 12);
  if nick = '' then nick := '친구'; end if;
  insert into profiles (id, email, nickname, avatar_url)
    values (new.id, new.email, nick, new.raw_user_meta_data->>'avatar_url')
    on conflict (id) do nothing;
  insert into user_saves (user_id) values (new.id) on conflict do nothing;
  insert into attendance (user_id) values (new.id) on conflict do nothing;
  insert into coin_ledger (user_id, delta, balance, reason, ref) values (new.id, 100, 100, 'welcome', 'welcome') on conflict do nothing;
  insert into achievements (user_id, badge_id) values (new.id, 'hello') on conflict do nothing;
  return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

-- 이미 가입돼 있던 사용자도 프로필이 생기게 (이 파일을 나중에 실행했을 때)
insert into public.profiles (id, email, nickname)
  select u.id, u.email, left(coalesce(split_part(u.email, '@', 1), '친구'), 12) from auth.users u
  on conflict (id) do nothing;
insert into public.user_saves (user_id) select id from auth.users on conflict do nothing;
insert into public.attendance (user_id) select id from auth.users on conflict do nothing;

-- 내부용: 분필을 바꾸고 기록을 남겨요. ref가 이미 있으면 아무것도 안 해요.
create or replace function public._coin_apply(p_uid uuid, p_delta integer, p_reason text, p_ref text, p_meta jsonb, p_xp boolean)
returns jsonb language plpgsql security definer set search_path = public as $$
declare bal integer; old_ref record;
begin
  select delta, balance into old_ref from coin_ledger where user_id = p_uid and ref = p_ref;
  if found then
    select coins into bal from profiles where id = p_uid;
    return jsonb_build_object('ok', true, 'dup', true, 'given', old_ref.delta, 'balance', bal);
  end if;
  update profiles set coins = coins + p_delta,
         xp = case when p_xp and p_delta > 0 then xp + p_delta else xp end,
         level = case when p_xp and p_delta > 0 then level_of(xp + p_delta) else level end
   where id = p_uid and coins + p_delta >= 0
   returning coins into bal;
  if not found then
    select coins into bal from profiles where id = p_uid;
    if bal is null then return jsonb_build_object('ok', false, 'error', 'no_profile'); end if;
    return jsonb_build_object('ok', false, 'error', 'insufficient', 'balance', bal);
  end if;
  insert into coin_ledger (user_id, delta, balance, reason, ref, meta) values (p_uid, p_delta, bal, p_reason, p_ref, coalesce(p_meta, '{}'::jsonb));
  return jsonb_build_object('ok', true, 'given', p_delta, 'balance', bal);
end $$;

create or replace function public._me_ok() returns uuid language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); b boolean;
begin
  if uid is null then raise exception 'not_logged_in'; end if;
  select banned into b from profiles where id = uid;
  if b then raise exception 'banned'; end if;
  return uid;
end $$;

-- ---------- 분필 받기 (게임 보상) ----------
create or replace function public.coin_earn(p_reason text, p_amount integer, p_ref text, p_meta jsonb default '{}'::jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare uid uuid := _me_ok(); r earn_rules; today_sum integer; give integer; res jsonb;
begin
  if p_ref is null or length(p_ref) < 4 or length(p_ref) > 120 then return jsonb_build_object('ok', false, 'error', 'bad_ref'); end if;
  select * into r from earn_rules where reason = p_reason;
  if not found then return jsonb_build_object('ok', false, 'error', 'bad_reason'); end if;
  if exists (select 1 from coin_ledger where user_id = uid and ref = p_ref) then
    return _coin_apply(uid, 0, p_reason, p_ref, p_meta, false);
  end if;
  perform pg_advisory_xact_lock(hashtext(uid::text));
  select coalesce(sum(delta), 0) into today_sum from coin_ledger
   where user_id = uid and reason = p_reason and (created_at at time zone 'Asia/Seoul')::date = kst_today();
  give := least(greatest(coalesce(p_amount, 0), 0), r.max_per_call, greatest(r.daily_cap - today_sum, 0));
  if give <= 0 then
    return jsonb_build_object('ok', false, 'error', 'daily_cap', 'balance', (select coins from profiles where id = uid));
  end if;
  res := _coin_apply(uid, give, p_reason, p_ref, p_meta, r.xp);
  return res || jsonb_build_object('capped', give < p_amount);
end $$;

-- ---------- 분필 쓰기 (고양이 간식 등) ----------
create or replace function public.coin_spend(p_reason text, p_amount integer, p_ref text, p_meta jsonb default '{}'::jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare uid uuid := _me_ok();
begin
  if p_amount is null or p_amount <= 0 or p_amount > 1000000 then return jsonb_build_object('ok', false, 'error', 'bad_amount'); end if;
  if p_reason not in ('cat_snack', 'misc') then return jsonb_build_object('ok', false, 'error', 'bad_reason'); end if;
  if p_ref is null or length(p_ref) < 4 or length(p_ref) > 120 then return jsonb_build_object('ok', false, 'error', 'bad_ref'); end if;
  perform pg_advisory_xact_lock(hashtext(uid::text));
  return _coin_apply(uid, -p_amount, p_reason, p_ref, p_meta, false);
end $$;

-- ---------- 분필 카지노 정산 (걸기 + 결과를 한 번에) ----------
-- 배율은 게임에 있는 값만 받아요. 하루에 카지노로 벌 수 있는 분필은 5,000개까지.
create or replace function public.casino_settle(p_stake integer, p_mult numeric, p_ref text, p_game text default '')
returns jsonb language plpgsql security definer set search_path = public as $$
declare uid uuid := _me_ok(); net integer; won_today integer; bal integer;
begin
  if p_stake is null or p_stake < 1 or p_stake > 1000000 then return jsonb_build_object('ok', false, 'error', 'bad_amount'); end if;
  if p_mult is null or p_mult not in (0, 1, 1.6, 2, 3, 5, 10, 30) then return jsonb_build_object('ok', false, 'error', 'bad_mult'); end if;
  if p_ref is null or length(p_ref) < 4 or length(p_ref) > 120 then return jsonb_build_object('ok', false, 'error', 'bad_ref'); end if;
  perform pg_advisory_xact_lock(hashtext(uid::text));
  if exists (select 1 from coin_ledger where user_id = uid and ref = p_ref) then
    return _coin_apply(uid, 0, 'casino', p_ref, null, false);
  end if;
  select coins into bal from profiles where id = uid;
  if bal < p_stake then return jsonb_build_object('ok', false, 'error', 'insufficient', 'balance', bal); end if;
  net := floor(p_stake * p_mult)::int - p_stake;
  if net > 0 then
    select coalesce(sum(delta), 0) into won_today from coin_ledger
     where user_id = uid and reason = 'casino' and (created_at at time zone 'Asia/Seoul')::date = kst_today();
    net := least(net, greatest(5000 - won_today, 0));
  end if;
  return _coin_apply(uid, net, 'casino', p_ref, jsonb_build_object('stake', p_stake, 'mult', p_mult, 'game', left(coalesce(p_game, ''), 20)), false);
end $$;

-- ---------- 후원: 보내는 사람에게서 빼고, 받는 사람에게 수수료 10%를 뗀 만큼 바로 넣어요 ----------
create or replace function public.donate_send(p_to uuid, p_amount integer, p_ref text, p_meta jsonb default '{}'::jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare uid uuid := _me_ok(); res jsonb; net integer;
begin
  if p_to is null or p_to = uid then return jsonb_build_object('ok', false, 'error', 'bad_target'); end if;
  if not exists (select 1 from profiles where id = p_to) then return jsonb_build_object('ok', false, 'error', 'no_user'); end if;
  if p_amount is null or p_amount < 1 or p_amount > 1000000 then return jsonb_build_object('ok', false, 'error', 'bad_amount'); end if;
  if p_ref is null or length(p_ref) < 4 or length(p_ref) > 120 then return jsonb_build_object('ok', false, 'error', 'bad_ref'); end if;
  perform pg_advisory_xact_lock(hashtext(least(uid::text, p_to::text)));
  perform pg_advisory_xact_lock(hashtext(greatest(uid::text, p_to::text)));
  res := _coin_apply(uid, -p_amount, 'donate', p_ref, coalesce(p_meta, '{}'::jsonb) || jsonb_build_object('to', p_to), false);
  if not (res->>'ok')::boolean or (res ? 'dup') then return res; end if;
  net := floor(p_amount * 0.9)::int;
  if net > 0 then perform _coin_apply(p_to, net, 'donate_recv', 'recv:' || uid || ':' || p_ref, jsonb_build_object('from', uid, 'amount', p_amount), false); end if;
  return res || jsonb_build_object('net', net);
end $$;

-- ---------- 출석체크 (서버에서 뽑아요) ----------
create or replace function public.attend_check()
returns jsonb language plpgsql security definer set search_path = public as $$
declare uid uuid := _me_ok(); a attendance; today date := kst_today(); r double precision; n integer; tag text := ''; bonus integer := 0; res jsonb;
begin
  insert into attendance (user_id) values (uid) on conflict do nothing;
  select * into a from attendance where user_id = uid for update;
  if a.last_day = today then
    return jsonb_build_object('ok', false, 'error', 'already', 'streak', a.streak, 'last_got', a.last_got, 'total', a.total);
  end if;
  a.streak := case when a.last_day = today - 1 then a.streak + 1 else 1 end;
  r := random();
  if r < 0.01 then n := 1000; tag := '🎰 잭팟!!';
  elsif r < 0.10 then n := 100 + floor(random() * 201)::int; tag := '🎉 대박!';
  else n := 10 + floor(random() * 31)::int; end if;
  if a.streak % 7 = 0 then bonus := 150; end if;
  update attendance set last_day = today, streak = a.streak, total = total + 1, last_got = n + bonus where user_id = uid;
  res := _coin_apply(uid, n + bonus, 'attend', 'attend:' || today, jsonb_build_object('streak', a.streak), true);
  return res || jsonb_build_object('got', n + bonus, 'roll', n, 'bonus', bonus, 'tag', tag, 'streak', a.streak, 'total', a.total + 1);
end $$;

-- ---------- 홈 화면 분필 상자 (하루 5번, 서버에서 뽑아요) ----------
create or replace function public.giftbox_open()
returns jsonb language plpgsql security definer set search_path = public as $$
declare uid uuid := _me_ok(); a attendance; today date := kst_today(); r double precision; n integer; cnt integer;
begin
  insert into attendance (user_id) values (uid) on conflict do nothing;
  select * into a from attendance where user_id = uid for update;
  cnt := case when a.box_day = today then a.box_n else 0 end;
  if cnt >= 5 then return jsonb_build_object('ok', false, 'error', 'limit', 'box_n', cnt); end if;
  r := random();
  n := case when r < 0.03 then 300 when r < 0.18 then 50 + floor(random() * 51)::int else 5 + floor(random() * 21)::int end;
  update attendance set box_day = today, box_n = cnt + 1 where user_id = uid;
  return _coin_apply(uid, n, 'giftbox', 'box:' || today || ':' || (cnt + 1), null, true) || jsonb_build_object('got', n, 'box_n', cnt + 1);
end $$;

-- ---------- 꾸미기 상점 ----------
create or replace function public.shop_buy(p_item text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare uid uuid := _me_ok(); it shop_items; res jsonb;
begin
  select * into it from shop_items where id = p_item;
  if not found then return jsonb_build_object('ok', false, 'error', 'no_item'); end if;
  perform pg_advisory_xact_lock(hashtext(uid::text));
  if exists (select 1 from inventory where user_id = uid and item_id = p_item) then
    return jsonb_build_object('ok', false, 'error', 'owned', 'balance', (select coins from profiles where id = uid));
  end if;
  res := _coin_apply(uid, -it.price, 'shop', 'shop:' || p_item, jsonb_build_object('item', p_item), false);
  if not (res->>'ok')::boolean then return res; end if;
  insert into inventory (user_id, item_id) values (uid, p_item);
  insert into purchases (user_id, item_id, kind, price) values (uid, p_item, it.kind, it.price);
  return res;
end $$;

-- ---------- 게임 기록 저장 (기기 여러 대: 키마다 더 최근 것을 남겨요) ----------
create or replace function public.save_merge(p_data jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare uid uuid := _me_ok(); cur jsonb; k text; v jsonb;
begin
  if p_data is null or jsonb_typeof(p_data) <> 'object' then return jsonb_build_object('ok', false, 'error', 'bad_data'); end if;
  insert into user_saves (user_id) values (uid) on conflict do nothing;
  select data into cur from user_saves where user_id = uid for update;
  for k, v in select * from jsonb_each(p_data) loop
    if k like 'gamehub\_%' and jsonb_typeof(v) = 'object' and (v ? 'v') and (v ? 't')
       and (not (cur ? k) or coalesce((cur->k->>'t')::bigint, 0) < (v->>'t')::bigint) then
      cur := jsonb_set(cur, array[k], jsonb_build_object('v', v->'v', 't', (v->>'t')::bigint), true);
    end if;
  end loop;
  if pg_column_size(cur) > 5000000 then return jsonb_build_object('ok', false, 'error', 'too_big'); end if;
  update user_saves set data = cur, updated_at = now() where user_id = uid;
  return jsonb_build_object('ok', true, 'data', cur);
end $$;

-- ---------- 배지 확인 (서버 기록으로 판단해요) ----------
create or replace function public.badges_refresh()
returns jsonb language plpgsql security definer set search_path = public as $$
declare uid uuid := _me_ok(); p profiles; a attendance; earned text[] := '{}'; b text;
  games integer; earn_sum integer; don_n integer; don_sum integer; inv_n integer; snack_n integer; jack integer; new_ones jsonb;
begin
  select * into p from profiles where id = uid;
  select * into a from attendance where user_id = uid;
  select count(*) filter (where reason in ('solo', 'rank')),
         coalesce(sum(delta) filter (where delta > 0 and reason not in ('admin', 'welcome', 'donate_recv')), 0),
         count(*) filter (where reason = 'donate'),
         coalesce(-sum(delta) filter (where reason = 'donate'), 0),
         count(*) filter (where reason = 'cat_snack'),
         count(*) filter (where reason = 'casino' and (meta->>'mult')::numeric >= 30)
    into games, earn_sum, don_n, don_sum, snack_n, jack from coin_ledger where user_id = uid;
  select count(*) into inv_n from inventory where user_id = uid;
  if coalesce(a.total, 0) >= 1 then earned := array_append(earned, 'att_1'); end if;
  if coalesce(a.streak, 0) >= 7 then earned := array_append(earned, 'att_7'); end if;
  if coalesce(a.total, 0) >= 30 then earned := array_append(earned, 'att_30'); end if;
  if p.level >= 5 then earned := array_append(earned, 'lv_5'); end if;
  if p.level >= 10 then earned := array_append(earned, 'lv_10'); end if;
  if p.level >= 20 then earned := array_append(earned, 'lv_20'); end if;
  if games >= 50 then earned := array_append(earned, 'games_50'); end if;
  if p.coins >= 1000 then earned := array_append(earned, 'rich'); end if;
  if earn_sum >= 10000 then earned := array_append(earned, 'earn_10k'); end if;
  if don_n >= 1 then earned := array_append(earned, 'donate_1'); end if;
  if don_sum >= 1000 then earned := array_append(earned, 'donate_1k'); end if;
  if inv_n >= 1 then earned := array_append(earned, 'shop_1'); end if;
  if inv_n >= 5 then earned := array_append(earned, 'shop_5'); end if;
  if snack_n >= 10 then earned := array_append(earned, 'cat_10'); end if;
  if jack >= 1 then earned := array_append(earned, 'jackpot'); end if;
  earned := array_append(earned, 'hello');
  with ins as (
    insert into achievements (user_id, badge_id) select uid, x from unnest(earned) x
    on conflict do nothing returning badge_id)
  select coalesce(jsonb_agg(badge_id), '[]'::jsonb) into new_ones from ins;
  return jsonb_build_object('ok', true, 'new', new_ones);
end $$;

-- ---------- 관리자 (profiles.is_admin = true 인 사람만) ----------
create or replace function public.admin_users(p_q text default '')
returns jsonb language plpgsql security definer set search_path = public as $$
declare uid uuid := _me_ok();
begin
  if not (select is_admin from profiles where id = uid) then raise exception 'not_admin'; end if;
  return coalesce((select jsonb_agg(x order by x.created_at desc) from (
    select id, email, nickname, coins, level, xp, banned, is_admin, created_at, updated_at from profiles
     where p_q = '' or nickname ilike '%' || p_q || '%' or email ilike '%' || p_q || '%'
     order by created_at desc limit 300) x), '[]'::jsonb);
end $$;

create or replace function public.admin_set_coins(p_user uuid, p_coins integer, p_note text default '')
returns jsonb language plpgsql security definer set search_path = public as $$
declare uid uuid := _me_ok(); cur integer;
begin
  if not (select is_admin from profiles where id = uid) then raise exception 'not_admin'; end if;
  if p_coins is null or p_coins < 0 then return jsonb_build_object('ok', false, 'error', 'bad_amount'); end if;
  perform pg_advisory_xact_lock(hashtext(p_user::text));
  select coins into cur from profiles where id = p_user;
  if cur is null then return jsonb_build_object('ok', false, 'error', 'no_user'); end if;
  return _coin_apply(p_user, p_coins - cur, 'admin', 'admin:' || gen_random_uuid(), jsonb_build_object('by', uid, 'note', left(coalesce(p_note, ''), 100)), false);
end $$;

create or replace function public.admin_ban(p_user uuid, p_banned boolean)
returns jsonb language plpgsql security definer set search_path = public as $$
declare uid uuid := _me_ok();
begin
  if not (select is_admin from profiles where id = uid) then raise exception 'not_admin'; end if;
  if p_user = uid then return jsonb_build_object('ok', false, 'error', 'self'); end if;
  update profiles set banned = p_banned where id = p_user;
  return jsonb_build_object('ok', found);
end $$;

-- 함수 권한: 로그인한 사용자만 부를 수 있어요. 내부용(_로 시작)은 못 불러요.
revoke all on function public._coin_apply(uuid, integer, text, text, jsonb, boolean) from public, anon, authenticated;
revoke all on function public._me_ok() from public, anon, authenticated;
revoke all on function public.coin_earn(text, integer, text, jsonb) from public, anon;
revoke all on function public.coin_spend(text, integer, text, jsonb) from public, anon;
revoke all on function public.casino_settle(integer, numeric, text, text) from public, anon;
revoke all on function public.donate_send(uuid, integer, text, jsonb) from public, anon;
revoke all on function public.attend_check() from public, anon;
revoke all on function public.giftbox_open() from public, anon;
revoke all on function public.shop_buy(text) from public, anon;
revoke all on function public.save_merge(jsonb) from public, anon;
revoke all on function public.badges_refresh() from public, anon;
revoke all on function public.admin_users(text) from public, anon;
revoke all on function public.admin_set_coins(uuid, integer, text) from public, anon;
revoke all on function public.admin_ban(uuid, boolean) from public, anon;
grant execute on function public.coin_earn(text, integer, text, jsonb), public.coin_spend(text, integer, text, jsonb),
  public.casino_settle(integer, numeric, text, text), public.donate_send(uuid, integer, text, jsonb),
  public.attend_check(), public.giftbox_open(), public.shop_buy(text), public.save_merge(jsonb), public.badges_refresh(),
  public.admin_users(text), public.admin_set_coins(uuid, integer, text), public.admin_ban(uuid, boolean) to authenticated;

-- 분필이 바뀌면 다른 기기에도 바로 보이게 (Realtime)
do $$ begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = 'profiles') then
    alter publication supabase_realtime add table public.profiles;
  end if;
end $$;
