import { NextRequest, NextResponse } from 'next/server'
import { getSupabaseClient } from '@/lib/supabase'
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
    const rl = rateLimit(req, { name: 'razorpay/cancel-subscription:POST', ...RATE_LIMITS.AUTH })
    if (rl) return rl

    if (!razorpay) {
      return NextResponse.json(
        { error: 'Razorpay not configured. Please install razorpay package and set environment variables.' },
        { status: 503 }
      )
    }

    const { orgId } = await req.json()

    if (!orgId) {
      return NextResponse.json({ error: 'Missing orgId' }, { status: 400 })
    }

    // Get user from auth header
    const authHeader = req.headers.get('authorization')
    if (!authHeader) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const token = authHeader.replace('Bearer ', '')
    const supabase = getSupabaseClient()
    
    const { data: { user }, error: authError } = await supabase.auth.getUser(token)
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

    // Get org's subscription ID
    const { data: org, error: orgError } = await supabase
      .from('orgs')
      .select('razorpay_subscription_id')
      .eq('id', orgId)
      .single()

    if (orgError || !org || !org.razorpay_subscription_id) {
      return NextResponse.json(
        { error: 'No active subscription found' },
        { status: 404 }
      )
    }

    // Cancel subscription in Razorpay
    const subscription = await razorpay.subscriptions.cancel(
      org.razorpay_subscription_id,
      true // cancel_at_cycle_end = true (cancel at end of billing period)
    )

    // Downgrade org to Free plan immediately
    const { error: downgradeError } = await supabase.rpc('downgrade_org_to_free', {
      p_org_id: orgId,
    })

    if (downgradeError) {
      console.error('Error downgrading org:', downgradeError)
      throw downgradeError
    }

    return NextResponse.json({
      success: true,
      message: 'Subscription cancelled successfully',
      subscription: subscription,
    })
  } catch (error: any) {
    console.error('Razorpay subscription cancellation error:', error)
    return NextResponse.json(
      { error: error.message || 'Failed to cancel subscription' },
      { status: 500 }
    )
  }
}
