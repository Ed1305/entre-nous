-- ENTRE NOUS — initial schema (Étape 1 draft)
-- Postgres 15 / Supabase. Reference content (categories, questions, follow-ups,
-- challenges) is inserted by supabase/seed.sql, generated from src/content.

create extension if not exists pgcrypto;

-- ─────────────────────────────────────────────────────────────
-- Reference data
-- ─────────────────────────────────────────────────────────────
create table public.categories (
  id          text primary key,                 -- 'se-decouvrir'
  name        text not null unique,
  description text not null,
  icon        text not null,                    -- lucide icon name
  sort_order  smallint not null unique
);

create table public.follow_up_prompts (
  id     text primary key,                      -- 'fu-01'
  prompt text not null unique
);

create table public.questions (
  id           text primary key,                -- 'se-decouvrir-01'
  category_id  text not null references public.categories(id),
  question     text not null unique,
  follow_up    text not null,                   -- contextual follow-up for this question
  follow_up_id text references public.follow_up_prompts(id),
  difficulty   smallint not null check (difficulty between 1 and 3),
  tags         text[] not null default '{}',
  sort_order   smallint not null,
  unique (category_id, sort_order)
);
create index questions_category_idx on public.questions(category_id);
create index questions_tags_idx on public.questions using gin(tags);

create table public.challenges (
  id               text primary key,            -- 'defi-01'
  title            text not null unique,
  description      text not null,
  duration_minutes smallint not null check (duration_minutes > 0),
  category         text not null,
  sort_order       smallint not null unique
);

-- ─────────────────────────────────────────────────────────────
-- People and couples
-- ─────────────────────────────────────────────────────────────
create table public.profiles (
  id           uuid primary key references auth.users(id) on delete cascade,
  display_name text not null check (char_length(display_name) between 1 and 60),
  avatar_url   text,
  theme        text not null default 'light' check (theme in ('light','dark','system')),
  created_at   timestamptz not null default now()
);

create table public.couples (
  id                 uuid primary key default gen_random_uuid(),
  partner_one_id     uuid not null references public.profiles(id) on delete cascade,
  partner_two_id     uuid references public.profiles(id) on delete set null,
  partner_one_name   text not null check (char_length(partner_one_name) between 1 and 60),
  partner_two_name   text not null check (char_length(partner_two_name) between 1 and 60),
  couple_name        text check (char_length(couple_name) <= 80),
  relationship_start date,
  experience         text not null default 'equilibre'
                     check (experience in ('decouverte','romantique','profond','equilibre')),
  language           text not null default 'fr',
  created_at         timestamptz not null default now(),
  check (partner_two_id is null or partner_two_id <> partner_one_id)
);
-- A person belongs to at most one couple space.
create unique index couples_partner_one_uq on public.couples(partner_one_id);
create unique index couples_partner_two_uq on public.couples(partner_two_id) where partner_two_id is not null;

create table public.couple_invites (
  id         uuid primary key default gen_random_uuid(),
  couple_id  uuid not null references public.couples(id) on delete cascade,
  code       text not null unique check (code ~ '^[A-HJ-NP-Z2-9]{8}$'),
  created_by uuid not null references public.profiles(id) on delete cascade,
  expires_at timestamptz not null default now() + interval '7 days',
  used_at    timestamptz,
  used_by    uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);
create index couple_invites_couple_idx on public.couple_invites(couple_id);

-- Membership helper used by every policy. SECURITY DEFINER avoids policy recursion.
create or replace function public.is_couple_member(cid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.couples c
    where c.id = cid and auth.uid() in (c.partner_one_id, c.partner_two_id)
  );
$$;

create or replace function public.my_couple_id()
returns uuid language sql stable security definer set search_path = public as $$
  select id from public.couples
  where auth.uid() in (partner_one_id, partner_two_id)
  limit 1;
$$;

