-- Darling - Supabase SQL Schema (Tekrar çalıştırılabilir / hata vermez)
alter table if exists profiles add column if not exists fcm_token text;

create table if not exists user_app_state (
  user_id uuid primary key references auth.users(id) on delete cascade,
  email text,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table user_app_state enable row level security;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where tablename = 'user_app_state' and policyname = 'user_app_state_own_rw'
  ) then
    create policy user_app_state_own_rw
      on user_app_state
      for all
      using (auth.uid() = user_id)
      with check (auth.uid() = user_id);
  end if;
end $$;
