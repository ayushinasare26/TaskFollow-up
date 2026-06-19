"use client"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import Image from "next/image"
import dynamic from "next/dynamic"
import { Loader2, Building2, Globe, ArrowRight, CheckCircle2 } from "lucide-react"
import { useAuth } from "@/components/auth-provider"
import { PlatformTutorial } from "@/components/platform-tutorial"

const OnboardingScene = dynamic(
  () => import("@/components/three/onboarding-scene").then((m) => ({ default: m.OnboardingScene })),
  { ssr: false }
)

export default function OnboardingPage() {
  const router = useRouter()
  const { user, loading } = useAuth()
  const [showTutorial, setShowTutorial] = useState(true)
  const [orgName, setOrgName] = useState("")
  const [domain, setDomain] = useState("")
  const [restrictDomain, setRestrictDomain] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState(false)

  useEffect(() => {
    // Check if user has already seen the tutorial
    const seen = localStorage.getItem("tutorial_completed")
    if (seen === "true") {
      setShowTutorial(false)
    }
  }, [])

  if (!loading && !user) {
    if (typeof window !== "undefined") router.replace("/login")
    return null
  }

  const handleTutorialComplete = () => {
    localStorage.setItem("tutorial_completed", "true")
    setShowTutorial(false)
  }

  const handleTutorialSkip = () => {
    localStorage.setItem("tutorial_completed", "true")
    setShowTutorial(false)
  }

  const submit = async () => {
    setError(null)
    if (!orgName.trim()) {
      setError("Please enter organization name")
      return
    }
    if (restrictDomain && !domain.trim()) {
      setError("Please enter a domain for restriction")
      return
    }
    setSubmitting(true)
    try {
      const { getSupabaseClient } = await import("@/lib/supabase")
      const supabase = getSupabaseClient()
      const { data: { session } } = await supabase.auth.getSession()

      if (!session) {
        throw new Error("Please log in first")
      }

      const res = await fetch("/api/onboarding", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${session.access_token}`
        },
        body: JSON.stringify({
          orgName: orgName.trim(),
          domain: domain.trim().toLowerCase() || null,
          domainRestrictionEnabled: restrictDomain,
        }),
      })
      const data = await res.json()
      if (!res.ok) {
        throw new Error(data?.error || "Failed to create organization")
      }

      if (data.orgId) {
        localStorage.setItem("current_org_id", data.orgId)
        localStorage.setItem("current_org", JSON.stringify({
          id: data.orgId,
          name: orgName.trim(),
          plan: "free",
          role: "owner"
        }))
        window.dispatchEvent(new Event('org:changed'))
      }

      setSuccess(true)
      setTimeout(() => router.replace("/home"), 1500)
    } catch (e: any) {
      setError(e.message)
    } finally {
      setSubmitting(false)
    }
  }

  // Show tutorial first
  if (showTutorial) {
    return (
      <PlatformTutorial
        onComplete={handleTutorialComplete}
        onSkip={handleTutorialSkip}
      />
    )
  }

  const inputClass =
    "w-full h-12 px-4 rounded-xl bg-white/[0.06] border border-white/[0.1] text-sm text-white placeholder:text-white/25 focus:outline-none focus:border-[#2997ff]/40 focus:bg-white/[0.08] transition-all"
  const labelClass = "block text-xs font-medium text-white/50 mb-2"

  // Show org creation form
  return (
    <div className="relative flex min-h-screen w-full items-center justify-center bg-black overflow-hidden">
      {/* 3D Background */}
      <OnboardingScene />

      {/* Gradient overlays */}
      <div className="absolute inset-0 bg-gradient-to-b from-black/40 via-transparent to-black/60 z-[1]" />
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[600px] h-[400px] bg-[#2997ff]/[0.04] rounded-full blur-[160px] z-[1]" />

      {/* Form Card */}
      <div className="relative z-10 w-full max-w-[460px] mx-4">
        {/* Logo */}
        <div className="flex justify-center mb-8">
          <div className="flex items-center gap-3">
            <Image src="/kelicalix-logo.png" alt="TaskFollowUp" width={40} height={40} className="rounded-xl" />
            <span className="text-lg font-semibold text-white">TaskFollowUp</span>
          </div>
        </div>

        {/* Success state */}
        {success ? (
          <div className="rounded-2xl bg-white/[0.03] border border-white/[0.08] backdrop-blur-xl p-10 shadow-[0_0_80px_rgba(41,151,255,0.06)] text-center">
            <div className="w-16 h-16 rounded-full bg-emerald-500/15 flex items-center justify-center mx-auto mb-5">
              <CheckCircle2 className="w-8 h-8 text-emerald-400" />
            </div>
            <h2 className="text-xl font-bold text-white mb-2">Organization Created!</h2>
            <p className="text-xs text-white/30">Redirecting you to your dashboard...</p>
            <Loader2 className="w-4 h-4 animate-spin text-[#2997ff] mx-auto mt-4" />
          </div>
        ) : (
          <div className="rounded-2xl bg-white/[0.03] border border-white/[0.08] backdrop-blur-xl p-8 shadow-[0_0_80px_rgba(41,151,255,0.06)]">
            {/* Header */}
            <div className="text-center mb-8">
              <div className="inline-flex p-3 rounded-2xl bg-[#2997ff]/10 mb-4">
                <Building2 className="w-6 h-6 text-[#2997ff]" />
              </div>
              <h1 className="text-2xl font-bold text-white tracking-tight mb-1">
                Set up your organization
              </h1>
              <p className="text-xs text-white/30">
                Create your workspace to start collaborating with your team
              </p>
            </div>

            {/* Form */}
            <div className="space-y-5">
              {error && (
                <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/20 text-xs text-red-400">
                  {error}
                </div>
              )}

              <div>
                <label className={labelClass}>Organization Name</label>
                <input
                  type="text"
                  placeholder="e.g. Horizon College"
                  value={orgName}
                  onChange={(e) => setOrgName(e.target.value)}
                  className={inputClass}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault()
                      submit()
                    }
                  }}
                  autoFocus
                />
              </div>

              {/* Domain restriction toggle */}
              <div className="space-y-3">
                <button
                  type="button"
                  onClick={() => setRestrictDomain(!restrictDomain)}
                  className={`w-full flex items-center gap-3 p-3.5 rounded-xl border transition-all text-left ${
                    restrictDomain
                      ? "bg-[#2997ff]/10 border-[#2997ff]/30"
                      : "bg-white/[0.02] border-white/[0.06] hover:bg-white/[0.04]"
                  }`}
                >
                  <div className={`w-5 h-5 rounded-md border-2 flex items-center justify-center transition-all ${
                    restrictDomain ? "border-[#2997ff] bg-[#2997ff]" : "border-white/20"
                  }`}>
                    {restrictDomain && <CheckCircle2 className="w-3 h-3 text-white" />}
                  </div>
                  <div>
                    <div className="text-xs font-medium text-white/70">Restrict email domain</div>
                    <div className="text-[10px] text-white/25 mt-0.5">Only allow invitations from a specific domain</div>
                  </div>
                </button>

                {restrictDomain && (
                  <div className="animate-fade-in-up">
                    <label className={labelClass}>
                      <Globe className="w-3 h-3 inline mr-1.5" />
                      Allowed Domain
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. horizon.edu"
                      value={domain}
                      onChange={(e) => setDomain(e.target.value)}
                      className={inputClass}
                    />
                    <p className="text-[10px] text-white/15 mt-2">
                      Only users with this email domain can be invited. You can change this later in settings.
                    </p>
                  </div>
                )}
              </div>

              <button
                onClick={submit}
                disabled={submitting || !orgName.trim()}
                className="w-full h-12 rounded-xl bg-[#2997ff] hover:bg-[#0071e3] text-white border-0 font-medium text-sm shadow-[0_0_30px_rgba(41,151,255,0.25)] transition-all disabled:opacity-50 flex items-center justify-center gap-2"
              >
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Creating...
                  </>
                ) : (
                  <>
                    Create Organization
                    <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </button>
            </div>
          </div>
        )}

        {/* Footer */}
        <p className="text-center text-[10px] text-white/10 mt-6">
          You can always update these settings later from the Admin Console
        </p>
      </div>
    </div>
  )
}
