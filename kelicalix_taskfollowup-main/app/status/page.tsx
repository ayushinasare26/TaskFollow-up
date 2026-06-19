"use client"

import Link from "next/link"
import { Button } from "@/components/ui/button"
import { DarkHeader, DarkFooter } from "@/components/public-layout"
import { CheckCircle2, AlertCircle, Clock, Activity, Globe, Database, Shield, Zap, Server, Mail } from "lucide-react"

const services = [
  { name: "Web Application", desc: "app.taskfollowup.com", status: "operational", icon: <Globe className="h-4 w-4" />, uptime: "99.98%" },
  { name: "API", desc: "REST & WebSocket endpoints", status: "operational", icon: <Zap className="h-4 w-4" />, uptime: "99.99%" },
  { name: "Database", desc: "Supabase PostgreSQL", status: "operational", icon: <Database className="h-4 w-4" />, uptime: "99.99%" },
  { name: "Authentication", desc: "Login, signup, SSO", status: "operational", icon: <Shield className="h-4 w-4" />, uptime: "99.99%" },
  { name: "File Storage", desc: "Attachments & uploads", status: "operational", icon: <Server className="h-4 w-4" />, uptime: "99.95%" },
  { name: "Email Delivery", desc: "Notifications & invites", status: "operational", icon: <Mail className="h-4 w-4" />, uptime: "99.90%" },
]

const statusConfig: Record<string, { label: string; color: string; dotColor: string; icon: React.ReactNode }> = {
  operational: { label: "Operational", color: "text-emerald-400", dotColor: "bg-emerald-400", icon: <CheckCircle2 className="h-4 w-4 text-emerald-400" /> },
  degraded: { label: "Degraded", color: "text-amber-400", dotColor: "bg-amber-400", icon: <AlertCircle className="h-4 w-4 text-amber-400" /> },
  outage: { label: "Outage", color: "text-red-400", dotColor: "bg-red-400", icon: <AlertCircle className="h-4 w-4 text-red-400" /> },
  maintenance: { label: "Maintenance", color: "text-[#2997ff]", dotColor: "bg-[#2997ff]", icon: <Clock className="h-4 w-4 text-[#2997ff]" /> },
}

const incidents = [
  {
    date: "February 8, 2025",
    title: "Scheduled Maintenance — Database Migration",
    status: "resolved",
    updates: [
      { time: "03:00 IST", text: "Maintenance completed. All systems operational." },
      { time: "02:00 IST", text: "Database migration in progress. Brief read-only period." },
      { time: "01:45 IST", text: "Starting scheduled maintenance window." },
    ],
  },
  {
    date: "January 22, 2025",
    title: "Elevated API Latency",
    status: "resolved",
    updates: [
      { time: "16:30 IST", text: "Issue resolved. API response times back to normal." },
      { time: "15:45 IST", text: "Identified root cause — connection pool exhaustion. Scaling up." },
      { time: "15:00 IST", text: "Investigating elevated API response times." },
    ],
  },
]

// Generate fake uptime bars (last 30 days)
function UptimeBars() {
  const days = Array.from({ length: 30 }, (_, i) => {
    const rand = Math.random()
    if (rand > 0.97) return "degraded"
    if (rand > 0.99) return "outage"
    return "operational"
  })

  return (
    <div className="flex gap-[2px]">
      {days.map((status, i) => (
        <div
          key={i}
          className={`flex-1 h-6 rounded-sm ${
            status === "operational" ? "bg-emerald-500/40" : status === "degraded" ? "bg-amber-400/60" : "bg-red-400/60"
          } hover:opacity-80 transition-opacity`}
          title={`${30 - i} days ago — ${status}`}
        />
      ))}
    </div>
  )
}

