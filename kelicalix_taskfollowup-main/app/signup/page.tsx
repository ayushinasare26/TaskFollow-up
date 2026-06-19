"use client"

import type React from "react"
import dynamic from "next/dynamic"
import { useState, useEffect, Suspense } from "react"
import Image from "next/image"
import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"

import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { useAuth } from "@/components/auth-provider"
import { Eye, EyeOff, Loader2, Check } from "lucide-react"

const AuthScene = dynamic(() => import("@/components/three/auth-scene").then((m) => ({ default: m.AuthScene })), { ssr: false })

function SignupForm() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const { signup } = useAuth()
  const [step, setStep] = useState(1)
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)

  const [formData, setFormData] = useState({
    fullName: "",
    email: "",
    password: "",
    confirmPassword: "",
    orgName: "",
    orgDomain: "",
    plan: searchParams?.get('plan') || "free",
  })
  const [isLoading, setIsLoading] = useState(false)
  const [errors, setErrors] = useState<{ [key: string]: string }>({})
  const [termsAccepted, setTermsAccepted] = useState(false)

  useEffect(() => {
    const planParam = searchParams?.get('plan')
    if (planParam) setFormData(prev => ({ ...prev, plan: planParam }))
  }, [searchParams])

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target
    setFormData((prev) => ({ ...prev, [name]: value }))
  }

  const validateStep1 = () => {
    const newErrors: { [key: string]: string } = {}
    if (!formData.fullName.trim()) newErrors.fullName = "Full name is required"
    if (!formData.email.trim()) newErrors.email = "Email is required"
    else if (!/\S+@\S+\.\S+/.test(formData.email)) newErrors.email = "Email is invalid"
    if (!formData.password) newErrors.password = "Password is required"
    else if (formData.password.length < 6) newErrors.password = "Password must be at least 6 characters"
    if (formData.password !== formData.confirmPassword) newErrors.confirmPassword = "Passwords do not match"
    if (!termsAccepted) newErrors.terms = "You must accept the terms and conditions"
    setErrors(newErrors)
    return Object.keys(newErrors).length === 0
  }

  const validateStep2 = () => {
    const newErrors: { [key: string]: string } = {}
    if (!formData.orgName.trim()) newErrors.orgName = "Organization name is required"
    if (!formData.orgDomain.trim()) newErrors.orgDomain = "Domain is required"
    else if (!/^[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(formData.orgDomain)) newErrors.orgDomain = "Invalid domain format (e.g., example.com)"
    setErrors(newErrors)
    return Object.keys(newErrors).length === 0
  }

  const handleStep1Submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!validateStep1()) return
    setIsLoading(true)
    try {
      const result = await signup(formData.email, formData.password, { full_name: formData.fullName })
      if (result.error) setErrors({ general: result.error })
      else if ((result as any).emailConfirmation) router.push(`/verify-email?email=${encodeURIComponent(formData.email)}`)
      else setStep(2)
    } catch { setErrors({ general: "An unexpected error occurred" }) }
    finally { setIsLoading(false) }
  }

  const handleStep2Submit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!validateStep2()) return
    setStep(3)
  }

  const handleFinalSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsLoading(true)
    try {
      const { getSupabaseClient } = await import("@/lib/supabase")
      const supabase = getSupabaseClient()
      const { data: { session } } = await supabase.auth.getSession()
      if (!session) { setErrors({ general: 'Session expired. Please log in again.' }); router.push('/login'); return }
      const res = await fetch('/api/onboarding', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${session.access_token}` },
        body: JSON.stringify({ orgName: formData.orgName, primaryDomain: formData.orgDomain }),
      })
      const data = await res.json()
      if (!res.ok) { setErrors({ general: data.error || 'Failed to create organization' }); return }
      if (typeof window !== 'undefined') localStorage.setItem('current_org_id', data.orgId)
      if (formData.plan === 'pro') { router.push('/admin/billing?upgrade=true'); return }
      router.push('/home')
    } catch { setErrors({ general: 'An unexpected error occurred' }) }
    finally { setIsLoading(false) }
  }

  const inputClass = "w-full h-11 px-4 rounded-xl bg-white/[0.06] border border-white/[0.1] text-sm text-white placeholder:text-white/25 focus:outline-none focus:border-[#2997ff]/40 focus:bg-white/[0.08] transition-all"
  const labelClass = "block text-xs font-medium text-white/50 mb-2"
  const errorClass = "text-[10px] text-red-400 mt-1"

  const stepTitles = ["Create your account", "Set up your organization", "Choose your plan"]
  const stepDescs = ["Step 1 of 3 — Account details", "Step 2 of 3 — Organization setup", "Step 3 of 3 — Select a plan"]

  return (
    <div className="relative flex min-h-screen w-full items-center justify-center bg-black overflow-hidden py-8">
      <AuthScene />
      <div className="absolute inset-0 bg-gradient-to-b from-black/40 via-transparent to-black/60 z-[1]" />
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[600px] h-[400px] bg-[#2997ff]/[0.04] rounded-full blur-[160px] z-[1]" />

      <div className="relative z-10 w-full max-w-[440px] mx-4">
        {/* Logo */}
        <div className="flex justify-center mb-6">
          <div className="flex items-center gap-3">
            <Image src="/kelicalix-logo.png" alt="TaskFollowUp" width={40} height={40} className="rounded-xl" />
            <span className="text-lg font-semibold text-white">TaskFollowUp</span>
          </div>
        </div>

        {/* Step indicator */}
        <div className="flex items-center justify-center gap-2 mb-6">
          {[1, 2, 3].map((s) => (
            <div key={s} className="flex items-center gap-2">
              <div className={`w-7 h-7 rounded-full flex items-center justify-center text-[10px] font-bold transition-all ${
                s < step ? "bg-[#2997ff] text-white" : s === step ? "bg-[#2997ff]/20 text-[#2997ff] border border-[#2997ff]/40" : "bg-white/[0.04] text-white/20 border border-white/[0.06]"
              }`}>
                {s < step ? <Check className="h-3 w-3" /> : s}
              </div>
              {s < 3 && <div className={`w-8 h-px ${s < step ? "bg-[#2997ff]/50" : "bg-white/[0.06]"}`} />}
            </div>
          ))}
        </div>

        {/* Card */}
        <div className="rounded-2xl bg-white/[0.03] border border-white/[0.08] backdrop-blur-xl p-8 shadow-[0_0_80px_rgba(41,151,255,0.06)]">
          <div className="text-center mb-6">
            <h1 className="text-xl font-bold text-white tracking-tight mb-1">{stepTitles[step - 1]}</h1>
            <p className="text-[10px] text-white/25">{stepDescs[step - 1]}</p>
          </div>

          {step === 1 && (
            <form onSubmit={handleStep1Submit} className="space-y-4">
              {errors.general && <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/20 text-xs text-red-400">{errors.general}</div>}

              <div>
                <label className={labelClass}>Full Name</label>
                <input name="fullName" placeholder="John Doe" value={formData.fullName} onChange={handleChange} className={inputClass} />
                {errors.fullName && <p className={errorClass}>{errors.fullName}</p>}
              </div>

              <div>
                <label className={labelClass}>Email</label>
                <input name="email" type="email" placeholder="you@example.com" value={formData.email} onChange={handleChange} className={inputClass} autoComplete="email" />
                {errors.email && <p className={errorClass}>{errors.email}</p>}
              </div>

              <div>
                <label className={labelClass}>Password</label>
                <div className="relative">
                  <input name="password" type={showPassword ? "text" : "password"} placeholder="Min. 6 characters" value={formData.password} onChange={handleChange} className={inputClass} autoComplete="new-password" />
                  <button type="button" onClick={() => setShowPassword((v) => !v)} className="absolute right-3 top-1/2 -translate-y-1/2 text-white/20 hover:text-white/40">
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                {errors.password && <p className={errorClass}>{errors.password}</p>}
              </div>

              <div>
                <label className={labelClass}>Confirm Password</label>
                <div className="relative">
                  <input name="confirmPassword" type={showConfirmPassword ? "text" : "password"} placeholder="Re-enter password" value={formData.confirmPassword} onChange={handleChange} className={inputClass} autoComplete="new-password" />
                  <button type="button" onClick={() => setShowConfirmPassword((v) => !v)} className="absolute right-3 top-1/2 -translate-y-1/2 text-white/20 hover:text-white/40">
                    {showConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                {errors.confirmPassword && <p className={errorClass}>{errors.confirmPassword}</p>}
              </div>

              <div className="flex items-start gap-2">
                <Checkbox id="terms" checked={termsAccepted} onCheckedChange={(checked) => setTermsAccepted(checked as boolean)} className="mt-0.5 border-white/20 data-[state=checked]:bg-[#2997ff] data-[state=checked]:border-[#2997ff]" />
                <label htmlFor="terms" className="text-[11px] text-white/30 leading-relaxed">
                  I agree to the{" "}
                  <Link href="/terms" className="text-[#2997ff] hover:underline" target="_blank">Terms</Link>
                  {" "}and{" "}
                  <Link href="/privacy-policy" className="text-[#2997ff] hover:underline" target="_blank">Privacy Policy</Link>
                </label>
              </div>
              {errors.terms && <p className={errorClass}>{errors.terms}</p>}

              <Button type="submit" disabled={isLoading} className="w-full h-11 rounded-xl bg-[#2997ff] hover:bg-[#0071e3] text-white border-0 font-medium text-sm shadow-[0_0_30px_rgba(41,151,255,0.25)] disabled:opacity-50">
                {isLoading ? <><Loader2 className="h-4 w-4 mr-2 animate-spin" /> Creating...</> : "Continue"}
              </Button>

              <p className="text-center text-xs text-white/25">
                Already have an account?{" "}
                <Link href="/login" className="text-[#2997ff] hover:text-[#5ac8fa] font-medium">Sign in</Link>
              </p>
            </form>
          )}

          {step === 2 && (
            <form onSubmit={handleStep2Submit} className="space-y-4">
              <div>
                <label className={labelClass}>Organization Name</label>
                <input name="orgName" placeholder="e.g., SIT Nagpur" value={formData.orgName} onChange={handleChange} className={inputClass} />
                {errors.orgName && <p className={errorClass}>{errors.orgName}</p>}
              </div>
              <div>
                <label className={labelClass}>Primary Email Domain</label>
                <input name="orgDomain" placeholder="e.g., sitnagpur.siu.edu.in" value={formData.orgDomain} onChange={handleChange} className={inputClass} />
                <p className="text-[10px] text-white/20 mt-1">Users with this domain will be auto-approved.</p>
                {errors.orgDomain && <p className={errorClass}>{errors.orgDomain}</p>}
              </div>
              <Button type="submit" className="w-full h-11 rounded-xl bg-[#2997ff] hover:bg-[#0071e3] text-white border-0 font-medium text-sm shadow-[0_0_30px_rgba(41,151,255,0.25)]">
                Continue
              </Button>
            </form>
          )}

          {step === 3 && (
            <form onSubmit={handleFinalSubmit} className="space-y-4">
              {[
                { value: "free", name: "Free", desc: "5 members, 3 workspaces, 100MB", price: "₹0/mo" },
                { value: "pro", name: "Pro", desc: "Unlimited members & workspaces, 10GB", price: "₹2,499/mo", popular: true },
              ].map((plan) => (
                <button
                  key={plan.value}
                  type="button"
                  onClick={() => setFormData(prev => ({ ...prev, plan: plan.value }))}
                  className={`w-full rounded-xl p-4 text-left transition-all border ${
                    formData.plan === plan.value
                      ? "bg-[#2997ff]/10 border-[#2997ff]/40"
                      : "bg-white/[0.02] border-white/[0.06] hover:bg-white/[0.04]"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold text-white">{plan.name}</span>
                        {plan.popular && <span className="text-[8px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded-full bg-[#2997ff]/20 text-[#2997ff]">Popular</span>}
                      </div>
                      <span className="text-[10px] text-white/30">{plan.desc}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-bold text-white">{plan.price}</span>
                      <div className={`w-4 h-4 rounded-full border-2 flex items-center justify-center ${
                        formData.plan === plan.value ? "border-[#2997ff] bg-[#2997ff]" : "border-white/20"
                      }`}>
                        {formData.plan === plan.value && <Check className="h-2.5 w-2.5 text-white" />}
                      </div>
                    </div>
                  </div>
                </button>
              ))}

              <Button type="submit" disabled={isLoading} className="w-full h-11 rounded-xl bg-[#2997ff] hover:bg-[#0071e3] text-white border-0 font-medium text-sm shadow-[0_0_30px_rgba(41,151,255,0.25)] disabled:opacity-50">
                {isLoading ? <><Loader2 className="h-4 w-4 mr-2 animate-spin" /> Creating...</> : formData.plan === 'pro' ? "Continue to Payment" : "Create Organization"}
              </Button>
            </form>
          )}
        </div>

        <div className="flex justify-center gap-4 mt-6 text-[10px] text-white/15">
          <Link href="/privacy-policy" className="hover:text-white/30 transition-colors">Privacy</Link>
          <Link href="/terms" className="hover:text-white/30 transition-colors">Terms</Link>
          <Link href="/contact" className="hover:text-white/30 transition-colors">Contact</Link>
        </div>
      </div>
    </div>
  )
}

export default function SignupPage() {
  return (
    <Suspense fallback={
      <div className="flex min-h-screen w-full items-center justify-center bg-black">
        <Loader2 className="h-6 w-6 animate-spin text-[#2997ff]" />
      </div>
    }>
      <SignupForm />
    </Suspense>
  )
}