-- ─────────────────────────────────────────────────────────────
-- Game sessions
-- ─────────────────────────────────────────────────────────────
create table public.game_sessions (
  id               uuid primary key default gen_random_uuid(),
  couple_id        uuid not null references public.couples(id) on delete cascade,
  mode             text not null check (mode in
                   ('classique','aleatoire','soiree','profonde','fiances','defis','question_du_jour')),
  device_mode      text not null default 'one_device' check (device_mode in ('one_device','two_devices')),
  settings         jsonb not null default '{}'::jsonb,  -- {durationMinutes, categoryIds, ...}
  current_position integer not null default 0 check (current_position >= 0),
  current_slot     smallint not null default 1 check (current_slot in (1,2)),
  status           text not null default 'active'
                   check (status in ('active','paused','completed','abandoned')),
  version          integer not null default 0,           -- optimistic concurrency
  started_by       uuid references public.profiles(id) on delete set null,
  started_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  completed_at     timestamptz,
  check ((status = 'completed') = (completed_at is not null))
);
create index game_sessions_couple_idx on public.game_sessions(couple_id, started_at desc);
create index game_sessions_active_idx on public.game_sessions(couple_id) where status in ('active','paused');

create table public.session_questions (
  id                 uuid primary key default gen_random_uuid(),
  session_id         uuid not null references public.game_sessions(id) on delete cascade,
  couple_id          uuid not null references public.couples(id) on delete cascade,
  item_type          text not null default 'question' check (item_type in ('question','challenge')),
  question_id        text references public.questions(id),
  challenge_id       text references public.challenges(id),
  position           integer not null check (position >= 0),
  player_slot        smallint not null check (player_slot in (1,2)),
  shown_at           timestamptz,
  answered_at        timestamptz,
  skipped            boolean not null default false,
  discovered         boolean not null default false,
  follow_up_revealed boolean not null default false,
  unique (session_id, position),
  unique (session_id, question_id),     -- no repeated question within a session
  unique (session_id, challenge_id),
  check ((item_type = 'question'  and question_id  is not null and challenge_id is null)
      or (item_type = 'challenge' and challenge_id is not null and question_id  is null))
);
create index session_questions_session_idx on public.session_questions(session_id, position);
create index session_questions_couple_discovered_idx on public.session_questions(couple_id, question_id) where discovered;

create table public.answers (
  id                  uuid primary key default gen_random_uuid(),
  session_question_id uuid not null references public.session_questions(id) on delete cascade,
  couple_id           uuid not null references public.couples(id) on delete cascade,
  author_id           uuid not null references public.profiles(id) on delete cascade,
  content             text not null check (char_length(content) between 1 and 4000),
  visibility          text not null default 'private' check (visibility in ('private','shared')),
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),
  unique (session_question_id, author_id)
);
create index answers_couple_idx on public.answers(couple_id, created_at desc);

-- ─────────────────────────────────────────────────────────────
-- Favorites, journal, challenges, shared projects
-- ─────────────────────────────────────────────────────────────
create table public.favorites (
  id         uuid primary key default gen_random_uuid(),
  couple_id  uuid not null references public.couples(id) on delete cascade,
  item_type  text not null check (item_type in ('question','challenge')),
  item_id    text not null,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  unique (couple_id, item_type, item_id)
);

