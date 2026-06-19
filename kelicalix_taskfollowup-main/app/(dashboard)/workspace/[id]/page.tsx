"use client"

import type React from "react"

import { useState, useEffect } from "react"
import {
  format,
  startOfMonth,
  endOfMonth,
  eachDayOfInterval,
  isSameMonth,
  isSameDay,
  addMonths,
  subMonths,
  addDays,
} from "date-fns"
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Circle,
  Clock,
  Edit2,
  Plus,
  Trash2,
  BarChart,
  Users,
  TrendingUp,
  AlertCircle,
  Target,
  Settings,
  AlertTriangle,
  Loader2,
  History,
  Shield,
  Eye,
} from "lucide-react"
import { mapTaskAssigneesToMembers } from "@/lib/utils"

import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { type TaskDetail, TaskDetailModal } from "@/components/task-detail-modal"
import { CreateTaskModal } from "@/components/create-task-modal"
import { useTasksApi } from "@/hooks/use-tasks-api"
import { useWorkspacesApi } from "@/hooks/use-workspaces-api"
import { Badge } from "@/components/ui/badge"
import {
  DndContext,
  type DragEndEvent,
  PointerSensor,
  useSensor,
  useSensors,
  DragOverlay,
  useDroppable,
} from "@dnd-kit/core"
import { SortableContext, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable"
import { CSS } from "@dnd-kit/utilities"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Progress } from "@/components/ui/progress"
import { useRouter } from "next/navigation"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { useAuth } from "@/components/auth-provider"
import { useMobile } from "@/contexts/mobile-context"
import { useAnalyticsWorkspace } from "@/hooks/use-analytics-workspace"
import { Bar, Pie } from "@/components/ui/chart"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { useMemo } from "react"
import { WorkspacePermissions } from "@/components/workspace-permissions"
import { toast } from "sonner"
import { ActivityFeed } from "@/components/activity-feed"
import { Check, Palette, FileSpreadsheet } from "lucide-react"
import { getSupabaseClient } from "@/lib/supabase"
import { WorkspaceSheet, type SheetRole, DEFAULT_ROLE_LABELS } from "@/components/workspace-sheet"

interface WorkspaceData {
  [id: string]: {
    name: string
    color: string
    tasks: TaskDetail[]
  }
}

interface Group {
  id: string
  name: string
  color: string
}

interface SortableTaskItemProps {
  task: TaskDetail
  onClick: () => void
  onStatusChange: (id: string, status: "todo" | "inProgress" | "completed") => void
  onDelete: (id: string) => void
  getGroupName: (groupId?: string) => string | null
  currentUserId?: string
}

interface DroppableColumnProps {
  id: "todo" | "inProgress" | "completed"
  title: string
  icon: React.ReactNode
  tasks: TaskDetail[]
  count: number
  bgColor: string
  borderColor: string
  children: React.ReactNode
}

// Define the SubTask interface
interface SubTask {
  id: string
  title: string
  completed: boolean
}

function DroppableColumn({ id, title, icon, tasks, count, bgColor, borderColor, children }: DroppableColumnProps) {
  const { isOver, setNodeRef } = useDroppable({
    id: id,
  })

  return (
    <Card className={`transition-all duration-150 ease-out ${isOver ? `${borderColor} border-2 border-dashed scale-[1.01]` : ""}`}>
      <CardHeader className={`${bgColor} rounded-t-lg transition-colors duration-150`}>
        <div className="flex items-center justify-between">
          <CardTitle className="flex items-center">
            {icon}
            {title}
          </CardTitle>
          <Badge className="transition-transform duration-150">{count}</Badge>
        </div>
      </CardHeader>
      <CardContent
        ref={setNodeRef}
        className={`p-2 space-y-2 max-h-[calc(100vh-250px)] overflow-y-auto min-h-[200px] transition-all duration-150 ease-out ${
          isOver
            ? `${bgColor.replace("dark:", "dark:").replace("50", "100/50")} ${borderColor.replace("border-", "bg-").replace("300", "100/20")}`
            : ""
        }`}
      >
        {children}
      </CardContent>
    </Card>
  )
}

function SortableTaskItem({ task, onClick, onStatusChange, onDelete, getGroupName, currentUserId }: SortableTaskItemProps) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: task.id })
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false)

  // Check if current user can delete (incharge or sub-incharge)
  const canDelete = task.members.some(
    (m) => m.id === currentUserId && (m.role === 'incharge' || m.role === 'sub-incharge')
  )

  const style = {
    transform: CSS.Transform.toString(transform),
    transition: transition || 'transform 150ms cubic-bezier(0.25, 1, 0.5, 1)',
    opacity: isDragging ? 0.7 : 1,
    zIndex: isDragging ? 50 : 'auto',
    scale: isDragging ? 1.02 : 1,
  }

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...attributes}
      {...listeners}
      className={`flex items-center justify-between rounded-lg border p-3 cursor-grab hover:bg-muted/50 mb-2 active:cursor-grabbing hover:shadow-md ${isDragging ? 'shadow-lg ring-2 ring-primary/50' : ''}`}
    >
      <div className="flex items-center gap-2">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <span
              className={`text-sm font-medium ${task.status === "completed" ? "line-through text-muted-foreground" : ""}`}
            >
              {task.title}
            </span>
            {task.priority && (
              <Badge
                className={
                  task.priority === "high"
                    ? "bg-red-500/20 text-red-500 dark:bg-red-500/30 dark:text-red-300"
                    : task.priority === "normal"
                      ? "bg-blue-500/20 text-blue-500 dark:bg-blue-500/30 dark:text-blue-300"
                      : "bg-green-500/20 text-green-500 dark:bg-green-500/30 dark:text-green-300"
                }
              >
                {task.priority.charAt(0).toUpperCase() + task.priority.slice(1)}
              </Badge>
            )}
          </div>

          {/* (Removed analytics charts from task item; charts live in Analytics tab) */}
          <p className="text-xs text-muted-foreground">Due: {format(task.dueDate, "MMM d, yyyy")}</p>
          <div className="w-full h-1.5 bg-muted rounded-full mt-2 overflow-hidden">
            <div className="h-full bg-primary" style={{ width: `${task.progress || 0}%` }}></div>
          </div>
          {task.subtasks && task.subtasks.length > 0 && (
            <div className="text-xs text-muted-foreground mt-1">
              Subtasks: {task.subtasks.filter((st) => st.completed).length}/{task.subtasks.length}
            </div>
          )}
        </div>
      </div>
      <div className="flex items-center gap-2">
        <Button
          variant="ghost"
          size="icon"
          onClick={(e) => {
            e.stopPropagation()
            onClick()
          }}
        >
          <Edit2 className="h-4 w-4" />
        </Button>
        {canDelete && (
          <AlertDialog open={showDeleteConfirm} onOpenChange={setShowDeleteConfirm}>
            <AlertDialogTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                onClick={(e) => {
                  e.stopPropagation()
                  setShowDeleteConfirm(true)
                }}
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent onClick={(e) => e.stopPropagation()}>
              <AlertDialogHeader>
                <AlertDialogTitle>Delete Task</AlertDialogTitle>
                <AlertDialogDescription>
                  Are you sure you want to delete "{task.title}"? This action cannot be undone.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel onClick={(e) => e.stopPropagation()}>Cancel</AlertDialogCancel>
                <AlertDialogAction
                  onClick={(e) => {
                    e.stopPropagation()
                    onDelete(task.id)
                    setShowDeleteConfirm(false)
                  }}
                  className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                >
                  Delete
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        )}
      </div>
    </div>
  )
}

