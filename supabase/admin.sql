-- 게임에서 junha1070 으로 회원가입을 마친 다음, SQL Editor 에서 한 번 실행한다.
insert into private.admins (id) select id from public.profiles where username = 'junha1070' on conflict do nothing;
select username as 관리자 from public.profiles where id in (select id from private.admins);
