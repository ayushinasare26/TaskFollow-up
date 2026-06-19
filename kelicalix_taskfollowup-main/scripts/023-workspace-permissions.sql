-- Workspace permissions schema
-- Fine-grained access control for workspaces

BEGIN;

-- Workspace members table for per-workspace permissions
CREATE TABLE IF NOT EXISTS public.workspace_members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role text NOT NULL DEFAULT 'member' CHECK (role IN ('admin', 'editor', 'viewer', 'member')),
  can_create_tasks boolean DEFAULT true,
  can_edit_tasks boolean DEFAULT true,
  can_delete_tasks boolean DEFAULT false,
  can_assign_tasks boolean DEFAULT true,
  can_manage_members boolean DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(workspace_id, user_id)
);

-- Enable RLS
ALTER TABLE public.workspace_members ENABLE ROW LEVEL SECURITY;

-- Drop existing policies if they exist (to recreate cleanly)
DROP POLICY IF EXISTS "workspace_members_select" ON public.workspace_members;
DROP POLICY IF EXISTS "workspace_members_insert" ON public.workspace_members;
DROP POLICY IF EXISTS "workspace_members_update" ON public.workspace_members;
DROP POLICY IF EXISTS "workspace_members_delete" ON public.workspace_members;

-- RLS Policy: Select - Can view if you're a member of the workspace's org
CREATE POLICY "workspace_members_select" ON public.workspace_members
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.workspaces w
      JOIN public.org_members om ON om.org_id = w.org_id
      WHERE w.id = workspace_members.workspace_id AND om.user_id = auth.uid()
    )
  );

-- RLS Policy: Insert - Can add members if you're org owner/admin or workspace admin
CREATE POLICY "workspace_members_insert" ON public.workspace_members
  FOR INSERT WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.workspaces w
      JOIN public.org_members om ON om.org_id = w.org_id
      WHERE w.id = workspace_members.workspace_id 
        AND om.user_id = auth.uid()
        AND om.role IN ('owner', 'admin')
    )
    OR
    EXISTS (
      SELECT 1 FROM public.workspace_members wm 
      WHERE wm.workspace_id = workspace_members.workspace_id 
        AND wm.user_id = auth.uid() 
        AND wm.role = 'admin'
    )
  );

-- RLS Policy: Update - Can update if you're org owner/admin or workspace admin
CREATE POLICY "workspace_members_update" ON public.workspace_members
  FOR UPDATE USING (
    EXISTS (
      SELECT 1 FROM public.workspaces w
      JOIN public.org_members om ON om.org_id = w.org_id
      WHERE w.id = workspace_members.workspace_id 
        AND om.user_id = auth.uid()
        AND om.role IN ('owner', 'admin')
    )
    OR
    EXISTS (
      SELECT 1 FROM public.workspace_members wm 
      WHERE wm.workspace_id = workspace_members.workspace_id 
        AND wm.user_id = auth.uid() 
        AND wm.role = 'admin'
    )
  );

-- RLS Policy: Delete - Can delete if you're org owner/admin or workspace admin
CREATE POLICY "workspace_members_delete" ON public.workspace_members
  FOR DELETE USING (
    EXISTS (
      SELECT 1 FROM public.workspaces w
      JOIN public.org_members om ON om.org_id = w.org_id
      WHERE w.id = workspace_members.workspace_id 
        AND om.user_id = auth.uid()
        AND om.role IN ('owner', 'admin')
    )
    OR
    EXISTS (
      SELECT 1 FROM public.workspace_members wm 
      WHERE wm.workspace_id = workspace_members.workspace_id 
        AND wm.user_id = auth.uid() 
        AND wm.role = 'admin'
    )
  );

-- Task assignment notifications table
CREATE TABLE IF NOT EXISTS public.task_notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  task_id uuid NOT NULL REFERENCES public.tasks(id) ON DELETE CASCADE,
  type text NOT NULL CHECK (type IN ('assigned', 'due_reminder', 'overdue', 'comment', 'status_change')),
  title text NOT NULL,
  message text,
  read boolean DEFAULT false,
  email_sent boolean DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.task_notifications ENABLE ROW LEVEL SECURITY;

-- Users can only see their own notifications
DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='task_notifications' AND policyname='task_notifications_select_own'
  ) THEN
    CREATE POLICY "task_notifications_select_own" ON public.task_notifications
      FOR SELECT USING (user_id = auth.uid());
  END IF;
END $$;

-- System can insert notifications (via service role)
DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='task_notifications' AND policyname='task_notifications_insert'
  ) THEN
    CREATE POLICY "task_notifications_insert" ON public.task_notifications
      FOR INSERT WITH CHECK (true);
  END IF;
END $$;

-- Users can update (mark as read) their own notifications
DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='task_notifications' AND policyname='task_notifications_update_own'
  ) THEN
    CREATE POLICY "task_notifications_update_own" ON public.task_notifications
      FOR UPDATE USING (user_id = auth.uid());
  END IF;
END $$;

-- Users can delete their own notifications
DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='task_notifications' AND policyname='task_notifications_delete_own'
  ) THEN
    CREATE POLICY "task_notifications_delete_own" ON public.task_notifications
      FOR DELETE USING (user_id = auth.uid());
  END IF;
END $$;

-- Index for faster notification queries
CREATE INDEX IF NOT EXISTS idx_task_notifications_user_unread 
  ON public.task_notifications(user_id, read) 
  WHERE read = false;

CREATE INDEX IF NOT EXISTS idx_task_notifications_created 
  ON public.task_notifications(created_at DESC);

COMMIT;
