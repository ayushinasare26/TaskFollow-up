# Razorpay Integration Setup Guide

This guide will help you set up Razorpay payments for your TaskFlow SaaS application.

## Prerequisites

1. **Razorpay Account**
   - Sign up at [razorpay.com](https://razorpay.com)
   - Complete KYC verification (required for live mode)
   - For testing, you can use Test Mode immediately

## Step 1: Install Razorpay SDK

```bash
npm install razorpay
```

## Step 2: Get Razorpay Credentials

### Test Mode (for development):
1. Log in to [Razorpay Dashboard](https://dashboard.razorpay.com)
2. Go to **Settings** → **API Keys**
3. Under **Test Mode**, click **Generate Test Key**
4. Copy:
   - **Key ID** (starts with `rzp_test_`)
   - **Key Secret**

### Live Mode (for production):
1. Complete KYC verification
2. Go to **Settings** → **API Keys**
3. Switch to **Live Mode**
4. Generate Live Keys
5. Copy:
   - **Key ID** (starts with `rzp_live_`)
   - **Key Secret**

## Step 3: Create Subscription Plan

1. Go to **Subscriptions** → **Plans** in Razorpay Dashboard
2. Click **Create Plan**
3. Fill in details:
   - **Plan Name**: TaskFlow Pro
   - **Billing Cycle**: Monthly
   - **Billing Amount**: ₹2,499 (or your preferred amount)
   - **Currency**: INR
   - **Description**: TaskFlow Pro Plan - Unlimited members, workspaces, and 10GB storage
4. Click **Create Plan**
5. Copy the **Plan ID** (starts with `plan_`)

## Step 4: Configure Environment Variables

Create or update `.env.local` file:

```env
# Supabase (Required)
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_anon_key
SUPABASE_SERVICE_ROLE_KEY=your_service_role_key

# Razorpay (Required for Pro Plan)
RAZORPAY_KEY_ID=rzp_test_your_key_id
RAZORPAY_KEY_SECRET=your_key_secret
RAZORPAY_WEBHOOK_SECRET=your_webhook_secret
NEXT_PUBLIC_RAZORPAY_PLAN_ID=plan_your_plan_id

# App URL
NEXT_PUBLIC_APP_URL=http://localhost:3000
```

## Step 5: Setup Webhook (After Deployment)

Webhooks notify your app when subscription events occur (payment success, cancellation, etc.)

### Local Development (using ngrok):
```bash
# Install ngrok
npm install -g ngrok

# Start your Next.js app
npm run dev

# In another terminal, expose your local server
ngrok http 3000

# Copy the ngrok URL (e.g., https://abc123.ngrok.io)
```

### Configure Webhook in Razorpay:
1. Go to **Settings** → **Webhooks** in Razorpay Dashboard
2. Click **Create Webhook**
3. Enter details:
   - **Webhook URL**: 
     - Local: `https://your-ngrok-url.ngrok.io/api/razorpay/webhook`
     - Production: `https://yourdomain.com/api/razorpay/webhook`
   - **Secret**: Create a strong random string (save this!)
   - **Alert Email**: Your email
4. Select Events:
   - ✅ `subscription.activated`
   - ✅ `subscription.charged`
   - ✅ `subscription.cancelled`
   - ✅ `subscription.expired`
   - ✅ `subscription.halted`
   - ✅ `payment.failed`
5. Click **Create Webhook**
6. Copy the **Webhook Secret** to `RAZORPAY_WEBHOOK_SECRET` in `.env.local`

## Step 6: Run Database Migration

Execute the Razorpay migration in Supabase SQL Editor:

```sql
-- Run this in Supabase Dashboard → SQL Editor
-- File: scripts/017-razorpay-fields.sql
```

This adds Razorpay-specific columns to your database.

## Step 7: Test the Integration

### Test Subscription Flow:

1. **Start your app:**
   ```bash
   npm run dev
   ```

2. **Sign up and create an organization**

3. **Go to Admin Console → Billing:**
   ```
   http://localhost:3000/admin/billing
   ```

4. **Click "Upgrade to Pro"**

5. **Use Razorpay Test Cards:**
   - **Success**: `4111 1111 1111 1111`
   - **Failure**: `4000 0000 0000 0002`
   - **CVV**: Any 3 digits
   - **Expiry**: Any future date
   - **OTP**: `123456` (for 3D Secure)

6. **Verify subscription:**
   - Check Razorpay Dashboard → Subscriptions
   - Check your database: `orgs` table should have `razorpay_subscription_id`
   - Your org should be upgraded to Pro plan

### Test Webhook:

1. **Trigger a test webhook** from Razorpay Dashboard:
   - Go to **Settings** → **Webhooks**
   - Click on your webhook
   - Click **Send Test Webhook**
   - Select `subscription.activated`

2. **Check your app logs** for webhook processing

3. **Verify in database** that org was upgraded

## Step 8: Test Cancellation

1. Go to **Admin Console → Billing**
2. Click **Cancel Subscription**
3. Confirm cancellation
4. Verify:
   - Org is downgraded to Free plan
   - Razorpay subscription is cancelled
   - Database is updated

## Pricing Recommendations

### Suggested Pricing for India:

| Plan | Price | Features |
|------|-------|----------|
| Free | ₹0/month | 5 members, 3 workspaces, 100MB storage |
| Pro | ₹2,499/month | Unlimited members, workspaces, 10GB storage |

### Alternative Pricing:
- **Startup**: ₹999/month (20 members, 10 workspaces, 1GB)
- **Business**: ₹2,499/month (Unlimited members, workspaces, 10GB)
- **Enterprise**: Custom pricing (Contact sales)

## Production Checklist

Before going live:

- [ ] Complete Razorpay KYC verification
- [ ] Switch to Live API keys
- [ ] Create Live subscription plan
- [ ] Update environment variables with Live keys
- [ ] Configure production webhook URL
- [ ] Test complete flow in production
- [ ] Set up payment failure notifications
- [ ] Configure GST settings in Razorpay
- [ ] Add terms and conditions
- [ ] Add refund policy

## Common Issues

### "Invalid API Key"
- Verify you're using the correct key for the mode (test/live)
- Check that key is not expired
- Ensure no extra spaces in `.env.local`

### "Webhook signature verification failed"
- Check `RAZORPAY_WEBHOOK_SECRET` matches Razorpay dashboard
- Ensure webhook URL is correct
- Verify webhook is enabled in Razorpay

### "Plan not found"
- Verify `NEXT_PUBLIC_RAZORPAY_PLAN_ID` is correct
- Check plan is active in Razorpay dashboard
- Ensure plan currency is INR

### "Subscription not created"
- Check Razorpay API logs in dashboard
- Verify customer email is valid
- Check plan limits and restrictions

## Support

- **Razorpay Docs**: [razorpay.com/docs](https://razorpay.com/docs)
- **Razorpay Support**: support@razorpay.com
- **Test Cards**: [razorpay.com/docs/payments/payments/test-card-details](https://razorpay.com/docs/payments/payments/test-card-details)

## Security Best Practices

1. **Never commit API keys** to version control
2. **Use environment variables** for all secrets
3. **Verify webhook signatures** (already implemented)
4. **Use HTTPS** in production
5. **Rotate keys** periodically
6. **Monitor failed payments** and suspicious activity
7. **Keep Razorpay SDK updated**

---

**Ready to accept payments!** 🎉

Once setup is complete, your users can subscribe to Pro plan and you'll start receiving payments via Razorpay.
