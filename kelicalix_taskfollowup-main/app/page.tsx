"use client"

import Link from "next/link"
import Image from "next/image"
import dynamic from "next/dynamic"
import { Button } from "@/components/ui/button"
import { useEffect, useRef, useState } from "react"
import {
  CheckCircle2, Users, Calendar, BarChart3, Shield, Zap,
  ArrowRight, Target, FolderKanban, Bell,
  ChevronRight, Star, Layers, GitBranch, MessageSquare,
  TrendingUp, Globe, Rocket, Sparkles, Play, Monitor,
  Smartphone, Lock, Clock, BarChart, PieChart, Activity
} from "lucide-react"

const HeroScene = dynamic(() => import("@/components/three/hero-scene").then(m => ({ default: m.HeroScene })), { ssr: false })
const FeatureScene = dynamic(() => import("@/components/three/feature-scene").then(m => ({ default: m.FeatureScene })), { ssr: false })
const WorkflowScene = dynamic(() => import("@/components/three/workflow-scene").then(m => ({ default: m.WorkflowScene })), { ssr: false })

function useScrollReveal() {
  const ref = useRef<HTMLDivElement>(null)
  const [isVisible, setIsVisible] = useState(false)
  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => { if (entry.isIntersecting) setIsVisible(true) },
      { threshold: 0.1, rootMargin: "0px 0px -50px 0px" }
    )
    if (ref.current) observer.observe(ref.current)
    return () => observer.disconnect()
  }, [])
  return { ref, isVisible }
}

function RevealSection({ children, className = "", delay = 0 }: { children: React.ReactNode; className?: string; delay?: number }) {
  const { ref, isVisible } = useScrollReveal()
  return (
    <div
      ref={ref}
      className={`transition-all duration-1000 ease-out ${isVisible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-12"} ${className}`}
      style={{ transitionDelay: `${delay}ms` }}
    >
      {children}
    </div>
  )
}

