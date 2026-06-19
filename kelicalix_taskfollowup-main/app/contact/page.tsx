"use client"

import { useState } from "react"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { DarkHeader, DarkFooter } from "@/components/public-layout"
import { Mail, MessageSquare, MapPin, Send, Loader2, CheckCircle2, ArrowRight } from "lucide-react"
import { toast } from "sonner"

export default function ContactPage() {
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    subject: "",
    category: "",
    message: "",
  })
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isSubmitted, setIsSubmitted] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!formData.name || !formData.email || !formData.message) {
      toast.error("Please fill in all required fields")
      return
    }
    setIsSubmitting(true)
    await new Promise((resolve) => setTimeout(resolve, 1500))
    setIsSubmitting(false)
    setIsSubmitted(true)
    toast.success("Message sent successfully!")
  }

  const inputClass = "w-full h-11 px-4 rounded-xl bg-white/[0.04] border border-white/[0.08] text-sm text-white placeholder:text-white/20 focus:outline-none focus:border-[#2997ff]/30 focus:bg-white/[0.06] transition-all"
  const labelClass = "block text-xs font-medium text-white/40 mb-2"

  if (isSubmitted) {
    return (
      <div className="flex min-h-screen flex-col bg-black text-white">
        <DarkHeader />
        <main className="flex-1 flex items-center justify-center p-4 pt-20">
          <div className="max-w-md w-full text-center">
            <div className="w-16 h-16 rounded-full bg-emerald-500/10 flex items-center justify-center mx-auto mb-6">
              <CheckCircle2 className="h-8 w-8 text-emerald-400" />
            </div>
            <h2 className="text-2xl font-bold text-white mb-2">Message Sent!</h2>
            <p className="text-sm text-white/40 mb-8">
              Thank you for reaching out. We&apos;ll get back to you within 24-48 hours.
            </p>
            <div className="flex gap-3 justify-center">
              <Button onClick={() => setIsSubmitted(false)} variant="outline" className="rounded-full text-xs border-white/10 text-white/50 hover:text-white hover:bg-white/5">
                Send Another
              </Button>
              <Link href="/">
                <Button className="rounded-full text-xs bg-[#2997ff] hover:bg-[#0071e3] text-white border-0">
                  Back to Home <ArrowRight className="h-3.5 w-3.5 ml-1" />
                </Button>
              </Link>
            </div>
          </div>
        </main>
        <DarkFooter />
      </div>
    )
  }

  return (
    <div className="flex min-h-screen flex-col overflow-x-hidden bg-black text-white">
      <DarkHeader />

      {/* Hero */}
      <section className="pt-32 pb-16 px-4 relative overflow-hidden">
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[600px] h-[300px] bg-[#2997ff]/[0.04] rounded-full blur-[140px]" />
        <div className="container mx-auto max-w-[800px] text-center relative z-10">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#2997ff] mb-4">Contact</p>
          <h1 className="text-4xl md:text-[64px] font-bold tracking-[-0.04em] leading-[0.95] mb-5">
            Get in touch.
          </h1>
          <p className="text-base text-white/40 max-w-[440px] mx-auto font-light">
            Have a question, feedback, or need help? We&apos;d love to hear from you.
          </p>
        </div>
      </section>

      {/* Contact cards + Form */}
      <section className="pb-28 px-4">
        <div className="container mx-auto max-w-[1000px]">
          {/* Quick contact cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-12">
            {[
              {
                icon: <Mail className="h-5 w-5" />,
                title: "Email",
                desc: "support@taskfollowup.com",
                sub: "We reply within 24 hours",
                href: "mailto:support@taskfollowup.com",
              },
              {
                icon: <MessageSquare className="h-5 w-5" />,
                title: "Live Chat",
                desc: "Mon-Fri, 9am-6pm IST",
                sub: "Online now",
                href: null,
              },
              {
                icon: <MapPin className="h-5 w-5" />,
                title: "Office",
                desc: "TaskFollowUp HQ",
                sub: "India",
                href: null,
              },
            ].map((c) => (
              <div key={c.title} className="rounded-2xl bg-white/[0.02] border border-white/[0.06] p-6 hover:bg-white/[0.04] transition-all">
                <div className="w-10 h-10 rounded-xl bg-[#2997ff]/10 text-[#2997ff] flex items-center justify-center mb-4">
                  {c.icon}
                </div>
                <div className="text-sm font-semibold text-white mb-1">{c.title}</div>
                {c.href ? (
                  <a href={c.href} className="text-xs text-[#2997ff] hover:underline">{c.desc}</a>
                ) : (
                  <div className="text-xs text-white/40">{c.desc}</div>
                )}
                <div className="text-[10px] text-white/20 mt-1 flex items-center gap-1">
                  {c.title === "Live Chat" && <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />}
                  {c.sub}
                </div>
              </div>
            ))}
          </div>

          {/* Form */}
          <div className="grid lg:grid-cols-[1fr_1.5fr] gap-8">
            {/* Quick links sidebar */}
            <div>
              <h3 className="text-sm font-semibold text-white mb-4">Before you write</h3>
              <div className="space-y-2">
                {[
                  { label: "Check our FAQ", href: "/faq", desc: "Most questions answered here" },
                  { label: "View pricing", href: "/pricing", desc: "Plans and feature comparison" },
                  { label: "System status", href: "/status", desc: "Check if something is down" },
                  { label: "Changelog", href: "/changelog", desc: "See what's new" },
                ].map((link) => (
                  <Link key={link.label} href={link.href} className="block rounded-xl bg-white/[0.02] border border-white/[0.06] p-4 hover:bg-white/[0.04] transition-all group">
                    <div className="text-xs font-medium text-white group-hover:text-[#2997ff] transition-colors">{link.label}</div>
                    <div className="text-[10px] text-white/25">{link.desc}</div>
                  </Link>
                ))}
              </div>
            </div>

            {/* Contact form */}
            <div className="rounded-2xl bg-white/[0.02] border border-white/[0.06] p-6 md:p-8">
              <h3 className="text-lg font-semibold text-white mb-1">Send us a message</h3>
              <p className="text-xs text-white/30 mb-6">We&apos;ll get back to you as soon as possible.</p>

              <form onSubmit={handleSubmit} className="space-y-5">
                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <label className={labelClass}>Name *</label>
                    <input
                      type="text"
                      placeholder="Your name"
                      value={formData.name}
                      onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                      required
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>Email *</label>
                    <input
                      type="email"
                      placeholder="your@email.com"
                      value={formData.email}
                      onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                      required
                      className={inputClass}
                    />
                  </div>
                </div>

                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <label className={labelClass}>Category</label>
                    <select
                      value={formData.category}
                      onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                      className={inputClass}
                    >
                      <option value="" className="bg-black">Select a category</option>
                      <option value="general" className="bg-black">General Inquiry</option>
                      <option value="support" className="bg-black">Technical Support</option>
                      <option value="billing" className="bg-black">Billing Question</option>
                      <option value="feedback" className="bg-black">Feedback</option>
                      <option value="partnership" className="bg-black">Partnership</option>
                      <option value="enterprise" className="bg-black">Enterprise Sales</option>
                    </select>
                  </div>
                  <div>
                    <label className={labelClass}>Subject</label>
                    <input
                      type="text"
                      placeholder="What's this about?"
                      value={formData.subject}
                      onChange={(e) => setFormData({ ...formData, subject: e.target.value })}
                      className={inputClass}
                    />
                  </div>
                </div>

                <div>
                  <label className={labelClass}>Message *</label>
                  <textarea
                    placeholder="Tell us how we can help..."
                    rows={5}
                    value={formData.message}
                    onChange={(e) => setFormData({ ...formData, message: e.target.value })}
                    required
                    className="w-full px-4 py-3 rounded-xl bg-white/[0.04] border border-white/[0.08] text-sm text-white placeholder:text-white/20 focus:outline-none focus:border-[#2997ff]/30 focus:bg-white/[0.06] transition-all resize-none"
                  />
                </div>

                <Button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full h-11 rounded-full text-xs font-semibold bg-[#2997ff] hover:bg-[#0071e3] text-white border-0 shadow-[0_0_20px_rgba(41,151,255,0.2)] disabled:opacity-50"
                >
                  {isSubmitting ? (
                    <><Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" /> Sending...</>
                  ) : (
                    <><Send className="h-3.5 w-3.5 mr-1.5" /> Send Message</>
                  )}
                </Button>
              </form>
            </div>
          </div>
        </div>
      </section>

      <DarkFooter />
    </div>
  )
}
