-- Live privacy / access-control check. Runs as one block and ROLLS BACK everything:
-- it ends with an exception whose message is the report. Run it in the Supabase SQL editor.
-- Expected: profiles=3 B_sees_couples=1 B_sees_profiles=2 dup_question=refused A_advance_pos=1/slot2/v1
-- B_stale_pos=1 B_answers=1 B_journal=1 B_edit_A_journal=0 B_prev_pos=0 B_finish=completed C_couples=0
-- C_sessions=0 C_answers=0 C_profiles=1 C_questions=120 C_join=refused C_write=refused C_advance=refused
-- anon_questions=0 anon_rpc=refused
-- Added 2026-12-22: B_change_members=refused B_rename=1 B_photos=1 C_bad_codes=null C_code_limit=refused C_move_answer=refused
do $$
declare a uuid := gen_random_uuid(); b uuid := gen_random_uuid(); c uuid := gen_random_uuid();
  cpl public.couples; code text; sid uuid; it1 uuid; it2 uuid; s public.game_sessions; n int; i int; report text := '';
begin
  insert into auth.users (id, email, raw_user_meta_data) values
    (a, 'test-a@example.invalid', '{"display_name":"A"}'),
    (b, 'test-b@example.invalid', '{"display_name":"B"}'),
    (c, 'test-c@example.invalid', '{"display_name":"C"}');
  select count(*) into n from public.profiles where id in (a,b,c); report := 'profiles=' || n;

  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role','authenticated')::text, true);
  execute 'set local role authenticated';
  cpl := public.create_couple('A','B',null,null,'equilibre');
  code := public.create_invite();

  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('sub', b, 'role','authenticated')::text, true);
  execute 'set local role authenticated';
  perform public.accept_invite(code);
  select count(*) into n from public.couples; report := report || ' B_sees_couples=' || n;
  select count(*) into n from public.profiles; report := report || ' B_sees_profiles=' || n;

  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role','authenticated')::text, true);
  execute 'set local role authenticated';
  insert into public.game_sessions (couple_id, mode, device_mode) values (cpl.id, 'aleatoire', 'two_devices') returning id into sid;
  insert into public.session_questions (session_id, couple_id, question_id, position, player_slot) values (sid, cpl.id, 'se-decouvrir-01', 0, 1) returning id into it1;
  insert into public.session_questions (session_id, couple_id, question_id, position, player_slot) values (sid, cpl.id, 'se-decouvrir-02', 1, 2) returning id into it2;
  begin
    insert into public.session_questions (session_id, couple_id, question_id, position, player_slot) values (sid, cpl.id, 'se-decouvrir-01', 2, 1);
    report := report || ' dup_question=ALLOWED';
  exception when unique_violation then report := report || ' dup_question=refused';
  end;
  insert into public.answers (session_question_id, couple_id, author_id, content, visibility) values (it1, cpl.id, a, 'p', 'private'), (it2, cpl.id, a, 's', 'shared');
  insert into public.journal_entries (couple_id, author_id, title, visibility) values (cpl.id, a, 'Secret', 'private'), (cpl.id, a, 'Pour nous', 'shared');
  insert into storage.objects (bucket_id, name) select 'journal-photos', cpl.id || '/' || j.id || '/p.jpg' from public.journal_entries j;
  s := public.advance_session(sid, 0);
  report := report || ' A_advance_pos=' || s.current_position || '/slot' || s.current_slot || '/v' || s.version;

  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('sub', b, 'role','authenticated')::text, true);
  execute 'set local role authenticated';
  s := public.advance_session(sid, 0); report := report || ' B_stale_pos=' || s.current_position;
  select count(*) into n from public.answers; report := report || ' B_answers=' || n;
  select count(*) into n from public.journal_entries; report := report || ' B_journal=' || n;
  update public.journal_entries set title = 'x' where title = 'Pour nous';
  get diagnostics n = row_count; report := report || ' B_edit_A_journal=' || n;
  begin update public.couples set partner_two_id = c where id = cpl.id; report := report || ' B_change_members=ALLOWED';
  exception when insufficient_privilege then report := report || ' B_change_members=refused'; end;
  update public.couples set couple_name = 'Nous deux' where id = cpl.id;
  get diagnostics n = row_count; report := report || ' B_rename=' || n;
  select count(*) into n from storage.objects where bucket_id = 'journal-photos'; report := report || ' B_photos=' || n;
  s := public.go_to_position(sid, 0); report := report || ' B_prev_pos=' || s.current_position;
  s := public.advance_session(sid, 0); s := public.advance_session(sid, 1);
  report := report || ' B_finish=' || s.status;

  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('sub', c, 'role','authenticated')::text, true);
  execute 'set local role authenticated';
  select count(*) into n from public.couples; report := report || ' C_couples=' || n;
  select count(*) into n from public.game_sessions; report := report || ' C_sessions=' || n;
  select count(*) into n from public.answers; report := report || ' C_answers=' || n;
  select count(*) into n from public.profiles; report := report || ' C_profiles=' || n;
  select count(*) into n from public.questions; report := report || ' C_questions=' || n;
  begin
    if public.accept_invite(code) is null then report := report || ' C_join=refused'; else report := report || ' C_join=ALLOWED'; end if;
  exception when others then report := report || ' C_join=refused'; end;
  for i in 1..8 loop perform public.accept_invite('ZZZZZZZZ'); end loop;
  report := report || ' C_bad_codes=' || coalesce(public.accept_invite('ZZZZZZZZ')::text, 'null');
  begin perform public.accept_invite('ZZZZZZZZ'); report := report || ' C_code_limit=ALLOWED';
  exception when others then report := report || ' C_code_limit=refused'; end;
  begin insert into public.favorites (couple_id, item_type, item_id) values (cpl.id, 'question', 'se-decouvrir-01'); report := report || ' C_write=ALLOWED';
  exception when others then report := report || ' C_write=refused'; end;
  begin perform public.advance_session(sid, 0); report := report || ' C_advance=ALLOWED';
  exception when others then report := report || ' C_advance=refused'; end;
  perform public.create_couple('C','D',null,null,'equilibre');
  begin
    insert into public.answers (session_question_id, couple_id, author_id, content)
      values (it1, public.my_couple_id(), c, 'intrus');
    report := report || ' C_move_answer=ALLOWED';
  exception when others then report := report || ' C_move_answer=refused'; end;

  execute 'reset role';
  perform set_config('request.jwt.claims', '{"role":"anon"}', true);
  execute 'set local role anon';
  select count(*) into n from public.questions; report := report || ' anon_questions=' || n;
  begin perform public.create_invite(); report := report || ' anon_rpc=ALLOWED';
  exception when others then report := report || ' anon_rpc=refused'; end;
  execute 'reset role';
  raise exception 'ROLLBACK_REPORT: %', report;
end $$;
