# TaskFlow Deployment Guide

## Prerequisites

1. **Supabase Project**
   - Create a project at [supabase.com](https://supabase.com)
   - Note your project URL and anon key
   - Note your service role key (for server-side operations)

2. **Stripe Account** (Optional - for Pro plan)
   - Create account at [stripe.com](https://stripe.com)
   - Get API keys from dashboard
   - Create a product "TaskFlow Pro" with monthly pricing

## Database Setup

Run the following SQL scripts in order in your Supabase SQL Editor:

1. `scripts/001-initial-schema.sql` - Core tables
2. `scripts/002-rls-policies.sql` - Row Level Security
3. `scripts/003-org-schema.sql` - Organization tables
4. `scripts/004-org-rls.sql` - Org RLS policies
5. `scripts/005-org-invitations.sql` - Invitation system
6. `scripts/006-workspace-policies.sql` - Workspace policies
7. `scripts/015-stripe-fields.sql` - Stripe integration (if using)
8. `scripts/016-task-attachments.sql` - File attachments

## Environment Variables

Create a `.env.local` file in the project root:

```env
# Supabase
NEXT_PUBLIC_SUPABASE_URL=your_supabase_url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_anon_key
SUPABASE_SERVICE_ROLE_KEY=your_service_role_key

# Stripe (Optional)
STRIPE_SECRET_KEY=sk_test_...
STRIPE_PRO_PRICE_ID=price_...
STRIPE_WEBHOOK_SECRET=whsec_...
NEXT_PUBLIC_APP_URL=https://yourdomain.com

# App
NEXT_PUBLIC_APP_URL=http://localhost:3000
```

## Stripe Setup (Optional)

If you want to enable Pro plan subscriptions:

1. **Install Stripe package:**
   ```bash
   npm install stripe
   ```

2. **Uncomment Stripe code in:**
   - `app/api/stripe/create-checkout/route.ts`
   - `app/api/stripe/webhook/route.ts`
   - `app/api/stripe/portal/route.ts`

3. **Create Stripe Product:**
   - Go to Stripe Dashboard → Products
   - Create "TaskFlow Pro" product
   - Set price to $29/month
   - Copy the Price ID to `STRIPE_PRO_PRICE_ID`

4. **Setup Webhook:**
   - Go to Stripe Dashboard → Webhooks
   - Add endpoint: `https://yourdomain.com/api/stripe/webhook`
   - Select events: `checkout.session.completed`, `customer.subscription.deleted`
   - Copy webhook secret to `STRIPE_WEBHOOK_SECRET`

## Storage Setup

1. Go to Supabase Dashboard → Storage
2. Create bucket named `task-attachments`
3. Set bucket to private (not public)
4. RLS policies are created by the SQL script

## Local Development

```bash
# Install dependencies
npm install

# Run development server
npm run dev

# Build for production
npm run build

# Start production server
npm start
```

## Deploy to Vercel

1. **Push to GitHub:**
   ```bash
   git init
   git add .
   git commit -m "Initial commit"
   git branch -M main
   git remote add origin your-repo-url
   git push -u origin main
   ```

2. **Deploy on Vercel:**
   - Go to [vercel.com](https://vercel.com)
   - Import your GitHub repository
   - Add environment variables from `.env.local`
   - Deploy!

3. **Update Stripe Webhook:**
   - After deployment, update your Stripe webhook URL to your Vercel domain
   - Example: `https://your-app.vercel.app/api/stripe/webhook`

## Post-Deployment

1. **Create First Organization:**
   - Visit your deployed site
   - Sign up with your email
   - Complete onboarding to create your organization

2. **Invite Team Members:**
   - Go to Admin Console → Members
   - Add email domains to allowlist
   - Send invitations

3. **Test Core Features:**
   - Create workspaces
   - Create tasks
   - Upload attachments
   - Test role permissions

## Troubleshooting

### Build Errors
- Ensure all environment variables are set
- Check that Supabase URL and keys are correct
- Verify all SQL scripts have been run

### RLS Errors
- Check that user is member of an organization
- Verify RLS policies are enabled on all tables
- Check org_members table has correct entries

### Attachment Upload Fails
- Verify storage bucket exists and is named `task-attachments`
- Check storage RLS policies are in place
- Ensure CORS is configured in Supabase

### Stripe Issues
- Verify all Stripe environment variables are set
- Check webhook is receiving events in Stripe dashboard
- Ensure webhook secret matches

## Support

For issues or questions:
- Check Supabase logs in dashboard
- Check Vercel deployment logs
- Review browser console for client-side errors
