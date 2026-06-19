-- Coupon System for TaskFollowUp
-- Allows creating discount coupons for subscriptions

-- Create coupons table
CREATE TABLE IF NOT EXISTS coupons (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT UNIQUE NOT NULL,
  description TEXT,
  discount_type TEXT NOT NULL CHECK (discount_type IN ('percentage', 'fixed')),
  discount_value DECIMAL NOT NULL CHECK (discount_value > 0),
  duration_months INT DEFAULT 1,  -- How many months the discount applies (0 = forever)
  max_uses INT,                   -- NULL = unlimited
  current_uses INT DEFAULT 0,
  valid_from TIMESTAMPTZ DEFAULT now(),
  valid_until TIMESTAMPTZ,        -- NULL = never expires
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT now(),
  created_by UUID REFERENCES auth.users(id)
);

-- Create coupon redemptions table to track usage
CREATE TABLE IF NOT EXISTS coupon_redemptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  coupon_id UUID REFERENCES coupons(id) ON DELETE CASCADE,
  org_id UUID REFERENCES orgs(id) ON DELETE CASCADE,
  user_id UUID REFERENCES auth.users(id),
  discount_applied DECIMAL NOT NULL,
  redeemed_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE(coupon_id, org_id)  -- Each org can only use a coupon once
);

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_coupons_code ON coupons(code);
CREATE INDEX IF NOT EXISTS idx_coupons_active ON coupons(is_active) WHERE is_active = true;
CREATE INDEX IF NOT EXISTS idx_coupon_redemptions_org ON coupon_redemptions(org_id);
CREATE INDEX IF NOT EXISTS idx_coupon_redemptions_coupon ON coupon_redemptions(coupon_id);

-- Add coupon_id to orgs table to track which coupon was used
ALTER TABLE orgs ADD COLUMN IF NOT EXISTS applied_coupon_id UUID REFERENCES coupons(id);
ALTER TABLE orgs ADD COLUMN IF NOT EXISTS coupon_discount_ends_at TIMESTAMPTZ;

-- Function to validate and apply a coupon
CREATE OR REPLACE FUNCTION validate_coupon(
  p_code TEXT,
  p_org_id UUID
) RETURNS TABLE (
  valid BOOLEAN,
  coupon_id UUID,
  discount_type TEXT,
  discount_value DECIMAL,
  duration_months INT,
  error_message TEXT
) AS $$
DECLARE
  v_coupon RECORD;
BEGIN
  -- Find the coupon
  SELECT * INTO v_coupon FROM coupons 
  WHERE UPPER(code) = UPPER(p_code) AND is_active = true;
  
  IF NOT FOUND THEN
    RETURN QUERY SELECT false, NULL::UUID, NULL::TEXT, NULL::DECIMAL, NULL::INT, 'Invalid coupon code'::TEXT;
    RETURN;
  END IF;
  
  -- Check if expired
  IF v_coupon.valid_until IS NOT NULL AND v_coupon.valid_until < now() THEN
    RETURN QUERY SELECT false, NULL::UUID, NULL::TEXT, NULL::DECIMAL, NULL::INT, 'Coupon has expired'::TEXT;
    RETURN;
  END IF;
  
  -- Check if not yet valid
  IF v_coupon.valid_from > now() THEN
    RETURN QUERY SELECT false, NULL::UUID, NULL::TEXT, NULL::DECIMAL, NULL::INT, 'Coupon is not yet valid'::TEXT;
    RETURN;
  END IF;
  
  -- Check max uses
  IF v_coupon.max_uses IS NOT NULL AND v_coupon.current_uses >= v_coupon.max_uses THEN
    RETURN QUERY SELECT false, NULL::UUID, NULL::TEXT, NULL::DECIMAL, NULL::INT, 'Coupon usage limit reached'::TEXT;
    RETURN;
  END IF;
  
  -- Check if org already used this coupon
  IF EXISTS (SELECT 1 FROM coupon_redemptions WHERE coupon_id = v_coupon.id AND org_id = p_org_id) THEN
    RETURN QUERY SELECT false, NULL::UUID, NULL::TEXT, NULL::DECIMAL, NULL::INT, 'Coupon already used by this organization'::TEXT;
    RETURN;
  END IF;
  
  -- Coupon is valid
  RETURN QUERY SELECT 
    true, 
    v_coupon.id, 
    v_coupon.discount_type, 
    v_coupon.discount_value, 
    v_coupon.duration_months,
    NULL::TEXT;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to redeem a coupon
CREATE OR REPLACE FUNCTION redeem_coupon(
  p_coupon_id UUID,
  p_org_id UUID,
  p_user_id UUID,
  p_discount_applied DECIMAL
) RETURNS BOOLEAN AS $$
DECLARE
  v_coupon RECORD;
BEGIN
  -- Get coupon details
  SELECT * INTO v_coupon FROM coupons WHERE id = p_coupon_id;
  
  IF NOT FOUND THEN
    RETURN false;
  END IF;
  
  -- Insert redemption record
  INSERT INTO coupon_redemptions (coupon_id, org_id, user_id, discount_applied)
  VALUES (p_coupon_id, p_org_id, p_user_id, p_discount_applied);
  
  -- Increment usage count
  UPDATE coupons SET current_uses = current_uses + 1 WHERE id = p_coupon_id;
  
  -- Update org with coupon info
  UPDATE orgs 
  SET 
    applied_coupon_id = p_coupon_id,
    coupon_discount_ends_at = CASE 
      WHEN v_coupon.duration_months = 0 THEN NULL  -- Forever
      ELSE now() + (v_coupon.duration_months || ' months')::INTERVAL
    END
  WHERE id = p_org_id;
  
  RETURN true;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- RLS Policies
ALTER TABLE coupons ENABLE ROW LEVEL SECURITY;
ALTER TABLE coupon_redemptions ENABLE ROW LEVEL SECURITY;

-- Only super admins can manage coupons (we'll check this in the API)
-- For now, allow authenticated users to read active coupons for validation
CREATE POLICY "Anyone can validate coupons" ON coupons
  FOR SELECT USING (is_active = true);

-- Users can see their own redemptions
CREATE POLICY "Users can see their org redemptions" ON coupon_redemptions
  FOR SELECT USING (
    org_id IN (
      SELECT org_id FROM org_members WHERE user_id = auth.uid()
    )
  );

-- Grant permissions
GRANT EXECUTE ON FUNCTION validate_coupon TO authenticated;
GRANT EXECUTE ON FUNCTION redeem_coupon TO authenticated;

SELECT 'Coupon system setup complete!' as status;
