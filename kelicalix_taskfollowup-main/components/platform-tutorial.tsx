"use client"

import { useState, useEffect, useCallback } from "react"
import {
  FolderKanban,
  Users,
  CheckCircle2,
  BarChart3,
  Bell,
  Shield,
  Calendar,
  ArrowRight,
  ArrowLeft,
  Sparkles,
  Target,
  Zap,
  Layout,
  Settings,
  ListTodo,
  UserPlus,
  ChevronRight,
  Play,
  X,
} from "lucide-react"

// ─── Animated Illustration Components ───────────────────────────────────────

function DashboardIllustration() {
  return (
    <div className="relative w-full max-w-[340px] mx-auto">
      <div className="rounded-2xl bg-white/[0.04] border border-white/[0.08] p-4 backdrop-blur-sm">
        {/* Top bar */}
        <div className="flex items-center gap-2 mb-4">
          <div className="w-3 h-3 rounded-full bg-red-400/60" />
          <div className="w-3 h-3 rounded-full bg-yellow-400/60" />
          <div className="w-3 h-3 rounded-full bg-green-400/60" />
          <div className="flex-1 h-5 rounded-md bg-white/[0.04] ml-3" />
        </div>
        {/* Sidebar + Content */}
        <div className="flex gap-3">
          <div className="w-16 space-y-2">
            {[1, 2, 3, 4, 5].map((i) => (
              <div
                key={i}
                className={`h-6 rounded-md transition-all duration-700 ${
                  i === 1 ? "bg-[#2997ff]/30 border border-[#2997ff]/40" : "bg-white/[0.03]"
                }`}
                style={{ animationDelay: `${i * 150}ms` }}
              />
            ))}
          </div>
          <div className="flex-1 space-y-2">
            {/* Stats row */}
            <div className="grid grid-cols-3 gap-2">
              {[
                { color: "bg-blue-500/20", label: "12" },
                { color: "bg-emerald-500/20", label: "8" },
                { color: "bg-violet-500/20", label: "94%" },
              ].map((stat, i) => (
                <div
                  key={i}
                  className={`${stat.color} rounded-lg p-2 text-center animate-fade-in-up`}
                  style={{ animationDelay: `${(i + 1) * 200}ms` }}
                >
                  <div className="text-xs font-bold text-white/80">{stat.label}</div>
                  <div className="w-full h-1 rounded bg-white/10 mt-1">
                    <div
                      className="h-full rounded bg-white/30 animate-progress-fill"
                      style={{ animationDelay: `${(i + 1) * 300}ms` }}
                    />
                  </div>
                </div>
              ))}
            </div>
            {/* Task list */}
            <div className="space-y-1.5">
              {["Design Review", "Sprint Planning", "Code Review", "Deploy v2.0"].map((task, i) => (
                <div
                  key={task}
                  className="flex items-center gap-2 p-1.5 rounded-md bg-white/[0.02] border border-white/[0.04] animate-fade-in-left"
                  style={{ animationDelay: `${(i + 3) * 150}ms` }}
                >
                  <div className={`w-3 h-3 rounded-sm border ${i < 2 ? "bg-[#2997ff]/40 border-[#2997ff]/60" : "border-white/10"}`}>
                    {i < 2 && <CheckCircle2 className="w-3 h-3 text-[#2997ff]" />}
                  </div>
                  <span className={`text-[9px] ${i < 2 ? "text-white/40 line-through" : "text-white/60"}`}>{task}</span>
                  <div className="ml-auto flex gap-1">
                    <div className="w-4 h-4 rounded-full bg-gradient-to-br from-blue-400/40 to-violet-400/40" />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
      {/* Floating notification */}
      <div className="absolute -top-3 -right-3 animate-bounce-slow">
        <div className="bg-[#2997ff]/20 border border-[#2997ff]/30 rounded-xl px-3 py-1.5 backdrop-blur-sm">
          <div className="flex items-center gap-1.5">
            <Bell className="w-3 h-3 text-[#2997ff]" />
            <span className="text-[8px] text-[#2997ff] font-medium">3 new updates</span>
          </div>
        </div>
      </div>
    </div>
  )
}

function WorkspaceIllustration() {
  return (
    <div className="relative w-full max-w-[340px] mx-auto">
      <div className="grid grid-cols-2 gap-3">
        {[
          { name: "Engineering", icon: "⚡", color: "from-blue-500/20 to-cyan-500/20", members: 12, tasks: 34 },
          { name: "Design", icon: "🎨", color: "from-violet-500/20 to-pink-500/20", members: 8, tasks: 21 },
          { name: "Marketing", icon: "📢", color: "from-orange-500/20 to-yellow-500/20", members: 6, tasks: 15 },
          { name: "Research", icon: "🔬", color: "from-emerald-500/20 to-teal-500/20", members: 4, tasks: 9 },
        ].map((ws, i) => (
          <div
            key={ws.name}
            className={`rounded-2xl bg-gradient-to-br ${ws.color} border border-white/[0.08] p-4 backdrop-blur-sm hover:scale-105 transition-transform cursor-pointer animate-fade-in-up`}
            style={{ animationDelay: `${i * 200}ms` }}
          >
            <div className="text-2xl mb-2">{ws.icon}</div>
            <div className="text-xs font-semibold text-white/80 mb-2">{ws.name}</div>
            <div className="flex items-center gap-3 text-[9px] text-white/40">
              <span className="flex items-center gap-1">
                <Users className="w-2.5 h-2.5" /> {ws.members}
              </span>
              <span className="flex items-center gap-1">
                <ListTodo className="w-2.5 h-2.5" /> {ws.tasks}
              </span>
            </div>
            <div className="mt-2 h-1 rounded bg-white/[0.06]">
              <div
                className="h-full rounded bg-white/20 animate-progress-fill"
                style={{ animationDelay: `${(i + 1) * 400}ms` }}
              />
            </div>
          </div>
        ))}
      </div>
      {/* Plus button */}
      <div className="absolute -bottom-4 left-1/2 -translate-x-1/2 animate-pulse-slow">
        <div className="w-10 h-10 rounded-full bg-[#2997ff]/20 border border-[#2997ff]/30 flex items-center justify-center backdrop-blur-sm">
          <span className="text-[#2997ff] text-lg font-light">+</span>
        </div>
      </div>
    </div>
  )
}

function TaskIllustration() {
  return (
    <div className="relative w-full max-w-[340px] mx-auto">
      {/* Kanban board */}
      <div className="flex gap-2.5">
        {[
          { title: "To Do", color: "text-orange-400", items: ["Research API", "Write docs"] },
          { title: "In Progress", color: "text-blue-400", items: ["Build UI", "Test auth"] },
          { title: "Done", color: "text-emerald-400", items: ["Setup DB", "Deploy CI"] },
        ].map((col, ci) => (
          <div key={col.title} className="flex-1 space-y-2 animate-fade-in-up" style={{ animationDelay: `${ci * 250}ms` }}>
            <div className="flex items-center gap-1.5 mb-2">
              <div className={`w-2 h-2 rounded-full ${col.color.replace("text-", "bg-")}`} />
              <span className={`text-[9px] font-semibold ${col.color}`}>{col.title}</span>
              <span className="text-[8px] text-white/20 ml-auto">{col.items.length}</span>
            </div>
            {col.items.map((item, ii) => (
              <div
                key={item}
                className="rounded-xl bg-white/[0.04] border border-white/[0.06] p-2.5 hover:bg-white/[0.06] transition-colors animate-fade-in-left"
                style={{ animationDelay: `${(ci * 2 + ii + 1) * 150}ms` }}
              >
                <div className="text-[9px] text-white/70 font-medium mb-1.5">{item}</div>
                <div className="flex items-center justify-between">
                  <div className="flex -space-x-1">
                    {[0, 1].map((a) => (
                      <div key={a} className="w-4 h-4 rounded-full bg-gradient-to-br from-blue-400/30 to-violet-400/30 border border-black/20" />
                    ))}
                  </div>
                  <div className={`text-[7px] px-1.5 py-0.5 rounded-full ${
                    ci === 2 ? "bg-emerald-500/15 text-emerald-400" : ci === 1 ? "bg-blue-500/15 text-blue-400" : "bg-orange-500/15 text-orange-400"
                  }`}>
                    {ci === 2 ? "Done" : ci === 1 ? "Active" : "Pending"}
                  </div>
                </div>
              </div>
            ))}
          </div>
        ))}
      </div>
      {/* Drag indicator */}
      <div className="absolute top-1/2 left-[33%] -translate-y-1/2 animate-drag-hint">
        <div className="w-5 h-5 rounded-full bg-[#2997ff]/30 border border-[#2997ff]/50 flex items-center justify-center">
          <ChevronRight className="w-3 h-3 text-[#2997ff]" />
        </div>
      </div>
    </div>
  )
}

function TeamIllustration() {
  const members = [
    { name: "Alex", role: "Owner", color: "from-amber-400/30 to-orange-400/30", badge: "bg-amber-500/20 text-amber-400" },
    { name: "Sarah", role: "Admin", color: "from-violet-400/30 to-purple-400/30", badge: "bg-violet-500/20 text-violet-400" },
    { name: "Mike", role: "Manager", color: "from-blue-400/30 to-cyan-400/30", badge: "bg-blue-500/20 text-blue-400" },
    { name: "Lisa", role: "Member", color: "from-emerald-400/30 to-teal-400/30", badge: "bg-emerald-500/20 text-emerald-400" },
  ]

  return (
    <div className="relative w-full max-w-[340px] mx-auto space-y-3">
      {members.map((m, i) => (
        <div
          key={m.name}
          className="flex items-center gap-3 p-3 rounded-xl bg-white/[0.03] border border-white/[0.06] hover:bg-white/[0.05] transition-all animate-fade-in-left"
          style={{ animationDelay: `${i * 200}ms` }}
        >
          <div className={`w-9 h-9 rounded-full bg-gradient-to-br ${m.color} flex items-center justify-center text-xs font-bold text-white/80`}>
            {m.name[0]}
          </div>
          <div className="flex-1">
            <div className="text-xs font-medium text-white/80">{m.name}</div>
            <div className="text-[9px] text-white/30">{m.name.toLowerCase()}@company.com</div>
          </div>
          <div className={`text-[8px] px-2 py-0.5 rounded-full font-medium ${m.badge}`}>
            {m.role}
          </div>
        </div>
      ))}
      {/* Invite button */}
      <div className="flex items-center gap-2 p-3 rounded-xl border border-dashed border-[#2997ff]/20 hover:border-[#2997ff]/40 transition-colors cursor-pointer animate-fade-in-up" style={{ animationDelay: "900ms" }}>
        <div className="w-9 h-9 rounded-full bg-[#2997ff]/10 flex items-center justify-center">
          <UserPlus className="w-4 h-4 text-[#2997ff]/60" />
        </div>
        <span className="text-xs text-[#2997ff]/60 font-medium">Invite team member...</span>
      </div>
    </div>
  )
}

function AnalyticsIllustration() {
  return (
    <div className="relative w-full max-w-[340px] mx-auto space-y-3">
      {/* Chart area */}
      <div className="rounded-2xl bg-white/[0.04] border border-white/[0.08] p-4">
        <div className="flex items-center justify-between mb-3">
          <span className="text-[9px] font-semibold text-white/60">Task Completion Rate</span>
          <span className="text-[8px] text-emerald-400">+12% ↑</span>
        </div>
        {/* Bar chart */}
        <div className="flex items-end gap-1.5 h-24">
          {[40, 55, 35, 70, 60, 85, 75, 90, 65, 80, 95, 88].map((h, i) => (
            <div key={i} className="flex-1 flex flex-col justify-end">
              <div
                className="rounded-t-sm bg-gradient-to-t from-[#2997ff]/40 to-[#2997ff]/20 animate-bar-grow"
                style={{
                  height: `${h}%`,
                  animationDelay: `${i * 100}ms`,
                }}
              />
            </div>
          ))}
        </div>
        <div className="flex justify-between mt-2">
          <span className="text-[7px] text-white/20">Jan</span>
          <span className="text-[7px] text-white/20">Jun</span>
          <span className="text-[7px] text-white/20">Dec</span>
        </div>
      </div>
      {/* Stats */}
      <div className="grid grid-cols-3 gap-2">
        {[
          { label: "Completed", value: "847", icon: <CheckCircle2 className="w-3 h-3" />, color: "text-emerald-400 bg-emerald-500/10" },
          { label: "In Progress", value: "123", icon: <Target className="w-3 h-3" />, color: "text-blue-400 bg-blue-500/10" },
          { label: "Overdue", value: "12", icon: <Bell className="w-3 h-3" />, color: "text-red-400 bg-red-500/10" },
        ].map((s, i) => (
          <div
            key={s.label}
            className="rounded-xl bg-white/[0.03] border border-white/[0.06] p-2.5 text-center animate-fade-in-up"
            style={{ animationDelay: `${(i + 6) * 150}ms` }}
          >
            <div className={`w-6 h-6 rounded-lg ${s.color} flex items-center justify-center mx-auto mb-1.5`}>{s.icon}</div>
            <div className="text-sm font-bold text-white/80">{s.value}</div>
            <div className="text-[7px] text-white/30">{s.label}</div>
          </div>
        ))}
      </div>
    </div>
  )
}

function AdminIllustration() {
  return (
    <div className="relative w-full max-w-[340px] mx-auto">
      <div className="rounded-2xl bg-white/[0.04] border border-white/[0.08] p-4 backdrop-blur-sm">
        {/* Admin header */}
        <div className="flex items-center gap-2 mb-4">
          <div className="p-1.5 rounded-lg bg-[#2997ff]/10">
            <Shield className="w-3.5 h-3.5 text-[#2997ff]" />
          </div>
          <span className="text-[10px] font-semibold text-white/70">Admin Console</span>
        </div>
        {/* Nav items */}
        <div className="flex gap-3">
          <div className="w-20 space-y-1">
            {[
              { icon: <Users className="w-2.5 h-2.5" />, label: "Members", active: true },
              { icon: <FolderKanban className="w-2.5 h-2.5" />, label: "Workspaces", active: false },
              { icon: <BarChart3 className="w-2.5 h-2.5" />, label: "Usage", active: false },
              { icon: <Settings className="w-2.5 h-2.5" />, label: "Settings", active: false },
            ].map((item, i) => (
              <div
                key={item.label}
                className={`flex items-center gap-1.5 px-2 py-1.5 rounded-lg text-[8px] transition-all animate-fade-in-left ${
                  item.active ? "bg-[#2997ff]/20 text-[#2997ff]" : "text-white/30 hover:text-white/50"
                }`}
                style={{ animationDelay: `${i * 100}ms` }}
              >
                {item.icon}
                {item.label}
              </div>
            ))}
          </div>
          <div className="flex-1 space-y-2">
            {/* Usage bars */}
            {[
              { label: "Members", value: "12/50", pct: 24, color: "bg-blue-500/40" },
              { label: "Workspaces", value: "3/10", pct: 30, color: "bg-violet-500/40" },
              { label: "Storage", value: "45MB/100MB", pct: 45, color: "bg-emerald-500/40" },
            ].map((bar, i) => (
              <div key={bar.label} className="animate-fade-in-up" style={{ animationDelay: `${(i + 2) * 200}ms` }}>
                <div className="flex justify-between text-[8px] mb-1">
                  <span className="text-white/40">{bar.label}</span>
                  <span className="text-white/30">{bar.value}</span>
                </div>
                <div className="h-1.5 rounded bg-white/[0.04]">
                  <div className={`h-full rounded ${bar.color} animate-progress-fill`} style={{ width: `${bar.pct}%`, animationDelay: `${(i + 2) * 300}ms` }} />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}

// ─── Tutorial Steps ─────────────────────────────────────────────────────────

const tutorialSteps = [
  {
    id: "welcome",
    title: "Welcome to TaskFollowUp",
    subtitle: "Your all-in-one platform for team collaboration",
    description: "Let's take a quick tour to help you get the most out of TaskFollowUp. This will only take a minute.",
    icon: <Sparkles className="w-6 h-6" />,
    color: "#2997ff",
    illustration: <DashboardIllustration />,
  },
  {
    id: "workspaces",
    title: "Organize with Workspaces",
    subtitle: "Separate spaces for every team & project",
    description: "Create dedicated workspaces for different departments, projects, or initiatives. Each workspace has its own tasks, members, and settings — keeping everything organized.",
    icon: <FolderKanban className="w-6 h-6" />,
    color: "#a78bfa",
    illustration: <WorkspaceIllustration />,
  },
  {
    id: "tasks",
    title: "Manage Tasks Visually",
    subtitle: "Drag, drop, and track with ease",
    description: "Create tasks with subtasks, priorities, labels, and due dates. Use the Kanban board to drag tasks between columns, or switch to calendar view for deadline tracking.",
    icon: <ListTodo className="w-6 h-6" />,
    color: "#f59e0b",
    illustration: <TaskIllustration />,
  },
  {
    id: "team",
    title: "Collaborate with Your Team",
    subtitle: "Invite members and assign roles",
    description: "Invite team members via email, assign roles (Owner, Admin, Manager, Member), and control permissions. Everyone stays in the loop with real-time notifications.",
    icon: <Users className="w-6 h-6" />,
    color: "#34d399",
    illustration: <TeamIllustration />,
  },
  {
    id: "analytics",
    title: "Track Progress & Analytics",
    subtitle: "Data-driven insights at your fingertips",
    description: "Monitor task completion rates, team productivity, and workload distribution with beautiful charts and dashboards. Identify bottlenecks and celebrate wins.",
    icon: <BarChart3 className="w-6 h-6" />,
    color: "#2997ff",
    illustration: <AnalyticsIllustration />,
  },
  {
    id: "admin",
    title: "Powerful Admin Console",
    subtitle: "Full control over your organization",
    description: "Manage members, billing, usage limits, and organization settings from a centralized admin console. Monitor contributions and keep your team accountable.",
    icon: <Shield className="w-6 h-6" />,
    color: "#f472b6",
    illustration: <AdminIllustration />,
  },
]

// ─── Main Tutorial Component ────────────────────────────────────────────────

interface PlatformTutorialProps {
  onComplete: () => void
  onSkip?: () => void
}

export function PlatformTutorial({ onComplete, onSkip }: PlatformTutorialProps) {
  const [currentStep, setCurrentStep] = useState(0)
  const [isAnimating, setIsAnimating] = useState(false)
  const [slideDirection, setSlideDirection] = useState<"left" | "right">("right")

  const step = tutorialSteps[currentStep]
  const isLastStep = currentStep === tutorialSteps.length - 1
  const isFirstStep = currentStep === 0

  const goToStep = useCallback((direction: "next" | "prev") => {
    if (isAnimating) return
    setIsAnimating(true)
    setSlideDirection(direction === "next" ? "left" : "right")

    setTimeout(() => {
      if (direction === "next") {
        if (isLastStep) {
          onComplete()
          return
        }
        setCurrentStep((s) => s + 1)
      } else {
        setCurrentStep((s) => Math.max(0, s - 1))
      }
      setSlideDirection(direction === "next" ? "right" : "left")
      setTimeout(() => setIsAnimating(false), 50)
    }, 300)
  }, [isAnimating, isLastStep, onComplete])

  // Keyboard navigation
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight" || e.key === "Enter") goToStep("next")
      else if (e.key === "ArrowLeft" && !isFirstStep) goToStep("prev")
      else if (e.key === "Escape" && onSkip) onSkip()
    }
    window.addEventListener("keydown", handleKeyDown)
    return () => window.removeEventListener("keydown", handleKeyDown)
  }, [goToStep, isFirstStep, onSkip])

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black">
      {/* Gradient background */}
      <div className="absolute inset-0 overflow-hidden">
        <div
          className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[600px] rounded-full blur-[200px] transition-colors duration-1000"
          style={{ backgroundColor: `${step.color}08` }}
        />
        <div
          className="absolute bottom-0 left-1/2 -translate-x-1/2 w-[600px] h-[400px] rounded-full blur-[160px] transition-colors duration-1000"
          style={{ backgroundColor: `${step.color}05` }}
        />
      </div>

      {/* Skip button */}
      {onSkip && (
        <button
          onClick={onSkip}
          className="absolute top-6 right-6 z-20 flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/[0.04] border border-white/[0.08] text-[10px] text-white/30 hover:text-white/60 hover:bg-white/[0.08] transition-all"
        >
          Skip tour
          <X className="w-3 h-3" />
        </button>
      )}

      {/* Main content */}
      <div className="relative z-10 w-full max-w-3xl mx-4">
        {/* Step indicator */}
        <div className="flex items-center justify-center gap-2 mb-8">
          {tutorialSteps.map((_, i) => (
            <button
              key={i}
              onClick={() => {
                if (i !== currentStep && !isAnimating) {
                  setIsAnimating(true)
                  setSlideDirection(i > currentStep ? "left" : "right")
                  setTimeout(() => {
                    setCurrentStep(i)
                    setSlideDirection(i > currentStep ? "right" : "left")
                    setTimeout(() => setIsAnimating(false), 50)
                  }, 300)
                }
              }}
              className={`transition-all duration-300 rounded-full ${
                i === currentStep
                  ? "w-8 h-2"
                  : i < currentStep
                  ? "w-2 h-2 opacity-60"
                  : "w-2 h-2 opacity-20"
              }`}
              style={{
                backgroundColor: i <= currentStep ? step.color : "rgba(255,255,255,0.2)",
              }}
            />
          ))}
        </div>

        {/* Content card */}
        <div
          className={`transition-all duration-300 ${
            isAnimating
              ? slideDirection === "left"
                ? "opacity-0 -translate-x-8"
                : "opacity-0 translate-x-8"
              : "opacity-100 translate-x-0"
          }`}
        >
          <div className="grid md:grid-cols-2 gap-8 items-center">
            {/* Left: Text content */}
            <div className="text-center md:text-left order-2 md:order-1">
              {/* Icon */}
              <div
                className="inline-flex p-3 rounded-2xl mb-5"
                style={{ backgroundColor: `${step.color}15` }}
              >
                <div style={{ color: step.color }}>{step.icon}</div>
              </div>

              <h2 className="text-2xl md:text-3xl font-bold text-white tracking-tight mb-2">
                {step.title}
              </h2>
              <p className="text-sm font-medium mb-4" style={{ color: `${step.color}cc` }}>
                {step.subtitle}
              </p>
              <p className="text-sm text-white/40 leading-relaxed max-w-md">
                {step.description}
              </p>

              {/* Navigation */}
              <div className="flex items-center gap-3 mt-8 justify-center md:justify-start">
                {!isFirstStep && (
                  <button
                    onClick={() => goToStep("prev")}
                    className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-white/[0.04] border border-white/[0.08] text-xs text-white/50 hover:text-white/80 hover:bg-white/[0.08] transition-all"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    Back
                  </button>
                )}
                <button
                  onClick={() => goToStep("next")}
                  className="flex items-center gap-2 px-6 py-2.5 rounded-xl text-sm font-medium text-white transition-all hover:scale-105 shadow-lg"
                  style={{
                    backgroundColor: step.color,
                    boxShadow: `0 0 40px ${step.color}30`,
                  }}
                >
                  {isLastStep ? (
                    <>
                      Get Started
                      <Zap className="w-4 h-4" />
                    </>
                  ) : (
                    <>
                      Next
                      <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </button>
              </div>

              {/* Step counter */}
              <p className="text-[10px] text-white/15 mt-4">
                {currentStep + 1} of {tutorialSteps.length}
              </p>
            </div>

            {/* Right: Illustration */}
            <div className="order-1 md:order-2">
              {step.illustration}
            </div>
          </div>
        </div>

        {/* Keyboard hint */}
        <div className="flex items-center justify-center gap-4 mt-10 text-[9px] text-white/10">
          <span className="flex items-center gap-1">
            <kbd className="px-1.5 py-0.5 rounded bg-white/[0.04] border border-white/[0.06]">←</kbd>
            <kbd className="px-1.5 py-0.5 rounded bg-white/[0.04] border border-white/[0.06]">→</kbd>
            Navigate
          </span>
          <span className="flex items-center gap-1">
            <kbd className="px-1.5 py-0.5 rounded bg-white/[0.04] border border-white/[0.06]">Enter</kbd>
            Continue
          </span>
          <span className="flex items-center gap-1">
            <kbd className="px-1.5 py-0.5 rounded bg-white/[0.04] border border-white/[0.06]">Esc</kbd>
            Skip
          </span>
        </div>
      </div>
    </div>
  )
}