create table public.journal_entries (
  id          uuid primary key default gen_random_uuid(),
  couple_id   uuid not null references public.couples(id) on delete cascade,
  author_id   uuid not null references public.profiles(id) on delete cascade,
  title       text not null check (char_length(title) between 1 and 140),
  entry_date  date not null default current_date,
  category    text,
  content     text not null default '' check (char_length(content) <= 20000),
  photo_path  text,                                     -- storage: journal-photos/{couple_id}/{id}/...
  is_favorite boolean not null default false,
  visibility  text not null default 'private' check (visibility in ('private','shared')),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index journal_entries_couple_idx on public.journal_entries(couple_id, entry_date desc);
create index journal_entries_search_idx on public.journal_entries
  using gin (to_tsvector('french', title || ' ' || content));

create table public.challenge_completions (
  id           uuid primary key default gen_random_uuid(),
  couple_id    uuid not null references public.couples(id) on delete cascade,
  challenge_id text not null references public.challenges(id),
  session_id   uuid references public.game_sessions(id) on delete set null,
  completed_by uuid references public.profiles(id) on delete set null,
  note         text check (char_length(note) <= 2000),
  completed_at timestamptz not null default now()
);
create index challenge_completions_couple_idx on public.challenge_completions(couple_id, completed_at desc);

create table public.shared_projects (
  id               uuid primary key default gen_random_uuid(),
  couple_id        uuid not null references public.couples(id) on delete cascade,
  module           text,                                 -- 'mariage','foyer','finances',...
  title            text not null check (char_length(title) between 1 and 140),
  description      text check (char_length(description) <= 4000),
  target_date      date,
  assigned_partner text not null default 'both' check (assigned_partner in ('one','two','both')),
  status           text not null default 'idee' check (status in ('idee','planifie','en_cours','termine')),
  notes            text check (char_length(notes) <= 4000),
  created_by       uuid references public.profiles(id) on delete set null,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);
create index shared_projects_couple_idx on public.shared_projects(couple_id, status);

-- updated_at triggers
create or replace function public.touch_updated_at() returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;
create trigger t_answers_touch  before update on public.answers         for each row execute function public.touch_updated_at();
create trigger t_journal_touch  before update on public.journal_entries for each row execute function public.touch_updated_at();
create trigger t_projects_touch before update on public.shared_projects for each row execute function public.touch_updated_at();
-- Every change to a session bumps its version, so phones can ignore out-of-order realtime events.
create or replace function public.touch_session() returns trigger language plpgsql as $$
begin new.updated_at = now(); new.version = old.version + 1; return new; end $$;
create trigger t_sessions_touch before update on public.game_sessions   for each row execute function public.touch_session();

-- Profile row on sign-up
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, coalesce(nullif(new.raw_user_meta_data->>'display_name',''), 'Moi'));
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ─────────────────────────────────────────────────────────────
-- Row Level Security
-- ─────────────────────────────────────────────────────────────
alter table public.categories            enable row level security;
alter table public.follow_up_prompts     enable row level security;
alter table public.questions             enable row level security;
alter table public.challenges            enable row level security;
alter table public.profiles              enable row level security;
alter table public.couples               enable row level security;
alter table public.couple_invites        enable row level security;
alter table public.game_sessions         enable row level security;
alter table public.session_questions     enable row level security;
alter table public.answers               enable row level security;
alter table public.favorites             enable row level security;
alter table public.journal_entries       enable row level security;
alter table public.challenge_completions enable row level security;
alter table public.shared_projects       enable row level security;

-- Reference content: read-only for signed-in users
create policy ref_read on public.categories        for select to authenticated using (true);
create policy ref_read on public.follow_up_prompts for select to authenticated using (true);
create policy ref_read on public.questions         for select to authenticated using (true);
create policy ref_read on public.challenges        for select to authenticated using (true);

-- Profiles: self, or my partner
create policy profiles_select on public.profiles for select to authenticated
  using (id = auth.uid() or exists (
    select 1 from public.couples c
    where auth.uid() in (c.partner_one_id, c.partner_two_id)
      and id in (c.partner_one_id, c.partner_two_id)));
create policy profiles_update on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

-- Couples: members read/update; creation and joining only through functions below
create policy couples_select on public.couples for select to authenticated
  using (auth.uid() in (partner_one_id, partner_two_id));
create policy couples_update on public.couples for update to authenticated
  using (auth.uid() in (partner_one_id, partner_two_id))
  with check (auth.uid() in (partner_one_id, partner_two_id));

create policy invites_select on public.couple_invites for select to authenticated
  using (public.is_couple_member(couple_id));

-- Generic couple-scoped tables
create policy member_all on public.game_sessions for all to authenticated
  using (public.is_couple_member(couple_id)) with check (public.is_couple_member(couple_id));
create policy member_all on public.session_questions for all to authenticated
  using (public.is_couple_member(couple_id)) with check (public.is_couple_member(couple_id));
