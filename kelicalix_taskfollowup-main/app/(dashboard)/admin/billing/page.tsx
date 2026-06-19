"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { useAuth } from "@/components/auth-provider"
import { RazorpayCheckout } from "@/components/razorpay-checkout"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Progress } from "@/components/ui/progress"
import { Separator } from "@/components/ui/separator"
import { 
  Loader2, 
  Check, 
  Crown, 
  Users, 
  FolderKanban, 
  HardDrive, 
  BarChart3, 
  Paperclip, 
  Shield, 
  Clock,
  AlertCircle,
  CreditCard,
  Calendar,
  Receipt,
  ArrowUpRight
} from "lucide-react"
import { getSupabaseClient } from "@/lib/supabase"
import { format } from "date-fns"

interface UsageStats {
  members: number
  workspaces: number
  storage: number // in MB
}

interface PlanLimits {
  members: number
  workspaces: number
  storage: number // in MB
}

const FREE_LIMITS: PlanLimits = { members: 5, workspaces: 3, storage: 100 }
const PRO_LIMITS: PlanLimits = { members: -1, workspaces: -1, storage: 10240 } // -1 = unlimited

export default function BillingPage() {
  const router = useRouter()
  const { user, userProfile, loading: authLoading } = useAuth()
  const [org, setOrg] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const [usage, setUsage] = useState<UsageStats>({ members: 0, workspaces: 0, storage: 0 })

  useEffect(() => {
    if (authLoading) return

    if (!user) {
      router.push('/login')
      return
    }

    loadOrgData()
  }, [user, authLoading, router])

  const loadOrgData = async () => {
    try {
      const supabase = getSupabaseClient()
      
      const currentOrgId = localStorage.getItem('current_org_id')
      
      if (!currentOrgId) {
        router.push('/org-select')
        return
      }

      const { data: membership } = await supabase
        .from('org_members' as any)
        .select('org_id, role')
        .eq('user_id' as any, user?.id as any)
        .eq('org_id' as any, currentOrgId)
        .single()

      if (!membership) {
        router.push('/onboarding')
        return
      }

      if (!['owner', 'admin'].includes((membership as any).role)) {
        router.push('/home')
        return
      }

      const { data: orgData } = await supabase
        .from('orgs' as any)
        .select('*')
        .eq('id' as any, currentOrgId)
        .single()

      setOrg(orgData)

      // Load usage stats
      const { count: memberCount } = await supabase
        .from('org_members' as any)
        .select('*', { count: 'exact', head: true })
        .eq('org_id' as any, currentOrgId)

      const { count: workspaceCount } = await supabase
        .from('workspaces' as any)
        .select('*', { count: 'exact', head: true })
        .eq('org_id' as any, currentOrgId)

      // Estimate storage (simplified - in production you'd track actual file sizes)
      const { count: attachmentCount } = await supabase
        .from('attachments' as any)
        .select('*', { count: 'exact', head: true })

      setUsage({
        members: memberCount || 0,
        workspaces: workspaceCount || 0,
        storage: (attachmentCount || 0) * 0.5, // Rough estimate: 0.5MB per attachment
      })
    } catch (error) {
      console.error('Error loading org data:', error)
    } finally {
      setLoading(false)
    }
  }

  if (authLoading || loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    )
  }

  if (!org) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <p className="text-muted-foreground">Organization not found</p>
      </div>
    )
  }

  const isPro = org.plan === 'pro'
  const limits = isPro ? PRO_LIMITS : FREE_LIMITS

  const getUsagePercent = (current: number, limit: number) => {
    if (limit === -1) return 0 // Unlimited
    return Math.min((current / limit) * 100, 100)
  }

  const isNearLimit = (current: number, limit: number) => {
    if (limit === -1) return false
    return current >= limit * 0.8
  }

  return (
    <div className="max-w-5xl mx-auto p-6 space-y-8">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Billing & Subscription</h1>
        <p className="text-sm text-muted-foreground mt-0.5">
          Manage your organization&apos;s plan and billing
        </p>
      </div>

      {/* Current Plan Card */}
      <Card className={`shadow-sm ${isPro ? "border-primary/30" : ""}`}>
        <CardHeader className="pb-4">
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-3">
              <div className={`p-2.5 rounded-xl ${isPro ? "bg-primary/10" : "bg-muted"}`}>
                {isPro ? <Crown className="h-6 w-6 text-primary" /> : <Users className="h-6 w-6 text-muted-foreground" />}
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <CardTitle className="text-xl">{isPro ? 'Pro' : 'Free'} Plan</CardTitle>
                  {isPro && <Badge className="bg-primary/15 text-primary border-primary/20 text-[10px]">Active</Badge>}
                </div>
                <CardDescription className="text-xs mt-0.5">
                  {isPro 
                    ? "Unlimited features for growing organizations" 
                    : "Basic features for small teams"}
                </CardDescription>
              </div>
            </div>
            <div className="text-right">
              <div className="text-2xl font-bold tracking-tight">
                {isPro ? '₹2,499' : '₹0'}
                <span className="text-xs font-normal text-muted-foreground">/month</span>
              </div>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {isPro && org.razorpay_subscription_id && (
            <div className="flex flex-wrap gap-5 text-xs rounded-xl bg-muted/30 p-3">
              <div className="flex items-center gap-1.5">
                <Calendar className="h-3.5 w-3.5 text-muted-foreground" />
                <span className="text-muted-foreground">Next billing:</span>
                <span className="font-medium">
                  {org.subscription_end_date 
                    ? format(new Date(org.subscription_end_date), 'MMM d, yyyy')
                    : 'N/A'}
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <CreditCard className="h-3.5 w-3.5 text-muted-foreground" />
                <span className="text-muted-foreground">Subscription ID:</span>
                <span className="font-mono text-[10px]">{org.razorpay_subscription_id}</span>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Usage Stats */}
      <div className="space-y-4">
        <h2 className="text-lg font-semibold tracking-tight">Current Usage</h2>
        <div className="grid md:grid-cols-3 gap-4">
          {[
            {
              icon: <Users className="h-4 w-4" />,
              label: "Team Members",
              value: usage.members,
              limit: limits.members,
              color: "text-blue-500",
              bg: "bg-blue-500/10",
            },
            {
              icon: <FolderKanban className="h-4 w-4" />,
              label: "Workspaces",
              value: usage.workspaces,
              limit: limits.workspaces,
              color: "text-violet-500",
              bg: "bg-violet-500/10",
            },
            {
              icon: <HardDrive className="h-4 w-4" />,
              label: "Storage",
              value: usage.storage,
              limit: limits.storage,
              isStorage: true,
              color: "text-emerald-500",
              bg: "bg-emerald-500/10",
            },
          ].map((item) => (
            <Card key={item.label} className="shadow-sm">
              <CardContent className="p-5">
                <div className="flex items-center justify-between mb-3">
                  <div className={`p-2 rounded-lg ${item.bg} ${item.color}`}>{item.icon}</div>
                  {isNearLimit(item.value, item.limit) && item.limit !== -1 && (
                    <AlertCircle className="h-4 w-4 text-amber-500" />
                  )}
                </div>
                <div className="text-xl font-bold tracking-tight mb-1">
                  {item.isStorage ? `${item.value.toFixed(1)} MB` : item.value}
                  <span className="text-xs font-normal text-muted-foreground ml-1">
                    / {item.limit === -1 ? 'Unlimited' : item.isStorage ? (item.limit >= 1024 ? `${(item.limit / 1024).toFixed(0)} GB` : `${item.limit} MB`) : item.limit}
                  </span>
                </div>
                <span className="text-xs text-muted-foreground">{item.label}</span>
                {item.limit !== -1 && (
                  <Progress 
                    value={getUsagePercent(item.value, item.limit)} 
                    className={`h-1.5 mt-2 ${isNearLimit(item.value, item.limit) ? '[&>div]:bg-amber-500' : ''}`}
                  />
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      </div>

      {/* Plan Comparison */}
      <div className="space-y-4">
        <h2 className="text-lg font-semibold tracking-tight">
          {isPro ? 'Your Plan Features' : 'Upgrade to Pro'}
        </h2>
        <RazorpayCheckout orgId={org.id} currentPlan={org.plan} />
      </div>

      {/* Plan Features Comparison */}
      <Card className="shadow-sm">
        <CardHeader className="pb-4">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-primary/10">
              <BarChart3 className="h-5 w-5 text-primary" />
            </div>
            <CardTitle className="text-lg">Plan Features Comparison</CardTitle>
          </div>
        </CardHeader>
        <CardContent>
          <div className="grid md:grid-cols-2 gap-8">
            <div className={`rounded-xl p-5 ${!isPro ? 'bg-muted/30 border' : ''}`}>
              <h3 className="font-semibold text-sm mb-4 flex items-center gap-2">
                Free Plan
                {!isPro && <Badge variant="outline" className="text-[10px]">Current</Badge>}
              </h3>
              <ul className="space-y-2.5">
                <FeatureItem included text="Up to 5 team members" />
                <FeatureItem included text="3 workspaces" />
                <FeatureItem included text="100 MB storage" />
                <FeatureItem included text="Basic task management" />
                <FeatureItem included text="Calendar views" />
                <FeatureItem included text="Email support" />
                <FeatureItem included={false} text="Advanced analytics" />
                <FeatureItem included={false} text="File attachments" />
                <FeatureItem included={false} text="Custom roles" />
                <FeatureItem included={false} text="Audit logs" />
              </ul>
            </div>

            <div className={`rounded-xl p-5 ${isPro ? 'bg-primary/5 border border-primary/20' : ''}`}>
              <h3 className="font-semibold text-sm mb-4 flex items-center gap-2">
                <Crown className="h-4 w-4 text-primary" />
                Pro Plan
                {isPro && <Badge className="bg-primary/15 text-primary border-primary/20 text-[10px]">Current</Badge>}
              </h3>
              <ul className="space-y-2.5">
                <FeatureItem included text="Unlimited team members" highlight />
                <FeatureItem included text="Unlimited workspaces" highlight />
                <FeatureItem included text="10 GB storage" highlight />
                <FeatureItem included text="Basic task management" />
                <FeatureItem included text="Calendar views" />
                <FeatureItem included text="Priority support" highlight />
                <FeatureItem included text="Advanced analytics" highlight />
                <FeatureItem included text="File attachments" highlight />
                <FeatureItem included text="Custom roles & permissions" highlight />
                <FeatureItem included text="Audit logs" highlight />
              </ul>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Billing History (placeholder) */}
      {isPro && (
        <Card className="shadow-sm">
          <CardHeader className="pb-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-lg bg-muted">
                  <Receipt className="h-5 w-5 text-muted-foreground" />
                </div>
                <CardTitle className="text-lg">Billing History</CardTitle>
              </div>
              <Button variant="outline" size="sm" className="text-xs h-8">
                <Receipt className="h-3.5 w-3.5 mr-1.5" />
                Download All
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-center py-10 text-muted-foreground">
              <Receipt className="h-10 w-10 mx-auto mb-3 opacity-20" />
              <p className="text-sm">Billing history will appear here after your first payment</p>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Help Section */}
      <Card className="shadow-sm bg-muted/20">
        <CardContent className="py-5">
          <div className="flex flex-col md:flex-row items-center justify-between gap-4">
            <div>
              <h3 className="font-semibold text-sm mb-0.5">Need help with billing?</h3>
              <p className="text-xs text-muted-foreground">
                Contact our support team for any billing questions or issues.
              </p>
            </div>
            <Button variant="outline" size="sm" className="text-xs h-9" asChild>
              <a href="/contact">
                Contact Support
                <ArrowUpRight className="h-3.5 w-3.5 ml-1.5" />
              </a>
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}

function FeatureItem({ included, text, highlight }: { included: boolean; text: string; highlight?: boolean }) {
  return (
    <li className={`flex items-center gap-2 text-sm ${!included ? 'text-muted-foreground' : ''}`}>
      {included ? (
        <Check className={`h-4 w-4 ${highlight ? 'text-primary' : 'text-green-500'}`} />
      ) : (
        <span className="h-4 w-4 flex items-center justify-center text-muted-foreground">—</span>
      )}
      <span className={highlight ? 'font-medium' : ''}>{text}</span>
    </li>
  )
}
