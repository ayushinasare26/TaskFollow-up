"use client"

import { useEffect, useState } from "react"
import dynamic from "next/dynamic"
import { useRouter } from "next/navigation"
import Link from "next/link"
import { useAuth } from "@/components/auth-provider"
import { getSupabaseClient } from "@/lib/supabase"
import { Button } from "@/components/ui/button"
import { Building2, Plus, Clock, Loader2, LogOut, RefreshCw, ChevronRight } from "lucide-react"

const AuthScene = dynamic(() => import("@/components/three/auth-scene").then((m) => ({ default: m.AuthScene })), { ssr: false })

interface Organization {
  id: string
  name: string
  plan: string
  role: string
}

export default function OrgSelectPage() {
  const router = useRouter()
  const { user, loading: authLoading, forceLogout } = useAuth()
  const [organizations, setOrganizations] = useState<Organization[]>([])
  const [loading, setLoading] = useState(true)
  const [showEmergencyOptions, setShowEmergencyOptions] = useState(false)

  useEffect(() => {
    if (authLoading || loading) {
      const timer = setTimeout(() => setShowEmergencyOptions(true), 5000)
      return () => clearTimeout(timer)
    } else {
      setShowEmergencyOptions(false)
    }
  }, [authLoading, loading])

  useEffect(() => {
    if (authLoading) return
    if (!user) { router.push("/login"); return }
    const timeout = setTimeout(() => { console.warn('Org-select: Loading timeout'); setLoading(false) }, 8000)
    loadOrganizations()
    return () => clearTimeout(timeout)
  }, [user, authLoading, router])

  const loadOrganizations = async () => {
    try {
      const supabase = getSupabaseClient()
      const { data: memberships, error } = await supabase
        .from("org_members" as any)
        .select(`org_id, role, orgs:org_id (id, name, plan)`)
        .eq("user_id" as any, user?.id as any)

      if (error) { console.error("Error loading organizations:", error); setOrganizations([]); return }

      const orgs: Organization[] = (memberships as any[])?.map((m: any) => ({
        id: m.orgs?.id || m.org_id,
        name: m.orgs?.name || "Unknown",
        plan: m.orgs?.plan || "free",
        role: m.role,
      })).filter((o: Organization) => o.id) || []

      setOrganizations(orgs)
      if (orgs.length === 1) selectOrganization(orgs[0])
    } catch (error) { console.error("Error:", error) }
    finally { setLoading(false) }
  }

  const selectOrganization = (org: Organization) => {
    if (typeof window !== "undefined") {
      localStorage.setItem("current_org_id", org.id)
      localStorage.setItem("current_org", JSON.stringify(org))
      window.dispatchEvent(new Event('org:changed'))
    }
    router.push("/home")
  }

  const planColors: Record<string, string> = {
    free: "text-white/40",
    pro: "text-[#2997ff]",
    enterprise: "text-amber-400",
  }

  // Loading state
  if (authLoading || loading) {
    return (
      <div className="relative flex min-h-screen flex-col items-center justify-center bg-black overflow-hidden">
        <AuthScene />
        <div className="absolute inset-0 bg-gradient-to-b from-black/40 via-transparent to-black/60 z-[1]" />
        <div className="relative z-10 flex flex-col items-center gap-4">
          <Loader2 className="h-6 w-6 animate-spin text-[#2997ff]" />
          <p className="text-xs text-white/30">Loading your organizations...</p>

          {showEmergencyOptions && (
            <div className="mt-4 flex flex-col items-center gap-3 p-4 rounded-2xl bg-white/[0.03] border border-white/[0.08] backdrop-blur-xl">
              <p className="text-[10px] text-white/25">Taking too long?</p>
              <div className="flex gap-2">
                <Button variant="outline" size="sm" onClick={() => window.location.reload()} className="rounded-lg text-[10px] h-8 border-white/10 text-white/40 hover:text-white hover:bg-white/5">
                  <RefreshCw className="h-3 w-3 mr-1.5" /> Refresh
                </Button>
                <Button size="sm" onClick={forceLogout} className="rounded-lg text-[10px] h-8 bg-red-500/10 text-red-400 hover:bg-red-500/20 border-0">
                  <LogOut className="h-3 w-3 mr-1.5" /> Logout
                </Button>
              </div>
            </div>
          )}
        </div>
      </div>
    )
  }

  // No organizations
  if (organizations.length === 0) {
    return (
      <div className="relative flex min-h-screen items-center justify-center bg-black overflow-hidden p-4">
        <AuthScene />
        <div className="absolute inset-0 bg-gradient-to-b from-black/40 via-transparent to-black/60 z-[1]" />
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[600px] h-[400px] bg-[#2997ff]/[0.04] rounded-full blur-[160px] z-[1]" />

        <div className="relative z-10 w-full max-w-[440px]">
          <div className="rounded-2xl bg-white/[0.03] border border-white/[0.08] backdrop-blur-xl p-8 shadow-[0_0_80px_rgba(41,151,255,0.06)]">
            <div className="text-center mb-8">
              <div className="w-14 h-14 rounded-2xl bg-[#2997ff]/10 flex items-center justify-center mx-auto mb-5">
                <Building2 className="h-7 w-7 text-[#2997ff]" />
              </div>
              <h1 className="text-xl font-bold text-white tracking-tight mb-2">Welcome to TaskFollowUp!</h1>
              <p className="text-xs text-white/30">You&apos;re not part of any organization yet.</p>
            </div>

            <Link href="/onboarding" className="block mb-4">
              <Button className="w-full h-11 rounded-xl bg-[#2997ff] hover:bg-[#0071e3] text-white border-0 font-medium text-sm shadow-[0_0_30px_rgba(41,151,255,0.25)]">
                <Plus className="h-4 w-4 mr-2" /> Create Your Organization
              </Button>
            </Link>

            <div className="relative my-6">
              <div className="absolute inset-0 flex items-center"><div className="w-full border-t border-white/[0.06]" /></div>
              <div className="relative flex justify-center"><span className="px-3 text-[10px] text-white/15 bg-black">or</span></div>
            </div>

            <div className="rounded-xl border border-dashed border-white/[0.08] p-5 text-center mb-6">
              <Clock className="mx-auto mb-2 h-6 w-6 text-white/15" />
              <p className="text-[11px] text-white/25">
                Waiting for an invitation? Check your email for an invite link from an organization admin.
              </p>
            </div>

            <div className="flex items-center justify-center gap-3">
              <Button variant="ghost" size="sm" onClick={() => loadOrganizations()} className="text-[10px] h-8 text-white/25 hover:text-white/50">
                <RefreshCw className="h-3 w-3 mr-1.5" /> Refresh
              </Button>
              <Button variant="ghost" size="sm" onClick={forceLogout} className="text-[10px] h-8 text-red-400/50 hover:text-red-400">
                <LogOut className="h-3 w-3 mr-1.5" /> Sign out
              </Button>
            </div>
          </div>
        </div>
      </div>
    )
  }

  // Multiple organizations - show picker
  return (
    <div className="relative flex min-h-screen items-center justify-center bg-black overflow-hidden p-4">
      <AuthScene />
      <div className="absolute inset-0 bg-gradient-to-b from-black/40 via-transparent to-black/60 z-[1]" />
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[600px] h-[400px] bg-[#2997ff]/[0.04] rounded-full blur-[160px] z-[1]" />

      <div className="relative z-10 w-full max-w-[440px]">
        <div className="rounded-2xl bg-white/[0.03] border border-white/[0.08] backdrop-blur-xl p-8 shadow-[0_0_80px_rgba(41,151,255,0.06)]">
          <div className="text-center mb-8">
            <h1 className="text-xl font-bold text-white tracking-tight mb-1">Select Organization</h1>
            <p className="text-xs text-white/30">Choose which organization to access</p>
          </div>

          <div className="space-y-2 mb-6">
            {organizations.map((org) => (
              <button
                key={org.id}
                onClick={() => selectOrganization(org)}
                className="w-full rounded-xl border border-white/[0.06] bg-white/[0.02] p-4 text-left transition-all hover:bg-white/[0.05] hover:border-[#2997ff]/30 group"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#2997ff]/10">
                      <Building2 className="h-5 w-5 text-[#2997ff]" />
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-white">{org.name}</p>
                      <p className="text-[10px] text-white/25 capitalize">
                        {org.role} <span className="mx-1 text-white/10">•</span> <span className={planColors[org.plan] || "text-white/40"}>{org.plan} plan</span>
                      </p>
                    </div>
                  </div>
                  <ChevronRight className="h-4 w-4 text-white/10 group-hover:text-[#2997ff] transition-colors" />
                </div>
              </button>
            ))}
          </div>

          <div className="space-y-2 pt-4 border-t border-white/[0.04]">
            <Link href="/onboarding" className="block">
              <Button variant="outline" className="w-full h-10 rounded-xl border-white/[0.08] text-white/40 hover:text-white hover:bg-white/[0.04] text-xs">
                <Plus className="h-3.5 w-3.5 mr-1.5" /> Create New Organization
              </Button>
            </Link>
            <Button variant="ghost" onClick={forceLogout} className="w-full h-9 rounded-xl text-[10px] text-red-400/40 hover:text-red-400 hover:bg-red-500/5">
              <LogOut className="h-3 w-3 mr-1.5" /> Sign out
            </Button>
          </div>
        </div>
      </div>
    </div>
  )
}
