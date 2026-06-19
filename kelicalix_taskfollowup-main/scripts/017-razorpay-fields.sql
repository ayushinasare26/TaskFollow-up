-- Migration: Add Razorpay fields to orgs table
-- Replaces Stripe fields with Razorpay equivalents

-- Drop Stripe columns if they exist
ALTER TABLE orgs DROP COLUMN IF EXISTS stripe_customer_id;
ALTER TABLE orgs DROP COLUMN IF EXISTS stripe_subscription_id;

-- Add Razorpay columns
ALTER TABLE orgs ADD COLUMN IF NOT EXISTS razorpay_customer_id TEXT;
ALTER TABLE orgs ADD COLUMN IF NOT EXISTS razorpay_subscription_id TEXT;
ALTER TABLE orgs ADD COLUMN IF NOT EXISTS razorpay_plan_id TEXT;

-- Add indexes for faster lookups
CREATE INDEX IF NOT EXISTS idx_orgs_razorpay_customer ON orgs(razorpay_customer_id);
CREATE INDEX IF NOT EXISTS idx_orgs_razorpay_subscription ON orgs(razorpay_subscription_id);

-- Update org_limits defaults for plans
-- Free plan limits
UPDATE org_limits 
SET 
  max_members = 5,
  max_workspaces = 3,
  max_storage_mb = 100
WHERE org_id IN (
  SELECT id FROM orgs WHERE plan = 'free'
);

-- Pro plan limits
UPDATE org_limits 
SET 
  max_members = 999999,
  max_workspaces = 999999,
  max_storage_mb = 10240
WHERE org_id IN (
  SELECT id FROM orgs WHERE plan = 'pro'
);

-- Function to upgrade org to Pro plan (called by webhook)
CREATE OR REPLACE FUNCTION upgrade_org_to_pro(
  p_org_id UUID,
  p_razorpay_customer_id TEXT,
  p_razorpay_subscription_id TEXT,
  p_razorpay_plan_id TEXT
) RETURNS void AS $$
BEGIN
  -- Update org plan and Razorpay IDs
  UPDATE orgs
  SET 
    plan = 'pro',
    razorpay_customer_id = p_razorpay_customer_id,
    razorpay_subscription_id = p_razorpay_subscription_id,
    razorpay_plan_id = p_razorpay_plan_id
  WHERE id = p_org_id;

  -- Update org limits to Pro tier
  UPDATE org_limits
  SET 
    max_members = 999999,
    max_workspaces = 999999,
    max_storage_mb = 10240
  WHERE org_id = p_org_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to downgrade org to Free plan (called when subscription cancelled)
CREATE OR REPLACE FUNCTION downgrade_org_to_free(
  p_org_id UUID
) RETURNS void AS $$
BEGIN
  -- Update org plan and clear Razorpay IDs
  UPDATE orgs
  SET 
    plan = 'free',
    razorpay_customer_id = NULL,
    razorpay_subscription_id = NULL,
    razorpay_plan_id = NULL
  WHERE id = p_org_id;

  -- Update org limits to Free tier
  UPDATE org_limits
  SET 
    max_members = 5,
    max_workspaces = 3,
    max_storage_mb = 100
  WHERE org_id = p_org_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Grant execute permissions
GRANT EXECUTE ON FUNCTION upgrade_org_to_pro TO authenticated;
GRANT EXECUTE ON FUNCTION downgrade_org_to_free TO authenticated;
