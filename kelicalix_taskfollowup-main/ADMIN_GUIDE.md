# TaskFlow Admin Guide

This guide explains how to manage plans, coupons, limits, and other administrative features in TaskFlow.

---

## Table of Contents
1. [Email Configuration](#email-configuration)
2. [Plan Tiers & Limits](#plan-tiers--limits)
3. [Coupon Management](#coupon-management)
4. [Usage Tracking](#usage-tracking)
5. [Admin Panel Access](#admin-panel-access)

---

## Email Configuration

Invitation emails require a **Resend** account. 

### Setup Steps:
1. Go to [https://resend.com](https://resend.com) and create an account
2. Get your API key from the dashboard
3. Add to `.env.local`:
```env
RESEND_API_KEY=re_xxxxxxxxxxxxx
EMAIL_FROM=TaskFlow <noreply@yourdomain.com>
```

**Note:** For production, you'll need to verify your domain in Resend to send from your own domain.

---

## Plan Tiers & Limits

### Default Plan Tiers

| Plan | Price/Month | Members | Workspaces | Storage | Features |
|------|-------------|---------|------------|---------|----------|
| **Free** | ₹0 | 5 | 3 | 100MB | Basic |
| **Pro** | ₹2,499 | Unlimited | Unlimited | 10GB | Analytics, Priority Support, API |
| **Enterprise** | ₹9,999 | Unlimited | Unlimited | Unlimited | All features + Custom Branding |

### How to Change Plan Limits

**Option 1: Via Supabase Dashboard (Recommended)**

1. Go to your Supabase project → SQL Editor
2. Run queries to update limits:

```sql
-- Update a specific limit for a plan
UPDATE plan_limits 
SET limit_value = 10  -- New value
WHERE plan_id = 'free' AND limit_key = 'max_members';

-- View all current limits
SELECT pt.name as plan, pl.limit_key, pl.limit_value
FROM plan_limits pl
JOIN plan_tiers pt ON pl.plan_id = pt.id
ORDER BY pt.display_order, pl.limit_key;
```

**Option 2: Via SQL Script**

Edit `scripts/019-plan-limits.sql` and re-run it in Supabase SQL Editor.

### Available Limit Keys

| Key | Description | Value Type |
|-----|-------------|------------|
| `max_members` | Maximum team members | Number (-1 = unlimited) |
| `max_workspaces` | Maximum workspaces | Number (-1 = unlimited) |
| `max_storage_mb` | Storage limit in MB | Number (-1 = unlimited) |
| `max_tasks_per_workspace` | Tasks per workspace | Number (-1 = unlimited) |
| `max_file_size_mb` | Max file upload size | Number |
| `advanced_analytics` | Analytics feature | 0 = disabled, 1 = enabled |
| `priority_support` | Priority support | 0 = disabled, 1 = enabled |
| `custom_branding` | Custom branding | 0 = disabled, 1 = enabled |
| `api_access` | API access | 0 = disabled, 1 = enabled |

### Adding a New Plan Tier

```sql
-- 1. Create the tier
INSERT INTO plan_tiers (id, name, description, price_monthly, price_yearly, display_order)
VALUES ('business', 'Business', 'For medium-sized teams', 4999, 49990, 2);

-- 2. Add limits for the tier
INSERT INTO plan_limits (plan_id, limit_key, limit_value) VALUES
  ('business', 'max_members', 25),
  ('business', 'max_workspaces', 10),
  ('business', 'max_storage_mb', 5120),
  ('business', 'max_tasks_per_workspace', -1),
  ('business', 'max_file_size_mb', 25),
  ('business', 'advanced_analytics', 1),
  ('business', 'priority_support', 0),
  ('business', 'custom_branding', 0),
  ('business', 'api_access', 1);
```

---

## Coupon Management

### Creating Coupons

**Option 1: Via Dev Admin Panel** (if you're a super admin)
1. Go to `/dev-admin` in your browser
2. Use the "Create Coupon" form

**Option 2: Via Supabase SQL**

```sql
-- Create a percentage discount coupon
INSERT INTO coupons (code, description, discount_type, discount_value, duration_months, max_uses, valid_until)
VALUES (
  'SAVE20',                    -- Coupon code
  '20% off for 3 months',      -- Description
  'percentage',                -- 'percentage' or 'fixed'
  20,                          -- 20% off
  3,                           -- Applies for 3 months (0 = forever)
  100,                         -- Max 100 uses (NULL = unlimited)
  '2025-12-31'                 -- Expiry date (NULL = never expires)
);

-- Create a fixed amount discount coupon
INSERT INTO coupons (code, description, discount_type, discount_value, duration_months, max_uses)
VALUES (
  'FLAT500',
  '₹500 off first month',
  'fixed',
  500,
  1,
  50
);

-- Create an unlimited forever discount
INSERT INTO coupons (code, description, discount_type, discount_value, duration_months)
VALUES (
  'PARTNER50',
  '50% off forever for partners',
  'percentage',
  50,
  0  -- 0 = forever
);
```

### Managing Coupons

```sql
-- View all coupons with usage
SELECT code, description, discount_type, discount_value, 
       duration_months, current_uses, max_uses, is_active, valid_until
FROM coupons
ORDER BY created_at DESC;

-- Deactivate a coupon
UPDATE coupons SET is_active = false WHERE code = 'OLDCODE';

-- Reactivate a coupon
UPDATE coupons SET is_active = true WHERE code = 'OLDCODE';

-- Extend coupon validity
UPDATE coupons SET valid_until = '2026-06-30' WHERE code = 'SAVE20';

-- Increase max uses
UPDATE coupons SET max_uses = 200 WHERE code = 'SAVE20';

-- View coupon redemptions
SELECT c.code, o.name as org_name, cr.discount_applied, cr.redeemed_at
FROM coupon_redemptions cr
JOIN coupons c ON cr.coupon_id = c.id
JOIN orgs o ON cr.org_id = o.id
ORDER BY cr.redeemed_at DESC;
```

---

## Usage Tracking

### How Usage is Tracked

The system automatically tracks:
- **Member count**: Updated via database trigger when members join/leave
- **Workspace count**: Updated via database trigger when workspaces are created/deleted
- **Storage used**: Updated when files are uploaded (requires implementation)
- **Task count**: Updated via database trigger

### Viewing Organization Usage

```sql
-- View usage for all organizations
SELECT o.name, ou.member_count, ou.workspace_count, 
       ou.storage_used_mb, ou.task_count, o.plan
FROM org_usage ou
JOIN orgs o ON ou.org_id = o.id
ORDER BY o.name;

-- Check if any org is over limits
SELECT o.name, o.plan, pl.limit_key, pl.limit_value as max_allowed,
       CASE pl.limit_key
         WHEN 'max_members' THEN ou.member_count
         WHEN 'max_workspaces' THEN ou.workspace_count
         WHEN 'max_storage_mb' THEN ou.storage_used_mb::int
       END as current_usage
FROM orgs o
JOIN org_usage ou ON o.id = ou.org_id
JOIN plan_limits pl ON o.plan = pl.plan_id
WHERE pl.limit_key IN ('max_members', 'max_workspaces', 'max_storage_mb')
  AND pl.limit_value != -1
  AND CASE pl.limit_key
        WHEN 'max_members' THEN ou.member_count >= pl.limit_value
        WHEN 'max_workspaces' THEN ou.workspace_count >= pl.limit_value
        WHEN 'max_storage_mb' THEN ou.storage_used_mb >= pl.limit_value
        ELSE false
      END;
```

### Manually Update Usage

```sql
-- Refresh usage counts for a specific org
SELECT update_org_usage('org-uuid-here');

-- Refresh usage for all orgs
DO $$
DECLARE
  org_record RECORD;
BEGIN
  FOR org_record IN SELECT id FROM orgs LOOP
    PERFORM update_org_usage(org_record.id);
  END LOOP;
END $$;
```

---

## Admin Panel Access

### Who Can Access Admin Panel?

Only users with these roles can access `/admin/*` routes:
- **Owner**: Full access to all admin features
- **Admin**: Full access to all admin features

Regular **Members** and **Managers** will see an "Access Denied" page.

### Changing User Roles

```sql
-- Promote a user to admin
UPDATE org_members 
SET role = 'admin' 
WHERE org_id = 'org-uuid' AND user_id = 'user-uuid';

-- Demote an admin to member
UPDATE org_members 
SET role = 'member' 
WHERE org_id = 'org-uuid' AND user_id = 'user-uuid';

-- View all admins in an org
SELECT up.full_name, up.email, om.role
FROM org_members om
JOIN user_profiles up ON om.user_id = up.id
WHERE om.org_id = 'org-uuid' AND om.role IN ('owner', 'admin');
```

---

## Upgrading an Organization's Plan

```sql
-- Upgrade org to Pro
UPDATE orgs SET plan = 'pro' WHERE id = 'org-uuid';

-- Downgrade org to Free
UPDATE orgs SET plan = 'free' WHERE id = 'org-uuid';
```

**Note:** In production, plan changes should happen through Razorpay webhooks after successful payment.

---

## Environment Variables Reference

```env
# Required for emails
RESEND_API_KEY=re_xxxxxxxxxxxxx
EMAIL_FROM=TaskFlow <noreply@yourdomain.com>

# Required for payments
RAZORPAY_KEY_ID=rzp_live_xxxxx
RAZORPAY_KEY_SECRET=xxxxx
RAZORPAY_WEBHOOK_SECRET=xxxxx
NEXT_PUBLIC_RAZORPAY_PLAN_ID=plan_xxxxx

# Required for Supabase
NEXT_PUBLIC_SUPABASE_URL=https://xxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=xxxxx
SUPABASE_SERVICE_ROLE_KEY=xxxxx

# Optional
NEXT_PUBLIC_GA_MEASUREMENT_ID=G-XXXXXXXXXX
NEXT_PUBLIC_APP_URL=https://yourdomain.com
```

---

## Quick Reference Commands

```sql
-- Check plan limits for an org
SELECT * FROM get_org_plan_limits('org-uuid');

-- Check if action is allowed
SELECT * FROM check_plan_limit('org-uuid', 'max_members');

-- Validate a coupon
SELECT * FROM validate_coupon('SAVE20', 'org-uuid');
```
