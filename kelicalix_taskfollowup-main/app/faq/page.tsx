"use client"

import { useState } from "react"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { DarkHeader, DarkFooter } from "@/components/public-layout"
import { Search, MessageCircle, ChevronRight } from "lucide-react"

const faqCategories = [
  {
    name: "Getting Started",
    icon: "🚀",
    questions: [
      { q: "How do I create an account?", a: "Click the 'Get Started' button on our homepage, fill in your details, verify your email, and you're ready to go! You can start with our free plan and upgrade anytime." },
      { q: "How do I create my first workspace?", a: "After signing up and creating your organization, go to the dashboard and click 'Create Workspace'. Give it a name, add a description, and invite your team members." },
      { q: "Can I invite team members to my organization?", a: "Yes! As an admin or owner, go to Admin → Members and click 'Invite Member'. Enter their email address and select their role. They'll receive an invitation email to join." },
      { q: "What's the difference between an organization and a workspace?", a: "An organization is your top-level account (like your company or school). Workspaces are projects or departments within your organization where you create and manage tasks." },
    ],
  },
  {
    name: "Tasks & Projects",
    icon: "✅",
    questions: [
      { q: "How do I create a task?", a: "Open a workspace, click the '+ Add Task' button, enter the task details including title, description, due date, and assignees. You can also add subtasks, set priorities, and attach files." },
      { q: "Can I assign tasks to multiple people?", a: "Yes! When creating or editing a task, you can assign it to multiple team members. Each assignee will be notified and can track the task in their dashboard." },
      { q: "How do subtasks work?", a: "Subtasks help break down large tasks into smaller, manageable pieces. Click on a task to open it, then add subtasks in the 'Subtasks' tab. Each subtask can have its own assignee and due date." },
      { q: "Can I set recurring tasks?", a: "This feature is coming soon! We're working on adding recurring task functionality to help you automate repetitive work." },
      { q: "How do I track task progress?", a: "Each task has a progress bar that updates based on subtask completion. You can also manually set progress percentage. The dashboard shows overall workspace and task statistics." },
    ],
  },
  {
    name: "Billing & Plans",
    icon: "💳",
    questions: [
      { q: "What's included in the free plan?", a: "The free plan includes up to 5 team members, 3 workspaces, 100MB storage, basic task management, calendar views, and email support. Perfect for small teams getting started." },
      { q: "What does the Pro plan offer?", a: "Pro plan (₹2,499/month) includes unlimited members, unlimited workspaces, 10GB storage, advanced analytics, file attachments, priority support, custom roles & permissions, and audit logs." },
      { q: "Can I upgrade or downgrade my plan?", a: "Yes! You can change your plan anytime from Admin → Billing. Upgrades take effect immediately, and downgrades take effect at the end of your current billing cycle." },
      { q: "What payment methods do you accept?", a: "We accept all major credit/debit cards, UPI, net banking, and wallets through our secure payment partner Razorpay." },
      { q: "Is there a free trial for Pro?", a: "Yes! You get a 14-day free trial of Pro features when you sign up. No credit card required to start the trial." },
      { q: "Can I get a refund?", a: "We offer a 7-day money-back guarantee for new Pro subscriptions. Contact support@taskfollowup.com within 7 days of your first payment for a full refund." },
    ],
  },
  {
    name: "Account & Security",
    icon: "🔒",
    questions: [
      { q: "How do I reset my password?", a: "Click 'Forgot Password' on the login page, enter your email, and we'll send you a reset link. The link expires in 1 hour for security." },
      { q: "Is my data secure?", a: "Absolutely. We use industry-standard encryption (TLS/SSL for transit, AES-256 for storage), secure cloud infrastructure, and regular security audits. Your data is never sold to third parties." },
      { q: "Can I export my data?", a: "Yes! Go to your workspace or admin settings to export your tasks and data in Excel or PDF format. You own your data and can export it anytime." },
      { q: "How do I delete my account?", a: "Contact support@taskfollowup.com to request account deletion. We'll process your request within 48 hours and permanently delete all your data." },
      { q: "What happens to my data if I cancel my subscription?", a: "Your data remains accessible on the free plan. If you exceed free plan limits, you'll need to upgrade or remove excess data to continue using all features." },
    ],
  },
  {
    name: "Collaboration",
    icon: "👥",
    questions: [
      { q: "How do comments work?", a: "Open any task and go to the 'Comments' tab to add comments. Team members assigned to the task will be notified. You can @mention specific people too." },
      { q: "Can I attach files to tasks?", a: "Yes! Pro plan users can attach files to tasks. Click the attachment icon in the task detail view to upload files. We support images, documents, and more." },
      { q: "How do notifications work?", a: "You'll receive notifications for task assignments, comments, due date reminders, and mentions. Customize your notification preferences in Settings → Notifications." },
      { q: "Can I see who's working on what?", a: "Yes! The dashboard shows task assignments across your team. Admins can also view the Contributions page for detailed member activity and statistics." },
    ],
  },
]

