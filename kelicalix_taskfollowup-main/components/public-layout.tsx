"use client"

import Link from "next/link"
import Image from "next/image"
import { Button } from "@/components/ui/button"

export function DarkHeader({ activeLink }: { activeLink?: string }) {
  return (
    <header className="fixed top-0 left-0 right-0 z-50 bg-black/60 backdrop-blur-2xl border-b border-white/[0.06]">
      <div className="container mx-auto flex h-14 items-center justify-between px-4 md:px-6 max-w-[1200px]">
        <Link href="/" className="flex items-center gap-2.5">
          <Image src="/kelicalix-logo.png" alt="TaskFollowUp" width={28} height={28} className="rounded-lg" />
          <span className="text-sm font-semibold tracking-tight text-white">TaskFollowUp</span>
        </Link>
        <nav className="hidden md:flex items-center gap-8">
          <Link href="/#product" className={`text-xs font-medium transition-colors ${activeLink === "product" ? "text-white" : "text-white/50 hover:text-white"}`}>Product</Link>
          <Link href="/#features" className={`text-xs font-medium transition-colors ${activeLink === "features" ? "text-white" : "text-white/50 hover:text-white"}`}>Features</Link>
          <Link href="/pricing" className={`text-xs font-medium transition-colors ${activeLink === "pricing" ? "text-white" : "text-white/50 hover:text-white"}`}>Pricing</Link>
          <Link href="/about" className={`text-xs font-medium transition-colors ${activeLink === "about" ? "text-white" : "text-white/50 hover:text-white"}`}>About</Link>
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
  )
}

export function DarkFooter() {
  return (
    <footer className="border-t border-white/[0.04] py-14 px-4 bg-black">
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
              <li><Link href="/#features" className="hover:text-white transition-colors">Features</Link></li>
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
  )
}
