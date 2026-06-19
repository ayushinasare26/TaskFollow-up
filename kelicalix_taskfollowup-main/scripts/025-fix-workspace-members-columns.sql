-- Fix workspace_members table - add missing permission columns
-- Run this in Supabase SQL Editor

BEGIN;

-- Add missing columns if they don't exist
DO $$ 
BEGIN
  -- Add can_create_tasks if missing
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
    WHERE table_schema = 'public' AND table_name = 'workspace_members' AND column_name = 'can_create_tasks') 
  THEN
    ALTER TABLE public.workspace_members ADD COLUMN can_create_tasks boolean DEFAULT true;
  END IF;

  -- Add can_edit_tasks if missing
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
    WHERE table_schema = 'public' AND table_name = 'workspace_members' AND column_name = 'can_edit_tasks') 
  THEN
    ALTER TABLE public.workspace_members ADD COLUMN can_edit_tasks boolean DEFAULT true;
  END IF;

  -- Add can_delete_tasks if missing
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
    WHERE table_schema = 'public' AND table_name = 'workspace_members' AND column_name = 'can_delete_tasks') 
  THEN
    ALTER TABLE public.workspace_members ADD COLUMN can_delete_tasks boolean DEFAULT false;
  END IF;

  -- Add can_assign_tasks if missing
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
    WHERE table_schema = 'public' AND table_name = 'workspace_members' AND column_name = 'can_assign_tasks') 
  THEN
    ALTER TABLE public.workspace_members ADD COLUMN can_assign_tasks boolean DEFAULT true;
  END IF;

  -- Add can_manage_members if missing
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
    WHERE table_schema = 'public' AND table_name = 'workspace_members' AND column_name = 'can_manage_members') 
  THEN
    ALTER TABLE public.workspace_members ADD COLUMN can_manage_members boolean DEFAULT false;
  END IF;

  -- Add updated_at if missing
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
    WHERE table_schema = 'public' AND table_name = 'workspace_members' AND column_name = 'updated_at') 
  THEN
    ALTER TABLE public.workspace_members ADD COLUMN updated_at timestamptz DEFAULT now();
  END IF;

  -- Add created_at if missing
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
    WHERE table_schema = 'public' AND table_name = 'workspace_members' AND column_name = 'created_at') 
  THEN
    ALTER TABLE public.workspace_members ADD COLUMN created_at timestamptz DEFAULT now();
  END IF;
END $$;

-- Verify columns exist
SELECT column_name, data_type, column_default 
FROM information_schema.columns 
WHERE table_schema = 'public' AND table_name = 'workspace_members'
ORDER BY ordinal_position;

COMMIT;
