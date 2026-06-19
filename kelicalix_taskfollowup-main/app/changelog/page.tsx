"use client"

import Link from "next/link"
import { Button } from "@/components/ui/button"
import { DarkHeader, DarkFooter } from "@/components/public-layout"
import { ArrowRight, Sparkles, Bug, Zap, Shield, Palette, BarChart3, Users, Bell, Calendar } from "lucide-react"

const changelog = [
  {
    version: "1.4.0",
    date: "February 2025",
    tag: "Latest",
    tagColor: "bg-[#2997ff] text-white",
    items: [
      { type: "new", icon: <Sparkles className="h-3.5 w-3.5" />, text: "3D interactive landing page with Three.js visualizations" },
      { type: "new", icon: <Palette className="h-3.5 w-3.5" />, text: "Complete dark cinematic redesign across all public pages" },
      { type: "new", icon: <BarChart3 className="h-3.5 w-3.5" />, text: "Enterprise plan with SSO, SAML, and dedicated support" },
      { type: "improved", icon: <Zap className="h-3.5 w-3.5" />, text: "Faster page load times with optimized bundle splitting" },
      { type: "improved", icon: <Shield className="h-3.5 w-3.5" />, text: "Enhanced security headers and CSP policies" },
    ],
  },
  {
    version: "1.3.0",
    date: "January 2025",
    tag: null,
    tagColor: "",
    items: [
      { type: "new", icon: <BarChart3 className="h-3.5 w-3.5" />, text: "Advanced analytics dashboard with charts and insights" },
      { type: "new", icon: <Bell className="h-3.5 w-3.5" />, text: "Smart notification system with email alerts" },
      { type: "new", icon: <Users className="h-3.5 w-3.5" />, text: "Team contributions page with activity tracking" },
      { type: "improved", icon: <Zap className="h-3.5 w-3.5" />, text: "Real-time task updates via WebSocket connections" },
      { type: "fix", icon: <Bug className="h-3.5 w-3.5" />, text: "Fixed task assignee display showing 'Unknown' names" },
    ],
  },
  {
    version: "1.2.0",
    date: "December 2024",
    tag: null,
    tagColor: "",
    items: [
      { type: "new", icon: <Calendar className="h-3.5 w-3.5" />, text: "Calendar view for tasks with drag-and-drop scheduling" },
      { type: "new", icon: <Shield className="h-3.5 w-3.5" />, text: "Role-based permissions: Owner, Admin, Manager, Member" },
      { type: "improved", icon: <Palette className="h-3.5 w-3.5" />, text: "Redesigned task detail panel with subtask support" },
      { type: "fix", icon: <Bug className="h-3.5 w-3.5" />, text: "Fixed notification creation for task assignments" },
      { type: "fix", icon: <Bug className="h-3.5 w-3.5" />, text: "Resolved infinite recursion in RLS policies" },
    ],
  },
  {
    version: "1.1.0",
    date: "November 2024",
    tag: null,
    tagColor: "",
    items: [
      { type: "new", icon: <Users className="h-3.5 w-3.5" />, text: "Multi-workspace support with isolated data" },
      { type: "new", icon: <Sparkles className="h-3.5 w-3.5" />, text: "Task comments and @mentions" },
      { type: "improved", icon: <Zap className="h-3.5 w-3.5" />, text: "50% faster dashboard loading with optimistic UI" },
      { type: "fix", icon: <Bug className="h-3.5 w-3.5" />, text: "Fixed role mapping between frontend and database" },
    ],
  },
  {
    version: "1.0.0",
    date: "October 2024",
    tag: "Launch",
    tagColor: "bg-emerald-500/20 text-emerald-400",
    items: [
      { type: "new", icon: <Sparkles className="h-3.5 w-3.5" />, text: "Initial release of TaskFollowUp" },
      { type: "new", icon: <Users className="h-3.5 w-3.5" />, text: "Organization and workspace management" },
      { type: "new", icon: <Shield className="h-3.5 w-3.5" />, text: "Supabase authentication with email verification" },
      { type: "new", icon: <Zap className="h-3.5 w-3.5" />, text: "Task creation, assignment, and tracking" },
    ],
  },
]

const typeColors: Record<string, string> = {
  new: "text-[#2997ff] bg-[#2997ff]/10",
  improved: "text-amber-400 bg-amber-400/10",
  fix: "text-emerald-400 bg-emerald-400/10",
}

const typeLabels: Record<string, string> = {
  new: "New",
  improved: "Improved",
  fix: "Fix",
}

export default function ChangelogPage() {
  return (
    <div className="flex min-h-screen flex-col overflow-x-hidden bg-black text-white">
      <DarkHeader />

      {/* Hero */}
      <section className="pt-32 pb-16 px-4 relative overflow-hidden">
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[600px] h-[300px] bg-[#2997ff]/[0.04] rounded-full blur-[140px]" />
        <div className="container mx-auto max-w-[700px] text-center relative z-10">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#2997ff] mb-4">Changelog</p>
          <h1 className="text-4xl md:text-[64px] font-bold tracking-[-0.04em] leading-[0.95] mb-5">
            What&apos;s new.
          </h1>
          <p className="text-base text-white/40 max-w-[440px] mx-auto font-light">
            Every improvement, feature, and fix — documented as we ship.
          </p>
        </div>
      </section>

      {/* Changelog entries */}
      <section className="pb-28 px-4">
        <div className="container mx-auto max-w-[700px]">
          <div className="space-y-0">
            {changelog.map((release, ri) => (
              <div key={release.version} className="relative">
                {/* Timeline connector */}
                <div className="absolute left-[19px] top-8 bottom-0 w-px bg-white/[0.04]" />

                <div className="flex gap-6 pb-12">
                  {/* Timeline dot */}
                  <div className="flex-shrink-0 mt-1.5">
                    <div className={`w-[10px] h-[10px] rounded-full ${ri === 0 ? "bg-[#2997ff] shadow-[0_0_10px_rgba(41,151,255,0.5)]" : "bg-white/10"} relative z-10`} />
                  </div>

                  {/* Content */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-3 mb-4">
                      <h3 className="text-lg font-bold text-white">v{release.version}</h3>
                      <span className="text-xs text-white/20">{release.date}</span>
                      {release.tag && (
                        <span className={`text-[9px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full ${release.tagColor}`}>
                          {release.tag}
                        </span>
                      )}
                    </div>

                    <div className="space-y-2.5">
                      {release.items.map((item, ii) => (
                        <div key={ii} className="flex items-start gap-3 group">
                          <span className={`text-[9px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full flex-shrink-0 mt-0.5 ${typeColors[item.type]}`}>
                            {typeLabels[item.type]}
                          </span>
                          <span className="text-sm text-white/50 group-hover:text-white/70 transition-colors">{item.text}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="py-20 px-4 border-t border-white/[0.04]">
        <div className="container mx-auto text-center max-w-[500px]">
          <h2 className="text-2xl font-bold text-white mb-3">Stay in the loop.</h2>
          <p className="text-sm text-white/30 mb-6">Get notified when we ship new features.</p>
          <Link href="/signup">
            <Button size="lg" className="h-11 px-8 rounded-full bg-[#2997ff] hover:bg-[#0071e3] text-white border-0 font-medium text-sm shadow-[0_0_20px_rgba(41,151,255,0.2)]">
              Get Started Free <ArrowRight className="h-4 w-4 ml-1.5" />
            </Button>
          </Link>
        </div>
      </section>

      <DarkFooter />
    </div>
  )
}
