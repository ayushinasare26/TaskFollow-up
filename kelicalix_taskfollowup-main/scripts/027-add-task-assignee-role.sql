-- Add role column to task_assignees table
-- This allows tracking incharge, sub-incharge, and member roles per task

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
    WHERE table_schema = 'public' AND table_name = 'task_assignees' AND column_name = 'role') 
  THEN
    ALTER TABLE public.task_assignees ADD COLUMN role TEXT DEFAULT 'member';
  END IF;
END $$;

-- Add check constraint for valid roles
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'task_assignees_role_check') THEN
    ALTER TABLE public.task_assignees ADD CONSTRAINT task_assignees_role_check 
      CHECK (role IN ('incharge', 'sub-incharge', 'member'));
  END IF;
EXCEPTION WHEN OTHERS THEN
  -- Constraint might already exist or have different name
  NULL;
END $$;

SELECT 'task_assignees role column added successfully!' as status;
