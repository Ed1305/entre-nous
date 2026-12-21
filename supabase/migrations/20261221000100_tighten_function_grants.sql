-- Supabase security advisor: helper functions must not be callable by anonymous visitors.
revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.is_couple_member(uuid) from public, anon;
revoke execute on function public.my_couple_id() from public, anon;
grant execute on function public.is_couple_member(uuid) to authenticated;
grant execute on function public.my_couple_id() to authenticated;
revoke execute on function public.create_couple(text, text, text, date, text), public.create_invite(), public.accept_invite(text),
  public.advance_session(uuid, integer), public.go_to_position(uuid, integer), public.delete_couple_space(text), public.delete_my_account(text) from anon;
