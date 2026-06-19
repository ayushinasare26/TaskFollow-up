import { NextRequest, NextResponse } from 'next/server'
import { createServerSupabaseClientFromHeaders, createServiceRoleClient } from '@/lib/supabase'
import { rateLimit, RATE_LIMITS } from '@/lib/rate-limit'

// Conditional import - only works if razorpay is installed
let Razorpay: any
let razorpay: any

try {
  Razorpay = require('razorpay')
  razorpay = new Razorpay({
    key_id: process.env.RAZORPAY_KEY_ID!,
    key_secret: process.env.RAZORPAY_KEY_SECRET!,
  })
} catch (e) {
  console.warn('Razorpay not installed. Install with: npm install razorpay')
}

export async function POST(req: NextRequest) {
  try {
    // OWASP: Rate limit payment endpoints
    const rl = rateLimit(req, { name: 'razorpay/create-subscription:POST', ...RATE_LIMITS.AUTH })
    if (rl) return rl

    if (!razorpay) {
      return NextResponse.json(
        { error: 'Razorpay not configured. Please install razorpay package and set environment variables.' },
        { status: 503 }
      )
    }

    const { orgId, planId, couponId, discountAmount } = await req.json()

    if (!orgId || !planId) {
      return NextResponse.json(
        { error: 'Missing orgId or planId' },
        { status: 400 }
      )
    }

    // Get user from auth header
    const authHeader = req.headers.get('authorization')
    if (!authHeader) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // Create supabase client with auth header
    const supabase = createServerSupabaseClientFromHeaders(new Headers(req.headers))
    
    const { data: { user }, error: authError } = await supabase.auth.getUser()
    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // Verify user is owner/admin of the org
    const { data: membership, error: memberError } = await supabase
      .from('org_members')
      .select('role')
      .eq('org_id', orgId)
      .eq('user_id', user.id)
      .single()

    if (memberError || !membership || !['owner', 'admin'].includes(membership.role)) {
      return NextResponse.json(
        { error: 'Only owners and admins can manage subscriptions' },
        { status: 403 }
      )
    }

    // Use service role client for database operations to bypass RLS
    const serviceClient = createServiceRoleClient()

    // Get org details
    const { data: org, error: orgError } = await serviceClient
      .from('orgs')
      .select('name, razorpay_customer_id')
      .eq('id', orgId)
      .single()

    if (orgError || !org) {
      return NextResponse.json({ error: 'Organization not found' }, { status: 404 })
    }

    // Get user profile for customer details
    const { data: profile } = await serviceClient
      .from('user_profiles')
      .select('email, full_name')
      .eq('id', user.id)
      .single()

    let customerId = org.razorpay_customer_id

    // Create Razorpay customer if doesn't exist
    if (!customerId) {
      const customer = await razorpay.customers.create({
        name: profile?.full_name || org.name,
        email: profile?.email || '',
        notes: {
          org_id: orgId,
          org_name: org.name,
        },
      })
      customerId = customer.id

      // Save customer ID to database
      await serviceClient
        .from('orgs')
        .update({ razorpay_customer_id: customerId })
        .eq('id', orgId)
    }

    // Create subscription
    const subscription = await razorpay.subscriptions.create({
      plan_id: planId,
      customer_notify: 1,
      quantity: 1,
      total_count: 12, // 12 months
      notes: {
        org_id: orgId,
        org_name: org.name,
      },
    })

    // Save subscription ID to database
    await serviceClient
      .from('orgs')
      .update({
        razorpay_subscription_id: subscription.id,
        razorpay_plan_id: planId,
      })
      .eq('id', orgId)

    // If coupon was applied, redeem it
    if (couponId && discountAmount) {
      await serviceClient.rpc('redeem_coupon', {
        p_coupon_id: couponId,
        p_org_id: orgId,
        p_user_id: user.id,
        p_discount_applied: discountAmount,
      })
    }

    return NextResponse.json({
      subscriptionId: subscription.id,
      customerId: customerId,
      shortUrl: subscription.short_url,
    })
  } catch (error: any) {
    console.error('Razorpay subscription creation error:', error)
    return NextResponse.json(
      { error: error.message || 'Failed to create subscription' },
      { status: 500 }
    )
  }
}
