-- Organizations schema (multi-tenant foundation)
-- Creates: orgs, org_members, org_domains, org_settings, org_limits, org_usage
-- Adds RLS using membership-based checks (no JWT org_id claim required for MVP)

begin;

create table if not exists public.orgs (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  status text not null default 'active',
  created_at timestamptz not null default now()
);

create table if not exists public.org_members (
  org_id uuid not null references public.orgs(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('owner','admin','manager','member')),
  status text not null default 'active',
  created_at timestamptz not null default now(),
  primary key (org_id, user_id)
);

create table if not exists public.org_domains (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.orgs(id) on delete cascade,
  domain text not null,
  verified_at timestamptz,
  method text,
  unique (org_id, domain)
);

create table if not exists public.org_settings (
  org_id uuid primary key references public.orgs(id) on delete cascade,
  teachers_can_create_workspaces boolean not null default false,
  open_enrollment boolean not null default false,
  updated_at timestamptz not null default now()
);

create table if not exists public.org_limits (
  org_id uuid primary key references public.orgs(id) on delete cascade,
  max_seats int not null default 10,
  max_storage_bytes bigint not null default 10737418240, -- 10GB
  attachments_enabled boolean not null default true,
  max_workspaces int not null default 10,
  updated_at timestamptz not null default now()
);

create table if not exists public.org_usage (
  org_id uuid primary key references public.orgs(id) on delete cascade,
  seats_used int not null default 1,
  storage_used_bytes bigint not null default 0,
  attachments_count int not null default 0,
  updated_at timestamptz not null default now()
);

-- RLS helpers: membership and role checks
create or replace view public.v_org_membership as
select m.org_id, m.user_id, m.role from public.org_members m;

-- Enable RLS
alter table public.orgs enable row level security;
alter table public.org_members enable row level security;
alter table public.org_domains enable row level security;
alter table public.org_settings enable row level security;
alter table public.org_limits enable row level security;
alter table public.org_usage enable row level security;

-- orgs policies
do $$ begin
  if not exists (select 1 from pg_policies where schemaname='public' and tablename='orgs' and policyname='orgs_select_members') then
    create policy "orgs_select_members" on public.orgs
      for select using (exists (
        select 1 from public.v_org_membership vm where vm.org_id = orgs.id and vm.user_id = auth.uid()
      ));
  end if;
end $$;

-- Allow authenticated users to create an org (they will add themselves as admin via API)
do $$ begin
  if not exists (select 1 from pg_policies where schemaname='public' and tablename='orgs' and policyname='orgs_insert_auth') then
    create policy "orgs_insert_auth" on public.orgs
      for insert with check (auth.role() = 'authenticated');
  end if;
end $$;

-- Update/delete only by owner/admin members
do $$ begin
  if not exists (select 1 from pg_policies where schemaname='public' and tablename='orgs' and policyname='orgs_update_admin') then
    create policy "orgs_update_admin" on public.orgs
      for update using (exists (
        select 1 from public.v_org_membership vm where vm.org_id = orgs.id and vm.user_id = auth.uid() and vm.role in ('owner','admin')
      ))
      with check (exists (
        select 1 from public.v_org_membership vm where vm.org_id = orgs.id and vm.user_id = auth.uid() and vm.role in ('owner','admin')
      ));
  end if;
end $$;

-- org_members policies
do $$ begin
  if not exists (select 1 from pg_policies where schemaname='public' and tablename='org_members' and policyname='org_members_select_same_org') then
    create policy "org_members_select_same_org" on public.org_members
      for select using (exists (
        select 1 from public.v_org_membership vm where vm.org_id = org_members.org_id and vm.user_id = auth.uid()
      ));
  end if;
end $$;

do $$ begin
  if not exists (select 1 from pg_policies where schemaname='public' and tablename='org_members' and policyname='org_members_insert_self_or_admin') then
    create policy "org_members_insert_self_or_admin" on public.org_members
      for insert with check (
        (user_id = auth.uid())
        or exists (select 1 from public.v_org_membership vm where vm.org_id = org_members.org_id and vm.user_id = auth.uid() and vm.role in ('owner','admin'))
      );
  end if;
end $$;

do $$ begin
  if not exists (select 1 from pg_policies where schemaname='public' and tablename='org_members' and policyname='org_members_update_admin') then
    create policy "org_members_update_admin" on public.org_members
      for update using (exists (
        select 1 from public.v_org_membership vm where vm.org_id = org_members.org_id and vm.user_id = auth.uid() and vm.role in ('owner','admin')
      ))
      with check (exists (
        select 1 from public.v_org_membership vm where vm.org_id = org_members.org_id and vm.user_id = auth.uid() and vm.role in ('owner','admin')
      ));
  end if;
end $$;

-- org_domains policies
do $$ begin
  if not exists (select 1 from pg_policies where schemaname='public' and tablename='org_domains' and policyname='org_domains_same_org') then
    create policy "org_domains_same_org" on public.org_domains
      using (exists (select 1 from public.v_org_membership vm where vm.org_id = org_domains.org_id and vm.user_id = auth.uid()))
      with check (exists (select 1 from public.v_org_membership vm where vm.org_id = org_domains.org_id and vm.user_id = auth.uid() and vm.role in ('owner','admin')));
  end if;
end $$;

-- org_settings policies
do $$ begin
  if not exists (select 1 from pg_policies where schemaname='public' and tablename='org_settings' and policyname='org_settings_same_org') then
    create policy "org_settings_same_org" on public.org_settings
      using (exists (select 1 from public.v_org_membership vm where vm.org_id = org_settings.org_id and vm.user_id = auth.uid()))
      with check (exists (select 1 from public.v_org_membership vm where vm.org_id = org_settings.org_id and vm.user_id = auth.uid() and vm.role in ('owner','admin')));
  end if;
end $$;

-- org_limits and org_usage read for members; updates by admin only (limits usually via webhook)
do $$ begin
  if not exists (select 1 from pg_policies where schemaname='public' and tablename='org_limits' and policyname='org_limits_same_org') then
    create policy "org_limits_same_org" on public.org_limits
      using (exists (select 1 from public.v_org_membership vm where vm.org_id = org_limits.org_id and vm.user_id = auth.uid()))
      with check (exists (select 1 from public.v_org_membership vm where vm.org_id = org_limits.org_id and vm.user_id = auth.uid() and vm.role in ('owner','admin')));
  end if;
end $$;

do $$ begin
  if not exists (select 1 from pg_policies where schemaname='public' and tablename='org_usage' and policyname='org_usage_same_org') then
    create policy "org_usage_same_org" on public.org_usage
      using (exists (select 1 from public.v_org_membership vm where vm.org_id = org_usage.org_id and vm.user_id = auth.uid()))
      with check (exists (select 1 from public.v_org_membership vm where vm.org_id = org_usage.org_id and vm.user_id = auth.uid() and vm.role in ('owner','admin')));
  end if;
end $$;

commit;