export default function WorkspacePage({ params }: { params: { id: string } }) {
  const router = useRouter()
  const { isMobile } = useMobile()
  const { userProfile } = useAuth()
  const [currentDate, setCurrentDate] = useState(new Date())
  const [selectedTask, setSelectedTask] = useState<TaskDetail | null>(null)
  const [isTaskModalOpen, setIsTaskModalOpen] = useState(false)
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [workspace, setWorkspace] = useState<{ id: string; name: string; color: string; createdBy?: string; orgId?: string; isPersonal?: boolean } | null>(null)
  const [tasks, setTasks] = useState<TaskDetail[]>([])
  const [groups, setGroups] = useState<Group[]>([])
  const [debugInfo, setDebugInfo] = useState<any>(null)
  const [activeId, setActiveId] = useState<string | null>(null)
  const [deleteConfirmName, setDeleteConfirmName] = useState('')
  const [isDeleting, setIsDeleting] = useState(false)
  const [editName, setEditName] = useState('')
  const [editColor, setEditColor] = useState('')
  const [savingSettings, setSavingSettings] = useState(false)
  const supabase = getSupabaseClient()

  const WORKSPACE_COLORS = [
    { name: "Blue", value: "bg-blue-500" },
    { name: "Green", value: "bg-green-500" },
    { name: "Purple", value: "bg-purple-500" },
    { name: "Red", value: "bg-red-500" },
    { name: "Orange", value: "bg-orange-500" },
    { name: "Yellow", value: "bg-yellow-500" },
    { name: "Pink", value: "bg-pink-500" },
    { name: "Indigo", value: "bg-indigo-500" },
    { name: "Teal", value: "bg-teal-500" },
    { name: "Cyan", value: "bg-cyan-500" },
  ]

  // Real data hooks
  const { tasks: apiTasks, updateTaskStatus: updateTaskStatusApi, deleteTask: deleteTaskApi, refetch } = useTasksApi({
    workspaceId: params.id,
  })
  const { workspaces: allWorkspaces, getWorkspace, deleteWorkspace } = useWorkspacesApi()
  const [waRange, setWaRange] = useState<'week'|'month'|'quarter'|'all'>('month')
  const waFromIso = useMemo(() => {
    const now = new Date()
    if (waRange === 'week') return new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000).toISOString()
    if (waRange === 'month') return subMonths(now, 1).toISOString()
    if (waRange === 'quarter') return subMonths(now, 3).toISOString()
    return undefined
  }, [waRange])
  const { data: waData, loading: waLoading } = useAnalyticsWorkspace({ id: params.id, from: waFromIso })

  // Map API tasks to local TaskDetail
  useEffect(() => {
    if (apiTasks) {
      const converted = apiTasks.map((task: any): TaskDetail => ({
        id: task.id,
        title: task.title,
        description: task.description,
        status: task.status,
        startDate: task.createdAt,
        dueDate: task.dueDate,
        members: mapTaskAssigneesToMembers(task.task_assignees, userProfile || undefined),
        priority: task.priority,
        groupId: task.workspaceId,
        progress: task.progress,
        subtasks: task.subtasks?.map((st: any) => ({
          id: st.id,
          title: st.title,
          completed: st.status === "completed",
        })) || [],
        isMeeting: task.isMeeting,
        meetingLink: task.meetingLink,
      }))
      setTasks(converted)
    }
  }, [apiTasks, userProfile])


    useEffect(() => {
    setIsLoading(true)
    ;(async () => {
      try {
        const found = allWorkspaces.find((w) => w.id === params.id)
        if (found) {
          // Also fetch full workspace data to get orgId
          const data = await getWorkspace(params.id)
          const ws: any = (data as any)?.workspace || data
          setWorkspace({ id: found.id, name: found.name, color: found.color, createdBy: found.createdBy, orgId: ws?.org_id, isPersonal: found.isPersonal })
        } else {
          const data = await getWorkspace(params.id)
          if (data) {
            // getWorkspaceApi returns raw response data; shape may be { workspace: {...} }
            const ws: any = (data as any).workspace || data
            setWorkspace({ id: ws.id, name: ws.name, color: ws.color, createdBy: ws.created_by, orgId: ws.org_id, isPersonal: !!ws.is_personal })
          } else {
            setError("Workspace not found")
          }
        }

        // Set groups from all workspaces list
        const allGroups = allWorkspaces.map((w) => ({ id: w.id, name: w.name, color: w.color }))
        setGroups(allGroups)
        setError(null)
      } catch (err: any) {
        setError(err.message || "An error occurred")
        setDebugInfo(err)
      } finally {
        setIsLoading(false)
      }
    })()
  }, [params.id, allWorkspaces, getWorkspace])

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 3, // Reduced from 8 for faster activation
      },
    }),
  )

  const handleDragStart = (event: any) => {
    setActiveId(event.active.id)
  }

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event
    setActiveId(null)

    if (!over) {
      return
    }

    const taskId = active.id as string
    const targetStatus = over.id as string

    // Map the droppable IDs to task statuses
    let newStatus: "todo" | "inProgress" | "completed" | null = null

    if (targetStatus === "todo") {
      newStatus = "todo"
    } else if (targetStatus === "inProgress") {
      newStatus = "inProgress"
    } else if (targetStatus === "completed") {
      newStatus = "completed"
    }

    if (newStatus) {
      const currentTask = tasks.find((task) => task.id === taskId)
      if (currentTask && currentTask.status !== newStatus) {
        updateTaskStatus(taskId, newStatus)
      }
    }
  }

  const handleCreateTask = (_task: TaskDetail) => {
    // Creation is handled inside modal via API hook; just refetch
    refetch()
    setIsCreateModalOpen(false)
  }

  const updateTaskStatus = async (id: string, status: "todo" | "inProgress" | "completed") => {
    // Optimistic update - update UI immediately for snappy feel
    setTasks((prev) => prev.map((task) => (task.id === id ? { ...task, status } : task)))
    // Then sync with server in background
    updateTaskStatusApi(id, status).catch((err) => {
      console.error('Failed to update task status:', err)
      // Revert on error by refetching
      refetch()
    })
  }

  const updateTask = (updatedTask: TaskDetail) => {
    setTasks(tasks.map((task) => (task.id === updatedTask.id ? updatedTask : task)))
  }

  const deleteTask = async (id: string) => {
    await deleteTaskApi(id)
    setTasks((prev) => prev.filter((task) => task.id !== id))
  }

  const handleTaskClick = (task: TaskDetail) => {
    setSelectedTask(task)
    setIsTaskModalOpen(true)
  }

  // Add this function to the WorkspacePage component to handle subtask updates
  const updateSubtask = (taskId: string, subtaskId: string, updatedSubtask: SubTask) => {
    setTasks(
      tasks.map((task) => {
        if (task.id === taskId && task.subtasks) {
          return {
            ...task,
            subtasks: task.subtasks.map((subtask) => (subtask.id === subtaskId ? updatedSubtask : subtask)),
          }
        }
        return task
      }),
    )
  }

  const nextMonth = () => {
    setCurrentDate(addMonths(currentDate, 1))
  }

  const prevMonth = () => {
    setCurrentDate(subMonths(currentDate, 1))
  }

  const goToToday = () => {
    setCurrentDate(new Date())
  }

  const monthStart = startOfMonth(currentDate)
  const monthEnd = endOfMonth(currentDate)
  const daysInMonth = eachDayOfInterval({ start: monthStart, end: monthEnd })

  // Add days from previous and next month to fill the calendar grid
  const startDay = monthStart.getDay()
  const endDay = 6 - monthEnd.getDay()

  const prevMonthDays =
    startDay > 0
      ? eachDayOfInterval({
          start: addDays(monthStart, -startDay),
          end: addDays(monthStart, -1),
        })
      : []

  const nextMonthDays =
    endDay > 0
      ? eachDayOfInterval({
          start: addDays(monthEnd, 1),
          end: addDays(monthEnd, endDay),
        })
      : []

  const allDays = [...prevMonthDays, ...daysInMonth, ...nextMonthDays]

  // Create weeks array for the calendar grid
  const weeks = []
  for (let i = 0; i < allDays.length; i += 7) {
    weeks.push(allDays.slice(i, i + 7))
  }

  const todoTasks = tasks.filter((task) => task.status === "todo")
  const inProgressTasks = tasks.filter((task) => task.status === "inProgress")
  const completedTasks = tasks.filter((task) => task.status === "completed")

  // Analytics data
  const taskStatusData = [
    { name: "Completed", value: completedTasks.length, color: "hsl(142.1, 76.2%, 36.3%)" },
    { name: "In Progress", value: inProgressTasks.length, color: "hsl(47.9, 95.8%, 53.1%)" },
    { name: "To Do", value: todoTasks.length, color: "hsl(221.2, 83.2%, 53.3%)" },
  ]

  // Calculate task priority distribution
  const taskPriorityData = [
    { name: "High", value: tasks.filter((task) => task.priority === "high").length, color: "hsl(0, 84.2%, 60.2%)" },
    {
      name: "Normal",
      value: tasks.filter((task) => task.priority === "normal").length,
      color: "hsl(221.2, 83.2%, 53.3%)",
    },
    { name: "Low", value: tasks.filter((task) => task.priority === "low").length, color: "hsl(142.1, 76.2%, 36.3%)" },
  ]

  // Calculate member contribution data
  const memberContributionData = (() => {
    const memberTaskCounts = new Map<string, { name: string; tasks: number; completed: number }>()

    tasks.forEach((task) => {
      task.members.forEach((member) => {
        if (!memberTaskCounts.has(member.id)) {
          memberTaskCounts.set(member.id, {
            name: member.name,
            tasks: 0,
            completed: 0,
          })
        }

        const memberData = memberTaskCounts.get(member.id)!
        memberData.tasks += 1

        if (task.status === "completed") {
          memberData.completed += 1
        }
      })
    })

    return Array.from(memberTaskCounts.values())
      .sort((a, b) => b.tasks - a.tasks)
      .slice(0, 5)
  })()

  // Calculate task completion trend over time
  const taskCompletionTrend = (() => {
    // Get the last 6 months
    const now = new Date()
    const months: { month: string; completed: number; created: number }[] = []

    for (let i = 5; i >= 0; i--) {
      const month = subMonths(now, i)
      const monthName = format(month, "MMM")
      months.push({
        month: monthName,
        completed: 0,
        created: 0,
      })
    }

    // Count completed and created tasks for each month
    tasks.forEach((task) => {
      const taskMonth = format(task.dueDate, "MMM")
      const monthIndex = months.findIndex((m) => m.month === taskMonth)

      if (monthIndex !== -1) {
        if (task.status === "completed") {
          months[monthIndex].completed += 1
        }

        months[monthIndex].created += 1
      }
    })

    return months
  })()

  // Calculate subtask completion rate
  const subtaskCompletionRate = (() => {
    let totalSubtasks = 0
    let completedSubtasks = 0

    tasks.forEach((task) => {
      if (task.subtasks) {
        totalSubtasks += task.subtasks.length
        completedSubtasks += task.subtasks.filter((subtask) => subtask.completed).length
      }
    })

    return totalSubtasks > 0 ? Math.round((completedSubtasks / totalSubtasks) * 100) : 0
  })()

  // Calculate average task progress
  const averageTaskProgress = (() => {
    return tasks.length > 0 ? Math.round(tasks.reduce((sum, task) => sum + (task.progress || 0), 0) / tasks.length) : 0
  })()

  const getPriorityBadge = (priority?: string) => {
    if (!priority) return null

    const classes = {
      high: "bg-red-500/20 text-red-500 dark:bg-red-500/30 dark:text-red-300",
      normal: "bg-blue-500/20 text-blue-500 dark:bg-blue-500/30 dark:text-blue-300",
      low: "bg-green-500/20 text-green-500 dark:bg-green-500/30 dark:text-green-300",
    }

    return (
      <Badge className={classes[priority as keyof typeof classes]}>
        {priority.charAt(0).toUpperCase() + priority.slice(1)}
      </Badge>
    )
  }

  const getGroupName = (groupId?: string) => {
    const group = groups.find((g) => g.id === groupId)
    return group ? group.name : null
  }

  // Check if user is admin/owner of this workspace
  const isWorkspaceAdmin = workspace?.createdBy === userProfile?.id

  // Determine user's sheet role based on workspace membership
  const sheetRole: SheetRole = useMemo(() => {
    if (isWorkspaceAdmin) return 'admin'
    // Check workspace_members for user's role
    const userMembership = allWorkspaces.find(w => w.id === params.id)
    if (userMembership) {
      const members = userMembership.members || []
      const myMember = members.find((m: any) => m.user_id === userProfile?.id)
      if (myMember) {
        const role = (myMember.role || '').toLowerCase()
        if (role === 'admin') return 'admin'
        if (role === 'editor') return 'editor'
        return 'viewer'
      }
    }
    return 'viewer'
  }, [isWorkspaceAdmin, allWorkspaces, params.id, userProfile?.id])

  // Sheet role labels (customizable in settings)
  const [sheetRoleLabels, setSheetRoleLabels] = useState(DEFAULT_ROLE_LABELS)

  // Initialize edit form values when workspace loads
  useEffect(() => {
    if (workspace) {
      setEditName(workspace.name)
      setEditColor(workspace.color)
    }
  }, [workspace])

  // Save workspace settings
  const handleSaveWorkspaceSettings = async () => {
    if (!editName.trim()) {
      toast.error("Workspace name is required")
      return
    }
    
    setSavingSettings(true)
    try {
      // Get auth token
      const { data: { session } } = await supabase.auth.getSession()
      if (!session) {
        toast.error("Please log in again")
        setSavingSettings(false)
        return
      }
      
      // Use API endpoint to bypass RLS infinite recursion
      const res = await fetch(`/api/workspaces/${params.id}`, {
        method: 'PUT',
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({ name: editName.trim(), color: editColor }),
      })
      
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Failed to save settings')
      
      // Update local state
      setWorkspace(prev => prev ? { ...prev, name: editName.trim(), color: editColor } : null)
      toast.success("Workspace settings saved")
    } catch (e: any) {
      toast.error(e.message || "Failed to save settings")
    } finally {
      setSavingSettings(false)
    }
  }

  // Handle workspace deletion
  const handleDeleteWorkspace = async () => {
    if (deleteConfirmName !== workspace?.name) return
    
    setIsDeleting(true)
    try {
      const success = await deleteWorkspace(params.id)
      if (success) {
        router.push('/home')
      }
    } catch (err) {
      console.error('Failed to delete workspace:', err)
    } finally {
      setIsDeleting(false)
      setDeleteConfirmName('')
    }
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-[calc(100vh-4rem)]">
        <div className="flex flex-col items-center gap-2">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent"></div>
          <p className="text-sm text-muted-foreground">Loading workspace...</p>
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="p-6 max-w-4xl mx-auto">
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertTitle>Error</AlertTitle>
          <AlertDescription>
            <p>There was an error loading the workspace: {error}</p>
            {debugInfo && (
              <details className="mt-2 text-xs">
                <summary>Debug Information</summary>
                <pre className="mt-2 p-2 bg-muted rounded overflow-auto">{JSON.stringify(debugInfo, null, 2)}</pre>
              </details>
            )}
            <div className="mt-2">
              <Button variant="outline" onClick={() => router.push("/home")}>
                Return to Home
              </Button>
            </div>
          </AlertDescription>
        </Alert>
      </div>
    )
  }

  if (!workspace) {
    return (
      <div className="p-6 max-w-4xl mx-auto">
        <Alert>
          <AlertCircle className="h-4 w-4" />
          <AlertTitle>Workspace not found</AlertTitle>
          <AlertDescription>
            The workspace you're looking for doesn't exist or you don't have access to it.
            <div className="mt-2">
              <Button variant="outline" onClick={() => router.push("/home")}>
                Return to Home
              </Button>
            </div>
          </AlertDescription>
        </Alert>
      </div>
    )
  }

  return (
    <div className="space-y-6 p-4 md:p-6">
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div className="flex items-center gap-2">
          <span className={`h-4 w-4 rounded-full ${workspace.color}`} />
          <h1 className="text-2xl md:text-3xl font-bold">{workspace.name}</h1>
        </div>
        <div className="flex items-center gap-2">
          <Button onClick={() => setIsCreateModalOpen(true)}>
            <Plus className="mr-2 h-4 w-4" />
            Add Task
          </Button>
        </div>
      </div>

      <Tabs defaultValue="tasks" className="w-full">
        <TabsList className="grid w-full grid-cols-6">
          <TabsTrigger value="tasks">Tasks</TabsTrigger>
          <TabsTrigger value="calendar">Calendar</TabsTrigger>
          <TabsTrigger value="sheet">
            <FileSpreadsheet className="h-4 w-4 mr-1" />
            Sheet
          </TabsTrigger>
          <TabsTrigger value="analytics">Analytics</TabsTrigger>
          <TabsTrigger value="activity">
            <History className="h-4 w-4 mr-1" />
            Activity
          </TabsTrigger>
          <TabsTrigger value="settings">
            <Settings className="h-4 w-4 mr-1" />
            Settings
          </TabsTrigger>
        </TabsList>

        <TabsContent value="tasks" className="mt-4">
          <DndContext sensors={sensors} onDragEnd={handleDragEnd} onDragStart={handleDragStart}>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <DroppableColumn
                id="todo"
                title="To Do"
                icon={<Circle className="h-4 w-4 mr-2" />}
                tasks={todoTasks}
                count={todoTasks.length}
                bgColor="bg-blue-50 dark:bg-blue-950"
                borderColor="border-blue-300"
              >
                <SortableContext items={todoTasks.map((task) => task.id)} strategy={verticalListSortingStrategy}>
                  {todoTasks.length === 0 ? (
                    <p className="text-center text-muted-foreground p-4">No tasks to display</p>
                  ) : (
                    todoTasks.map((task) => (
                      <SortableTaskItem
                        key={task.id}
                        task={task}
                        onClick={() => handleTaskClick(task)}
                        onStatusChange={updateTaskStatus}
                        onDelete={deleteTask}
                        getGroupName={getGroupName}
                        currentUserId={userProfile?.id}
                      />
                    ))
                  )}
                </SortableContext>
              </DroppableColumn>

              <DroppableColumn
                id="inProgress"
                title="In Progress"
                icon={<Clock className="h-4 w-4 mr-2" />}
                tasks={inProgressTasks}
                count={inProgressTasks.length}
                bgColor="bg-yellow-50 dark:bg-yellow-950"
                borderColor="border-yellow-300"
              >
                <SortableContext items={inProgressTasks.map((task) => task.id)} strategy={verticalListSortingStrategy}>
                  {inProgressTasks.length === 0 ? (
                    <p className="text-center text-muted-foreground p-4">No tasks to display</p>
                  ) : (
                    inProgressTasks.map((task) => (
                      <SortableTaskItem
                        key={task.id}
                        task={task}
                        onClick={() => handleTaskClick(task)}
                        onStatusChange={updateTaskStatus}
                        onDelete={deleteTask}
                        getGroupName={getGroupName}
                        currentUserId={userProfile?.id}
                      />
                    ))
                  )}
                </SortableContext>
              </DroppableColumn>

              <DroppableColumn
                id="completed"
                title="Completed"
                icon={<CheckCircle2 className="h-4 w-4 mr-2" />}
                tasks={completedTasks}
                count={completedTasks.length}
                bgColor="bg-green-50 dark:bg-green-950"
                borderColor="border-green-300"
              >
                <SortableContext items={completedTasks.map((task) => task.id)} strategy={verticalListSortingStrategy}>
                  {completedTasks.length === 0 ? (
                    <p className="text-center text-muted-foreground p-4">No tasks to display</p>
                  ) : (
                    completedTasks.map((task) => (
                      <SortableTaskItem
                        key={task.id}
                        task={task}
                        onClick={() => handleTaskClick(task)}
                        onStatusChange={updateTaskStatus}
                        onDelete={deleteTask}
                        getGroupName={getGroupName}
                        currentUserId={userProfile?.id}
                      />
                    ))
                  )}
                </SortableContext>
              </DroppableColumn>
            </div>

            {/* Drag overlay for visual feedback during drag */}
            <DragOverlay>
              {activeId ? (
                <div className="flex items-center justify-between rounded-lg border p-3 bg-background shadow-lg opacity-90 rotate-3 scale-105">
                  <div className="flex items-center gap-2">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-medium">{tasks.find((task) => task.id === activeId)?.title}</span>
                      </div>
                    </div>
                  </div>
                </div>
              ) : null}
            </DragOverlay>
          </DndContext>
        </TabsContent>

        <TabsContent value="calendar" className="mt-4 space-y-6">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle>Calendar</CardTitle>
              <div className="flex items-center gap-2 flex-wrap">
                <Button variant="outline" size="icon" onClick={prevMonth}>
                  <ChevronLeft className="h-4 w-4" />
                </Button>
                <Button variant="outline" onClick={goToToday}>
                  Today
                </Button>
                <div className="font-medium">{format(currentDate, "MMMM yyyy")}</div>
                <Button variant="outline" size="icon" onClick={nextMonth}>
                  <ChevronRight className="h-4 w-4" />
                </Button>
                <Button onClick={() => setIsCreateModalOpen(true)}>
                  <Plus className="mr-2 h-4 w-4" />
                  Add Task
                </Button>
              </div>
            </CardHeader>
            <CardContent className="p-4">
              {/* Calendar header - days of week */}
              <div className="grid grid-cols-7 gap-1 mb-2">
                {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((day, i) => (
                  <div key={i} className="text-center font-medium py-2">
                    {day}
                  </div>
                ))}
              </div>

              {/* Calendar grid */}
              <div className="grid grid-cols-7 gap-1">
                {weeks.flat().map((day, i) => (
                  <div
                    key={i}
                    className={`min-h-[80px] border rounded-lg p-1 ${
                      !isSameMonth(day, currentDate) ? "bg-muted/50 text-muted-foreground" : ""
                    } ${isSameDay(day, new Date()) ? "border-primary" : ""}`}
                  >
                    <div className="text-right text-sm p-1">{format(day, "d")}</div>
                    <div className="space-y-1">
                      {tasks
                        .filter((task) => isSameDay(task.startDate, day) || isSameDay(task.dueDate, day))
                        .map((task) => (
                          <div
                            key={task.id}
                            className={`text-xs p-1 rounded truncate cursor-pointer ${
                              task.status === "completed"
                                ? "bg-green-500/20 text-green-500 dark:bg-green-500/30 dark:text-green-300"
                                : task.status === "inProgress"
                                  ? "bg-yellow-500/20 text-yellow-500 dark:bg-yellow-500/30 dark:text-yellow-300"
                                  : "bg-blue-500/20 text-blue-500 dark:bg-blue-500/30 dark:text-blue-300"
                            }`}
                            onClick={() => handleTaskClick(task)}
                          >
                            {task.title}
                            {isSameDay(task.startDate, day) && " (S)"}
                            {isSameDay(task.dueDate, day) && " (D)"}
                          </div>
                        ))}
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="sheet" className="mt-4">
          <WorkspaceSheet
            tasks={tasks}
            workspaceId={params.id}
            workspaceName={workspace?.name || ''}
            userRole={sheetRole}
            roleLabels={sheetRoleLabels}
            onTaskUpdate={(taskId, updates) => {
              updateTask({ ...tasks.find(t => t.id === taskId)!, ...updates })
            }}
          />
        </TabsContent>

        <TabsContent value="analytics" className="mt-4 space-y-6">
          {/* Header with time range selector */}
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-semibold">Workspace Analytics</h2>
              <p className="text-sm text-muted-foreground">Track progress and performance metrics</p>
            </div>
            <Select value={waRange} onValueChange={(v) => setWaRange(v as any)}>
              <SelectTrigger className="w-[150px]">
                <SelectValue placeholder="Range" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="week">Last Week</SelectItem>
                <SelectItem value="month">Last Month</SelectItem>
                <SelectItem value="quarter">Last Quarter</SelectItem>
                <SelectItem value="all">All Time</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* Loading indicator */}
          {waLoading && (
            <div className="flex items-center justify-center py-4">
              <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
              <span className="ml-2 text-sm text-muted-foreground">Loading analytics...</span>
            </div>
          )}

          {/* Key Metrics with gradient backgrounds */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <Card className="bg-gradient-to-br from-blue-50 to-blue-100/50 dark:from-blue-950/50 dark:to-blue-900/30 border-blue-200/50 dark:border-blue-800/50">
              <CardContent className="p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs font-medium text-blue-600 dark:text-blue-400">Total Tasks</p>
                    <h3 className="text-2xl font-bold text-blue-700 dark:text-blue-300 mt-1">
                      {waData?.kpis.total ?? tasks.length}
                    </h3>
                  </div>
                  <div className="h-10 w-10 rounded-full bg-blue-500/20 flex items-center justify-center">
                    <BarChart className="h-5 w-5 text-blue-600" />
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card className="bg-gradient-to-br from-green-50 to-green-100/50 dark:from-green-950/50 dark:to-green-900/30 border-green-200/50 dark:border-green-800/50">
              <CardContent className="p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs font-medium text-green-600 dark:text-green-400">Completion Rate</p>
                    <h3 className="text-2xl font-bold text-green-700 dark:text-green-300 mt-1">
                      {(() => {
                        const total = waData?.kpis.total ?? tasks.length
                        const completed = waData?.kpis.completed ?? completedTasks.length
                        return total > 0 ? Math.round((completed / total) * 100) : 0
                      })()}%
                    </h3>
                  </div>
                  <div className="h-10 w-10 rounded-full bg-green-500/20 flex items-center justify-center">
                    <CheckCircle2 className="h-5 w-5 text-green-600" />
                  </div>
                </div>
                <Progress
                  value={(() => {
                    const total = waData?.kpis.total ?? tasks.length
                    const completed = waData?.kpis.completed ?? completedTasks.length
                    return total > 0 ? Math.round((completed / total) * 100) : 0
                  })()}
                  className="h-1.5 mt-3"
                />
              </CardContent>
            </Card>

            <Card className="bg-gradient-to-br from-emerald-50 to-emerald-100/50 dark:from-emerald-950/50 dark:to-emerald-900/30 border-emerald-200/50 dark:border-emerald-800/50">
              <CardContent className="p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs font-medium text-emerald-600 dark:text-emerald-400">On-time Rate</p>
                    <h3 className="text-2xl font-bold text-emerald-700 dark:text-emerald-300 mt-1">
                      {waData?.kpis.onTimeRate ?? 0}%
                    </h3>
                  </div>
                  <div className="h-10 w-10 rounded-full bg-emerald-500/20 flex items-center justify-center">
                    <Target className="h-5 w-5 text-emerald-600" />
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card className="bg-gradient-to-br from-purple-50 to-purple-100/50 dark:from-purple-950/50 dark:to-purple-900/30 border-purple-200/50 dark:border-purple-800/50">
              <CardContent className="p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs font-medium text-purple-600 dark:text-purple-400">Avg Time (hrs)</p>
                    <h3 className="text-2xl font-bold text-purple-700 dark:text-purple-300 mt-1">
                      {waData?.kpis.avgCompletionHours ?? 0}
                    </h3>
                  </div>
                  <div className="h-10 w-10 rounded-full bg-purple-500/20 flex items-center justify-center">
                    <Clock className="h-5 w-5 text-purple-600" />
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Charts Section */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Task Status Distribution */}
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-base flex items-center gap-2">
                  <Circle className="h-4 w-4 text-blue-500" />
                  Task Status Distribution
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="h-[200px]">
                  <Pie
                    data={taskStatusData}
                    nameField="name"
                    valueField="value"
                    colorField="color"
                    legend
                  />
                </div>
                <div className="grid grid-cols-3 gap-2 mt-4">
                  <div className="text-center p-2 rounded-lg bg-blue-50 dark:bg-blue-950/30">
                    <Circle className="h-4 w-4 text-blue-500 mx-auto mb-1" />
                    <p className="text-lg font-bold">{todoTasks.length}</p>
                    <p className="text-xs text-muted-foreground">To Do</p>
                  </div>
                  <div className="text-center p-2 rounded-lg bg-yellow-50 dark:bg-yellow-950/30">
                    <Clock className="h-4 w-4 text-yellow-500 mx-auto mb-1" />
                    <p className="text-lg font-bold">{inProgressTasks.length}</p>
                    <p className="text-xs text-muted-foreground">In Progress</p>
                  </div>
                  <div className="text-center p-2 rounded-lg bg-green-50 dark:bg-green-950/30">
                    <CheckCircle2 className="h-4 w-4 text-green-500 mx-auto mb-1" />
                    <p className="text-lg font-bold">{completedTasks.length}</p>
                    <p className="text-xs text-muted-foreground">Completed</p>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Priority Distribution */}
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-base flex items-center gap-2">
                  <AlertCircle className="h-4 w-4 text-red-500" />
                  Priority Distribution
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="h-[200px]">
                  <Pie
                    data={taskPriorityData}
                    nameField="name"
                    valueField="value"
                    colorField="color"
                    legend
                  />
                </div>
                <div className="grid grid-cols-3 gap-2 mt-4">
                  <div className="text-center p-2 rounded-lg bg-red-50 dark:bg-red-950/30">
                    <AlertCircle className="h-4 w-4 text-red-500 mx-auto mb-1" />
                    <p className="text-lg font-bold">{tasks.filter(t => t.priority === 'high').length}</p>
                    <p className="text-xs text-muted-foreground">High</p>
                  </div>
                  <div className="text-center p-2 rounded-lg bg-blue-50 dark:bg-blue-950/30">
                    <Circle className="h-4 w-4 text-blue-500 mx-auto mb-1" />
                    <p className="text-lg font-bold">{tasks.filter(t => t.priority === 'normal').length}</p>
                    <p className="text-xs text-muted-foreground">Normal</p>
                  </div>
                  <div className="text-center p-2 rounded-lg bg-green-50 dark:bg-green-950/30">
                    <CheckCircle2 className="h-4 w-4 text-green-500 mx-auto mb-1" />
                    <p className="text-lg font-bold">{tasks.filter(t => t.priority === 'low').length}</p>
                    <p className="text-xs text-muted-foreground">Low</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Task Completion Trend */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base flex items-center gap-2">
                <TrendingUp className="h-4 w-4 text-primary" />
                Task Completion Trend
              </CardTitle>
              <CardDescription>Tasks created vs completed over time</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="h-[250px]">
                <Bar
                  data={taskCompletionTrend}
                  xField="month"
                  yFields={["created", "completed"]}
                  colors={["hsl(221.2, 83.2%, 53.3%)", "hsl(142.1, 76.2%, 36.3%)"]}
                  legend
                  stacked={false}
                />
              </div>
            </CardContent>
          </Card>

          {/* Team Performance & Progress */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Top Contributors */}
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-base flex items-center gap-2">
                  <Users className="h-4 w-4 text-primary" />
                  Top Contributors
                </CardTitle>
                <CardDescription>Team members with most task assignments</CardDescription>
              </CardHeader>
              <CardContent>
                {memberContributionData.length === 0 ? (
                  <div className="text-center py-8 text-muted-foreground">
                    <Users className="h-8 w-8 mx-auto mb-2 opacity-50" />
                    <p className="text-sm">No team members assigned yet</p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {memberContributionData.slice(0, 5).map((member, index) => (
                      <div key={member.name} className="flex items-center gap-3">
                        <span className="text-sm font-medium text-muted-foreground w-4">
                          {index + 1}.
                        </span>
                        <Avatar className="h-8 w-8">
                          <AvatarFallback className="text-xs">{member.name.charAt(0)}</AvatarFallback>
                        </Avatar>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium truncate">{member.name}</p>
                          <div className="flex items-center gap-2 text-xs text-muted-foreground">
                            <span>{member.tasks} tasks</span>
                            <span>•</span>
                            <span className="text-green-600">{member.completed} completed</span>
                          </div>
                        </div>
                        <div className="text-right">
                          <span className="text-sm font-bold">
                            {member.tasks > 0 ? Math.round((member.completed / member.tasks) * 100) : 0}%
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Progress Overview */}
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-base flex items-center gap-2">
                  <Target className="h-4 w-4 text-primary" />
                  Progress Overview
                </CardTitle>
                <CardDescription>Overall workspace progress metrics</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-sm">
                    <span>Average Task Progress</span>
                    <span className="font-medium">{averageTaskProgress}%</span>
                  </div>
                  <Progress value={averageTaskProgress} className="h-2" />
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between text-sm">
                    <span>Subtask Completion</span>
                    <span className="font-medium">{subtaskCompletionRate}%</span>
                  </div>
                  <Progress value={subtaskCompletionRate} className="h-2" />
                </div>

                <div className="pt-2 border-t">
                  <div className="grid grid-cols-2 gap-4 text-center">
                    <div>
                      <p className="text-2xl font-bold text-primary">
                        {tasks.reduce((sum, t) => sum + (t.subtasks?.length || 0), 0)}
                      </p>
                      <p className="text-xs text-muted-foreground">Total Subtasks</p>
                    </div>
                    <div>
                      <p className="text-2xl font-bold text-green-600">
                        {tasks.reduce((sum, t) => sum + (t.subtasks?.filter(s => s.completed).length || 0), 0)}
                      </p>
                      <p className="text-xs text-muted-foreground">Completed</p>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* View Full Analytics Button */}
          <Button variant="outline" className="w-full" onClick={() => router.push("/analytics")}>
            <BarChart className="mr-2 h-4 w-4" />
            View Full Analytics Dashboard
          </Button>
        </TabsContent>

        <TabsContent value="settings" className="mt-4 space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Palette className="h-5 w-5" />
                Workspace Settings
              </CardTitle>
              <CardDescription>Manage your workspace configuration</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              {isWorkspaceAdmin ? (
                <>
                  <div className="space-y-2">
                    <Label htmlFor="ws-name">Workspace Name</Label>
                    <Input
                      id="ws-name"
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      placeholder="Enter workspace name"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Workspace Color</Label>
                    <div className="grid grid-cols-5 sm:grid-cols-10 gap-2">
                      {WORKSPACE_COLORS.map((c) => (
                        <button
                          key={c.value}
                          type="button"
                          className={`h-10 rounded-md ${c.value} flex items-center justify-center transition-all hover:scale-105 ${
                            editColor === c.value ? 'ring-2 ring-offset-2 ring-primary' : ''
                          }`}
                          onClick={() => setEditColor(c.value)}
                          title={c.name}
                        >
                          {editColor === c.value && <Check className="h-5 w-5 text-white" />}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label>Workspace ID</Label>
                    <p className="text-sm text-muted-foreground font-mono bg-muted p-2 rounded">{workspace.id}</p>
                  </div>
                  <div className="flex justify-end">
                    <Button 
                      onClick={handleSaveWorkspaceSettings} 
                      disabled={savingSettings || (editName === workspace.name && editColor === workspace.color)}
                    >
                      {savingSettings && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                      Save Changes
                    </Button>
                  </div>
                </>
              ) : (
                <>
                  <div className="space-y-2">
                    <Label>Workspace Name</Label>
                    <p className="text-sm text-muted-foreground">{workspace.name}</p>
                  </div>
                  <div className="space-y-2">
                    <Label>Workspace ID</Label>
                    <p className="text-sm text-muted-foreground font-mono">{workspace.id}</p>
                  </div>
                  <div className="space-y-2">
                    <Label>Color</Label>
                    <div className="flex items-center gap-2">
                      <span className={`h-4 w-4 rounded-full ${workspace.color}`} />
                      <span className="text-sm text-muted-foreground">{workspace.color}</span>
                    </div>
                  </div>
                </>
              )}
            </CardContent>
          </Card>

          {/* Workspace Members & Permissions */}
          {workspace.orgId && (
            <WorkspacePermissions
              workspaceId={workspace.id}
              workspaceName={workspace.name}
              orgId={workspace.orgId}
            />
          )}

          {/* Sheet Role Labels Customization */}
          {isWorkspaceAdmin && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <FileSpreadsheet className="h-5 w-5" />
                  Sheet Role Labels
                </CardTitle>
                <CardDescription>
                  Customize the display names for sheet permission roles in this workspace
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="role-admin" className="flex items-center gap-1.5">
                      <Shield className="h-3.5 w-3.5 text-blue-500" />
                      Admin Role Label
                    </Label>
                    <Input
                      id="role-admin"
                      value={sheetRoleLabels.admin}
                      onChange={(e) => setSheetRoleLabels(prev => ({ ...prev, admin: e.target.value }))}
                      placeholder="e.g., Incharge"
                    />
                    <p className="text-[11px] text-muted-foreground">Full access: edit, add/remove rows &amp; columns, export</p>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="role-editor" className="flex items-center gap-1.5">
                      <Edit2 className="h-3.5 w-3.5 text-amber-500" />
                      Editor Role Label
                    </Label>
                    <Input
                      id="role-editor"
                      value={sheetRoleLabels.editor}
                      onChange={(e) => setSheetRoleLabels(prev => ({ ...prev, editor: e.target.value }))}
                      placeholder="e.g., Sub Incharge"
                    />
                    <p className="text-[11px] text-muted-foreground">Can edit cells and add rows, cannot delete columns</p>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="role-viewer" className="flex items-center gap-1.5">
                      <Eye className="h-3.5 w-3.5 text-gray-500" />
                      Viewer Role Label
                    </Label>
                    <Input
                      id="role-viewer"
                      value={sheetRoleLabels.viewer}
                      onChange={(e) => setSheetRoleLabels(prev => ({ ...prev, viewer: e.target.value }))}
                      placeholder="e.g., Member"
                    />
                    <p className="text-[11px] text-muted-foreground">Read-only access, can view and export data</p>
                  </div>
                </div>
                <div className="flex justify-end">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setSheetRoleLabels(DEFAULT_ROLE_LABELS)}
                  >
                    Reset to Defaults
                  </Button>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Danger Zone - Only visible to workspace admin/owner */}
          {isWorkspaceAdmin && (
            <Card className="border-red-200 dark:border-red-900">
              <CardHeader>
                <CardTitle className="text-red-600 dark:text-red-400 flex items-center gap-2">
                  <AlertTriangle className="h-5 w-5" />
                  Danger Zone
                </CardTitle>
                <CardDescription>
                  Irreversible and destructive actions
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  <div className="flex items-center justify-between p-4 border border-red-200 dark:border-red-900 rounded-lg bg-red-50/50 dark:bg-red-950/20">
                    <div>
                      <h4 className="font-medium text-red-700 dark:text-red-400">Delete this workspace</h4>
                      <p className="text-sm text-red-600/80 dark:text-red-400/80">
                        Once deleted, all tasks and data in this workspace will be permanently removed.
                      </p>
                    </div>
                    <AlertDialog>
                      <AlertDialogTrigger asChild>
                        <Button variant="destructive">
                          <Trash2 className="h-4 w-4 mr-2" />
                          Delete Workspace
                        </Button>
                      </AlertDialogTrigger>
                      <AlertDialogContent>
                        <AlertDialogHeader>
                          <AlertDialogTitle className="flex items-center gap-2 text-red-600">
                            <AlertTriangle className="h-5 w-5" />
                            Delete Workspace
                          </AlertDialogTitle>
                          <AlertDialogDescription className="space-y-4">
                            <p>
                              This action <strong>cannot be undone</strong>. This will permanently delete the
                              workspace <strong>"{workspace.name}"</strong> and all associated tasks, subtasks,
                              and member assignments.
                            </p>
                            <div className="space-y-2">
                              <Label htmlFor="confirm-name">
                                Type <strong>{workspace.name}</strong> to confirm:
                              </Label>
                              <Input
                                id="confirm-name"
                                value={deleteConfirmName}
                                onChange={(e) => setDeleteConfirmName(e.target.value)}
                                placeholder="Enter workspace name"
                                className="border-red-200 focus:border-red-400"
                              />
                            </div>
                          </AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                          <AlertDialogCancel onClick={() => setDeleteConfirmName('')}>
                            Cancel
                          </AlertDialogCancel>
                          <AlertDialogAction
                            onClick={handleDeleteWorkspace}
                            disabled={deleteConfirmName !== workspace.name || isDeleting}
                            className="bg-red-600 hover:bg-red-700 focus:ring-red-600"
                          >
                            {isDeleting ? (
                              <>
                                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                                Deleting...
                              </>
                            ) : (
                              <>
                                <Trash2 className="h-4 w-4 mr-2" />
                                Delete Workspace
                              </>
                            )}
                          </AlertDialogAction>
                        </AlertDialogFooter>
                      </AlertDialogContent>
                    </AlertDialog>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}

          {!isWorkspaceAdmin && (
            <Card>
              <CardContent className="p-6">
                <div className="flex items-center gap-3 text-muted-foreground">
                  <AlertCircle className="h-5 w-5" />
                  <p className="text-sm">
                    Only the workspace owner can delete this workspace.
                  </p>
                </div>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        <TabsContent value="activity" className="mt-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <History className="h-5 w-5" />
                Workspace Activity
              </CardTitle>
              <CardDescription>
                Recent activity in this workspace
              </CardDescription>
            </CardHeader>
            <CardContent>
              <ActivityFeed workspaceId={params.id} limit={50} showTitle={false} />
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <TaskDetailModal
        task={selectedTask}
        open={isTaskModalOpen}
        onOpenChange={setIsTaskModalOpen}
        onStatusChange={updateTaskStatus}
        onTaskUpdate={updateTask}
        groupName={workspace.name}
        updateSubtask={updateSubtask}
        isPersonalWorkspace={!!workspace?.isPersonal}
      />

      <CreateTaskModal
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        onCreateTask={handleCreateTask}
        isPersonalWorkspace={!!workspace?.isPersonal}
        personalWorkspaceId={workspace?.isPersonal ? workspace.id : undefined}
      />
    </div>
  )
}
