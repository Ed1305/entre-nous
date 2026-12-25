-- Guessing game, 2026-12-25.
-- Each question has a "subject" (the player whose turn it is) and a "guesser" (the partner).
-- On two phones, the subject writes their real answer and the guesser writes a guess. Both stay
-- sealed until both are in; then the round is revealed and the subject judges the guess
-- (exact / close / miss). On one phone, guesses are said aloud and only the verdict is stored.

-- ─── Round state on each session item ────────────────────────
alter table public.session_questions
  add column revealed_at timestamptz,
  add column verdict     text check (verdict in ('exact','close','miss')),
  add column verdict_at  timestamptz;

-- Clients can no longer write revealed_at / verdict_at (only the triggers below do).
revoke insert, update on public.session_questions from authenticated;
grant insert (session_id, couple_id, item_type, question_id, challenge_id, position, player_slot)
  on public.session_questions to authenticated;
grant update (shown_at, answered_at, skipped, discovered, follow_up_revealed, verdict)
  on public.session_questions to authenticated;

-- ─── Sealed answers and guesses ──────────────────────────────
create table public.guesses (
  id                  uuid primary key default gen_random_uuid(),
  session_question_id uuid not null references public.session_questions(id) on delete cascade,
  couple_id           uuid not null references public.couples(id) on delete cascade,
  author_id           uuid not null references public.profiles(id) on delete cascade,
  role                text not null check (role in ('self','guess')),   -- set by trigger, never by the client
  content             text not null check (char_length(content) between 1 and 1000),
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),
  unique (session_question_id, author_id),
  unique (session_question_id, role)
);
create index guesses_item_idx on public.guesses(session_question_id);
create index guesses_couple_idx on public.guesses(couple_id);
alter table public.guesses enable row level security;
revoke all on public.guesses from anon;
revoke update on public.guesses from authenticated;
grant update (content) on public.guesses to authenticated;

create or replace function public.round_revealed(p_item uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.session_questions where id = p_item and revealed_at is not null);
$$;
revoke execute on function public.round_revealed(uuid) from public, anon;
grant execute on function public.round_revealed(uuid) to authenticated;

-- My own row always; my partner's only once the round is revealed.
create policy guesses_select on public.guesses for select to authenticated
  using (author_id = auth.uid()
         or (public.is_couple_member(couple_id) and public.round_revealed(session_question_id)));
create policy guesses_insert on public.guesses for insert to authenticated
  with check (author_id = auth.uid() and public.is_couple_member(couple_id)
              and exists (select 1 from public.session_questions q
                          join public.game_sessions g on g.id = q.session_id
                          where q.id = session_question_id and q.couple_id = guesses.couple_id
                            and q.item_type = 'question' and q.revealed_at is null
                            and g.device_mode = 'two_devices'));
create policy guesses_update on public.guesses for update to authenticated
  using (author_id = auth.uid() and not public.round_revealed(session_question_id))
  with check (author_id = auth.uid() and not public.round_revealed(session_question_id));
create policy guesses_delete on public.guesses for delete to authenticated
  using (author_id = auth.uid() and not public.round_revealed(session_question_id));

create trigger t_guesses_touch before update on public.guesses for each row execute function public.touch_updated_at();

-- Role comes from the author's seat: the subject writes "self", the partner writes "guess".
create or replace function public.guess_set_role() returns trigger
language plpgsql security definer set search_path = public as $$
declare q public.session_questions; c public.couples; my_slot smallint;
begin
  select * into q from public.session_questions where id = new.session_question_id;
  if not found then raise exception 'item_not_found'; end if;
  select * into c from public.couples where id = q.couple_id;
  if new.author_id = c.partner_one_id then my_slot := 1;
  elsif new.author_id = c.partner_two_id then my_slot := 2;
  else raise exception 'not_in_couple'; end if;
  new.couple_id := q.couple_id;
  new.role := case when my_slot = q.player_slot then 'self' else 'guess' end;
  return new;
end $$;
create trigger t_guesses_role before insert on public.guesses for each row execute function public.guess_set_role();

-- When both rows are in, the round is revealed (both phones get the item update in real time).
create or replace function public.guess_reveal() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if (select count(*) from public.guesses where session_question_id = new.session_question_id) >= 2 then
    update public.session_questions set revealed_at = now()
     where id = new.session_question_id and revealed_at is null;
  end if;
  return null;
end $$;
create trigger t_guesses_reveal after insert on public.guesses for each row execute function public.guess_reveal();

-- On two phones only the subject judges, and only after the reveal. verdict_at follows verdict.
create or replace function public.check_verdict() returns trigger
language plpgsql security definer set search_path = public as $$
declare dm text; subject uuid;
begin
  if new.verdict is distinct from old.verdict then
    select g.device_mode into dm from public.game_sessions g where g.id = new.session_id;
    if dm = 'two_devices' then
      if new.revealed_at is null then raise exception 'round_not_revealed'; end if;
      select case new.player_slot when 1 then c.partner_one_id else c.partner_two_id end into subject
        from public.couples c where c.id = new.couple_id;
      if auth.uid() is distinct from subject then raise exception 'only_subject_judges'; end if;
    end if;
    new.verdict_at := case when new.verdict is null then null else now() end;
  end if;
  return new;
end $$;
create trigger t_items_verdict before update on public.session_questions for each row execute function public.check_verdict();

alter publication supabase_realtime add table public.guesses;