create policy member_all on public.favorites for all to authenticated
  using (public.is_couple_member(couple_id)) with check (public.is_couple_member(couple_id));
create policy member_all on public.challenge_completions for all to authenticated
  using (public.is_couple_member(couple_id)) with check (public.is_couple_member(couple_id));
create policy member_all on public.shared_projects for all to authenticated
  using (public.is_couple_member(couple_id)) with check (public.is_couple_member(couple_id));

-- Answers and journal: private to the author unless explicitly shared
create policy answers_select on public.answers for select to authenticated
  using (author_id = auth.uid()
         or (visibility = 'shared' and public.is_couple_member(couple_id)));
create policy answers_insert on public.answers for insert to authenticated
  with check (author_id = auth.uid() and public.is_couple_member(couple_id));
create policy answers_update on public.answers for update to authenticated
  using (author_id = auth.uid()) with check (author_id = auth.uid());
create policy answers_delete on public.answers for delete to authenticated
  using (author_id = auth.uid());

create policy journal_select on public.journal_entries for select to authenticated
  using (author_id = auth.uid()
         or (visibility = 'shared' and public.is_couple_member(couple_id)));
create policy journal_insert on public.journal_entries for insert to authenticated
  with check (author_id = auth.uid() and public.is_couple_member(couple_id));
create policy journal_update on public.journal_entries for update to authenticated
  using (author_id = auth.uid()) with check (author_id = auth.uid());
create policy journal_delete on public.journal_entries for delete to authenticated
  using (author_id = auth.uid());

-- ─────────────────────────────────────────────────────────────
-- Functions the app calls (RPC)
-- ─────────────────────────────────────────────────────────────
create or replace function public.create_couple(
  p_partner_one_name text, p_partner_two_name text,
  p_couple_name text default null, p_relationship_start date default null,
  p_experience text default 'equilibre')
returns public.couples language plpgsql security definer set search_path = public as $$
declare c public.couples;
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  if public.my_couple_id() is not null then raise exception 'already_in_couple'; end if;
  insert into public.couples (partner_one_id, partner_one_name, partner_two_name,
                              couple_name, relationship_start, experience)
  values (auth.uid(), p_partner_one_name, p_partner_two_name,
          p_couple_name, p_relationship_start, p_experience)
  returning * into c;
  return c;
end $$;

create or replace function public.create_invite()
returns text language plpgsql security definer set search_path = public as $$
declare cid uuid := public.my_couple_id(); new_code text; alphabet text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
begin
  if cid is null then raise exception 'no_couple'; end if;
  if (select partner_two_id from public.couples where id = cid) is not null then
    raise exception 'couple_full';
  end if;
  update public.couple_invites set expires_at = now() where couple_id = cid and used_at is null;
  loop
    new_code := (select string_agg(substr(alphabet, 1 + (get_byte(gen_random_bytes(1),0) % 32), 1), '')
                 from generate_series(1,8));
    exit when not exists (select 1 from public.couple_invites where code = new_code);
  end loop;
  insert into public.couple_invites (couple_id, code, created_by) values (cid, new_code, auth.uid());
  return new_code;
end $$;

create or replace function public.accept_invite(p_code text)
returns uuid language plpgsql security definer set search_path = public as $$
declare inv public.couple_invites;
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  if public.my_couple_id() is not null then raise exception 'already_in_couple'; end if;
  select * into inv from public.couple_invites
   where code = upper(trim(p_code)) and used_at is null and expires_at > now()
   for update;
  if not found then raise exception 'invalid_or_expired_code'; end if;
  update public.couples set partner_two_id = auth.uid()
   where id = inv.couple_id and partner_two_id is null;
  if not found then raise exception 'couple_full'; end if;
  update public.couple_invites set used_at = now(), used_by = auth.uid() where id = inv.id;
  return inv.couple_id;
end $$;

