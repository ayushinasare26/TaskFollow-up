"use client"

import type React from "react"
import dynamic from "next/dynamic"
import { useState } from "react"
import Image from "next/image"
import Link from "next/link"
import { ArrowLeft, Mail, CheckCircle, Loader2 } from "lucide-react"

import { Button } from "@/components/ui/button"
import { getSupabaseClient } from "@/lib/supabase"

const AuthScene = dynamic(() => import("@/components/three/auth-scene").then((m) => ({ default: m.AuthScene })), { ssr: false })

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("")
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState("")
  const [success, setSuccess] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!email.trim()) { setError("Email is required"); return }
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
    if (!emailRegex.test(email)) { setError("Please enter a valid email address"); return }

    setError("")
    setIsLoading(true)
    try {
      const supabase = getSupabaseClient()
      const { error: resetError } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/reset-password`,
      })
      if (resetError) setError(resetError.message)
      else setSuccess(true)
    } catch {
      setError("An unexpected error occurred. Please try again.")
    } finally {
      setIsLoading(false)
    }
  }

  const inputClass = "w-full h-11 px-4 rounded-xl bg-white/[0.06] border border-white/[0.1] text-sm text-white placeholder:text-white/25 focus:outline-none focus:border-[#2997ff]/40 focus:bg-white/[0.08] transition-all"

  return (
    <div className="relative flex min-h-screen w-full items-center justify-center bg-black overflow-hidden">
      <AuthScene />
      <div className="absolute inset-0 bg-gradient-to-b from-black/40 via-transparent to-black/60 z-[1]" />
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[600px] h-[400px] bg-[#2997ff]/[0.04] rounded-full blur-[160px] z-[1]" />

      <div className="relative z-10 w-full max-w-[420px] mx-4">
        {/* Logo */}
        <div className="flex justify-center mb-8">
          <div className="flex items-center gap-3">
            <Image src="/kelicalix-logo.png" alt="TaskFollowUp" width={40} height={40} className="rounded-xl" />
            <span className="text-lg font-semibold text-white">TaskFollowUp</span>
          </div>
        </div>

        {/* Card */}
        <div className="rounded-2xl bg-white/[0.03] border border-white/[0.08] backdrop-blur-xl p-8 shadow-[0_0_80px_rgba(41,151,255,0.06)]">
          {success ? (
            <>
              <div className="text-center">
                <div className="w-14 h-14 rounded-full bg-emerald-500/10 flex items-center justify-center mx-auto mb-5">
                  <CheckCircle className="h-7 w-7 text-emerald-400" />
                </div>
                <h1 className="text-xl font-bold text-white tracking-tight mb-2">Check your email</h1>
                <p className="text-xs text-white/30 mb-1">
                  We&apos;ve sent a password reset link to
                </p>
                <p className="text-xs text-[#2997ff] font-medium mb-6">{email}</p>
                <p className="text-[10px] text-white/20 mb-6">
                  Click the link in the email to reset your password. If you don&apos;t see it, check your spam folder.
                </p>
              </div>

              <div className="space-y-3">
                <Button
                  variant="outline"
                  onClick={() => { setSuccess(false); setEmail("") }}
                  className="w-full h-10 rounded-xl border-white/10 text-white/50 hover:text-white hover:bg-white/5 text-xs"
                >
                  <Mail className="h-3.5 w-3.5 mr-1.5" /> Try a different email
                </Button>
                <Link href="/login" className="block">
                  <Button variant="ghost" className="w-full h-10 rounded-xl text-white/30 hover:text-white/50 text-xs">
                    <ArrowLeft className="h-3.5 w-3.5 mr-1.5" /> Back to login
                  </Button>
                </Link>
              </div>
            </>
          ) : (
            <>
              <div className="text-center mb-8">
                <h1 className="text-2xl font-bold text-white tracking-tight mb-1">Forgot password?</h1>
                <p className="text-xs text-white/30">Enter your email and we&apos;ll send you a reset link.</p>
              </div>

              <form onSubmit={handleSubmit} className="space-y-5">
                {error && (
                  <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/20 text-xs text-red-400">{error}</div>
                )}

                <div>
                  <label className="block text-xs font-medium text-white/50 mb-2">Email</label>
                  <input
                    type="email"
                    placeholder="you@example.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className={inputClass}
                    autoComplete="email"
                    autoFocus
                  />
                </div>

                <Button
                  type="submit"
                  disabled={isLoading}
                  className="w-full h-11 rounded-xl bg-[#2997ff] hover:bg-[#0071e3] text-white border-0 font-medium text-sm shadow-[0_0_30px_rgba(41,151,255,0.25)] transition-all disabled:opacity-50"
                >
                  {isLoading ? <><Loader2 className="h-4 w-4 mr-2 animate-spin" /> Sending...</> : "Send reset link"}
                </Button>

                <Link href="/login" className="block">
                  <Button variant="ghost" className="w-full h-10 rounded-xl text-white/30 hover:text-white/50 text-xs">
                    <ArrowLeft className="h-3.5 w-3.5 mr-1.5" /> Back to login
                  </Button>
                </Link>
              </form>
            </>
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
