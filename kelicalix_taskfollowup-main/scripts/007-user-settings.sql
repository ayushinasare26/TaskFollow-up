-- Create per-user settings table for notification preferences
-- Ensures strict isolation with RLS so users only access their own row

begin;

create table if not exists public.user_settings (
  user_id uuid primary key references auth.users(id) on delete cascade,
  task_assignments boolean not null default true,
  task_updates boolean not null default true,
  task_comments boolean not null default true,
  due_reminders boolean not null default true,
  meeting_reminders boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create or replace function public.set_user_settings_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

create trigger trg_user_settings_updated_at
before update on public.user_settings
for each row execute function public.set_user_settings_updated_at();

-- Enable RLS and restrict by owner
alter table public.user_settings enable row level security;

do $$ begin
  if not exists (
    select 1 from pg_policies where schemaname = 'public' and tablename = 'user_settings' and policyname = 'Users can manage own settings'
  ) then
    create policy "Users can manage own settings" on public.user_settings
      for all using (user_id = auth.uid()) with check (user_id = auth.uid());
  end if;
end $$;

-- Optional helper to ensure a row exists per user on first access (can also be upserted client-side)
-- Not strictly necessary for this migration.

commit;
