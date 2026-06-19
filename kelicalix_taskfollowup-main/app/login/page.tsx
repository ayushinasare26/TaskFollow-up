"use client"

import type React from "react"
import dynamic from "next/dynamic"
import { useState } from "react"
import Image from "next/image"
import Link from "next/link"
import { Loader2 } from "lucide-react"

import { Button } from "@/components/ui/button"
import { useAuth } from "@/components/auth-provider"

const AuthScene = dynamic(() => import("@/components/three/auth-scene").then((m) => ({ default: m.AuthScene })), { ssr: false })

export default function LoginPage() {
  const { login } = useAuth()
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState("")

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!email.trim()) { setError("Email is required"); return }
    if (!password) { setError("Password is required"); return }

    setError("")
    setIsLoading(true)
    try {
      const result = await login(email, password)
      if (result.error) setError(result.error)
    } catch {
      setError("An unexpected error occurred")
    } finally {
      setIsLoading(false)
    }
  }

  const inputClass = "w-full h-11 px-4 rounded-xl bg-white/[0.06] border border-white/[0.1] text-sm text-white placeholder:text-white/25 focus:outline-none focus:border-[#2997ff]/40 focus:bg-white/[0.08] transition-all"
  const labelClass = "block text-xs font-medium text-white/50 mb-2"

  return (
    <div className="relative flex min-h-screen w-full items-center justify-center bg-black overflow-hidden">
      {/* 3D Background */}
      <AuthScene />

      {/* Gradient overlays */}
      <div className="absolute inset-0 bg-gradient-to-b from-black/40 via-transparent to-black/60 z-[1]" />
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[600px] h-[400px] bg-[#2997ff]/[0.04] rounded-full blur-[160px] z-[1]" />

      {/* Login Card */}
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
          <div className="text-center mb-8">
            <h1 className="text-2xl font-bold text-white tracking-tight mb-1">Welcome back</h1>
            <p className="text-xs text-white/30">Sign in to your account to continue</p>
          </div>

          <form onSubmit={handleLogin} className="space-y-5">
            {error && (
              <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/20 text-xs text-red-400">{error}</div>
            )}

            <div>
              <label className={labelClass}>Email</label>
              <input
                type="email"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className={inputClass}
                autoComplete="email"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="text-xs font-medium text-white/50">Password</label>
                <Link href="/forgot-password" className="text-[10px] text-[#2997ff] hover:text-[#5ac8fa] transition-colors">
                  Forgot password?
                </Link>
              </div>
              <input
                type="password"
                placeholder="Enter your password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className={inputClass}
                autoComplete="current-password"
              />
            </div>

            <Button
              type="submit"
              disabled={isLoading}
              className="w-full h-11 rounded-xl bg-[#2997ff] hover:bg-[#0071e3] text-white border-0 font-medium text-sm shadow-[0_0_30px_rgba(41,151,255,0.25)] transition-all disabled:opacity-50"
            >
              {isLoading ? <><Loader2 className="h-4 w-4 mr-2 animate-spin" /> Signing in...</> : "Sign in"}
            </Button>
          </form>

          <div className="mt-6 text-center">
            <p className="text-xs text-white/25">
              Don&apos;t have an account?{" "}
              <Link href="/signup" className="text-[#2997ff] hover:text-[#5ac8fa] transition-colors font-medium">
                Create one
              </Link>
            </p>
          </div>
        </div>

        {/* Bottom links */}
        <div className="flex justify-center gap-4 mt-6 text-[10px] text-white/15">
          <Link href="/privacy-policy" className="hover:text-white/30 transition-colors">Privacy</Link>
          <Link href="/terms" className="hover:text-white/30 transition-colors">Terms</Link>
          <Link href="/contact" className="hover:text-white/30 transition-colors">Contact</Link>
        </div>
      </div>
    </div>
  )
}
