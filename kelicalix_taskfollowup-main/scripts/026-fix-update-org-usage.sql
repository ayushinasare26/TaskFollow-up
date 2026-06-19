-- Fix missing update_org_usage function
-- This function is called by triggers when workspaces/members change

-- First, ensure org_usage table exists with required columns
CREATE TABLE IF NOT EXISTS org_usage (
  org_id UUID PRIMARY KEY REFERENCES orgs(id) ON DELETE CASCADE,
  member_count INT DEFAULT 0,
  workspace_count INT DEFAULT 0,
  task_count INT DEFAULT 0,
  storage_used_mb DECIMAL DEFAULT 0,
  seats_used INT DEFAULT 0,
  storage_used_bytes BIGINT DEFAULT 0,
  attachments_count INT DEFAULT 0,
  updated_at TIMESTAMPTZ DEFAULT now(),
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Add missing columns if they don't exist
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
    WHERE table_schema = 'public' AND table_name = 'org_usage' AND column_name = 'member_count') 
  THEN
    ALTER TABLE org_usage ADD COLUMN member_count INT DEFAULT 0;
  END IF;
  
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
    WHERE table_schema = 'public' AND table_name = 'org_usage' AND column_name = 'workspace_count') 
  THEN
    ALTER TABLE org_usage ADD COLUMN workspace_count INT DEFAULT 0;
  END IF;
  
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
    WHERE table_schema = 'public' AND table_name = 'org_usage' AND column_name = 'task_count') 
  THEN
    ALTER TABLE org_usage ADD COLUMN task_count INT DEFAULT 0;
  END IF;
END $$;

-- Create or replace the update_org_usage function
CREATE OR REPLACE FUNCTION update_org_usage(p_org_id UUID)
RETURNS VOID AS $$
BEGIN
  -- Skip if org_id is null
  IF p_org_id IS NULL THEN
    RETURN;
  END IF;

  INSERT INTO org_usage (org_id, member_count, workspace_count, task_count, updated_at)
  SELECT 
    p_org_id,
    (SELECT COUNT(*) FROM org_members WHERE org_id = p_org_id),
    (SELECT COUNT(*) FROM workspaces WHERE org_id = p_org_id),
    (SELECT COUNT(*) FROM tasks t JOIN workspaces w ON t.workspace_id = w.id WHERE w.org_id = p_org_id),
    now()
  ON CONFLICT (org_id) DO UPDATE SET
    member_count = EXCLUDED.member_count,
    workspace_count = EXCLUDED.workspace_count,
    task_count = EXCLUDED.task_count,
    updated_at = now();
EXCEPTION WHEN OTHERS THEN
  -- Log error but don't fail the transaction
  RAISE WARNING 'update_org_usage failed for org %: %', p_org_id, SQLERRM;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Grant execute permission
GRANT EXECUTE ON FUNCTION update_org_usage TO authenticated;
GRANT EXECUTE ON FUNCTION update_org_usage TO service_role;

-- Create trigger function for workspace count updates
CREATE OR REPLACE FUNCTION trigger_update_workspace_count()
RETURNS TRIGGER AS $$
BEGIN
  IF TG_OP = 'INSERT' AND NEW.org_id IS NOT NULL THEN
    PERFORM update_org_usage(NEW.org_id);
  ELSIF TG_OP = 'DELETE' AND OLD.org_id IS NOT NULL THEN
    PERFORM update_org_usage(OLD.org_id);
  END IF;
  RETURN NULL;
EXCEPTION WHEN OTHERS THEN
  -- Don't fail the insert/delete if usage update fails
  RAISE WARNING 'trigger_update_workspace_count failed: %', SQLERRM;
  RETURN NULL;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Drop and recreate the trigger
DROP TRIGGER IF EXISTS update_workspace_count_trigger ON workspaces;
CREATE TRIGGER update_workspace_count_trigger
AFTER INSERT OR DELETE ON workspaces
FOR EACH ROW EXECUTE FUNCTION trigger_update_workspace_count();

-- Create trigger function for member count updates
CREATE OR REPLACE FUNCTION trigger_update_member_count()
RETURNS TRIGGER AS $$
BEGIN
  IF TG_OP = 'INSERT' AND NEW.org_id IS NOT NULL THEN
    PERFORM update_org_usage(NEW.org_id);
  ELSIF TG_OP = 'DELETE' AND OLD.org_id IS NOT NULL THEN
    PERFORM update_org_usage(OLD.org_id);
  END IF;
  RETURN NULL;
EXCEPTION WHEN OTHERS THEN
  RAISE WARNING 'trigger_update_member_count failed: %', SQLERRM;
  RETURN NULL;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Drop and recreate the trigger
DROP TRIGGER IF EXISTS update_member_count_trigger ON org_members;
CREATE TRIGGER update_member_count_trigger
AFTER INSERT OR DELETE ON org_members
FOR EACH ROW EXECUTE FUNCTION trigger_update_member_count();

SELECT 'update_org_usage function and triggers created successfully!' as status;