export default function FAQPage() {
  const [searchQuery, setSearchQuery] = useState("")
  const [activeCategory, setActiveCategory] = useState<string | null>(null)
  const [openItems, setOpenItems] = useState<Record<string, boolean>>({})

  const toggleItem = (key: string) => {
    setOpenItems((prev) => ({ ...prev, [key]: !prev[key] }))
  }

  const filteredCategories = faqCategories
    .map((category) => ({
      ...category,
      questions: category.questions.filter(
        (q) =>
          q.q.toLowerCase().includes(searchQuery.toLowerCase()) ||
          q.a.toLowerCase().includes(searchQuery.toLowerCase())
      ),
    }))
    .filter((category) => category.questions.length > 0)

  const displayCategories = activeCategory
    ? filteredCategories.filter((c) => c.name === activeCategory)
    : filteredCategories

  return (
    <div className="flex min-h-screen flex-col overflow-x-hidden bg-black text-white">
      <DarkHeader />

      {/* Hero */}
      <section className="pt-32 pb-12 px-4 relative overflow-hidden">
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[600px] h-[300px] bg-[#2997ff]/[0.04] rounded-full blur-[140px]" />
        <div className="container mx-auto max-w-[700px] text-center relative z-10">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#2997ff] mb-4">Support</p>
          <h1 className="text-4xl md:text-[64px] font-bold tracking-[-0.04em] leading-[0.95] mb-5">
            How can we help?
          </h1>
          <p className="text-base text-white/40 max-w-[440px] mx-auto font-light mb-10">
            Find answers to common questions. Can&apos;t find what you need?{" "}
            <Link href="/contact" className="text-[#2997ff] hover:underline">Contact us</Link>.
          </p>

          {/* Search */}
          <div className="relative max-w-[480px] mx-auto">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-white/20" />
            <input
              type="text"
              placeholder="Search for answers..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full h-11 pl-11 pr-4 rounded-full bg-white/[0.04] border border-white/[0.08] text-sm text-white placeholder:text-white/20 focus:outline-none focus:border-[#2997ff]/30 focus:bg-white/[0.06] transition-all"
            />
          </div>
        </div>
      </section>

      {/* Category Pills */}
      <section className="pb-8 px-4">
        <div className="container mx-auto max-w-[700px]">
          <div className="flex flex-wrap justify-center gap-2">
            <button
              onClick={() => setActiveCategory(null)}
              className={`px-4 py-2 rounded-full text-xs font-medium transition-all ${
                activeCategory === null ? "bg-white text-black" : "bg-white/[0.04] text-white/50 hover:text-white border border-white/[0.06]"
              }`}
            >
              All
            </button>
            {faqCategories.map((category) => (
              <button
                key={category.name}
                onClick={() => setActiveCategory(activeCategory === category.name ? null : category.name)}
                className={`px-4 py-2 rounded-full text-xs font-medium transition-all ${
                  activeCategory === category.name ? "bg-white text-black" : "bg-white/[0.04] text-white/50 hover:text-white border border-white/[0.06]"
                }`}
              >
                {category.icon} {category.name}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* FAQ Content */}
      <section className="pb-28 px-4">
        <div className="container mx-auto max-w-[700px]">
          {displayCategories.length === 0 ? (
            <div className="text-center py-16">
              <p className="text-sm text-white/30 mb-4">No results found for &ldquo;{searchQuery}&rdquo;</p>
              <button onClick={() => setSearchQuery("")} className="text-xs text-[#2997ff] hover:underline">
                Clear search
              </button>
            </div>
          ) : (
            <div className="space-y-10">
              {displayCategories.map((category) => (
                <div key={category.name}>
                  <h2 className="text-sm font-semibold text-white/60 mb-4 flex items-center gap-2">
                    <span>{category.icon}</span> {category.name}
                  </h2>
                  <div className="rounded-2xl border border-white/[0.06] overflow-hidden">
                    {category.questions.map((item, index) => {
                      const key = `${category.name}-${index}`
                      const isOpen = openItems[key]
                      return (
                        <div key={index} className={index < category.questions.length - 1 ? "border-b border-white/[0.04]" : ""}>
                          <button
                            onClick={() => toggleItem(key)}
                            className="w-full flex items-center justify-between px-6 py-4 text-left group hover:bg-white/[0.02] transition-colors"
                          >
                            <span className="text-sm font-medium text-white/70 pr-4 group-hover:text-white transition-colors">{item.q}</span>
                            <ChevronRight className={`h-4 w-4 text-[#2997ff] flex-shrink-0 transition-transform duration-200 ${isOpen ? "rotate-90" : ""}`} />
                          </button>
                          <div className={`overflow-hidden transition-all duration-300 ${isOpen ? "max-h-60 pb-4" : "max-h-0"}`}>
                            <p className="px-6 text-sm text-white/30 leading-relaxed">{item.a}</p>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Still need help */}
      <section className="py-20 px-4 border-t border-white/[0.04]">
        <div className="container mx-auto text-center max-w-[500px]">
          <MessageCircle className="h-8 w-8 text-[#2997ff] mx-auto mb-4" />
          <h2 className="text-xl font-bold text-white mb-2">Still have questions?</h2>
          <p className="text-sm text-white/30 mb-6">Our support team typically responds within 24 hours.</p>
          <Link href="/contact">
            <Button className="rounded-full text-xs h-10 px-6 bg-[#2997ff] hover:bg-[#0071e3] text-white border-0 shadow-[0_0_20px_rgba(41,151,255,0.2)]">
              Contact Support
            </Button>
          </Link>
        </div>
      </section>

      <DarkFooter />
    </div>
  )
}
