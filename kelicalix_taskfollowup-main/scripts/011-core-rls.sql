-- Backfill org_id and add RLS on core tables (workspaces, tasks, workspace_members)
-- Uses membership-based checks via org_members (consistent with 009)

begin;

-- 1) Backfill org_id on workspaces using creator's first org membership
update public.workspaces w
set org_id = om.org_id
from (
  select distinct on (user_id) user_id, org_id
  from public.org_members
  order by user_id, created_at asc
) om
where w.org_id is null
  and w.created_by = om.user_id;

-- 2) Backfill org_id on tasks from workspace.org_id, else from creator's org
update public.tasks t
set org_id = w.org_id
from public.workspaces w
where t.org_id is null and t.workspace_id = w.id and w.org_id is not null;

update public.tasks t
set org_id = om.org_id
from (
  select distinct on (user_id) user_id, org_id
  from public.org_members
  order by user_id, created_at asc
) om
where t.org_id is null
  and t.created_by = om.user_id;

-- 3) Enable RLS on core tables (if not already)
alter table if exists public.workspaces enable row level security;
alter table if exists public.tasks enable row level security;
alter table if exists public.workspace_members enable row level security;

-- 4) Policies for workspaces: members of same org can select; updates/inserts by org admins, workspace admins where relevant
-- Select: any org member can see org's workspaces if they are a workspace member or org admin/owner
-- For MVP we allow org members to select all org workspaces; refine later if needed
DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='workspaces' AND policyname='workspaces_select_same_org'
  ) THEN
    CREATE POLICY "workspaces_select_same_org" ON public.workspaces
      FOR SELECT
      USING (EXISTS (
        SELECT 1 FROM public.org_members m WHERE m.org_id = workspaces.org_id AND m.user_id = auth.uid()
      ));
  END IF;
END $$;

-- Insert/update/delete by org owner/admin; workspace admins can update (optional later)
DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='workspaces' AND policyname='workspaces_insert_admin'
  ) THEN
    CREATE POLICY "workspaces_insert_admin" ON public.workspaces
      FOR INSERT
      WITH CHECK (EXISTS (
        SELECT 1 FROM public.org_members m WHERE m.org_id = workspaces.org_id AND m.user_id = auth.uid() AND m.role IN ('owner','admin')
      ));
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='workspaces' AND policyname='workspaces_update_admin'
  ) THEN
    CREATE POLICY "workspaces_update_admin" ON public.workspaces
      FOR UPDATE
      USING (EXISTS (
        SELECT 1 FROM public.org_members m WHERE m.org_id = workspaces.org_id AND m.user_id = auth.uid() AND m.role IN ('owner','admin')
      ))
      WITH CHECK (EXISTS (
        SELECT 1 FROM public.org_members m WHERE m.org_id = workspaces.org_id AND m.user_id = auth.uid() AND m.role IN ('owner','admin')
      ));
  END IF;
END $$;

-- 5) Policies for tasks: select within same org, write by members (tighten later as needed)
DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='tasks' AND policyname='tasks_select_same_org'
  ) THEN
    CREATE POLICY "tasks_select_same_org" ON public.tasks
      FOR SELECT
      USING (EXISTS (
        SELECT 1 FROM public.org_members m WHERE m.org_id = tasks.org_id AND m.user_id = auth.uid()
      ));
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='tasks' AND policyname='tasks_insert_member'
  ) THEN
    CREATE POLICY "tasks_insert_member" ON public.tasks
      FOR INSERT
      WITH CHECK (EXISTS (
        SELECT 1 FROM public.org_members m WHERE m.org_id = tasks.org_id AND m.user_id = auth.uid()
      ));
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='tasks' AND policyname='tasks_update_member'
  ) THEN
    CREATE POLICY "tasks_update_member" ON public.tasks
      FOR UPDATE
      USING (EXISTS (
        SELECT 1 FROM public.org_members m WHERE m.org_id = tasks.org_id AND m.user_id = auth.uid()
      ))
      WITH CHECK (EXISTS (
        SELECT 1 FROM public.org_members m WHERE m.org_id = tasks.org_id AND m.user_id = auth.uid()
      ));
  END IF;
END $$;

-- 6) Policies for workspace_members: same org; manage by org admins
DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='workspace_members' AND policyname='wm_select_same_org'
  ) THEN
    CREATE POLICY "wm_select_same_org" ON public.workspace_members
      FOR SELECT
      USING (EXISTS (
        SELECT 1 FROM public.workspaces w JOIN public.org_members m ON m.org_id = w.org_id
        WHERE w.id = workspace_members.workspace_id AND m.user_id = auth.uid()
      ));
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='workspace_members' AND policyname='wm_insert_admin'
  ) THEN
    CREATE POLICY "wm_insert_admin" ON public.workspace_members
      FOR INSERT
      WITH CHECK (EXISTS (
        SELECT 1 FROM public.workspaces w JOIN public.org_members m ON m.org_id = w.org_id AND m.user_id = auth.uid() AND m.role IN ('owner','admin')
        WHERE w.id = workspace_members.workspace_id
      ));
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='workspace_members' AND policyname='wm_update_admin'
  ) THEN
    CREATE POLICY "wm_update_admin" ON public.workspace_members
      FOR UPDATE
      USING (EXISTS (
        SELECT 1 FROM public.workspaces w JOIN public.org_members m ON m.org_id = w.org_id AND m.user_id = auth.uid() AND m.role IN ('owner','admin')
        WHERE w.id = workspace_members.workspace_id
      ))
      WITH CHECK (EXISTS (
        SELECT 1 FROM public.workspaces w JOIN public.org_members m ON m.org_id = w.org_id AND m.user_id = auth.uid() AND m.role IN ('owner','admin')
        WHERE w.id = workspace_members.workspace_id
      ));
  END IF;
END $$;

commit;
