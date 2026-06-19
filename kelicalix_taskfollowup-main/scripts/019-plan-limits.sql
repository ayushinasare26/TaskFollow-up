-- Plan Limits and Tier Management System
-- This script creates the infrastructure for managing subscription tiers and their limits

-- Create plan_tiers table to define available plans
CREATE TABLE IF NOT EXISTS plan_tiers (
  id TEXT PRIMARY KEY,  -- 'free', 'pro', 'enterprise', etc.
  name TEXT NOT NULL,
  description TEXT,
  price_monthly DECIMAL DEFAULT 0,
  price_yearly DECIMAL DEFAULT 0,
  is_active BOOLEAN DEFAULT true,
  display_order INT DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- Create plan_limits table to define limits for each plan
CREATE TABLE IF NOT EXISTS plan_limits (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  plan_id TEXT REFERENCES plan_tiers(id) ON DELETE CASCADE,
  limit_key TEXT NOT NULL,  -- 'max_members', 'max_workspaces', 'max_storage_mb', etc.
  limit_value INT NOT NULL,  -- -1 means unlimited
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE(plan_id, limit_key)
);

-- Note: org_usage table already exists in 009-orgs.sql with columns:
-- seats_used, storage_used_bytes, attachments_count
-- We'll use the existing table structure instead of creating a new one

-- Add plan column to orgs if not exists
DO $$ 
BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'orgs' AND column_name = 'plan') THEN
    ALTER TABLE orgs ADD COLUMN plan TEXT DEFAULT 'free' REFERENCES plan_tiers(id);
  END IF;
END $$;

-- Insert default plan tiers
INSERT INTO plan_tiers (id, name, description, price_monthly, price_yearly, display_order) VALUES
  ('free', 'Free', 'Perfect for small teams getting started', 0, 0, 1),
  ('pro', 'Pro', 'For growing organizations', 2499, 24990, 2),
  ('enterprise', 'Enterprise', 'For large organizations with custom needs', 9999, 99990, 3)
ON CONFLICT (id) DO UPDATE SET
  name = EXCLUDED.name,
  description = EXCLUDED.description,
  price_monthly = EXCLUDED.price_monthly,
  price_yearly = EXCLUDED.price_yearly,
  display_order = EXCLUDED.display_order,
  updated_at = now();

-- Insert default limits for Free plan
INSERT INTO plan_limits (plan_id, limit_key, limit_value) VALUES
  ('free', 'max_members', 5),
  ('free', 'max_workspaces', 3),
  ('free', 'max_storage_mb', 100),
  ('free', 'max_tasks_per_workspace', 50),
  ('free', 'max_file_size_mb', 5),
  ('free', 'advanced_analytics', 0),  -- 0 = disabled, 1 = enabled
  ('free', 'priority_support', 0),
  ('free', 'custom_branding', 0),
  ('free', 'api_access', 0)
ON CONFLICT (plan_id, limit_key) DO UPDATE SET
  limit_value = EXCLUDED.limit_value,
  updated_at = now();

-- Insert default limits for Pro plan
INSERT INTO plan_limits (plan_id, limit_key, limit_value) VALUES
  ('pro', 'max_members', -1),  -- -1 = unlimited
  ('pro', 'max_workspaces', -1),
  ('pro', 'max_storage_mb', 10240),  -- 10GB
  ('pro', 'max_tasks_per_workspace', -1),
  ('pro', 'max_file_size_mb', 50),
  ('pro', 'advanced_analytics', 1),
  ('pro', 'priority_support', 1),
  ('pro', 'custom_branding', 0),
  ('pro', 'api_access', 1)
ON CONFLICT (plan_id, limit_key) DO UPDATE SET
  limit_value = EXCLUDED.limit_value,
  updated_at = now();

-- Insert default limits for Enterprise plan
INSERT INTO plan_limits (plan_id, limit_key, limit_value) VALUES
  ('enterprise', 'max_members', -1),
  ('enterprise', 'max_workspaces', -1),
  ('enterprise', 'max_storage_mb', -1),
  ('enterprise', 'max_tasks_per_workspace', -1),
  ('enterprise', 'max_file_size_mb', 100),
  ('enterprise', 'advanced_analytics', 1),
  ('enterprise', 'priority_support', 1),
  ('enterprise', 'custom_branding', 1),
  ('enterprise', 'api_access', 1)
ON CONFLICT (plan_id, limit_key) DO UPDATE SET
  limit_value = EXCLUDED.limit_value,
  updated_at = now();

-- Function to get plan limits for an organization
CREATE OR REPLACE FUNCTION get_org_plan_limits(p_org_id UUID)
RETURNS TABLE (
  limit_key TEXT,
  limit_value INT,
  current_usage INT,
  is_exceeded BOOLEAN
) AS $$
DECLARE
  v_plan TEXT;
