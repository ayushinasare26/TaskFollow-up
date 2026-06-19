-- Add org_id columns to core tables and simple auto-population
-- Safe: columns are nullable for now; backfill can be done gradually

begin;

-- workspaces
alter table if exists public.workspaces add column if not exists org_id uuid references public.orgs(id);

-- tasks
alter table if exists public.tasks add column if not exists org_id uuid references public.orgs(id);

-- user_profiles (optional linkage for convenience)
alter table if exists public.user_profiles add column if not exists org_id uuid;

-- Simple helper to set workspace.org_id from creator's first org membership
create or replace function public.set_workspace_org_id()
returns trigger as $$
begin
  if new.org_id is null then
    select org_id into new.org_id from public.org_members where user_id = new.created_by limit 1;
  end if;
  return new;
end;
$$ language plpgsql;

drop trigger if exists trg_workspaces_set_org on public.workspaces;
create trigger trg_workspaces_set_org
before insert on public.workspaces
for each row execute procedure public.set_workspace_org_id();

-- Helper to set task.org_id from workspace or creator membership
create or replace function public.set_task_org_id()
returns trigger as $$
begin
  if new.org_id is null then
    if new.workspace_id is not null then
      select org_id into new.org_id from public.workspaces where id = new.workspace_id;
    end if;
    if new.org_id is null then
      select org_id into new.org_id from public.org_members where user_id = new.created_by limit 1;
    end if;
  end if;
  return new;
end;
$$ language plpgsql;

drop trigger if exists trg_tasks_set_org on public.tasks;
create trigger trg_tasks_set_org
before insert on public.tasks
for each row execute procedure public.set_task_org_id();

commit;
