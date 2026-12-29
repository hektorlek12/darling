-- Supabase > SQL Editor içinde BİR KEZ çalıştırın.
create table if not exists couple_requests (
  id uuid primary key default gen_random_uuid(),
  from_email text not null, to_email text not null, couple_key text not null,
  status text not null default 'pending' check (status in ('pending','accepted','rejected')),
  created_at timestamptz not null default now(),
  check (from_email <> to_email)
);
alter table couple_requests enable row level security;
revoke all on couple_requests from anon, authenticated;
grant select, insert, delete on couple_requests to authenticated;
grant update (status) on couple_requests to authenticated;
drop policy if exists cr_read on couple_requests;
drop policy if exists cr_add on couple_requests;
drop policy if exists cr_answer on couple_requests;
drop policy if exists cr_del on couple_requests;
create policy cr_read on couple_requests for select using (lower(auth.jwt()->>'email') in (from_email, to_email));
create policy cr_add on couple_requests for insert with check (from_email = lower(auth.jwt()->>'email') and status = 'pending');
create policy cr_answer on couple_requests for update using (to_email = lower(auth.jwt()->>'email')) with check (to_email = lower(auth.jwt()->>'email'));
create policy cr_del on couple_requests for delete using (lower(auth.jwt()->>'email') in (from_email, to_email));

-- Mesajlar yalnızca eşleşen çifte açık
alter table nudges enable row level security;
do $$ declare p record; begin
  for p in select policyname from pg_policies where schemaname='public' and tablename='nudges' loop
    execute format('drop policy %I on nudges', p.policyname);
  end loop;
end $$;
create policy couple_only on nudges for all
  using (length(couple_key) >= 32 and couple_key = current_setting('request.headers', true)::json->>'x-couple-key')
  with check (length(couple_key) >= 32 and couple_key = current_setting('request.headers', true)::json->>'x-couple-key');