BEGIN
  -- Get org's current plan
  SELECT COALESCE(plan, 'free') INTO v_plan FROM orgs WHERE id = p_org_id;
  
  -- Return limits with current usage
  RETURN QUERY
  SELECT 
    pl.limit_key,
    pl.limit_value,
    CASE pl.limit_key
      WHEN 'max_members' THEN COALESCE(ou.member_count, 0)
      WHEN 'max_workspaces' THEN COALESCE(ou.workspace_count, 0)
      WHEN 'max_storage_mb' THEN COALESCE(ou.storage_used_mb::INT, 0)
      WHEN 'max_tasks_per_workspace' THEN COALESCE(ou.task_count, 0)
      ELSE 0
    END as current_usage,
    CASE 
      WHEN pl.limit_value = -1 THEN false  -- Unlimited
      WHEN pl.limit_key = 'max_members' THEN COALESCE(ou.member_count, 0) >= pl.limit_value
      WHEN pl.limit_key = 'max_workspaces' THEN COALESCE(ou.workspace_count, 0) >= pl.limit_value
      WHEN pl.limit_key = 'max_storage_mb' THEN COALESCE(ou.storage_used_mb, 0) >= pl.limit_value
      ELSE false
    END as is_exceeded
  FROM plan_limits pl
  LEFT JOIN org_usage ou ON ou.org_id = p_org_id
  WHERE pl.plan_id = v_plan;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to check if an action is allowed based on plan limits
CREATE OR REPLACE FUNCTION check_plan_limit(
  p_org_id UUID,
  p_limit_key TEXT
) RETURNS TABLE (
  allowed BOOLEAN,
  current_value INT,
  max_value INT,
  message TEXT
) AS $$
DECLARE
  v_plan TEXT;
  v_limit INT;
  v_current INT;
BEGIN
  -- Get org's current plan
  SELECT COALESCE(plan, 'free') INTO v_plan FROM orgs WHERE id = p_org_id;
  
  -- Get the limit value
  SELECT limit_value INTO v_limit 
  FROM plan_limits 
  WHERE plan_id = v_plan AND limit_key = p_limit_key;
  
  IF v_limit IS NULL THEN
    RETURN QUERY SELECT true, 0, -1, 'No limit defined'::TEXT;
    RETURN;
  END IF;
  
  -- Unlimited
  IF v_limit = -1 THEN
    RETURN QUERY SELECT true, 0, -1, 'Unlimited'::TEXT;
    RETURN;
  END IF;
  
  -- Get current usage
  SELECT 
    CASE p_limit_key
      WHEN 'max_members' THEN COALESCE(member_count, 0)
      WHEN 'max_workspaces' THEN COALESCE(workspace_count, 0)
      WHEN 'max_storage_mb' THEN COALESCE(storage_used_mb::INT, 0)
      WHEN 'max_tasks_per_workspace' THEN COALESCE(task_count, 0)
      ELSE 0
    END INTO v_current
  FROM org_usage WHERE org_id = p_org_id;
  
  v_current := COALESCE(v_current, 0);
  
  IF v_current >= v_limit THEN
    RETURN QUERY SELECT false, v_current, v_limit, 
      format('Limit reached: %s/%s. Upgrade your plan for more.', v_current, v_limit)::TEXT;
  ELSE
    RETURN QUERY SELECT true, v_current, v_limit, 
      format('%s/%s used', v_current, v_limit)::TEXT;
  END IF;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to update org usage counts
CREATE OR REPLACE FUNCTION update_org_usage(p_org_id UUID)
RETURNS VOID AS $$
BEGIN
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
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Trigger to update usage when members change
CREATE OR REPLACE FUNCTION trigger_update_member_count()
RETURNS TRIGGER AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    PERFORM update_org_usage(NEW.org_id);
  ELSIF TG_OP = 'DELETE' THEN
    PERFORM update_org_usage(OLD.org_id);
  END IF;
  RETURN NULL;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS update_member_count_trigger ON org_members;
CREATE TRIGGER update_member_count_trigger
AFTER INSERT OR DELETE ON org_members
FOR EACH ROW EXECUTE FUNCTION trigger_update_member_count();

-- Trigger to update usage when workspaces change
CREATE OR REPLACE FUNCTION trigger_update_workspace_count()
RETURNS TRIGGER AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    PERFORM update_org_usage(NEW.org_id);
  ELSIF TG_OP = 'DELETE' THEN
    PERFORM update_org_usage(OLD.org_id);
  END IF;
  RETURN NULL;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS update_workspace_count_trigger ON workspaces;
CREATE TRIGGER update_workspace_count_trigger
AFTER INSERT OR DELETE ON workspaces
FOR EACH ROW EXECUTE FUNCTION trigger_update_workspace_count();

-- RLS Policies
ALTER TABLE plan_tiers ENABLE ROW LEVEL SECURITY;
ALTER TABLE plan_limits ENABLE ROW LEVEL SECURITY;
ALTER TABLE org_usage ENABLE ROW LEVEL SECURITY;

-- Everyone can read plan tiers and limits
CREATE POLICY "Anyone can read plan tiers" ON plan_tiers FOR SELECT USING (true);
CREATE POLICY "Anyone can read plan limits" ON plan_limits FOR SELECT USING (true);

-- Users can read their org's usage
CREATE POLICY "Users can read their org usage" ON org_usage FOR SELECT USING (
  org_id IN (SELECT org_id FROM org_members WHERE user_id = auth.uid())
);

-- Grant permissions
GRANT EXECUTE ON FUNCTION get_org_plan_limits TO authenticated;
GRANT EXECUTE ON FUNCTION check_plan_limit TO authenticated;
GRANT EXECUTE ON FUNCTION update_org_usage TO authenticated;

SELECT 'Plan limits system setup complete!' as status;
