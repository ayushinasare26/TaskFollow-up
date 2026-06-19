"use client"

import { useState, useEffect, useRef } from "react"
import Link from "next/link"
import Image from "next/image"
import { Bell, Search, Settings, User, X, Menu, Building2, LogOut, Check, Filter, Plus } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  DropdownMenuCheckboxItem,
} from "@/components/ui/dropdown-menu"
import { useRouter } from "next/navigation"
import { getSupabaseClient } from "@/lib/supabase"
import type { TaskDetail } from "@/components/task-detail-modal"
import { TaskDetailModal } from "@/components/task-detail-modal"
import { Badge } from "@/components/ui/badge"
import { useAuth } from "@/components/auth-provider"
import { useMobile } from "@/contexts/mobile-context"

interface Workspace {
  id: string
  name: string
  color: string
}

export function Header() {
  const router = useRouter()
  const { userProfile, user, logout } = useAuth()
  const supabase = getSupabaseClient()
  const [searchQuery, setSearchQuery] = useState("")
  const [searchResults, setSearchResults] = useState<TaskDetail[]>([])
  const [showResults, setShowResults] = useState(false)
  const [allTasks, setAllTasks] = useState<TaskDetail[]>([])
  const [selectedTask, setSelectedTask] = useState<TaskDetail | null>(null)
  const [isTaskModalOpen, setIsTaskModalOpen] = useState(false)
  const [notifCount, setNotifCount] = useState(0)
  const searchRef = useRef<HTMLDivElement>(null)
  const { isMobile, toggleSidebar } = useMobile()
  
  // Workspaces for filtering
  const [workspaces, setWorkspaces] = useState<Workspace[]>([])
  const [selectedWorkspaceIds, setSelectedWorkspaceIds] = useState<string[]>([])
  const [isSearching, setIsSearching] = useState(false)

  // Org switcher state
  const [orgs, setOrgs] = useState<Array<{ id: string; name: string }>>([])
  const [selectedOrgId, setSelectedOrgId] = useState<string | null>(null)

  // Load workspaces for the current org
  useEffect(() => {
    const loadWorkspaces = async () => {
      if (!user?.id) return
      try {
        const currentOrgId = localStorage.getItem('current_org_id')
        if (!currentOrgId) return
        
        const { data, error } = await supabase
          .from('workspaces' as any)
          .select('id, name, color')
          .eq('org_id' as any, currentOrgId as any)
        
        if (!error && data) {
          setWorkspaces(data as Workspace[])
        }
      } catch {}
    }
    loadWorkspaces()
    
    // Listen for org changes
    const handleOrgChange = () => loadWorkspaces()
    window.addEventListener('org:changed', handleOrgChange)
    return () => window.removeEventListener('org:changed', handleOrgChange)
  }, [supabase, user?.id])

  useEffect(() => {
    // Add click outside listener to close search results
    const handleClickOutside = (event: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(event.target as Node)) {
        setShowResults(false)
      }
    }

    document.addEventListener("mousedown", handleClickOutside)
    return () => {
      document.removeEventListener("mousedown", handleClickOutside)
    }
  }, [])

  // Load user's orgs and current selection
  useEffect(() => {
    const loadOrgs = async () => {
      if (!user?.id) return
      try {
        const { data, error } = await supabase
          .from('org_members' as any)
          .select('org_id, orgs!org_members_org_id_fkey(name)')
          .eq('user_id' as any, user.id as any)
        if (!error) {
          const list = (data as any[]).map((r) => ({ id: r.org_id as string, name: r.orgs?.name as string }))
          setOrgs(list)
          // Use current_org_id for consistency across the app
          const stored = typeof window !== 'undefined' ? window.localStorage.getItem('current_org_id') : null
          // If nothing stored or stored not in list, pick first
          const validStored = list.some((o) => o.id === stored) ? stored : (list[0]?.id || null)
          if (validStored) {
            setSelectedOrgId(validStored)
            if (stored !== validStored && typeof window !== 'undefined') {
              window.localStorage.setItem('current_org_id', validStored)
            }
          }
        }
      } catch {}
    }
    loadOrgs()
  }, [supabase, user?.id])

  const handleSelectOrg = (orgId: string) => {
    setSelectedOrgId(orgId)
    if (typeof window !== 'undefined') {
      window.localStorage.setItem('current_org_id', orgId)
      window.dispatchEvent(new Event('org:changed'))
      // Redirect to home page to prevent loading workspace from wrong org
      router.push('/home')
    }
  }

  // Realtime notifications subscription
  useEffect(() => {
    const supabase = getSupabaseClient()
    let channel: ReturnType<typeof supabase.channel> | null = null
    let mounted = true

    const subscribe = async () => {
      const {
        data: { user: authUser },
      } = await supabase.auth.getUser()
      if (!authUser) return
      channel = supabase
        .channel(`notif-user-${authUser.id}`)
        .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'notifications' }, (payload) => {
          try {
            const n = (payload as any)?.new
            if (mounted && n && n.user_id === authUser.id) {
              setNotifCount((c) => c + 1)
            }
          } catch {}
        })
        .subscribe()
    }
    subscribe()
    return () => {
      mounted = false
      if (channel) {
        try { supabase.removeChannel(channel) } catch {}
      }
    }
  }, [])

  // Search tasks from API with debounce
  useEffect(() => {
    const searchTasks = async () => {
      if (searchQuery.trim() === "") {
        setSearchResults([])
        setShowResults(false)
        return
      }

      setIsSearching(true)
      try {
        // Get auth token
        const { data: { session } } = await supabase.auth.getSession()
        if (!session) {
          console.error('No session for search')
          setIsSearching(false)
          return
        }
        
        // Build query params
        const params = new URLSearchParams()
        params.set('search', searchQuery.trim())
        if (selectedWorkspaceIds.length > 0) {
          params.set('workspaceIds', selectedWorkspaceIds.join(','))
        }
        
        const res = await fetch(`/api/tasks?${params.toString()}`, {
          headers: {
            'Authorization': `Bearer ${session.access_token}`,
          },
        })
        const data = await res.json()
        
        if (data.tasks) {
          // Map tasks to TaskDetail format
          const mapped = data.tasks
            .map((task: any) => ({
              id: task.id,
              title: task.title,
              description: task.description,
              status: task.status === 'in_progress' ? 'inProgress' : task.status,
              startDate: task.created_at ? new Date(task.created_at) : new Date(),
              dueDate: task.due_date ? new Date(task.due_date) : new Date(),
              members: task.task_assignees?.map((a: any) => ({
                id: a.user_profiles?.id || a.user_id,
                name: a.user_profiles?.full_name || a.user_profiles?.username || 'Unknown',
                role: 'member' as const,
                avatar: a.user_profiles?.avatar_url,
              })) || [],
              priority: task.priority || 'normal',
              groupId: task.workspace_id,
              progress: task.progress || 0,
              isMeeting: task.is_meeting || false,
              meetingLink: task.meeting_link,
              workspaceName: workspaces.find(w => w.id === task.workspace_id)?.name,
            }))
          
          setSearchResults(mapped.slice(0, 10)) // Limit to 10 results
          setShowResults(true)
        }
      } catch (e) {
        console.error('Search error:', e)
      } finally {
        setIsSearching(false)
      }
    }

    const debounce = setTimeout(searchTasks, 300)
    return () => clearTimeout(debounce)
  }, [searchQuery, selectedWorkspaceIds, workspaces])

  const handleTaskClick = (task: TaskDetail) => {
    setSelectedTask(task)
    setIsTaskModalOpen(true)
    setShowResults(false)
    setSearchQuery("")
  }

  const updateTaskStatus = (id: string, status: "todo" | "inProgress" | "completed") => {
    // In a real app, this would update the task in the database
    console.log(`Updating task ${id} status to ${status}`)
  }

  const updateTaskProgress = (id: string, progress: number) => {
    // In a real app, this would update the task in the database
    console.log(`Updating task ${id} progress to ${progress}%`)
  }

  return (
    <header className="border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
      <div className="flex h-16 items-center px-4">
        {isMobile && (
          <Button variant="ghost" size="icon" className="mr-2" onClick={toggleSidebar}>
            <Menu className="h-5 w-5" />
          </Button>
        )}

        <div className="flex items-center gap-3">
          <Link href="/home" className="flex items-center gap-3">
            <div className="relative h-8 w-8">
              <Image src="/kelicalix-logo.png" alt="Kelicalix Logo" fill className="rounded object-contain" />
            </div>
            <span className="text-xl font-bold bg-gradient-to-r from-primary to-primary/80 bg-clip-text text-transparent">
              TaskFollowUp
            </span>
          </Link>
          {orgs.length > 0 && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="sm" className="ml-1 gap-2">
                  <Building2 className="h-4 w-4" />
                  <span className="max-w-[160px] truncate">
                    {orgs.find((o) => o.id === selectedOrgId)?.name || 'Select organization'}
                  </span>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start" className="w-64">
                <DropdownMenuLabel>Organizations</DropdownMenuLabel>
                <DropdownMenuSeparator />
                {orgs.map((o) => (
                  <DropdownMenuItem key={o.id} onClick={() => handleSelectOrg(o.id)} className="justify-between">
                    <span className="truncate">{o.name}</span>
                    {selectedOrgId === o.id && <Check className="h-4 w-4" />}
                  </DropdownMenuItem>
                ))}
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={() => router.push('/onboarding?newOrg=true')} className="text-primary">
                  <Plus className="h-4 w-4 mr-2" />
                  Create New Organization
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>

        <div className="ml-auto flex items-center gap-4">
          {!isMobile && (
            <div className="relative flex items-center gap-2" ref={searchRef}>
              {/* Workspace Filter */}
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="outline" size="icon" className="h-9 w-9">
                    <Filter className={`h-4 w-4 ${selectedWorkspaceIds.length > 0 ? 'text-primary' : ''}`} />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="start" className="w-56">
                  <DropdownMenuLabel>Filter by Workspace</DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  {workspaces.length === 0 ? (
                    <div className="px-2 py-1.5 text-sm text-muted-foreground">No workspaces</div>
                  ) : (
                    <>
                      <DropdownMenuItem 
                        onClick={() => setSelectedWorkspaceIds([])}
                        className="text-muted-foreground"
                      >
                        All Workspaces
                        {selectedWorkspaceIds.length === 0 && <Check className="ml-auto h-4 w-4" />}
                      </DropdownMenuItem>
                      <DropdownMenuSeparator />
                      {workspaces.map((ws) => (
                        <DropdownMenuCheckboxItem
                          key={ws.id}
                          checked={selectedWorkspaceIds.includes(ws.id)}
                          onCheckedChange={(checked) => {
                            if (checked) {
                              setSelectedWorkspaceIds([...selectedWorkspaceIds, ws.id])
                            } else {
                              setSelectedWorkspaceIds(selectedWorkspaceIds.filter(id => id !== ws.id))
                            }
                          }}
                        >
                          <div className="flex items-center gap-2">
                            <div className={`h-2 w-2 rounded-full ${ws.color}`} />
                            <span className="truncate">{ws.name}</span>
                          </div>
                        </DropdownMenuCheckboxItem>
                      ))}
                    </>
                  )}
                </DropdownMenuContent>
              </DropdownMenu>
              
              {/* Search Input */}
              <div className="relative">
                <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input
                  type="search"
                  placeholder={selectedWorkspaceIds.length > 0 ? `Search in ${selectedWorkspaceIds.length} workspace(s)...` : "Search all tasks..."}
                  className="w-64 pl-8 md:w-80"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </div>
              
              {/* Search Results */}
              {showResults && (
                <div className="absolute top-full left-0 right-0 mt-1 bg-background border rounded-md shadow-lg z-50 max-h-96 overflow-y-auto">
                  <div className="p-2 border-b sticky top-0 bg-background">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-medium">
                        {isSearching ? 'Searching...' : `${searchResults.length} result(s)`}
                      </span>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-5 w-5"
                        onClick={() => {
                          setShowResults(false)
                          setSearchQuery("")
                        }}
                      >
                        <X className="h-3 w-3" />
                      </Button>
                    </div>
                  </div>
                  {searchResults.length === 0 && !isSearching ? (
                    <div className="p-4 text-center text-muted-foreground text-sm">
                      No tasks found matching "{searchQuery}"
                    </div>
                  ) : (
                    <div className="p-1">
                      {searchResults.map((task: any) => (
                        <div
                          key={task.id}
                          className="p-2 hover:bg-muted rounded-md cursor-pointer"
                          onClick={() => handleTaskClick(task)}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-medium truncate">{task.title}</span>
                            <Badge
                              variant="secondary"
                              className={
                                task.status === "completed"
                                  ? "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200"
                                  : task.status === "inProgress"
                                    ? "bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200"
                                    : "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200"
                              }
                            >
                              {task.status === "todo"
                                ? "To Do"
                                : task.status === "inProgress"
                                  ? "In Progress"
                                  : "Completed"}
                            </Badge>
                          </div>
                          <div className="flex items-center justify-between mt-1">
                            <span className="text-xs text-muted-foreground">
                              {task.workspaceName && (
                                <span className="text-primary">{task.workspaceName}</span>
                              )}
                            </span>
                            <span className="text-xs text-muted-foreground">
                              Due: {task.dueDate.toLocaleDateString()}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
          {(() => {
            const email = (userProfile?.email || user?.email || "")
            const domain = email.split('@')[1] || ""
            const label = domain === 'slsnagpur.edu.in' ? 'SLS Nagpur' : domain === 'sitnagpur.siu.edu.in' ? 'SIT Nagpur' : ''
            if (!label) return null
            return (
              <Badge variant="secondary" className="whitespace-nowrap flex items-center gap-1">
                <Building2 className="h-3.5 w-3.5" />
                {label}
              </Badge>
            )
          })()}
          <Link href="/inbox">
            <Button variant="ghost" size="icon" className="relative" onClick={() => setNotifCount(0)}>
              <Bell className="h-5 w-5" />
              {notifCount > 0 && (
                <span className="absolute -top-1 -right-1 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-medium text-white">
                  {notifCount}
                </span>
              )}
              <span className="sr-only">Notifications</span>
            </Button>
          </Link>
          

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" className="relative h-8 w-8 rounded-full">
                <Avatar className="h-8 w-8">
                  <AvatarImage src={userProfile?.avatar_url || "/placeholder.svg"} alt={userProfile?.username || userProfile?.full_name || "@user"} />
                  <AvatarFallback>{(userProfile?.username || userProfile?.full_name || "U").charAt(0).toUpperCase()}</AvatarFallback>
                </Avatar>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent className="w-56" align="end" forceMount>
              <DropdownMenuLabel className="font-normal">
                <div className="flex flex-col space-y-1">
                  <p className="text-sm font-medium leading-none">{userProfile?.full_name || userProfile?.username || "User"}</p>
                  <p className="text-xs leading-none text-muted-foreground">{userProfile?.email || "user@example.com"}</p>
                </div>
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              <Link href="/profile">
                <DropdownMenuItem>
                  <User className="mr-2 h-4 w-4" />
                  <span>Profile</span>
                </DropdownMenuItem>
              </Link>
              <Link href="/settings">
                <DropdownMenuItem>
                  <Settings className="mr-2 h-4 w-4" />
                  <span>Settings</span>
                </DropdownMenuItem>
              </Link>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={logout} className="text-red-600 focus:text-red-700">
                <LogOut className="mr-2 h-4 w-4" />
                <span>Sign out</span>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      <TaskDetailModal
        task={selectedTask}
        open={isTaskModalOpen}
        onOpenChange={setIsTaskModalOpen}
        onStatusChange={updateTaskStatus}
        onProgressChange={updateTaskProgress}
      />
    </header>
  )
}
