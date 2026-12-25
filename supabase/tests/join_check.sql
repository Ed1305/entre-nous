-- Live check of joining from a solo space. Runs as one block and ROLLS BACK everything.
-- Expected: B_plain=refused B_preview_bad=null B_preview=A B_replace_bad=null B_kept_own=1
-- B_joined=yes B_old_space_gone=yes A_own_code=refused D_linked_replace=refused
do $$
declare a uuid := gen_random_uuid(); b uuid := gen_random_uuid(); c uuid := gen_random_uuid(); d uuid := gen_random_uuid(); e uuid := gen_random_uuid();
  cpl public.couples; mine public.couples; cpl2 public.couples; code text; code2 text; r text; n int; report text := '';
begin
  insert into auth.users (id, email, raw_user_meta_data) values
    (a, 'join-a@example.invalid', '{"display_name":"A"}'), (b, 'join-b@example.invalid', '{"display_name":"B"}'),
    (c, 'join-c@example.invalid', '{"display_name":"C"}'), (d, 'join-d@example.invalid', '{"display_name":"D"}'), (e, 'join-e@example.invalid', '{"display_name":"E"}');
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role','authenticated')::text, true);
  execute 'set local role authenticated';
  cpl := public.create_couple('A','B',null,null,'equilibre');
  code := public.create_invite();

  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('sub', b, 'role','authenticated')::text, true);
  execute 'set local role authenticated';
  mine := public.create_couple('B','A',null,null,'equilibre');
  insert into public.game_sessions (couple_id, mode) values (mine.id, 'classique');
  insert into public.journal_entries (couple_id, author_id, title) values (mine.id, b, 'Avant');
  begin perform public.accept_invite(code); report := 'B_plain=ALLOWED';
  exception when others then report := 'B_plain=refused'; end;
  report := report || ' B_preview_bad=' || coalesce(public.preview_invite('ZZZZZZZZ'), 'null');
  report := report || ' B_preview=' || coalesce(public.preview_invite(code), 'null');
  report := report || ' B_replace_bad=' || coalesce(public.accept_invite('ZZZZZZZZ', true)::text, 'null');
  select count(*) into n from public.couples where id = mine.id; report := report || ' B_kept_own=' || n;
  perform public.accept_invite(code, true);
  report := report || ' B_joined=' || case when public.my_couple_id() = cpl.id then 'yes' else 'no' end;
  execute 'reset role';
  select count(*) into n from public.couples where id = mine.id;
  report := report || ' B_old_space_gone=' || case when n = 0 then 'yes' else 'no' end;

  -- A linked partner can't leave with this path; nobody can use their own code.
  perform set_config('request.jwt.claims', json_build_object('sub', c, 'role','authenticated')::text, true);
  execute 'set local role authenticated';
  cpl2 := public.create_couple('C','D',null,null,'equilibre');
  code2 := public.create_invite();
  begin perform public.preview_invite(code2); report := report || ' A_own_code=ALLOWED';
  exception when others then report := report || ' A_own_code=refused'; end;
  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('sub', d, 'role','authenticated')::text, true);
  execute 'set local role authenticated';
  perform public.accept_invite(code2);
  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('sub', e, 'role','authenticated')::text, true);
  execute 'set local role authenticated';
  perform public.create_couple('E','F',null,null,'equilibre');
  code := public.create_invite();
  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('sub', d, 'role','authenticated')::text, true);
  execute 'set local role authenticated';
  begin perform public.accept_invite(code, true); report := report || ' D_linked_replace=ALLOWED';
  exception when others then report := report || ' D_linked_replace=refused'; end;

  execute 'reset role';
  raise exception 'ROLLBACK_REPORT: %', report;
end $$;
