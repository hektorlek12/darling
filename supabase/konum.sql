-- Supabase > SQL Editor içinde BİR KEZ çalıştırın.
create table if not exists couple_locations (
  couple_key text not null, sender text not null,
  lat double precision not null, lng double precision not null,
  at timestamptz not null default now(),
  primary key (couple_key, sender)
);
alter table couple_locations enable row level security;
grant select, insert, update, delete on couple_locations to anon, authenticated;
drop policy if exists couple_loc on couple_locations;
create policy couple_loc on couple_locations for all
  using (length(couple_key) >= 32 and couple_key = current_setting('request.headers', true)::json->>'x-couple-key')
  with check (length(couple_key) >= 32 and couple_key = current_setting('request.headers', true)::json->>'x-couple-key');
