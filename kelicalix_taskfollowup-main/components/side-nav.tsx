"use client"

import { useEffect, useMemo, useState } from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { CalendarDays, HomeIcon, Inbox, Plus, MoreVertical, X, Menu, BarChart, Settings, Lock } from "lucide-react"

import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { TaskDetailModal, type TaskDetail } from "@/components/task-detail-modal"
import { useMobile } from "@/contexts/mobile-context"
import { useWorkspacesApi } from "@/hooks/use-workspaces-api"
import { useAuth } from "@/components/auth-provider"
import { getSupabaseClient } from "@/lib/supabase"

interface Workspace {
  id: string
  name: string
  color: string
}

interface TaskMember {
  id: string
  name: string
  role: "incharge" | "sub-incharge" | "member"
  avatar?: string
}

interface Meeting {
  id: string
  date: string
  isLive: boolean
  title: string
  startTime: string
  endTime: string
  period: string
  attendees: { initials: string; color: string }[]
  zoomLink: string
}

export function SideNav() {
  const pathname = usePathname()
  const { isMobile, isSidebarOpen, toggleSidebar, sidebarRef } = useMobile()
  const { userProfile, user } = useAuth()
  const supabase = useMemo(() => getSupabaseClient(), [])
  
  // Use real API for workspaces
  const { workspaces, loading, error, createWorkspace, refetch } = useWorkspacesApi()
  
  const [newWorkspaceName, setNewWorkspaceName] = useState("")
  const [open, setOpen] = useState(false)
  const [isCreatingWorkspace, setIsCreatingWorkspace] = useState(false)
  const [hasMeeting, setHasMeeting] = useState(false)
  const [currentMeeting, setCurrentMeeting] = useState<Meeting | null>(null)

  // Policy: determine if current user can create workspaces
  const [canCreateWorkspace, setCanCreateWorkspace] = useState(false)
  const [userRole, setUserRole] = useState<string | null>(null)
  const [currentOrgId, setCurrentOrgId] = useState<string | null>(null)
  
  // Load current org from localStorage and listen for changes
  useEffect(() => {
    const loadOrgId = () => {
      const orgId = typeof window !== 'undefined' ? localStorage.getItem('current_org_id') : null
      console.log('SideNav: Current org from localStorage:', orgId)
      setCurrentOrgId(orgId)
    }
    
    loadOrgId()
    
    // Listen for org changes
    if (typeof window !== 'undefined') {
      window.addEventListener('org:changed', loadOrgId)
      // Also listen for storage changes from other tabs
      window.addEventListener('storage', loadOrgId)
    }
    
    return () => {
      if (typeof window !== 'undefined') {
        window.removeEventListener('org:changed', loadOrgId)
        window.removeEventListener('storage', loadOrgId)
      }
    }
  }, [])
  
  useEffect(() => {
    const loadPolicy = async () => {
      try {
        // Use user.id (from auth) which is more reliable than userProfile?.id
        const userId = user?.id
        if (!userId) { 
          console.log('SideNav: No user id available')
          setCanCreateWorkspace(false)
          return 
        }
        
        if (!currentOrgId) {
          console.log('SideNav: No current org id available')
          setCanCreateWorkspace(false)
          return
        }
        
        console.log('SideNav: Checking workspace permission for user:', userId, 'org:', currentOrgId)
        
        // Find membership for current org
        const { data: mems, error } = await supabase
          .from('org_members' as any)
          .select('org_id, role')
          .eq('user_id' as any, userId as any)
          .eq('org_id' as any, currentOrgId as any)
          .limit(1)
        
        if (error) {
          console.error('SideNav: Error loading membership:', error)
          setCanCreateWorkspace(false)
          return
        }
        
        console.log('SideNav: Memberships found:', mems)
        
        const membership = (mems as any[])?.[0]
        if (!membership) { 
          console.log('SideNav: No membership found for user in org', currentOrgId)
          setCanCreateWorkspace(false)
          return 
        }
        
        const role = (membership.role || '').toLowerCase()
        setUserRole(role)
        console.log('SideNav: User role:', role)
        
        if (role === 'owner' || role === 'admin') { 
          console.log('SideNav: User can create workspaces (owner/admin)')
          setCanCreateWorkspace(true)
          return 
        }
        if (role === 'manager') {
          const { data: settingsRow } = await supabase
            .from('org_settings' as any)
            .select('teachers_can_create_workspaces')
            .eq('org_id' as any, membership.org_id as any)
            .maybeSingle()
          setCanCreateWorkspace(!!(settingsRow as any)?.teachers_can_create_workspaces)
          return
        }
        setCanCreateWorkspace(false)
      } catch (e) {
        console.error('SideNav: Error in loadPolicy:', e)
        setCanCreateWorkspace(false)
      }
    }
    loadPolicy()
  }, [supabase, user?.id, currentOrgId])

  const addWorkspace = async () => {
    if (!newWorkspaceName.trim() || isCreatingWorkspace) return
    setIsCreatingWorkspace(true)
    try {
      const colors = [
        "bg-red-500",
        "bg-blue-500",
        "bg-green-500",
        "bg-purple-500",
        "bg-yellow-500",
        "bg-pink-500",
        "bg-indigo-500",
        "bg-teal-500",
        "bg-orange-500",
        "bg-cyan-500",
        "bg-emerald-500",
        "bg-rose-500",
      ]
      // Use a combination of timestamp and name hash for better randomization
      const nameHash = newWorkspaceName.split('').reduce((acc, char) => acc + char.charCodeAt(0), 0)
      const randomIndex = (Date.now() + nameHash) % colors.length
      const randomColor = colors[randomIndex]

      console.log('Creating workspace with orgId:', currentOrgId)
      const created = await createWorkspace({
        name: newWorkspaceName,
        color: randomColor,
        description: `${newWorkspaceName} workspace for task management`,
        orgId: currentOrgId,
      })
      if (created) {
        await refetch()
      }
      
      setNewWorkspaceName("")
      setOpen(false)
    } catch (error) {
      console.error("Error creating workspace:", error)
      alert("Failed to create workspace. Please try again.")
    } finally {
      setIsCreatingWorkspace(false)
    }
  }

  // If on mobile and sidebar is not open, only show the toggle button
  if (isMobile && !isSidebarOpen) {
    return (
      <Button variant="ghost" size="icon" className="fixed top-4 left-4 z-50" onClick={toggleSidebar}>
        <Menu className="h-5 w-5" />
      </Button>
    )
  }

  const sidebarContent = (
    <>
      <div className="flex flex-col gap-2 p-4">
        <Link href="/home">
          <Button variant={pathname === "/home" ? "secondary" : "ghost"} className="w-full justify-start">
            <HomeIcon className="mr-2 h-4 w-4" />
            Home
          </Button>
        </Link>
        <Link href="/inbox">
          <Button variant={pathname === "/inbox" ? "secondary" : "ghost"} className="w-full justify-start">
            <Inbox className="mr-2 h-4 w-4" />
            Inbox
          </Button>
        </Link>
        <Link href="/calendar">
          <Button variant={pathname === "/calendar" ? "secondary" : "ghost"} className="w-full justify-start">
            <CalendarDays className="mr-2 h-4 w-4" />
            Calendar
          </Button>
        </Link>
        <Link href="/analytics">
          <Button variant={pathname === "/analytics" ? "secondary" : "ghost"} className="w-full justify-start">
            <BarChart className="mr-2 h-4 w-4" />
            Analytics
          </Button>
        </Link>
        {/* Admin Panel - only visible to owners and admins */}
        {(userRole === 'owner' || userRole === 'admin') && (
          <Link href="/admin/members">
            <Button variant={pathname?.startsWith("/admin") ? "secondary" : "ghost"} className="w-full justify-start">
              <Settings className="mr-2 h-4 w-4" />
              Admin Panel
            </Button>
          </Link>
        )}
      </div>

      <div className="px-4 py-2 overflow-y-auto flex-grow">
        {/* Personal Workspace — separate section above normal workspaces */}
        {!loading && workspaces.filter(w => w.isPersonal).length > 0 && (
          <div className="mb-3">
            <h2 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-1.5 px-1">My Space</h2>
            {workspaces.filter(w => w.isPersonal).map((ws) => (
              <Link key={ws.id} href={`/workspace/${ws.id}`}>
                <Button
                  variant="ghost"
                  className={cn(
                    "w-full justify-start gap-2",
                    pathname === `/workspace/${ws.id}` && "bg-accent"
                  )}
                >
                  <Lock className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                  <span className="truncate">{ws.name}</span>
                  <span className="ml-auto text-[10px] text-muted-foreground bg-muted px-1.5 py-0.5 rounded shrink-0">Personal</span>
                </Button>
              </Link>
            ))}
          </div>
        )}

        {/* Normal Workspaces */}
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold">Workspaces</h2>
          {canCreateWorkspace && (
            <Dialog open={open} onOpenChange={setOpen}>
              <DialogTrigger asChild>
                <Button variant="ghost" size="icon" className="h-6 w-6">
                  <Plus className="h-4 w-4" />
                  <span className="sr-only">Add workspace</span>
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Create new workspace</DialogTitle>
                  <DialogDescription>Add a new workspace to organize your tasks and projects.</DialogDescription>
                </DialogHeader>
                <div className="grid gap-4 py-4">
                  <div className="grid gap-2">
                    <Label htmlFor="name">Workspace name</Label>
                    <Input
                      id="name"
                      value={newWorkspaceName}
                      onChange={(e) => setNewWorkspaceName(e.target.value)}
                      placeholder="Enter workspace name"
                    />
                  </div>
                </div>
                <DialogFooter>
                  <Button onClick={addWorkspace} disabled={isCreatingWorkspace || !newWorkspaceName.trim()}>
                    {isCreatingWorkspace ? "Creating..." : "Create workspace"}
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          )}
        </div>

        <div className="mt-2 space-y-1">
          {loading ? (
            <p className="text-sm text-muted-foreground px-3 py-2">Loading workspaces...</p>
          ) : workspaces.filter(w => !w.isPersonal).length === 0 ? (
            <div className="px-3 py-4 text-center">
              <p className="text-sm text-muted-foreground mb-2">No workspaces yet</p>
              {canCreateWorkspace ? (
                <p className="text-xs text-muted-foreground">
                  Click the <Plus className="inline h-3 w-3" /> button above to create your first workspace and start organizing tasks.
                </p>
              ) : (
                <p className="text-xs text-muted-foreground">
                  Ask your organization admin to create workspaces.
                </p>
              )}
            </div>
          ) : (
            workspaces
              .filter(w => !w.isPersonal)
              .map((workspace) => (
              <Link key={workspace.id} href={`/workspace/${workspace.id}`}>
                <Button
                  variant="ghost"
                  className={cn("w-full justify-start", pathname === `/workspace/${workspace.id}` && "bg-accent")}
                >
                  <span className={cn("mr-2 h-3 w-3 rounded-full", workspace.color)} />
                  <span className="truncate">{workspace.name}</span>
                </Button>
              </Link>
            ))
          )}
        </div>
      </div>
    </>
  )

  return (
    <>
      {isMobile ? (
        <div
          ref={sidebarRef}
          className={cn(
            "fixed inset-y-0 left-0 z-50 w-64 transform bg-background shadow-lg transition-transform duration-300 ease-in-out will-change-transform",
            isSidebarOpen ? "translate-x-0" : "-translate-x-full",
          )}
        >
          <div className="flex h-full flex-col">
            <div className="flex items-center justify-between p-4 border-b">
              <div className="flex items-center">
                <span className="text-xl font-bold">TaskFlow</span>
              </div>
              <Button variant="ghost" size="icon" onClick={toggleSidebar}>
                <X className="h-5 w-5" />
              </Button>
            </div>
            {sidebarContent}
          </div>
        </div>
      ) : (
        <div className="hidden md:flex w-64 flex-shrink-0 border-r">
          <div className="flex h-full w-full flex-col">
            <div className="flex items-center p-4 border-b">
              <span className="text-xl font-bold">Dashboard</span>
            </div>
            {sidebarContent}
          </div>
        </div>
      )}
    </>
  )
}
