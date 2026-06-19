-- Add Stripe fields to orgs table and update org_limits for plans

begin;

-- Add Stripe fields to orgs
alter table public.orgs
  add column if not exists stripe_customer_id text,
  add column if not exists stripe_subscription_id text,
  add column if not exists plan text default 'free' check (plan in ('free', 'pro'));

-- Update org_limits to have plan-based defaults
-- Free: 5 seats, 3 workspaces, 100MB storage
-- Pro: unlimited seats/workspaces, 10GB storage

alter table public.org_limits
  alter column max_seats set default 5,
  alter column max_workspaces set default 3,
  alter column max_storage_mb set default 100;

-- Add a function to upgrade org to Pro plan
create or replace function public.upgrade_org_to_pro(p_org_id uuid, p_stripe_customer_id text, p_stripe_subscription_id text)
returns void
language plpgsql
security definer
as $$
begin
  update public.orgs
  set 
    plan = 'pro',
    stripe_customer_id = p_stripe_customer_id,
    stripe_subscription_id = p_stripe_subscription_id
  where id = p_org_id;

  update public.org_limits
  set
    max_seats = 999999,
    max_workspaces = 999999,
    max_storage_mb = 10240
  where org_id = p_org_id;
end;
$$;

commit;
