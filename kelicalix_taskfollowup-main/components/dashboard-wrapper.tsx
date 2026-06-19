"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { useAuth } from "@/components/auth-provider"
import { Header } from "@/components/header"
import { SideNav } from "@/components/side-nav"
import { getSupabaseClient } from "@/lib/supabase"
import { Loader2 } from "lucide-react"

interface DashboardWrapperProps {
  children: React.ReactNode
  requireOrg?: boolean
}

export function DashboardWrapper({ children, requireOrg = true }: DashboardWrapperProps) {
  const router = useRouter()
  const { user, loading: authLoading } = useAuth()
  const [orgChecked, setOrgChecked] = useState(false)
  const [hasOrg, setHasOrg] = useState(false)

  useEffect(() => {
    if (authLoading) return

    if (!user) {
      router.push("/login")
      return
    }

    if (requireOrg) {
      checkOrganization()
    } else {
      setOrgChecked(true)
      setHasOrg(true)
    }
  }, [user, authLoading, requireOrg, router])

  const checkOrganization = async () => {
    try {
      const supabase = getSupabaseClient()
      
      // Check if user has any org membership
      const { data: memberships } = await supabase
        .from("org_members" as any)
        .select("org_id")
        .eq("user_id" as any, user?.id)
        .limit(1)

      const hasMembership = (memberships as any[])?.length > 0

      if (!hasMembership) {
        router.push("/org-select")
        return
      }

      // Check if current org is set in localStorage
      const currentOrgId = typeof window !== "undefined" 
        ? localStorage.getItem("current_org_id") 
        : null

      if (!currentOrgId) {
        // No org selected, redirect to org-select
        router.push("/org-select")
        return
      }

      // Verify user is still a member of this org
      const { data: membership } = await supabase
        .from("org_members" as any)
        .select("org_id, role")
        .eq("user_id" as any, user?.id)
        .eq("org_id" as any, currentOrgId)
        .single()

      if (!membership) {
        // User is not a member of this org anymore
        localStorage.removeItem("current_org_id")
        localStorage.removeItem("current_org")
        router.push("/org-select")
        return
      }

      setHasOrg(true)
    } catch (error) {
      console.error("Error checking organization:", error)
    } finally {
      setOrgChecked(true)
    }
  }

  // Show loading while checking auth and org
  if (authLoading || (requireOrg && !orgChecked)) {
    return (
      <div className="flex h-screen items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    )
  }

  // Not authenticated
  if (!user) {
    return null
  }

  // Requires org but doesn't have one
  if (requireOrg && !hasOrg) {
    return null
  }

  return (
    <div className="flex h-screen flex-col">
      <Header />
      <div className="flex flex-1 overflow-hidden">
        <SideNav />
        <main className="flex-1 overflow-y-auto p-4">{children}</main>
      </div>
    </div>
  )
}
