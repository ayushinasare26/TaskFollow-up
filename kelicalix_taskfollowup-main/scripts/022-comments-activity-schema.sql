-- Schema for Comments and Activity Feed
-- Run this in Supabase SQL Editor

BEGIN;

-- Task Comments Table
CREATE TABLE IF NOT EXISTS public.task_comments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  task_id UUID NOT NULL REFERENCES public.tasks(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  content TEXT NOT NULL,
  parent_id UUID REFERENCES public.task_comments(id) ON DELETE CASCADE, -- For threaded replies
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Activity Log Table (for activity feed)
CREATE TABLE IF NOT EXISTS public.activity_log (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id UUID NOT NULL REFERENCES public.orgs(id) ON DELETE CASCADE,
  workspace_id UUID REFERENCES public.workspaces(id) ON DELETE CASCADE,
  task_id UUID REFERENCES public.tasks(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  action TEXT NOT NULL, -- 'task_created', 'task_updated', 'task_completed', 'comment_added', 'member_joined', etc.
  entity_type TEXT NOT NULL, -- 'task', 'workspace', 'member', 'comment'
  entity_id UUID,
  metadata JSONB DEFAULT '{}', -- Additional context (old_value, new_value, etc.)
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_task_comments_task_id ON public.task_comments(task_id);
CREATE INDEX IF NOT EXISTS idx_task_comments_user_id ON public.task_comments(user_id);
CREATE INDEX IF NOT EXISTS idx_activity_log_org_id ON public.activity_log(org_id);
CREATE INDEX IF NOT EXISTS idx_activity_log_workspace_id ON public.activity_log(workspace_id);
CREATE INDEX IF NOT EXISTS idx_activity_log_task_id ON public.activity_log(task_id);
CREATE INDEX IF NOT EXISTS idx_activity_log_user_id ON public.activity_log(user_id);
CREATE INDEX IF NOT EXISTS idx_activity_log_created_at ON public.activity_log(created_at DESC);

-- Enable RLS
ALTER TABLE public.task_comments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.activity_log ENABLE ROW LEVEL SECURITY;

-- RLS Policies for task_comments
DROP POLICY IF EXISTS "Users can view comments in their org" ON public.task_comments;
CREATE POLICY "Users can view comments in their org" ON public.task_comments
  FOR SELECT TO authenticated
  USING (
    task_id IN (
      SELECT t.id FROM tasks t
      JOIN workspaces w ON t.workspace_id = w.id
      WHERE w.org_id IN (SELECT get_user_org_ids(auth.uid()))
    )
  );

DROP POLICY IF EXISTS "Users can create comments" ON public.task_comments;
CREATE POLICY "Users can create comments" ON public.task_comments
  FOR INSERT TO authenticated
  WITH CHECK (
    user_id = auth.uid() AND
    task_id IN (
      SELECT t.id FROM tasks t
      JOIN workspaces w ON t.workspace_id = w.id
      WHERE w.org_id IN (SELECT get_user_org_ids(auth.uid()))
    )
  );

DROP POLICY IF EXISTS "Users can update own comments" ON public.task_comments;
CREATE POLICY "Users can update own comments" ON public.task_comments
  FOR UPDATE TO authenticated
  USING (user_id = auth.uid());

DROP POLICY IF EXISTS "Users can delete own comments" ON public.task_comments;
CREATE POLICY "Users can delete own comments" ON public.task_comments
  FOR DELETE TO authenticated
  USING (user_id = auth.uid());

-- RLS Policies for activity_log
DROP POLICY IF EXISTS "Users can view activity in their org" ON public.activity_log;
CREATE POLICY "Users can view activity in their org" ON public.activity_log
  FOR SELECT TO authenticated
  USING (org_id IN (SELECT get_user_org_ids(auth.uid())));

DROP POLICY IF EXISTS "Users can create activity" ON public.activity_log;
CREATE POLICY "Users can create activity" ON public.activity_log
  FOR INSERT TO authenticated
  WITH CHECK (org_id IN (SELECT get_user_org_ids(auth.uid())));

-- Notification preferences table (for due date reminders)
CREATE TABLE IF NOT EXISTS public.notification_preferences (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE UNIQUE,
  email_task_assigned BOOLEAN DEFAULT TRUE,
  email_task_due_soon BOOLEAN DEFAULT TRUE,
  email_task_overdue BOOLEAN DEFAULT TRUE,
  email_comment_reply BOOLEAN DEFAULT TRUE,
  email_weekly_digest BOOLEAN DEFAULT FALSE,
  push_enabled BOOLEAN DEFAULT TRUE,
  due_reminder_hours INTEGER DEFAULT 24, -- Hours before due date to send reminder
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.notification_preferences ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view own preferences" ON public.notification_preferences;
CREATE POLICY "Users can view own preferences" ON public.notification_preferences
  FOR SELECT TO authenticated
  USING (user_id = auth.uid());

DROP POLICY IF EXISTS "Users can update own preferences" ON public.notification_preferences;
CREATE POLICY "Users can update own preferences" ON public.notification_preferences
  FOR ALL TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

COMMIT;

SELECT 'Comments, Activity, and Notification Preferences schema created!' as status;