export default function LandingPage() {
  const [activeFeature, setActiveFeature] = useState(0)

  return (
    <div className="flex min-h-screen flex-col overflow-x-hidden bg-black text-white">
      {/* Header — minimal, floating */}
      <header className="fixed top-0 left-0 right-0 z-50 bg-black/60 backdrop-blur-2xl border-b border-white/[0.06]">
        <div className="container mx-auto flex h-14 items-center justify-between px-4 md:px-6 max-w-[1200px]">
          <Link href="/" className="flex items-center gap-2.5">
            <Image src="/kelicalix-logo.png" alt="TaskFollowUp" width={28} height={28} className="rounded-lg" />
            <span className="text-sm font-semibold tracking-tight text-white">TaskFollowUp</span>
          </Link>
          <nav className="hidden md:flex items-center gap-8">
            <Link href="#product" className="text-xs font-medium text-white/50 hover:text-white transition-colors">Product</Link>
            <Link href="#features" className="text-xs font-medium text-white/50 hover:text-white transition-colors">Features</Link>
            <Link href="#workflow" className="text-xs font-medium text-white/50 hover:text-white transition-colors">How It Works</Link>
            <Link href="/pricing" className="text-xs font-medium text-white/50 hover:text-white transition-colors">Pricing</Link>
          </nav>
          <div className="flex items-center gap-3">
            <Link href="/login" className="hidden md:block text-xs font-medium text-white/50 hover:text-white transition-colors">Sign In</Link>
            <Link href="/signup">
              <Button size="sm" className="text-xs h-8 px-4 rounded-full bg-white text-black hover:bg-white/90 border-0 font-medium">
                Get Started
              </Button>
            </Link>
          </div>
        </div>
      </header>

      {/* ═══════════════════════════════════════════════════════════════
          HERO — Cinematic, Three.js 3D sphere + floating cards
      ═══════════════════════════════════════════════════════════════ */}
      <section className="relative min-h-screen flex items-center justify-center px-4 pt-14 overflow-hidden">
        <HeroScene />
        <div className="absolute inset-0 bg-gradient-to-b from-black/40 via-transparent to-black pointer-events-none z-[1]" />

        <div className="relative z-10 text-center max-w-[900px] mx-auto">
          <RevealSection>
            <div className="inline-flex items-center gap-2 bg-white/[0.06] border border-white/[0.08] text-white/70 px-4 py-2 rounded-full text-xs font-medium mb-8 backdrop-blur-sm">
              <div className="w-1.5 h-1.5 rounded-full bg-[#2997ff] animate-pulse" />
              Introducing TaskFollowUp
            </div>
          </RevealSection>

          <RevealSection delay={150}>
            <h1 className="text-[clamp(2.5rem,8vw,7rem)] font-bold tracking-[-0.04em] leading-[0.95] mb-6">
              <span className="block text-white">The future of</span>
              <span className="block bg-gradient-to-r from-[#2997ff] via-[#5ac8fa] to-[#2997ff] bg-clip-text text-transparent">teamwork.</span>
            </h1>
          </RevealSection>

          <RevealSection delay={300}>
            <p className="text-base md:text-lg text-white/40 mb-10 max-w-[500px] mx-auto leading-relaxed font-light">
              One beautifully simple app for tasks, projects, and collaboration. Designed for teams that refuse to settle.
            </p>
          </RevealSection>

          <RevealSection delay={450}>
            <div className="flex flex-col sm:flex-row gap-3 justify-center mb-8">
              <Link href="/signup">
                <Button size="lg" className="h-13 px-8 rounded-full bg-[#2997ff] hover:bg-[#0071e3] text-white border-0 font-medium text-sm shadow-[0_0_30px_rgba(41,151,255,0.3)] hover:shadow-[0_0_50px_rgba(41,151,255,0.5)] transition-all w-full sm:w-auto">
                  Start Free <ArrowRight className="h-4 w-4 ml-1.5" />
                </Button>
              </Link>
              <Link href="#product">
                <Button size="lg" variant="outline" className="h-13 px-8 rounded-full border-white/10 text-white/70 hover:text-white hover:bg-white/5 font-medium text-sm w-full sm:w-auto">
                  <Play className="h-3.5 w-3.5 mr-1.5 fill-current" /> See it in action
                </Button>
              </Link>
            </div>
          </RevealSection>

          <RevealSection delay={600}>
            <div className="flex items-center justify-center gap-6 text-[11px] text-white/30">
              <span className="flex items-center gap-1.5"><CheckCircle2 className="h-3 w-3 text-[#2997ff]" /> Free forever</span>
              <span className="flex items-center gap-1.5"><CheckCircle2 className="h-3 w-3 text-[#2997ff]" /> No credit card</span>
              <span className="flex items-center gap-1.5"><CheckCircle2 className="h-3 w-3 text-[#2997ff]" /> 2-min setup</span>
            </div>
          </RevealSection>
        </div>

        {/* Scroll indicator */}
        <div className="absolute bottom-8 left-1/2 -translate-x-1/2 z-10 flex flex-col items-center gap-2">
          <div className="w-5 h-8 rounded-full border border-white/10 flex justify-center pt-1.5">
            <div className="w-1 h-2 rounded-full bg-white/30 animate-bounce" />
          </div>
        </div>
      </section>

      {/* ═══════════════════════════════════════════════════════════════
          SOCIAL PROOF — Minimal stat bar
      ═══════════════════════════════════════════════════════════════ */}
      <section className="py-16 px-4 border-y border-white/[0.04]">
        <div className="container mx-auto max-w-[1000px]">
          <RevealSection>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-8">
              {[
                { value: "10K+", label: "Active Users" },
                { value: "500+", label: "Organizations" },
                { value: "1M+", label: "Tasks Completed" },
                { value: "99.9%", label: "Uptime" },
              ].map((stat) => (
                <div key={stat.label} className="text-center">
                  <div className="text-3xl md:text-4xl font-bold tracking-tight text-white mb-1">{stat.value}</div>
                  <div className="text-xs text-white/30 uppercase tracking-wider">{stat.label}</div>
                </div>
              ))}
            </div>
          </RevealSection>
        </div>
      </section>

      {/* ═══════════════════════════════════════════════════════════════
          PRODUCT SHOWCASE — 3D Dashboard with feature callouts
      ═══════════════════════════════════════════════════════════════ */}
      <section id="product" className="py-28 md:py-36 px-4 relative overflow-hidden">
        <div className="container mx-auto max-w-[1100px]">
          <RevealSection>
            <div className="text-center mb-6">
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#2997ff] mb-4">The Product</p>
              <h2 className="text-4xl md:text-[64px] font-bold tracking-[-0.04em] leading-[1] text-white mb-4">
                Your command center.
              </h2>
              <p className="text-base text-white/30 max-w-[480px] mx-auto font-light">
                A dashboard so intuitive, it feels like it reads your mind. Every pixel designed with purpose.
              </p>
            </div>
          </RevealSection>

          <RevealSection delay={200}>
            <FeatureScene />
          </RevealSection>

          {/* Feature callout cards below the 3D scene */}
          <RevealSection delay={300}>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mt-8">
              {[
                { icon: <FolderKanban className="h-4 w-4" />, label: "Kanban Boards", desc: "Visual task flow" },
                { icon: <BarChart3 className="h-4 w-4" />, label: "Live Analytics", desc: "Real-time insights" },
                { icon: <Users className="h-4 w-4" />, label: "Team View", desc: "Workload balance" },
                { icon: <Bell className="h-4 w-4" />, label: "Smart Alerts", desc: "Never miss a beat" },
              ].map((item) => (
                <div key={item.label} className="rounded-2xl bg-white/[0.03] border border-white/[0.06] p-4 text-center hover:bg-white/[0.06] transition-colors">
                  <div className="w-9 h-9 rounded-xl bg-[#2997ff]/10 text-[#2997ff] flex items-center justify-center mx-auto mb-3">
                    {item.icon}
                  </div>
                  <div className="text-sm font-medium text-white mb-0.5">{item.label}</div>
                  <div className="text-[11px] text-white/30">{item.desc}</div>
                </div>
              ))}
            </div>
          </RevealSection>
        </div>
      </section>

      {/* ═══════════════════════════════════════════════════════════════
          FEATURES — Interactive tabs with large visuals
      ═══════════════════════════════════════════════════════════════ */}
      <section id="features" className="py-28 md:py-36 px-4 relative">
        <div className="absolute inset-0 bg-gradient-to-b from-transparent via-[#2997ff]/[0.02] to-transparent" />
        <div className="container mx-auto max-w-[1100px] relative z-10">
          <RevealSection>
            <div className="text-center mb-16">
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#2997ff] mb-4">Features</p>
              <h2 className="text-4xl md:text-[64px] font-bold tracking-[-0.04em] leading-[1] text-white mb-4">
                Incredibly powerful.<br />
                <span className="text-white/30">Incredibly simple.</span>
              </h2>
            </div>
          </RevealSection>

          <RevealSection delay={200}>
            <div className="grid lg:grid-cols-[1fr_1.2fr] gap-8 items-start">
              {/* Feature tabs */}
              <div className="space-y-2">
                {[
                  { icon: <FolderKanban className="h-5 w-5" />, title: "Workspaces", desc: "Organize projects into dedicated spaces with custom permissions and settings.", color: "#2997ff" },
                  { icon: <Target className="h-5 w-5" />, title: "Task Management", desc: "Create, assign, and track tasks with subtasks, priorities, labels, and due dates.", color: "#10b981" },
                  { icon: <BarChart3 className="h-5 w-5" />, title: "Analytics", desc: "Real-time dashboards showing completion rates, workload distribution, and trends.", color: "#f59e0b" },
                  { icon: <Shield className="h-5 w-5" />, title: "Permissions", desc: "Granular role-based access control at org, workspace, and task levels.", color: "#8b5cf6" },
                  { icon: <Zap className="h-5 w-5" />, title: "Real-Time Sync", desc: "Instant updates across all devices. See changes the moment they happen.", color: "#ef4444" },
                ].map((feature, i) => (
                  <button
                    key={feature.title}
                    onClick={() => setActiveFeature(i)}
                    className={`w-full text-left p-5 rounded-2xl border transition-all duration-300 ${
                      activeFeature === i
                        ? "bg-white/[0.05] border-white/[0.1]"
                        : "bg-transparent border-transparent hover:bg-white/[0.02]"
                    }`}
                  >
                    <div className="flex items-start gap-4">
                      <div
                        className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 transition-colors"
                        style={{ backgroundColor: `${feature.color}15`, color: feature.color }}
                      >
                        {feature.icon}
                      </div>
                      <div>
                        <div className="text-sm font-semibold text-white mb-1">{feature.title}</div>
                        <div className={`text-xs leading-relaxed transition-all duration-300 ${activeFeature === i ? "text-white/50 max-h-20 opacity-100" : "text-white/20 max-h-0 opacity-0 overflow-hidden"}`}>
                          {feature.desc}
                        </div>
                      </div>
                    </div>
                  </button>
                ))}
              </div>

              {/* Feature visual */}
              <div className="rounded-3xl bg-white/[0.02] border border-white/[0.06] p-6 md:p-8 min-h-[400px] flex items-center justify-center relative overflow-hidden">
                <div className="absolute inset-0 bg-gradient-to-br from-[#2997ff]/[0.03] to-transparent" />
                {/* Dynamic illustration based on active feature */}
                <div className="relative z-10 w-full">
                  {activeFeature === 0 && (
                    <div className="space-y-3">
                      <div className="text-xs font-semibold text-white/40 uppercase tracking-wider mb-4">Workspaces</div>
                      {["Engineering", "Design", "Marketing"].map((ws, i) => (
                        <div key={ws} className="flex items-center gap-3 p-4 rounded-xl bg-white/[0.03] border border-white/[0.06]">
                          <div className={`w-3 h-3 rounded-full ${["bg-[#2997ff]", "bg-[#10b981]", "bg-[#f59e0b]"][i]}`} />
                          <div className="flex-1">
                            <div className="text-sm font-medium text-white">{ws}</div>
                            <div className="text-[10px] text-white/30">{[12, 8, 5][i]} members · {[24, 16, 9][i]} tasks</div>
                          </div>
                          <div className="text-[10px] text-white/20">{["Active", "Active", "Paused"][i]}</div>
                        </div>
                      ))}
                    </div>
                  )}
                  {activeFeature === 1 && (
                    <div className="space-y-3">
                      <div className="text-xs font-semibold text-white/40 uppercase tracking-wider mb-4">Tasks</div>
                      {[
                        { name: "Redesign landing page", status: "In Progress", priority: "High", pColor: "text-red-400 bg-red-400/10", sColor: "text-[#2997ff] bg-[#2997ff]/10" },
                        { name: "API v2 migration", status: "Completed", priority: "Medium", pColor: "text-amber-400 bg-amber-400/10", sColor: "text-emerald-400 bg-emerald-400/10" },
                        { name: "User onboarding flow", status: "Todo", priority: "High", pColor: "text-red-400 bg-red-400/10", sColor: "text-white/30 bg-white/5" },
                      ].map((task) => (
                        <div key={task.name} className="flex items-center justify-between p-4 rounded-xl bg-white/[0.03] border border-white/[0.06]">
                          <div className="text-sm font-medium text-white">{task.name}</div>
                          <div className="flex gap-2">
                            <span className={`text-[10px] px-2 py-0.5 rounded-full ${task.pColor}`}>{task.priority}</span>
                            <span className={`text-[10px] px-2 py-0.5 rounded-full ${task.sColor}`}>{task.status}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                  {activeFeature === 2 && (
                    <div>
                      <div className="text-xs font-semibold text-white/40 uppercase tracking-wider mb-4">Analytics</div>
                      <div className="grid grid-cols-2 gap-3 mb-4">
                        {[
                          { label: "Completion Rate", value: "87%", color: "#10b981" },
                          { label: "On-Time Delivery", value: "94%", color: "#2997ff" },
                        ].map((m) => (
                          <div key={m.label} className="p-4 rounded-xl bg-white/[0.03] border border-white/[0.06]">
                            <div className="text-2xl font-bold text-white mb-1">{m.value}</div>
                            <div className="text-[10px] text-white/30">{m.label}</div>
                            <div className="mt-2 h-1.5 rounded-full bg-white/5 overflow-hidden">
                              <div className="h-full rounded-full" style={{ width: m.value, backgroundColor: m.color }} />
                            </div>
                          </div>
                        ))}
                      </div>
                      {/* Mini bar chart */}
                      <div className="p-4 rounded-xl bg-white/[0.03] border border-white/[0.06]">
                        <div className="text-[10px] text-white/30 mb-3">Weekly Tasks Completed</div>
                        <div className="flex items-end gap-2 h-20">
                          {[40, 65, 55, 80, 70, 90, 75].map((h, i) => (
                            <div key={i} className="flex-1 rounded-t bg-gradient-to-t from-[#2997ff]/60 to-[#2997ff]/20" style={{ height: `${h}%` }} />
                          ))}
                        </div>
                        <div className="flex gap-2 mt-2">
                          {["M", "T", "W", "T", "F", "S", "S"].map((d, i) => (
                            <div key={i} className="flex-1 text-center text-[9px] text-white/20">{d}</div>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}
                  {activeFeature === 3 && (
                    <div className="space-y-3">
                      <div className="text-xs font-semibold text-white/40 uppercase tracking-wider mb-4">Role Hierarchy</div>
                      {[
                        { role: "Owner", desc: "Full access to everything", color: "#ef4444", count: 1 },
                        { role: "Admin", desc: "Manage workspaces & members", color: "#f59e0b", count: 3 },
                        { role: "Manager", desc: "Create tasks & assign work", color: "#2997ff", count: 8 },
                        { role: "Member", desc: "View & complete assigned tasks", color: "#10b981", count: 24 },
                      ].map((r) => (
                        <div key={r.role} className="flex items-center gap-3 p-3 rounded-xl bg-white/[0.03] border border-white/[0.06]">
                          <div className="w-2 h-8 rounded-full" style={{ backgroundColor: r.color }} />
                          <div className="flex-1">
                            <div className="text-sm font-medium text-white">{r.role}</div>
                            <div className="text-[10px] text-white/30">{r.desc}</div>
                          </div>
                          <div className="text-xs text-white/20">{r.count}</div>
                        </div>
                      ))}
                    </div>
                  )}
                  {activeFeature === 4 && (
                    <div className="text-center py-8">
                      <div className="w-16 h-16 rounded-full bg-[#2997ff]/10 flex items-center justify-center mx-auto mb-4">
                        <Zap className="h-8 w-8 text-[#2997ff]" />
                      </div>
                      <div className="text-lg font-semibold text-white mb-2">Instant Sync</div>
                      <div className="text-xs text-white/30 max-w-[280px] mx-auto mb-6">Changes propagate to all connected clients in under 100ms via WebSocket connections.</div>
                      <div className="flex justify-center gap-4">
                        {[<Monitor key="m" className="h-8 w-8" />, <Smartphone key="s" className="h-8 w-8" />].map((icon, i) => (
                          <div key={i} className="w-16 h-16 rounded-2xl bg-white/[0.03] border border-white/[0.06] flex items-center justify-center text-white/20">
                            {icon}
                          </div>
                        ))}
                      </div>
                      <div className="mt-4 flex items-center justify-center gap-2">
                        <div className="w-2 h-2 rounded-full bg-[#2997ff] animate-ping" />
                        <span className="text-[10px] text-[#2997ff]">Live connection active</span>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </RevealSection>
        </div>
      </section>

      {/* ═══════════════════════════════════════════════════════════════
          WORKFLOW — 3D animated workflow visualization
      ═══════════════════════════════════════════════════════════════ */}
      <section id="workflow" className="py-28 md:py-36 px-4 relative overflow-hidden">
        <div className="container mx-auto max-w-[1100px]">
          <RevealSection>
            <div className="text-center mb-8">
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#2997ff] mb-4">How It Works</p>
              <h2 className="text-4xl md:text-[64px] font-bold tracking-[-0.04em] leading-[1] text-white mb-4">
                Create. Assign.<br />
                <span className="text-white/30">Track. Complete.</span>
              </h2>
              <p className="text-base text-white/30 max-w-[480px] mx-auto font-light">
                A seamless workflow from idea to execution. Watch your tasks flow through the pipeline.
              </p>
            </div>
          </RevealSection>

          <RevealSection delay={200}>
            <WorkflowScene />
          </RevealSection>

          <RevealSection delay={300}>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-8">
              {[
                { step: "01", title: "Create", desc: "Define tasks with rich details", color: "#2997ff" },
                { step: "02", title: "Assign", desc: "Delegate to the right people", color: "#f59e0b" },
                { step: "03", title: "Track", desc: "Monitor progress in real-time", color: "#8b5cf6" },
                { step: "04", title: "Complete", desc: "Celebrate wins together", color: "#10b981" },
              ].map((item) => (
                <div key={item.step} className="text-center p-5 rounded-2xl bg-white/[0.02] border border-white/[0.05]">
                  <div className="text-[10px] font-bold tracking-[0.2em] mb-2" style={{ color: item.color }}>{item.step}</div>
                  <div className="text-sm font-semibold text-white mb-1">{item.title}</div>
                  <div className="text-[11px] text-white/30">{item.desc}</div>
                </div>
              ))}
            </div>
          </RevealSection>
        </div>
      </section>

      {/* ═══════════════════════════════════════════════════════════════
          USE CASES — Bold cards with illustrations
      ═══════════════════════════════════════════════════════════════ */}
      <section className="py-28 md:py-36 px-4">
        <div className="container mx-auto max-w-[1100px]">
          <RevealSection>
            <div className="text-center mb-16">
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#2997ff] mb-4">Use Cases</p>
              <h2 className="text-4xl md:text-[64px] font-bold tracking-[-0.04em] leading-[1] text-white">
                Built for everyone.
              </h2>
            </div>
          </RevealSection>

          <div className="grid md:grid-cols-3 gap-4">
            {[
              {
                title: "Education",
                desc: "Manage student projects, faculty tasks, and departmental workflows across your entire institution.",
                features: ["Project management", "Faculty collaboration", "Event planning"],
                gradient: "from-[#2997ff] to-[#5ac8fa]",
                icon: "🎓",
              },
              {
                title: "Startups",
                desc: "Move fast without breaking things. Keep your growing team aligned with clear ownership.",
                features: ["Sprint planning", "Cross-team sync", "Progress tracking"],
                gradient: "from-[#10b981] to-[#34d399]",
                icon: "🚀",
              },
              {
                title: "Non-Profits",
                desc: "Coordinate volunteers, plan events, and maximize impact with limited resources.",
                features: ["Volunteer management", "Event coordination", "Resource allocation"],
                gradient: "from-[#8b5cf6] to-[#a78bfa]",
                icon: "🤝",
              },
            ].map((uc, i) => (
              <RevealSection key={uc.title} delay={i * 150}>
                <div className="h-full rounded-3xl bg-white/[0.02] border border-white/[0.06] p-8 hover:bg-white/[0.04] transition-all duration-500 group">
                  <div className="text-4xl mb-6">{uc.icon}</div>
                  <h3 className="text-xl font-bold text-white mb-2">{uc.title}</h3>
                  <p className="text-sm text-white/30 mb-6 leading-relaxed">{uc.desc}</p>
                  <ul className="space-y-2.5">
                    {uc.features.map((f) => (
                      <li key={f} className="flex items-center gap-2.5 text-xs text-white/50">
                        <div className={`w-1.5 h-1.5 rounded-full bg-gradient-to-r ${uc.gradient}`} />
                        {f}
                      </li>
                    ))}
                  </ul>
                </div>
              </RevealSection>
            ))}
          </div>
        </div>
      </section>

      {/* ═══════════════════════════════════════════════════════════════
          TESTIMONIALS — Clean, minimal
      ═══════════════════════════════════════════════════════════════ */}
      <section className="py-28 md:py-36 px-4 relative">
        <div className="absolute inset-0 bg-gradient-to-b from-transparent via-[#2997ff]/[0.015] to-transparent" />
        <div className="container mx-auto max-w-[1100px] relative z-10">
          <RevealSection>
            <div className="text-center mb-16">
              <h2 className="text-4xl md:text-[56px] font-bold tracking-[-0.04em] leading-[1] text-white">
                Loved by teams.
              </h2>
            </div>
          </RevealSection>

          <div className="grid md:grid-cols-3 gap-4">
            {[
              { quote: "TaskFollowUp transformed how our college manages student projects. The workspace feature is a game-changer.", author: "Dr. Priya Sharma", role: "Dean, Engineering College", color: "#2997ff" },
              { quote: "Simple enough for everyone but powerful enough for complex projects. Our productivity went up 40%.", author: "Rahul Verma", role: "Startup Founder", color: "#10b981" },
              { quote: "Our volunteer coordination improved 10x after switching. The real-time updates are incredible.", author: "Anita Desai", role: "NGO Director", color: "#8b5cf6" },
            ].map((t, i) => (
              <RevealSection key={t.author} delay={i * 150}>
                <div className="h-full rounded-3xl bg-white/[0.02] border border-white/[0.06] p-8">
                  <div className="flex gap-1 mb-5">
                    {Array.from({ length: 5 }).map((_, j) => (
                      <Star key={j} className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                    ))}
                  </div>
                  <p className="text-sm text-white/60 leading-relaxed mb-6">&ldquo;{t.quote}&rdquo;</p>
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-full flex items-center justify-center text-[10px] font-bold text-white" style={{ backgroundColor: `${t.color}30`, color: t.color }}>
                      {t.author.split(" ").map(n => n[0]).join("")}
                    </div>
                    <div>
                      <div className="text-xs font-semibold text-white">{t.author}</div>
                      <div className="text-[10px] text-white/30">{t.role}</div>
                    </div>
                  </div>
                </div>
              </RevealSection>
            ))}
          </div>
        </div>
      </section>

      {/* ═══════════════════════════════════════════════════════════════
          CTA — Cinematic final section
      ═══════════════════════════════════════════════════════════════ */}
      <section className="py-36 md:py-44 px-4 relative overflow-hidden">
        <div className="absolute inset-0">
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-[#2997ff]/[0.08] rounded-full blur-[200px]" />
        </div>
        <div className="container mx-auto text-center max-w-[700px] relative z-10">
          <RevealSection>
            <Image src="/kelicalix-logo.png" alt="" width={56} height={56} className="rounded-2xl mx-auto mb-8 shadow-[0_0_40px_rgba(41,151,255,0.2)]" />
          </RevealSection>
          <RevealSection delay={150}>
            <h2 className="text-4xl md:text-[72px] font-bold tracking-[-0.04em] leading-[0.95] text-white mb-5">
              Start building<br />
              <span className="bg-gradient-to-r from-[#2997ff] to-[#5ac8fa] bg-clip-text text-transparent">something great.</span>
            </h2>
          </RevealSection>
          <RevealSection delay={300}>
            <p className="text-base text-white/30 mb-10 max-w-sm mx-auto font-light">
              Free forever for small teams. No credit card required. Set up in under 2 minutes.
            </p>
          </RevealSection>
          <RevealSection delay={450}>
            <div className="flex flex-col sm:flex-row gap-3 justify-center">
              <Link href="/signup">
                <Button size="lg" className="h-14 px-10 rounded-full bg-[#2997ff] hover:bg-[#0071e3] text-white border-0 font-medium text-sm shadow-[0_0_40px_rgba(41,151,255,0.3)] hover:shadow-[0_0_60px_rgba(41,151,255,0.5)] transition-all w-full sm:w-auto">
                  Get Started Free <ArrowRight className="h-4 w-4 ml-1.5" />
                </Button>
              </Link>
              <Link href="/pricing">
                <Button size="lg" variant="outline" className="h-14 px-10 rounded-full border-white/10 text-white/60 hover:text-white hover:bg-white/5 font-medium text-sm w-full sm:w-auto">
                  Compare Plans
                </Button>
              </Link>
            </div>
          </RevealSection>
        </div>
      </section>

      {/* ═══════════════════════════════════════════════════════════════
          FOOTER — Minimal, dark
      ═══════════════════════════════════════════════════════════════ */}
      <footer className="border-t border-white/[0.04] py-14 px-4">
        <div className="container mx-auto max-w-[1100px]">
          <div className="grid grid-cols-2 md:grid-cols-6 gap-8 mb-10">
            <div className="col-span-2">
              <div className="flex items-center gap-2.5 mb-4">
                <Image src="/kelicalix-logo.png" alt="TaskFollowUp" width={24} height={24} className="rounded-lg" />
                <span className="text-sm font-semibold text-white">TaskFollowUp</span>
              </div>
              <p className="text-xs text-white/20 leading-relaxed max-w-[240px]">
                The modern task management platform for teams that want to get things done.
              </p>
            </div>
            <div>
              <h4 className="text-[10px] font-semibold uppercase tracking-[0.15em] text-white/30 mb-4">Product</h4>
              <ul className="space-y-2.5 text-xs text-white/20">
                <li><Link href="#features" className="hover:text-white transition-colors">Features</Link></li>
                <li><Link href="/pricing" className="hover:text-white transition-colors">Pricing</Link></li>
                <li><Link href="/changelog" className="hover:text-white transition-colors">Changelog</Link></li>
                <li><Link href="/status" className="hover:text-white transition-colors">Status</Link></li>
              </ul>
            </div>
            <div>
              <h4 className="text-[10px] font-semibold uppercase tracking-[0.15em] text-white/30 mb-4">Company</h4>
              <ul className="space-y-2.5 text-xs text-white/20">
                <li><Link href="/about" className="hover:text-white transition-colors">About</Link></li>
                <li><Link href="/contact" className="hover:text-white transition-colors">Contact</Link></li>
                <li><Link href="/faq" className="hover:text-white transition-colors">FAQ</Link></li>
              </ul>
            </div>
            <div>
              <h4 className="text-[10px] font-semibold uppercase tracking-[0.15em] text-white/30 mb-4">Legal</h4>
              <ul className="space-y-2.5 text-xs text-white/20">
                <li><Link href="/privacy-policy" className="hover:text-white transition-colors">Privacy</Link></li>
                <li><Link href="/terms" className="hover:text-white transition-colors">Terms</Link></li>
              </ul>
            </div>
            <div>
              <h4 className="text-[10px] font-semibold uppercase tracking-[0.15em] text-white/30 mb-4">Get Started</h4>
              <ul className="space-y-2.5 text-xs text-white/20">
                <li><Link href="/signup" className="hover:text-white transition-colors">Sign Up Free</Link></li>
                <li><Link href="/login" className="hover:text-white transition-colors">Sign In</Link></li>
              </ul>
            </div>
          </div>
          <div className="border-t border-white/[0.04] pt-6 flex flex-col md:flex-row items-center justify-between gap-4">
            <p className="text-[10px] text-white/15">&copy; 2025 TaskFollowUp. All rights reserved.</p>
            <div className="flex items-center gap-4 text-[10px] text-white/15">
              <Link href="/privacy-policy" className="hover:text-white/30 transition-colors">Privacy</Link>
              <Link href="/terms" className="hover:text-white/30 transition-colors">Terms</Link>
              <Link href="/contact" className="hover:text-white/30 transition-colors">Contact</Link>
            </div>
          </div>
        </div>
      </footer>
    </div>
  )
}