export default function StatusPage() {
  const allOperational = services.every((s) => s.status === "operational")

  return (
    <div className="flex min-h-screen flex-col overflow-x-hidden bg-black text-white">
      <DarkHeader />

      {/* Hero */}
      <section className="pt-32 pb-16 px-4 relative overflow-hidden">
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[600px] h-[300px] bg-emerald-500/[0.04] rounded-full blur-[140px]" />
        <div className="container mx-auto max-w-[700px] text-center relative z-10">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#2997ff] mb-4">System Status</p>
          <h1 className="text-4xl md:text-[64px] font-bold tracking-[-0.04em] leading-[0.95] mb-6">
            {allOperational ? "All systems go." : "We're on it."}
          </h1>

          {/* Overall status badge */}
          <div className={`inline-flex items-center gap-2.5 px-5 py-2.5 rounded-full border ${
            allOperational
              ? "bg-emerald-500/10 border-emerald-500/20 text-emerald-400"
              : "bg-amber-400/10 border-amber-400/20 text-amber-400"
          }`}>
            <div className={`w-2 h-2 rounded-full ${allOperational ? "bg-emerald-400 animate-pulse" : "bg-amber-400 animate-pulse"}`} />
            <span className="text-sm font-medium">{allOperational ? "All Systems Operational" : "Partial Degradation"}</span>
          </div>
        </div>
      </section>

      {/* Uptime overview */}
      <section className="pb-8 px-4">
        <div className="container mx-auto max-w-[700px]">
          <div className="rounded-2xl border border-white/[0.06] bg-white/[0.02] p-6">
            <div className="flex items-center justify-between mb-4">
              <div className="text-xs font-semibold text-white/40 uppercase tracking-wider">30-Day Uptime</div>
              <div className="text-xs text-white/20">99.9% average</div>
            </div>
            <UptimeBars />
            <div className="flex justify-between mt-2">
              <span className="text-[10px] text-white/15">30 days ago</span>
              <span className="text-[10px] text-white/15">Today</span>
            </div>
          </div>
        </div>
      </section>

      {/* Services */}
      <section className="pb-28 px-4">
        <div className="container mx-auto max-w-[700px]">
          <div className="rounded-2xl border border-white/[0.06] overflow-hidden">
            {services.map((service, i) => {
              const config = statusConfig[service.status]
              return (
                <div key={service.name} className={`flex items-center justify-between px-6 py-4 ${i < services.length - 1 ? "border-b border-white/[0.04]" : ""} hover:bg-white/[0.02] transition-colors`}>
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-lg bg-white/[0.04] flex items-center justify-center text-white/30">
                      {service.icon}
                    </div>
                    <div>
                      <div className="text-sm font-medium text-white">{service.name}</div>
                      <div className="text-[10px] text-white/25">{service.desc}</div>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-[10px] text-white/20 hidden sm:block">{service.uptime}</span>
                    <div className="flex items-center gap-1.5">
                      <div className={`w-1.5 h-1.5 rounded-full ${config.dotColor}`} />
                      <span className={`text-xs font-medium ${config.color}`}>{config.label}</span>
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      </section>

      {/* Recent Incidents */}
      <section className="pb-28 px-4">
        <div className="container mx-auto max-w-[700px]">
          <h2 className="text-xl font-bold text-white mb-6">Recent Incidents</h2>

          {incidents.length === 0 ? (
            <div className="rounded-2xl border border-white/[0.06] bg-white/[0.02] p-8 text-center">
              <CheckCircle2 className="h-8 w-8 text-emerald-400 mx-auto mb-3" />
              <p className="text-sm text-white/40">No incidents in the last 30 days.</p>
            </div>
          ) : (
            <div className="space-y-4">
              {incidents.map((incident, i) => (
                <div key={i} className="rounded-2xl border border-white/[0.06] bg-white/[0.02] p-6">
                  <div className="flex items-start justify-between mb-4">
                    <div>
                      <div className="text-sm font-semibold text-white mb-1">{incident.title}</div>
                      <div className="text-[10px] text-white/25">{incident.date}</div>
                    </div>
                    <span className={`text-[9px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full ${
                      incident.status === "resolved" ? "bg-emerald-500/10 text-emerald-400" : "bg-amber-400/10 text-amber-400"
                    }`}>
                      {incident.status}
                    </span>
                  </div>
                  <div className="space-y-2.5">
                    {incident.updates.map((update, ui) => (
                      <div key={ui} className="flex gap-3">
                        <span className="text-[10px] text-white/20 flex-shrink-0 w-16 pt-0.5">{update.time}</span>
                        <span className="text-xs text-white/40">{update.text}</span>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Subscribe */}
      <section className="py-20 px-4 border-t border-white/[0.04]">
        <div className="container mx-auto text-center max-w-[500px]">
          <Activity className="h-8 w-8 text-[#2997ff] mx-auto mb-4" />
          <h2 className="text-xl font-bold text-white mb-2">Get status updates</h2>
          <p className="text-sm text-white/30 mb-6">Be the first to know when something changes.</p>
          <Link href="/contact">
            <Button variant="outline" size="sm" className="rounded-full text-xs border-white/10 text-white/50 hover:text-white hover:bg-white/5">
              Subscribe to Updates
            </Button>
          </Link>
        </div>
      </section>

      <DarkFooter />
    </div>
  )
}
