-- Joining fix, 2026-12-25.
-- Someone who had already created their own couple space (alone, nobody joined it) can now join
-- their partner's space with an invitation code. Their solo space is deleted in the same step,
-- after they confirm it in the app. A space that already has two partners is never left this way.

-- Shows whose space a code opens, without using the code. Wrong codes count toward the
-- 10-per-hour limit, like accept_invite.
create or replace function public.preview_invite(p_code text)
returns text language plpgsql security definer set search_path = public as $$
declare inv public.couple_invites; owner_name text;
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  if (select count(*) from public.invite_attempts
       where user_id = auth.uid() and attempted_at > now() - interval '1 hour') >= 10 then
    raise exception 'too_many_attempts';
  end if;
  select * into inv from public.couple_invites
   where code = upper(trim(p_code)) and used_at is null and expires_at > now();
  if not found then
    insert into public.invite_attempts (user_id) values (auth.uid());
    return null;
  end if;
  if inv.couple_id = public.my_couple_id() then raise exception 'own_invite'; end if;
  select c.partner_one_name into owner_name from public.couples c where c.id = inv.couple_id and c.partner_two_id is null;
  if not found then raise exception 'couple_full'; end if;
  return owner_name;
end $$;
revoke execute on function public.preview_invite(text) from public, anon;
grant execute on function public.preview_invite(text) to authenticated;

drop function public.accept_invite(text);
create function public.accept_invite(p_code text, p_replace_solo boolean default false)
returns uuid language plpgsql security definer set search_path = public as $$
declare inv public.couple_invites; mine public.couples;
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  select * into mine from public.couples
   where auth.uid() in (partner_one_id, partner_two_id) limit 1;
  if found and (not p_replace_solo or mine.partner_one_id <> auth.uid() or mine.partner_two_id is not null) then
    raise exception 'already_in_couple';
  end if;
  if (select count(*) from public.invite_attempts
       where user_id = auth.uid() and attempted_at > now() - interval '1 hour') >= 10 then
    raise exception 'too_many_attempts';
  end if;
  select * into inv from public.couple_invites
   where code = upper(trim(p_code)) and used_at is null and expires_at > now()
   for update;
  if not found then
    insert into public.invite_attempts (user_id) values (auth.uid());
    return null;                      -- nothing deleted when the code is wrong
  end if;
  if mine.id is not null and inv.couple_id = mine.id then raise exception 'own_invite'; end if;
  if not exists (select 1 from public.couples where id = inv.couple_id and partner_two_id is null) then
    raise exception 'couple_full';
  end if;
  -- Leave the solo space (its games, favorites and journal go with it; photos are removed
  -- by the app through the Storage API before this call).
  if mine.id is not null then delete from public.couples where id = mine.id; end if;
  update public.couples set partner_two_id = auth.uid()
   where id = inv.couple_id and partner_two_id is null;
  if not found then raise exception 'couple_full'; end if;
  update public.couple_invites set used_at = now(), used_by = auth.uid() where id = inv.id;
  delete from public.invite_attempts where user_id = auth.uid();
  return inv.couple_id;
end $$;
revoke execute on function public.accept_invite(text, boolean) from public, anon;
grant execute on function public.accept_invite(text, boolean) to authenticated;
