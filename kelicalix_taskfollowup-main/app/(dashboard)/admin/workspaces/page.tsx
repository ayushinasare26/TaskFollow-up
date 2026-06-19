"use client"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { 
  Folder, 
  Users, 
  CheckCircle2, 
  Clock, 
  BarChart3, 
  Search,
  MoreVertical,
  Trash2,
  Settings,
  ExternalLink,
  Loader2,
  TrendingUp,
  AlertTriangle
} from "lucide-react"
import { format } from "date-fns"

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { Progress } from "@/components/ui/progress"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { ScrollArea } from "@/components/ui/scroll-area"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { toast } from "sonner"
import { getSupabaseClient } from "@/lib/supabase"
import { useAuth } from "@/components/auth-provider"
import { WorkspaceMemberManager } from "@/components/workspace-member-manager"

interface WorkspaceData {
  id: string
  name: string
  color: string
  created_at: string
  created_by: string
  creator_name?: string
  member_count: number
  task_count: number
  completed_count: number
}

export default function AdminWorkspacesPage() {
  const router = useRouter()
  const { user } = useAuth()
  const supabase = getSupabaseClient()
  
  const [workspaces, setWorkspaces] = useState<WorkspaceData[]>([])
  const [loading, setLoading] = useState(true)
  const [searchQuery, setSearchQuery] = useState("")
  const [deleteWorkspace, setDeleteWorkspace] = useState<WorkspaceData | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [manageMembersWorkspace, setManageMembersWorkspace] = useState<WorkspaceData | null>(null)
  const [orgId, setOrgId] = useState<string | null>(null)
  const [stats, setStats] = useState({
    totalWorkspaces: 0,
    totalTasks: 0,
    completedTasks: 0,
    activeMembers: 0,
  })

  useEffect(() => {
    loadWorkspaces()
  }, [])

  const loadWorkspaces = async () => {
    setLoading(true)
    try {
      const currentOrgId = localStorage.getItem('current_org_id')
      if (!currentOrgId) return
      setOrgId(currentOrgId)

      // Get all non-personal workspaces for this org
      // Personal workspaces are completely private and never shown in admin views
      const { data: wsData, error: wsError } = await supabase
        .from('workspaces' as any)
        .select(`
          id,
          name,
          color,
          created_at,
          created_by,
          is_personal,
          user_profiles!workspaces_created_by_fkey(full_name, username)
        `)
        .eq('org_id' as any, currentOrgId as any)
        .eq('is_personal' as any, false as any)
        .order('created_at' as any, { ascending: false })

      if (wsError) throw wsError

      // Get member counts and task counts for each workspace
      const workspacesWithStats: WorkspaceData[] = []
      let totalTasks = 0
      let completedTasks = 0
      const memberSet = new Set<string>()

      for (const ws of (wsData || []) as any[]) {
        // Get member count
        const { count: memberCount } = await supabase
          .from('workspace_members' as any)
          .select('*', { count: 'exact', head: true })
          .eq('workspace_id' as any, ws.id as any)

        // Get task stats
        const { data: tasks } = await supabase
          .from('tasks' as any)
          .select('id, status')
          .eq('workspace_id' as any, ws.id as any)

        const taskCount = tasks?.length || 0
        const completedCount = tasks?.filter((t: any) => t.status === 'completed').length || 0

        totalTasks += taskCount
        completedTasks += completedCount

        // Get members for unique count
        const { data: members } = await supabase
          .from('workspace_members' as any)
          .select('user_id')
          .eq('workspace_id' as any, ws.id as any)

        members?.forEach((m: any) => memberSet.add(m.user_id))

        workspacesWithStats.push({
          id: ws.id,
          name: ws.name,
          color: ws.color,
          created_at: ws.created_at,
          created_by: ws.created_by,
          creator_name: ws.user_profiles?.full_name || ws.user_profiles?.username || 'Unknown',
          member_count: memberCount || 0,
          task_count: taskCount,
          completed_count: completedCount,
        })
      }

      setWorkspaces(workspacesWithStats)
      setStats({
        totalWorkspaces: workspacesWithStats.length,
        totalTasks,
        completedTasks,
        activeMembers: memberSet.size,
      })
    } catch (e) {
      console.error('Error loading workspaces:', e)
      toast.error('Failed to load workspaces')
    } finally {
      setLoading(false)
    }
  }

  const handleDeleteWorkspace = async () => {
    if (!deleteWorkspace) return
    
    setDeleting(true)
    try {
      const { error } = await supabase
        .from('workspaces' as any)
        .delete()
        .eq('id' as any, deleteWorkspace.id as any)

      if (error) throw error

      toast.success('Workspace deleted')
      setDeleteWorkspace(null)
      loadWorkspaces()
    } catch (e: any) {
      toast.error(e.message || 'Failed to delete workspace')
    } finally {
      setDeleting(false)
    }
  }

  const filteredWorkspaces = workspaces.filter(ws =>
    ws.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    ws.creator_name?.toLowerCase().includes(searchQuery.toLowerCase())
  )

  const getCompletionRate = (completed: number, total: number) => {
    if (total === 0) return 0
    return Math.round((completed / total) * 100)
  }

  return (
    <div className="max-w-6xl mx-auto p-6 space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Workspaces</h1>
        <p className="text-sm text-muted-foreground mt-0.5">Manage all workspaces in your organization</p>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        {[
          { icon: <Folder className="h-4 w-4" />, value: stats.totalWorkspaces, label: "Total Workspaces", color: "text-blue-500", bg: "bg-blue-500/10" },
          { icon: <Clock className="h-4 w-4" />, value: stats.totalTasks, label: "Total Tasks", color: "text-violet-500", bg: "bg-violet-500/10" },
          { icon: <CheckCircle2 className="h-4 w-4" />, value: stats.completedTasks, label: "Completed Tasks", color: "text-emerald-500", bg: "bg-emerald-500/10" },
          { icon: <Users className="h-4 w-4" />, value: stats.activeMembers, label: "Active Members", color: "text-orange-500", bg: "bg-orange-500/10" },
        ].map((stat) => (
          <Card key={stat.label} className="shadow-sm hover:shadow-md transition-shadow">
            <CardContent className="p-4">
              <div className={`p-2 rounded-lg ${stat.bg} ${stat.color} w-fit mb-3`}>{stat.icon}</div>
              <p className={`text-2xl font-bold tracking-tight ${stat.color}`}>{stat.value}</p>
              <p className="text-xs text-muted-foreground mt-0.5">{stat.label}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Workspaces Table */}
      <Card className="shadow-sm">
        <CardHeader className="pb-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-violet-500/10">
                <Folder className="h-5 w-5 text-violet-500" />
              </div>
              <div>
                <CardTitle className="text-lg">All Workspaces</CardTitle>
                <CardDescription>View and manage organization workspaces</CardDescription>
              </div>
            </div>
            <div className="relative w-64">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search workspaces..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-8 h-9"
              />
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
            </div>
          ) : filteredWorkspaces.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              <Folder className="h-12 w-12 mx-auto mb-3 opacity-50" />
              <p>No workspaces found</p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Workspace</TableHead>
                  <TableHead>Created By</TableHead>
                  <TableHead>Members</TableHead>
                  <TableHead>Tasks</TableHead>
                  <TableHead>Completion</TableHead>
                  <TableHead>Created</TableHead>
                  <TableHead className="w-[50px]"></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredWorkspaces.map((ws) => (
                  <TableRow key={ws.id}>
                    <TableCell>
                      <div className="flex items-center gap-3">
                        <div className={`h-8 w-8 rounded-lg ${ws.color} flex items-center justify-center`}>
                          <Folder className="h-4 w-4 text-white" />
                        </div>
                        <span className="font-medium">{ws.name}</span>
                      </div>
                    </TableCell>
                    <TableCell className="text-muted-foreground">{ws.creator_name}</TableCell>
                    <TableCell>
                      <Badge variant="secondary">{ws.member_count}</Badge>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <span>{ws.completed_count}/{ws.task_count}</span>
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2 w-32">
                        <Progress value={getCompletionRate(ws.completed_count, ws.task_count)} className="h-2" />
                        <span className="text-xs text-muted-foreground w-10">
                          {getCompletionRate(ws.completed_count, ws.task_count)}%
                        </span>
                      </div>
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {format(new Date(ws.created_at), 'MMM d, yyyy')}
                    </TableCell>
                    <TableCell>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon" className="h-8 w-8">
                            <MoreVertical className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem onClick={() => router.push(`/workspace/${ws.id}`)}>
                            <ExternalLink className="h-4 w-4 mr-2" />
                            Open Workspace
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => setManageMembersWorkspace(ws)}>
                            <Users className="h-4 w-4 mr-2" />
                            Manage Members
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => router.push(`/workspace/${ws.id}?tab=settings`)}>
                            <Settings className="h-4 w-4 mr-2" />
                            Settings
                          </DropdownMenuItem>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem 
                            className="text-destructive focus:text-destructive"
                            onClick={() => setDeleteWorkspace(ws)}
                          >
                            <Trash2 className="h-4 w-4 mr-2" />
                            Delete
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Delete Confirmation Dialog */}
      <AlertDialog open={!!deleteWorkspace} onOpenChange={() => setDeleteWorkspace(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2 text-destructive">
              <AlertTriangle className="h-5 w-5" />
              Delete Workspace
            </AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete <strong>"{deleteWorkspace?.name}"</strong>? 
              This will permanently remove all tasks, subtasks, and member assignments.
              This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDeleteWorkspace}
              disabled={deleting}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {deleting && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              Delete Workspace
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Workspace Member Manager Dialog */}
      {manageMembersWorkspace && orgId && (
        <WorkspaceMemberManager
          workspaceId={manageMembersWorkspace.id}
          workspaceName={manageMembersWorkspace.name}
          orgId={orgId}
          open={!!manageMembersWorkspace}
          onOpenChange={(open) => !open && setManageMembersWorkspace(null)}
          onMembersChanged={loadWorkspaces}
        />
      )}
    </div>
  )
}
