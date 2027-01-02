-- Supabase > SQL Editor içinde BİR KEZ çalıştırın (kurulum.sql ve konum.sql'den sonra).
create or replace function delete_my_account() returns void language plpgsql security definer set search_path = public, auth as $$
declare mail text := lower(auth.jwt()->>'email');
begin
  if auth.uid() is null then raise exception 'giris gerekli'; end if;
  delete from nudges where couple_key in (select couple_key from couple_requests where status = 'accepted' and mail in (from_email, to_email));
  delete from couple_locations where couple_key in (select couple_key from couple_requests where status = 'accepted' and mail in (from_email, to_email));
  delete from couple_requests where mail in (from_email, to_email);
  delete from auth.users where id = auth.uid();
end $$;
revoke all on function delete_my_account() from public, anon;
grant execute on function delete_my_account() to authenticated;
