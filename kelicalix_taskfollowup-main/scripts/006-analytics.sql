-- Add completed_at column to tasks for time-based analytics
DO $$ BEGIN
  ALTER TABLE public.tasks ADD COLUMN IF NOT EXISTS completed_at timestamp with time zone;
EXCEPTION WHEN duplicate_column THEN
  -- ignore
END $$;

-- Backfill completed_at for tasks currently marked as completed
-- Strategy: use updated_at if present; else use due_date if before now; else use created_at
DO $$
DECLARE
  has_updated boolean;
BEGIN
  -- check if updated_at exists
  SELECT EXISTS (
    SELECT 1 
    FROM information_schema.columns 
    WHERE table_schema='public' AND table_name='tasks' AND column_name='updated_at'
  ) INTO has_updated;

  IF has_updated THEN
    UPDATE public.tasks t
    SET completed_at = COALESCE(t.completed_at, t.updated_at, CASE WHEN t.due_date <= now() THEN t.due_date ELSE t.created_at END)
    WHERE t.status = 'completed' AND t.completed_at IS NULL;
  ELSE
    UPDATE public.tasks t
    SET completed_at = COALESCE(t.completed_at, CASE WHEN t.due_date <= now() THEN t.due_date ELSE t.created_at END)
    WHERE t.status = 'completed' AND t.completed_at IS NULL;
  END IF;
END $$;

-- Useful indexes for analytics queries
CREATE INDEX IF NOT EXISTS idx_tasks_workspace_id ON public.tasks (workspace_id);
CREATE INDEX IF NOT EXISTS idx_tasks_created_at ON public.tasks (created_at);
CREATE INDEX IF NOT EXISTS idx_tasks_due_date ON public.tasks (due_date);
CREATE INDEX IF NOT EXISTS idx_tasks_status ON public.tasks (status);
CREATE INDEX IF NOT EXISTS idx_tasks_completed_at ON public.tasks (completed_at);
CREATE INDEX IF NOT EXISTS idx_task_assignees_task_id ON public.task_assignees (task_id);
CREATE INDEX IF NOT EXISTS idx_task_assignees_user_id ON public.task_assignees (user_id);