-- Two-phone safe advance: only succeeds if the caller saw the latest position.
create or replace function public.advance_session(p_session_id uuid, p_expected_position integer)
returns public.game_sessions language plpgsql security definer set search_path = public as $$
declare s public.game_sessions; total integer;
begin
  select * into s from public.game_sessions where id = p_session_id for update;
  if not found or not public.is_couple_member(s.couple_id) then raise exception 'not_found'; end if;
  if s.current_position <> p_expected_position then return s; end if;  -- partner already moved on
  select count(*) into total from public.session_questions where session_id = s.id;
  if s.current_position + 1 >= total then
    update public.game_sessions
       set status = 'completed', completed_at = now()
     where id = s.id returning * into s;
  else
    update public.game_sessions
       set current_position = current_position + 1,
           current_slot = case when current_slot = 1 then 2 else 1 end,
           status = 'active'
     where id = s.id returning * into s;
  end if;
  return s;
end $$;

-- Previous question: jump back to a position (and its player).
create or replace function public.go_to_position(p_session_id uuid, p_position integer)
returns public.game_sessions language plpgsql security definer set search_path = public as $$
declare s public.game_sessions; slot smallint;
begin
  select * into s from public.game_sessions where id = p_session_id for update;
  if not found or not public.is_couple_member(s.couple_id) then raise exception 'not_found'; end if;
  select player_slot into slot from public.session_questions where session_id = s.id and position = p_position;
  if not found then return s; end if;
  update public.game_sessions
     set current_position = p_position, current_slot = slot, status = 'active', completed_at = null
   where id = s.id returning * into s;
  return s;
end $$;

create or replace function public.delete_couple_space(p_confirm text)
returns void language plpgsql security definer set search_path = public as $$
declare cid uuid := public.my_couple_id();
begin
  if cid is null then raise exception 'no_couple'; end if;
  if p_confirm <> 'SUPPRIMER' then raise exception 'confirmation_required'; end if;
  delete from storage.objects where bucket_id = 'journal-photos' and name like cid::text || '/%';
  delete from public.couples where id = cid;
end $$;

create or replace function public.delete_my_account(p_confirm text)
returns void language plpgsql security definer set search_path = public, auth as $$
declare cid uuid := public.my_couple_id();
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  if p_confirm <> 'SUPPRIMER' then raise exception 'confirmation_required'; end if;
  -- If I created the space, it goes with me; if I joined, I simply leave it.
  if cid is not null and (select partner_one_id from public.couples where id = cid) = auth.uid() then
    delete from storage.objects where bucket_id = 'journal-photos' and name like cid::text || '/%';
    delete from public.couples where id = cid;
  end if;
  delete from auth.users where id = auth.uid();   -- cascades to profiles, answers, journal
end $$;

revoke all on function public.create_couple, public.create_invite, public.accept_invite,
  public.advance_session, public.go_to_position, public.delete_couple_space, public.delete_my_account from public, anon;
grant execute on function public.create_couple, public.create_invite, public.accept_invite,
  public.advance_session, public.go_to_position, public.delete_couple_space, public.delete_my_account to authenticated;

-- ─────────────────────────────────────────────────────────────
-- Storage: private journal photos at journal-photos/{couple_id}/...
-- ─────────────────────────────────────────────────────────────
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('journal-photos', 'journal-photos', false, 5242880,
        array['image/jpeg','image/png','image/webp','image/heic'])
on conflict (id) do nothing;

create policy journal_photos_rw on storage.objects for all to authenticated
  using (bucket_id = 'journal-photos'
         and public.is_couple_member(((storage.foldername(name))[1])::uuid))
  with check (bucket_id = 'journal-photos'
         and public.is_couple_member(((storage.foldername(name))[1])::uuid));

-- ─────────────────────────────────────────────────────────────
-- Realtime (Two-Phone Mode). RLS still applies to what each phone receives.
-- ─────────────────────────────────────────────────────────────
alter publication supabase_realtime add table
  public.game_sessions, public.session_questions, public.answers,
  public.favorites, public.challenge_completions, public.journal_entries, public.shared_projects;
