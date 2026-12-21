-- Fixes found by the live RLS test on 2026-12-21.

-- 1. pgcrypto lives in the "extensions" schema on Supabase.
create or replace function public.create_invite()
returns text language plpgsql security definer set search_path = public, extensions as $$
declare cid uuid := public.my_couple_id(); new_code text; alphabet text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
begin
  if cid is null then raise exception 'no_couple'; end if;
  if (select partner_two_id from public.couples where id = cid) is not null then
    raise exception 'couple_full';
  end if;
  update public.couple_invites set expires_at = now() where couple_id = cid and used_at is null;
  loop
    new_code := (select string_agg(substr(alphabet, 1 + (get_byte(extensions.gen_random_bytes(1),0) % 32), 1), '')
                 from generate_series(1,8));
    exit when not exists (select 1 from public.couple_invites where code = new_code);
  end loop;
  insert into public.couple_invites (couple_id, code, created_by) values (cid, new_code, auth.uid());
  return new_code;
end $$;
revoke execute on function public.create_invite() from public, anon;
grant execute on function public.create_invite() to authenticated;

-- 2. "id" inside the subquery referred to couples.id; partners could not see each other's profile.
drop policy profiles_select on public.profiles;
create policy profiles_select on public.profiles for select to authenticated
  using (profiles.id = auth.uid() or exists (
    select 1 from public.couples c
    where auth.uid() in (c.partner_one_id, c.partner_two_id)
      and profiles.id in (c.partner_one_id, c.partner_two_id)));
