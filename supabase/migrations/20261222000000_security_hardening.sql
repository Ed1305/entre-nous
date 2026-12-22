-- Security hardening, 2026-12-22.
-- 1. Partners can't change who is in a couple, or move answers / journal entries into another space.
-- 2. Private journal photos are readable only by their author (shared ones by both partners).
-- 3. Server-side limits on the few text/JSON fields that had none.
-- 4. Wrong invitation codes are counted: 10 per hour per account, then a pause.

-- ─── 1. Column-level update rights ───────────────────────────
-- Membership (partner_one_id / partner_two_id) only changes through create_couple / accept_invite.
revoke update on public.couples from authenticated;
grant update (partner_one_name, partner_two_name, couple_name, relationship_start, experience, language)
  on public.couples to authenticated;

revoke update on public.profiles from authenticated;
grant update (display_name, avatar_url, theme) on public.profiles to authenticated;

-- An answer must stay in my couple and point at a question of the same couple.
drop policy answers_insert on public.answers;
create policy answers_insert on public.answers for insert to authenticated
  with check (author_id = auth.uid() and public.is_couple_member(couple_id)
              and exists (select 1 from public.session_questions q
                          where q.id = session_question_id and q.couple_id = answers.couple_id));
drop policy answers_update on public.answers;
create policy answers_update on public.answers for update to authenticated
  using (author_id = auth.uid())
  with check (author_id = auth.uid() and public.is_couple_member(couple_id)
              and exists (select 1 from public.session_questions q
                          where q.id = session_question_id and q.couple_id = answers.couple_id));

drop policy journal_update on public.journal_entries;
create policy journal_update on public.journal_entries for update to authenticated
  using (author_id = auth.uid())
  with check (author_id = auth.uid() and public.is_couple_member(couple_id));

-- A session item must belong to a session of the same couple.
drop policy member_all on public.session_questions;
create policy member_all on public.session_questions for all to authenticated
  using (public.is_couple_member(couple_id))
  with check (public.is_couple_member(couple_id)
              and exists (select 1 from public.game_sessions g
                          where g.id = session_id and g.couple_id = session_questions.couple_id));

-- ─── 2. Journal photos follow the privacy of their entry ─────
-- Path: journal-photos/{couple_id}/{entry_id}/{file}. The subqueries run under journal_entries RLS,
-- so a partner only "sees" entries that are theirs or shared.
drop policy journal_photos_rw on storage.objects;
create policy journal_photos_read on storage.objects for select to authenticated
  using (bucket_id = 'journal-photos' and exists (
    select 1 from public.journal_entries j
    where j.couple_id::text = (storage.foldername(name))[1]
      and j.id::text = (storage.foldername(name))[2]));
create policy journal_photos_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'journal-photos' and exists (
    select 1 from public.journal_entries j
    where j.couple_id::text = (storage.foldername(name))[1]
      and j.id::text = (storage.foldername(name))[2]
      and j.author_id = auth.uid()));
create policy journal_photos_update on storage.objects for update to authenticated
  using (bucket_id = 'journal-photos' and exists (
    select 1 from public.journal_entries j
    where j.couple_id::text = (storage.foldername(name))[1]
      and j.id::text = (storage.foldername(name))[2]
      and j.author_id = auth.uid()))
  with check (bucket_id = 'journal-photos' and exists (
    select 1 from public.journal_entries j
    where j.couple_id::text = (storage.foldername(name))[1]
      and j.id::text = (storage.foldername(name))[2]
      and j.author_id = auth.uid()));
-- Deleting stays open to both partners so "delete our space" can clean up shared photos.
create policy journal_photos_delete on storage.objects for delete to authenticated
  using (bucket_id = 'journal-photos'
         and public.is_couple_member(((storage.foldername(name))[1])::uuid));

-- ─── 3. Server-side limits on remaining free-form fields ─────
alter table public.journal_entries add constraint journal_category_len check (category is null or char_length(category) <= 60);
alter table public.journal_entries add constraint journal_photo_path_len check (photo_path is null or char_length(photo_path) <= 300);
alter table public.shared_projects add constraint projects_module_len check (module is null or char_length(module) <= 40);
alter table public.favorites add constraint favorites_item_id_len check (char_length(item_id) between 1 and 80);
alter table public.profiles add constraint profiles_avatar_url_len check (avatar_url is null or char_length(avatar_url) <= 500);
alter table public.game_sessions add constraint sessions_settings_shape
  check (jsonb_typeof(settings) = 'object' and octet_length(settings::text) <= 4000);
alter table public.couples add constraint couples_language check (language in ('fr'));
alter table public.couples add constraint couples_relationship_start_sane
  check (relationship_start is null or relationship_start >= date '1900-01-01');

-- ─── 4. Limited invitation-code attempts ─────────────────────
create table public.invite_attempts (
  user_id      uuid not null references auth.users(id) on delete cascade,
  attempted_at timestamptz not null default now()
);
create index invite_attempts_user_idx on public.invite_attempts(user_id, attempted_at desc);
alter table public.invite_attempts enable row level security;  -- no policies: only accept_invite touches it
revoke all on public.invite_attempts from public, anon, authenticated;

-- A wrong code now returns null (so the attempt is saved) instead of raising an error.
create or replace function public.accept_invite(p_code text)
returns uuid language plpgsql security definer set search_path = public as $$
declare inv public.couple_invites;
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  if public.my_couple_id() is not null then raise exception 'already_in_couple'; end if;
  if (select count(*) from public.invite_attempts
       where user_id = auth.uid() and attempted_at > now() - interval '1 hour') >= 10 then
    raise exception 'too_many_attempts';
  end if;
  select * into inv from public.couple_invites
   where code = upper(trim(p_code)) and used_at is null and expires_at > now()
   for update;
  if not found then
    insert into public.invite_attempts (user_id) values (auth.uid());
    return null;
  end if;
  update public.couples set partner_two_id = auth.uid()
   where id = inv.couple_id and partner_two_id is null;
  if not found then raise exception 'couple_full'; end if;
  update public.couple_invites set used_at = now(), used_by = auth.uid() where id = inv.id;
  delete from public.invite_attempts where user_id = auth.uid();
  return inv.couple_id;
end $$;
revoke execute on function public.accept_invite(text) from public, anon;
grant execute on function public.accept_invite(text) to authenticated;
