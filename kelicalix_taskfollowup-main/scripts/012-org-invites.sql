-- Organization invitations (allowlist enforced in API)
-- Creates org_invitations with RLS so only same-org members can view/manage

begin;

create table if not exists public.org_invitations (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.orgs(id) on delete cascade,
  email text not null,
  role text not null check (role in ('manager','member')),
  invited_by uuid not null references auth.users(id) on delete set null,
  token text not null,
  status text not null default 'pending',
  expires_at timestamptz not null default (now() + interval '7 days'),
  created_at timestamptz not null default now(),
  unique (org_id, email, status)
);

alter table public.org_invitations enable row level security;

-- View within same org
do $$ begin
  if not exists (
    select 1 from pg_policies where schemaname='public' and tablename='org_invitations' and policyname='org_invites_select_same_org'
  ) then
    create policy "org_invites_select_same_org" on public.org_invitations
      for select using (exists (
        select 1 from public.org_members m where m.org_id = org_invitations.org_id and m.user_id = auth.uid()
      ));
  end if;
end $$;

-- Insert by org admins (owner/admin) only
do $$ begin
  if not exists (
    select 1 from pg_policies where schemaname='public' and tablename='org_invitations' and policyname='org_invites_insert_admin'
  ) then
    create policy "org_invites_insert_admin" on public.org_invitations
      for insert with check (exists (
        select 1 from public.org_members m where m.org_id = org_invitations.org_id and m.user_id = auth.uid() and m.role in ('owner','admin')
      ));
  end if;
end $$;

-- Update (accept/cancel) by org admins; accepting via anon endpoint should be handled by RPC or service role (not in RLS scope)
do $$ begin
  if not exists (
    select 1 from pg_policies where schemaname='public' and tablename='org_invitations' and policyname='org_invites_update_admin'
  ) then
    create policy "org_invites_update_admin" on public.org_invitations
      for update using (exists (
        select 1 from public.org_members m where m.org_id = org_invitations.org_id and m.user_id = auth.uid() and m.role in ('owner','admin')
      ))
      with check (exists (
        select 1 from public.org_members m where m.org_id = org_invitations.org_id and m.user_id = auth.uid() and m.role in ('owner','admin')
      ));
  end if;
end $$;

commit;
