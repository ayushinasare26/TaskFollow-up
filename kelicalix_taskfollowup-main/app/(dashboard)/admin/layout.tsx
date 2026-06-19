"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import { Users, Settings, BarChart3, CreditCard, Folder, TrendingUp, ShieldAlert, Loader2, Shield } from "lucide-react"
import { cn } from "@/lib/utils"
import { useAuth } from "@/components/auth-provider"
import { getSupabaseClient } from "@/lib/supabase"
import { Button } from "@/components/ui/button"

const navigation = [
  { name: "Members", href: "/admin/members", icon: Users, color: "text-blue-500", bg: "bg-blue-500/10" },
  { name: "Workspaces", href: "/admin/workspaces", icon: Folder, color: "text-violet-500", bg: "bg-violet-500/10" },
  { name: "Contributions", href: "/admin/contributions", icon: TrendingUp, color: "text-emerald-500", bg: "bg-emerald-500/10" },
  { name: "Settings", href: "/admin/settings", icon: Settings, color: "text-orange-500", bg: "bg-orange-500/10" },
  { name: "Usage & Limits", href: "/admin/usage", icon: BarChart3, color: "text-cyan-500", bg: "bg-cyan-500/10" },
  { name: "Billing", href: "/admin/billing", icon: CreditCard, color: "text-pink-500", bg: "bg-pink-500/10" },
]

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  const router = useRouter()
  const { user } = useAuth()
  const [isAdmin, setIsAdmin] = useState<boolean | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    checkAdminAccess()
  }, [user])

  const checkAdminAccess = async () => {
    if (!user) {
      setLoading(false)
      return
    }

    try {
      const supabase = getSupabaseClient()
      const orgId = typeof window !== "undefined" ? localStorage.getItem("current_org_id") : null

      if (!orgId) {
        setIsAdmin(false)
        setLoading(false)
        return
      }

      const { data: membership } = await supabase
        .from("org_members" as any)
        .select("role")
        .eq("org_id", orgId)
        .eq("user_id", user.id)
        .single()

      const role = (membership as any)?.role?.toLowerCase()
      // Allow owner, admin, and manager (managers may have invite-only access)
      setIsAdmin(role === "owner" || role === "admin" || role === "manager")
    } catch (error) {
      console.error("Error checking admin access:", error)
      setIsAdmin(false)
    } finally {
      setLoading(false)
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="h-6 w-6 animate-spin text-primary" />
          <p className="text-xs text-muted-foreground">Verifying access...</p>
        </div>
      </div>
    )
  }

  if (!isAdmin) {
    return (
      <div className="flex min-h-screen items-center justify-center p-4">
        <div className="text-center space-y-5 max-w-sm">
          <div className="mx-auto w-16 h-16 rounded-2xl bg-destructive/10 flex items-center justify-center">
            <ShieldAlert className="h-8 w-8 text-destructive" />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight">Access Denied</h1>
            <p className="text-sm text-muted-foreground mt-2">
              You don&apos;t have permission to access the Admin Console. 
              Only organization owners and admins can access this area.
            </p>
          </div>
          <Button onClick={() => router.push("/home")} className="px-6">
            Go to Dashboard
          </Button>
        </div>
      </div>
    )
  }

  return (
    <div className="flex min-h-screen">
      {/* Sidebar */}
      <div className="w-64 border-r bg-muted/5 flex flex-col">
        <div className="p-5 border-b">
          <div className="flex items-center gap-2.5">
            <div className="p-1.5 rounded-lg bg-primary/10">
              <Shield className="h-4 w-4 text-primary" />
            </div>
            <div>
              <h2 className="text-sm font-semibold tracking-tight">Admin Console</h2>
              <p className="text-[10px] text-muted-foreground">Organization Management</p>
            </div>
          </div>
        </div>
        <nav className="flex-1 p-3 space-y-0.5">
          {navigation.map((item) => {
            const isActive = pathname === item.href
            return (
              <Link
                key={item.name}
                href={item.href}
                className={cn(
                  "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all group",
                  isActive
                    ? "bg-primary text-primary-foreground shadow-sm"
                    : "text-muted-foreground hover:bg-muted/80 hover:text-foreground"
                )}
              >
                <div className={cn(
                  "p-1.5 rounded-lg transition-colors",
                  isActive ? "bg-primary-foreground/15" : item.bg
                )}>
                  <item.icon className={cn("h-3.5 w-3.5", isActive ? "text-primary-foreground" : item.color)} />
                </div>
                {item.name}
              </Link>
            )
          })}
        </nav>
        <div className="p-3 border-t">
          <Link
            href="/home"
            className="flex items-center gap-2 px-3 py-2 text-xs text-muted-foreground hover:text-foreground transition-colors rounded-lg hover:bg-muted/50"
          >
            ← Back to Dashboard
          </Link>
        </div>
      </div>

      {/* Main content */}
      <div className="flex-1 overflow-x-hidden">
        {children}
      </div>
    </div>
  )
}
