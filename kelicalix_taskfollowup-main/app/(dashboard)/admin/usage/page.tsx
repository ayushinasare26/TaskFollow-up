"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { useAuth } from "@/components/auth-provider"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Progress } from "@/components/ui/progress"
import { Loader2, Users, FolderKanban, HardDrive, BarChart3 } from "lucide-react"
import { getSupabaseClient } from "@/lib/supabase"

export default function UsagePage() {
  const router = useRouter()
  const { user, loading: authLoading } = useAuth()
  const [org, setOrg] = useState<any>(null)
  const [limits, setLimits] = useState<any>(null)
  const [usage, setUsage] = useState<any>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (authLoading) return

    if (!user) {
      router.push('/login')
      return
    }

    loadData()
  }, [user, authLoading, router])

  const loadData = async () => {
    try {
      const supabase = getSupabaseClient()
      const currentOrgId = localStorage.getItem('current_org_id')

      if (!currentOrgId) {
        router.push('/org-select')
        return
      }

      // Check if user is owner or admin
      const { data: membership } = await supabase
        .from('org_members' as any)
        .select('org_id, role')
        .eq('user_id' as any, user?.id)
        .eq('org_id' as any, currentOrgId)
        .single()

      if (!membership || !['owner', 'admin'].includes((membership as any).role)) {
        router.push('/home')
        return
      }

      // Get org details
      const { data: orgData } = await supabase
        .from('orgs' as any)
        .select('*')
        .eq('id' as any, currentOrgId)
        .single()

      // Get org limits
      const { data: limitsData } = await supabase
        .from('org_limits' as any)
        .select('*')
        .eq('org_id' as any, currentOrgId)
        .single()

      // Get org usage
      const { data: usageData } = await supabase
        .from('org_usage' as any)
        .select('*')
        .eq('org_id' as any, currentOrgId)
        .single()

      // Count actual members
      const { count: memberCount } = await supabase
        .from('org_members' as any)
        .select('*', { count: 'exact', head: true })
        .eq('org_id' as any, currentOrgId)

      // Count actual workspaces
      const { count: workspaceCount } = await supabase
        .from('workspaces' as any)
        .select('*', { count: 'exact', head: true })
        .eq('org_id' as any, currentOrgId)

      setOrg(orgData)
      setLimits(limitsData)
      setUsage({
        ...usageData,
        seats_used: memberCount || (usageData as any)?.seats_used || 0,
        workspaces_used: workspaceCount || 0,
      })
    } catch (error) {
      console.error('Error loading data:', error)
    } finally {
      setLoading(false)
    }
  }

  if (authLoading || loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <Loader2 className="h-8 w-8 animate-spin" />
      </div>
    )
  }

  if (!org) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <p>Organization not found</p>
      </div>
    )
  }

  const isPro = org.plan === 'pro'
  const maxSeats = limits?.max_seats || (isPro ? 999 : 5)
  const maxWorkspaces = limits?.max_workspaces || (isPro ? 999 : 3)
  const maxStorageMb = limits?.max_storage_mb || (isPro ? 10240 : 100)
  
  const seatsUsed = usage?.seats_used || 0
  const workspacesUsed = usage?.workspaces_used || 0
  const storageMbUsed = usage?.storage_mb_used || 0

  const seatsPercent = Math.min((seatsUsed / maxSeats) * 100, 100)
  const workspacesPercent = Math.min((workspacesUsed / maxWorkspaces) * 100, 100)
  const storagePercent = Math.min((storageMbUsed / maxStorageMb) * 100, 100)

  return (
    <div className="max-w-4xl mx-auto p-6 space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Usage & Limits</h1>
        <p className="text-sm text-muted-foreground mt-0.5">
          Monitor your organization&apos;s resource usage
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        {[
          {
            icon: <Users className="h-4 w-4" />,
            label: "Members",
            value: `${seatsUsed} / ${isPro ? '∞' : maxSeats}`,
            percent: isPro ? 10 : seatsPercent,
            desc: isPro ? 'Unlimited members' : `${maxSeats - seatsUsed} seats remaining`,
            color: "text-blue-500",
            bg: "bg-blue-500/10",
          },
          {
            icon: <FolderKanban className="h-4 w-4" />,
            label: "Workspaces",
            value: `${workspacesUsed} / ${isPro ? '∞' : maxWorkspaces}`,
            percent: isPro ? 10 : workspacesPercent,
            desc: isPro ? 'Unlimited workspaces' : `${maxWorkspaces - workspacesUsed} remaining`,
            color: "text-violet-500",
            bg: "bg-violet-500/10",
          },
          {
            icon: <HardDrive className="h-4 w-4" />,
            label: "Storage",
            value: `${storageMbUsed} MB / ${isPro ? '10 GB' : `${maxStorageMb} MB`}`,
            percent: storagePercent,
            desc: isPro ? `${(10240 - storageMbUsed).toFixed(0)} MB remaining` : `${maxStorageMb - storageMbUsed} MB remaining`,
            color: "text-emerald-500",
            bg: "bg-emerald-500/10",
          },
        ].map((item) => (
          <Card key={item.label} className="shadow-sm hover:shadow-md transition-shadow">
            <CardContent className="p-5">
              <div className="flex items-center justify-between mb-3">
                <div className={`p-2 rounded-lg ${item.bg} ${item.color}`}>{item.icon}</div>
                <span className="text-xs font-medium text-muted-foreground">{item.label}</span>
              </div>
              <div className={`text-2xl font-bold tracking-tight mb-2 ${item.color}`}>
                {item.value}
              </div>
              <Progress value={item.percent} className="h-1.5 mb-2" />
              <p className="text-[10px] text-muted-foreground">{item.desc}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Plan Info */}
      <Card className="shadow-sm">
        <CardHeader className="pb-4">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-primary/10">
              <BarChart3 className="h-5 w-5 text-primary" />
            </div>
            <div>
              <CardTitle className="text-lg">Current Plan: {isPro ? 'Pro' : 'Free'}</CardTitle>
              <CardDescription>
                {isPro 
                  ? 'You have access to all premium features'
                  : 'Upgrade to Pro for unlimited members, workspaces, and more storage'
                }
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="grid gap-6 md:grid-cols-2">
            <div>
              <h4 className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-3">Your Plan Includes</h4>
              <div className="space-y-2">
                {[
                  `${isPro ? 'Unlimited' : maxSeats} team members`,
                  `${isPro ? 'Unlimited' : maxWorkspaces} workspaces`,
                  `${isPro ? '10 GB' : `${maxStorageMb} MB`} storage`,
                  `${isPro ? 'Priority support' : 'Community support'}`,
                ].map((feature, i) => (
                  <div key={i} className="flex items-center gap-2 text-sm">
                    <div className="w-1.5 h-1.5 rounded-full bg-primary" />
                    {feature}
                  </div>
                ))}
              </div>
            </div>
            {!isPro && (
              <div className="flex items-center justify-center">
                <a 
                  href="/admin/billing" 
                  className="inline-flex items-center justify-center rounded-xl bg-primary px-6 py-2.5 text-sm font-medium text-primary-foreground hover:bg-primary/90 shadow-sm transition-colors"
                >
                  Upgrade to Pro
                </a>
              </div>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
