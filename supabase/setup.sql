-- Guhbugi 서버 설정. Supabase 대시보드 > SQL Editor 에 전체를 붙여 넣고 한 번 실행한다. (다시 실행해도 안전)
-- 표는 모두 잠겨 있고, 아래 함수로만 읽고 쓴다. 플레이어는 자기 기록만, 관리자는 모두를 볼 수 있다.

create extension if not exists pgcrypto with schema extensions;
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create table if not exists public.profiles (
  id uuid primary key references auth.users on delete cascade,
  username text not null unique check (username ~ '^[a-z0-9_]{4,20}$'),
  created_at timestamptz not null default now(),
  last_seen timestamptz,
  rev int not null default 0,
  data jsonb
);
create table if not exists public.gifts (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles on delete cascade,
  gold int not null default 0 check (gold between 0 and 10000000),
  worms int not null default 0 check (worms between 0 and 999),
  levels int not null default 0 check (levels between 0 and 998),
  created_at timestamptz not null default now(),
  created_by uuid
);
create index if not exists gifts_user on public.gifts (user_id, id);
create table if not exists private.admins (id uuid primary key references auth.users on delete cascade);
create table if not exists private.login_fail (username text primary key, n int not null, since timestamptz not null);

alter table public.profiles enable row level security;
alter table public.gifts enable row level security;
alter table private.admins enable row level security;
alter table private.login_fail enable row level security;
revoke all on public.profiles, public.gifts from anon, authenticated;

-- 가입하면 아이디를 등록한다. 아이디가 잘못됐거나 이미 있으면 가입 자체가 취소된다.
create or replace function private.on_signup() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, username) values (new.id, lower(new.raw_user_meta_data ->> 'username'));
  return new;
end $$;
drop trigger if exists guhbugi_signup on auth.users;
create trigger guhbugi_signup after insert on auth.users for each row execute function private.on_signup();

create or replace function private.is_admin() returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from private.admins where id = auth.uid())
$$;

create or replace function public.username_free(p_username text) returns boolean language sql stable security definer set search_path = '' as $$
  select not exists (select 1 from public.profiles where username = lower(p_username))
$$;

-- 아이디로 로그인 : 비밀번호가 맞을 때만 그 계정의 이메일을 돌려준다. 15분에 10번 틀리면 잠시 막는다.
create or replace function public.login_email(p_username text, p_password text) returns text language plpgsql security definer set search_path = '' as $$
declare u text := lower(p_username); e text; f private.login_fail;
begin
  delete from private.login_fail where since < now() - interval '15 minutes';
  select * into f from private.login_fail where username = u;
  if f.n >= 10 then return 'locked'; end if;
  select a.email into e from auth.users a join public.profiles p on p.id = a.id
    where p.username = u and a.encrypted_password = extensions.crypt(p_password, a.encrypted_password);
  if e is null and exists (select 1 from public.profiles where username = u) then
    insert into private.login_fail values (u, 1, now()) on conflict (username) do update set n = private.login_fail.n + 1;
  end if;
  return e;
end $$;

create or replace function private.pending(p_user uuid, p_data jsonb) returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', id, 'gold', gold, 'worms', worms, 'levels', levels) order by id), '[]'::jsonb)
  from public.gifts where user_id = p_user and id > coalesce((p_data ->> 'giftSeq')::bigint, 0)
$$;

create or replace function public.my_account() returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('username', username, 'rev', rev, 'data', data, 'admin', private.is_admin(), 'gifts', private.pending(id, data))
  from public.profiles where id = auth.uid()
$$;

-- 다른 기기가 먼저 저장했으면(rev 가 다르면) 덮어쓰지 않고 서버의 기록을 돌려준다.
create or replace function public.save_game(p_data jsonb, p_rev int) returns jsonb language plpgsql security definer set search_path = '' as $$
declare r int; p public.profiles;
begin
  if jsonb_typeof(p_data) <> 'object' or octet_length(p_data::text) > 60000 then raise exception 'bad_data'; end if;
  update public.profiles set data = p_data, rev = rev + 1, last_seen = now() where id = auth.uid() and rev = p_rev returning rev into r;
  if r is null then
    select * into p from public.profiles where id = auth.uid();
    return jsonb_build_object('ok', false, 'rev', p.rev, 'data', p.data);
  end if;
  return jsonb_build_object('ok', true, 'rev', r, 'gifts', private.pending(auth.uid(), p_data));
end $$;

create or replace function public.admin_players() returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_admin() then raise exception 'not_admin'; end if;
  return (select coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'username', p.username, 'joined', p.created_at, 'seen', p.last_seen, 'data', p.data,
    'pending', private.pending(p.id, p.data),
    'gifts', (select coalesce(jsonb_agg(jsonb_build_object('id', g.id, 'gold', g.gold, 'worms', g.worms, 'levels', g.levels, 'at', g.created_at) order by g.id desc), '[]'::jsonb) from (select * from public.gifts where user_id = p.id order by id desc limit 10) g)
  ) order by p.last_seen desc nulls last), '[]'::jsonb) from public.profiles p);
end $$;

create or replace function public.admin_gift(p_user uuid, p_gold int, p_worms int, p_levels int) returns void language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_admin() then raise exception 'not_admin'; end if;
  if coalesce(p_gold, 0) + coalesce(p_worms, 0) + coalesce(p_levels, 0) <= 0 then raise exception 'empty_gift'; end if;
  insert into public.gifts (user_id, gold, worms, levels, created_by) values (p_user, coalesce(p_gold, 0), coalesce(p_worms, 0), coalesce(p_levels, 0), auth.uid());
end $$;

revoke all on all functions in schema private from public, anon, authenticated;
revoke all on function public.username_free(text), public.login_email(text, text), public.my_account(), public.save_game(jsonb, int), public.admin_players(), public.admin_gift(uuid, int, int, int) from public, anon, authenticated;
grant execute on function public.username_free(text), public.login_email(text, text) to anon, authenticated;
grant execute on function public.my_account(), public.save_game(jsonb, int), public.admin_players(), public.admin_gift(uuid, int, int, int) to authenticated;
