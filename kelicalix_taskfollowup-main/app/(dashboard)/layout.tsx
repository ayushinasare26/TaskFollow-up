"use client"

import type React from "react"
import { useEffect, useState, useRef } from "react"
import { useRouter } from "next/navigation"
import { Header } from "@/components/header"
import { SideNav } from "@/components/side-nav"
import { useAuth } from "@/components/auth-provider"
import { getSupabaseClient } from "@/lib/supabase"
import { Loader2, LogOut, RefreshCw } from "lucide-react"
import { Button } from "@/components/ui/button"
import { KeyboardShortcutsProvider } from "@/components/keyboard-shortcuts"

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter()
  const { user, loading: authLoading, forceLogout } = useAuth()
  const [checking, setChecking] = useState(true)
  const [authorized, setAuthorized] = useState(false)
  const [showEmergencyOptions, setShowEmergencyOptions] = useState(false)
  const checkTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  // Show emergency options after 5 seconds of loading
  useEffect(() => {
    if (authLoading || checking) {
      const timer = setTimeout(() => {
        setShowEmergencyOptions(true)
      }, 5000)
      return () => clearTimeout(timer)
    } else {
      setShowEmergencyOptions(false)
    }
  }, [authLoading, checking])

  useEffect(() => {
    // Clear any existing timeout
    if (checkTimeoutRef.current) {
      clearTimeout(checkTimeoutRef.current)
    }

    if (authLoading) return

    if (!user) {
      router.push("/login")
      return
    }

    // Set a timeout for the access check — on timeout, redirect to login (do NOT grant access)
    checkTimeoutRef.current = setTimeout(() => {
      console.warn('Dashboard: Access check timeout - redirecting to login')
      setChecking(false)
      router.push('/login')
    }, 8000)

    checkAccess()

    return () => {
      if (checkTimeoutRef.current) {
        clearTimeout(checkTimeoutRef.current)
      }
    }
  }, [user, authLoading, router])

  const checkAccess = async () => {
    try {
      const supabase = getSupabaseClient()
      
      // Check if user has any org membership
      const { data: memberships, error } = await supabase
        .from("org_members" as any)
        .select("org_id")
        .eq("user_id" as any, user?.id)
        .limit(1)

      if (error) {
        console.error("Error checking memberships:", error)
        // On error, redirect to login rather than silently granting access
        router.push("/login")
        setChecking(false)
        return
      }

      const hasMembership = (memberships as any[])?.length > 0

      if (!hasMembership) {
        router.push("/org-select")
        return
      }

      // Check if current org is set
      const currentOrgId = typeof window !== "undefined" 
        ? localStorage.getItem("current_org_id") 
        : null

      if (!currentOrgId) {
        router.push("/org-select")
        return
      }

      setAuthorized(true)
    } catch (error) {
      console.error("Error checking access:", error)
      // On unexpected error, redirect to login
      router.push("/login")
    } finally {
      setChecking(false)
      if (checkTimeoutRef.current) {
        clearTimeout(checkTimeoutRef.current)
      }
    }
  }

  const handleRefresh = () => {
    window.location.reload()
  }

  if (authLoading || checking) {
    return (
      <div className="flex h-screen flex-col items-center justify-center gap-4">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
        <p className="text-sm text-muted-foreground">Loading...</p>
        
        {showEmergencyOptions && (
          <div className="mt-4 flex flex-col items-center gap-3 p-4 border rounded-lg bg-muted/50">
            <p className="text-sm text-muted-foreground">Taking too long?</p>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" onClick={handleRefresh}>
                <RefreshCw className="h-4 w-4 mr-2" />
                Refresh
              </Button>
              <Button variant="destructive" size="sm" onClick={forceLogout}>
                <LogOut className="h-4 w-4 mr-2" />
                Logout
              </Button>
            </div>
          </div>
        )}
      </div>
    )
  }

  if (!authorized) {
    return null
  }

  return (
    <KeyboardShortcutsProvider>
      <div className="flex min-h-screen flex-col">
        <Header />
        <div className="flex flex-1">
          <SideNav />
          <main className="flex-1 overflow-x-hidden">{children}</main>
        </div>
      </div>
    </KeyboardShortcutsProvider>
  )
}
