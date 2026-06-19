import { NextRequest, NextResponse } from 'next/server'
import crypto from 'crypto'
import { getSupabaseClient } from '@/lib/supabase'
import { rateLimit, RATE_LIMITS } from '@/lib/rate-limit'

// Verify Razorpay webhook signature
function verifyWebhookSignature(body: string, signature: string, secret: string): boolean {
  const expectedSignature = crypto
    .createHmac('sha256', secret)
    .update(body)
    .digest('hex')
  
  return expectedSignature === signature
}

export async function POST(req: NextRequest) {
  try {
    // OWASP: Rate limit webhook endpoints
    const rl = rateLimit(req, { name: 'razorpay/webhook:POST', ...RATE_LIMITS.WEBHOOK })
    if (rl) return rl

    const body = await req.text()
    const signature = req.headers.get('x-razorpay-signature')

    if (!signature) {
      return NextResponse.json({ error: 'No signature provided' }, { status: 400 })
    }

    // Verify webhook signature
    const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET!
    const isValid = verifyWebhookSignature(body, signature, webhookSecret)

    if (!isValid) {
      console.error('Invalid webhook signature')
      return NextResponse.json({ error: 'Invalid signature' }, { status: 400 })
    }

    const event = JSON.parse(body)
    const supabase = getSupabaseClient()

    console.log('Razorpay webhook event:', event.event)

    switch (event.event) {
      case 'subscription.activated':
      case 'subscription.charged': {
        // Subscription is active - upgrade org to Pro
        const subscription = event.payload.subscription.entity
        const orgId = subscription.notes?.org_id

        if (!orgId) {
          console.error('No org_id in subscription notes')
          break
        }

        // Upgrade org to Pro plan
        const { error: upgradeError } = await supabase.rpc('upgrade_org_to_pro', {
          p_org_id: orgId,
          p_razorpay_customer_id: subscription.customer_id,
          p_razorpay_subscription_id: subscription.id,
          p_razorpay_plan_id: subscription.plan_id,
        })

        if (upgradeError) {
          console.error('Error upgrading org:', upgradeError)
        } else {
          console.log(`Org ${orgId} upgraded to Pro`)
        }
        break
      }

      case 'subscription.cancelled':
      case 'subscription.expired':
      case 'subscription.halted': {
        // Subscription ended - downgrade org to Free
        const subscription = event.payload.subscription.entity
        const orgId = subscription.notes?.org_id

        if (!orgId) {
          console.error('No org_id in subscription notes')
          break
        }

        // Downgrade org to Free plan
        const { error: downgradeError } = await supabase.rpc('downgrade_org_to_free', {
          p_org_id: orgId,
        })

        if (downgradeError) {
          console.error('Error downgrading org:', downgradeError)
        } else {
          console.log(`Org ${orgId} downgraded to Free`)
        }
        break
      }

      case 'payment.failed': {
        // Payment failed - could send notification to org admins
        const payment = event.payload.payment.entity
        console.log('Payment failed:', payment.id)
        // TODO: Send email notification to org admins
        break
      }

      default:
        console.log('Unhandled webhook event:', event.event)
    }

    return NextResponse.json({ received: true })
  } catch (error: any) {
    console.error('Webhook error:', error)
    return NextResponse.json(
      { error: error.message || 'Webhook processing failed' },
      { status: 500 }
    )
  }
}

// Disable body parsing to get raw body for signature verification
export const runtime = 'nodejs'
