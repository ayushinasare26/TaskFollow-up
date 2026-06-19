"use client"

import Link from "next/link"
import Image from "next/image"
import { Button } from "@/components/ui/button"
import { DarkHeader, DarkFooter } from "@/components/public-layout"
import { Check, ArrowRight, ChevronRight, Minus, Zap, Users, Building2, Crown, HelpCircle } from "lucide-react"
import { useState } from "react"

export default function PricingPage() {
  const [annual, setAnnual] = useState(false)
  const [openFaq, setOpenFaq] = useState<number | null>(null)

  const proPrice = annual ? "₹1,999" : "₹2,499"
  const enterprisePrice = annual ? "₹4,999" : "₹5,999"

  return (
    <div className="flex min-h-screen flex-col overflow-x-hidden bg-black text-white">
      <DarkHeader activeLink="pricing" />

      {/* Hero */}
      <section className="pt-32 pb-16 px-4 relative overflow-hidden">
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[800px] h-[400px] bg-[#2997ff]/[0.06] rounded-full blur-[160px]" />
        <div className="container mx-auto max-w-[900px] text-center relative z-10">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#2997ff] mb-4">Pricing</p>
          <h1 className="text-4xl md:text-[72px] font-bold tracking-[-0.04em] leading-[0.95] mb-5">
            Simple pricing.<br />
            <span className="text-white/30">No surprises.</span>
          </h1>
          <p className="text-base text-white/40 max-w-[440px] mx-auto font-light mb-10">
            Start free. Upgrade when you&apos;re ready. Cancel anytime.
          </p>

          {/* Billing toggle */}
          <div className="inline-flex items-center gap-3 bg-white/[0.04] border border-white/[0.06] rounded-full p-1">
            <button
              onClick={() => setAnnual(false)}
              className={`px-5 py-2 rounded-full text-xs font-medium transition-all ${!annual ? "bg-white text-black" : "text-white/50 hover:text-white"}`}
            >
              Monthly
            </button>
            <button
              onClick={() => setAnnual(true)}
              className={`px-5 py-2 rounded-full text-xs font-medium transition-all flex items-center gap-1.5 ${annual ? "bg-white text-black" : "text-white/50 hover:text-white"}`}
            >
              Annual <span className={`text-[10px] px-1.5 py-0.5 rounded-full ${annual ? "bg-emerald-500 text-white" : "bg-emerald-500/20 text-emerald-400"}`}>-20%</span>
            </button>
          </div>
        </div>
      </section>

      {/* Pricing Cards */}
      <section className="pb-28 px-4">
        <div className="container mx-auto max-w-[1100px]">
          <div className="grid md:grid-cols-3 gap-5">
            {/* Free Plan */}
            <div className="rounded-3xl border border-white/[0.06] bg-white/[0.02] p-8 flex flex-col hover:border-white/[0.1] transition-all">
              <div className="mb-8">
                <div className="w-10 h-10 rounded-xl bg-white/[0.06] flex items-center justify-center mb-4">
                  <Users className="h-5 w-5 text-white/50" />
                </div>
                <h3 className="text-lg font-semibold text-white mb-1">Free</h3>
                <p className="text-xs text-white/30 mb-5">For small teams getting started</p>
                <div className="flex items-baseline gap-1">
                  <span className="text-4xl font-bold tracking-tight text-white">₹0</span>
                  <span className="text-sm text-white/30">/mo</span>
                </div>
              </div>

              <ul className="space-y-3 mb-8 flex-1">
                {["Up to 5 members", "3 workspaces", "100 MB storage", "Basic task management", "Calendar views", "Email support"].map((f) => (
                  <li key={f} className="flex items-center gap-2.5 text-sm text-white/50">
                    <div className="w-4 h-4 rounded-full bg-white/[0.06] flex items-center justify-center flex-shrink-0">
                      <Check className="h-2.5 w-2.5 text-white/40" />
                    </div>
                    {f}
                  </li>
                ))}
              </ul>

              <Link href="/signup?plan=free" className="block">
                <Button variant="outline" className="w-full h-11 rounded-full text-xs font-medium border-white/10 text-white/70 hover:bg-white/5 hover:text-white transition-all">
                  Get Started Free
                </Button>
              </Link>
            </div>

            {/* Pro Plan — Featured */}
            <div className="rounded-3xl p-8 flex flex-col relative overflow-hidden bg-gradient-to-b from-[#2997ff]/20 to-[#2997ff]/[0.02] border border-[#2997ff]/20 shadow-[0_0_60px_rgba(41,151,255,0.1)]">
              <div className="absolute top-0 right-0 w-[200px] h-[200px] bg-[#2997ff]/10 rounded-full blur-[80px]" />

              <div className="relative z-10 flex flex-col flex-1">
                <div className="mb-8">
                  <div className="flex items-center justify-between mb-4">
                    <div className="w-10 h-10 rounded-xl bg-[#2997ff]/20 flex items-center justify-center">
                      <Zap className="h-5 w-5 text-[#2997ff]" />
                    </div>
                    <span className="text-[10px] font-semibold uppercase tracking-wider bg-[#2997ff] text-white px-3 py-1 rounded-full">Most Popular</span>
                  </div>
                  <h3 className="text-lg font-semibold text-white mb-1">Pro</h3>
                  <p className="text-xs text-white/30 mb-5">For growing organizations</p>
                  <div className="flex items-baseline gap-1">
                    <span className="text-4xl font-bold tracking-tight text-white">{proPrice}</span>
                    <span className="text-sm text-white/30">/mo</span>
                  </div>
                  {annual && <p className="text-[10px] text-emerald-400 mt-1">Save ₹6,000/year</p>}
                </div>

                <ul className="space-y-3 mb-8 flex-1">
                  {["Unlimited members", "Unlimited workspaces", "10 GB storage", "Advanced analytics", "File attachments", "Priority support", "Custom roles & permissions", "Audit logs"].map((f) => (
                    <li key={f} className="flex items-center gap-2.5 text-sm text-white/70">
                      <div className="w-4 h-4 rounded-full bg-[#2997ff]/20 flex items-center justify-center flex-shrink-0">
                        <Check className="h-2.5 w-2.5 text-[#2997ff]" />
                      </div>
                      {f}
                    </li>
                  ))}
                </ul>

                <Link href="/signup?plan=pro" className="block">
                  <Button className="w-full h-11 rounded-full text-xs font-semibold bg-[#2997ff] hover:bg-[#0071e3] text-white border-0 shadow-[0_0_20px_rgba(41,151,255,0.3)]">
                    Start 14-Day Free Trial <ArrowRight className="h-3.5 w-3.5 ml-1" />
                  </Button>
                </Link>
                <p className="text-[10px] text-center text-white/25 mt-3">No credit card required</p>
              </div>
            </div>

            {/* Enterprise Plan */}
            <div className="rounded-3xl border border-white/[0.06] bg-white/[0.02] p-8 flex flex-col hover:border-white/[0.1] transition-all">
              <div className="mb-8">
                <div className="w-10 h-10 rounded-xl bg-white/[0.06] flex items-center justify-center mb-4">
                  <Crown className="h-5 w-5 text-amber-400" />
                </div>
                <h3 className="text-lg font-semibold text-white mb-1">Enterprise</h3>
                <p className="text-xs text-white/30 mb-5">For large organizations</p>
                <div className="flex items-baseline gap-1">
                  <span className="text-4xl font-bold tracking-tight text-white">{enterprisePrice}</span>
                  <span className="text-sm text-white/30">/mo</span>
                </div>
                {annual && <p className="text-[10px] text-emerald-400 mt-1">Save ₹12,000/year</p>}
              </div>

              <ul className="space-y-3 mb-8 flex-1">
                {["Everything in Pro", "50 GB storage", "SSO / SAML", "Dedicated account manager", "Custom integrations", "SLA guarantee", "Advanced security", "On-premise option"].map((f) => (
                  <li key={f} className="flex items-center gap-2.5 text-sm text-white/50">
                    <div className="w-4 h-4 rounded-full bg-amber-400/10 flex items-center justify-center flex-shrink-0">
                      <Check className="h-2.5 w-2.5 text-amber-400/60" />
                    </div>
                    {f}
                  </li>
                ))}
              </ul>

              <Link href="/contact" className="block">
                <Button variant="outline" className="w-full h-11 rounded-full text-xs font-medium border-white/10 text-white/70 hover:bg-white/5 hover:text-white transition-all">
                  Contact Sales
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Feature Comparison */}
      <section className="py-28 px-4 relative">
        <div className="absolute inset-0 bg-gradient-to-b from-transparent via-white/[0.01] to-transparent" />
        <div className="container mx-auto max-w-[900px] relative z-10">
          <div className="text-center mb-12">
            <h2 className="text-3xl md:text-[48px] font-bold tracking-[-0.04em] leading-[1] text-white mb-3">
              Compare plans
            </h2>
            <p className="text-sm text-white/30">Every feature, side by side.</p>
          </div>

          <div className="rounded-2xl border border-white/[0.06] overflow-hidden">
            {/* Table header */}
            <div className="grid grid-cols-4 px-6 py-4 border-b border-white/[0.06] bg-white/[0.02]">
              <div className="text-xs font-semibold text-white/40 uppercase tracking-wider">Feature</div>
              <div className="text-xs font-semibold text-center text-white/40 uppercase tracking-wider">Free</div>
              <div className="text-xs font-semibold text-center text-[#2997ff] uppercase tracking-wider">Pro</div>
              <div className="text-xs font-semibold text-center text-amber-400 uppercase tracking-wider">Enterprise</div>
            </div>

            {[
              { feature: "Team members", free: "5", pro: "Unlimited", enterprise: "Unlimited" },
              { feature: "Workspaces", free: "3", pro: "Unlimited", enterprise: "Unlimited" },
              { feature: "Storage", free: "100 MB", pro: "10 GB", enterprise: "50 GB" },
              { feature: "Task management", free: true, pro: true, enterprise: true },
              { feature: "Subtasks", free: true, pro: true, enterprise: true },
              { feature: "Calendar view", free: true, pro: true, enterprise: true },
              { feature: "Comments & mentions", free: true, pro: true, enterprise: true },
              { feature: "Advanced analytics", free: false, pro: true, enterprise: true },
              { feature: "File attachments", free: false, pro: true, enterprise: true },
              { feature: "Custom roles", free: false, pro: true, enterprise: true },
              { feature: "Audit logs", free: false, pro: true, enterprise: true },
              { feature: "Priority support", free: false, pro: true, enterprise: true },
              { feature: "API access", free: false, pro: true, enterprise: true },
              { feature: "SSO / SAML", free: false, pro: false, enterprise: true },
              { feature: "Dedicated manager", free: false, pro: false, enterprise: true },
              { feature: "SLA guarantee", free: false, pro: false, enterprise: true },
              { feature: "Custom integrations", free: false, pro: false, enterprise: true },
            ].map((row, i, arr) => (
              <div key={row.feature} className={`grid grid-cols-4 px-6 py-3.5 ${i < arr.length - 1 ? "border-b border-white/[0.03]" : ""} hover:bg-white/[0.02] transition-colors`}>
                <div className="text-sm text-white/60">{row.feature}</div>
                {(["free", "pro", "enterprise"] as const).map((plan) => (
                  <div key={plan} className="text-center">
                    {typeof row[plan] === "boolean" ? (
                      row[plan] ? (
                        <Check className={`h-4 w-4 mx-auto ${plan === "pro" ? "text-[#2997ff]" : plan === "enterprise" ? "text-amber-400" : "text-emerald-500"}`} />
                      ) : (
                        <Minus className="h-4 w-4 text-white/10 mx-auto" />
                      )
                    ) : (
                      <span className={`text-xs font-medium ${plan === "pro" ? "text-[#2997ff]" : plan === "enterprise" ? "text-amber-400" : "text-white/40"}`}>{row[plan]}</span>
                    )}
                  </div>
                ))}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section className="py-28 px-4">
        <div className="container mx-auto max-w-[640px]">
          <div className="text-center mb-12">
            <h2 className="text-3xl md:text-[48px] font-bold tracking-[-0.04em] leading-[1] text-white mb-3">
              Questions?
            </h2>
            <p className="text-sm text-white/30">Everything you need to know about our pricing.</p>
          </div>

          <div className="space-y-0">
            {[
              { question: "Can I switch plans later?", answer: "Yes! You can upgrade or downgrade your plan at any time from your organization settings. Changes take effect immediately." },
              { question: "What happens when I exceed my plan limits?", answer: "We'll notify you when you're approaching your limits. You can upgrade to continue adding members or workspaces. Your existing data is never deleted." },
              { question: "Is there a long-term contract?", answer: "No, all plans are month-to-month. Cancel anytime with no penalties or hidden fees. Annual plans offer 20% savings." },
              { question: "Do you offer discounts for educational institutions?", answer: "Yes! Contact us at support@taskfollowup.com for special pricing for schools and universities. We offer up to 50% off for qualifying institutions." },
              { question: "What payment methods do you accept?", answer: "We accept all major credit/debit cards, UPI, net banking, and wallets through our secure payment partner Razorpay." },
              { question: "Is there a free trial for Pro?", answer: "Yes! Every new account gets a 14-day free trial of Pro features. No credit card required to start." },
              { question: "What's your refund policy?", answer: "We offer a 7-day money-back guarantee for new Pro subscriptions. Contact support within 7 days of your first payment for a full refund." },
            ].map((faq, i) => (
              <div key={i} className="border-b border-white/[0.04]">
                <button
                  onClick={() => setOpenFaq(openFaq === i ? null : i)}
                  className="w-full flex items-center justify-between py-5 text-left group"
                >
                  <span className="text-sm font-medium text-white/70 pr-4 group-hover:text-white transition-colors">{faq.question}</span>
                  <ChevronRight className={`h-4 w-4 text-[#2997ff] flex-shrink-0 transition-transform duration-200 ${openFaq === i ? "rotate-90" : ""}`} />
                </button>
                <div className={`overflow-hidden transition-all duration-300 ${openFaq === i ? "max-h-40 pb-5" : "max-h-0"}`}>
                  <p className="text-sm text-white/30 leading-relaxed">{faq.answer}</p>
                </div>
              </div>
            ))}
          </div>

          <div className="mt-10 text-center">
            <p className="text-xs text-white/20 mb-3">Still have questions?</p>
            <Link href="/contact">
              <Button variant="outline" size="sm" className="rounded-full text-xs border-white/10 text-white/50 hover:text-white hover:bg-white/5">
                <HelpCircle className="h-3.5 w-3.5 mr-1.5" /> Contact Support
              </Button>
            </Link>
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="py-36 px-4 relative overflow-hidden">
        <div className="absolute inset-0">
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[500px] h-[500px] bg-[#2997ff]/[0.08] rounded-full blur-[200px]" />
        </div>
        <div className="container mx-auto text-center max-w-[600px] relative z-10">
          <Image src="/kelicalix-logo.png" alt="" width={48} height={48} className="rounded-2xl mx-auto mb-8 shadow-[0_0_40px_rgba(41,151,255,0.2)]" />
          <h2 className="text-3xl md:text-[56px] font-bold tracking-[-0.04em] leading-[0.95] text-white mb-4">
            Start building<br />
            <span className="bg-gradient-to-r from-[#2997ff] to-[#5ac8fa] bg-clip-text text-transparent">today.</span>
          </h2>
          <p className="text-sm text-white/30 mb-8 max-w-sm mx-auto font-light">
            Free forever for small teams. No credit card required.
          </p>
          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <Link href="/signup">
              <Button size="lg" className="h-12 px-8 rounded-full bg-[#2997ff] hover:bg-[#0071e3] text-white border-0 font-medium text-sm shadow-[0_0_30px_rgba(41,151,255,0.3)] w-full sm:w-auto">
                Get Started Free <ArrowRight className="h-4 w-4 ml-1.5" />
              </Button>
            </Link>
          </div>
        </div>
      </section>

      <DarkFooter />
    </div>
  )
}
