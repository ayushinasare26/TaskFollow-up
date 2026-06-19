"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Check, Loader2, Tag, X } from "lucide-react"
import { toast } from "sonner"
import { useAuth } from "@/components/auth-provider"
import { getSupabaseClient } from "@/lib/supabase"

interface RazorpayCheckoutProps {
  orgId: string
  currentPlan: string
}

interface AppliedCoupon {
  id: string
  code: string
  discount_type: string
  discount_value: number
  duration_months: number
}

export function RazorpayCheckout({ orgId, currentPlan }: RazorpayCheckoutProps) {
  const [loading, setLoading] = useState(false)
  const [couponCode, setCouponCode] = useState("")
  const [validatingCoupon, setValidatingCoupon] = useState(false)
  const [appliedCoupon, setAppliedCoupon] = useState<AppliedCoupon | null>(null)
  const { user } = useAuth()

  const BASE_PRICE = 2499

  const calculateDiscountedPrice = () => {
    if (!appliedCoupon) return BASE_PRICE
    
    if (appliedCoupon.discount_type === "percentage") {
      return Math.round(BASE_PRICE * (1 - appliedCoupon.discount_value / 100))
    } else {
      return Math.max(0, BASE_PRICE - appliedCoupon.discount_value)
    }
  }

  const validateCoupon = async () => {
    if (!couponCode.trim()) {
      toast.error("Please enter a coupon code")
      return
    }

    setValidatingCoupon(true)
    try {
      const supabase = getSupabaseClient()
      
      const { data, error } = await supabase.rpc("validate_coupon" as any, {
        p_code: couponCode.trim(),
        p_org_id: orgId,
      } as any)

      if (error) {
        toast.error("Failed to validate coupon")
        return
      }

      const result = (data as any)?.[0]
      
      if (!result?.valid) {
        toast.error(result?.error_message || "Invalid coupon code")
        return
      }

      setAppliedCoupon({
        id: result.coupon_id,
        code: couponCode.toUpperCase(),
        discount_type: result.discount_type,
        discount_value: result.discount_value,
        duration_months: result.duration_months,
      })
      
      toast.success("Coupon applied successfully!")
    } catch (error) {
      toast.error("Failed to validate coupon")
    } finally {
      setValidatingCoupon(false)
    }
  }

  const removeCoupon = () => {
    setAppliedCoupon(null)
    setCouponCode("")
  }

  const handleSubscribe = async () => {
    try {
      setLoading(true)

      // Get auth token
      const supabase = getSupabaseClient()
      const { data: { session } } = await supabase.auth.getSession()
      const token = session?.access_token
      
      if (!token) {
        toast.error("Please log in to subscribe")
        return
      }

      // Create subscription with coupon if applied
      const response = await fetch('/api/razorpay/create-subscription', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify({
          orgId,
          planId: process.env.NEXT_PUBLIC_RAZORPAY_PLAN_ID,
          couponId: appliedCoupon?.id || null,
          discountAmount: appliedCoupon ? (BASE_PRICE - calculateDiscountedPrice()) : null,
        }),
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error || 'Failed to create subscription')
      }

      // Redirect to Razorpay payment page
      if (data.shortUrl) {
        window.location.href = data.shortUrl
      } else {
        toast.error("Failed to get payment link")
      }
    } catch (error: any) {
      console.error('Subscription error:', error)
      toast.error(error.message || 'Failed to start subscription')
    } finally {
      setLoading(false)
    }
  }

  const handleCancelSubscription = async () => {
    if (!confirm('Are you sure you want to cancel your subscription? You will be downgraded to the Free plan.')) {
      return
    }

    try {
      setLoading(true)

      const supabase = getSupabaseClient()
      const { data: { session } } = await supabase.auth.getSession()
      const token = session?.access_token
      
      if (!token) {
        toast.error("Please log in to cancel subscription")
        return
      }

      const response = await fetch('/api/razorpay/cancel-subscription', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify({ orgId }),
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error || 'Failed to cancel subscription')
      }

      toast.success('Subscription cancelled successfully')
      window.location.reload()
    } catch (error: any) {
      console.error('Cancellation error:', error)
      toast.error(error.message || 'Failed to cancel subscription')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="grid gap-6 md:grid-cols-2">
      {/* Free Plan */}
      <Card className={currentPlan === 'free' ? 'border-primary' : ''}>
        <CardHeader>
          <CardTitle>Free Plan</CardTitle>
          <CardDescription>Perfect for small teams</CardDescription>
          <div className="mt-4">
            <span className="text-4xl font-bold">₹0</span>
            <span className="text-muted-foreground">/month</span>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <ul className="space-y-2">
            <li className="flex items-center">
              <Check className="h-4 w-4 mr-2 text-green-500" />
              <span className="text-sm">Up to 5 team members</span>
            </li>
            <li className="flex items-center">
              <Check className="h-4 w-4 mr-2 text-green-500" />
              <span className="text-sm">3 workspaces</span>
            </li>
            <li className="flex items-center">
              <Check className="h-4 w-4 mr-2 text-green-500" />
              <span className="text-sm">100MB storage</span>
            </li>
            <li className="flex items-center">
              <Check className="h-4 w-4 mr-2 text-green-500" />
              <span className="text-sm">Basic task management</span>
            </li>
          </ul>
          {currentPlan === 'free' && (
            <Button variant="outline" className="w-full" disabled>
              Current Plan
            </Button>
          )}
        </CardContent>
      </Card>

      {/* Pro Plan */}
      <Card className={currentPlan === 'pro' ? 'border-primary' : ''}>
        <CardHeader>
          <CardTitle>Pro Plan</CardTitle>
          <CardDescription>For growing organizations</CardDescription>
          <div className="mt-4">
            {appliedCoupon ? (
              <div>
                <span className="text-2xl text-muted-foreground line-through">₹{BASE_PRICE.toLocaleString()}</span>
                <span className="text-4xl font-bold text-green-600 ml-2">₹{calculateDiscountedPrice().toLocaleString()}</span>
                <span className="text-muted-foreground">/month</span>
                {appliedCoupon.duration_months > 0 && (
                  <p className="text-sm text-green-600 mt-1">
                    Discount applies for {appliedCoupon.duration_months} month(s)
                  </p>
                )}
              </div>
            ) : (
              <>
                <span className="text-4xl font-bold">₹{BASE_PRICE.toLocaleString()}</span>
                <span className="text-muted-foreground">/month</span>
              </>
            )}
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <ul className="space-y-2">
            <li className="flex items-center">
              <Check className="h-4 w-4 mr-2 text-green-500" />
              <span className="text-sm">Unlimited team members</span>
            </li>
            <li className="flex items-center">
              <Check className="h-4 w-4 mr-2 text-green-500" />
              <span className="text-sm">Unlimited workspaces</span>
            </li>
            <li className="flex items-center">
              <Check className="h-4 w-4 mr-2 text-green-500" />
              <span className="text-sm">10GB storage</span>
            </li>
            <li className="flex items-center">
              <Check className="h-4 w-4 mr-2 text-green-500" />
              <span className="text-sm">Advanced analytics</span>
            </li>
            <li className="flex items-center">
              <Check className="h-4 w-4 mr-2 text-green-500" />
              <span className="text-sm">Priority support</span>
            </li>
          </ul>

          {/* Coupon Input - Only show if not on Pro plan */}
          {currentPlan !== 'pro' && (
            <div className="space-y-2 pt-2 border-t">
              <div className="flex items-center gap-2">
                <Tag className="h-4 w-4 text-muted-foreground" />
                <span className="text-sm font-medium">Have a coupon?</span>
              </div>
              {appliedCoupon ? (
                <div className="flex items-center justify-between p-2 bg-green-50 dark:bg-green-950 rounded-md">
                  <div className="flex items-center gap-2">
                    <Check className="h-4 w-4 text-green-600" />
                    <span className="text-sm font-mono font-bold text-green-600">{appliedCoupon.code}</span>
                    <span className="text-sm text-green-600">
                      ({appliedCoupon.discount_type === 'percentage' 
                        ? `${appliedCoupon.discount_value}% off` 
                        : `₹${appliedCoupon.discount_value} off`})
                    </span>
                  </div>
                  <Button variant="ghost" size="sm" onClick={removeCoupon}>
                    <X className="h-4 w-4" />
                  </Button>
                </div>
              ) : (
                <div className="flex gap-2">
                  <Input
                    placeholder="Enter coupon code"
                    value={couponCode}
                    onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                    className="font-mono"
                  />
                  <Button 
                    variant="outline" 
                    onClick={validateCoupon}
                    disabled={validatingCoupon}
                  >
                    {validatingCoupon ? <Loader2 className="h-4 w-4 animate-spin" /> : "Apply"}
                  </Button>
                </div>
              )}
            </div>
          )}

          {currentPlan === 'pro' ? (
            <Button 
              variant="destructive" 
              className="w-full"
              onClick={handleCancelSubscription}
              disabled={loading}
            >
              {loading ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Cancelling...
                </>
              ) : (
                'Cancel Subscription'
              )}
            </Button>
          ) : (
            <Button 
              className="w-full"
              onClick={handleSubscribe}
              disabled={loading}
            >
              {loading ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Processing...
                </>
              ) : (
                appliedCoupon 
                  ? `Upgrade for ₹${calculateDiscountedPrice().toLocaleString()}/mo`
                  : 'Upgrade to Pro'
              )}
            </Button>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
