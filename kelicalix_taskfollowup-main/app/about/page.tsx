"use client"

import Link from "next/link"
import Image from "next/image"
import { Button } from "@/components/ui/button"
import { DarkHeader, DarkFooter } from "@/components/public-layout"
import { ArrowRight, Heart, Target, Zap, Shield, Globe, Users, Rocket, Code2, Sparkles } from "lucide-react"

export default function AboutPage() {
  return (
    <div className="flex min-h-screen flex-col overflow-x-hidden bg-black text-white">
      <DarkHeader activeLink="about" />

      {/* Hero */}
      <section className="pt-32 pb-20 px-4 relative overflow-hidden">
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[800px] h-[400px] bg-[#2997ff]/[0.05] rounded-full blur-[160px]" />
        <div className="container mx-auto max-w-[800px] text-center relative z-10">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#2997ff] mb-4">About Us</p>
          <h1 className="text-4xl md:text-[72px] font-bold tracking-[-0.04em] leading-[0.95] mb-6">
            We believe work<br />
            <span className="bg-gradient-to-r from-[#2997ff] to-[#5ac8fa] bg-clip-text text-transparent">should be simple.</span>
          </h1>
          <p className="text-base md:text-lg text-white/40 max-w-[520px] mx-auto font-light leading-relaxed">
            TaskFollowUp was born from a simple frustration: why is managing tasks so complicated? We set out to build something better.
          </p>
        </div>
      </section>

      {/* Mission */}
      <section className="py-28 px-4">
        <div className="container mx-auto max-w-[1000px]">
          <div className="grid md:grid-cols-2 gap-16 items-center">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#2997ff] mb-4">Our Mission</p>
              <h2 className="text-3xl md:text-[48px] font-bold tracking-[-0.04em] leading-[1.05] text-white mb-6">
                Empower every team to do their best work.
              </h2>
              <p className="text-sm text-white/40 leading-relaxed mb-6">
                We&apos;re building the task management platform we always wished existed — one that&apos;s powerful enough for complex organizations yet simple enough that anyone can use it from day one.
              </p>
              <p className="text-sm text-white/40 leading-relaxed">
                From colleges managing student projects to startups shipping products, we believe every team deserves tools that get out of the way and let them focus on what matters.
              </p>
            </div>
            <div className="grid grid-cols-2 gap-4">
              {[
                { icon: <Target className="h-5 w-5" />, title: "Focus", desc: "We build what matters, nothing more", color: "#2997ff" },
                { icon: <Zap className="h-5 w-5" />, title: "Speed", desc: "Fast by default, everywhere", color: "#f59e0b" },
                { icon: <Heart className="h-5 w-5" />, title: "Care", desc: "Every pixel, every interaction", color: "#ef4444" },
                { icon: <Shield className="h-5 w-5" />, title: "Trust", desc: "Your data, your control", color: "#10b981" },
              ].map((v) => (
                <div key={v.title} className="rounded-2xl bg-white/[0.02] border border-white/[0.06] p-5 hover:bg-white/[0.04] transition-all">
                  <div className="w-9 h-9 rounded-xl flex items-center justify-center mb-3" style={{ backgroundColor: `${v.color}15`, color: v.color }}>
                    {v.icon}
                  </div>
                  <div className="text-sm font-semibold text-white mb-1">{v.title}</div>
                  <div className="text-[11px] text-white/30">{v.desc}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Story */}
      <section className="py-28 px-4 relative">
        <div className="absolute inset-0 bg-gradient-to-b from-transparent via-[#2997ff]/[0.015] to-transparent" />
        <div className="container mx-auto max-w-[700px] relative z-10">
          <div className="text-center mb-16">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#2997ff] mb-4">Our Story</p>
            <h2 className="text-3xl md:text-[48px] font-bold tracking-[-0.04em] leading-[1] text-white">
              How it started.
            </h2>
          </div>

          <div className="space-y-8">
            {[
              { year: "2024", title: "The Idea", desc: "Frustrated by fragmented tools, we envisioned a unified platform where tasks, collaboration, and analytics live together seamlessly." },
              { year: "2024", title: "First Lines of Code", desc: "Built with Next.js, React, and Supabase — we chose a modern stack that could scale from 5 users to 50,000." },
              { year: "2025", title: "Beta Launch", desc: "Launched to our first 100 organizations. The feedback was overwhelming — teams loved the simplicity and speed." },
              { year: "2025", title: "Growing Fast", desc: "Now serving 500+ organizations and 10,000+ users. Every day we ship improvements based on real user feedback." },
            ].map((item, i) => (
              <div key={i} className="flex gap-6">
                <div className="flex flex-col items-center">
                  <div className="w-3 h-3 rounded-full bg-[#2997ff] flex-shrink-0" />
                  {i < 3 && <div className="w-px flex-1 bg-white/[0.06] mt-2" />}
                </div>
                <div className="pb-8">
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-[#2997ff] mb-1">{item.year}</div>
                  <div className="text-base font-semibold text-white mb-1">{item.title}</div>
                  <div className="text-sm text-white/30 leading-relaxed">{item.desc}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Numbers */}
      <section className="py-20 px-4 border-y border-white/[0.04]">
        <div className="container mx-auto max-w-[900px]">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-8">
            {[
              { value: "10K+", label: "Users" },
              { value: "500+", label: "Organizations" },
              { value: "1M+", label: "Tasks Created" },
              { value: "15+", label: "Countries" },
            ].map((s) => (
              <div key={s.label} className="text-center">
                <div className="text-3xl md:text-4xl font-bold tracking-tight text-white mb-1">{s.value}</div>
                <div className="text-xs text-white/30 uppercase tracking-wider">{s.label}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Tech Stack */}
      <section className="py-28 px-4">
        <div className="container mx-auto max-w-[900px]">
          <div className="text-center mb-16">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#2997ff] mb-4">Built With</p>
            <h2 className="text-3xl md:text-[48px] font-bold tracking-[-0.04em] leading-[1] text-white mb-3">
              Modern stack.
            </h2>
            <p className="text-sm text-white/30">Built on technologies trusted by the world&apos;s best teams.</p>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {[
              { name: "Next.js", desc: "React framework", icon: <Globe className="h-5 w-5" /> },
              { name: "Supabase", desc: "Backend & auth", icon: <Shield className="h-5 w-5" /> },
              { name: "TypeScript", desc: "Type safety", icon: <Code2 className="h-5 w-5" /> },
              { name: "Tailwind", desc: "Styling", icon: <Sparkles className="h-5 w-5" /> },
              { name: "Three.js", desc: "3D graphics", icon: <Rocket className="h-5 w-5" /> },
              { name: "Vercel", desc: "Deployment", icon: <Zap className="h-5 w-5" /> },
              { name: "Razorpay", desc: "Payments", icon: <Target className="h-5 w-5" /> },
              { name: "Resend", desc: "Email", icon: <Users className="h-5 w-5" /> },
            ].map((t) => (
              <div key={t.name} className="rounded-2xl bg-white/[0.02] border border-white/[0.06] p-5 text-center hover:bg-white/[0.04] transition-all">
                <div className="w-10 h-10 rounded-xl bg-white/[0.06] flex items-center justify-center mx-auto mb-3 text-white/40">
                  {t.icon}
                </div>
                <div className="text-sm font-medium text-white mb-0.5">{t.name}</div>
                <div className="text-[10px] text-white/25">{t.desc}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="py-36 px-4 relative overflow-hidden">
        <div className="absolute inset-0">
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[500px] h-[500px] bg-[#2997ff]/[0.06] rounded-full blur-[200px]" />
        </div>
        <div className="container mx-auto text-center max-w-[600px] relative z-10">
          <h2 className="text-3xl md:text-[56px] font-bold tracking-[-0.04em] leading-[0.95] text-white mb-4">
            Join us on<br />
            <span className="bg-gradient-to-r from-[#2997ff] to-[#5ac8fa] bg-clip-text text-transparent">the journey.</span>
          </h2>
          <p className="text-sm text-white/30 mb-8 max-w-sm mx-auto font-light">
            We&apos;re just getting started. Come build the future of teamwork with us.
          </p>
          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <Link href="/signup">
              <Button size="lg" className="h-12 px-8 rounded-full bg-[#2997ff] hover:bg-[#0071e3] text-white border-0 font-medium text-sm shadow-[0_0_30px_rgba(41,151,255,0.3)] w-full sm:w-auto">
                Get Started Free <ArrowRight className="h-4 w-4 ml-1.5" />
              </Button>
            </Link>
            <Link href="/contact">
              <Button size="lg" variant="outline" className="h-12 px-8 rounded-full border-white/10 text-white/60 hover:text-white hover:bg-white/5 font-medium text-sm w-full sm:w-auto">
                Get in Touch
              </Button>
            </Link>
          </div>
        </div>
      </section>

      <DarkFooter />
    </div>
  )
}
