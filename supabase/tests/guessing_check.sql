-- Live check of the guessing game rules. Runs as one block and ROLLS BACK everything:
-- it ends with an exception whose message is the report. Run it in the Supabase SQL editor.
-- Expected: A_role=self B_sees_sealed=0 B_force_reveal=refused B_early_verdict=refused B_role=guess
-- revealed=yes B_sees_after=2 B_judges=refused B_edit_after_reveal=0 A_sees=2 A_verdict=exact/stamped
-- C_sees=0 one_phone_verdict=close one_phone_guess=refused
do $$
declare a uuid := gen_random_uuid(); b uuid := gen_random_uuid(); c uuid := gen_random_uuid();
  cpl public.couples; code text; sid uuid; sid1 uuid; it1 uuid; it3 uuid; n int; r text; report text := '';
begin
  insert into auth.users (id, email, raw_user_meta_data) values
    (a, 'guess-a@example.invalid', '{"display_name":"A"}'),
    (b, 'guess-b@example.invalid', '{"display_name":"B"}'),
    (c, 'guess-c@example.invalid', '{"display_name":"C"}');

  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role','authenticated')::text, true);
  execute 'set local role authenticated';
  cpl := public.create_couple('A','B',null,null,'equilibre');
  code := public.create_invite();
  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('sub', b, 'role','authenticated')::text, true);
  execute 'set local role authenticated';
  perform public.accept_invite(code);

  -- A starts a two-phone game; A is the subject of the first question.
  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role','authenticated')::text, true);
  execute 'set local role authenticated';
  insert into public.game_sessions (couple_id, mode, device_mode, settings) values (cpl.id, 'aleatoire', 'two_devices', '{"guessing":true}') returning id into sid;
  insert into public.session_questions (session_id, couple_id, question_id, position, player_slot) values (sid, cpl.id, 'se-decouvrir-01', 0, 1) returning id into it1;
  insert into public.guesses (session_question_id, couple_id, author_id, role, content) values (it1, cpl.id, a, 'guess', 'Ma vraie réponse') returning role into r;
  report := 'A_role=' || r;

  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('sub', b, 'role','authenticated')::text, true);
  execute 'set local role authenticated';
  select count(*) into n from public.guesses; report := report || ' B_sees_sealed=' || n;
  begin update public.session_questions set revealed_at = now() where id = it1; report := report || ' B_force_reveal=ALLOWED';
  exception when insufficient_privilege then report := report || ' B_force_reveal=refused'; end;
  begin update public.session_questions set verdict = 'exact' where id = it1; report := report || ' B_early_verdict=ALLOWED';
  exception when others then report := report || ' B_early_verdict=refused'; end;
  insert into public.guesses (session_question_id, couple_id, author_id, content) values (it1, cpl.id, b, 'Ma supposition') returning role into r;
  report := report || ' B_role=' || r;
  select case when revealed_at is not null then 'yes' else 'no' end into r from public.session_questions where id = it1;
  report := report || ' revealed=' || r;
  select count(*) into n from public.guesses; report := report || ' B_sees_after=' || n;
  begin update public.session_questions set verdict = 'exact' where id = it1; report := report || ' B_judges=ALLOWED';
  exception when others then report := report || ' B_judges=refused'; end;
  update public.guesses set content = 'changé' where author_id = b;
  get diagnostics n = row_count; report := report || ' B_edit_after_reveal=' || n;

  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role','authenticated')::text, true);
  execute 'set local role authenticated';
  select count(*) into n from public.guesses; report := report || ' A_sees=' || n;
  update public.session_questions set verdict = 'exact' where id = it1;
  select verdict || case when verdict_at is not null then '/stamped' else '/nostamp' end into r from public.session_questions where id = it1;
  report := report || ' A_verdict=' || r;

  -- One phone: verdict without a reveal is fine; sealed rows are not used.
  insert into public.game_sessions (couple_id, mode, device_mode, settings) values (cpl.id, 'classique', 'one_device', '{"guessing":true}') returning id into sid1;
  insert into public.session_questions (session_id, couple_id, question_id, position, player_slot) values (sid1, cpl.id, 'se-decouvrir-02', 0, 2) returning id into it3;
  update public.session_questions set verdict = 'close' where id = it3;
  select verdict into r from public.session_questions where id = it3; report := report || ' one_phone_verdict=' || r;
  begin insert into public.guesses (session_question_id, couple_id, author_id, content) values (it3, cpl.id, a, 'x'); report := report || ' one_phone_guess=ALLOWED';
  exception when insufficient_privilege then report := report || ' one_phone_guess=refused'; end;

  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('sub', c, 'role','authenticated')::text, true);
  execute 'set local role authenticated';
  select count(*) into n from public.guesses; report := report || ' C_sees=' || n;

  execute 'reset role';
  raise exception 'ROLLBACK_REPORT: %', report;
end $$;
